package com.tungph7.learnpostgres.feature.place.integration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.clearInvocations;
import static org.mockito.Mockito.doReturn;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.Instant;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Stream;
import java.util.stream.StreamSupport;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.MethodSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

import com.tungph7.learnpostgres.AbstractContainerBaseTest;
import com.tungph7.learnpostgres.feature.auth.AuthFixtures;
import com.tungph7.learnpostgres.feature.auth.domain.UserAccount;
import com.tungph7.learnpostgres.feature.auth.repository.RefreshTokenRepository;
import com.tungph7.learnpostgres.feature.auth.repository.UserAccountRepository;
import com.tungph7.learnpostgres.feature.auth.service.TokenService;
import com.tungph7.learnpostgres.feature.media.repository.ImageRepository;
import com.tungph7.learnpostgres.feature.media.service.ImageFixtures;
import com.tungph7.learnpostgres.feature.place.repository.PlaceQueryRepository;
import com.tungph7.learnpostgres.infrastructure.media.MediaStorage;
import com.tungph7.learnpostgres.infrastructure.media.S3Mock;
import com.tungph7.learnpostgres.infrastructure.media.StoredMedia;
import com.tungph7.learnpostgres.infrastructure.web.RevalidationTag;
import com.tungph7.learnpostgres.infrastructure.web.WebRevalidationClient;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

/**
 * API địa điểm của admin end-to-end trên Postgres thật (API Contract "Địa điểm của admin" của
 * docs/specs/PCAR-52/plan.md; AC35, AC36, AC37, AC44, NFR10, NFR11, NFR17): bảng của V22, quyền
 * {@code place:manage} của SecurityConfig, token thật, hình JSON của hợp đồng, và ảnh tải lên
 * S3Mock rồi gắn vào địa điểm. Webhook của web là mock: test kiểm api nhờ web làm mới tag {@code
 * routes} đúng lúc. Bảng ảnh là spy, để giả một lỗi giữa chừng của lần lưu; phần đọc địa điểm là
 * spy, để giả một tuyến hay một tour được lưu giữa lúc kiểm và lúc xóa.
 *
 * <p>Phần tour dùng địa điểm theo API Contract "Địa điểm của admin, phần thêm" của
 * docs/specs/PCAR-104/plan.md (AC17).
 *
 * <p>Mỗi test có cùng bộ dữ liệu thử, tạo trước test và xóa sau test:
 *
 * <ul>
 *   <li>{@code AIRPORT}: sân bay, ảnh {@code AIRPORT_IMAGE}, đoạn "Đón sân bay" ở en và vi;
 *   <li>{@code HOI_AN}, {@code HUE}: thành phố; {@code HAI_VAN}: điểm dừng; {@code UNUSED}: chưa
 *       tuyến hay tour nào dùng; {@code DA_NANG}, {@code BA_NA}: chỉ tour dùng;
 *   <li>{@code AIRPORT_TO_HOI_AN}, rồi {@code HUE_TO_HOI_AN} qua {@code HAI_VAN}, có ảnh bìa {@code
 *       COVER};
 *   <li>{@code BA_NA_TOUR}, tour Ẩn chưa có tên, từ {@code DA_NANG} qua {@code BA_NA} rồi về {@code
 *       DA_NANG}; rồi {@code HUE_TOUR} từ {@code HUE} qua {@code HAI_VAN}, một dòng chữ và {@code
 *       BA_NA}, có tên ở en và vi;
 *   <li>{@code UNATTACHED}: ảnh chưa gắn; {@code RETIRED}: ảnh đã thôi dùng.
 * </ul>
 */
@SpringBootTest
@AutoConfigureMockMvc
class AdminPlaceIntegrationTest extends AbstractContainerBaseTest {

  private static final String PLACES_PATH = "/api/v1/admin/places";
  private static final String UPLOAD_PATH = "/api/v1/admin/images";

  private static final List<String> LOCALES = List.of("en", "vi", "ko", "zh", "ja", "fr");

  private static final String BUCKET = S3Mock.newBucket();

  private static final UUID AIRPORT_IMAGE = id("e001");
  private static final UUID COVER = id("e002");
  private static final UUID UNATTACHED = id("e003");
  private static final UUID RETIRED = id("e004");
  private static final List<UUID> IMAGES = List.of(AIRPORT_IMAGE, COVER, UNATTACHED, RETIRED);

  private static final UUID AIRPORT = id("e101");
  private static final UUID HOI_AN = id("e102");
  private static final UUID HUE = id("e103");
  private static final UUID HAI_VAN = id("e104");
  private static final UUID UNUSED = id("e105");
  private static final UUID DA_NANG = id("e106");
  private static final UUID BA_NA = id("e107");
  private static final List<UUID> PLACES =
      List.of(AIRPORT, HOI_AN, HUE, HAI_VAN, UNUSED, DA_NANG, BA_NA);

  private static final UUID AIRPORT_TO_HOI_AN = id("e201");
  private static final UUID HUE_TO_HOI_AN = id("e202");
  private static final List<UUID> ROUTES = List.of(AIRPORT_TO_HOI_AN, HUE_TO_HOI_AN);

  // Id của tour đi sau đứng trước, nên thứ tự trên web khác thứ tự của id.
  private static final UUID HUE_TOUR = id("e301");
  private static final UUID BA_NA_TOUR = id("e302");
  private static final List<UUID> TOURS = List.of(HUE_TOUR, BA_NA_TOUR);

  private static final Map<String, Object> PICKUP =
      pickup("Arrivals exit, with a sign.", "Up to 60 minutes.", "We follow your flight.");

  @DynamicPropertySource
  static void imagesInS3Mock(DynamicPropertyRegistry registry) {
    registry.add("app.media.storage", () -> "s3");
    registry.add("app.media.s3.bucket", () -> BUCKET);
    registry.add("app.media.s3.region", () -> S3Mock.REGION);
    registry.add("app.media.s3.access-key-id", () -> S3Mock.ACCESS_KEY_ID);
    registry.add("app.media.s3.secret-access-key", () -> S3Mock.SECRET_ACCESS_KEY);
    registry.add("app.media.s3.endpoint", S3Mock::endpoint);
  }

  @Autowired MockMvc mockMvc;
  @Autowired ObjectMapper json;
  @Autowired JdbcClient jdbc;
  @Autowired PlatformTransactionManager transactionManager;
  @Autowired UserAccountRepository users;
  @Autowired RefreshTokenRepository refreshTokens;
  @Autowired PasswordEncoder passwordEncoder;
  @Autowired TokenService tokenService;
  @Autowired MediaStorage storage;

  @MockitoBean WebRevalidationClient webRevalidation;
  @MockitoSpyBean ImageRepository images;
  @MockitoSpyBean PlaceQueryRepository queries;

  private UserAccount admin;

  /** Authorization của một quản trị: ADMIN có quyền place:manage của V22. */
  private String adminBearer;

  /** Authorization của một tài khoản CUSTOMER: token hợp lệ, không có quyền place:manage. */
  private String customerBearer;

