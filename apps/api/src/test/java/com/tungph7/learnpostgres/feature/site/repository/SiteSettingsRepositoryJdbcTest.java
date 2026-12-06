package com.tungph7.learnpostgres.feature.site.repository;

import static org.assertj.core.api.Assertions.assertThat;

import java.sql.Timestamp;
import java.time.Instant;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.jdbc.test.autoconfigure.AutoConfigureTestDatabase;
import org.springframework.boot.jdbc.test.autoconfigure.JdbcTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.simple.JdbcClient;

import com.tungph7.learnpostgres.AbstractContainerBaseTest;
import com.tungph7.learnpostgres.feature.site.domain.SiteSettings;

/**
 * {@link SiteSettingsRepository} trên dòng {@code app.site_settings} mà V21 seed. Mỗi test chạy
 * trong transaction của {@code @JdbcTest}, rollback cuối test: dòng seed không đổi cho test khác.
 */
@JdbcTest
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@Import(SiteSettingsRepository.class)
class SiteSettingsRepositoryJdbcTest extends AbstractContainerBaseTest {

  @Autowired SiteSettingsRepository repository;
  @Autowired JdbcClient jdbc;

  @Test
  void current_onTheSeedOfV21_readsTheBrandTheThemeAndNoChannel() {
    SiteSettings settings = repository.current();

    assertThat(settings.brandName()).isEqualTo("Lantern Drivers");
    assertThat(settings.holidayThemeCode()).isEqualTo("default");
    assertThat(settings.whatsappNumber()).isNull();
    assertThat(settings.zaloNumber()).isNull();
    assertThat(settings.phoneNumber()).isNull();
    assertThat(settings.messengerId()).isNull();
    assertThat(settings.kakaotalkId()).isNull();
    assertThat(settings.lineId()).isNull();
    assertThat(settings.updatedAt()).isNotNull();
  }

  @Test
  void current_withChannels_readsEachChannelFromItsColumn() {
    jdbc.sql(
            """
            UPDATE app.site_settings
            SET whatsapp_number = '15555550100', zalo_number = '15555550101',
                phone_number = '15555550102', messenger_id = 'lantern.messenger',
                kakaotalk_id = 'lantern.kakao', line_id = 'lantern.line'
            WHERE id = 1
            """)
        .update();

    SiteSettings settings = repository.current();

    assertThat(settings.whatsappNumber()).isEqualTo("15555550100");
    assertThat(settings.zaloNumber()).isEqualTo("15555550101");
    assertThat(settings.phoneNumber()).isEqualTo("15555550102");
    assertThat(settings.messengerId()).isEqualTo("lantern.messenger");
    assertThat(settings.kakaotalkId()).isEqualTo("lantern.kakao");
    assertThat(settings.lineId()).isEqualTo("lantern.line");
  }

  @Test
  void current_whenTheThemeChangedAfterTheLastUpdate_givesTheThemeChangeAsUpdatedAt() {
    Instant themeChange = Instant.parse("2099-01-01T00:00:00Z");
    jdbc.sql("UPDATE app.site_settings SET holiday_theme_changed_at = :at WHERE id = 1")
        .param("at", Timestamp.from(themeChange))
        .update();

    assertThat(repository.current().updatedAt()).isEqualTo(themeChange);
  }

  @Test
  void current_whenTheSettingsChangedAfterTheTheme_givesTheirUpdateAsUpdatedAt() {
    jdbc.sql(
            """
            UPDATE app.site_settings
            SET holiday_theme_changed_at = '2001-01-01T00:00:00Z', brand_name = 'Lantern'
            WHERE id = 1
            """)
        .update();
    Instant updatedAt =
        jdbc.sql("SELECT updated_at FROM app.site_settings WHERE id = 1")
            .query(Timestamp.class)
            .single()
            .toInstant();

    SiteSettings settings = repository.current();

    assertThat(settings.brandName()).isEqualTo("Lantern");
    assertThat(settings.updatedAt())
        .isEqualTo(updatedAt)
        .isAfter(Instant.parse("2001-01-01T00:00:00Z"));
  }
}
