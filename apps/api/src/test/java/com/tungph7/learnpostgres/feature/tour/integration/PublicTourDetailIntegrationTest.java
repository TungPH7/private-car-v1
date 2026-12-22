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
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

import com.tungph7.learnpostgres.AbstractContainerBaseTest;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

/**
 * {@code GET /api/v1/tours/{slug}?locale=} end-to-end trên Postgres thật (API Contract "Tour công
 * khai" của docs/specs/PCAR-104/plan.md; NFR8): bảng của V23, bộ lọc của SecurityConfig, hình JSON
 * của {@code TourDetailResponse}. Mọi request ở đây không có token.
 *
 * <p>Mỗi test có cùng bộ tour thử, tạo trước test và xóa sau test:
 *
 * <ul>
 *   <li>{@code CITY_TOUR}: hiện, en và vi Đã đăng, fr Nháp, giá 4 và 7 chỗ, ảnh bìa, từ Huế; bản en
 *       có giới thiệu, giá gồm, giá không gồm; slug en cũ {@code OLD_SLUG}; lịch trình của AC5:
 *       08:00 Đại Nội (có ảnh), 12:00 ăn trưa (chữ tự do), Lăng Tự Đức (không giờ, không ảnh);
 *   <li>{@code DMZ}: hiện, en Đã đăng, chỉ giá 4 chỗ, không ảnh bìa, giới thiệu hay lịch trình;
 *   <li>{@code HIDDEN}: Ẩn, en Đã đăng, có giá, có slug en cũ;
 *   <li>{@code VI_ONLY}: hiện, en Nháp, vi Đã đăng, có giá;
 *   <li>{@code NO_PRICE}: hiện, en Đã đăng, không có giá nào.
 * </ul>
 */
@SpringBootTest
@AutoConfigureMockMvc
class PublicTourDetailIntegrationTest extends AbstractContainerBaseTest {

  private static final String PATH = "/api/v1/tours/{slug}";

  private static final UUID COVER = UUID.fromString("01970000-0000-7000-8000-00000000f301");
  private static final String COVER_HEX = "f3000000000000000000000000000001";

  private static final UUID CITADEL_PHOTO = UUID.fromString("01970000-0000-7000-8000-00000000f302");
  private static final String CITADEL_PHOTO_HEX = "f3000000000000000000000000000002";

  private static final UUID HUE = UUID.fromString("01970000-0000-7000-8000-00000000f311");
  private static final UUID DA_NANG = UUID.fromString("01970000-0000-7000-8000-00000000f312");
  private static final UUID CITADEL = UUID.fromString("01970000-0000-7000-8000-00000000f313");
  private static final UUID TU_DUC = UUID.fromString("01970000-0000-7000-8000-00000000f314");

  private static final UUID CITY_TOUR = UUID.fromString("01970000-0000-7000-8000-00000000f321");
  private static final UUID DMZ = UUID.fromString("01970000-0000-7000-8000-00000000f322");
  private static final UUID HIDDEN = UUID.fromString("01970000-0000-7000-8000-00000000f323");
  private static final UUID VI_ONLY = UUID.fromString("01970000-0000-7000-8000-00000000f324");
  private static final UUID NO_PRICE = UUID.fromString("01970000-0000-7000-8000-00000000f325");

  private static final String SLUG = "test-detail-hue-city-tour";
  private static final String SLUG_VI = "test-detail-tour-hue";
  private static final String OLD_SLUG = "test-detail-old-hue-city-tour";
  private static final String DMZ_SLUG = "test-detail-hue-dmz-tour";
  private static final String VI_ONLY_SLUG = "test-detail-tour-ngu-hanh-son";

  private static final List<UUID> TOURS = List.of(CITY_TOUR, DMZ, HIDDEN, VI_ONLY, NO_PRICE);
  private static final List<UUID> PLACES = List.of(HUE, DA_NANG, CITADEL, TU_DUC);
  private static final List<UUID> IMAGES = List.of(COVER, CITADEL_PHOTO);

  @Autowired MockMvc mockMvc;
  @Autowired ObjectMapper json;
  @Autowired JdbcClient jdbc;
  @Autowired PlatformTransactionManager transactionManager;

