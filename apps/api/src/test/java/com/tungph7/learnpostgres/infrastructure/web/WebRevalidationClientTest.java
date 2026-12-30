package com.tungph7.learnpostgres.infrastructure.web;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatIllegalArgumentException;

import java.time.Duration;
import java.util.List;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.TimeUnit;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.slf4j.MDC;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.core.retry.RetryPolicy;
import org.springframework.http.HttpStatus;
import org.springframework.util.backoff.BackOffExecution;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.HttpServerErrorException;
import org.springframework.web.client.ResourceAccessException;

import com.tungph7.learnpostgres.common.logging.LoggingProperties;
import com.tungph7.learnpostgres.infrastructure.web.FakeWebServer.Drop;
import com.tungph7.learnpostgres.infrastructure.web.FakeWebServer.Hang;
import com.tungph7.learnpostgres.infrastructure.web.FakeWebServer.ReceivedRequest;
import com.tungph7.learnpostgres.infrastructure.web.FakeWebServer.Status;
import com.tungph7.learnpostgres.infrastructure.web.WebRevalidationClient.Outcome;

/**
 * Client gọi webhook làm mới của web (API Contract "Webhook làm mới của web" của plan PCAR-8; NFR5,
 * NFR12), với một web giả thật trên cổng trống. Test dùng timeout 300 ms và khoảng chờ 10 ms, 20 ms
 * thay cho 5 giây, 2 giây, 4 giây của api; nhóm {@code PolicyOfTheApi} kiểm các số đó. Test đếm
 * đúng một request cho mỗi lần gọi dùng timeout 5 giây: trên máy CI bận, lần gọi HTTP thật đầu tiên
 * có thể quá 300 ms, client thử lại và web giả đếm hai request.
 */
@ExtendWith(OutputCaptureExtension.class)
class WebRevalidationClientTest {

  /** Giá trị thử, không phải secret thật: 40 byte. */
  private static final String SECRET = "test-only-revalidate-secret-0123456789ab";

  private static final Duration TEST_ATTEMPT_TIMEOUT = Duration.ofMillis(300);

  /** Cho test đếm đúng một request mỗi lần gọi: đủ dài để lần gọi chậm không bị thử lại. */
  private static final Duration ONE_REQUEST_TIMEOUT = Duration.ofSeconds(5);

  private static final Duration TEST_FIRST_RETRY_DELAY = Duration.ofMillis(10);
  private static final long WAIT_SECONDS = 10;

  private static WebRevalidationClient client(String url, String secret) {
    return client(url, secret, TEST_ATTEMPT_TIMEOUT);
  }

  private static WebRevalidationClient client(String url, String secret, Duration attemptTimeout) {
    return new WebRevalidationClient(
        new WebRevalidationProperties(url, secret),
        new LoggingProperties(null, null, 0),
        attemptTimeout,
        TEST_FIRST_RETRY_DELAY);
  }

  private static <T> T await(CompletableFuture<T> outcome) throws Exception {
    return outcome.get(WAIT_SECONDS, TimeUnit.SECONDS);
  }

  @Nested
  @DisplayName("Web trả 200")
  class Success {

    @Test
    @DisplayName("POST một lần tới APP_WEB_REVALIDATE_URL, Bearer secret, body JSON có các tag")
    void revalidate_whenWebAnswers200_postsTagsWithBearerSecretOnce() throws Exception {
      try (FakeWebServer web = FakeWebServer.start(new Status(200))) {
        Outcome outcome =
            await(
                client(web.url(), SECRET, ONE_REQUEST_TIMEOUT)
                    .revalidate(RevalidationTag.BRAND, RevalidationTag.HOLIDAY_THEME));

        assertThat(outcome).isEqualTo(Outcome.REVALIDATED);
        assertThat(web.requests())
            .singleElement()
            .isEqualTo(
                new ReceivedRequest(
                    "POST",
                    "/api/revalidate",
                    "Bearer " + SECRET,
                    "application/json",
                    "{\"tags\":[\"brand\",\"holiday-theme\"]}"));
      }
    }

    @Test
    @DisplayName("một tag lặp lại chỉ gửi một lần: web từ chối tag trùng")
    void revalidate_withRepeatedTag_sendsItOnce() throws Exception {
      try (FakeWebServer web = FakeWebServer.start(new Status(200))) {
        await(
            client(web.url(), SECRET, ONE_REQUEST_TIMEOUT)
                .revalidate(RevalidationTag.HOLIDAY_THEME, RevalidationTag.HOLIDAY_THEME));

        assertThat(web.requests())
            .singleElement()
            .extracting(ReceivedRequest::body)
            .isEqualTo("{\"tags\":[\"holiday-theme\"]}");
      }
    }

