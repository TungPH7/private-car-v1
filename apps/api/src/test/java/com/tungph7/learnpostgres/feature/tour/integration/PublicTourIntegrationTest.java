package com.tungph7.learnpostgres.feature.tour.integration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.List;
import java.util.UUID;
import java.util.stream.StreamSupport;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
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
 * {@code GET /api/v1/tours?locale=} end-to-end trên Postgres thật (API Contract "Tour công khai"
 * của docs/specs/PCAR-104/plan.md; NFR8): bảng của V23, bộ lọc của SecurityConfig, hình JSON của
 * {@code TourListResponse}. Mọi request ở đây không có token.
 *
 * <p>Mỗi test có cùng bộ tour thử, tạo trước test và xóa sau test:
 *
 * <ul>
 *   <li>{@code CITY_TOUR}: hiện, en và vi Đã đăng, fr Nháp, giá 4 và 7 chỗ, có ảnh bìa, từ Huế;
 *   <li>{@code DMZ}: hiện, en Đã đăng, chỉ giá 4 chỗ, không ảnh bìa; đứng đầu theo {@code position}
 *       dù tạo sau;
 *   <li>{@code HIDDEN}: Ẩn, en Đã đăng, có giá;
 *   <li>{@code VI_ONLY}: hiện, en Nháp, vi Đã đăng, có giá, từ Đà Nẵng;
 *   <li>{@code NO_PRICE}: hiện, en Đã đăng, không có giá nào.
 * </ul>
 */
@SpringBootTest
@AutoConfigureMockMvc
class PublicTourIntegrationTest extends AbstractContainerBaseTest {

  private static final String PATH = "/api/v1/tours";

  private static final UUID COVER = UUID.fromString("01970000-0000-7000-8000-00000000f001");
  private static final String COVER_HEX = "fedcba9876543210fedcba9876543210";

  private static final UUID HUE = UUID.fromString("01970000-0000-7000-8000-00000000f101");
  private static final UUID DA_NANG = UUID.fromString("01970000-0000-7000-8000-00000000f102");

  private static final UUID CITY_TOUR = UUID.fromString("01970000-0000-7000-8000-00000000f201");
  private static final UUID DMZ = UUID.fromString("01970000-0000-7000-8000-00000000f202");
  private static final UUID HIDDEN = UUID.fromString("01970000-0000-7000-8000-00000000f203");
  private static final UUID VI_ONLY = UUID.fromString("01970000-0000-7000-8000-00000000f204");
  private static final UUID NO_PRICE = UUID.fromString("01970000-0000-7000-8000-00000000f205");

  private static final List<UUID> TOURS = List.of(CITY_TOUR, DMZ, HIDDEN, VI_ONLY, NO_PRICE);
  private static final List<UUID> PLACES = List.of(HUE, DA_NANG);

  @Autowired MockMvc mockMvc;
  @Autowired ObjectMapper json;
  @Autowired JdbcClient jdbc;
  @Autowired PlatformTransactionManager transactionManager;

  @BeforeEach
  void createTheTestTours() {
    inTransaction(
        () -> {
          jdbc.sql(
                  """
                  INSERT INTO app.images
                      (id, storage_key, content_type, width, height, byte_size, attached_at)
                  VALUES (:id, :key, 'image/jpeg', 2048, 1365, 1000, now())
                  """)
              .param("id", COVER)
              .param("key", COVER_HEX)
              .update();
          place(HUE, "Hue", "Huế");
          place(DA_NANG, "Da Nang", "Đà Nẵng");

          tour(CITY_TOUR, HUE, 2, true, COVER, 480);
          translation(CITY_TOUR, "en", "PUBLISHED", "test-hue-city-tour");
          translation(CITY_TOUR, "vi", "PUBLISHED", "test-hue-city-tour-diem");
          translation(CITY_TOUR, "fr", "DRAFT", "test-visite-de-hue");
          price(CITY_TOUR, "seat-7", 800_000);
          price(CITY_TOUR, "seat-4", 700_000);

          tour(DMZ, HUE, 1, true, null, 600);
          translation(DMZ, "en", "PUBLISHED", "test-hue-dmz-tour");
          price(DMZ, "seat-4", 1_750_000);

          tour(HIDDEN, DA_NANG, 3, false, null, 480);
          translation(HIDDEN, "en", "PUBLISHED", "test-da-nang-ba-na-hills-tour");
          price(HIDDEN, "seat-4", 1_000_000);

          tour(VI_ONLY, DA_NANG, 4, true, null, 240);
          translation(VI_ONLY, "en", "DRAFT", "test-da-nang-marble-mountains-tour");
          translation(VI_ONLY, "vi", "PUBLISHED", "test-da-nang-ngu-hanh-son");
          price(VI_ONLY, "seat-4", 600_000);

          tour(NO_PRICE, DA_NANG, 5, true, null, 300);
          translation(NO_PRICE, "en", "PUBLISHED", "test-da-nang-son-tra-tour");
        });
  }

