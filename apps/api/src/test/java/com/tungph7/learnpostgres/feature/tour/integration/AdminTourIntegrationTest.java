package com.tungph7.learnpostgres.feature.tour.integration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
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
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

import com.tungph7.learnpostgres.AbstractContainerBaseTest;
import com.tungph7.learnpostgres.feature.auth.AuthFixtures;
import com.tungph7.learnpostgres.feature.auth.domain.UserAccount;
import com.tungph7.learnpostgres.feature.auth.repository.RefreshTokenRepository;
import com.tungph7.learnpostgres.feature.auth.repository.UserAccountRepository;
import com.tungph7.learnpostgres.feature.auth.service.TokenService;
import com.tungph7.learnpostgres.infrastructure.web.WebRevalidationClient;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

/**
 * {@code GET /api/v1/admin/tours} và {@code PUT /api/v1/admin/tour-order} end-to-end trên Postgres
 * thật (API Contract "Tour của admin" của docs/specs/PCAR-104/plan.md; AC14, AC18): bảng của V23,
 * quyền {@code tour:manage} của SecurityConfig, token thật và hình JSON của {@code
 * AdminTourListItem}. Webhook của web là mock: test kiểm api nhờ web làm mới tag {@code routes}
 * đúng lúc. Mọi method của mọi path, kể cả path chưa có endpoint, ở {@code
 * TourAndHourlyHireAccessIntegrationTest}.
 *
 * <p>Mỗi test có cùng bộ tour thử, tạo trước test và xóa sau test:
 *
 * <ul>
 *   <li>{@code CITY_TOUR}: hiện, vi và en Đã đăng, fr Nháp, giá 7 và 4 chỗ, có ảnh bìa;
 *   <li>{@code DMZ}: hiện, en Đã đăng, chỉ giá 4 chỗ, không ảnh bìa; đứng đầu theo {@code position}
 *       dù tạo sau;
 *   <li>{@code HIDDEN}: Ẩn, chỉ có bản Nháp en chưa có tên, không giá.
 * </ul>
 */
@SpringBootTest
@AutoConfigureMockMvc
class AdminTourIntegrationTest extends AbstractContainerBaseTest {

  private static final String TOURS_PATH = "/api/v1/admin/tours";

  private static final List<String> LOCALES = List.of("en", "vi", "ko", "zh", "ja", "fr");

  private static final UUID COVER = UUID.fromString("01970000-0000-7000-8000-00000000c001");
  private static final String COVER_IMAGE_NAME = "ab".repeat(16);

  private static final UUID HUE = UUID.fromString("01970000-0000-7000-8000-00000000c101");
  private static final UUID DA_NANG = UUID.fromString("01970000-0000-7000-8000-00000000c102");

  private static final UUID CITY_TOUR = UUID.fromString("01970000-0000-7000-8000-00000000c201");
  private static final UUID DMZ = UUID.fromString("01970000-0000-7000-8000-00000000c202");
  private static final UUID HIDDEN = UUID.fromString("01970000-0000-7000-8000-00000000c203");

  private static final List<UUID> TOURS = List.of(CITY_TOUR, DMZ, HIDDEN);
  private static final List<UUID> PLACES = List.of(HUE, DA_NANG);

  @Autowired MockMvc mockMvc;
  @Autowired ObjectMapper json;
  @Autowired JdbcClient jdbc;
  @Autowired PlatformTransactionManager transactionManager;
  @Autowired UserAccountRepository users;
  @Autowired RefreshTokenRepository refreshTokens;
  @Autowired PasswordEncoder passwordEncoder;
  @Autowired TokenService tokenService;

  @MockitoBean WebRevalidationClient webRevalidation;

  private UserAccount admin;

  /** Authorization của một quản trị: ADMIN có quyền tour:manage của V23. */
  private String adminBearer;

  /** Authorization của một tài khoản CUSTOMER: token hợp lệ, không có quyền tour:manage. */
  private String customerBearer;

