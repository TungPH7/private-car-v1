package com.tungph7.learnpostgres.feature.route.integration;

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
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

import com.tungph7.learnpostgres.AbstractContainerBaseTest;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

/**
 * {@code GET /api/v1/routes/{slug}?locale=} end-to-end trên Postgres thật (API Contract "Tuyến công
 * khai" của docs/specs/PCAR-52/plan.md; NFR9, NFR18): bảng của V22, bộ lọc của SecurityConfig, hình
 * JSON của {@code RouteDetailResponse}.
 *
 * <p>Mỗi test có cùng bộ tuyến thử, tạo trước test và xóa sau test:
 *
 * <ul>
 *   <li>{@code AIRPORT_TO_HOI_AN}: hiện, en và vi Đã đăng, fr Nháp, giá 4 và 7 chỗ, ảnh bìa; bản en
 *       có giới thiệu, giá gồm, giá không gồm; hai điểm dừng; slug en cũ {@code OLD_SLUG}. Điểm đi
 *       là sân bay có đoạn "Đón sân bay" ở en, không có ở vi;
 *   <li>{@code DA_NANG_TO_HUE}: hiện, en Đã đăng, chỉ giá 4 chỗ, không ảnh bìa, giới thiệu hay điểm
 *       dừng;
 *   <li>{@code HOI_AN_TO_AIRPORT}: hiện, en Đã đăng; điểm đến là sân bay, điểm đi thì không;
 *   <li>{@code HIDDEN}: Ẩn, en Đã đăng, có giá, có slug en cũ;
 *   <li>{@code NO_PRICE}: hiện, en Đã đăng, không có giá nào.
 * </ul>
 */
@SpringBootTest
@AutoConfigureMockMvc
class PublicRouteDetailIntegrationTest extends AbstractContainerBaseTest {

  private static final String PATH = "/api/v1/routes/{slug}";

  private static final UUID COVER = UUID.fromString("01970000-0000-7000-8000-00000000e301");
  private static final String COVER_HEX = "e3000000000000000000000000000001";
  private static final UUID STOP_PHOTO = UUID.fromString("01970000-0000-7000-8000-00000000e302");
  private static final String STOP_PHOTO_HEX = "e3000000000000000000000000000002";

  private static final UUID AIRPORT = UUID.fromString("01970000-0000-7000-8000-00000000e311");
  private static final UUID HOI_AN = UUID.fromString("01970000-0000-7000-8000-00000000e312");
  private static final UUID DA_NANG = UUID.fromString("01970000-0000-7000-8000-00000000e313");
  private static final UUID HUE = UUID.fromString("01970000-0000-7000-8000-00000000e314");
  private static final UUID LANG_CO = UUID.fromString("01970000-0000-7000-8000-00000000e315");
  private static final UUID MARBLE = UUID.fromString("01970000-0000-7000-8000-00000000e316");

  private static final UUID AIRPORT_TO_HOI_AN =
      UUID.fromString("01970000-0000-7000-8000-00000000e321");
  private static final UUID DA_NANG_TO_HUE =
      UUID.fromString("01970000-0000-7000-8000-00000000e322");
  private static final UUID HOI_AN_TO_AIRPORT =
      UUID.fromString("01970000-0000-7000-8000-00000000e323");
  private static final UUID HIDDEN = UUID.fromString("01970000-0000-7000-8000-00000000e324");
  private static final UUID NO_PRICE = UUID.fromString("01970000-0000-7000-8000-00000000e325");

  private static final String SLUG = "test-detail-airport-to-hoi-an";
  private static final String OLD_SLUG = "test-detail-old-airport-to-hoi-an";

  private static final List<UUID> ROUTES =
      List.of(AIRPORT_TO_HOI_AN, DA_NANG_TO_HUE, HOI_AN_TO_AIRPORT, HIDDEN, NO_PRICE);
  private static final List<UUID> PLACES = List.of(AIRPORT, HOI_AN, DA_NANG, HUE, LANG_CO, MARBLE);
  private static final List<UUID> IMAGES = List.of(COVER, STOP_PHOTO);