  @BeforeEach
  void createTheTestTours() {
    inTransaction(
        () -> {
          image(COVER, COVER_HEX, 2048, 1365);
          image(CITADEL_PHOTO, CITADEL_PHOTO_HEX, 1600, 1200);
          place(HUE, null, "Hue", "Huế");
          place(DA_NANG, null, "Da Nang", "Đà Nẵng");
          place(CITADEL, CITADEL_PHOTO, "Imperial Citadel", "Đại Nội");
          place(TU_DUC, null, "Tu Duc Tomb", "Lăng Tự Đức");
          jdbc.sql(
                  """
                  UPDATE app.place_translations
                  SET description = 'The walled palace of the Nguyen kings.'
                  WHERE place_id = :id AND locale = 'en'
                  """)
              .param("id", CITADEL)
              .update();

          tour(CITY_TOUR, HUE, 1, true, COVER, 480);
          translation(CITY_TOUR, "en", "PUBLISHED", SLUG);
          translation(CITY_TOUR, "vi", "PUBLISHED", SLUG_VI);
          translation(CITY_TOUR, "fr", "DRAFT", "test-detail-visite-de-hue");
          jdbc.sql(
                  """
                  UPDATE app.tour_translations
                  SET intro = 'A full day.' || chr(10) || chr(10) || 'Second paragraph.',
                      included = ARRAY['Fuel', 'Tolls'],
                      excluded = ARRAY['Tickets', 'Lunch']
                  WHERE tour_id = :id AND locale = 'en'
                  """)
              .param("id", CITY_TOUR)
              .update();
          price(CITY_TOUR, "seat-7", 800_000);
          price(CITY_TOUR, "seat-4", 700_000);
          redirect("en", OLD_SLUG, CITY_TOUR);
          // Dòng tạo ngược thứ tự, để test thấy api xếp theo position.
          placeItem(CITY_TOUR, 3, null, TU_DUC);
          textItem(CITY_TOUR, 2, "12:00", "Lunch in the city", "Ăn trưa trong thành phố");
          placeItem(CITY_TOUR, 1, "08:00", CITADEL);

          tour(DMZ, HUE, 2, true, null, 600);
          translation(DMZ, "en", "PUBLISHED", DMZ_SLUG);
          price(DMZ, "seat-4", 1_750_000);

          tour(HIDDEN, DA_NANG, 3, false, null, 480);
          translation(HIDDEN, "en", "PUBLISHED", "test-detail-ba-na-hills-tour");
          price(HIDDEN, "seat-4", 1_000_000);
          redirect("en", "test-detail-old-ba-na-hills-tour", HIDDEN);

          tour(VI_ONLY, DA_NANG, 4, true, null, 240);
          translation(VI_ONLY, "en", "DRAFT", "test-detail-marble-mountains-tour");
          translation(VI_ONLY, "vi", "PUBLISHED", VI_ONLY_SLUG);
          price(VI_ONLY, "seat-4", 600_000);

          tour(NO_PRICE, DA_NANG, 5, true, null, 300);
          translation(NO_PRICE, "en", "PUBLISHED", "test-detail-son-tra-tour");
        });
  }

  @AfterEach
  void deleteTheTestTours() {
    inTransaction(
        () -> {
          jdbc.sql("DELETE FROM app.tours WHERE id IN (:ids)").param("ids", TOURS).update();
          jdbc.sql("DELETE FROM app.places WHERE id IN (:ids)").param("ids", PLACES).update();
          jdbc.sql("DELETE FROM app.images WHERE id IN (:ids)").param("ids", IMAGES).update();
          jdbc.sql("UPDATE app.usd_exchange_rate SET vnd_per_usd = NULL WHERE id = 1").update();
        });
  }

  @Test
  void get_withoutAToken_givesTheDetailOfTheContract() throws Exception {
    JsonNode body = read(SLUG, "en");

    assertThat(body.propertyNames()).containsExactlyInAnyOrder("locale", "vndPerUsd", "tour");
    assertThat(body.get("locale").asString()).isEqualTo("en");
  }

