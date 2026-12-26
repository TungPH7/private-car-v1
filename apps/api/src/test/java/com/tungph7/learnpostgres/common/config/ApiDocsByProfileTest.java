package com.tungph7.learnpostgres.common.config;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.boot.Banner;
import org.springframework.boot.WebApplicationType;
import org.springframework.boot.builder.SpringApplicationBuilder;
import org.springframework.context.ConfigurableApplicationContext;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.env.Environment;

/**
 * Swagger UI và {@code /v3/api-docs} tắt ở profile {@code prod}, mở ở các profile khác (PCAR-153),
 * đọc từ đúng file cấu hình của app. Khi tắt thì hai đường dẫn đó trả 404: {@link
 * ApiDocsTurnedOffIntegrationTest}.
 */
class ApiDocsByProfileTest {

  /** Không auto-configuration, không component scan: chỉ có Environment của app. */
  @Configuration(proxyBeanMethods = false)
  static class NoBeans {}

  @ParameterizedTest(name = "profile {0}: api docs and Swagger UI enabled = {1}")
  @CsvSource({"prod, false", "staging, true", "dev, true"})
  @DisplayName("Production turns the api docs off, Development and Staging keep them")
  void onlyProductionTurnsTheApiDocsOff(String profile, boolean enabled) {
    try (ConfigurableApplicationContext context =
        new SpringApplicationBuilder(NoBeans.class)
            .web(WebApplicationType.NONE)
            .bannerMode(Banner.Mode.OFF)
            .logStartupInfo(false)
            .run("--spring.profiles.active=" + profile)) {
      Environment env = context.getEnvironment();

      assertThat(env.getRequiredProperty("springdoc.api-docs.enabled", Boolean.class))
          .isEqualTo(enabled);
      assertThat(env.getRequiredProperty("springdoc.swagger-ui.enabled", Boolean.class))
          .isEqualTo(enabled);
    }
  }
}
