package com.tungph7.learnpostgres.feature.route.integration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import java.util.stream.StreamSupport;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.MethodSource;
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
import com.tungph7.learnpostgres.feature.route.service.AdminRouteService;
import com.tungph7.learnpostgres.infrastructure.web.RevalidationTag;
import com.tungph7.learnpostgres.infrastructure.web.WebRevalidationClient;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

/**
 * {@code GET /api/v1/admin/routes} và {@code PUT /api/v1/admin/route-order} end-to-end trên
 * Postgres thật (API Contract "Tuyến của admin" của docs/specs/PCAR-52/plan.md; AC39, AC44): bảng
 * của V22, quyền {@code route:manage} của SecurityConfig, token thật và hình JSON của {@code
 * AdminRouteListItem}. Webhook của web là mock: test kiểm api nhờ web làm mới tag {@code routes}
 * đúng lúc.
 *
 * <p>Mỗi test có cùng bộ tuyến thử, tạo trước test và xóa sau test:
 *
 * <ul>
 *   <li>{@code AIRPORT_TO_HOI_AN}: hiện, vi và en Đã đăng, fr Nháp, giá 7 và 4 chỗ, có ảnh bìa;
 *   <li>{@code DA_NANG_TO_HUE}: hiện, en Đã đăng, chỉ giá 4 chỗ, không ảnh bìa; đứng đầu theo
 *       {@code position} dù tạo sau;
 *   <li>{@code HIDDEN}: Ẩn, chỉ có bản Nháp, không giá.
 * </ul>
 */
@SpringBootTest
@AutoConfigureMockMvc
class AdminRouteIntegrationTest extends AbstractContainerBaseTest {

  private static final String ROUTES_PATH = "/api/v1/admin/routes";
  private static final String ORDER_PATH = "/api/v1/admin/route-order";

  private static final List<String> LOCALES = List.of("en", "vi", "ko", "zh", "ja", "fr");

  private static final UUID COVER = UUID.fromString("01970000-0000-7000-8000-00000000f001");
  private static final String COVER_HEX = "fedcba9876543210fedcba9876543210";

  private static final UUID AIRPORT = UUID.fromString("01970000-0000-7000-8000-00000000f101");
  private static final UUID HOI_AN = UUID.fromString("01970000-0000-7000-8000-00000000f102");
  private static final UUID DA_NANG = UUID.fromString("01970000-0000-7000-8000-00000000f103");
  private static final UUID HUE = UUID.fromString("01970000-0000-7000-8000-00000000f104");

  private static final UUID AIRPORT_TO_HOI_AN =
      UUID.fromString("01970000-0000-7000-8000-00000000f201");
  private static final UUID DA_NANG_TO_HUE =
      UUID.fromString("01970000-0000-7000-8000-00000000f202");
  private static final UUID HIDDEN = UUID.fromString("01970000-0000-7000-8000-00000000f203");

  private static final List<UUID> ROUTES = List.of(AIRPORT_TO_HOI_AN, DA_NANG_TO_HUE, HIDDEN);
  private static final List<UUID> PLACES = List.of(AIRPORT, HOI_AN, DA_NANG, HUE);

  @Autowired MockMvc mockMvc;
  @Autowired ObjectMapper json;
  @Autowired JdbcClient jdbc;
  @Autowired PlatformTransactionManager transactionManager;
  @Autowired UserAccountRepository users;
  @Autowired RefreshTokenRepository refreshTokens;
  @Autowired PasswordEncoder passwordEncoder;
  @Autowired TokenService tokenService;
  @Autowired AdminRouteService adminRoutes;

  @MockitoBean WebRevalidationClient webRevalidation;

  private UserAccount admin;

  /** Authorization của một quản trị: ADMIN có quyền route:manage của V22. */
  private String adminBearer;

  /** Authorization của một tài khoản CUSTOMER: token hợp lệ, không có quyền route:manage. */
  private String customerBearer;