    @Test
    @DisplayName("log INFO có mã trả về, các tag và correlation id, không có secret")
    void revalidate_whenWebAnswers200_logsInfoWithoutSecret(CapturedOutput output)
        throws Exception {
      try (FakeWebServer web = FakeWebServer.start(new Status(200))) {
        await(client(web.url(), SECRET).revalidate(RevalidationTag.BRAND));
      }

      assertThat(output.getAll().lines().filter(line -> line.contains("Web revalidated")))
          .singleElement()
          .satisfies(
              line ->
                  assertThat(line)
                      .contains("INFO")
                      .contains("200")
                      .contains("brand")
                      .contains("correlationId="));
      assertThat(output.getAll()).doesNotContain(SECRET);
    }

    @Test
    @DisplayName("không chờ web: trả ngay, future xong khi web trả lời")
    void revalidate_returnsBeforeWebAnswers() throws Exception {
      try (FakeWebServer web = FakeWebServer.start(new Hang(200))) {
        CompletableFuture<Outcome> outcome =
            client(web.url(), SECRET, ONE_REQUEST_TIMEOUT).revalidate(RevalidationTag.BRAND);

        web.awaitRequests(1);
        assertThat(outcome).isNotDone();

        web.release();
        assertThat(await(outcome)).isEqualTo(Outcome.REVALIDATED);
      }
    }

    @Test
    @DisplayName("không có tag nào là lỗi lập trình: web đòi 1–10 tag")
    void revalidate_withoutTags_throwsIllegalArgumentException() {
      WebRevalidationClient client = client("http://127.0.0.1:9/api/revalidate", SECRET);

      assertThatIllegalArgumentException().isThrownBy(client::revalidate);
    }
  }

  @Nested
  @DisplayName("Thử lại khi lỗi mạng, 5xx hay timeout")
  class Retry {

    @Test
    @DisplayName("503 rồi 200: thử lần 2 và thành công")
    void revalidate_whenWebAnswers503Then200_retriesAndSucceeds() throws Exception {
      try (FakeWebServer web = FakeWebServer.start(new Status(503), new Status(200))) {
        Outcome outcome = await(client(web.url(), SECRET).revalidate(RevalidationTag.BRAND));

        assertThat(outcome).isEqualTo(Outcome.REVALIDATED);
        assertThat(web.requests()).hasSize(2);
      }
    }

    @Test
    @DisplayName("hết timeout hai lần rồi 200: thử tới lần 3 và thành công")
    void revalidate_whenWebTimesOutTwice_retriesAndSucceedsAtThirdAttempt() throws Exception {
      try (FakeWebServer web = FakeWebServer.start(new Hang(200), new Hang(200), new Status(200))) {
        Outcome outcome = await(client(web.url(), SECRET).revalidate(RevalidationTag.BRAND));

        assertThat(outcome).isEqualTo(Outcome.REVALIDATED);
        assertThat(web.requests()).hasSize(3);
      }
    }

    @Test
    @DisplayName("kết nối bị đóng không trả lời rồi 200: thử lần 2 và thành công")
    void revalidate_whenConnectionDrops_retriesAndSucceeds() throws Exception {
      try (FakeWebServer web = FakeWebServer.start(new Drop(), new Status(200))) {
        Outcome outcome = await(client(web.url(), SECRET).revalidate(RevalidationTag.BRAND));

        assertThat(outcome).isEqualTo(Outcome.REVALIDATED);
        assertThat(web.requests()).hasSize(2);
      }
    }

    @Test
    @DisplayName("ba lần 500: dừng sau lần 3, log ERROR có correlation id, không có secret")
    void revalidate_whenAllThreeAttemptsFail_stopsAndLogsErrorWithoutSecret(CapturedOutput output)
        throws Exception {
      try (FakeWebServer web =
          FakeWebServer.start(new Status(500), new Status(500), new Status(500), new Status(200))) {
        Outcome outcome =
            await(
                client(web.url(), SECRET)
                    .revalidate(RevalidationTag.BRAND, RevalidationTag.HOLIDAY_THEME));

        assertThat(outcome).isEqualTo(Outcome.FAILED);
        assertThat(web.requests()).hasSize(3);
      }

      assertThat(output.getAll().lines().filter(line -> line.contains("Web revalidation")))
          .filteredOn(line -> line.contains("ERROR"))
          .singleElement()
          .satisfies(
              line ->
                  assertThat(line)
                      .contains("3 attempts")
                      .contains("[brand, holiday-theme]")
                      .containsPattern("correlationId=[0-9a-f-]{36}"));
      assertThat(output.getAll()).doesNotContain(SECRET);
    }