  @AfterEach
  void deleteTheTestTours() {
    inTransaction(
        () -> {
          jdbc.sql("DELETE FROM app.tours WHERE id IN (:ids)").param("ids", TOURS).update();
          jdbc.sql("DELETE FROM app.places WHERE id IN (:ids)").param("ids", PLACES).update();
          jdbc.sql("DELETE FROM app.images WHERE id = :id").param("id", COVER).update();
          jdbc.sql("UPDATE app.usd_exchange_rate SET vnd_per_usd = NULL WHERE id = 1").update();
        });
  }

  @Test
  void get_withoutAToken_givesTheListOfTheContract() throws Exception {
    JsonNode body = read(get(PATH).param("locale", "en"));

    assertThat(body.propertyNames())
        .containsExactlyInAnyOrder("locale", "vndPerUsd", "localesWithTours", "tours");
    assertThat(body.get("locale").asString()).isEqualTo("en");
  }

  @Test
  void get_listsOnlyTheVisibleToursOfTheLanguage_inTheOrderOfTheAdmin() throws Exception {
    JsonNode body = read(get(PATH).param("locale", "en"));

    assertThat(ids(body.get("tours"))).containsExactly(DMZ.toString(), CITY_TOUR.toString());
  }

  @Test
  void get_inAnotherLanguage_listsTheToursPublishedInIt() throws Exception {
    JsonNode body = read(get(PATH).param("locale", "vi"));

    assertThat(body.get("locale").asString()).isEqualTo("vi");
    assertThat(ids(body.get("tours"))).containsExactly(CITY_TOUR.toString(), VI_ONLY.toString());
  }

  @Test
  void get_inALanguageWithoutTours_givesAnEmptyList() throws Exception {
    JsonNode body = read(get(PATH).param("locale", "ja"));

    assertThat(body.get("tours").isArray()).isTrue();
    assertThat(body.get("tours").isEmpty()).isTrue();
    assertThat(texts(body.get("localesWithTours"))).containsExactly("en", "vi");
  }

  @Test
  void get_givesEachTourWithEveryFieldOfTourSummary_andNoFieldOfTheAdmin() throws Exception {
    JsonNode tour = tourOf(read(get(PATH).param("locale", "vi")), CITY_TOUR);

    assertThat(tour.propertyNames())
        .containsExactlyInAnyOrder(
            "id",
            "slug",
            "name",
            "startPlace",
            "durationMinutes",
            "prices",
            "coverImage",
            "alternates");
    assertThat(tour.get("slug").asString()).isEqualTo("test-hue-city-tour-diem");
    assertThat(tour.get("name").asString()).isEqualTo("Tour test-hue-city-tour-diem");
    assertThat(tour.get("durationMinutes").asInt()).isEqualTo(480);
  }

  @Test
  void get_givesTheStartPlaceInTheLanguageOfTheRequest() throws Exception {
    JsonNode tour = tourOf(read(get(PATH).param("locale", "vi")), CITY_TOUR);

    JsonNode startPlace = tour.get("startPlace");
    assertThat(startPlace.propertyNames()).containsExactlyInAnyOrder("id", "name");
    assertThat(startPlace.get("id").asString()).isEqualTo(HUE.toString());
    assertThat(startPlace.get("name").asString()).isEqualTo("Huế");
  }

  @Test
  void get_whenTheStartPlaceHasNoNameInTheLanguage_givesItsEnglishName() throws Exception {
    inTransaction(
        () ->
            jdbc.sql("DELETE FROM app.place_translations WHERE place_id = :id AND locale = 'vi'")
                .param("id", HUE)
                .update());

    JsonNode tour = tourOf(read(get(PATH).param("locale", "vi")), CITY_TOUR);

    assertThat(tour.get("startPlace").get("name").asString()).isEqualTo("Hue");
  }

