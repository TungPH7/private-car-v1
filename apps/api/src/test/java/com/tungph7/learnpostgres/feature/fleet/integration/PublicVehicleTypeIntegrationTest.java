package com.tungph7.learnpostgres.feature.fleet.integration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.containsString;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;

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
 * {@code GET /api/v1/vehicle-types} end-to-end trên Postgres thật (PCAR-185; API Contract "Loại xe
 * công khai" của docs/specs/PCAR-154/plan.md; AC1, AC3, AC21). Mọi request ở đây không có token.
 *
 * <p>DB của test chỉ có migration, như Staging và Production: chưa ai nhập gì cho hai loại xe. Mỗi
 * test tự ghi phần nó cần, trong transaction của chính nó, rollback ở cuối.
 */
@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class PublicVehicleTypeIntegrationTest extends AbstractContainerBaseTest {

  private static final String PATH = "/api/v1/vehicle-types";
  private static final Path CONTRACT = Path.of("..", "..", "e2e", "contract", "vehicle-types.json");

  /** Key của ảnh thử: 32 chữ hex. */
  private static final String IMAGE_ID = "ca".repeat(16);

  @Autowired MockMvc mockMvc;
  @Autowired ObjectMapper json;
  @Autowired JdbcClient jdbc;

  /** Như sau một lần lưu trên admin, với các tiện nghi theo thứ tự {@code amenities}. */
  private void fill(String code, String amenities) {
    jdbc.sql(
            """
            INSERT INTO app.images (storage_key, content_type, width, height, byte_size,
                                    attached_at)
            VALUES (:key, 'image/jpeg', 1280, 720, 1000, now())
            """)
        .param("key", IMAGE_ID)
        .update();
    jdbc.sql(
            """
            UPDATE app.vehicle_types
            SET image_id = (SELECT id FROM app.images WHERE storage_key = :key),
                large_suitcases = 2, small_bags = 0, amenities = CAST(:amenities AS text[]),
                version = 4, saved_at = now(), updated_by = 'demo-admin'
            WHERE code = :code
            """)
        .param("key", IMAGE_ID)
        .param("amenities", amenities)
        .param("code", code)
        .update();
  }

  private void model(String code, String locale, String model) {
    jdbc.sql(
            "INSERT INTO app.vehicle_type_translations (vehicle_type, locale, model)"
                + " VALUES (?, ?, ?)")
        .params(code, locale, model)
        .update();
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

  private static List<String> codes(JsonNode response) {
    return response.get("vehicleTypes").findValuesAsString("code");
  }

  @Test
  @DisplayName("AC1: đủ hình của hợp đồng, không có version, người sửa hay trường khác của admin")
  void get_givesExactlyTheFieldsOfTheContract() throws Exception {
    fill("seat-4", "{wifi,air-conditioning}");
    model("seat-4", "en", "Demo Sedan or similar");
    model("seat-4", "vi", "Demo Sedan hoặc tương đương");

    JsonNode response = read("vi");

    assertThat(response.propertyNames()).containsExactlyInAnyOrder("locale", "vehicleTypes");
    assertThat(response.get("locale").asString()).isEqualTo("vi");
    assertThat(response.get("vehicleTypes").get(0))
        .isEqualTo(
            json.readTree(
                """
                {
                  "code": "seat-4",
                  "seats": 4,
                  "passengers": 3,
                  "image": { "key": "%s", "width": 1280, "height": 720 },
                  "model": { "text": "Demo Sedan hoặc tương đương", "locale": "vi" },
                  "largeSuitcases": 2,
                  "smallBags": 0,
                  "amenities": ["air-conditioning", "wifi"]
                }
                """
                    .formatted(IMAGE_ID)));
  }

  @Test
  @DisplayName("AC3, AC21: loại xe chưa ai nhập có mã, số chỗ, số khách; phần còn lại null hay []")
  void get_aVehicleTypeNobodyFilledIn_givesNullsAndAnEmptyList() throws Exception {
    JsonNode response = read("en");

    assertThat(codes(response)).containsExactly("seat-4", "seat-7");
    assertThat(response.get("vehicleTypes").get(1))
        .isEqualTo(
            json.readTree(
                """
                {
                  "code": "seat-7",
                  "seats": 7,
                  "passengers": 6,
                  "image": null,
                  "model": null,
                  "largeSuitcases": null,
                  "smallBags": null,
                  "amenities": []
                }
                """));
  }

  @Test
  @DisplayName("AC1: theo position của app.vehicle_types, không theo mã")
  void get_ordersTheVehicleTypesByPosition() throws Exception {
    jdbc.sql("UPDATE app.vehicle_types SET position = position + 10 WHERE code = 'seat-4'")
        .update();

    assertThat(codes(read("en"))).containsExactly("seat-7", "seat-4");
  }

  @Test
  @DisplayName("Tiện nghi theo thứ tự cố định, dù lưu theo thứ tự nào")
  void get_ordersTheAmenitiesInTheFixedOrder() throws Exception {
    fill("seat-4", "{child-seat,wifi,phone-charger,bottled-water,air-conditioning}");

    JsonNode amenities = read("en").get("vehicleTypes").get(0).get("amenities");

    assertThat(amenities)
        .isEqualTo(
            json.readTree(
                """
                ["air-conditioning", "bottled-water", "phone-charger", "wifi", "child-seat"]
                """));
  }

  @Test
  @DisplayName("Ngôn ngữ chưa có mẫu xe thì là bản tiếng Anh với locale en, xét riêng từng loại xe")
  void get_withoutAModelInTheLanguage_givesTheEnglishOne() throws Exception {
    model("seat-4", "en", "Demo Sedan or similar");
    model("seat-7", "en", "Demo Van or similar");
    model("seat-7", "fr", "Demo Van ou similaire");

    JsonNode response = read("fr");

    assertThat(response.get("locale").asString()).isEqualTo("fr");
    assertThat(response.get("vehicleTypes").findValues("model"))
        .containsExactly(
            json.readTree("{\"text\": \"Demo Sedan or similar\", \"locale\": \"en\"}"),
            json.readTree("{\"text\": \"Demo Van ou similaire\", \"locale\": \"fr\"}"));
  }

  @Test
  @DisplayName("Số khách của response khớp e2e/contract/vehicle-types.json")
  void get_givesThePassengersOfTheSharedContract() throws Exception {
    Map<String, Integer> expected = new TreeMap<>();
    for (JsonNode type : json.readTree(Files.readString(CONTRACT)).get("vehicleTypes")) {
      expected.put(type.get("code").asString(), type.get("passengers").asInt());
    }

    Map<String, Integer> actual = new TreeMap<>();
    for (JsonNode type : read("en").get("vehicleTypes")) {
      actual.put(type.get("code").asString(), type.get("passengers").asInt());
    }

    assertThat(actual).isNotEmpty().isEqualTo(expected);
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