  @Autowired MockMvc mockMvc;
  @Autowired ObjectMapper json;
  @Autowired JdbcClient jdbc;
  @Autowired PlatformTransactionManager transactionManager;

  @BeforeEach
  void createTheTestRoutes() {
    inTransaction(
        () -> {
          image(COVER, COVER_HEX, 2048, 1365);
          image(STOP_PHOTO, STOP_PHOTO_HEX, 1600, 1200);
          place(AIRPORT, true, null, "Da Nang Airport", "Sân bay Đà Nẵng");
          place(HOI_AN, false, null, "Hoi An", "Hội An");
          place(DA_NANG, false, null, "Da Nang", "Đà Nẵng");
          place(HUE, false, null, "Hue", "Huế");
          place(LANG_CO, false, STOP_PHOTO, "Lang Co", "Lăng Cô");
          place(MARBLE, false, null, "Marble Mountains", "Ngũ Hành Sơn");
          jdbc.sql(
                  """
                  UPDATE app.place_translations
                  SET description = 'A quiet bay between the mountains and the sea.'
                  WHERE place_id = :id AND locale = 'en'
                  """)
              .param("id", LANG_CO)
              .update();
          jdbc.sql(
                  """
                  UPDATE app.place_translations
                  SET pickup_where = 'At the exit of the arrival hall, with a sign.',
                      pickup_wait = 'Up to 60 minutes after landing, free.',
                      pickup_late = 'We follow your flight and wait.'
                  WHERE place_id = :id AND locale = 'en'
                  """)
              .param("id", AIRPORT)
              .update();

          route(AIRPORT_TO_HOI_AN, AIRPORT, HOI_AN, 1, true, COVER, 30, 45);
          translation(AIRPORT_TO_HOI_AN, "en", "PUBLISHED", SLUG);
          translation(AIRPORT_TO_HOI_AN, "vi", "PUBLISHED", "test-detail-san-bay-di-hoi-an");
          translation(AIRPORT_TO_HOI_AN, "fr", "DRAFT", "test-detail-aeroport-a-hoi-an");
          jdbc.sql(
                  """
                  UPDATE app.route_translations
                  SET intro = 'A short ride.' || chr(10) || chr(10) || 'Second paragraph.',
                      included = ARRAY['Fuel', 'Tolls'],
                      excluded = ARRAY['Tips']
                  WHERE route_id = :id AND locale = 'en'
                  """)
              .param("id", AIRPORT_TO_HOI_AN)
              .update();
          price(AIRPORT_TO_HOI_AN, "seat-7", 1_500_000);
          price(AIRPORT_TO_HOI_AN, "seat-4", 1_200_000);
          // Điểm dừng tạo ngược thứ tự đi, để test thấy api xếp theo position.
          stop(AIRPORT_TO_HOI_AN, 2, MARBLE);
          stop(AIRPORT_TO_HOI_AN, 1, LANG_CO);
          redirect("en", OLD_SLUG, AIRPORT_TO_HOI_AN);

          route(DA_NANG_TO_HUE, DA_NANG, HUE, 2, true, null, 100, 180);
          translation(DA_NANG_TO_HUE, "en", "PUBLISHED", "test-detail-da-nang-to-hue");
          price(DA_NANG_TO_HUE, "seat-4", 1_313_000);

          route(HOI_AN_TO_AIRPORT, HOI_AN, AIRPORT, 3, true, null, 30, 45);
          translation(HOI_AN_TO_AIRPORT, "en", "PUBLISHED", "test-detail-hoi-an-to-airport");
          price(HOI_AN_TO_AIRPORT, "seat-4", 1_200_000);

          route(HIDDEN, HUE, DA_NANG, 4, false, null, 100, 180);
          translation(HIDDEN, "en", "PUBLISHED", "test-detail-hue-to-da-nang");
          price(HIDDEN, "seat-4", 1_200_000);
          redirect("en", "test-detail-old-hue-to-da-nang", HIDDEN);

          route(NO_PRICE, DA_NANG, HOI_AN, 5, true, null, 30, 45);
          translation(NO_PRICE, "en", "PUBLISHED", "test-detail-da-nang-to-hoi-an");
        });
  }

