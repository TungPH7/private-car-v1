package com.tungph7.learnpostgres.feature.infopage.integration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.containsString;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.Instant;
import java.time.ZoneOffset;
import java.util.List;
import java.util.stream.StreamSupport;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

import com.tungph7.learnpostgres.AbstractContainerBaseTest;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

/**
 * {@code GET /api/v1/info-pages/{page}} end-to-end trên Postgres thật (API Contract "Trang thông
 * tin công khai" của docs/specs/PCAR-152/plan.md; AC5, NFR6): bản nháp của V26, bộ lọc của
 * SecurityConfig, hình JSON của {@code InfoPageResponse}. Mọi request ở đây không có token.
 *
 * <p>Test sửa DB trong transaction của chính nó, mà MockMvc dùng chung, và rollback ở cuối.
 */
@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class PublicInfoPageIntegrationTest extends AbstractContainerBaseTest {

  private static final String PATH = "/api/v1/info-pages/{page}";

  @Autowired MockMvc mockMvc;
  @Autowired ObjectMapper json;
  @Autowired JdbcClient jdbc;

  private JsonNode read(String page, String locale) throws Exception {
    String body =
        mockMvc
            .perform(get(PATH, page).param("locale", locale))
            .andExpect(status().isOk())
            .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_JSON))
            .andReturn()
            .getResponse()
            .getContentAsString();
    return json.readTree(body);
  }

  private void deleteTheTranslation(String page, String locale) {
    int deleted =
        jdbc.sql("DELETE FROM app.info_page_translations WHERE page_code = ? AND locale = ?")
            .params(page, locale)
            .update();
    assertThat(deleted).isEqualTo(1);
  }

  private static List<String> texts(JsonNode array) {
    return StreamSupport.stream(array.spliterator(), false).map(JsonNode::asString).toList();
  }

  @Test
  @DisplayName("Đủ các trường của hợp đồng, còn nguyên {brand}; không có trường của admin")
  void get_givesThePageWithTheFieldsOfTheContract() throws Exception {
    Instant updatedAt = Instant.parse("2027-01-05T18:30:00Z");
    jdbc.sql("UPDATE app.info_pages SET content_updated_at = ? WHERE code = 'terms'")
        .param(updatedAt.atOffset(ZoneOffset.UTC))
        .update();

    JsonNode page = read("terms", "vi");

    assertThat(page.propertyNames())
        .containsExactlyInAnyOrder(
            "page",
            "locale",
            "contentLocale",
            "locales",
            "title",
            "seoDescription",
            "body",
            "contentUpdatedAt",
            "image");
    assertThat(page.get("page").asString()).isEqualTo("terms");
    assertThat(page.get("locale").asString()).isEqualTo("vi");
    assertThat(page.get("contentLocale").asString()).isEqualTo("vi");
    assertThat(texts(page.get("locales"))).containsExactly("en", "vi", "ko", "zh", "ja", "fr");
    assertThat(page.get("title").asString()).isEqualTo("Điều khoản đặt xe riêng");
    assertThat(page.get("seoDescription").asString())
        .startsWith("Điều khoản đặt xe riêng có tài xế ở miền Trung");
    assertThat(page.get("body").asString())
        .startsWith("Đây là điều khoản đặt xe riêng có tài xế của {brand}.\n\n## Đặt xe\n");
    assertThat(page.get("contentUpdatedAt").asString()).isEqualTo("2027-01-05T18:30:00Z");
    assertThat(page.get("image").isNull()).isTrue();
  }

  @ParameterizedTest
  @ValueSource(
      strings = {"about", "how-booking-works", "cancellation-policy", "privacy-policy", "terms"})
  @DisplayName("Cả 5 trang của hợp đồng đều đọc được")
  void get_answersForEveryPageOfTheContract(String page) throws Exception {
    assertThat(read(page, "ko").get("page").asString()).isEqualTo(page);
  }

  @Test
  @DisplayName("AC5: chưa có bản ja thì trả bản en, contentLocale en, và ja không có trong locales")
  void get_withoutTheTranslation_givesTheEnglishOne() throws Exception {
    deleteTheTranslation("cancellation-policy", "ja");

    JsonNode page = read("cancellation-policy", "ja");

    assertThat(page.get("locale").asString()).isEqualTo("ja");
    assertThat(page.get("contentLocale").asString()).isEqualTo("en");
    assertThat(texts(page.get("locales"))).containsExactly("en", "vi", "ko", "zh", "fr");
    JsonNode english = read("cancellation-policy", "en");
    for (String field : List.of("title", "seoDescription", "body")) {
      assertThat(page.get(field)).as(field).isEqualTo(english.get(field));
    }
    assertThat(english.get("contentLocale").asString()).isEqualTo("en");
  }

  @Test
  @DisplayName("locales là của riêng trang đó: thiếu bản ja ở trang này không đổi trang khác")
  void get_listsTheLanguagesOfThatPageOnly() throws Exception {
    deleteTheTranslation("cancellation-policy", "ja");

    assertThat(texts(read("terms", "ja").get("locales"))).contains("ja");
    assertThat(read("terms", "ja").get("contentLocale").asString()).isEqualTo("ja");
  }

  @Test
  @DisplayName("Trang Giới thiệu có ảnh: khóa và kích thước, không có id")
  void get_givesTheImageOfTheAboutPage() throws Exception {
    String key = "ab".repeat(16);
    jdbc.sql(
            """
            WITH image AS (
                INSERT INTO app.images (storage_key, content_type, width, height, byte_size)
                VALUES (?, 'image/jpeg', 1200, 1500, 1000)
                RETURNING id)
            UPDATE app.info_pages SET image_id = (SELECT id FROM image) WHERE code = 'about'
            """)
        .param(key)
        .update();

    JsonNode image = read("about", "en").get("image");

    assertThat(image.propertyNames()).containsExactlyInAnyOrder("key", "width", "height");
    assertThat(image.get("key").asString()).isEqualTo(key);
    assertThat(image.get("width").asInt()).isEqualTo(1200);
    assertThat(image.get("height").asInt()).isEqualTo(1500);
  }

  @Test
  @DisplayName("Cache-Control: no-cache, vì web giữ cache của nó")
  void get_isNotCachedByTheClient() throws Exception {
    mockMvc
        .perform(get(PATH, "terms").param("locale", "en"))
        .andExpect(status().isOk())
        .andExpect(header().string("Cache-Control", containsString("no-cache")));
  }

  @ParameterizedTest
  @ValueSource(strings = {"de", "EN", "en-US", "", " en", "en' OR '1'='1"})
  @DisplayName("locale lạ: 400 VALIDATION_FAILED, errors[] nói locale")
  void get_withAnUnknownLocale_is400(String locale) throws Exception {
    mockMvc
        .perform(get(PATH, "terms").param("locale", locale))
        .andExpect(status().isBadRequest())
        .andExpect(content().contentType(MediaType.APPLICATION_PROBLEM_JSON))
        .andExpect(jsonPath("$.code").value("VALIDATION_FAILED"))
        .andExpect(jsonPath("$.errors[*].field", contains("locale")))
        .andExpect(jsonPath("$.errors[0].rejectedValue").value(locale))
        .andExpect(jsonPath("$.errors[0].message").isNotEmpty());
  }

  @Test
  @DisplayName("Không có locale: 400 VALIDATION_FAILED")
  void get_withoutALocale_is400() throws Exception {
    mockMvc
        .perform(get(PATH, "terms"))
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.code").value("VALIDATION_FAILED"))
        .andExpect(jsonPath("$.errors[*].field", contains("locale")));
  }

  @ParameterizedTest
  @CsvSource({"contact", "faq", "Terms", "TERMS", "terms-of-service"})
  @DisplayName("page lạ: 404 RESOURCE_NOT_FOUND")
  void get_withAnUnknownPage_is404(String page) throws Exception {
    mockMvc
        .perform(get(PATH, page).param("locale", "en"))
        .andExpect(status().isNotFound())
        .andExpect(content().contentType(MediaType.APPLICATION_PROBLEM_JSON))
        .andExpect(jsonPath("$.code").value("RESOURCE_NOT_FOUND"));
  }
}