  @BeforeEach
  void signInAndCreateTheTestPlaces() {
    admin =
        AuthFixtures.saveUser(
            users, passwordEncoder, "places.admin@example.com", "long password", "ADMIN");
    adminBearer = "Bearer " + tokenService.issue(admin).accessToken();
    UserAccount customer =
        AuthFixtures.saveUser(
            users, passwordEncoder, "places.customer@example.com", "long password", "CUSTOMER");
    customerBearer = "Bearer " + tokenService.issue(customer).accessToken();

    inTransaction(
        () -> {
          image(AIRPORT_IMAGE, "e0000000000000000000000000000001", true, false);
          image(COVER, "e0000000000000000000000000000002", true, false);
          image(UNATTACHED, "e0000000000000000000000000000003", false, false);
          image(RETIRED, "e0000000000000000000000000000004", true, true);

          place(AIRPORT, true, AIRPORT_IMAGE, "Da Nang Airport", "Sân bay Đà Nẵng");
          pickup(AIRPORT, "en", "Arrivals exit.", "Up to 60 minutes.", "We wait for it.");
          pickup(AIRPORT, "vi", "Cửa ra ga đến.", "Tối đa 60 phút.", "Chúng tôi vẫn chờ.");
          place(HOI_AN, false, null, "Hoi An", "Hội An");
          place(HUE, false, null, "Hue", "Huế");
          place(HAI_VAN, false, null, "Hai Van Pass", "Đèo Hải Vân");
          place(UNUSED, false, null, "Marble Mountains", "Ngũ Hành Sơn");
          place(DA_NANG, false, null, "Da Nang", "Đà Nẵng");
          place(BA_NA, false, null, "Ba Na Hills", "Bà Nà Hills");

          route(AIRPORT_TO_HOI_AN, AIRPORT, HOI_AN, 1, null);
          route(HUE_TO_HOI_AN, HUE, HOI_AN, 2, COVER);
          jdbc.sql("INSERT INTO app.route_stops (route_id, position, place_id) VALUES (:r, 1, :p)")
              .param("r", HUE_TO_HOI_AN)
              .param("p", HAI_VAN)
              .update();

          tour(BA_NA_TOUR, DA_NANG, 1, false);
          itineraryPlace(BA_NA_TOUR, 1, DA_NANG);
          itineraryPlace(BA_NA_TOUR, 2, BA_NA);
          itineraryPlace(BA_NA_TOUR, 3, DA_NANG);
          tour(HUE_TOUR, HUE, 2, true);
          tourName(HUE_TOUR, "en", "Hue City Tour");
          tourName(HUE_TOUR, "vi", "Tham quan Huế");
          itineraryPlace(HUE_TOUR, 1, HAI_VAN);
          itineraryText(HUE_TOUR, 2);
          itineraryPlace(HUE_TOUR, 3, BA_NA);
        });
  }

  @AfterEach
  void deleteTheTestPlacesAndSignOut() {
    // Hikari tắt auto-commit: lệnh xóa cần transaction của nó. Địa điểm và ảnh do test tạo qua API
    // mang id của admin trong created_by.
    inTransaction(
        () -> {
          jdbc.sql("DELETE FROM app.routes WHERE id IN (:ids)").param("ids", ROUTES).update();
          jdbc.sql("DELETE FROM app.tours WHERE id IN (:ids)").param("ids", TOURS).update();
          jdbc.sql("DELETE FROM app.places WHERE id IN (:ids) OR created_by = :admin")
              .param("ids", PLACES)
              .param("admin", admin.getId().toString())
              .update();
          jdbc.sql("DELETE FROM app.images WHERE id IN (:ids) OR created_by = :admin")
              .param("ids", IMAGES)
              .param("admin", admin.getId().toString())
              .update();
        });
    for (StoredMedia object : storage.list("")) {
      storage.delete(object.key());
    }
    refreshTokens.deleteAll();
    users.deleteAll();
  }

  // ============================================================
  // GET /api/v1/admin/places
  // ============================================================

  @Test
  @DisplayName("AC35 list gives every place with every field of AdminPlaceListItem")
  void list_givesEveryPlaceWithEveryFieldOfAdminPlaceListItem() throws Exception {
    JsonNode body = read(list(adminBearer));

    assertThat(body.propertyNames()).containsExactly("places");
    assertThat(ids(body.get("places"))).containsAll(PLACES.stream().map(UUID::toString).toList());
    assertThat(placeOf(body, AIRPORT).propertyNames())
        .containsExactlyInAnyOrder("id", "names", "isAirport", "routeCount", "tourCount");
  }

  @Test
  void list_givesTheNamesInTheSixLanguages_inTheirOrder() throws Exception {
    JsonNode names = placeOf(read(list(adminBearer)), AIRPORT).get("names");

    assertThat(names.propertyNames()).containsExactlyElementsOf(LOCALES);
    assertThat(names.get("en").asString()).isEqualTo("Da Nang Airport");
    assertThat(names.get("vi").asString()).isEqualTo("Sân bay Đà Nẵng");
    assertThat(names.get("ja").asString()).isEqualTo("Da Nang Airport ja");
  }

  @Test
  @DisplayName("AC35 list marks the airports")
  void list_marksTheAirports() throws Exception {
    JsonNode body = read(list(adminBearer));

    assertThat(placeOf(body, AIRPORT).get("isAirport").asBoolean()).isTrue();
    assertThat(placeOf(body, HOI_AN).get("isAirport").asBoolean()).isFalse();
  }

  @Test
  void list_countsTheRoutesThatUseAPlace_asOriginDestinationOrStop() throws Exception {
    JsonNode body = read(list(adminBearer));

    assertThat(placeOf(body, AIRPORT).get("routeCount").asInt()).isEqualTo(1);
    assertThat(placeOf(body, HOI_AN).get("routeCount").asInt()).isEqualTo(2);
    assertThat(placeOf(body, HUE).get("routeCount").asInt()).isEqualTo(1);
    assertThat(placeOf(body, HAI_VAN).get("routeCount").asInt()).isEqualTo(1);
    assertThat(placeOf(body, UNUSED).get("routeCount").asInt()).isZero();
  }

  @Test
  @DisplayName("AC17 list counts each tour that uses a place once, as start or in the itinerary")
  void list_countsTheToursThatUseAPlace_asStartPlaceOrItineraryItem() throws Exception {
    JsonNode body = read(list(adminBearer));

    assertThat(placeOf(body, DA_NANG).get("tourCount").asInt()).isEqualTo(1);
    assertThat(placeOf(body, BA_NA).get("tourCount").asInt()).isEqualTo(2);
    assertThat(placeOf(body, HUE).get("tourCount").asInt()).isEqualTo(1);
    assertThat(placeOf(body, HAI_VAN).get("tourCount").asInt()).isEqualTo(1);
    assertThat(placeOf(body, HOI_AN).get("tourCount").asInt()).isZero();
    assertThat(placeOf(body, UNUSED).get("tourCount").asInt()).isZero();
    assertThat(placeOf(body, BA_NA).get("routeCount").asInt()).isZero();
  }