    @Test
    @DisplayName("web không chạy: dừng sau lần 3 và log ERROR")
    void revalidate_whenWebIsDown_stopsAfterThreeAttempts(CapturedOutput output) throws Exception {
      String url;
      try (FakeWebServer stopped = FakeWebServer.start()) {
        url = stopped.url();
      }

      Outcome outcome = await(client(url, SECRET).revalidate(RevalidationTag.BRAND));

      assertThat(outcome).isEqualTo(Outcome.FAILED);
      assertThat(output.getAll()).contains("3 attempts").doesNotContain(SECRET);
    }

    @Test
    @DisplayName("correlation id của request đang chạy đi theo log của lần gọi")
    void revalidate_inRequestWithCorrelationId_logsThatId(CapturedOutput output) throws Exception {
      try (FakeWebServer web =
          FakeWebServer.start(new Status(500), new Status(500), new Status(500))) {
        MDC.put("correlationId", "corr-test-0001");
        try {
          await(client(web.url(), SECRET).revalidate(RevalidationTag.HOLIDAY_THEME));
        } finally {
          MDC.remove("correlationId");
        }
      }

      assertThat(output.getAll()).contains("correlationId=corr-test-0001");
    }
  }

  @Nested
  @DisplayName("Không thử lại 4xx")
  class ClientError {

    @ParameterizedTest(name = "{0}")
    @ValueSource(ints = {400, 401, 404, 405})
    @DisplayName("4xx: một lần, không thử lại, log ERROR không có secret")
    void revalidate_whenWebAnswers4xx_doesNotRetry(int status, CapturedOutput output)
        throws Exception {
      try (FakeWebServer web = FakeWebServer.start(new Status(status), new Status(200))) {
        Outcome outcome =
            await(client(web.url(), SECRET, ONE_REQUEST_TIMEOUT).revalidate(RevalidationTag.BRAND));

        assertThat(outcome).isEqualTo(Outcome.REJECTED);
        assertThat(web.requests()).hasSize(1);
      }

      assertThat(output.getAll().lines().filter(line -> line.contains("Web revalidation")))
          .filteredOn(line -> line.contains("ERROR"))
          .singleElement()
          .satisfies(line -> assertThat(line).contains("without retry").contains("correlationId="));
      assertThat(output.getAll()).doesNotContain(SECRET);
    }

    @Test
    @DisplayName("3xx: không đi theo redirect, không gửi secret tới nơi khác, log ERROR")
    void revalidate_whenWebRedirects_doesNotFollow(CapturedOutput output) throws Exception {
      try (FakeWebServer web = FakeWebServer.start(new Status(307))) {
        Outcome outcome =
            await(client(web.url(), SECRET, ONE_REQUEST_TIMEOUT).revalidate(RevalidationTag.BRAND));

        assertThat(outcome).isEqualTo(Outcome.REJECTED);
        assertThat(web.requests()).hasSize(1);
      }

      assertThat(output.getAll()).contains("307").contains("ERROR");
    }
  }

  @Nested
  @DisplayName("Thiếu cấu hình: không gọi")
  class NotConfigured {

    @Test
    @DisplayName("thiếu REVALIDATE_SECRET: không gọi web")
    void revalidate_whenSecretMissing_doesNotCall() throws Exception {
      try (FakeWebServer web = FakeWebServer.start()) {
        Outcome outcome = await(client(web.url(), "").revalidate(RevalidationTag.BRAND));

        assertThat(outcome).isEqualTo(Outcome.SKIPPED);
        assertThat(web.requests()).isEmpty();
      }
    }

    @Test
    @DisplayName("REVALIDATE_SECRET 31 byte: không gọi web")
    void revalidate_whenSecretShorterThan32Bytes_doesNotCall() throws Exception {
      try (FakeWebServer web = FakeWebServer.start()) {
        Outcome outcome =
            await(client(web.url(), "a".repeat(31)).revalidate(RevalidationTag.BRAND));

        assertThat(outcome).isEqualTo(Outcome.SKIPPED);
        assertThat(web.requests()).isEmpty();
      }
    }