  @AfterEach
  void deleteTheTestRoutes() {
    inTransaction(
        () -> {
          jdbc.sql("DELETE FROM app.routes WHERE id IN (:ids)").param("ids", ROUTES).update();
          jdbc.sql("DELETE FROM app.places WHERE id IN (:ids)").param("ids", PLACES).update();
          jdbc.sql("DELETE FROM app.images WHERE id IN (:ids)").param("ids", IMAGES).update();
          jdbc.sql("UPDATE app.usd_exchange_rate SET vnd_per_usd = NULL WHERE id = 1").update();
        });
  }

  @Test
  void get_withoutAToken_givesTheDetailOfTheContract() throws Exception {
    JsonNode body = read(SLUG, "en");

    assertThat(body.propertyNames()).containsExactlyInAnyOrder("locale", "vndPerUsd", "route");
    assertThat(body.get("locale").asString()).isEqualTo("en");
  }

  @Test
  void get_givesTheRouteWithEveryFieldOfRouteDetail() throws Exception {
    JsonNode route = read(SLUG, "en").get("route");

    assertThat(route.propertyNames())
        .containsExactlyInAnyOrder(
            "id",
            "slug",
            "name",
            "origin",
            "destination",
            "distanceKm",
            "durationMinutes",
            "prices",
            "coverImage",
            "alternates",
            "seoTitle",
            "seoDescription",
            "intro",
            "included",
            "excluded",
            "stops",
            "airportPickup");
    assertThat(route.get("id").asString()).isEqualTo(AIRPORT_TO_HOI_AN.toString());
    assertThat(route.get("slug").asString()).isEqualTo(SLUG);
    assertThat(route.get("name").asString()).isEqualTo("Name " + SLUG);
    assertThat(route.get("distanceKm").asInt()).isEqualTo(30);
    assertThat(route.get("durationMinutes").asInt()).isEqualTo(45);
  }

  @Test
  void get_givesTheSeoTitleAndDescriptionOfTheTranslation() throws Exception {
    JsonNode route = read(SLUG, "en").get("route");

    assertThat(route.get("seoTitle").asString()).isEqualTo("Title " + SLUG);
    assertThat(route.get("seoDescription").asString()).isEqualTo("Description " + SLUG);
  }

  @Test
  void get_givesTheIntroAndTheIncludedAndExcludedItemsInTheirOrder() throws Exception {
    JsonNode route = read(SLUG, "en").get("route");

    assertThat(route.get("intro").asString()).isEqualTo("A short ride.\n\nSecond paragraph.");
    assertThat(texts(route.get("included"))).containsExactly("Fuel", "Tolls");
    assertThat(texts(route.get("excluded"))).containsExactly("Tips");
  }

  @Test
  void get_givesANullIntroAndEmptyLists_whenTheTranslationHasNone() throws Exception {
    JsonNode route = read("test-detail-da-nang-to-hue", "en").get("route");

    assertThat(route.has("intro")).isTrue();
    assertThat(route.get("intro").isNull()).isTrue();
    assertThat(route.get("included").isArray()).isTrue();
    assertThat(route.get("included").isEmpty()).isTrue();
    assertThat(route.get("excluded").isArray()).isTrue();
    assertThat(route.get("excluded").isEmpty()).isTrue();
  }

  @Test
  void get_givesThePricesInTheOrderOfTheVehicleTypes_andTheCoverImage() throws Exception {
    JsonNode route = read(SLUG, "en").get("route");

    JsonNode prices = route.get("prices");
    assertThat(prices).hasSize(2);
    assertThat(prices.get(0).get("vehicleType").asString()).isEqualTo("seat-4");
    assertThat(prices.get(0).get("vnd").asLong()).isEqualTo(1_200_000);
    assertThat(prices.get(1).get("vehicleType").asString()).isEqualTo("seat-7");
    assertThat(prices.get(1).get("vnd").asLong()).isEqualTo(1_500_000);
    JsonNode cover = route.get("coverImage");
    assertThat(cover.propertyNames()).containsExactlyInAnyOrder("key", "width", "height");
    assertThat(cover.get("key").asString()).isEqualTo(COVER_HEX);
    assertThat(cover.get("width").asInt()).isEqualTo(2048);
    assertThat(cover.get("height").asInt()).isEqualTo(1365);
  }

