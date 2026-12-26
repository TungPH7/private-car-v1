package com.tungph7.learnpostgres.feature.site.integration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.Instant;
import java.util.List;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

import com.tungph7.learnpostgres.AbstractContainerBaseTest;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

/**
 * {@code GET /api/v1/site-settings} end-to-end trên Postgres thật: dòng V21 và V25, bộ lọc của
 * SecurityConfig, hình JSON của API Contract "Cài đặt site" (docs/specs/PCAR-8/plan.md) và "Cài đặt
 * site công khai" (docs/specs/PCAR-152/plan.md). Kênh đang tắt không để lại gì trong response (NFR6
 * của PCAR-152).
 */
@SpringBootTest
@AutoConfigureMockMvc
class SiteSettingsIntegrationTest extends AbstractContainerBaseTest {

  private static final String PATH = "/api/v1/site-settings";

  /** Key của ảnh mã QR thử trên nơi lưu, 32 chữ hex. */
  private static final String QR_IMAGE_ID = "ef".repeat(16);

  @Autowired MockMvc mockMvc;
  @Autowired ObjectMapper json;
  @Autowired JdbcClient jdbc;
  @Autowired PlatformTransactionManager transactionManager;

  @AfterEach
  void restoreTheRowsOfTheMigrations() {
    commit(
        """
        UPDATE app.site_settings
        SET brand_name = 'Lantern Drivers', holiday_theme_code = 'default', contact_email = NULL,
            whatsapp_number = NULL, zalo_number = NULL, phone_number = NULL,
            messenger_id = NULL, kakaotalk_id = NULL, line_id = NULL
        WHERE id = 1
        """);
    commit("UPDATE app.contact_channels SET value = NULL, is_enabled = false");
    commit(
        """
        UPDATE app.contact_settings
        SET address = NULL, map_embed_url = NULL, reply_from = NULL, reply_to = NULL,
            wechat_qr_image_id = NULL
        """);
    commit("DELETE FROM app.images WHERE storage_key = '" + QR_IMAGE_ID + "'");
  }

  @Test
  void get_withoutAToken_givesTheSettingsOfTheContract() throws Exception {
    JsonNode body = read(get(PATH));

    assertThat(body.propertyNames())
        .containsExactlyInAnyOrder(
            "brandName",
            "holidayTheme",
            "contactChannels",
            "wechatQr",
            "openingMessages",
            "contactInfo",
            "updatedAt");
    assertThat(body.get("brandName").asString()).isEqualTo("Lantern Drivers");
    assertThat(body.get("holidayTheme").asString()).isEqualTo("default");
    assertThat(body.get("contactChannels").isObject()).isTrue();
    assertThat(body.get("contactChannels").isEmpty()).isTrue();
    assertThat(body.get("wechatQr").isNull()).isTrue();
    assertThat(body.get("contactInfo"))
        .isEqualTo(
            json.readTree(
                """
                {"address": null, "mapEmbedUrl": null, "replyHours": null, "email": null}
                """));
  }

  @Test
  void get_givesTheOpeningMessageOfEveryLocaleWithTheBrandPlaceholder() throws Exception {
    JsonNode messages = read(get(PATH)).get("openingMessages");

    assertThat(messages.propertyNames()).containsExactly("en", "vi", "ko", "zh", "ja", "fr");
    assertThat(messages.get("en").asString())
        .isEqualTo("Hello {brand}, I'd like to book a private car.");
    assertThat(messages.get("zh").asString()).isEqualTo("您好 {brand}，我想预订包车。");
  }

  @Test
  void get_givesUpdatedAtAsAnIso8601InstantInUtc() throws Exception {
    String updatedAt = read(get(PATH)).get("updatedAt").asString();

    assertThat(updatedAt).endsWith("Z");
    assertThat(Instant.parse(updatedAt)).isBefore(Instant.now().plusSeconds(60));
  }

  @Test
  void get_listsOnlyTheEnabledChannels() throws Exception {
    enable("whatsapp", "15555550100");
    enable("line", "lanterndrivers.test");

    mockMvc
        .perform(get(PATH))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.contactChannels.length()").value(2))
        .andExpect(jsonPath("$.contactChannels.whatsapp").value("15555550100"))
        .andExpect(jsonPath("$.contactChannels.line").value("lanterndrivers.test"))
        .andExpect(jsonPath("$.contactChannels.zalo").doesNotExist())
        .andExpect(jsonPath("$.contactChannels.phone").doesNotExist());
  }

  @Test
  void get_withDisabledChannels_leaksNeitherThemNorTheirValuesNorTheQrCode() throws Exception {
    enable("whatsapp", "15555550100");
    enable("zalo", "15555550177");
    enable("wechat", "hidden.wechat.test");
    attachTheQrImage();
    commit(
        "UPDATE app.contact_channels SET is_enabled = false WHERE channel IN ('zalo', 'wechat')");

    String body =
        mockMvc
            .perform(get(PATH))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.contactChannels.length()").value(1))
            .andExpect(jsonPath("$.contactChannels.whatsapp").value("15555550100"))
            .andExpect(jsonPath("$.wechatQr").isEmpty())
            .andReturn()
            .getResponse()
            .getContentAsString();

    assertThat(body)
        .doesNotContain("zalo", "15555550177", "hidden.wechat.test", QR_IMAGE_ID, "\"wechat\"");
  }