  @Test
  void get_givesTheFieldsOfTheList_inTheLanguageOfTheRequest() throws Exception {
    JsonNode tour = read(SLUG_VI, "vi").get("tour");

    assertThat(tour.get("id").asString()).isEqualTo(CITY_TOUR.toString());
    assertThat(tour.get("slug").asString()).isEqualTo(SLUG_VI);
    assertThat(tour.get("name").asString()).isEqualTo("Name " + SLUG_VI);
    assertThat(tour.get("durationMinutes").asInt()).isEqualTo(480);
    assertThat(tour.get("startPlace").propertyNames()).containsExactlyInAnyOrder("id", "name");
    assertThat(tour.get("startPlace").get("id").asString()).isEqualTo(HUE.toString());
    assertThat(tour.get("startPlace").get("name").asString()).isEqualTo("Huế");
  }

  @Test
  void get_givesTheSeoTitleAndDescriptionOfTheTranslation() throws Exception {
    JsonNode tour = read(SLUG_VI, "vi").get("tour");

    assertThat(tour.get("seoTitle").asString()).isEqualTo("Title " + SLUG_VI);
    assertThat(tour.get("seoDescription").asString()).isEqualTo("Description " + SLUG_VI);
  }

  @Test
  void get_givesTheIntroAndTheIncludedAndExcludedItemsInTheirOrder() throws Exception {
    JsonNode tour = read(SLUG, "en").get("tour");

    assertThat(tour.get("intro").asString()).isEqualTo("A full day.\n\nSecond paragraph.");
    assertThat(texts(tour.get("included"))).containsExactly("Fuel", "Tolls");
    assertThat(texts(tour.get("excluded"))).containsExactly("Tickets", "Lunch");
  }

  @Test
  void get_givesANullIntroAndEmptyLists_whenTheTranslationHasNone() throws Exception {
    JsonNode tour = read(SLUG_VI, "vi").get("tour");

    assertThat(tour.has("intro")).isTrue();
    assertThat(tour.get("intro").isNull()).isTrue();
    assertThat(tour.get("included").isArray()).isTrue();
    assertThat(tour.get("included").isEmpty()).isTrue();
    assertThat(tour.get("excluded").isArray()).isTrue();
    assertThat(tour.get("excluded").isEmpty()).isTrue();
  }

  @Test
  void get_givesThePricesInTheOrderOfTheVehicleTypes_andTheCoverImage() throws Exception {
    JsonNode tour = read(SLUG, "en").get("tour");

    JsonNode prices = tour.get("prices");
    assertThat(prices).hasSize(2);
    assertThat(prices.get(0).propertyNames()).containsExactlyInAnyOrder("vehicleType", "vnd");
    assertThat(prices.get(0).get("vehicleType").asString()).isEqualTo("seat-4");
    assertThat(prices.get(0).get("vnd").asLong()).isEqualTo(700_000);
    assertThat(prices.get(1).get("vehicleType").asString()).isEqualTo("seat-7");
    assertThat(prices.get(1).get("vnd").asLong()).isEqualTo(800_000);
    JsonNode cover = tour.get("coverImage");
    assertThat(cover.propertyNames()).containsExactlyInAnyOrder("key", "width", "height");
    assertThat(cover.get("key").asString()).isEqualTo(COVER_HEX);
    assertThat(cover.get("width").asInt()).isEqualTo(2048);
    assertThat(cover.get("height").asInt()).isEqualTo(1365);
  }

  @Test
  void get_givesOnlyTheVehicleTypesThatHaveAPrice_andANullCover_whenTheTourHasNone()
      throws Exception {
    JsonNode tour = read(DMZ_SLUG, "en").get("tour");

    assertThat(tour.get("prices")).hasSize(1);
    assertThat(tour.get("prices").get(0).get("vehicleType").asString()).isEqualTo("seat-4");
    assertThat(tour.has("coverImage")).isTrue();
    assertThat(tour.get("coverImage").isNull()).isTrue();
  }

  @Test
  void get_givesOnlyThePublishedTranslationsAsAlternates_inTheOrderOfTheLanguages()
      throws Exception {
    JsonNode alternates = read(SLUG_VI, "vi").get("tour").get("alternates");

    assertThat(alternates).hasSize(2);
    assertThat(alternates.get(0).propertyNames()).containsExactlyInAnyOrder("locale", "slug");
    assertThat(alternates.get(0).get("locale").asString()).isEqualTo("en");
    assertThat(alternates.get(0).get("slug").asString()).isEqualTo(SLUG);
    assertThat(alternates.get(1).get("locale").asString()).isEqualTo("vi");
    assertThat(alternates.get(1).get("slug").asString()).isEqualTo(SLUG_VI);
  }