  @Test
  void list_answersAsJsonThatNoCacheKeeps() throws Exception {
    mockMvc
        .perform(list(adminBearer))
        .andExpect(status().isOk())
        .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_JSON))
        .andExpect(
            result ->
                assertThat(result.getResponse().getHeader("Cache-Control")).contains("no-store"));
  }

  // ============================================================
  // GET /api/v1/admin/places/{placeId}
  // ============================================================

  @Test
  void get_givesEveryFieldOfAdminPlace() throws Exception {
    JsonNode place = read(getOne(AIRPORT, adminBearer));

    assertThat(place.propertyNames())
        .containsExactlyInAnyOrder(
            "id",
            "isAirport",
            "image",
            "translations",
            "usedByRoutes",
            "usedByTours",
            "version",
            "updatedAt");
    assertThat(place.get("id").asString()).isEqualTo(AIRPORT.toString());
    assertThat(place.get("isAirport").asBoolean()).isTrue();
  }

  @Test
  void get_givesTheTranslationsOfTheSixLanguages_inTheirOrder() throws Exception {
    JsonNode translations = read(getOne(AIRPORT, adminBearer)).get("translations");

    assertThat(translations.propertyNames()).containsExactlyElementsOf(LOCALES);
    JsonNode vi = translations.get("vi");
    assertThat(vi.propertyNames())
        .containsExactlyInAnyOrder("name", "description", "airportPickup");
    assertThat(vi.get("name").asString()).isEqualTo("Sân bay Đà Nẵng");
    assertThat(vi.get("description").isNull()).isTrue();
  }

  @Test
  @DisplayName("AC23 get gives the airport pickup of each language, or null")
  void get_givesTheAirportPickupOfEachLanguage_orNull() throws Exception {
    JsonNode translations = read(getOne(AIRPORT, adminBearer)).get("translations");

    JsonNode en = translations.get("en").get("airportPickup");
    assertThat(en.propertyNames())
        .containsExactly("whereDriverWaits", "howLongWeWait", "ifFlightIsLate");
    assertThat(en.get("whereDriverWaits").asString()).isEqualTo("Arrivals exit.");
    assertThat(en.get("howLongWeWait").asString()).isEqualTo("Up to 60 minutes.");
    assertThat(en.get("ifFlightIsLate").asString()).isEqualTo("We wait for it.");
    assertThat(translations.get("ko").get("airportPickup").isNull()).isTrue();
  }

  @Test
  void get_givesTheImageByItsIdKeyAndSize_orNull() throws Exception {
    JsonNode image = read(getOne(AIRPORT, adminBearer)).get("image");

    assertThat(image.propertyNames()).containsExactlyInAnyOrder("id", "key", "width", "height");
    assertThat(image.get("id").asString()).isEqualTo(AIRPORT_IMAGE.toString());
    assertThat(image.get("key").asString()).isEqualTo("e0000000000000000000000000000001");
    assertThat(image.get("width").asInt()).isEqualTo(2048);
    assertThat(image.get("height").asInt()).isEqualTo(1365);
    JsonNode none = read(getOne(HOI_AN, adminBearer));
    assertThat(none.has("image")).isTrue();
    assertThat(none.get("image").isNull()).isTrue();
  }

  @Test
  void get_givesTheRoutesThatUseThePlace_inTheOrderOfTheWeb() throws Exception {
    JsonNode routes = read(getOne(HOI_AN, adminBearer)).get("usedByRoutes");

    assertThat(ids(routes)).containsExactly(AIRPORT_TO_HOI_AN.toString(), HUE_TO_HOI_AN.toString());
    JsonNode first = routes.get(0);
    assertThat(first.propertyNames()).containsExactlyInAnyOrder("id", "origin", "destination");
    assertThat(first.get("origin").propertyNames()).containsExactlyElementsOf(LOCALES);
    assertThat(first.get("origin").get("vi").asString()).isEqualTo("Sân bay Đà Nẵng");
    assertThat(first.get("destination").get("en").asString()).isEqualTo("Hoi An");
  }

  @Test
  void get_givesTheRoutesWhereThePlaceIsAStop() throws Exception {
    JsonNode routes = read(getOne(HAI_VAN, adminBearer)).get("usedByRoutes");

    assertThat(ids(routes)).containsExactly(HUE_TO_HOI_AN.toString());
    assertThat(read(getOne(UNUSED, adminBearer)).get("usedByRoutes").isEmpty()).isTrue();
  }

  @Test
  @DisplayName("AC17 get gives the tours that use the place, in the order of the web")
  void get_givesTheToursThatUseThePlace_inTheOrderOfTheWeb() throws Exception {
    JsonNode tours = read(getOne(BA_NA, adminBearer)).get("usedByTours");

    assertThat(ids(tours)).containsExactly(BA_NA_TOUR.toString(), HUE_TOUR.toString());
  }

  @Test
  void get_givesATourOnce_whenItStartsAtThePlaceAndPassesItAgain() throws Exception {
    assertThat(ids(read(getOne(DA_NANG, adminBearer)).get("usedByTours")))
        .containsExactly(BA_NA_TOUR.toString());
    assertThat(ids(read(getOne(HUE, adminBearer)).get("usedByTours")))
        .containsExactly(HUE_TOUR.toString());
    assertThat(read(getOne(UNUSED, adminBearer)).get("usedByTours").isEmpty()).isTrue();
  }

  @Test
  void get_namesEachTourInTheSixLanguages_nullWhereItHasNoName() throws Exception {
    JsonNode tours = read(getOne(BA_NA, adminBearer)).get("usedByTours");

    JsonNode hue = tours.get(1);
    assertThat(hue.propertyNames()).containsExactlyInAnyOrder("id", "names");
    assertThat(hue.get("names").propertyNames()).containsExactlyElementsOf(LOCALES);
    assertThat(hue.get("names").get("en").asString()).isEqualTo("Hue City Tour");
    assertThat(hue.get("names").get("vi").asString()).isEqualTo("Tham quan Huế");
    assertThat(hue.get("names").get("ko").isNull()).isTrue();
    JsonNode unnamed = tours.get(0).get("names");
    assertThat(unnamed.propertyNames()).containsExactlyElementsOf(LOCALES);
    assertThat(unnamed.get("en").isNull()).isTrue();
  }

  @Test
  void get_givesTheVersionAndTheTimeOfTheLastSave() throws Exception {
    JsonNode place = read(getOne(AIRPORT, adminBearer));

    assertThat(place.get("version").asLong()).isZero();
    assertThat(Instant.parse(place.get("updatedAt").asString()))
        .isEqualTo(updatedAt(AIRPORT).toInstant());
  }

  @Test
  void get_anUnknownPlace_isNotFound() throws Exception {
    mockMvc
        .perform(getOne(id("e1ff"), adminBearer))
        .andExpect(status().isNotFound())
        .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
        .andExpect(jsonPath("$.code").value("RESOURCE_NOT_FOUND"));
  }

  @Test
  void get_aMalformedId_givesABadRequest() throws Exception {
    mockMvc
        .perform(get(PLACES_PATH + "/not-a-uuid").header("Authorization", adminBearer))
        .andExpect(status().isBadRequest())
        .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON));
  }

  // ============================================================
  // POST /api/v1/admin/places
  // ============================================================

  @Test
  @DisplayName("AC35 create gives 201 with the place and its location")
  void create_gives201WithThePlaceAndItsLocation() throws Exception {
    ResultActions result =
        mockMvc
            .perform(create(body(false, null, sixNames("Test place", null), null)))
            .andExpect(status().isCreated())
            .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_JSON));

    JsonNode place = json.readTree(result.andReturn().getResponse().getContentAsString());
    String id = place.get("id").asString();
    result.andExpect(header().string("Location", PLACES_PATH + "/" + id));
    assertThat(place.propertyNames())
        .containsExactlyInAnyOrder(
            "id",
            "isAirport",
            "image",
            "translations",
            "usedByRoutes",
            "usedByTours",
            "version",
            "updatedAt");
    assertThat(place.get("version").asLong()).isZero();
    assertThat(place.get("usedByRoutes").isEmpty()).isTrue();
    assertThat(place.get("translations").get("fr").get("name").asString())
        .isEqualTo("Test place fr");
  }

  @Test
  @DisplayName("AC35 create saves the place and its six translations, by the admin")
  void create_savesThePlaceAndItsSixTranslations() throws Exception {
    UUID id = created(body(false, null, sixNames("Test place", null), null));

    assertThat(translationCount(id)).isEqualTo(6);
    assertThat(name(id, "ko")).isEqualTo("Test place ko");
    assertThat(placeColumn(id, "created_by")).isEqualTo(admin.getId().toString());
    assertThat(placeColumn(id, "updated_by")).isEqualTo(admin.getId().toString());
    assertThat(read(list(adminBearer)).get("places").toString()).contains(id.toString());
  }

  @Test
  void create_stripsTheSpacesAndSavesABlankDescriptionAsNull() throws Exception {
    Map<String, Object> translations = sixNames("Test place", null);
    translations.put("en", translation("  Test place en \t", " \n ", null));
    translations.put("vi", translation("Test place vi", "  Mô tả ngắn.  ", null));

    UUID id = created(body(false, null, translations, null));

    assertThat(name(id, "en")).isEqualTo("Test place en");
    assertThat(column(id, "en", "description")).isNull();
    assertThat(column(id, "vi", "description")).isEqualTo("Mô tả ngắn.");
  }

  @Test
  @DisplayName("AC36 create an airport saves the three pickup items")
  void create_anAirportWithTheThreePickupItems_savesThem() throws Exception {
    UUID id = created(body(true, null, sixNames("Test airport", PICKUP), null));

    assertThat(column(id, "zh", "pickup_where")).isEqualTo("Arrivals exit, with a sign.");
    assertThat(column(id, "zh", "pickup_wait")).isEqualTo("Up to 60 minutes.");
    assertThat(column(id, "zh", "pickup_late")).isEqualTo("We follow your flight.");
  }

  @Test
  void create_aPlaceThatIsNotAnAirport_savesNoPickup() throws Exception {
    UUID id = created(body(false, null, sixNames("Test place", PICKUP), null));

    for (String locale : LOCALES) {
      assertThat(column(id, locale, "pickup_where")).isNull();
    }
  }

  @Test
  @DisplayName("AC35 create without the name of a language fails at that field, saves nothing")
  void create_withoutTheNameOfALanguage_failsAtThatFieldAndSavesNothing() throws Exception {
    Map<String, Object> translations = sixNames("Test place", null);
    translations.put("ko", translation("  ", null, null));

    expectValidationFailedAndNothingSaved(
        create(body(false, null, translations, null)), "translations.ko.name");
  }

  static Stream<Arguments> incompletePickups() {
    return Stream.of(
        Arguments.of(pickup("Arrivals exit.", null, null), "translations.vi.airportPickup"),
        Arguments.of(pickup("Arrivals exit.", "", "We wait."), "translations.vi.airportPickup"));
  }

  @ParameterizedTest(name = "AC36 create with an incomplete pickup {0} fails and saves nothing")
  @MethodSource("incompletePickups")
  void create_withOneOrTwoOfTheThreePickupItems_failsAndSavesNothing(
      Map<String, Object> pickup, String fieldPrefix) throws Exception {
    Map<String, Object> translations = sixNames("Test airport", null);
    translations.put("vi", translation("Test airport vi", null, pickup));

    String errors =
        expectValidationFailedAndNothingSaved(
            create(body(true, null, translations, null)), fieldPrefix + ".howLongWeWait");
    assertThat(errors).doesNotContain(fieldPrefix + ".whereDriverWaits");
  }

  @Test
  void create_withAnUploadedImage_attachesIt() throws Exception {
    JsonNode uploaded = upload();
    UUID imageId = UUID.fromString(uploaded.get("id").asString());

    JsonNode place = createdBody(body(false, imageId, sixNames("Test place", null), null));

    assertThat(place.get("image").get("id").asString()).isEqualTo(imageId.toString());
    assertThat(place.get("image").get("key").asString()).isEqualTo(uploaded.get("key").asString());
    assertThat(attachedAt(imageId)).isNotNull();
    assertThat(retiredAt(imageId)).isNull();
    assertThat(imageColumn(imageId, "updated_by")).isEqualTo(admin.getId().toString());
  }

  static Stream<Arguments> imagesThatCannotBeAttached() {
    return Stream.of(
        Arguments.of("attached to a route", COVER),
        Arguments.of("attached to another place", AIRPORT_IMAGE),
        Arguments.of("retired", RETIRED),
        Arguments.of("unknown", id("e0ff")));
  }

  @ParameterizedTest(name = "create with an image {0} fails at imageId and saves nothing")
  @MethodSource("imagesThatCannotBeAttached")
  void create_withAnImageThatCannotBeAttached_failsAtImageIdAndSavesNothing(
      String why, UUID imageId) throws Exception {
    List<Object> before = imageStates();

    expectValidationFailedAndNothingSaved(
        create(body(false, imageId, sixNames("Test place", null), null)), "imageId");

    assertThat(imageStates()).isEqualTo(before);
  }

  @Test
  void create_doesNotAskTheWebToRevalidate_asNoRouteUsesANewPlace() throws Exception {
    created(body(false, null, sixNames("Test place", null), null));

    verify(webRevalidation, never()).revalidate(any(RevalidationTag[].class));
  }

  @Test
  void create_withAMalformedBody_givesABadRequest() throws Exception {
    expectProblemAndNothingChanged(create("{\"isAirport\": "), 400, "MALFORMED_REQUEST");
  }

  // ============================================================
  // PUT /api/v1/admin/places/{placeId}
  // ============================================================

  @Test
  void update_savesTheNewTextsAndGivesTheNextVersion() throws Exception {
    Map<String, Object> translations = airportTranslations();
    translations.put("en", translation("Da Nang International Airport", null, PICKUP));

    JsonNode place = read(update(AIRPORT, body(true, AIRPORT_IMAGE, translations, 0L)));

    assertThat(place.get("version").asLong()).isEqualTo(1);
    assertThat(place.get("translations").get("en").get("name").asString())
        .isEqualTo("Da Nang International Airport");
    assertThat(name(AIRPORT, "en")).isEqualTo("Da Nang International Airport");
    assertThat(version(AIRPORT)).isEqualTo(1);
    assertThat(Instant.parse(place.get("updatedAt").asString()))
        .isEqualTo(updatedAt(AIRPORT).toInstant());
  }

  @Test
  void update_ofATranslationOnly_raisesTheVersionAndRecordsTheAdmin() throws Exception {
    Map<String, Object> translations = airportTranslations();
    translations.put("fr", translation("Aéroport de Da Nang", null, null));

    read(update(AIRPORT, body(true, AIRPORT_IMAGE, translations, 0L)));

    assertThat(version(AIRPORT)).isEqualTo(1);
    assertThat(placeColumn(AIRPORT, "updated_by")).isEqualTo(admin.getId().toString());
    assertThat(name(AIRPORT, "fr")).isEqualTo("Aéroport de Da Nang");
  }

  @Test
  @DisplayName("AC36 update of the airport pickup asks the web to revalidate the routes")
  void update_ofTheAirportPickup_asksTheWebToRevalidateTheRoutesAfterTheCommit() throws Exception {
    Map<String, Object> translations = airportTranslations();
    translations.put(
        "en",
        translation(
            "Da Nang Airport", null, pickup("Gate 3.", "Up to 90 minutes.", "We wait for it.")));

    read(update(AIRPORT, body(true, AIRPORT_IMAGE, translations, 0L)));

    assertThat(column(AIRPORT, "en", "pickup_where")).isEqualTo("Gate 3.");
    verify(webRevalidation, times(1)).revalidate(RevalidationTag.ROUTES);
  }

  @Test
  @DisplayName("AC23 turning the airport mark off removes the pickup of every language")
  void update_turningTheAirportMarkOff_removesThePickupOfEveryLanguage() throws Exception {
    JsonNode place = read(update(AIRPORT, body(false, AIRPORT_IMAGE, airportTranslations(), 0L)));

    assertThat(place.get("isAirport").asBoolean()).isFalse();
    for (String locale : LOCALES) {
      assertThat(column(AIRPORT, locale, "pickup_where")).isNull();
      assertThat(column(AIRPORT, locale, "pickup_wait")).isNull();
      assertThat(column(AIRPORT, locale, "pickup_late")).isNull();
      assertThat(place.get("translations").get(locale).get("airportPickup").isNull()).isTrue();
    }
  }

  @Test
  void update_withAStaleVersion_givesOptimisticLockConflictAndChangesNothing() throws Exception {
    Map<String, Object> translations = airportTranslations();
    translations.put("en", translation("First tab", null, PICKUP));
    read(update(AIRPORT, body(true, AIRPORT_IMAGE, translations, 0L)));
    translations.put("en", translation("Second tab", null, PICKUP));
    clearInvocations(webRevalidation);

    expectProblemAndNothingChanged(
        update(AIRPORT, body(true, AIRPORT_IMAGE, translations, 0L)),
        409,
        "OPTIMISTIC_LOCK_CONFLICT");

    assertThat(name(AIRPORT, "en")).isEqualTo("First tab");
    assertThat(version(AIRPORT)).isEqualTo(1);
  }

  @Test
  void update_withoutAVersion_failsAtVersionAndChangesNothing() throws Exception {
    expectValidationFailedAndNothingSaved(
        update(AIRPORT, body(true, AIRPORT_IMAGE, airportTranslations(), null)), "version");
  }

  @Test
  void update_anUnknownPlace_isNotFound() throws Exception {
    expectProblemAndNothingChanged(
        update(id("e1ff"), body(false, null, sixNames("Test place", null), 0L)),
        404,
        "RESOURCE_NOT_FOUND");
  }

  @Test
  void update_withTheSameContent_changesNothingAndDoesNotAskTheWeb() throws Exception {
    JsonNode place = read(update(AIRPORT, body(true, AIRPORT_IMAGE, airportTranslations(), 0L)));

    assertThat(place.get("version").asLong()).isZero();
    assertThat(version(AIRPORT)).isZero();
    assertThat(placeColumn(AIRPORT, "updated_by")).isEqualTo("system");
    verify(webRevalidation, never()).revalidate(any(RevalidationTag[].class));
  }

  @Test
  void update_keepingTheCurrentImage_changesNoImage() throws Exception {
    List<Object> before = imageStates();
    Map<String, Object> translations = airportTranslations();
    translations.put("ja", translation("ダナン空港", null, null));

    read(update(AIRPORT, body(true, AIRPORT_IMAGE, translations, 0L)));

    assertThat(imageStates()).isEqualTo(before);
  }

  @Test
  void update_withANewImage_attachesItAndRetiresTheOldOne() throws Exception {
    JsonNode place = read(update(AIRPORT, body(true, UNATTACHED, airportTranslations(), 0L)));

    assertThat(place.get("image").get("id").asString()).isEqualTo(UNATTACHED.toString());
    assertThat(placeColumn(AIRPORT, "image_id")).isEqualTo(UNATTACHED.toString());
    assertThat(attachedAt(UNATTACHED)).isNotNull();
    assertThat(retiredAt(UNATTACHED)).isNull();
    assertThat(retiredAt(AIRPORT_IMAGE)).isNotNull();
    assertThat(version(AIRPORT)).isEqualTo(1);
    verify(webRevalidation, times(1)).revalidate(RevalidationTag.ROUTES);
  }

  @Test
  void update_withoutAnImage_retiresTheOldOne() throws Exception {
    JsonNode place = read(update(AIRPORT, body(true, null, airportTranslations(), 0L)));

    assertThat(place.get("image").isNull()).isTrue();
    assertThat(placeColumn(AIRPORT, "image_id")).isNull();
    assertThat(retiredAt(AIRPORT_IMAGE)).isNotNull();
  }

  @Test
  void update_withAnImageAttachedElsewhere_failsAtImageIdAndChangesNothing() throws Exception {
    List<Object> before = imageStates();

    expectValidationFailedAndNothingSaved(
        update(AIRPORT, body(true, COVER, airportTranslations(), 0L)), "imageId");

    assertThat(imageStates()).isEqualTo(before);
    assertThat(placeColumn(AIRPORT, "image_id")).isEqualTo(AIRPORT_IMAGE.toString());
  }

  @Test
  void update_failingAfterTheNewImageIsAttached_changesNothing() throws Exception {
    List<Object> before = imageStates();
    doThrow(new IllegalStateException("Simulated failure"))
        .when(images)
        .retire(any(UUID.class), any(UUID.class));
    Map<String, Object> translations = airportTranslations();
    translations.put("en", translation("Changed", null, PICKUP));

    expectProblemAndNothingChanged(
        update(AIRPORT, body(true, UNATTACHED, translations, 0L)), 500, "INTERNAL_ERROR");

    verify(images).attach(UNATTACHED, admin.getId());
    assertThat(imageStates()).isEqualTo(before);
    assertThat(attachedAt(UNATTACHED)).isNull();
    assertThat(name(AIRPORT, "en")).isEqualTo("Da Nang Airport");
    assertThat(placeColumn(AIRPORT, "image_id")).isEqualTo(AIRPORT_IMAGE.toString());
  }

  // ============================================================
  // DELETE /api/v1/admin/places/{placeId} (AC37)
  // ============================================================

  @Test
  @DisplayName(
      "AC37 delete of a place no route uses gives 204 and deletes it with its translations")
  void delete_aPlaceNoRouteUses_gives204AndDeletesItWithItsTranslations() throws Exception {
    mockMvc
        .perform(remove(UNUSED))
        .andExpect(status().isNoContent())
        .andExpect(content().string(""));

    assertThat(placeColumn(UNUSED, "id")).isNull();
    assertThat(translationCount(UNUSED)).isZero();
    mockMvc.perform(getOne(UNUSED, adminBearer)).andExpect(status().isNotFound());
  }

  @Test
  void delete_retiresTheImageOfThePlace() throws Exception {
    UUID image = UUID.fromString(upload().get("id").asString());
    UUID place = created(body(false, image, sixNames("Test place", null), null));

    mockMvc.perform(remove(place)).andExpect(status().isNoContent());

    assertThat(placeColumn(place, "id")).isNull();
    assertThat(attachedAt(image)).isNotNull();
    assertThat(retiredAt(image)).isNotNull();
    assertThat(imageColumn(image, "updated_by")).isEqualTo(admin.getId().toString());
  }

  @Test
  void delete_leavesTheImagesOfTheOtherPlacesAndRoutes() throws Exception {
    List<Object> before = imageStates();

    mockMvc.perform(remove(UNUSED)).andExpect(status().isNoContent());

    assertThat(imageStates()).isEqualTo(before);
  }

  @Test
  void delete_asksTheWebToRevalidateTheRoutesAfterTheCommit() throws Exception {
    mockMvc.perform(remove(UNUSED)).andExpect(status().isNoContent());

    verify(webRevalidation, times(1)).revalidate(RevalidationTag.ROUTES);
  }

  static Stream<Arguments> placesInUse() {
    return Stream.of(
        Arguments.of("the origin", AIRPORT, List.of(AIRPORT_TO_HOI_AN)),
        Arguments.of("the destination", HOI_AN, List.of(AIRPORT_TO_HOI_AN, HUE_TO_HOI_AN)),
        Arguments.of("a stop", HAI_VAN, List.of(HUE_TO_HOI_AN)));
  }

  @ParameterizedTest(name = "AC37 delete of {0} of a route gives PLACE_IN_USE with its routes")
  @MethodSource("placesInUse")
  void delete_aPlaceARouteUses_givesPlaceInUseWithTheRoutesAndChangesNothing(
      String use, UUID place, List<UUID> routes) throws Exception {
    JsonNode refs = expectPlaceInUseAndNothingChanged(place).get("routes");

    assertThat(ids(refs)).containsExactlyElementsOf(routes.stream().map(UUID::toString).toList());
  }

  @Test
  void delete_aPlaceInUse_namesEachRouteByItsOriginAndDestinationInTheSixLanguages()
      throws Exception {
    JsonNode first = expectPlaceInUseAndNothingChanged(AIRPORT).get("routes").get(0);

    assertThat(first.propertyNames()).containsExactlyInAnyOrder("id", "origin", "destination");
    assertThat(first.get("origin").propertyNames()).containsExactlyElementsOf(LOCALES);
    assertThat(first.get("origin").get("vi").asString()).isEqualTo("Sân bay Đà Nẵng");
    assertThat(first.get("destination").get("en").asString()).isEqualTo("Hoi An");
  }

  @Test
  void delete_aPlaceInUse_keepsItsImage() throws Exception {
    expectPlaceInUseAndNothingChanged(AIRPORT);

    assertThat(retiredAt(AIRPORT_IMAGE)).isNull();
    assertThat(placeColumn(AIRPORT, "image_id")).isEqualTo(AIRPORT_IMAGE.toString());
  }

  @Test
  @DisplayName("AC37 a route that takes the place between the check and the delete gives 409")
  void delete_whenARouteTakesThePlaceAfterTheCheck_givesPlaceInUseWithTheRoutes() throws Exception {
    // Lần kiểm không thấy tuyến nào, như khi một tuyến được lưu ngay sau đó: khóa ngoại của tuyến
    // chặn lệnh xóa, và api đọc lại các tuyến cho câu trả lời.
    doReturn(List.of()).doCallRealMethod().when(queries).usedByRoutes(HOI_AN);

    JsonNode refs = expectPlaceInUseAndNothingChanged(HOI_AN).get("routes");

    assertThat(ids(refs)).containsExactly(AIRPORT_TO_HOI_AN.toString(), HUE_TO_HOI_AN.toString());
  }

  static Stream<Arguments> placesInUseByTours() {
    return Stream.of(
        Arguments.of("only the start place", DA_NANG, List.of(), List.of(BA_NA_TOUR)),
        Arguments.of("only in the itinerary", BA_NA, List.of(), List.of(BA_NA_TOUR, HUE_TOUR)),
        Arguments.of(
            "the start place, and the origin of a route",
            HUE,
            List.of(HUE_TO_HOI_AN),
            List.of(HUE_TOUR)),
        Arguments.of(
            "in the itinerary, and a stop of a route",
            HAI_VAN,
            List.of(HUE_TO_HOI_AN),
            List.of(HUE_TOUR)),
        Arguments.of(
            "of no tour, but of routes",
            HOI_AN,
            List.of(AIRPORT_TO_HOI_AN, HUE_TO_HOI_AN),
            List.of()));
  }

  @ParameterizedTest(name = "AC17 delete of a place that is {0} gives PLACE_IN_USE with its uses")
  @MethodSource("placesInUseByTours")
  void delete_aPlaceATourUses_givesPlaceInUseWithTheToursAndRoutesAndChangesNothing(
      String use, UUID place, List<UUID> routes, List<UUID> tours) throws Exception {
    JsonNode problem = expectPlaceInUseAndNothingChanged(place);

    assertThat(ids(problem.get("routes")))
        .containsExactlyElementsOf(routes.stream().map(UUID::toString).toList());
    assertThat(ids(problem.get("tours")))
        .containsExactlyElementsOf(tours.stream().map(UUID::toString).toList());
  }

  @Test
  void delete_aPlaceATourUses_namesEachTourInTheSixLanguages() throws Exception {
    JsonNode hue = expectPlaceInUseAndNothingChanged(HUE).get("tours").get(0);

    assertThat(hue.propertyNames()).containsExactlyInAnyOrder("id", "names");
    assertThat(hue.get("names").propertyNames()).containsExactlyElementsOf(LOCALES);
    assertThat(hue.get("names").get("vi").asString()).isEqualTo("Tham quan Huế");
    assertThat(hue.get("names").get("fr").isNull()).isTrue();
  }

  static Stream<Arguments> placesOnlyToursUse() {
    return Stream.of(
        Arguments.of("fk_tours_start_place", "start place", DA_NANG, List.of(BA_NA_TOUR)),
        Arguments.of(
            "fk_tour_itinerary_items_place", "itinerary", BA_NA, List.of(BA_NA_TOUR, HUE_TOUR)));
  }

  @ParameterizedTest(
      name = "AC17 a tour that takes the place as {1} between the check and the delete gives 409")
  @MethodSource("placesOnlyToursUse")
  void delete_whenATourTakesThePlaceAfterTheCheck_givesPlaceInUseWithTheTours(
      String foreignKey, String use, UUID place, List<UUID> tours) throws Exception {
    // DA_NANG cũng nằm trong lịch trình của tour: bỏ các dòng đó để chỉ một khóa ngoại chặn.
    if (foreignKey.equals("fk_tours_start_place")) {
      inTransaction(
          () ->
              jdbc.sql("DELETE FROM app.tour_itinerary_items WHERE place_id = :place")
                  .param("place", place)
                  .update());
    }
    // Lần kiểm không thấy tour nào, như khi một tour được lưu ngay sau đó: khóa ngoại của tour chặn
    // lệnh xóa, và api đọc lại các tuyến và tour cho câu trả lời.
    doReturn(List.of()).doCallRealMethod().when(queries).usedByTours(place);

    JsonNode problem = expectPlaceInUseAndNothingChanged(place);

    assertThat(problem.get("routes").isEmpty()).isTrue();
    assertThat(ids(problem.get("tours")))
        .containsExactlyElementsOf(tours.stream().map(UUID::toString).toList());
  }

  @Test
  void delete_anUnknownPlace_isNotFound() throws Exception {
    expectProblemAndNothingChanged(remove(id("e1ff")), 404, "RESOURCE_NOT_FOUND");
  }

  @Test
  void delete_aMalformedId_givesABadRequest() throws Exception {
    mockMvc
        .perform(delete(PLACES_PATH + "/not-a-uuid").header("Authorization", adminBearer))
        .andExpect(status().isBadRequest())
        .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON));
  }

  // ============================================================
  // 401, 403 (AC44): mọi method, kể cả GET
  // ============================================================

  static Stream<Arguments> everyMethodOfTheAdminPlaces() {
    return Stream.of(
        Arguments.of("GET", PLACES_PATH),
        Arguments.of("POST", PLACES_PATH),
        Arguments.of("GET", PLACES_PATH + "/" + AIRPORT),
        Arguments.of("PUT", PLACES_PATH + "/" + AIRPORT),
        Arguments.of("PATCH", PLACES_PATH + "/" + AIRPORT),
        Arguments.of("DELETE", PLACES_PATH + "/" + AIRPORT),
        Arguments.of("GET", PLACES_PATH + "/"));
  }

  @ParameterizedTest(name = "AC44 {0} {1} without a token gives 401")
  @MethodSource("everyMethodOfTheAdminPlaces")
  void withoutAToken_givesUnauthenticatedAndChangesNothing(String method, String path)
      throws Exception {
    expectProblemAndNothingChanged(request(method, path, null), 401, "UNAUTHENTICATED");
  }

  @ParameterizedTest(name = "AC44 {0} {1} with an invalid token gives 401")
  @MethodSource("everyMethodOfTheAdminPlaces")
  void withAnInvalidToken_givesUnauthenticatedAndChangesNothing(String method, String path)
      throws Exception {
    expectProblemAndNothingChanged(
        request(method, path, "Bearer not-a-token"), 401, "UNAUTHENTICATED");
  }

  @ParameterizedTest(name = "AC44 {0} {1} without place:manage gives 403")
  @MethodSource("everyMethodOfTheAdminPlaces")
  void withoutThePermission_givesAccessDeniedAndChangesNothing(String method, String path)
      throws Exception {
    expectProblemAndNothingChanged(request(method, path, customerBearer), 403, "ACCESS_DENIED");
  }

  @Test
  void update_withTheAccessTokenHeader_isAcceptedLikeBearer() throws Exception {
    Map<String, Object> translations = airportTranslations();
    translations.put("en", translation("Through the header", null, PICKUP));

    mockMvc
        .perform(
            put(PLACES_PATH + "/" + AIRPORT)
                .header("X-Access-Token", adminBearer.substring("Bearer ".length()))
                .contentType(MediaType.APPLICATION_JSON)
                .content(body(true, AIRPORT_IMAGE, translations, 0L)))
        .andExpect(status().isOk());

    assertThat(name(AIRPORT, "en")).isEqualTo("Through the header");
  }

  @Test
  void apiDocs_declareTheStatusesOfEveryOperation() throws Exception {
    JsonNode paths = read(get("/v3/api-docs")).get("paths");

    assertThat(paths.get(PLACES_PATH).get("get").get("responses").propertyNames())
        .contains("200", "401", "403");
    assertThat(paths.get(PLACES_PATH).get("post").get("responses").propertyNames())
        .contains("201", "400", "401", "403");
    JsonNode one = paths.get(PLACES_PATH + "/{placeId}");
    assertThat(one.get("get").get("responses").propertyNames())
        .contains("200", "401", "403", "404");
    assertThat(one.get("put").get("responses").propertyNames())
        .contains("200", "400", "401", "403", "404", "409");
    assertThat(one.get("delete").get("responses").propertyNames())
        .contains("204", "401", "403", "404", "409");
  }

  // ============================================================
  // Helpers: requests
  // ============================================================

  private MockHttpServletRequestBuilder list(String authorization) {
    return withAuthorization(get(PLACES_PATH), authorization);
  }

  private MockHttpServletRequestBuilder getOne(UUID place, String authorization) {
    return withAuthorization(get(PLACES_PATH + "/" + place), authorization);
  }

  private MockHttpServletRequestBuilder create(String body) {
    return post(PLACES_PATH)
        .header("Authorization", adminBearer)
        .contentType(MediaType.APPLICATION_JSON)
        .content(body);
  }

  private MockHttpServletRequestBuilder update(UUID place, String body) {
    return put(PLACES_PATH + "/" + place)
        .header("Authorization", adminBearer)
        .contentType(MediaType.APPLICATION_JSON)
        .content(body);
  }

  private MockHttpServletRequestBuilder remove(UUID place) {
    return delete(PLACES_PATH + "/" + place).header("Authorization", adminBearer);
  }

  private MockHttpServletRequestBuilder request(String method, String path, String authorization) {
    String body = body(false, null, sixNames("Intruder", null), 0L);
    MockHttpServletRequestBuilder request =
        switch (method) {
          case "GET" -> get(path);
          case "POST" -> post(path).contentType(MediaType.APPLICATION_JSON).content(body);
          case "PUT" -> put(path).contentType(MediaType.APPLICATION_JSON).content(body);
          case "PATCH" -> patch(path).contentType(MediaType.APPLICATION_JSON).content(body);
          case "DELETE" -> delete(path);
          default -> throw new IllegalArgumentException(method);
        };
    return withAuthorization(request, authorization);
  }

  private static MockHttpServletRequestBuilder withAuthorization(
      MockHttpServletRequestBuilder request, String authorization) {
    return authorization == null ? request : request.header("Authorization", authorization);
  }

  /** Tải một JPEG thật lên S3Mock qua API ảnh: ảnh chưa gắn của admin. */
  private JsonNode upload() throws Exception {
    byte[] jpeg = ImageFixtures.jpeg(ImageFixtures.rgb(64, 48, (x, y) -> ImageFixtures.RED));
    String body =
        mockMvc
            .perform(
                multipart(UPLOAD_PATH)
                    .file(new MockMultipartFile("file", "photo.jpg", "image/jpeg", jpeg))
                    .header("Authorization", adminBearer))
            .andExpect(status().isCreated())
            .andReturn()
            .getResponse()
            .getContentAsString();
    return json.readTree(body);
  }

  private UUID created(String body) throws Exception {
    return UUID.fromString(createdBody(body).get("id").asString());
  }

  private JsonNode createdBody(String body) throws Exception {
    String response =
        mockMvc
            .perform(create(body))
            .andExpect(status().isCreated())
            .andReturn()
            .getResponse()
            .getContentAsString();
    return json.readTree(response);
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

  /**
   * 400 {@code VALIDATION_FAILED} có một lỗi ở {@code field}, và không gì đổi.
   *
   * @return {@code errors[]} của response, dạng chữ
   */
  private String expectValidationFailedAndNothingSaved(
      MockHttpServletRequestBuilder request, String field) throws Exception {
    List<Object> before = snapshot();

    String body =
        mockMvc
            .perform(request)
            .andExpect(status().isBadRequest())
            .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
            .andExpect(jsonPath("$.code").value("VALIDATION_FAILED"))
            .andReturn()
            .getResponse()
            .getContentAsString();

    JsonNode errors = json.readTree(body).get("errors");
    assertThat(
            StreamSupport.stream(errors.spliterator(), false)
                .map(error -> error.get("field").asString()))
        .contains(field);
    assertThat(snapshot()).isEqualTo(before);
    verify(webRevalidation, never()).revalidate(any(RevalidationTag[].class));
    return errors.toString();
  }

  private void expectProblemAndNothingChanged(
      MockHttpServletRequestBuilder request, int status, String code) throws Exception {
    List<Object> before = snapshot();

    mockMvc
        .perform(request)
        .andExpect(status().is(status))
        .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
        .andExpect(jsonPath("$.status").value(status))
        .andExpect(jsonPath("$.code").value(code));

    assertThat(snapshot()).isEqualTo(before);
    verify(webRevalidation, never()).revalidate(any(RevalidationTag[].class));
  }

  /**
   * 409 {@code PLACE_IN_USE}, và không gì đổi: địa điểm, bản dịch, ảnh, tuyến, điểm dừng, tour và
   * lịch trình.
   *
   * @return body của response, với {@code routes} và {@code tours}
   */
  private JsonNode expectPlaceInUseAndNothingChanged(UUID place) throws Exception {
    List<Object> before = snapshot();
    List<String> routesBefore = routeStates();
    List<String> toursBefore = tourStates();

    String body =
        mockMvc
            .perform(remove(place))
            .andExpect(status().isConflict())
            .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
            .andExpect(jsonPath("$.status").value(409))
            .andExpect(jsonPath("$.code").value("PLACE_IN_USE"))
            .andReturn()
            .getResponse()
            .getContentAsString();

    assertThat(snapshot()).isEqualTo(before);
    assertThat(routeStates()).isEqualTo(routesBefore);
    assertThat(tourStates()).isEqualTo(toursBefore);
    verify(webRevalidation, never()).revalidate(any(RevalidationTag[].class));
    return json.readTree(body);
  }

  // ============================================================
  // Helpers: bodies
  // ============================================================

  private String body(
      boolean airport, UUID imageId, Map<String, Object> translations, Long version) {
    Map<String, Object> body = new LinkedHashMap<>();
    body.put("isAirport", airport);
    body.put("imageId", imageId == null ? null : imageId.toString());
    body.put("translations", translations);
    if (version != null) {
      body.put("version", version);
    }
    return json.writeValueAsString(body);
  }

  /** Tên {@code <base> <locale>} ở cả 6 ngôn ngữ, cùng một đoạn đón sân bay hay không. */
  private static Map<String, Object> sixNames(String base, Map<String, Object> pickup) {
    Map<String, Object> translations = new LinkedHashMap<>();
    for (String locale : LOCALES) {
      translations.put(locale, translation(base + " " + locale, null, pickup));
    }
    return translations;
  }

  /** Bản dịch đang lưu của {@code AIRPORT}, như form vừa đọc. */
  private static Map<String, Object> airportTranslations() {
    Map<String, Object> translations = new LinkedHashMap<>();
    for (String locale : LOCALES) {
      translations.put(locale, translation("Da Nang Airport " + locale, null, null));
    }
    translations.put(
        "en",
        translation(
            "Da Nang Airport",
            null,
            pickup("Arrivals exit.", "Up to 60 minutes.", "We wait for it.")));
    translations.put(
        "vi",
        translation(
            "Sân bay Đà Nẵng",
            null,
            pickup("Cửa ra ga đến.", "Tối đa 60 phút.", "Chúng tôi vẫn chờ.")));
    return translations;
  }

  private static Map<String, Object> translation(
      String name, String description, Map<String, Object> pickup) {
    Map<String, Object> translation = new LinkedHashMap<>();
    translation.put("name", name);
    translation.put("description", description);
    translation.put("airportPickup", pickup);
    return translation;
  }

  private static Map<String, Object> pickup(String where, String wait, String late) {
    Map<String, Object> pickup = new LinkedHashMap<>();
    pickup.put("whereDriverWaits", where);
    pickup.put("howLongWeWait", wait);
    pickup.put("ifFlightIsLate", late);
    return pickup;
  }

  // ============================================================
  // Helpers: data
  // ============================================================

  private static UUID id(String suffix) {
    return UUID.fromString("01970000-0000-7000-8000-00000000" + suffix);
  }

  private void image(UUID id, String key, boolean attached, boolean retired) {
    jdbc.sql(
            """
            INSERT INTO app.images
                (id, storage_key, content_type, width, height, byte_size, attached_at, retired_at)
            VALUES (:id, :key, 'image/jpeg', 2048, 1365, 1000,
                    CASE WHEN :attached THEN now() END, CASE WHEN :retired THEN now() END)
            """)
        .param("id", id)
        .param("key", key)
        .param("attached", attached)
        .param("retired", retired)
        .update();
  }

  /** Địa điểm có tên ở cả 6 ngôn ngữ: en, vi như cho, các ngôn ngữ khác là tên en và mã. */
  private void place(UUID id, boolean airport, UUID image, String en, String vi) {
    jdbc.sql("INSERT INTO app.places (id, is_airport, image_id) VALUES (:id, :airport, :image)")
        .param("id", id)
        .param("airport", airport)
        .param("image", image)
        .update();
    for (String locale : LOCALES) {
      String name =
          switch (locale) {
            case "en" -> en;
            case "vi" -> vi;
            default -> en + " " + locale;
          };
      jdbc.sql(
              """
              INSERT INTO app.place_translations (place_id, locale, name)
              VALUES (:id, :locale, :name)
              """)
          .param("id", id)
          .param("locale", locale)
          .param("name", name)
          .update();
    }
  }

  private void pickup(UUID place, String locale, String where, String wait, String late) {
    jdbc.sql(
            """
            UPDATE app.place_translations
            SET pickup_where = :where, pickup_wait = :wait, pickup_late = :late
            WHERE place_id = :place AND locale = :locale
            """)
        .param("place", place)
        .param("locale", locale)
        .param("where", where)
        .param("wait", wait)
        .param("late", late)
        .update();
  }

  private void route(UUID id, UUID origin, UUID destination, int order, UUID cover) {
    jdbc.sql(
            """
            INSERT INTO app.routes (id, origin_place_id, destination_place_id, distance_km,
                                    duration_minutes, is_visible, position, cover_image_id)
            VALUES (:id, :origin, :destination, 30, 45, true, :position, :cover)
            """)
        .param("id", id)
        .param("origin", origin)
        .param("destination", destination)
        // Xa các position mà test khác có thể dùng.
        .param("position", 90_000 + order)
        .param("cover", cover)
        .update();
  }

  private void tour(UUID id, UUID startPlace, int order, boolean visible) {
    jdbc.sql(
            """
            INSERT INTO app.tours (id, start_place_id, duration_minutes, is_visible, position)
            VALUES (:id, :start, 480, :visible, :position)
            """)
        .param("id", id)
        .param("start", startPlace)
        .param("visible", visible)
        // Xa các position mà test khác có thể dùng.
        .param("position", 90_000 + order)
        .update();
  }

  /** Bản Nháp chỉ có tên: tên của bản Nháp cũng nêu tour trong admin. */
  private void tourName(UUID tour, String locale, String name) {
    jdbc.sql(
            "INSERT INTO app.tour_translations (tour_id, locale, name) VALUES (:tour, :locale,"
                + " :name)")
        .param("tour", tour)
        .param("locale", locale)
        .param("name", name)
        .update();
  }

  private void itineraryPlace(UUID tour, int position, UUID place) {
    jdbc.sql(
            """
            INSERT INTO app.tour_itinerary_items (tour_id, position, kind, place_id)
            VALUES (:tour, :position, 'PLACE', :place)
            """)
        .param("tour", tour)
        .param("position", position)
        .param("place", place)
        .update();
  }

  private void itineraryText(UUID tour, int position) {
    jdbc.sql(
            """
            INSERT INTO app.tour_itinerary_items (tour_id, position, kind)
            VALUES (:tour, :position, 'TEXT')
            """)
        .param("tour", tour)
        .param("position", position)
        .update();
  }

  /**
   * Mọi thứ một lần lưu có thể đổi: địa điểm, bản dịch và ảnh, mỗi thứ một dòng chữ, theo thứ tự cố
   * định.
   */
  private List<Object> snapshot() {
    List<Object> rows = new ArrayList<>();
    rows.addAll(
        jdbc.sql(
                """
                SELECT concat_ws('|', id, is_airport, image_id, version, updated_by)
                FROM app.places ORDER BY id
                """)
            .query(String.class)
            .list());
    rows.addAll(
        jdbc.sql(
                """
                SELECT concat_ws('|', place_id, locale, name, description,
                                 pickup_where, pickup_wait, pickup_late)
                FROM app.place_translations ORDER BY place_id, locale
                """)
            .query(String.class)
            .list());
    rows.addAll(imageStates());
    return rows;
  }

  private List<String> routeStates() {
    List<String> rows = new ArrayList<>();
    rows.addAll(
        jdbc.sql(
                """
                SELECT concat_ws('|', id, origin_place_id, destination_place_id, version)
                FROM app.routes WHERE id IN (:ids) ORDER BY id
                """)
            .param("ids", ROUTES)
            .query(String.class)
            .list());
    rows.addAll(
        jdbc.sql(
                """
                SELECT concat_ws('|', route_id, position, place_id)
                FROM app.route_stops WHERE route_id IN (:ids) ORDER BY route_id, position
                """)
            .param("ids", ROUTES)
            .query(String.class)
            .list());
    return rows;
  }

  private List<String> tourStates() {
    List<String> rows = new ArrayList<>();
    rows.addAll(
        jdbc.sql(
                """
                SELECT concat_ws('|', id, start_place_id, position, version)
                FROM app.tours WHERE id IN (:ids) ORDER BY id
                """)
            .param("ids", TOURS)
            .query(String.class)
            .list());
    rows.addAll(
        jdbc.sql(
                """
                SELECT concat_ws('|', tour_id, position, kind, place_id)
                FROM app.tour_itinerary_items WHERE tour_id IN (:ids) ORDER BY tour_id, position
                """)
            .param("ids", TOURS)
            .query(String.class)
            .list());
    return rows;
  }

  private List<Object> imageStates() {
    return List.copyOf(
        jdbc.sql(
                """
                SELECT concat_ws('|', id, attached_at, retired_at, updated_by)
                FROM app.images ORDER BY id
                """)
            .query(String.class)
            .list());
  }

  private int translationCount(UUID place) {
    return jdbc.sql("SELECT count(*) FROM app.place_translations WHERE place_id = :id")
        .param("id", place)
        .query(Integer.class)
        .single();
  }

  private String name(UUID place, String locale) {
    return column(place, locale, "name");
  }

  /** Một cột chữ của bản dịch; {@code column} là tên cột cố định của test, không từ request. */
  private String column(UUID place, String locale, String column) {
    List<String> values =
        jdbc.sql(
                "SELECT "
                    + column
                    + " FROM app.place_translations WHERE place_id = :id AND locale = :locale")
            .param("id", place)
            .param("locale", locale)
            .query(String.class)
            .list();
    assertThat(values).hasSize(1);
    return values.get(0);
  }

  private String placeColumn(UUID place, String column) {
    return jdbc.sql("SELECT " + column + "::text FROM app.places WHERE id = :id")
        .param("id", place)
        .query(String.class)
        .optional()
        .orElse(null);
  }

  private String imageColumn(UUID image, String column) {
    return jdbc.sql("SELECT " + column + "::text FROM app.images WHERE id = :id")
        .param("id", image)
        .query(String.class)
        .single();
  }

  private long version(UUID place) {
    return jdbc.sql("SELECT version FROM app.places WHERE id = :id")
        .param("id", place)
        .query(Long.class)
        .single();
  }

  private OffsetDateTime updatedAt(UUID place) {
    return jdbc.sql("SELECT updated_at FROM app.places WHERE id = :id")
        .param("id", place)
        .query(OffsetDateTime.class)
        .single();
  }

  private OffsetDateTime attachedAt(UUID image) {
    return jdbc.sql("SELECT attached_at FROM app.images WHERE id = :id")
        .param("id", image)
        .query(OffsetDateTime.class)
        .optional()
        .orElse(null);
  }

  private OffsetDateTime retiredAt(UUID image) {
    return jdbc.sql("SELECT retired_at FROM app.images WHERE id = :id")
        .param("id", image)
        .query(OffsetDateTime.class)
        .optional()
        .orElse(null);
  }

  /** Hikari của app tắt auto-commit: câu ghi cần transaction của chính nó để request thấy. */
  private void inTransaction(Runnable writes) {
    new TransactionTemplate(transactionManager).executeWithoutResult(status -> writes.run());
  }

  private static JsonNode placeOf(JsonNode body, UUID id) {
    return StreamSupport.stream(body.get("places").spliterator(), false)
        .filter(place -> place.get("id").asString().equals(id.toString()))
        .findFirst()
        .orElseThrow(() -> new AssertionError("No place " + id + " in " + body));
  }

  private static List<String> ids(JsonNode items) {
    return StreamSupport.stream(items.spliterator(), false)
        .map(item -> item.get("id").asString())
        .toList();
  }
}