  @Test
  void get_givesOnlyTheVehicleTypesThatHaveAPrice_andANullCover_whenTheRouteHasNone()
      throws Exception {
    JsonNode route = read("test-detail-da-nang-to-hue", "en").get("route");

    assertThat(route.get("prices")).hasSize(1);
    assertThat(route.get("prices").get(0).get("vehicleType").asString()).isEqualTo("seat-4");
    assertThat(route.get("prices").get(0).get("vnd").asLong()).isEqualTo(1_313_000);
    assertThat(route.get("coverImage").isNull()).isTrue();
  }

  @Test
  void get_givesThePlacesInTheLanguageOfTheRequest_withTheirEnglishName() throws Exception {
    JsonNode route = read("test-detail-san-bay-di-hoi-an", "vi").get("route");

    JsonNode origin = route.get("origin");
    assertThat(origin.propertyNames())
        .containsExactlyInAnyOrder("id", "name", "nameEn", "isAirport");
    assertThat(origin.get("id").asString()).isEqualTo(AIRPORT.toString());
    assertThat(origin.get("name").asString()).isEqualTo("Sân bay Đà Nẵng");
    assertThat(origin.get("nameEn").asString()).isEqualTo("Da Nang Airport");
    assertThat(origin.get("isAirport").asBoolean()).isTrue();
    assertThat(route.get("destination").get("name").asString()).isEqualTo("Hội An");
  }

  @Test
  void get_givesOnlyThePublishedTranslationsAsAlternates_inTheOrderOfTheLanguages()
      throws Exception {
    JsonNode alternates = read(SLUG, "en").get("route").get("alternates");

    assertThat(alternates).hasSize(2);
    assertThat(alternates.get(0).get("locale").asString()).isEqualTo("en");
    assertThat(alternates.get(0).get("slug").asString()).isEqualTo(SLUG);
    assertThat(alternates.get(1).get("locale").asString()).isEqualTo("vi");
    assertThat(alternates.get(1).get("slug").asString()).isEqualTo("test-detail-san-bay-di-hoi-an");
  }

  @Test
  void get_givesTheStopsInTheOrderOfTravel_withTheirDescriptionAndImage() throws Exception {
    JsonNode stops = read(SLUG, "en").get("route").get("stops");

    assertThat(stops).hasSize(2);
    JsonNode first = stops.get(0);
    assertThat(first.propertyNames())
        .containsExactlyInAnyOrder("id", "name", "description", "image");
    assertThat(first.get("id").asString()).isEqualTo(LANG_CO.toString());
    assertThat(first.get("name").asString()).isEqualTo("Lang Co");
    assertThat(first.get("description").asString())
        .isEqualTo("A quiet bay between the mountains and the sea.");
    assertThat(first.get("image").get("key").asString()).isEqualTo(STOP_PHOTO_HEX);
    assertThat(first.get("image").get("width").asInt()).isEqualTo(1600);
    assertThat(first.get("image").get("height").asInt()).isEqualTo(1200);
    JsonNode second = stops.get(1);
    assertThat(second.get("id").asString()).isEqualTo(MARBLE.toString());
    assertThat(second.get("name").asString()).isEqualTo("Marble Mountains");
    assertThat(second.get("description").isNull()).isTrue();
    assertThat(second.get("image").isNull()).isTrue();
  }

  @Test
  void get_givesTheStopsInTheLanguageOfTheRequest_withoutTheEnglishDescription() throws Exception {
    JsonNode stops = read("test-detail-san-bay-di-hoi-an", "vi").get("route").get("stops");

    assertThat(stops.get(0).get("name").asString()).isEqualTo("Lăng Cô");
    assertThat(stops.get(0).get("description").isNull()).isTrue();
  }