  @Test
  void get_givesTheNameOfThePublishedEnglishTranslation_inEveryLanguage() throws Exception {
    assertThat(read(SLUG_VI, "vi").get("tour").get("nameEn").asString()).isEqualTo("Name " + SLUG);
    assertThat(read(SLUG, "en").get("tour").get("nameEn").asString()).isEqualTo("Name " + SLUG);
  }

  @Test
  void get_whenTheEnglishTranslationIsADraft_givesNothingOfIt() throws Exception {
    JsonNode tour = read(VI_ONLY_SLUG, "vi").get("tour");

    assertThat(tour.has("nameEn")).isTrue();
    assertThat(tour.get("nameEn").isNull()).isTrue();
    assertThat(tour.toString()).doesNotContain("marble-mountains");
  }

  @Test
  void get_whenThereIsNoEnglishTranslation_givesANullEnglishName() throws Exception {
    inTransaction(
        () ->
            jdbc.sql("DELETE FROM app.tour_translations WHERE tour_id = :id AND locale = 'en'")
                .param("id", VI_ONLY)
                .update());

    assertThat(read(VI_ONLY_SLUG, "vi").get("tour").get("nameEn").isNull()).isTrue();
  }

  @Test
  void get_givesTheItineraryInTheOrderOfTheAdmin_withPlacesAndFreeText() throws Exception {
    JsonNode itinerary = read(SLUG, "en").get("tour").get("itinerary");

    assertThat(itinerary).hasSize(3);
    JsonNode citadel = itinerary.get(0);
    assertThat(citadel.propertyNames()).containsExactlyInAnyOrder("kind", "time", "place");
    assertThat(citadel.get("kind").asString()).isEqualTo("PLACE");
    assertThat(citadel.get("time").asString()).isEqualTo("08:00");
    JsonNode place = citadel.get("place");
    assertThat(place.propertyNames())
        .containsExactlyInAnyOrder("id", "name", "description", "image");
    assertThat(place.get("id").asString()).isEqualTo(CITADEL.toString());
    assertThat(place.get("name").asString()).isEqualTo("Imperial Citadel");
    assertThat(place.get("description").asString())
        .isEqualTo("The walled palace of the Nguyen kings.");
    assertThat(place.get("image").propertyNames())
        .containsExactlyInAnyOrder("key", "width", "height");
    assertThat(place.get("image").get("key").asString()).isEqualTo(CITADEL_PHOTO_HEX);
    assertThat(place.get("image").get("width").asInt()).isEqualTo(1600);
    assertThat(place.get("image").get("height").asInt()).isEqualTo(1200);

    JsonNode lunch = itinerary.get(1);
    assertThat(lunch.propertyNames()).containsExactlyInAnyOrder("kind", "time", "text");
    assertThat(lunch.get("kind").asString()).isEqualTo("TEXT");
    assertThat(lunch.get("time").asString()).isEqualTo("12:00");
    assertThat(lunch.get("text").asString()).isEqualTo("Lunch in the city");

    JsonNode tuDuc = itinerary.get(2);
    assertThat(tuDuc.get("kind").asString()).isEqualTo("PLACE");
    assertThat(tuDuc.has("time")).isTrue();
    assertThat(tuDuc.get("time").isNull()).isTrue();
    assertThat(tuDuc.get("place").get("name").asString()).isEqualTo("Tu Duc Tomb");
    assertThat(tuDuc.get("place").get("description").isNull()).isTrue();
    assertThat(tuDuc.get("place").get("image").isNull()).isTrue();
  }

  @Test
  void get_givesTheItineraryInTheLanguageOfTheRequest_withoutTheEnglishDescription()
      throws Exception {
    JsonNode itinerary = read(SLUG_VI, "vi").get("tour").get("itinerary");

    assertThat(itinerary.get(0).get("place").get("name").asString()).isEqualTo("Đại Nội");
    assertThat(itinerary.get(0).get("place").get("description").isNull()).isTrue();
    assertThat(itinerary.get(1).get("text").asString()).isEqualTo("Ăn trưa trong thành phố");
    assertThat(itinerary.get(2).get("place").get("name").asString()).isEqualTo("Lăng Tự Đức");
  }

