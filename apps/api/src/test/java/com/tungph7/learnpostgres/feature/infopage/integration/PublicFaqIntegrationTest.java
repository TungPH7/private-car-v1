package com.tungph7.learnpostgres.feature.infopage.integration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.containsString;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.List;
import java.util.UUID;
import java.util.stream.StreamSupport;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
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
 * {@code GET /api/v1/faq} end-to-end trên Postgres thật (API Contract "FAQ công khai" của
 * docs/specs/PCAR-152/plan.md; AC8, AC9, NFR6). Mọi request ở đây không có token.
 *
 * <p>Mỗi test bắt đầu từ bảng trống và tự thêm câu hỏi, trong transaction của chính nó, mà MockMvc
 * dùng chung, và rollback ở cuối. Bản nháp của V27 là việc của {@code FaqDraftsJdbcTest}.
 */
@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class PublicFaqIntegrationTest extends AbstractContainerBaseTest {

  private static final String PATH = "/api/v1/faq";

  @Autowired MockMvc mockMvc;
  @Autowired ObjectMapper json;
  @Autowired JdbcClient jdbc;

  @BeforeEach
  void startWithNoQuestion() {
    jdbc.sql("DELETE FROM app.faq_items").update();
  }

  /** Câu hỏi có bản dịch ở {@code locales}; chữ của mỗi bản là {@code <name> <locale>}. */
  private UUID insertItem(
      String name, String group, int position, boolean visible, String... locales) {
    UUID id =
        jdbc.sql(
                "INSERT INTO app.faq_items (group_code, position, is_visible) VALUES (?, ?, ?)"
                    + " RETURNING id")
            .params(group, position, visible)
            .query(UUID.class)
            .single();
    for (String locale : locales) {
      jdbc.sql(
              "INSERT INTO app.faq_translations (item_id, locale, question, answer)"
                  + " VALUES (?, ?, ?, ?)")
          .params(id, locale, name + " " + locale, "Answer of " + name + " " + locale)
          .update();
    }
    return id;
  }

  private JsonNode read(String locale) throws Exception {
    String body =
        mockMvc
            .perform(get(PATH).param("locale", locale))
            .andExpect(status().isOk())
            .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_JSON))
            .andReturn()
            .getResponse()
            .getContentAsString();
    return json.readTree(body);
  }

  private static List<String> texts(JsonNode array) {
    return StreamSupport.stream(array.spliterator(), false).map(JsonNode::asString).toList();
  }

  private static List<String> questions(JsonNode faq) {
    return StreamSupport.stream(faq.get("items").spliterator(), false)
        .map(item -> item.get("question").asString())
        .toList();
  }

  @Test
  @DisplayName("Đủ các trường của hợp đồng, chữ nguyên văn; không có trường của admin")
  void get_givesTheFieldsOfTheContract() throws Exception {
    UUID id = insertItem("pay", "prices", 1, true, "en");
    jdbc.sql(
            "INSERT INTO app.faq_translations (item_id, locale, question, answer)"
                + " VALUES (?, 'vi', 'Trả tiền cho {brand} thế nào?', '**Tiền mặt**. Xem [chính"
                + " sách hủy](/cancellation-policy).')")
        .param(id)
        .update();

    JsonNode faq = read("vi");

    assertThat(faq.propertyNames())
        .containsExactlyInAnyOrder("locale", "contentLocale", "locales", "items");
    assertThat(faq.get("locale").asString()).isEqualTo("vi");
    assertThat(faq.get("contentLocale").asString()).isEqualTo("vi");
    assertThat(texts(faq.get("locales"))).containsExactly("en", "vi");
    assertThat(faq.get("items")).hasSize(1);
    JsonNode item = faq.get("items").get(0);
    assertThat(item.propertyNames())
        .containsExactlyInAnyOrder("id", "group", "question", "answer");
    assertThat(item.get("id").asString()).isEqualTo(id.toString());
    assertThat(item.get("group").asString()).isEqualTo("prices");
    assertThat(item.get("question").asString()).isEqualTo("Trả tiền cho {brand} thế nào?");
    assertThat(item.get("answer").asString())
        .isEqualTo("**Tiền mặt**. Xem [chính sách hủy](/cancellation-policy).");
  }

  @Test
  @DisplayName("AC8: theo thứ tự nhóm booking, prices, airport, changes, rồi thứ tự của admin")
  void get_ordersTheQuestionsByGroupThenByTheOrderOfTheAdmin() throws Exception {
    insertItem("changes 1", "changes", 1, true, "en");
    insertItem("airport 1", "airport", 1, true, "en");
    insertItem("booking 10", "booking", 10, true, "en");
    insertItem("booking 2", "booking", 2, true, "en");
    insertItem("prices 1", "prices", 1, true, "en");
    insertItem("booking 1", "booking", 1, true, "en");

    JsonNode faq = read("en");

    assertThat(questions(faq))
        .containsExactly(
            "booking 1 en",
            "booking 2 en",
            "booking 10 en",
            "prices 1 en",
            "airport 1 en",
            "changes 1 en");
    assertThat(faq.get("items").findValuesAsString("group"))
        .containsExactly("booking", "booking", "booking", "prices", "airport", "changes");
  }

  @Test
  @DisplayName("AC9: câu đang tắt và câu chỉ có tiếng Anh không có ở /fr")
  void get_leavesOutAQuestionThatIsOffOrNotTranslated() throws Exception {
    insertItem("shown", "booking", 1, true, "en", "fr");
    insertItem("off", "booking", 2, false, "en", "fr", "ko");
    insertItem("english only", "booking", 3, true, "en");

    JsonNode french = read("fr");
    assertThat(questions(french)).containsExactly("shown fr");
    assertThat(french.get("contentLocale").asString()).isEqualTo("fr");
    // ko chỉ có ở câu đang tắt, nên không phải ngôn ngữ có câu đang hiện.
    assertThat(texts(french.get("locales"))).containsExactly("en", "fr");

    assertThat(questions(read("en"))).containsExactly("shown en", "english only en");
  }

  @Test
  @DisplayName("AC9: không câu nào hiện ở /fr thì trả các câu tiếng Anh, contentLocale en")
  void get_withNoQuestionInTheLanguage_givesTheEnglishOnes() throws Exception {
    insertItem("one", "airport", 1, true, "en", "vi");
    insertItem("two", "booking", 1, true, "en");
    insertItem("off", "booking", 2, false, "en", "fr");

    JsonNode faq = read("fr");

    assertThat(faq.get("locale").asString()).isEqualTo("fr");
    assertThat(faq.get("contentLocale").asString()).isEqualTo("en");
    assertThat(texts(faq.get("locales"))).containsExactly("en", "vi");
    assertThat(questions(faq)).containsExactly("two en", "one en");
  }

  @Test
  @DisplayName("locales theo thứ tự ngôn ngữ của site, mỗi ngôn ngữ một lần")
  void get_listsTheLanguagesInTheOrderOfTheSite() throws Exception {
    insertItem("one", "booking", 1, true, "fr", "ja", "en");
    insertItem("two", "booking", 2, true, "ko", "zh", "vi", "en");

    assertThat(texts(read("en").get("locales")))
        .containsExactly("en", "vi", "ko", "zh", "ja", "fr");
  }

  @ParameterizedTest
  @ValueSource(strings = {"en", "fr"})
  @DisplayName("Không câu nào bật: items và locales là [], contentLocale en")
  void get_withNoVisibleQuestion_givesEmptyLists(String locale) throws Exception {
    insertItem("off", "booking", 1, false, "en", "fr");

    JsonNode faq = read(locale);

    assertThat(faq.get("locale").asString()).isEqualTo(locale);
    assertThat(faq.get("contentLocale").asString()).isEqualTo("en");
    assertThat(faq.get("locales").isArray()).isTrue();
    assertThat(faq.get("locales")).isEmpty();
    assertThat(faq.get("items").isArray()).isTrue();
    assertThat(faq.get("items")).isEmpty();
  }

  @Test
  @DisplayName("Cache-Control: no-cache, vì web giữ cache của nó")
  void get_isNotCachedByTheClient() throws Exception {
    mockMvc
        .perform(get(PATH).param("locale", "en"))
        .andExpect(status().isOk())
        .andExpect(header().string("Cache-Control", containsString("no-cache")));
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
        .andExpect(jsonPath("$.errors[*].field", contains("locale")))
        .andExpect(jsonPath("$.errors[0].rejectedValue").value(locale))
        .andExpect(jsonPath("$.errors[0].message").isNotEmpty());
  }

  @Test
  @DisplayName("Không có locale: 400 VALIDATION_FAILED")
  void get_withoutALocale_is400() throws Exception {
    mockMvc
        .perform(get(PATH))
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.code").value("VALIDATION_FAILED"))
        .andExpect(jsonPath("$.errors[*].field", contains("locale")));
  }
}