    @Test
    @DisplayName("đếm byte UTF-8, không đếm ký tự: 16 chữ é là 32 byte, đủ")
    void revalidate_whenSecretHas32BytesIn16Chars_calls() throws Exception {
      try (FakeWebServer web = FakeWebServer.start()) {
        Outcome outcome =
            await(
                client(web.url(), "é".repeat(16), ONE_REQUEST_TIMEOUT)
                    .revalidate(RevalidationTag.BRAND));

        assertThat(outcome).isEqualTo(Outcome.REVALIDATED);
        assertThat(web.requests()).hasSize(1);
      }
    }

    @Test
    @DisplayName("đếm byte UTF-8: 15 chữ é và một chữ a là 31 byte, thiếu")
    void revalidate_whenSecretHas31BytesIn16Chars_doesNotCall() throws Exception {
      try (FakeWebServer web = FakeWebServer.start()) {
        Outcome outcome =
            await(client(web.url(), "é".repeat(15) + "a").revalidate(RevalidationTag.BRAND));

        assertThat(outcome).isEqualTo(Outcome.SKIPPED);
        assertThat(web.requests()).isEmpty();
      }
    }

    @ParameterizedTest(name = "\"{0}\"")
    @ValueSource(strings = {"", "web:3000/api/revalidate", "ftp://web/api/revalidate", "http://"})
    @DisplayName("APP_WEB_REVALIDATE_URL thiếu hay không phải URL http(s): không gọi")
    void revalidate_whenUrlMissingOrNotHttp_doesNotCall(String url) throws Exception {
      Outcome outcome = await(client(url, SECRET).revalidate(RevalidationTag.BRAND));

      assertThat(outcome).isEqualTo(Outcome.SKIPPED);
    }

    @Test
    @DisplayName("lúc khởi động: log ERROR nêu biến thiếu, không lộ secret, không gọi web")
    void revalidateOnStartup_whenSecretTooShort_logsErrorAndDoesNotCall(CapturedOutput output)
        throws Exception {
      String shortSecret = "short-test-secret";
      try (FakeWebServer web = FakeWebServer.start()) {
        List<Outcome> outcomes = await(client(web.url(), shortSecret).revalidateOnStartup());

        assertThat(outcomes).hasSize(4).containsOnly(Outcome.SKIPPED);
        assertThat(web.requests()).isEmpty();
      }

      assertThat(output.getAll().lines().filter(line -> line.contains("REVALIDATE_SECRET")))
          .singleElement()
          .satisfies(line -> assertThat(line).contains("ERROR").contains("32 bytes"));
      assertThat(output.getAll()).doesNotContain(shortSecret);
    }

    @Test
    @DisplayName("lúc khởi động: thiếu APP_WEB_REVALIDATE_URL cũng log ERROR")
    void revalidateOnStartup_whenUrlMissing_logsError(CapturedOutput output) throws Exception {
      await(client("", SECRET).revalidateOnStartup());

      assertThat(output.getAll().lines().filter(line -> line.contains("APP_WEB_REVALIDATE_URL")))
          .singleElement()
          .satisfies(line -> assertThat(line).contains("ERROR"));
    }

    @Test
    @DisplayName("toString của cấu hình không lộ secret")
    void propertiesToString_hidesSecret() {
      assertThat(new WebRevalidationProperties("http://web:3000/api/revalidate", SECRET))
          .hasToString(
              "WebRevalidationProperties[url=http://web:3000/api/revalidate, secret=<hidden>]");
    }
  }

  @Nested
  @DisplayName("Lúc khởi động")
  class Startup {

    @Test
    @DisplayName(
        "đủ cấu hình: brand và holiday-theme trong một request, rồi routes, info-pages và fleet,"
            + " mỗi tag trong request riêng")
    void revalidateOnStartup_whenConfigured_revalidatesBrandAndThemeThenEachLaterTagApart()
        throws Exception {
      try (FakeWebServer web =
          FakeWebServer.start(new Status(200), new Status(200), new Status(200), new Status(200))) {
        List<Outcome> outcomes =
            await(client(web.url(), SECRET, ONE_REQUEST_TIMEOUT).revalidateOnStartup());

        assertThat(outcomes).hasSize(4).containsOnly(Outcome.REVALIDATED);
        assertThat(web.requests())
            .extracting(ReceivedRequest::body)
            .containsExactly(
                "{\"tags\":[\"brand\",\"holiday-theme\"]}",
                "{\"tags\":[\"routes\"]}",
                "{\"tags\":[\"info-pages\"]}",
                "{\"tags\":[\"fleet\"]}");
      }
    }