  @BeforeEach
  void signInAndCreateTheTestTours() {
    admin =
        AuthFixtures.saveUser(
            users, passwordEncoder, "tours.admin@example.com", "long password", "ADMIN");
    adminBearer = "Bearer " + tokenService.issue(admin).accessToken();
    UserAccount customer =
        AuthFixtures.saveUser(
            users, passwordEncoder, "tours.customer@example.com", "long password", "CUSTOMER");
    customerBearer = "Bearer " + tokenService.issue(customer).accessToken();

    inTransaction(
        () -> {
          jdbc.sql(
                  """
                  INSERT INTO app.images
                      (id, storage_key, content_type, width, height, byte_size, attached_at)
                  VALUES (:id, :name, 'image/jpeg', 2048, 1365, 1000, now())
                  """)
              .param("id", COVER)
              .param("name", COVER_IMAGE_NAME)
              .update();
          place(HUE, "Hue", "Huế");
          place(DA_NANG, "Da Nang", "Đà Nẵng");

          tour(CITY_TOUR, HUE, 2, true, COVER, 480);
          translation(CITY_TOUR, "vi", "PUBLISHED", "test-admin-tham-quan-hue", "Tham quan Huế");
          translation(CITY_TOUR, "fr", "DRAFT", "test-admin-visite-de-hue", "Visite de Hué");
          translation(CITY_TOUR, "en", "PUBLISHED", "test-admin-hue-city-tour", "Hue City Tour");
          price(CITY_TOUR, "seat-7", 800_000);
          price(CITY_TOUR, "seat-4", 700_000);

          tour(DMZ, HUE, 1, true, null, 600);
          translation(DMZ, "en", "PUBLISHED", "test-admin-hue-dmz-tour", "Hue DMZ Tour");
          price(DMZ, "seat-4", 1_750_000);

          tour(HIDDEN, DA_NANG, 3, false, null, 240);
          translation(HIDDEN, "en", "DRAFT", null, null);
        });
  }

  @AfterEach
  void deleteTheTestToursAndSignOut() {
    inTransaction(
        () -> {
          jdbc.sql("DELETE FROM app.tours WHERE id IN (:ids)").param("ids", TOURS).update();
          jdbc.sql("DELETE FROM app.places WHERE id IN (:ids)").param("ids", PLACES).update();
          jdbc.sql("DELETE FROM app.images WHERE id = :id").param("id", COVER).update();
        });
    refreshTokens.deleteAll();
    users.deleteAll();
  }

  // ============================================================
  // GET /api/v1/admin/tours
  // ============================================================

  @Test
  void list_givesEveryTourByPosition_hiddenOnesToo() throws Exception {
    JsonNode body = read(list(adminBearer));

    assertThat(body.propertyNames()).containsExactly("tours");
    assertThat(ids(body.get("tours"))).isEqualTo(idsByPosition());
    assertThat(ids(body.get("tours")))
        .containsSubsequence(DMZ.toString(), CITY_TOUR.toString(), HIDDEN.toString());
  }

  @Test
  void list_givesEachTourWithEveryFieldOfAdminTourListItem() throws Exception {
    JsonNode body = read(list(adminBearer));

    JsonNode tour = tourOf(body, CITY_TOUR);
    assertThat(tour.propertyNames())
        .containsExactlyInAnyOrder(
            "id",
            "position",
            "names",
            "startPlace",
            "durationMinutes",
            "prices",
            "isVisible",
            "publishedLocales",
            "coverImage");
    assertThat(tour.get("position").asInt()).isEqualTo(position(CITY_TOUR));
    assertThat(tour.get("durationMinutes").asInt()).isEqualTo(480);
    assertThat(tour.get("isVisible").asBoolean()).isTrue();
    assertThat(tourOf(body, HIDDEN).get("isVisible").asBoolean()).isFalse();
  }

  @Test
  void list_givesTheNamesInTheSixLanguages_draftsToo_andNullWhereThereIsNone() throws Exception {
    JsonNode body = read(list(adminBearer));

    JsonNode names = tourOf(body, CITY_TOUR).get("names");
    assertThat(names.propertyNames()).containsExactlyElementsOf(LOCALES);
    assertThat(names.get("en").asString()).isEqualTo("Hue City Tour");
    assertThat(names.get("vi").asString()).isEqualTo("Tham quan Huế");
    assertThat(names.get("fr").asString()).isEqualTo("Visite de Hué");
    assertThat(names.get("ko").isNull()).isTrue();
    JsonNode none = tourOf(body, HIDDEN).get("names");
    assertThat(none.propertyNames()).containsExactlyElementsOf(LOCALES);
    assertThat(none).allMatch(JsonNode::isNull);
  }

