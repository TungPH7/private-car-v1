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
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

import com.tungph7.learnpostgres.AbstractContainerBaseTest;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

/**
 * {@code GET /api/v1/routes?locale=} end-to-end trên Postgres thật (API Contract "Tuyến công khai"
 * của docs/specs/PCAR-52/plan.md; NFR9): bảng của V22, bộ lọc của SecurityConfig, hình JSON của
 * {@code RouteListResponse}.
 *
 * <p>Mỗi test có cùng bộ tuyến thử, tạo trước test và xóa sau test:
 *
 * <ul>
 *   <li>{@code AIRPORT_TO_HOI_AN}: hiện, en và vi Đã đăng, fr Nháp, giá 4 và 7 chỗ, có ảnh bìa;
 *   <li>{@code DA_NANG_TO_HUE}: hiện, en Đã đăng, chỉ giá 4 chỗ, không ảnh bìa; đứng đầu theo
 *       {@code position} dù tạo sau;
 *   <li>{@code HIDDEN}: Ẩn, en Đã đăng, có giá;
 *   <li>{@code VI_ONLY}: hiện, en Nháp, vi Đã đăng, có giá;
 *   <li>{@code NO_PRICE}: hiện, en Đã đăng, không có giá nào.
 * </ul>
 */
@SpringBootTest
@AutoConfigureMockMvc
class PublicRouteIntegrationTest extends AbstractContainerBaseTest {

  private static final String PATH = "/api/v1/routes";

  private static final UUID COVER = UUID.fromString("01970000-0000-7000-8000-00000000e001");
  private static final String COVER_KEY = "0123456789abcdef0123456789abcdef";

  private static final UUID AIRPORT = UUID.fromString("01970000-0000-7000-8000-00000000e101");
  private static final UUID HOI_AN = UUID.fromString("01970000-0000-7000-8000-00000000e102");
  private static final UUID DA_NANG = UUID.fromString("01970000-0000-7000-8000-00000000e103");
  private static final UUID HUE = UUID.fromString("01970000-0000-7000-8000-00000000e104");

  private static final UUID AIRPORT_TO_HOI_AN =
      UUID.fromString("01970000-0000-7000-8000-00000000e201");
  private static final UUID DA_NANG_TO_HUE =
      UUID.fromString("01970000-0000-7000-8000-00000000e202");
  private static final UUID HIDDEN = UUID.fromString("01970000-0000-7000-8000-00000000e203");
  private static final UUID VI_ONLY = UUID.fromString("01970000-0000-7000-8000-00000000e204");
  private static final UUID NO_PRICE = UUID.fromString("01970000-0000-7000-8000-00000000e205");

  private static final List<UUID> ROUTES =
      List.of(AIRPORT_TO_HOI_AN, DA_NANG_TO_HUE, HIDDEN, VI_ONLY, NO_PRICE);
  private static final List<UUID> PLACES = List.of(AIRPORT, HOI_AN, DA_NANG, HUE);

  @Autowired MockMvc mockMvc;
  @Autowired ObjectMapper json;
  @Autowired JdbcClient jdbc;
  @Autowired PlatformTransactionManager transactionManager;

  @BeforeEach
  void createTheTestRoutes() {
    inTransaction(
        () -> {
          jdbc.sql(
                  """
                  INSERT INTO app.images
                      (id, storage_key, content_type, width, height, byte_size, attached_at)
                  VALUES (:id, :key, 'image/jpeg', 2048, 1365, 1000, now())
                  """)
              .param("id", COVER)
              .param("key", COVER_KEY)
              .update();
          place(AIRPORT, true, "Da Nang Airport", "Sân bay Đà Nẵng");
          place(HOI_AN, false, "Hoi An", "Hội An");
          place(DA_NANG, false, "Da Nang", "Đà Nẵng");
          place(HUE, false, "Hue", "Huế");

          route(AIRPORT_TO_HOI_AN, AIRPORT, HOI_AN, 2, true, COVER, 30, 45);
          translation(AIRPORT_TO_HOI_AN, "en", "PUBLISHED", "test-airport-to-hoi-an");
          translation(AIRPORT_TO_HOI_AN, "vi", "PUBLISHED", "test-san-bay-den-hoi-an");
          translation(AIRPORT_TO_HOI_AN, "fr", "DRAFT", "test-aeroport-a-hoi-an");
          price(AIRPORT_TO_HOI_AN, "seat-7", 1_500_000);
          price(AIRPORT_TO_HOI_AN, "seat-4", 1_200_000);

          route(DA_NANG_TO_HUE, DA_NANG, HUE, 1, true, null, 100, 180);
          translation(DA_NANG_TO_HUE, "en", "PUBLISHED", "test-da-nang-to-hue");
          price(DA_NANG_TO_HUE, "seat-4", 1_313_000);

          route(HIDDEN, HUE, DA_NANG, 3, false, null, 100, 180);
          translation(HIDDEN, "en", "PUBLISHED", "test-hue-to-da-nang");
          price(HIDDEN, "seat-4", 1_200_000);

          route(VI_ONLY, HOI_AN, HUE, 4, true, null, 130, 200);
          translation(VI_ONLY, "en", "DRAFT", "test-hoi-an-to-hue");
          translation(VI_ONLY, "vi", "PUBLISHED", "test-hoi-an-den-hue");
          price(VI_ONLY, "seat-4", 1_400_000);

          route(NO_PRICE, DA_NANG, HOI_AN, 5, true, null, 30, 45);
          translation(NO_PRICE, "en", "PUBLISHED", "test-da-nang-to-hoi-an");
        });
  }

