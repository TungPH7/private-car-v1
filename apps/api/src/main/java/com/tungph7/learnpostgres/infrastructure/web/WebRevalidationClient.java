package com.tungph7.learnpostgres.infrastructure.web;

import static java.nio.charset.StandardCharsets.UTF_8;

import java.net.URI;
import java.net.URISyntaxException;
import java.net.http.HttpClient;
import java.time.Duration;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.atomic.AtomicInteger;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.slf4j.MDC;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.core.retry.RetryException;
import org.springframework.core.retry.RetryPolicy;
import org.springframework.core.retry.RetryTemplate;
import org.springframework.core.task.SimpleAsyncTaskExecutor;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseEntity;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.HttpServerErrorException;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.support.RestClientAdapter;
import org.springframework.web.service.invoker.HttpServiceProxyFactory;

import com.tungph7.learnpostgres.common.logging.LoggingProperties;

/**
 * Nhờ web làm mới cache có tag, qua webhook làm mới của web (API Contract "Webhook làm mới của web"
 * và mục Webhook làm mới của Architecture Decisions, plan PCAR-8; NFR5, NFR12).
 *
 * <ul>
 *   <li>Lúc {@link ApplicationReadyEvent}: tag {@code brand} và {@code holiday-theme}, để cấu hình
 *       đổi bằng migration hiện trên web trong 30 giây; rồi tag {@code routes} của PCAR-52, tag
 *       {@code info-pages} của PCAR-152 và tag {@code fleet} của PCAR-154, mỗi tag trong một
 *       request riêng ({@link #STARTUP_REQUESTS}).
 *   <li>Story "Theme dịp lễ": gọi {@link #revalidate} với {@link RevalidationTag#HOLIDAY_THEME} sau
 *       khi transaction đổi theme commit.
 * </ul>
 *
 * <p>Mỗi lần gọi chạy trên một virtual thread riêng, nên người gọi không chờ web. Mỗi lần thử có
 * timeout 5 giây, kể cả lúc kết nối. Lỗi mạng, timeout hay 5xx thì thử lại, tối đa 3 lần trong 30
 * giây: lần 2 sau 2 giây, lần 3 sau 4 giây, tệ nhất 21 giây. 4xx và 3xx không thử lại. Hết lượt thì
 * log ERROR có correlation id; cache của web tự hết hạn sau 15 phút làm lưới đỡ.
 *
 * <p>{@code REVALIDATE_SECRET} thiếu hay dưới 32 byte, hay {@code APP_WEB_REVALIDATE_URL} thiếu hay
 * không phải URL http(s): app vẫn khởi động, log ERROR lúc khởi động, và không gọi web. Secret chỉ
 * nằm trong header {@code Authorization}, không bao giờ vào log.
 */
@Component
public class WebRevalidationClient {

  /** Timeout của một lần thử, kể cả lúc kết nối. */
  static final Duration ATTEMPT_TIMEOUT = Duration.ofSeconds(5);

  /** Chờ trước lần thử thứ 2; lần thứ 3 chờ gấp đôi. */
  static final Duration FIRST_RETRY_DELAY = Duration.ofSeconds(2);

  /** Mọi lần thử nằm trong khoảng này (NFR5). */
  static final Duration RETRY_WINDOW = Duration.ofSeconds(30);

  /** Thử lại tối đa 2 lần: 3 lần gọi tất cả. */
  static final int MAX_RETRIES = 2;

  static final double RETRY_DELAY_MULTIPLIER = 2.0;

  /** Độ dài tối thiểu của secret chung, tính bằng byte UTF-8 (NFR12). */
  static final int MIN_SECRET_BYTES = 32;

  /**
   * Các request lúc khởi động, gửi lần lượt. Webhook của web trả 400 cho cả request khi có một tag
   * lạ, nên {@code routes}, {@code info-pages} và {@code fleet} đi riêng: một bản web cũ, như sau
   * rollback, vẫn nhận các tag nó biết (mục "Làm mới web: một tag routes" của plan PCAR-52, mục
   * "Làm mới web" của plan PCAR-152 và plan PCAR-154).
   */
  static final List<List<RevalidationTag>> STARTUP_REQUESTS =
      List.of(
          List.of(RevalidationTag.BRAND, RevalidationTag.HOLIDAY_THEME),
          List.of(RevalidationTag.ROUTES),
          List.of(RevalidationTag.INFO_PAGES),
          List.of(RevalidationTag.FLEET));

  private static final Logger log = LoggerFactory.getLogger(WebRevalidationClient.class);

