package com.tungph7.learnpostgres.feature.fleet.integration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

import com.tungph7.learnpostgres.AbstractContainerBaseTest;
import com.tungph7.learnpostgres.feature.fleet.repository.DriverPhotoRepository;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

/**
 * {@code GET /api/v1/drivers} end-to-end trên Postgres thật (PCAR-187; API Contract "Tài xế công
 * khai" của docs/specs/PCAR-154/plan.md; AC6, AC7, AC8, AC17, AC21). Mọi request ở đây không có
 * token.
 *
 * <p>DB của test chỉ có migration, như Staging và Production: chưa có tài xế nào. Mỗi test tự ghi
 * phần nó cần, trong transaction của chính nó, rollback ở cuối.
 */
@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class PublicDriverIntegrationTest extends AbstractContainerBaseTest {

  private static final String PATH = "/api/v1/drivers";

  @Autowired MockMvc mockMvc;
  @Autowired ObjectMapper json;
  @Autowired JdbcClient jdbc;
  @Autowired DriverPhotoRepository photos;

  /** Key của ảnh thử ở vị trí {@code position}: 32 chữ hex. */
  private static String photoAt(int position) {
    return "d%d".formatted(position).repeat(16);
  }

  /** Một tài xế đang hiện, có câu nổi bật và lời giới thiệu tiếng Anh. */
  private UUID visibleDriver(String firstName, int position) {
    UUID photo =
        photos.insert(photoAt(position), new byte[] {1}, new byte[] {2}, 840, 1000 + position);
    UUID id =
        jdbc.sql(
                """
                INSERT INTO app.drivers (first_name, driving_since, home_place, languages,
                                         photo_id, consented_on, is_visible, position,
                                         version, updated_by)
                VALUES (?, 2012, 'hue', '{vi,en}', ?, DATE '2026-12-01', true, ?,
                        7, 'demo-admin')
                RETURNING id
                """)
            .params(firstName, photo, position)
            .query(UUID.class)
            .single();
    texts(id, "en", firstName + " highlight", firstName + " introduction");
    return id;
  }

  private void texts(UUID driver, String locale, String highlight, String introduction) {
    jdbc.sql(
            """
            INSERT INTO app.driver_translations (driver_id, locale, highlight, introduction)
            VALUES (?, ?, ?, ?)
            """)
        .params(driver, locale, highlight, introduction)
        .update();
  }

  private void update(String assignment, UUID driver) {
    jdbc.sql("UPDATE app.drivers SET " + assignment + " WHERE id = ?").param(driver).update();
  }

  private String body(String locale) throws Exception {
    MockHttpServletResponse response =
        mockMvc.perform(get(PATH).param("locale", locale)).andReturn().getResponse();
    assertThat(response.getStatus()).isEqualTo(200);
    return response.getContentAsString(StandardCharsets.UTF_8);
  }

  private JsonNode read(String locale) throws Exception {
    return json.readTree(body(locale));
  }

  private List<String> names(String locale) throws Exception {
    return read(locale).get("drivers").findValuesAsString("firstName");
  }

  @Test
  @DisplayName("AC6: đủ hình của hợp đồng, không có ngày đồng ý, version hay trường của admin")
  void get_givesExactlyTheFieldsOfTheContract() throws Exception {
    UUID id = visibleDriver("Demo An", 1);
    texts(id, "vi", "Câu nổi bật", "Dòng một\nDòng hai");

    assertThat(read("vi"))
        .isEqualTo(
            json.readTree(
                """
                {
                  "locale": "vi",
                  "drivers": [
                    {
                      "id": "%s",
                      "firstName": "Demo An",
                      "photo": { "key": "%s", "width": 840, "height": 1001 },
                      "languages": ["en", "vi"],
                      "drivingSince": 2012,
                      "homePlace": "hue",
                      "highlight": { "text": "Câu nổi bật", "locale": "vi" },
                      "introduction": { "text": "Dòng một\\nDòng hai", "locale": "vi" }
                    }
                  ]
                }
                """
                    .formatted(id, photoAt(1))));
  }

  @Test
  @DisplayName("AC6: theo thứ tự của admin, không theo tên hay lúc tạo")
  void get_ordersTheDriversAsTheAdminDoes() throws Exception {
    visibleDriver("Demo An", 3);
    visibleDriver("Demo Chi", 1);
    visibleDriver("Demo Bình", 2);

    assertThat(names("en")).containsExactly("Demo Chi", "Demo Bình", "Demo An");
  }

  @Test
  @DisplayName("AC6: ngôn ngữ nói được theo thứ tự en, vi, ko, zh, ja, fr, dù lưu theo thứ tự nào")
  void get_ordersTheSpokenLanguagesAsTheSiteDoes() throws Exception {
    update("languages = '{fr,ja,zh,ko,vi,en}'", visibleDriver("Demo An", 1));

    assertThat(read("en").get("drivers").get(0).get("languages"))
        .isEqualTo(json.readTree("[\"en\", \"vi\", \"ko\", \"zh\", \"ja\", \"fr\"]"));
  }

  @Test
  @DisplayName("AC7: chỉ có chữ tiếng Anh thì /fr nhận bản tiếng Anh với locale en")
  void get_withOnlyEnglishTexts_givesThemWithTheEnglishLocale() throws Exception {
    visibleDriver("Demo An", 1);

    JsonNode response = read("fr");

    assertThat(response.get("locale").asString()).isEqualTo("fr");
    assertThat(response.get("drivers").get(0).get("highlight"))
        .isEqualTo(json.readTree("{\"text\": \"Demo An highlight\", \"locale\": \"en\"}"));
    assertThat(response.get("drivers").get(0).get("introduction"))
        .isEqualTo(json.readTree("{\"text\": \"Demo An introduction\", \"locale\": \"en\"}"));
  }

  @Test
  @DisplayName("AC7: câu nổi bật và lời giới thiệu xét bản tiếng Anh riêng nhau")
  void get_fallsBackToEnglishForEachTextOnItsOwn() throws Exception {
    texts(visibleDriver("Demo An", 1), "fr", "Une phrase", null);
    texts(visibleDriver("Demo Bình", 2), "fr", null, "Quelques mots");

    JsonNode drivers = read("fr").get("drivers");

    assertThat(drivers.findValues("highlight"))
        .containsExactly(
            json.readTree("{\"text\": \"Une phrase\", \"locale\": \"fr\"}"),
            json.readTree("{\"text\": \"Demo Bình highlight\", \"locale\": \"en\"}"));
    assertThat(drivers.findValues("introduction"))
        .containsExactly(
            json.readTree("{\"text\": \"Demo An introduction\", \"locale\": \"en\"}"),
            json.readTree("{\"text\": \"Quelques mots\", \"locale\": \"fr\"}"));
  }

  @Test
  @DisplayName("AC8, AC21: không ai hiện, như Staging và Production: 200 với danh sách rỗng")
  void get_withNoDriver_givesAnEmptyList() throws Exception {
    assertThat(read("en")).isEqualTo(json.readTree("{\"locale\": \"en\", \"drivers\": []}"));
  }

  @Test
  @DisplayName("AC17: tài xế vừa tắt: không còn tên, ảnh, chữ, hay dấu vết nào của người đó")
  void get_ofAHiddenDriver_givesNothingAboutThem() throws Exception {
    visibleDriver("Demo An", 1);
    UUID hidden = visibleDriver("Demo Bình", 2);
    assertThat(names("en")).containsExactly("Demo An", "Demo Bình");

    update("is_visible = false", hidden);

    String body = body("en");
    assertThat(json.readTree(body).propertyNames()).containsExactly("locale", "drivers");
    assertThat(names("en")).containsExactly("Demo An");
    assertThat(body).doesNotContain("Demo Bình", hidden.toString(), photoAt(2));
  }

  /**
   * CHECK của DB không cho dòng "đang hiện mà hết đồng ý", nên test bỏ CHECK đó trong transaction
   * của nó: câu truy vấn phải tự lọc đồng ý, không tin riêng công tắc (NFR6).
   */
  @Test
  @DisplayName("AC17: công tắc còn bật mà hết đồng ý: không trả, dù DB để lọt dòng như vậy")
  void get_ofADriverWithoutConsent_givesNothingEvenWhenTheSwitchIsOn() throws Exception {
    UUID withdrawn = visibleDriver("Demo An", 1);
    visibleDriver("Demo Bình", 2);
    // Kiểm khóa ngoại và UNIQUE đang chờ lúc commit: còn việc chờ thì Postgres không cho ALTER.
    jdbc.sql("SET CONSTRAINTS ALL IMMEDIATE").update();
    jdbc.sql("ALTER TABLE app.drivers DROP CONSTRAINT ck_drivers_visible_is_complete").update();

    update("consented_on = NULL", withdrawn);

    assertThat(names("en")).containsExactly("Demo Bình");
  }

  @Test
  @DisplayName("AC17: response không có ngày đồng ý của ai")
  void get_neverGivesTheDayOfConsent() throws Exception {
    visibleDriver("Demo An", 1);

    assertThat(body("en")).doesNotContainIgnoringCase("consent").doesNotContain("2026-12-01");
  }

  @ParameterizedTest
  @ValueSource(strings = {"highlight", "introduction"})
  @DisplayName("Thiếu một chữ tiếng Anh thì không trả, ở mọi ngôn ngữ: SPEC đòi đủ mới được hiện")
  void get_ofADriverWithoutAnEnglishText_givesNothing(String column) throws Exception {
    UUID incomplete = visibleDriver("Demo An", 1);
    texts(incomplete, "vi", "Câu nổi bật", "Lời giới thiệu");
    visibleDriver("Demo Bình", 2);

    jdbc.sql(
            "UPDATE app.driver_translations SET "
                + column
                + " = NULL WHERE driver_id = ? AND locale = 'en'")
        .param(incomplete)
        .update();

    assertThat(names("en")).containsExactly("Demo Bình");
    assertThat(names("vi")).containsExactly("Demo Bình");
  }

  @Test
  @DisplayName("JSON, Cache-Control: no-cache, vì web giữ cache của nó")
  void get_isJsonThatTheClientDoesNotCache() throws Exception {
    MockHttpServletResponse response =
        mockMvc.perform(get(PATH).param("locale", "en")).andReturn().getResponse();

    assertThat(MediaType.parseMediaType(response.getContentType()))
        .matches(MediaType.APPLICATION_JSON::isCompatibleWith);
    assertThat(response.getHeader("Cache-Control")).contains("no-cache");
  }

  @ParameterizedTest
  @ValueSource(strings = {"de", "EN", "en-US", "", " en", "en' OR '1'='1"})
  @DisplayName("locale lạ: 400 VALIDATION_FAILED, errors[] nói locale")
  void get_withAnUnknownLocale_is400(String locale) throws Exception {
    mockMvc
        .perform(get(PATH).param("locale", locale))
        .andExpect(status().isBadRequest())
        .andExpect(content().contentType(MediaType.APPLICATION_PROBLEM_JSON))
        .andExpect(jsonPath("$.code").value("VALIDATION_FAILED"))
        .andExpect(jsonPath("$.errors.length()").value(1))
        .andExpect(jsonPath("$.errors[0].field").value("locale"))
        .andExpect(jsonPath("$.errors[0].rejectedValue").value(locale));
  }

  @Test
  @DisplayName("Không có locale: 400 VALIDATION_FAILED")
  void get_withoutALocale_is400() throws Exception {
    mockMvc
        .perform(get(PATH))
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.code").value("VALIDATION_FAILED"))
        .andExpect(jsonPath("$.errors[0].field").value("locale"));
  }
}