  @Test
  void get_givesAnEmptyListOfStops_whenTheRouteHasNone() throws Exception {
    JsonNode stops = read("test-detail-da-nang-to-hue", "en").get("route").get("stops");

    assertThat(stops.isArray()).isTrue();
    assertThat(stops.isEmpty()).isTrue();
  }

  @Test
  void get_givesTheAirportPickupOfTheOrigin_inTheLanguageOfTheRequest() throws Exception {
    JsonNode pickup = read(SLUG, "en").get("route").get("airportPickup");

    assertThat(pickup.propertyNames())
        .containsExactlyInAnyOrder("whereDriverWaits", "howLongWeWait", "ifFlightIsLate");
    assertThat(pickup.get("whereDriverWaits").asString())
        .isEqualTo("At the exit of the arrival hall, with a sign.");
    assertThat(pickup.get("howLongWeWait").asString())
        .isEqualTo("Up to 60 minutes after landing, free.");
    assertThat(pickup.get("ifFlightIsLate").asString())
        .isEqualTo("We follow your flight and wait.");
  }

  @Test
  void get_givesANullAirportPickup_whenTheAirportHasNoneInTheLanguage() throws Exception {
    // ck_place_translations_pickup_all_or_none: 3 mục cùng có hay cùng trống, nên "thiếu một
    // trong 3 mục" ở DB là cả 3 cùng trống ở ngôn ngữ đó.
    JsonNode route = read("test-detail-san-bay-di-hoi-an", "vi").get("route");

    assertThat(route.has("airportPickup")).isTrue();
    assertThat(route.get("airportPickup").isNull()).isTrue();
  }

  @Test
  void get_givesANullAirportPickup_whenOnlyTheDestinationIsAnAirport() throws Exception {
    JsonNode route = read("test-detail-hoi-an-to-airport", "en").get("route");

    assertThat(route.get("airportPickup").isNull()).isTrue();
  }

  @Test
  void get_givesANullAirportPickup_whenTheOriginIsNoLongerAnAirport() throws Exception {
    inTransaction(
        () ->
            jdbc.sql("UPDATE app.places SET is_airport = false WHERE id = :id")
                .param("id", AIRPORT)
                .update());

    JsonNode route = read(SLUG, "en").get("route");

    assertThat(route.get("airportPickup").isNull()).isTrue();
  }

  @Test
  void get_withAnOldSlug_givesTheRouteWithItsCurrentSlug() throws Exception {
    JsonNode route = read(OLD_SLUG, "en").get("route");

    assertThat(route.get("id").asString()).isEqualTo(AIRPORT_TO_HOI_AN.toString());
    assertThat(route.get("slug").asString()).isEqualTo(SLUG);
  }

  @Test
  void get_givesTheRateOfTheAdmin_orNull() throws Exception {
    assertThat(read(SLUG, "en").get("vndPerUsd").isNull()).isTrue();

    inTransaction(
        () ->
            jdbc.sql("UPDATE app.usd_exchange_rate SET vnd_per_usd = 26000 WHERE id = 1").update());

    mockMvc
        .perform(get(PATH, SLUG).param("locale", "en"))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.vndPerUsd").value(26000));
  }