  /** Kết quả của một lần nhờ web làm mới. */
  public enum Outcome {
    /** Web trả 2xx: mọi tag đã được làm mới. */
    REVALIDATED,
    /** Web trả 4xx hay 3xx, hay lỗi không đáng thử lại: không thử lại. */
    REJECTED,
    /** Lỗi mạng, timeout hay 5xx tới hết lượt thử. */
    FAILED,
    /** Webhook chưa được cấu hình: không gọi web. */
    SKIPPED
  }

  private final String correlationIdMdcKey;
  private final List<String> configurationProblems;

  /** {@code null} khi webhook chưa được cấu hình. */
  private final WebRevalidationApi api;

  private final RetryTemplate retryTemplate;
  private final SimpleAsyncTaskExecutor executor;

  @Autowired
  public WebRevalidationClient(WebRevalidationProperties properties, LoggingProperties logging) {
    this(properties, logging, ATTEMPT_TIMEOUT, FIRST_RETRY_DELAY);
  }

  /** Cho test: timeout và khoảng chờ ngắn hơn của api. */
  WebRevalidationClient(
      WebRevalidationProperties properties,
      LoggingProperties logging,
      Duration attemptTimeout,
      Duration firstRetryDelay) {
    this.correlationIdMdcKey = logging.correlationIdMdcKey();
    this.configurationProblems = configurationProblems(properties);
    this.api = configurationProblems.isEmpty() ? createApi(properties, attemptTimeout) : null;
    this.retryTemplate = new RetryTemplate(retryPolicy(firstRetryDelay));
    this.executor = new SimpleAsyncTaskExecutor("web-revalidation-");
    executor.setVirtualThreads(true);
  }

  /**
   * Mỗi lần api khởi động: web lấy lại cấu hình thương hiệu, theme, tuyến, trang thông tin và đội
   * xe đang lưu.
   */
  @EventListener(ApplicationReadyEvent.class)
  public void onApplicationReady() {
    revalidateOnStartup();
  }

  /**
   * Gửi lần lượt các request của {@link #STARTUP_REQUESTS}: request sau đi khi request trước đã
   * xong, dù nó thành công hay không.
   *
   * @return một kết quả cho mỗi request, theo thứ tự gửi
   */
  CompletableFuture<List<Outcome>> revalidateOnStartup() {
    if (!configurationProblems.isEmpty()) {
      log.error(
          "Web revalidation is off: {}. The api will not call the webhook of web, whose cache"
              + " expires on its own after 15 minutes",
          String.join("; ", configurationProblems));
      return CompletableFuture.completedFuture(
          STARTUP_REQUESTS.stream().map(tags -> Outcome.SKIPPED).toList());
    }
    CompletableFuture<List<Outcome>> outcomes = CompletableFuture.completedFuture(List.of());
    for (List<RevalidationTag> tags : STARTUP_REQUESTS) {
      outcomes =
          outcomes.thenCompose(
              done ->
                  revalidate(tags.toArray(RevalidationTag[]::new))
                      .thenApply(outcome -> append(done, outcome)));
    }
    return outcomes;
  }

  private static List<Outcome> append(List<Outcome> outcomes, Outcome outcome) {
    var all = new ArrayList<>(outcomes);
    all.add(outcome);
    return List.copyOf(all);
  }

  /**
   * Nhờ web làm mới các tag, không chờ: lần gọi và các lần thử lại chạy trên một virtual thread
   * riêng, mang correlation id của request đang chạy, hay một id mới.
   *
   * @param tags ít nhất một tag; tag lặp lại chỉ gửi một lần
   * @return xong sau tối đa khoảng 21 giây, không bao giờ xong bằng exception
   * @throws IllegalArgumentException khi không có tag nào
   */
  public CompletableFuture<Outcome> revalidate(RevalidationTag... tags) {
    if (tags.length == 0) {
      throw new IllegalArgumentException("At least one tag is required");
    }
    List<String> values = Arrays.stream(tags).distinct().map(RevalidationTag::value).toList();
    String correlationId = currentOrNewCorrelationId();
    if (api == null) {
      log.warn(
          "Web revalidation of tags {} skipped: the webhook is not configured; correlationId={}",
          values,
          correlationId);
      return CompletableFuture.completedFuture(Outcome.SKIPPED);
    }
    return CompletableFuture.supplyAsync(
        () -> callWithCorrelationId(values, correlationId), executor);
  }