  @BeforeEach
  void signInAndCreateTheTestRoutes() {
    admin =
        AuthFixtures.saveUser(
            users, passwordEncoder, "routes.admin@example.com", "long password", "ADMIN");
    adminBearer = "Bearer " + tokenService.issue(admin).accessToken();
    UserAccount customer =
        AuthFixtures.saveUser(
            users, passwordEncoder, "routes.customer@example.com", "long password", "CUSTOMER");
    customerBearer = "Bearer " + tokenService.issue(customer).accessToken();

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
          place(AIRPORT, true, "Da Nang Airport", "Sân bay Đà Nẵng");
          place(HOI_AN, false, "Hoi An", "Hội An");
          place(DA_NANG, false, "Da Nang", "Đà Nẵng");
          place(HUE, false, "Hue", "Huế");

          route(AIRPORT_TO_HOI_AN, AIRPORT, HOI_AN, 2, true, COVER, 30, 45);
          translation(AIRPORT_TO_HOI_AN, "vi", "PUBLISHED", "test-admin-san-bay-den-hoi-an");
          translation(AIRPORT_TO_HOI_AN, "fr", "DRAFT", "test-admin-aeroport-a-hoi-an");
          translation(AIRPORT_TO_HOI_AN, "en", "PUBLISHED", "test-admin-airport-to-hoi-an");
          price(AIRPORT_TO_HOI_AN, "seat-7", 1_500_000);
          price(AIRPORT_TO_HOI_AN, "seat-4", 1_200_000);

          route(DA_NANG_TO_HUE, DA_NANG, HUE, 1, true, null, 120, 180);
          translation(DA_NANG_TO_HUE, "en", "PUBLISHED", "test-admin-da-nang-to-hue");
          price(DA_NANG_TO_HUE, "seat-4", 1_313_000);

          route(HIDDEN, HUE, DA_NANG, 3, false, null, 100, 120);
          translation(HIDDEN, "en", "DRAFT", "test-admin-hue-to-da-nang");
        });
  }

  @AfterEach
  void deleteTheTestRoutesAndSignOut() {
    inTransaction(
        () -> {
          jdbc.sql("DELETE FROM app.routes WHERE id IN (:ids)").param("ids", ROUTES).update();
          jdbc.sql("DELETE FROM app.places WHERE id IN (:ids)").param("ids", PLACES).update();
          jdbc.sql("DELETE FROM app.images WHERE id = :id").param("id", COVER).update();
        });
    refreshTokens.deleteAll();
    users.deleteAll();
  }

  // ============================================================
  // GET /api/v1/admin/routes
  // ============================================================

  @Test
  void list_givesEveryRouteByPosition_hiddenOnesToo() throws Exception {
    JsonNode body = read(list(adminBearer));

    assertThat(body.propertyNames()).containsExactly("routes");
    assertThat(ids(body.get("routes"))).isEqualTo(idsByPosition());
    assertThat(ids(body.get("routes")))
        .containsSubsequence(
            DA_NANG_TO_HUE.toString(), AIRPORT_TO_HOI_AN.toString(), HIDDEN.toString());
  }

  @Test
  void list_givesEachRouteWithEveryFieldOfAdminRouteListItem() throws Exception {
    JsonNode route = routeOf(read(list(adminBearer)), AIRPORT_TO_HOI_AN);

    assertThat(route.propertyNames())
        .containsExactlyInAnyOrder(
            "id",
            "position",
            "origin",
            "destination",
            "distanceKm",
            "durationMinutes",
            "prices",
            "isVisible",
            "publishedLocales",
            "coverImage");
    assertThat(route.get("position").asInt()).isEqualTo(position(AIRPORT_TO_HOI_AN));
    assertThat(route.get("isVisible").asBoolean()).isTrue();
  }

  @Test
  void list_givesTheDistanceInKmAndTheDurationInMinutesOfEachRoute() throws Exception {
    JsonNode body = read(list(adminBearer));

    JsonNode airportToHoiAn = routeOf(body, AIRPORT_TO_HOI_AN);
    assertThat(airportToHoiAn.get("distanceKm").isInt()).isTrue();
    assertThat(airportToHoiAn.get("distanceKm").asInt()).isEqualTo(30);
    assertThat(airportToHoiAn.get("durationMinutes").isInt()).isTrue();
    assertThat(airportToHoiAn.get("durationMinutes").asInt()).isEqualTo(45);
    JsonNode daNangToHue = routeOf(body, DA_NANG_TO_HUE);
    assertThat(daNangToHue.get("distanceKm").asInt()).isEqualTo(120);
    assertThat(daNangToHue.get("durationMinutes").asInt()).isEqualTo(180);
  }

  @Test
  void list_marksAHiddenRouteAsNotVisible() throws Exception {
    JsonNode route = routeOf(read(list(adminBearer)), HIDDEN);

    assertThat(route.get("isVisible").asBoolean()).isFalse();
  }

  @Test
  void list_givesThePlaceNamesInTheSixLanguages_inTheirOrder() throws Exception {
    JsonNode route = routeOf(read(list(adminBearer)), AIRPORT_TO_HOI_AN);

    JsonNode origin = route.get("origin");
    assertThat(origin.propertyNames()).containsExactlyElementsOf(LOCALES);
    assertThat(origin.get("en").asString()).isEqualTo("Da Nang Airport");
    assertThat(origin.get("vi").asString()).isEqualTo("Sân bay Đà Nẵng");
    assertThat(route.get("destination").propertyNames()).containsExactlyElementsOf(LOCALES);
    assertThat(route.get("destination").get("vi").asString()).isEqualTo("Hội An");
  }

  @Test
  void list_givesTheEnglishName_inALanguageThePlaceHasNoNameIn() throws Exception {
    JsonNode route = routeOf(read(list(adminBearer)), AIRPORT_TO_HOI_AN);

    assertThat(route.get("origin").get("ko").asString()).isEqualTo("Da Nang Airport");
    assertThat(route.get("destination").get("fr").asString()).isEqualTo("Hoi An");
  }

  @Test
  void list_givesThePublishedLanguages_inTheOrderOfTheLanguages() throws Exception {
    JsonNode body = read(list(adminBearer));

    assertThat(texts(routeOf(body, AIRPORT_TO_HOI_AN).get("publishedLocales")))
        .containsExactly("en", "vi");
    assertThat(texts(routeOf(body, DA_NANG_TO_HUE).get("publishedLocales"))).containsExactly("en");
    assertThat(texts(routeOf(body, HIDDEN).get("publishedLocales"))).isEmpty();
  }

  @Test
  void list_givesThePricesInTheOrderOfTheVehicleTypes() throws Exception {
    JsonNode body = read(list(adminBearer));

    JsonNode prices = routeOf(body, AIRPORT_TO_HOI_AN).get("prices");
    assertThat(prices).hasSize(2);
    assertThat(prices.get(0).propertyNames()).containsExactlyInAnyOrder("vehicleType", "vnd");
    assertThat(prices.get(0).get("vehicleType").asString()).isEqualTo("seat-4");
    assertThat(prices.get(0).get("vnd").asLong()).isEqualTo(1_200_000);
    assertThat(prices.get(1).get("vehicleType").asString()).isEqualTo("seat-7");
    assertThat(prices.get(1).get("vnd").asLong()).isEqualTo(1_500_000);
    assertThat(routeOf(body, HIDDEN).get("prices").isArray()).isTrue();
    assertThat(routeOf(body, HIDDEN).get("prices").isEmpty()).isTrue();
  }

  @Test
  void list_givesTheCoverImageByItsKey_orNull() throws Exception {
    JsonNode body = read(list(adminBearer));

    JsonNode cover = routeOf(body, AIRPORT_TO_HOI_AN).get("coverImage");
    assertThat(cover.propertyNames()).containsExactlyInAnyOrder("key", "width", "height");
    assertThat(cover.get("key").asString()).isEqualTo(COVER_HEX);
    assertThat(cover.get("width").asInt()).isEqualTo(2048);
    assertThat(cover.get("height").asInt()).isEqualTo(1365);
    JsonNode none = routeOf(body, DA_NANG_TO_HUE);
    assertThat(none.has("coverImage")).isTrue();
    assertThat(none.get("coverImage").isNull()).isTrue();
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
  // PUT /api/v1/admin/route-order: 204
  // ============================================================

  @Test
  void reorder_swappingTwoRoutes_savesTheNewOrderInOneTransaction() throws Exception {
    List<String> order = new ArrayList<>(idsByPosition());
    swap(order, DA_NANG_TO_HUE, AIRPORT_TO_HOI_AN);

    mockMvc
        .perform(reorder(adminBearer, order))
        .andExpect(status().isNoContent())
        .andExpect(content().string(""));

    assertThat(idsByPosition()).isEqualTo(order);
    assertThat(ids(read(list(adminBearer)).get("routes"))).isEqualTo(order);
  }

  @Test
  void reorder_recordsTheAdminWhoMovedTheRoutes() throws Exception {
    List<String> order = new ArrayList<>(idsByPosition());
    swap(order, DA_NANG_TO_HUE, AIRPORT_TO_HOI_AN);

    mockMvc.perform(reorder(adminBearer, order)).andExpect(status().isNoContent());

    assertThat(updatedBy(DA_NANG_TO_HUE)).isEqualTo(admin.getId().toString());
    assertThat(updatedBy(AIRPORT_TO_HOI_AN)).isEqualTo(admin.getId().toString());
  }

  @Test
  void reorder_doesNotChangeTheVersionThatAnOpenFormHolds() throws Exception {
    List<String> order = new ArrayList<>(idsByPosition());
    swap(order, DA_NANG_TO_HUE, AIRPORT_TO_HOI_AN);

    mockMvc.perform(reorder(adminBearer, order)).andExpect(status().isNoContent());

    assertThat(version(DA_NANG_TO_HUE)).isZero();
    assertThat(version(AIRPORT_TO_HOI_AN)).isZero();
  }

  @Test
  void reorder_asksTheWebToRevalidateTheRoutesAfterTheCommit() throws Exception {
    List<String> order = new ArrayList<>(idsByPosition());
    swap(order, DA_NANG_TO_HUE, HIDDEN);

    mockMvc.perform(reorder(adminBearer, order)).andExpect(status().isNoContent());

    verify(webRevalidation, times(1)).revalidate(RevalidationTag.ROUTES);
  }

  @Test
  void reorder_inTheSameOrder_changesNothingAndDoesNotAskTheWeb() throws Exception {
    List<String> order = idsByPosition();
    List<Integer> positions = positions();

    mockMvc.perform(reorder(adminBearer, order)).andExpect(status().isNoContent());

    assertThat(positions()).isEqualTo(positions);
    assertThat(updatedBy(DA_NANG_TO_HUE)).isEqualTo("system");
    verify(webRevalidation, never()).revalidate(any(RevalidationTag[].class));
  }

  @Test
  void reorder_rolledBack_neitherSavesNorAsksTheWeb() {
    List<String> before = idsByPosition();
    List<UUID> order = new ArrayList<>(before.stream().map(UUID::fromString).toList());
    java.util.Collections.reverse(order);

    new TransactionTemplate(transactionManager)
        .executeWithoutResult(
            status -> {
              adminRoutes.reorder(admin.getId(), order);
              status.setRollbackOnly();
            });

    assertThat(idsByPosition()).isEqualTo(before);
    verify(webRevalidation, never()).revalidate(any(RevalidationTag[].class));
  }

  // ============================================================
  // PUT /api/v1/admin/route-order: 409, 400
  // ============================================================

  @Test
  void reorder_withoutARouteOfTheDatabase_givesRouteOrderStaleAndChangesNothing() throws Exception {
    List<String> order = new ArrayList<>(idsByPosition());
    order.remove(HIDDEN.toString());
    swap(order, DA_NANG_TO_HUE, AIRPORT_TO_HOI_AN);

    expectProblemAndNothingChanged(reorder(adminBearer, order), 409, "ROUTE_ORDER_STALE");
  }

  @Test
  void reorder_withARouteThatIsNotInTheDatabase_givesRouteOrderStaleAndChangesNothing()
      throws Exception {
    List<String> order = new ArrayList<>(idsByPosition());
    swap(order, DA_NANG_TO_HUE, AIRPORT_TO_HOI_AN);
    order.add("01970000-0000-7000-8000-00000000f2ff");

    expectProblemAndNothingChanged(reorder(adminBearer, order), 409, "ROUTE_ORDER_STALE");
  }

  @Test
  void reorder_withARouteTwice_givesValidationFailedAndChangesNothing() throws Exception {
    List<String> order = new ArrayList<>(idsByPosition());
    order.add(HIDDEN.toString());

    expectProblemAndNothingChanged(reorder(adminBearer, order), 400, "VALIDATION_FAILED");
    mockMvc
        .perform(reorder(adminBearer, order))
        .andExpect(jsonPath("$.errors[0].field").value("routeIds"));
  }

  @Test
  void reorder_withoutRouteIds_givesValidationFailed() throws Exception {
    expectProblemAndNothingChanged(
        put(ORDER_PATH)
            .header("Authorization", adminBearer)
            .contentType(MediaType.APPLICATION_JSON)
            .content("{}"),
        400,
        "VALIDATION_FAILED");
  }

  @Test
  void reorder_withANullRouteId_givesValidationFailed() throws Exception {
    expectProblemAndNothingChanged(
        put(ORDER_PATH)
            .header("Authorization", adminBearer)
            .contentType(MediaType.APPLICATION_JSON)
            .content("{\"routeIds\":[null]}"),
        400,
        "VALIDATION_FAILED");
  }

  @Test
  void reorder_withARouteIdThatIsNotAUuid_givesABadRequest() throws Exception {
    mockMvc
        .perform(
            put(ORDER_PATH)
                .header("Authorization", adminBearer)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"routeIds\":[\"not-a-uuid\"]}"))
        .andExpect(status().isBadRequest())
        .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON));
  }

  // ============================================================
  // 401, 403 (AC44): mọi method, kể cả GET
  // ============================================================

  static Stream<Arguments> everyMethodOfTheAdminRoutes() {
    return Stream.of(
        Arguments.of("GET", ROUTES_PATH),
        Arguments.of("POST", ROUTES_PATH),
        Arguments.of("GET", ROUTES_PATH + "/" + AIRPORT_TO_HOI_AN),
        Arguments.of("PUT", ROUTES_PATH + "/" + AIRPORT_TO_HOI_AN),
        Arguments.of("DELETE", ROUTES_PATH + "/" + AIRPORT_TO_HOI_AN),
        Arguments.of("PUT", ORDER_PATH),
        Arguments.of("GET", ORDER_PATH),
        Arguments.of("PUT", ORDER_PATH + "/"));
  }

  @ParameterizedTest(name = "AC44 {0} {1} without a token gives 401")
  @MethodSource("everyMethodOfTheAdminRoutes")
  void withoutAToken_givesUnauthenticatedAndChangesNothing(String method, String path)
      throws Exception {
    expectProblemAndNothingChanged(request(method, path, null), 401, "UNAUTHENTICATED");
  }

  @ParameterizedTest(name = "AC44 {0} {1} with an invalid token gives 401")
  @MethodSource("everyMethodOfTheAdminRoutes")
  void withAnInvalidToken_givesUnauthenticatedAndChangesNothing(String method, String path)
      throws Exception {
    expectProblemAndNothingChanged(
        request(method, path, "Bearer not-a-token"), 401, "UNAUTHENTICATED");
  }

  @ParameterizedTest(name = "AC44 {0} {1} without route:manage gives 403")
  @MethodSource("everyMethodOfTheAdminRoutes")
  void withoutThePermission_givesAccessDeniedAndChangesNothing(String method, String path)
      throws Exception {
    expectProblemAndNothingChanged(request(method, path, customerBearer), 403, "ACCESS_DENIED");
  }

  @Test
  void reorder_withTheAccessTokenHeader_isAcceptedLikeBearer() throws Exception {
    List<String> order = new ArrayList<>(idsByPosition());
    swap(order, DA_NANG_TO_HUE, AIRPORT_TO_HOI_AN);

    mockMvc
        .perform(
            put(ORDER_PATH)
                .header("X-Access-Token", adminBearer.substring("Bearer ".length()))
                .contentType(MediaType.APPLICATION_JSON)
                .content(orderBody(order)))
        .andExpect(status().isNoContent());

    assertThat(idsByPosition()).isEqualTo(order);
  }

  @Test
  void apiDocs_declareTheStatusesOfBothOperations() throws Exception {
    JsonNode paths = read(get("/v3/api-docs")).get("paths");

    assertThat(paths.get(ROUTES_PATH).get("get").get("responses").propertyNames())
        .contains("200", "401", "403");
    assertThat(paths.get(ORDER_PATH).get("put").get("responses").propertyNames())
        .contains("204", "400", "401", "403", "409");
  }

  // ============================================================
  // Helpers
  // ============================================================

  private MockHttpServletRequestBuilder list(String authorization) {
    return withAuthorization(get(ROUTES_PATH), authorization);
  }

  private MockHttpServletRequestBuilder reorder(String authorization, List<String> routeIds) {
    return withAuthorization(
        put(ORDER_PATH).contentType(MediaType.APPLICATION_JSON).content(orderBody(routeIds)),
        authorization);
  }

  private MockHttpServletRequestBuilder request(String method, String path, String authorization) {
    MockHttpServletRequestBuilder request =
        switch (method) {
          case "GET" -> get(path);
          case "POST" -> post(path).contentType(MediaType.APPLICATION_JSON).content("{}");
          case "PUT" ->
              put(path).contentType(MediaType.APPLICATION_JSON).content(orderBody(reversed()));
          case "DELETE" -> delete(path);
          default -> throw new IllegalArgumentException(method);
        };
    return withAuthorization(request, authorization);
  }

  private static MockHttpServletRequestBuilder withAuthorization(
      MockHttpServletRequestBuilder request, String authorization) {
    return authorization == null ? request : request.header("Authorization", authorization);
  }

  private static String orderBody(List<String> routeIds) {
    return routeIds.stream()
        .map(id -> "\"" + id + "\"")
        .collect(Collectors.joining(",", "{\"routeIds\":[", "]}"));
  }

  private List<String> reversed() {
    List<String> order = new ArrayList<>(idsByPosition());
    java.util.Collections.reverse(order);
    return order;
  }

  private void expectProblemAndNothingChanged(
      MockHttpServletRequestBuilder request, int status, String code) throws Exception {
    List<String> before = idsByPosition();
    List<Integer> positions = positions();

    mockMvc
        .perform(request)
        .andExpect(status().is(status))
        .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
        .andExpect(jsonPath("$.status").value(status))
        .andExpect(jsonPath("$.code").value(code));

    assertThat(idsByPosition()).isEqualTo(before);
    assertThat(positions()).isEqualTo(positions);
    verify(webRevalidation, never()).revalidate(any(RevalidationTag[].class));
  }

  private static void swap(List<String> order, UUID first, UUID second) {
    int i = order.indexOf(first.toString());
    int j = order.indexOf(second.toString());
    order.set(i, second.toString());
    order.set(j, first.toString());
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
            VALUES (:id, :origin, :destination, :distance, :duration, :visible, :position, :cover)
            """)
        .param("id", id)
        .param("origin", origin)
        .param("destination", destination)
        .param("distance", distanceKm)
        .param("duration", durationMinutes)
        .param("visible", visible)
        // Xa các position mà test khác có thể dùng.
        .param("position", 80_000 + order)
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

  /** Mọi tuyến trong DB, kể cả tuyến của test khác, theo {@code position}. */
  private List<String> idsByPosition() {
    return jdbc.sql("SELECT id::text FROM app.routes ORDER BY position").query(String.class).list();
  }

  private List<Integer> positions() {
    return jdbc.sql("SELECT position FROM app.routes ORDER BY id").query(Integer.class).list();
  }

  private int position(UUID route) {
    return jdbc.sql("SELECT position FROM app.routes WHERE id = :id")
        .param("id", route)
        .query(Integer.class)
        .single();
  }

  private String updatedBy(UUID route) {
    return jdbc.sql("SELECT updated_by FROM app.routes WHERE id = :id")
        .param("id", route)
        .query(String.class)
        .single();
  }

  private long version(UUID route) {
    return jdbc.sql("SELECT version FROM app.routes WHERE id = :id")
        .param("id", route)
        .query(Long.class)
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