  /** Sáu cột cũ chỉ còn là bản chép cho bản api trước: api này không đọc chúng (ADR-0010). */
  @Test
  void get_ignoresTheOldChannelColumns() throws Exception {
    commit("UPDATE app.site_settings SET zalo_number = '15555550101' WHERE id = 1");

    mockMvc
        .perform(get(PATH))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.contactChannels.length()").value(0));
  }

  @Test
  void get_withTheWholeContactForm_givesTheQrImageAndTheContactInfo() throws Exception {
    enable("wechat", "lanterndrivers.test");
    attachTheQrImage();
    commit(
        """
        UPDATE app.contact_settings
        SET address = 'Đại Nội, Huế, Việt Nam', reply_from = '06:00', reply_to = '22:30',
            map_embed_url = 'https://www.google.com/maps/embed?pb=!1m14!2d107.5779!3d16.4698'
        """);
    commit("UPDATE app.site_settings SET contact_email = 'hello@lanterndrivers.test'");

    JsonNode body = read(get(PATH));

    assertThat(body.get("wechatQr"))
        .isEqualTo(
            json.readTree("{\"key\": \"" + QR_IMAGE_ID + "\", \"width\": 828, \"height\": 1124}"));
    assertThat(body.get("contactInfo"))
        .isEqualTo(
            json.readTree(
                """
                {"address": "Đại Nội, Huế, Việt Nam",
                 "mapEmbedUrl": "https://www.google.com/maps/embed?pb=!1m14!2d107.5779!3d16.4698",
                 "replyHours": {"from": "06:00", "to": "22:30"},
                 "email": "hello@lanterndrivers.test"}
                """));
  }

  @Test
  void get_withWechatAndNoQrImage_givesTheIdAndNoQr() throws Exception {
    enable("wechat", "lanterndrivers.test");

    mockMvc
        .perform(get(PATH))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.contactChannels.wechat").value("lanterndrivers.test"))
        .andExpect(jsonPath("$.wechatQr").isEmpty());
  }

  @Test
  void get_withEveryChannel_namesThemAsTheContractDoes() throws Exception {
    enable("whatsapp", "15555550100");
    enable("zalo", "15555550101");
    enable("phone", "15555550102");
    for (String channel : List.of("messenger", "kakaotalk", "line", "wechat")) {
      enable(channel, "lanterndrivers.test");
    }

    JsonNode channels = read(get(PATH)).get("contactChannels");

    assertThat(channels.propertyNames())
        .containsExactly("whatsapp", "zalo", "messenger", "kakaotalk", "line", "wechat", "phone");
    assertThat(channels.get("phone").asString()).isEqualTo("15555550102");
  }

  @Test
  void get_readsTheBrandAndTheThemeFromTheDatabase() throws Exception {
    commit(
        "UPDATE app.site_settings SET brand_name = 'Night Lantern',"
            + " holiday_theme_code = 'christmas' WHERE id = 1");

    mockMvc
        .perform(get(PATH))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.brandName").value("Night Lantern"))
        .andExpect(jsonPath("$.holidayTheme").value("christmas"));
  }

  @Test
  void get_answersWithNoCacheAsJson() throws Exception {
    mockMvc
        .perform(get(PATH))
        .andExpect(status().isOk())
        .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_JSON))
        .andExpect(header().stringValues("Cache-Control", "no-cache"))
        .andExpect(header().string("X-Robots-Tag", "noindex, nofollow"));
  }

  private void enable(String channel, String value) {
    commit(
        "UPDATE app.contact_channels SET value = '%s', is_enabled = true WHERE channel = '%s'"
            .formatted(value, channel));
  }

  private void attachTheQrImage() {
    commit(
        """
WITH image AS (
    INSERT INTO app.images (storage_key, content_type, width, height, byte_size, attached_at)
    VALUES ('%s', 'image/jpeg', 828, 1124, 1000, now())
    RETURNING id)
UPDATE app.contact_settings SET wechat_qr_image_id = (SELECT id FROM image)
"""
            .formatted(QR_IMAGE_ID));
  }

  /** Hikari của app tắt auto-commit: câu ghi cần transaction của chính nó để request thấy. */
  private void commit(String sql) {
    new TransactionTemplate(transactionManager)
        .executeWithoutResult(status -> jdbc.sql(sql).update());
  }

  private JsonNode read(MockHttpServletRequestBuilder request) throws Exception {
    return json.readTree(
        mockMvc
            .perform(request)
            .andExpect(status().isOk())
            .andReturn()
            .getResponse()
            .getContentAsString());
  }
}