  static RetryPolicy retryPolicy(Duration firstRetryDelay) {
    return RetryPolicy.builder()
        .maxRetries(MAX_RETRIES)
        .delay(firstRetryDelay)
        .multiplier(RETRY_DELAY_MULTIPLIER)
        .timeout(RETRY_WINDOW)
        .predicate(WebRevalidationClient::isTransient)
        .build();
  }

  /** Lỗi mạng, timeout ({@link ResourceAccessException}) hay 5xx: đáng thử lại. */
  private static boolean isTransient(Throwable error) {
    return error instanceof ResourceAccessException || error instanceof HttpServerErrorException;
  }

  private Outcome callWithCorrelationId(List<String> tags, String correlationId) {
    MDC.put(correlationIdMdcKey, correlationId);
    try {
      return call(tags, correlationId);
    } finally {
      MDC.remove(correlationIdMdcKey);
    }
  }

  private Outcome call(List<String> tags, String correlationId) {
    var request = new WebRevalidationApi.RevalidateRequest(tags);
    var attempts = new AtomicInteger();
    try {
      ResponseEntity<Void> response =
          retryTemplate.execute(
              () -> {
                attempts.incrementAndGet();
                return api.revalidate(request);
              });
      if (response.getStatusCode().is2xxSuccessful()) {
        log.info(
            "Web revalidated tags {}: status {} at attempt {}; correlationId={}",
            tags,
            response.getStatusCode().value(),
            attempts.get(),
            correlationId);
        return Outcome.REVALIDATED;
      }
      log.error(
          "Web revalidation of tags {} failed without retry: status {}; correlationId={}",
          tags,
          response.getStatusCode().value(),
          correlationId);
      return Outcome.REJECTED;
    } catch (RetryException e) {
      Throwable last = e.getLastException();
      if (isTransient(last)) {
        log.error(
            "Web revalidation of tags {} failed after {} attempts; correlationId={}",
            tags,
            attempts.get(),
            correlationId,
            last);
        return Outcome.FAILED;
      }
      log.error(
          "Web revalidation of tags {} failed without retry; correlationId={}",
          tags,
          correlationId,
          last);
      return Outcome.REJECTED;
    }
  }

  private String currentOrNewCorrelationId() {
    String current = MDC.get(correlationIdMdcKey);
    return current != null ? current : UUID.randomUUID().toString();
  }

  private static List<String> configurationProblems(WebRevalidationProperties properties) {
    var problems = new ArrayList<String>();
    String url = properties.url();
    if (url == null || url.isBlank()) {
      problems.add("APP_WEB_REVALIDATE_URL is not set");
    } else if (!isHttpUrl(url)) {
      problems.add("APP_WEB_REVALIDATE_URL is not an http(s) URL");
    }
    String secret = properties.secret();
    if (secret == null || secret.isBlank()) {
      problems.add("REVALIDATE_SECRET is not set");
    } else if (secret.getBytes(UTF_8).length < MIN_SECRET_BYTES) {
      problems.add("REVALIDATE_SECRET is shorter than " + MIN_SECRET_BYTES + " bytes");
    }
    return List.copyOf(problems);
  }

  private static boolean isHttpUrl(String url) {
    try {
      URI uri = new URI(url);
      String scheme = uri.getScheme();
      return ("http".equalsIgnoreCase(scheme) || "https".equalsIgnoreCase(scheme))
          && uri.getHost() != null;
    } catch (URISyntaxException e) {
      return false;
    }
  }

  /**
   * RestClient riêng của webhook: HTTP/1.1, không đi theo redirect (secret chỉ tới {@code
   * APP_WEB_REVALIDATE_URL}), timeout {@code attemptTimeout} cho cả lúc kết nối và cả lần gọi.
   */
  private static WebRevalidationApi createApi(
      WebRevalidationProperties properties, Duration attemptTimeout) {
    HttpClient httpClient =
        HttpClient.newBuilder()
            .version(HttpClient.Version.HTTP_1_1)
            .followRedirects(HttpClient.Redirect.NEVER)
            .connectTimeout(attemptTimeout)
            .build();
    var requestFactory = new JdkClientHttpRequestFactory(httpClient);
    requestFactory.setReadTimeout(attemptTimeout);
    RestClient restClient =
        RestClient.builder()
            .baseUrl(properties.url())
            .requestFactory(requestFactory)
            .defaultHeader(HttpHeaders.AUTHORIZATION, "Bearer " + properties.secret())
            .build();
    return HttpServiceProxyFactory.builderFor(RestClientAdapter.create(restClient))
        .build()
        .createClient(WebRevalidationApi.class);
  }
}