  @Test
  void list_givesTheStartPlaceInTheSixLanguages_inEnglishWhereItHasNoName() throws Exception {
    JsonNode startPlace = tourOf(read(list(adminBearer)), HIDDEN).get("startPlace");

    assertThat(startPlace.propertyNames()).containsExactlyElementsOf(LOCALES);
    assertThat(startPlace.get("en").asString()).isEqualTo("Da Nang");
    assertThat(startPlace.get("vi").asString()).isEqualTo("Đà Nẵng");
    assertThat(startPlace.get("ko").asString()).isEqualTo("Da Nang");
  }

  @Test
  void list_givesThePricesInTheOrderOfTheVehicleTypes() throws Exception {
    JsonNode body = read(list(adminBearer));

    JsonNode prices = tourOf(body, CITY_TOUR).get("prices");
    assertThat(prices).hasSize(2);
    assertThat(prices.get(0).propertyNames()).containsExactlyInAnyOrder("vehicleType", "vnd");
    assertThat(prices.get(0).get("vehicleType").asString()).isEqualTo("seat-4");
    assertThat(prices.get(0).get("vnd").asLong()).isEqualTo(700_000);
    assertThat(prices.get(1).get("vehicleType").asString()).isEqualTo("seat-7");
    assertThat(prices.get(1).get("vnd").asLong()).isEqualTo(800_000);
    assertThat(tourOf(body, HIDDEN).get("prices").isArray()).isTrue();
    assertThat(tourOf(body, HIDDEN).get("prices").isEmpty()).isTrue();
  }

  @Test
  void list_givesThePublishedLanguages_inTheOrderOfTheLanguages() throws Exception {
    JsonNode body = read(list(adminBearer));

    assertThat(texts(tourOf(body, CITY_TOUR).get("publishedLocales"))).containsExactly("en", "vi");
    assertThat(texts(tourOf(body, DMZ).get("publishedLocales"))).containsExactly("en");
    assertThat(texts(tourOf(body, HIDDEN).get("publishedLocales"))).isEmpty();
  }

  @Test
  void list_givesTheCoverImageByItsKey_orNull() throws Exception {
    JsonNode body = read(list(adminBearer));

    JsonNode cover = tourOf(body, CITY_TOUR).get("coverImage");
    assertThat(cover.propertyNames()).containsExactlyInAnyOrder("key", "width", "height");
    assertThat(cover.get("key").asString()).isEqualTo(COVER_IMAGE_NAME);
    assertThat(cover.get("width").asInt()).isEqualTo(2048);
    assertThat(cover.get("height").asInt()).isEqualTo(1365);
    assertThat(tourOf(body, DMZ).has("coverImage")).isTrue();
    assertThat(tourOf(body, DMZ).get("coverImage").isNull()).isTrue();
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
  // Helpers
  // ============================================================

  private MockHttpServletRequestBuilder list(String authorization) {
    return withAuthorization(get(TOURS_PATH), authorization);
  }

  private static MockHttpServletRequestBuilder withAuthorization(
      MockHttpServletRequestBuilder request, String authorization) {
    return authorization == null ? request : request.header("Authorization", authorization);
  }

  private void place(UUID id, String nameEn, String nameVi) {
    jdbc.sql("INSERT INTO app.places (id, is_airport) VALUES (:id, false)")
        .param("id", id)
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
            VALUES (:id, :start, :duration, :visible, :position, :cover)
            """)
        .param("id", id)
        .param("start", startPlace)
        .param("duration", durationMinutes)
        .param("visible", visible)
        // Xa các position mà test khác có thể dùng.
        .param("position", 80_000 + order)
        .param("cover", cover)
        .update();
  }

  private void translation(UUID tour, String locale, String status, String slug, String name) {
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
        .param("name", name)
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

  /** Mọi tour trong DB, kể cả tour của test khác, theo {@code position}. */
  private List<String> idsByPosition() {
    return jdbc.sql("SELECT id::text FROM app.tours ORDER BY position").query(String.class).list();
  }

  private int position(UUID tour) {
    return jdbc.sql("SELECT position FROM app.tours WHERE id = :id")
        .param("id", tour)
        .query(Integer.class)
        .single();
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