  @Test
  void get_answersWithNoCacheAsJson() throws Exception {
    mockMvc
        .perform(get(PATH, SLUG).param("locale", "en"))
        .andExpect(status().isOk())
        .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_JSON))
        .andExpect(header().stringValues("Cache-Control", "no-cache"))
        .andExpect(header().string("X-Robots-Tag", "noindex, nofollow"));
  }

  @Test
  void get_aHiddenRoute_givesNotFound() throws Exception {
    expectNotFound("test-detail-hue-to-da-nang", "en");
  }

  @Test
  void get_theOldSlugOfAHiddenRoute_givesNotFound() throws Exception {
    expectNotFound("test-detail-old-hue-to-da-nang", "en");
  }

  @Test
  void get_aDraftTranslation_givesNotFound() throws Exception {
    expectNotFound("test-detail-aeroport-a-hoi-an", "fr");
  }

  @Test
  void get_theOldSlugOfARouteWhoseTranslationIsADraft_givesNotFound() throws Exception {
    inTransaction(
        () ->
            jdbc.sql(
                    """
                    UPDATE app.route_translations SET status = 'DRAFT'
                    WHERE route_id = :id AND locale = 'en'
                    """)
                .param("id", AIRPORT_TO_HOI_AN)
                .update());

    expectNotFound(OLD_SLUG, "en");
  }

  @Test
  void get_aRouteWithoutAnyPrice_givesNotFound() throws Exception {
    expectNotFound("test-detail-da-nang-to-hoi-an", "en");
  }

  @Test
  void get_anUnknownSlug_givesNotFound() throws Exception {
    expectNotFound("test-detail-no-such-route", "en");
  }

  @Test
  void get_theSlugOfAnotherLanguage_givesNotFound() throws Exception {
    // Tuyến có bản vi Đã đăng, nhưng slug en không phải slug vi của nó (AC27).
    expectNotFound(SLUG, "vi");
  }

  @Test
  void get_inALanguageWithoutAPublishedTranslation_givesNotFound() throws Exception {
    expectNotFound("test-detail-da-nang-to-hue", "vi");
  }

  @Test
  void get_withAnUnknownLocale_givesValidationFailed() throws Exception {
    mockMvc
        .perform(get(PATH, SLUG).param("locale", "de"))
        .andExpect(status().isBadRequest())
        .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
        .andExpect(jsonPath("$.code").value("VALIDATION_FAILED"))
        .andExpect(jsonPath("$.errors.length()").value(1))
        .andExpect(jsonPath("$.errors[0].field").value("locale"))
        .andExpect(jsonPath("$.errors[0].rejectedValue").value("de"))
        .andExpect(jsonPath("$.errors[0].message").isNotEmpty());
  }

  @Test
  void get_withoutALocale_givesValidationFailed() throws Exception {
    mockMvc
        .perform(get(PATH, SLUG))
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.code").value("VALIDATION_FAILED"))
        .andExpect(jsonPath("$.errors[0].field").value("locale"));
  }

  @Test
  void get_withASlugInUpperCase_givesValidationFailed() throws Exception {
    expectInvalidSlug("Test-Detail-Airport-To-Hoi-An");
  }

  @Test
  void get_withASlugOfAWrongShape_givesValidationFailed() throws Exception {
    expectInvalidSlug("test--detail");
    expectInvalidSlug("-test-detail");
    expectInvalidSlug("test_detail");
    expectInvalidSlug("test.detail");
  }

  @Test
  void get_withASlugOfMoreThan100Characters_givesValidationFailed() throws Exception {
    expectInvalidSlug("a".repeat(101));
  }

  @Test
  void get_withASlugOf100Characters_looksItUp() throws Exception {
    expectNotFound("a".repeat(100), "en");
  }

  @Test
  void get_withABadSlugAndAnUnknownLocale_givesBothErrors() throws Exception {
    mockMvc
        .perform(get(PATH, "Bad_Slug").param("locale", "de"))
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.code").value("VALIDATION_FAILED"))
        .andExpect(jsonPath("$.errors.length()").value(2))
        .andExpect(jsonPath("$.errors[0].field").value("slug"))
        .andExpect(jsonPath("$.errors[1].field").value("locale"));
  }

  private void expectNotFound(String slug, String locale) throws Exception {
    mockMvc
        .perform(get(PATH, slug).param("locale", locale))
        .andExpect(status().isNotFound())
        .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
        .andExpect(jsonPath("$.code").value("RESOURCE_NOT_FOUND"));
  }

  private void expectInvalidSlug(String slug) throws Exception {
    mockMvc
        .perform(get(PATH, slug).param("locale", "en"))
        .andExpect(status().isBadRequest())
        .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
        .andExpect(jsonPath("$.code").value("VALIDATION_FAILED"))
        .andExpect(jsonPath("$.errors.length()").value(1))
        .andExpect(jsonPath("$.errors[0].field").value("slug"))
        .andExpect(jsonPath("$.errors[0].rejectedValue").value(slug))
        .andExpect(jsonPath("$.errors[0].message").isNotEmpty());
  }

  private void image(UUID id, String hex, int width, int height) {
    jdbc.sql(
            """
            INSERT INTO app.images
                (id, storage_key, content_type, width, height, byte_size, attached_at)
            VALUES (:id, :hex, 'image/jpeg', :width, :height, 1000, now())
            """)
        .param("id", id)
        .param("hex", hex)
        .param("width", width)
        .param("height", height)
        .update();
  }

  private void place(UUID id, boolean isAirport, UUID image, String nameEn, String nameVi) {
    jdbc.sql("INSERT INTO app.places (id, is_airport, image_id) VALUES (:id, :airport, :image)")
        .param("id", id)
        .param("airport", isAirport)
        .param("image", image)
        .update();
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

  private void route(
      UUID id,
      UUID origin,
      UUID destination,
      int order,
      boolean visible,
      UUID cover,
      int distanceKm,
      int durationMinutes) {
    jdbc.sql(
            """
            INSERT INTO app.routes (id, origin_place_id, destination_place_id, distance_km,
                                    duration_minutes, is_visible, position, cover_image_id)
            VALUES (:id, :origin, :destination, :km, :minutes, :visible, :position, :cover)
            """)
        .param("id", id)
        .param("origin", origin)
        .param("destination", destination)
        .param("km", distanceKm)
        .param("minutes", durationMinutes)
        .param("visible", visible)
        // Xa các position mà test khác, như PublicRouteIntegrationTest, có thể dùng.
        .param("position", 91_000 + order)
        .param("cover", cover)
        .update();
  }

  private void translation(UUID route, String locale, String status, String slug) {
    jdbc.sql(
            """
            INSERT INTO app.route_translations (route_id, locale, status, published_at, slug,
                                                name, seo_title, seo_description)
            VALUES (:route, :locale, :status,
                    CASE WHEN :status = 'PUBLISHED' THEN now() END,
                    :slug, :name, :title, :description)
            """)
        .param("route", route)
        .param("locale", locale)
        .param("status", status)
        .param("slug", slug)
        .param("name", "Name " + slug)
        .param("title", "Title " + slug)
        .param("description", "Description " + slug)
        .update();
  }

  private void price(UUID route, String vehicleType, int vnd) {
    jdbc.sql(
            """
            INSERT INTO app.route_prices (route_id, vehicle_type, price_vnd)
            VALUES (:route, :type, :vnd)
            """)
        .param("route", route)
        .param("type", vehicleType)
        .param("vnd", vnd)
        .update();
  }

  private void stop(UUID route, int position, UUID place) {
    jdbc.sql(
            """
            INSERT INTO app.route_stops (route_id, position, place_id)
            VALUES (:route, :position, :place)
            """)
        .param("route", route)
        .param("position", position)
        .param("place", place)
        .update();
  }

  private void redirect(String locale, String slug, UUID route) {
    jdbc.sql(
            """
            INSERT INTO app.route_slug_redirects (locale, slug, route_id)
            VALUES (:locale, :slug, :route)
            """)
        .param("locale", locale)
        .param("slug", slug)
        .param("route", route)
        .update();
  }

  /** Hikari của app tắt auto-commit: câu ghi cần transaction của chính nó để request thấy. */
  private void inTransaction(Runnable writes) {
    new TransactionTemplate(transactionManager).executeWithoutResult(status -> writes.run());
  }

  private JsonNode read(String slug, String locale) throws Exception {
    String body =
        mockMvc
            .perform(get(PATH, slug).param("locale", locale))
            .andExpect(status().isOk())
            .andReturn()
            .getResponse()
            .getContentAsString();
    return json.readTree(body);
  }

  private static List<String> texts(JsonNode array) {
    return StreamSupport.stream(array.spliterator(), false).map(JsonNode::asString).toList();
  }
}