  @Test
  void get_whenAPlaceHasNoNameInTheLanguage_givesItsEnglishName() throws Exception {
    inTransaction(
        () ->
            jdbc.sql("DELETE FROM app.place_translations WHERE place_id = :id AND locale = 'vi'")
                .param("id", CITADEL)
                .update());

    JsonNode place = read(SLUG_VI, "vi").get("tour").get("itinerary").get(0).get("place");

    assertThat(place.get("name").asString()).isEqualTo("Imperial Citadel");
    assertThat(place.get("description").isNull()).isTrue();
  }

  @Test
  void get_leavesOutAFreeTextThatExistsOnlyInADraftLanguage() throws Exception {
    // Api admin không cho đăng một bản thiếu chữ (NFR9), nhưng DB không chặn: response không được
    // mang chữ của bản Nháp hay một dòng trống.
    inTransaction(
        () -> {
          UUID item = item(CITY_TOUR, 4, "TEXT", "15:00", null);
          text(item, "fr", "Brouillon secret");
        });

    JsonNode tour = read(SLUG, "en").get("tour");

    assertThat(tour.get("itinerary")).hasSize(3);
    assertThat(tour.toString()).doesNotContain("Brouillon");
  }

  @Test
  void get_givesAnEmptyItinerary_whenTheTourHasNone() throws Exception {
    JsonNode itinerary = read(DMZ_SLUG, "en").get("tour").get("itinerary");

    assertThat(itinerary.isArray()).isTrue();
    assertThat(itinerary.isEmpty()).isTrue();
  }

  @Test
  void get_givesEveryFieldOfTourDetail_andNoFieldOfTheAdmin() throws Exception {
    assertThat(read(SLUG, "en").get("tour").propertyNames())
        .containsExactlyInAnyOrder(
            "id",
            "slug",
            "name",
            "startPlace",
            "durationMinutes",
            "prices",
            "coverImage",
            "alternates",
            "nameEn",
            "seoTitle",
            "seoDescription",
            "intro",
            "included",
            "excluded",
            "itinerary");
  }

  @Test
  void get_withAnOldSlug_givesTheTourWithItsCurrentSlug() throws Exception {
    JsonNode tour = read(OLD_SLUG, "en").get("tour");

    assertThat(tour.get("id").asString()).isEqualTo(CITY_TOUR.toString());
    assertThat(tour.get("slug").asString()).isEqualTo(SLUG);
  }

  @Test
  void get_withASlugThatIsAlsoAnOldSlugOfAnotherTour_givesTheTourThatUsesIt() throws Exception {
    // DB cho phép cả hai dòng, vì chúng ở hai bảng: slug đang dùng thắng (NFR16).
    inTransaction(() -> redirect("en", DMZ_SLUG, CITY_TOUR));

    JsonNode tour = read(DMZ_SLUG, "en").get("tour");

    assertThat(tour.get("id").asString()).isEqualTo(DMZ.toString());
  }