  @AfterEach
  void deleteTheTestRoutes() {
    inTransaction(
        () -> {
          jdbc.sql("DELETE FROM app.routes WHERE id IN (:ids)").param("ids", ROUTES).update();
          jdbc.sql("DELETE FROM app.places WHERE id IN (:ids)").param("ids", PLACES).update();
          jdbc.sql("DELETE FROM app.images WHERE id = :id").param("id", COVER).update();
          jdbc.sql("UPDATE app.usd_exchange_rate SET vnd_per_usd = NULL WHERE id = 1").update();
        });
  }

  @Test
  void get_withoutAToken_givesTheListOfTheContract() throws Exception {
    JsonNode body = read(get(PATH).param("locale", "en"));

    assertThat(body.propertyNames())
        .containsExactlyInAnyOrder("locale", "vndPerUsd", "localesWithRoutes", "routes");
    assertThat(body.get("locale").asString()).isEqualTo("en");
  }

  @Test
  void get_listsOnlyTheVisibleRoutesOfTheLanguage_inTheOrderOfTheAdmin() throws Exception {
    JsonNode body = read(get(PATH).param("locale", "en"));

    assertThat(ids(body.get("routes")))
        .containsExactly(DA_NANG_TO_HUE.toString(), AIRPORT_TO_HOI_AN.toString());
  }

  @Test
  void get_inAnotherLanguage_listsTheRoutesPublishedInIt() throws Exception {
    JsonNode body = read(get(PATH).param("locale", "vi"));

    assertThat(body.get("locale").asString()).isEqualTo("vi");
    assertThat(ids(body.get("routes")))
        .containsExactly(AIRPORT_TO_HOI_AN.toString(), VI_ONLY.toString());
  }

  @Test
  void get_inALanguageWithoutRoutes_givesAnEmptyList() throws Exception {
    JsonNode body = read(get(PATH).param("locale", "ja"));

    assertThat(body.get("routes").isArray()).isTrue();
    assertThat(body.get("routes").isEmpty()).isTrue();
    assertThat(texts(body.get("localesWithRoutes"))).containsExactly("en", "vi");
  }

