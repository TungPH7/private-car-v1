package com.tungph7.learnpostgres.infrastructure.web;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.boot.Banner;
import org.springframework.boot.WebApplicationType;
import org.springframework.boot.builder.SpringApplicationBuilder;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.ConfigurableApplicationContext;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Import;

import com.tungph7.learnpostgres.common.logging.LoggingProperties;
import com.tungph7.learnpostgres.infrastructure.web.FakeWebServer.ReceivedRequest;
import com.tungph7.learnpostgres.infrastructure.web.FakeWebServer.Status;

/**
 * Khởi động thật của Spring Boot, với {@code application.yml} của api: {@code
 * ApplicationReadyEvent} gọi webhook của web, với URL và secret đọc từ {@code
 * APP_WEB_REVALIDATE_URL} và {@code REVALIDATE_SECRET} (NFR5), rồi ba lần nữa, mỗi lần một tag:
 * {@code routes} của PCAR-52, {@code info-pages} của PCAR-152 và {@code fleet} của PCAR-154. Không
 * cần DB: context chỉ có client và cấu hình của nó.
 */
class WebRevalidationStartupTest {

  /** Giá trị thử, không phải secret thật: 40 byte. */
  private static final String SECRET = "test-only-revalidate-secret-0123456789ab";

  @Configuration(proxyBeanMethods = false)
  @EnableConfigurationProperties({WebRevalidationProperties.class, LoggingProperties.class})
  @Import(WebRevalidationClient.class)
  static class ClientOnly {}

  @Test
  @DisplayName(
      "api sẵn sàng thì gọi webhook với brand và holiday-theme, rồi routes, info-pages và fleet,"
          + " mỗi tag trong request riêng, Bearer REVALIDATE_SECRET")
  void applicationReady_callsWebhookWithBrandAndThemeThenWithEachLaterTag() throws Exception {
    try (FakeWebServer web =
            FakeWebServer.start(
                new Status(200), new Status(200), new Status(200), new Status(200));
        ConfigurableApplicationContext context =
            new SpringApplicationBuilder(ClientOnly.class)
                .web(WebApplicationType.NONE)
                .bannerMode(Banner.Mode.OFF)
                .run(
                    "--spring.profiles.active=test",
                    "--APP_WEB_REVALIDATE_URL=" + web.url(),
                    "--REVALIDATE_SECRET=" + SECRET)) {
      web.awaitAnswers(4);

      assertThat(context.isRunning()).isTrue();
      assertThat(web.requests())
          .containsExactly(
              new ReceivedRequest(
                  "POST",
                  "/api/revalidate",
                  "Bearer " + SECRET,
                  "application/json",
                  "{\"tags\":[\"brand\",\"holiday-theme\"]}"),
              new ReceivedRequest(
                  "POST",
                  "/api/revalidate",
                  "Bearer " + SECRET,
                  "application/json",
                  "{\"tags\":[\"routes\"]}"),
              new ReceivedRequest(
                  "POST",
                  "/api/revalidate",
                  "Bearer " + SECRET,
                  "application/json",
                  "{\"tags\":[\"info-pages\"]}"),
              new ReceivedRequest(
                  "POST",
                  "/api/revalidate",
                  "Bearer " + SECRET,
                  "application/json",
                  "{\"tags\":[\"fleet\"]}"));
    }
  }
}