  @Test
  void get_givesThePricesInTheOrderOfTheVehicleTypes() throws Exception {
    JsonNode tour = tourOf(read(get(PATH).param("locale", "en")), CITY_TOUR);

    JsonNode prices = tour.get("prices");
    assertThat(prices).hasSize(2);
    assertThat(prices.get(0).propertyNames()).containsExactlyInAnyOrder("vehicleType", "vnd");
    assertThat(prices.get(0).get("vehicleType").asString()).isEqualTo("seat-4");
    assertThat(prices.get(0).get("vnd").asLong()).isEqualTo(700_000);
    assertThat(prices.get(1).get("vehicleType").asString()).isEqualTo("seat-7");
    assertThat(prices.get(1).get("vnd").asLong()).isEqualTo(800_000);
  }

  @Test
  void get_givesOnlyTheVehicleTypesThatHaveAPrice() throws Exception {
    JsonNode tour = tourOf(read(get(PATH).param("locale", "en")), DMZ);

    assertThat(tour.get("prices")).hasSize(1);
    assertThat(tour.get("prices").get(0).get("vehicleType").asString()).isEqualTo("seat-4");
    assertThat(tour.get("prices").get(0).get("vnd").asLong()).isEqualTo(1_750_000);
  }

  @Test
  void get_givesTheCoverImageByItsKey() throws Exception {
    JsonNode tour = tourOf(read(get(PATH).param("locale", "en")), CITY_TOUR);

    JsonNode cover = tour.get("coverImage");
    assertThat(cover.propertyNames()).containsExactlyInAnyOrder("key", "width", "height");
    assertThat(cover.get("key").asString()).isEqualTo(COVER_HEX);
    assertThat(cover.get("width").asInt()).isEqualTo(2048);
    assertThat(cover.get("height").asInt()).isEqualTo(1365);
  }

  @Test
  void get_givesANullCoverImage_whenTheTourHasNone() throws Exception {
    JsonNode tour = tourOf(read(get(PATH).param("locale", "en")), DMZ);

    assertThat(tour.has("coverImage")).isTrue();
    assertThat(tour.get("coverImage").isNull()).isTrue();
  }

  @Test
  void get_givesOnlyThePublishedTranslationsAsAlternates_inTheOrderOfTheLanguages()
      throws Exception {
    JsonNode tour = tourOf(read(get(PATH).param("locale", "vi")), CITY_TOUR);

    JsonNode alternates = tour.get("alternates");
    assertThat(alternates).hasSize(2);
    assertThat(alternates.get(0).propertyNames()).containsExactlyInAnyOrder("locale", "slug");
    assertThat(alternates.get(0).get("locale").asString()).isEqualTo("en");
    assertThat(alternates.get(0).get("slug").asString()).isEqualTo("test-hue-city-tour");
    assertThat(alternates.get(1).get("locale").asString()).isEqualTo("vi");
    assertThat(alternates.get(1).get("slug").asString()).isEqualTo("test-hue-city-tour-diem");
  }

  @Test
  void get_givesTheLanguagesThatHaveAVisibleTour_inTheirOrder() throws Exception {
    inTransaction(
        () -> {
          // fr Đã đăng của tour Ẩn và của tour không có giá: fr vẫn chưa có tour hiện.
          translation(HIDDEN, "fr", "PUBLISHED", "test-da-nang-ba-na-hills-fr");
          translation(NO_PRICE, "fr", "PUBLISHED", "test-da-nang-son-tra-fr");
        });

    JsonNode body = read(get(PATH).param("locale", "en"));

    assertThat(texts(body.get("localesWithTours"))).containsExactly("en", "vi");
  }

  @Test
  void get_givesANullRate_whenTheAdminHasSetNone() throws Exception {
    JsonNode body = read(get(PATH).param("locale", "en"));

    assertThat(body.has("vndPerUsd")).isTrue();
    assertThat(body.get("vndPerUsd").isNull()).isTrue();
  }

  @Test
  void get_givesTheRateOfTheAdmin() throws Exception {
    inTransaction(
        () ->
            jdbc.sql("UPDATE app.usd_exchange_rate SET vnd_per_usd = 26000 WHERE id = 1").update());

    mockMvc
        .perform(get(PATH).param("locale", "en"))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.vndPerUsd").value(26000));
  }