  @Test
  void get_givesTheRateOfTheAdmin_orNull() throws Exception {
    JsonNode body = read(SLUG, "en");
    assertThat(body.has("vndPerUsd")).isTrue();
    assertThat(body.get("vndPerUsd").isNull()).isTrue();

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
  void get_aHiddenTour_givesNotFound() throws Exception {
    expectNotFound("test-detail-ba-na-hills-tour", "en");
  }

  @Test
  void get_theOldSlugOfAHiddenTour_givesNotFound() throws Exception {
    expectNotFound("test-detail-old-ba-na-hills-tour", "en");
  }

  @Test
  void get_aDraftTranslation_givesNotFound() throws Exception {
    expectNotFound("test-detail-visite-de-hue", "fr");
  }

  @Test
  void get_theOldSlugOfATourWhoseTranslationIsADraft_givesNotFound() throws Exception {
    inTransaction(() -> toDraft(CITY_TOUR, "en"));

    expectNotFound(OLD_SLUG, "en");
  }

  @Test
  void get_aTourWithoutAnyPrice_givesNotFound() throws Exception {
    expectNotFound("test-detail-son-tra-tour", "en");
  }

  @Test
  void get_anUnknownSlug_givesNotFound() throws Exception {
    expectNotFound("test-detail-no-such-tour", "en");
  }

  @Test
  void get_theSlugOfAnotherLanguage_givesNotFound() throws Exception {
    // Tour có bản vi Đã đăng, nhưng slug en không phải slug vi của nó (AC8).
    expectNotFound(SLUG, "vi");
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
    expectInvalidSlug("Test-Detail-Hue-City-Tour");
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

  @Test
  void get_isDocumentedInTheOpenApi() throws Exception {
    JsonNode responses = openApi().get("paths").get(PATH).get("get").get("responses");

    assertThat(responses.propertyNames()).contains("200", "400", "404");
  }

  @Test
  void openApi_describesTheTwoKindsOfAnItineraryItem() throws Exception {
    JsonNode item = openApi().get("components").get("schemas").get("ItineraryItem");

    assertThat(item.get("discriminator").get("propertyName").asString()).isEqualTo("kind");
    assertThat(item.get("discriminator").get("mapping").propertyNames())
        .containsExactlyInAnyOrder("PLACE", "TEXT");
    // Hai loại dòng kế thừa ItineraryItem (allOf); oneOf ở đây nữa thì schema trỏ vòng.
    assertThat(item.has("oneOf")).isFalse();
    assertThat(
            openApi()
                .at("/components/schemas/TourDetail/properties/itinerary/items/oneOf")
                .findValuesAsString("$ref"))
        .containsExactlyInAnyOrder(
            "#/components/schemas/PlaceItem", "#/components/schemas/TextItem");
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

  private void place(UUID id, UUID image, String nameEn, String nameVi) {
    jdbc.sql("INSERT INTO app.places (id, image_id) VALUES (:id, :image)")
        .param("id", id)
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
        // Xa các position mà test khác, như PublicTourIntegrationTest, có thể dùng.
        .param("position", 91_000 + order)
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
                    :slug, :name, :title, :description)
            """)
        .param("tour", tour)
        .param("locale", locale)
        .param("status", status)
        .param("slug", slug)
        .param("name", "Name " + slug)
        .param("title", "Title " + slug)
        .param("description", "Description " + slug)
        .update();
  }

  private void toDraft(UUID tour, String locale) {
    jdbc.sql(
            """
            UPDATE app.tour_translations SET status = 'DRAFT'
            WHERE tour_id = :tour AND locale = :locale
            """)
        .param("tour", tour)
        .param("locale", locale)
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

  private void placeItem(UUID tour, int position, String time, UUID place) {
    item(tour, position, "PLACE", time, place);
  }

  private void textItem(UUID tour, int position, String time, String en, String vi) {
    UUID item = item(tour, position, "TEXT", time, null);
    text(item, "en", en);
    text(item, "vi", vi);
  }

  private UUID item(UUID tour, int position, String kind, String time, UUID place) {
    return jdbc.sql(
            """
            INSERT INTO app.tour_itinerary_items (tour_id, position, kind, time_of_day, place_id)
            VALUES (:tour, :position, :kind, CAST(:time AS TIME), :place)
            RETURNING id
            """)
        .param("tour", tour)
        .param("position", position)
        .param("kind", kind)
        .param("time", time)
        .param("place", place)
        .query(UUID.class)
        .single();
  }

  private void text(UUID item, String locale, String text) {
    jdbc.sql(
            """
            INSERT INTO app.tour_itinerary_texts (item_id, locale, text)
            VALUES (:item, :locale, :text)
            """)
        .param("item", item)
        .param("locale", locale)
        .param("text", text)
        .update();
  }

  private void redirect(String locale, String slug, UUID tour) {
    jdbc.sql(
            """
            INSERT INTO app.tour_slug_redirects (locale, slug, tour_id)
            VALUES (:locale, :slug, :tour)
            """)
        .param("locale", locale)
        .param("slug", slug)
        .param("tour", tour)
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

  private JsonNode openApi() throws Exception {
    return json.readTree(
        mockMvc
            .perform(get("/v3/api-docs"))
            .andExpect(status().isOk())
            .andReturn()
            .getResponse()
            .getContentAsString());
  }

  private static List<String> texts(JsonNode array) {
    return StreamSupport.stream(array.spliterator(), false).map(JsonNode::asString).toList();
  }
}
