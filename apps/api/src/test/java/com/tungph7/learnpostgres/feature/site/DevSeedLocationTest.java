package com.tungph7.learnpostgres.feature.site;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.boot.Banner;
import org.springframework.boot.WebApplicationType;
import org.springframework.boot.builder.SpringApplicationBuilder;
import org.springframework.boot.context.properties.bind.Bindable;
import org.springframework.boot.context.properties.bind.Binder;
import org.springframework.context.ConfigurableApplicationContext;
import org.springframework.context.annotation.Configuration;

/**
 * Seed kênh thử của Development (NFR19) chỉ chạy ở profile {@code dev}: chỉ {@code
 * application-dev.yml} thêm {@code classpath:db/seed/dev} vào {@code spring.flyway.locations}.
 * Staging và Production có profile {@code staging}, {@code prod}, nên mọi kênh trống (AC31).
 *
 * <p>Test nạp đúng file cấu hình của app với từng profile, không bean nào, không DB. Seed chạy hay
 * không khi có location đó là việc của {@code SiteSchemaMigrationTest}.
 */
class DevSeedLocationTest {

  /** Không auto-configuration, không component scan: chỉ có Environment của app. */
  @Configuration(proxyBeanMethods = false)
  static class NoBeans {}

  private static List<String> flywayLocations(String profile) {
    try (ConfigurableApplicationContext context =
        new SpringApplicationBuilder(NoBeans.class)
            .web(WebApplicationType.NONE)
            .bannerMode(Banner.Mode.OFF)
            .logStartupInfo(false)
            .run("--spring.profiles.active=" + profile)) {
      return Binder.get(context.getEnvironment())
          .bind("spring.flyway.locations", Bindable.listOf(String.class))
          .get();
    }
  }

  @ParameterizedTest
  @ValueSource(strings = {"staging", "prod", "test"})
  @DisplayName("Profile staging, prod và test chỉ có migration, không có seed của dev")
  void otherProfilesHaveOnlyTheMigrations(String profile) {
    assertThat(flywayLocations(profile)).containsExactly("classpath:db/migration");
  }

  @Test
  @DisplayName("Profile dev có migration và seed kênh thử của dev")
  void theDevProfileAddsTheDevSeed() {
    assertThat(flywayLocations("dev"))
        .containsExactly("classpath:db/migration", "classpath:db/seed/dev");
  }
}