  @Test
  void get_answersWithNoCacheAsJson() throws Exception {
    mockMvc
        .perform(get(PATH).param("locale", "en"))
        .andExpect(status().isOk())
        .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_JSON))
        .andExpect(header().stringValues("Cache-Control", "no-cache"))
        .andExpect(header().string("X-Robots-Tag", "noindex, nofollow"));
  }

  @Test
  void get_withAnUnknownLocale_givesValidationFailed() throws Exception {
    mockMvc
        .perform(get(PATH).param("locale", "de"))
        .andExpect(status().isBadRequest())
        .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
        .andExpect(jsonPath("$.code").value("VALIDATION_FAILED"))
        .andExpect(jsonPath("$.errors.length()").value(1))
        .andExpect(jsonPath("$.errors[0].field").value("locale"))
        .andExpect(jsonPath("$.errors[0].rejectedValue").value("de"))
        .andExpect(jsonPath("$.errors[0].message").isNotEmpty());
  }

  @Test
  void get_withALocaleInAnotherCase_givesValidationFailed() throws Exception {
    mockMvc
        .perform(get(PATH).param("locale", "EN"))
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.code").value("VALIDATION_FAILED"));
  }

  @Test
  void get_withoutALocale_givesValidationFailed() throws Exception {
    mockMvc
        .perform(get(PATH))
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.code").value("VALIDATION_FAILED"))
        .andExpect(jsonPath("$.errors[0].field").value("locale"));
  }

  @Test
  void get_isDocumentedInTheOpenApi() throws Exception {
    JsonNode responses =
        read(get("/v3/api-docs")).get("paths").get(PATH).get("get").get("responses");

    assertThat(responses.propertyNames()).contains("200", "400");
  }

  private void place(UUID id, String nameEn, String nameVi) {
    jdbc.sql("INSERT INTO app.places (id) VALUES (:id)").param("id", id).update();
    jdbc.sql(
            """
            INSERT INTO app.place_translations (place_id, locale, name)
            VALUES (:id, 'en', :en), (:id, 'vi', :vi)
            """)
        .param("id", id)
        .param("en", nameEn)
        .param("vi", nameVi)
        .update();
  }

  private void tour(
      UUID id, UUID startPlace, int order, boolean visible, UUID cover, int durationMinutes) {
    jdbc.sql(
            """
            INSERT INTO app.tours (id, start_place_id, duration_minutes, is_visible, position,
                                   cover_image_id)
            VALUES (:id, :start, :minutes, :visible, :position, :cover)
            """)
        .param("id", id)
        .param("start", startPlace)
        .param("minutes", durationMinutes)
        .param("visible", visible)
        // Xa các position mà test khác có thể dùng.
        .param("position", 90_000 + order)
        .param("cover", cover)
        .update();
  }

  private void translation(UUID tour, String locale, String status, String slug) {
    jdbc.sql(
            """
            INSERT INTO app.tour_translations (tour_id, locale, status, published_at, slug,
                                               name, seo_title, seo_description)
            VALUES (:tour, :locale, :status,
                    CASE WHEN :status = 'PUBLISHED' THEN now() END,
                    :slug, :name, :name, :name)
            """)
        .param("tour", tour)
        .param("locale", locale)
        .param("status", status)
        .param("slug", slug)
        .param("name", "Tour " + slug)
        .update();
  }

  private void price(UUID tour, String vehicleType, int vnd) {
    jdbc.sql(
            """
            INSERT INTO app.tour_prices (tour_id, vehicle_type, price_vnd)
            VALUES (:tour, :type, :vnd)
            """)
        .param("tour", tour)
        .param("type", vehicleType)
        .param("vnd", vnd)
        .update();
  }

  /** Hikari của app tắt auto-commit: câu ghi cần transaction của chính nó để request thấy. */
  private void inTransaction(Runnable writes) {
    new TransactionTemplate(transactionManager).executeWithoutResult(status -> writes.run());
  }

  private JsonNode read(MockHttpServletRequestBuilder request) throws Exception {
    String body =
        mockMvc
            .perform(request)
            .andExpect(status().isOk())
            .andReturn()
            .getResponse()
            .getContentAsString();
    return json.readTree(body);
  }

  private static JsonNode tourOf(JsonNode body, UUID id) {
    return StreamSupport.stream(body.get("tours").spliterator(), false)
        .filter(tour -> tour.get("id").asString().equals(id.toString()))
        .findFirst()
        .orElseThrow(() -> new AssertionError("No tour " + id + " in " + body));
  }

  private static List<String> ids(JsonNode tours) {
    return StreamSupport.stream(tours.spliterator(), false)
        .map(tour -> tour.get("id").asString())
        .toList();
  }

  private static List<String> texts(JsonNode array) {
    return StreamSupport.stream(array.spliterator(), false).map(JsonNode::asString).toList();
  }
}