  @Test
  void get_givesEachRouteWithEveryFieldOfRouteSummary() throws Exception {
    JsonNode route = routeOf(read(get(PATH).param("locale", "vi")), AIRPORT_TO_HOI_AN);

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
            "alternates");
    assertThat(route.get("slug").asString()).isEqualTo("test-san-bay-den-hoi-an");
    assertThat(route.get("name").asString()).isEqualTo("Tuyến test-san-bay-den-hoi-an");
    assertThat(route.get("distanceKm").asInt()).isEqualTo(30);
    assertThat(route.get("durationMinutes").asInt()).isEqualTo(45);
  }

  @Test
  void get_givesThePlacesInTheLanguageOfTheRequest_withTheirEnglishName() throws Exception {
    JsonNode route = routeOf(read(get(PATH).param("locale", "vi")), AIRPORT_TO_HOI_AN);

    JsonNode origin = route.get("origin");
    assertThat(origin.propertyNames())
        .containsExactlyInAnyOrder("id", "name", "nameEn", "isAirport");
    assertThat(origin.get("id").asString()).isEqualTo(AIRPORT.toString());
    assertThat(origin.get("name").asString()).isEqualTo("Sân bay Đà Nẵng");
    assertThat(origin.get("nameEn").asString()).isEqualTo("Da Nang Airport");
    assertThat(origin.get("isAirport").asBoolean()).isTrue();
    assertThat(route.get("destination").get("name").asString()).isEqualTo("Hội An");
    assertThat(route.get("destination").get("isAirport").asBoolean()).isFalse();
  }

  @Test
  void get_whenAPlaceHasNoNameInTheLanguage_givesItsEnglishName() throws Exception {
    inTransaction(
        () ->
            jdbc.sql("DELETE FROM app.place_translations WHERE place_id = :id AND locale = 'vi'")
                .param("id", HOI_AN)
                .update());

    JsonNode route = routeOf(read(get(PATH).param("locale", "vi")), AIRPORT_TO_HOI_AN);

    assertThat(route.get("destination").get("name").asString()).isEqualTo("Hoi An");
  }

  @Test
  void get_givesThePricesInTheOrderOfTheVehicleTypes() throws Exception {
    JsonNode route = routeOf(read(get(PATH).param("locale", "en")), AIRPORT_TO_HOI_AN);

    JsonNode prices = route.get("prices");
    assertThat(prices).hasSize(2);
    assertThat(prices.get(0).propertyNames()).containsExactlyInAnyOrder("vehicleType", "vnd");
    assertThat(prices.get(0).get("vehicleType").asString()).isEqualTo("seat-4");
    assertThat(prices.get(0).get("vnd").asLong()).isEqualTo(1_200_000);
    assertThat(prices.get(1).get("vehicleType").asString()).isEqualTo("seat-7");
    assertThat(prices.get(1).get("vnd").asLong()).isEqualTo(1_500_000);
  }

  @Test
  void get_givesOnlyTheVehicleTypesThatHaveAPrice() throws Exception {
    JsonNode route = routeOf(read(get(PATH).param("locale", "en")), DA_NANG_TO_HUE);

    assertThat(route.get("prices")).hasSize(1);
    assertThat(route.get("prices").get(0).get("vehicleType").asString()).isEqualTo("seat-4");
    assertThat(route.get("prices").get(0).get("vnd").asLong()).isEqualTo(1_313_000);
  }

  @Test
  void get_givesTheCoverImageByItsKey() throws Exception {
    JsonNode route = routeOf(read(get(PATH).param("locale", "en")), AIRPORT_TO_HOI_AN);

    JsonNode cover = route.get("coverImage");
    assertThat(cover.propertyNames()).containsExactlyInAnyOrder("key", "width", "height");
    assertThat(cover.get("key").asString()).isEqualTo(COVER_KEY);
    assertThat(cover.get("width").asInt()).isEqualTo(2048);
    assertThat(cover.get("height").asInt()).isEqualTo(1365);
  }

  @Test
  void get_givesANullCoverImage_whenTheRouteHasNone() throws Exception {
    JsonNode route = routeOf(read(get(PATH).param("locale", "en")), DA_NANG_TO_HUE);

    assertThat(route.has("coverImage")).isTrue();
    assertThat(route.get("coverImage").isNull()).isTrue();
  }

  @Test
  void get_givesOnlyThePublishedTranslationsAsAlternates_inTheOrderOfTheLanguages()
      throws Exception {
    JsonNode route = routeOf(read(get(PATH).param("locale", "vi")), AIRPORT_TO_HOI_AN);

    JsonNode alternates = route.get("alternates");
    assertThat(alternates).hasSize(2);
    assertThat(alternates.get(0).propertyNames()).containsExactlyInAnyOrder("locale", "slug");
    assertThat(alternates.get(0).get("locale").asString()).isEqualTo("en");
    assertThat(alternates.get(0).get("slug").asString()).isEqualTo("test-airport-to-hoi-an");
    assertThat(alternates.get(1).get("locale").asString()).isEqualTo("vi");
    assertThat(alternates.get(1).get("slug").asString()).isEqualTo("test-san-bay-den-hoi-an");
  }

  @Test
  void get_givesTheLanguagesThatHaveAVisibleRoute_inTheirOrder() throws Exception {
    inTransaction(
        () -> {
          // fr Đã đăng của tuyến Ẩn và của tuyến không có giá: fr vẫn chưa có tuyến hiện.
          translation(HIDDEN, "fr", "PUBLISHED", "test-hue-a-da-nang");
          translation(NO_PRICE, "fr", "PUBLISHED", "test-da-nang-a-hoi-an");
        });

    JsonNode body = read(get(PATH).param("locale", "en"));

    assertThat(texts(body.get("localesWithRoutes"))).containsExactly("en", "vi");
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

  private void place(UUID id, boolean isAirport, String nameEn, String nameVi) {
    jdbc.sql("INSERT INTO app.places (id, is_airport) VALUES (:id, :airport)")
        .param("id", id)
        .param("airport", isAirport)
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
        // Xa các position mà test khác có thể dùng.
        .param("position", 90_000 + order)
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
                    :slug, :name, :name, :name)
            """)
        .param("route", route)
        .param("locale", locale)
        .param("status", status)
        .param("slug", slug)
        .param("name", "Tuyến " + slug)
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

  private static JsonNode routeOf(JsonNode body, UUID id) {
    return StreamSupport.stream(body.get("routes").spliterator(), false)
        .filter(route -> route.get("id").asString().equals(id.toString()))
        .findFirst()
        .orElseThrow(() -> new AssertionError("No route " + id + " in " + body));
  }

  private static List<String> ids(JsonNode routes) {
    return StreamSupport.stream(routes.spliterator(), false)
        .map(route -> route.get("id").asString())
        .toList();
  }

  private static List<String> texts(JsonNode array) {
    return StreamSupport.stream(array.spliterator(), false).map(JsonNode::asString).toList();
  }
}
