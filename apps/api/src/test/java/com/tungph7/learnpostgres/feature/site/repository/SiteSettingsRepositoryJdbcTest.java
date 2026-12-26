package com.tungph7.learnpostgres.feature.site.repository;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.entry;

import java.sql.Timestamp;
import java.time.Instant;
import java.time.LocalTime;
import java.util.UUID;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.jdbc.test.autoconfigure.AutoConfigureTestDatabase;
import org.springframework.boot.jdbc.test.autoconfigure.JdbcTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.simple.JdbcClient;

import com.tungph7.learnpostgres.AbstractContainerBaseTest;
import com.tungph7.learnpostgres.feature.site.domain.SiteSettings;
import com.tungph7.learnpostgres.feature.site.domain.SiteSettings.QrImage;

/**
 * {@link SiteSettingsRepository} trên các dòng mà V21 và V25 seed. Mỗi test chạy trong transaction
 * của {@code @JdbcTest}, rollback cuối test: dòng seed không đổi cho test khác.
 */
@JdbcTest
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@Import(SiteSettingsRepository.class)
class SiteSettingsRepositoryJdbcTest extends AbstractContainerBaseTest {

  /** Key của ảnh mã QR thử trên nơi lưu, 32 chữ hex. */
  private static final String QR_IMAGE_ID = "ab".repeat(16);

  @Autowired SiteSettingsRepository repository;
  @Autowired JdbcClient jdbc;

  @Test
  void current_onTheRowsOfTheMigrations_readsTheBrandTheThemeAndNoContact() {
    SiteSettings settings = repository.current();

    assertThat(settings.brandName()).isEqualTo("Lantern Drivers");
    assertThat(settings.holidayThemeCode()).isEqualTo("default");
    assertThat(settings.enabledChannels()).isEmpty();
    assertThat(settings.wechatQr()).isNull();
    assertThat(settings.address()).isNull();
    assertThat(settings.mapEmbedUrl()).isNull();
    assertThat(settings.replyFrom()).isNull();
    assertThat(settings.replyTo()).isNull();
    assertThat(settings.contactEmail()).isNull();
    assertThat(settings.updatedAt()).isNotNull();
  }

  @Test
  void current_givesTheOpeningMessagesInTheOrderOfTheLocales() {
    assertThat(repository.current().openingMessages().keySet())
        .containsExactly("en", "vi", "ko", "zh", "ja", "fr");
  }

  @Test
  void current_readsOnlyTheEnabledChannels() {
    setChannel("whatsapp", "15555550100", true);
    setChannel("wechat", "lantern.wechat", true);
    setChannel("zalo", "15555550101", false);

    assertThat(repository.current().enabledChannels())
        .containsOnly(entry("whatsapp", "15555550100"), entry("wechat", "lantern.wechat"));
  }

  @Test
  void current_withWechatOn_readsItsQrImage() {
    setChannel("wechat", "lantern.wechat", true);
    attachAQrImage();

    assertThat(repository.current().wechatQr()).isEqualTo(new QrImage(QR_IMAGE_ID, 828, 1124));
  }

  @Test
  void current_withWechatOff_doesNotReadItsQrImage() {
    setChannel("wechat", "lantern.wechat", false);
    attachAQrImage();

    assertThat(repository.current().wechatQr()).isNull();
  }

  @Test
  void current_readsTheContactInfo() {
    jdbc.sql(
            """
            UPDATE app.contact_settings
            SET address = 'Huế', map_embed_url = 'https://www.google.com/maps/embed?pb=!1m14',
                reply_from = '06:00', reply_to = '23:30'
            """)
        .update();
    jdbc.sql("UPDATE app.site_settings SET contact_email = 'hello@lanterndrivers.test'").update();

    SiteSettings settings = repository.current();

    assertThat(settings.address()).isEqualTo("Huế");
    assertThat(settings.mapEmbedUrl()).isEqualTo("https://www.google.com/maps/embed?pb=!1m14");
    assertThat(settings.replyFrom()).isEqualTo(LocalTime.of(6, 0));
    assertThat(settings.replyTo()).isEqualTo(LocalTime.of(23, 30));
    assertThat(settings.contactEmail()).isEqualTo("hello@lanterndrivers.test");
  }

  @Test
  void current_whenTheContactFormWasSavedLast_givesThatAsUpdatedAt() {
    Instant saved = Instant.parse("2099-01-01T00:00:00Z");
    jdbc.sql("UPDATE app.contact_settings SET saved_at = :at")
        .param("at", Timestamp.from(saved))
        .update();

    assertThat(repository.current().updatedAt()).isEqualTo(saved);
  }

  private void setChannel(String channel, String value, boolean enabled) {
    jdbc.sql("UPDATE app.contact_channels SET value = ?, is_enabled = ? WHERE channel = ?")
        .params(value, enabled, channel)
        .update();
  }

  private void attachAQrImage() {
    UUID image =
        jdbc.sql(
                """
                INSERT INTO app.images (storage_key, content_type, width, height, byte_size)
                VALUES (?, 'image/jpeg', 828, 1124, 1000)
                RETURNING id
                """)
            .param(QR_IMAGE_ID)
            .query(UUID.class)
            .single();
    jdbc.sql("UPDATE app.contact_settings SET wechat_qr_image_id = ?").param(image).update();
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