    @Test
    @DisplayName(
        "web cũ trả 400 cho fleet: log ERROR, brand, holiday-theme, routes và info-pages vẫn được"
            + " làm mới")
    void revalidateOnStartup_whenAnOldWebRejectsTheFleet_logsItAndKeepsTheOtherTags(
        CapturedOutput output) throws Exception {
      try (FakeWebServer web =
          FakeWebServer.start(new Status(200), new Status(200), new Status(200), new Status(400))) {
        List<Outcome> outcomes =
            await(client(web.url(), SECRET, ONE_REQUEST_TIMEOUT).revalidateOnStartup());

        assertThat(outcomes)
            .containsExactly(
                Outcome.REVALIDATED, Outcome.REVALIDATED, Outcome.REVALIDATED, Outcome.REJECTED);
        assertThat(web.requests()).hasSize(4);
      }

      assertThat(output.getAll().lines().filter(line -> line.contains("tags [fleet] failed")))
          .singleElement()
          .satisfies(line -> assertThat(line).contains("ERROR").contains("correlationId="));
      // Mã của web nằm trong exception in ngay dưới dòng đó.
      assertThat(output.getAll()).contains("400 Bad Request").doesNotContain(SECRET);
    }

    @Test
    @DisplayName("brand và holiday-theme bị từ chối: vẫn gửi routes, info-pages và fleet")
    void revalidateOnStartup_whenBrandAndThemeAreRejected_stillSendsTheOtherTags()
        throws Exception {
      try (FakeWebServer web =
          FakeWebServer.start(new Status(400), new Status(200), new Status(200), new Status(200))) {
        List<Outcome> outcomes =
            await(client(web.url(), SECRET, ONE_REQUEST_TIMEOUT).revalidateOnStartup());

        assertThat(outcomes)
            .containsExactly(
                Outcome.REJECTED, Outcome.REVALIDATED, Outcome.REVALIDATED, Outcome.REVALIDATED);
        assertThat(web.requests())
            .extracting(ReceivedRequest::body)
            .endsWith(
                "{\"tags\":[\"routes\"]}", "{\"tags\":[\"info-pages\"]}", "{\"tags\":[\"fleet\"]}");
      }
    }
  }

  @Nested
  @DisplayName("Số của api: timeout 5 giây, 3 lần trong 30 giây, chờ 2 giây rồi 4 giây")
  class PolicyOfTheApi {

    @Test
    @DisplayName("mỗi lần gọi có timeout 5 giây")
    void attemptTimeout_isFiveSeconds() {
      assertThat(WebRevalidationClient.ATTEMPT_TIMEOUT).isEqualTo(Duration.ofSeconds(5));
    }

    @Test
    @DisplayName("lần 2 sau 2 giây, lần 3 sau 4 giây, rồi dừng")
    void retryPolicy_waitsTwoThenFourSeconds_thenStops() {
      BackOffExecution backOff =
          WebRevalidationClient.retryPolicy(WebRevalidationClient.FIRST_RETRY_DELAY)
              .getBackOff()
              .start();

      assertThat(backOff.nextBackOff()).isEqualTo(2_000);
      assertThat(backOff.nextBackOff()).isEqualTo(4_000);
      assertThat(backOff.nextBackOff()).isEqualTo(BackOffExecution.STOP);
    }

    @Test
    @DisplayName("mọi lần thử nằm trong 30 giây")
    void retryPolicy_hasThirtySecondWindow() {
      RetryPolicy policy =
          WebRevalidationClient.retryPolicy(WebRevalidationClient.FIRST_RETRY_DELAY);

      assertThat(policy.getTimeout()).isEqualTo(Duration.ofSeconds(30));
    }

    @Test
    @DisplayName("thử lại lỗi mạng, timeout và 5xx; không thử lại 4xx")
    void retryPolicy_retriesNetworkErrorsAnd5xxOnly() {
      RetryPolicy policy =
          WebRevalidationClient.retryPolicy(WebRevalidationClient.FIRST_RETRY_DELAY);

      assertThat(policy.shouldRetry(new ResourceAccessException("timeout"))).isTrue();
      assertThat(policy.shouldRetry(new HttpServerErrorException(HttpStatus.BAD_GATEWAY))).isTrue();
      assertThat(policy.shouldRetry(new HttpClientErrorException(HttpStatus.UNAUTHORIZED)))
          .isFalse();
      assertThat(policy.shouldRetry(new IllegalStateException("bug"))).isFalse();
    }
  }
}
