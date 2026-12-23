package com.tungph7.learnpostgres.feature.tour.integration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.sql.Connection;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.TimeUnit;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import java.util.stream.StreamSupport;

import javax.sql.DataSource;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.MethodSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

import com.tungph7.learnpostgres.AbstractContainerBaseTest;
import com.tungph7.learnpostgres.LockTestSupport;
import com.tungph7.learnpostgres.feature.auth.AuthFixtures;
import com.tungph7.learnpostgres.feature.auth.domain.UserAccount;
import com.tungph7.learnpostgres.feature.auth.repository.RefreshTokenRepository;
import com.tungph7.learnpostgres.feature.auth.repository.UserAccountRepository;
import com.tungph7.learnpostgres.feature.auth.service.TokenService;
import com.tungph7.learnpostgres.feature.tour.service.AdminTourService;
import com.tungph7.learnpostgres.infrastructure.web.RevalidationTag;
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
@ExtendWith(OutputCaptureExtension.class)
class AdminTourIntegrationTest extends AbstractContainerBaseTest {

  private static final String TOURS_PATH = "/api/v1/admin/tours";
  private static final String ORDER_PATH = "/api/v1/admin/tour-order";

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
  @Autowired AdminTourService adminTours;
  @Autowired DataSource dataSource;
  @Autowired JdbcTemplate jdbcTemplate;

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
  // PUT /api/v1/admin/tour-order: 204
  // ============================================================

  @Test
  void reorder_swappingTwoTours_savesTheNewOrderThatTheListGives() throws Exception {
    List<String> order = swapped(DMZ, CITY_TOUR);

    mockMvc
        .perform(reorder(adminBearer, order))
        .andExpect(status().isNoContent())
        .andExpect(content().string(""));

    assertThat(idsByPosition()).isEqualTo(order);
    assertThat(ids(read(list(adminBearer)).get("tours"))).isEqualTo(order);
  }

  @Test
  void reorder_givesThePublicListTheNewOrder() throws Exception {
    mockMvc
        .perform(reorder(adminBearer, swapped(DMZ, CITY_TOUR)))
        .andExpect(status().isNoContent());

    JsonNode body = read(get("/api/v1/tours").param("locale", "en"));
    assertThat(ids(body.get("tours")))
        .containsSubsequence(CITY_TOUR.toString(), DMZ.toString())
        .doesNotContain(HIDDEN.toString());
  }

  @Test
  void reorder_recordsTheAdmin_andKeepsTheVersionThatAnOpenFormHolds() throws Exception {
    mockMvc
        .perform(reorder(adminBearer, swapped(DMZ, CITY_TOUR)))
        .andExpect(status().isNoContent());

    for (UUID tour : List.of(DMZ, CITY_TOUR)) {
      assertThat(updatedBy(tour)).isEqualTo(admin.getId().toString());
      assertThat(version(tour)).isZero();
    }
  }

  @Test
  void reorder_asksTheWebToRevalidateTheRoutesTagAfterTheCommit() throws Exception {
    mockMvc.perform(reorder(adminBearer, swapped(DMZ, HIDDEN))).andExpect(status().isNoContent());

    verify(webRevalidation, times(1)).revalidate(RevalidationTag.ROUTES);
  }

  @Test
  void reorder_logsTheAccountAndTheIds_withoutAnyText(CapturedOutput output) throws Exception {
    mockMvc
        .perform(reorder(adminBearer, swapped(DMZ, CITY_TOUR)))
        .andExpect(status().isNoContent());

    assertThat(output.getOut().lines().filter(line -> line.contains("Tour order")))
        .singleElement()
        .asString()
        .contains(admin.getId().toString(), DMZ.toString(), CITY_TOUR.toString())
        .doesNotContain("Hue");
  }

  @Test
  void reorder_inTheSameOrder_changesNothingAndDoesNotAskTheWeb() throws Exception {
    List<Integer> positions = positions();

    mockMvc.perform(reorder(adminBearer, idsByPosition())).andExpect(status().isNoContent());

    assertThat(positions()).isEqualTo(positions);
    assertThat(updatedBy(DMZ)).isEqualTo("system");
    verify(webRevalidation, never()).revalidate(any(RevalidationTag[].class));
  }

  @Test
  void reorder_rolledBack_neitherSavesNorAsksTheWeb() {
    List<String> before = idsByPosition();
    List<UUID> order = reversed().stream().map(UUID::fromString).toList();

    new TransactionTemplate(transactionManager)
        .executeWithoutResult(
            status -> {
              adminTours.reorder(admin.getId(), order);
              status.setRollbackOnly();
            });

    assertThat(idsByPosition()).isEqualTo(before);
    verify(webRevalidation, never()).revalidate(any(RevalidationTag[].class));
  }

  /**
   * Hai tab lưu cùng lúc: tab kia đổi chỗ hai tour và commit khi lần lưu này đang chờ khóa. Lần lưu
   * này gửi đúng thứ tự cũ, nên phải so với thứ tự mà tab kia vừa lưu, không với thứ tự nó thấy
   * trước khi chờ: lần lưu sau thắng.
   */
  @Test
  void reorder_whileAnotherSaveMovesTheTours_savesItsOwnOrderAfterIt() throws Exception {
    List<String> order = idsByPosition();
    List<UUID> tourIds = order.stream().map(UUID::fromString).toList();

    CompletableFuture<Void> waiting;
    try (Connection other =
        LockTestSupport.holdRowLock(
            dataSource,
            """
            UPDATE app.tours r
            SET position = o.position
            FROM app.tours o
            WHERE r.id IN (?, ?) AND o.id IN (?, ?) AND o.id <> r.id
            RETURNING r.id
            """,
            DMZ,
            CITY_TOUR,
            DMZ,
            CITY_TOUR)) {
      waiting = CompletableFuture.runAsync(() -> adminTours.reorder(admin.getId(), tourIds));
      LockTestSupport.awaitLockWaiters(jdbcTemplate, 1);
      other.commit();
      waiting.get(LockTestSupport.WAIT_SECONDS, TimeUnit.SECONDS);
    }

    assertThat(idsByPosition()).isEqualTo(order);
    verify(webRevalidation, times(1)).revalidate(RevalidationTag.ROUTES);
  }

  // ============================================================
  // PUT /api/v1/admin/tour-order: 409, 400
  // ============================================================

  @Test
  void reorder_withoutATourOfTheDatabase_givesTourOrderStaleAndChangesNothing() throws Exception {
    List<String> order = swapped(DMZ, CITY_TOUR);
    order.remove(HIDDEN.toString());

    expectProblemAndNothingChanged(reorder(adminBearer, order), 409, "TOUR_ORDER_STALE");
  }

  @Test
  void reorder_withATourThatIsNotInTheDatabase_givesTourOrderStaleAndChangesNothing()
      throws Exception {
    List<String> order = swapped(DMZ, CITY_TOUR);
    order.add("01970000-0000-7000-8000-00000000c2ff");

    expectProblemAndNothingChanged(reorder(adminBearer, order), 409, "TOUR_ORDER_STALE");
  }

  @Test
  void reorder_withATourTwice_givesValidationFailedOnTourIdsAndChangesNothing() throws Exception {
    List<String> order = swapped(DMZ, CITY_TOUR);
    order.add(HIDDEN.toString());

    expectProblemAndNothingChanged(reorder(adminBearer, order), 400, "VALIDATION_FAILED");
    mockMvc
        .perform(reorder(adminBearer, order))
        .andExpect(jsonPath("$.errors[0].field").value("tourIds"));
  }

  @ParameterizedTest(name = "{0} gives VALIDATION_FAILED")
  @MethodSource("bodiesWithoutEveryId")
  void reorder_withoutEveryId_givesValidationFailedAndChangesNothing(String body) throws Exception {
    expectProblemAndNothingChanged(reorderWith(body), 400, "VALIDATION_FAILED");
  }

  static Stream<String> bodiesWithoutEveryId() {
    return Stream.of("{}", "{\"tourIds\":null}", "{\"tourIds\":[null]}");
  }

  @Test
  void reorder_withATourIdThatIsNotAUuid_givesABadRequest() throws Exception {
    mockMvc
        .perform(reorderWith("{\"tourIds\":[\"not-a-uuid\"]}"))
        .andExpect(status().isBadRequest())
        .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON));
  }

  // ============================================================
  // AC18: 401, 403 với một body lưu được, và không gì đổi
  // ============================================================

  @Test
  void ac18_reorderWithoutAToken_givesUnauthenticatedAndChangesNothing() throws Exception {
    expectProblemAndNothingChanged(reorder(null, reversed()), 401, "UNAUTHENTICATED");
  }

  @Test
  void ac18_reorderWithoutThePermission_givesAccessDeniedAndChangesNothing() throws Exception {
    expectProblemAndNothingChanged(reorder(customerBearer, reversed()), 403, "ACCESS_DENIED");
  }

  @Test
  void ac18_listWithoutATokenOrThePermission_isClosed() throws Exception {
    expectProblemAndNothingChanged(list(null), 401, "UNAUTHENTICATED");
    expectProblemAndNothingChanged(list(customerBearer), 403, "ACCESS_DENIED");
  }

  @Test
  void apiDocs_declareTheStatusesOfBothOperations() throws Exception {
    JsonNode paths = read(get("/v3/api-docs")).get("paths");

    assertThat(paths.get(TOURS_PATH).get("get").get("responses").propertyNames())
        .contains("200", "401", "403");
    assertThat(paths.get(ORDER_PATH).get("put").get("responses").propertyNames())
        .contains("204", "400", "401", "403", "409");
  }

  // ============================================================
  // Helpers
  // ============================================================

  private MockHttpServletRequestBuilder list(String authorization) {
    return withAuthorization(get(TOURS_PATH), authorization);
  }

  private MockHttpServletRequestBuilder reorder(String authorization, List<String> tourIds) {
    String body =
        tourIds.stream()
            .map(id -> "\"" + id + "\"")
            .collect(Collectors.joining(",", "{\"tourIds\":[", "]}"));
    return withAuthorization(
        put(ORDER_PATH).contentType(MediaType.APPLICATION_JSON).content(body), authorization);
  }

  private MockHttpServletRequestBuilder reorderWith(String body) {
    return withAuthorization(
        put(ORDER_PATH).contentType(MediaType.APPLICATION_JSON).content(body), adminBearer);
  }

  /** Mọi tour theo thứ tự đang lưu, với hai tour đổi chỗ cho nhau. */
  private List<String> swapped(UUID first, UUID second) {
    List<String> order = new ArrayList<>(idsByPosition());
    Collections.swap(order, order.indexOf(first.toString()), order.indexOf(second.toString()));
    return order;
  }

  private List<String> reversed() {
    List<String> order = new ArrayList<>(idsByPosition());
    Collections.reverse(order);
    return order;
  }

  private void expectProblemAndNothingChanged(
      MockHttpServletRequestBuilder request, int status, String code) throws Exception {
    List<Integer> positions = positions();

    mockMvc
        .perform(request)
        .andExpect(status().is(status))
        .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
        .andExpect(jsonPath("$.status").value(status))
        .andExpect(jsonPath("$.code").value(code));

    assertThat(positions()).isEqualTo(positions);
    verify(webRevalidation, never()).revalidate(any(RevalidationTag[].class));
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

  /** {@code position} của mọi tour, theo id. */
  private List<Integer> positions() {
    return jdbc.sql("SELECT position FROM app.tours ORDER BY id").query(Integer.class).list();
  }

  private String updatedBy(UUID tour) {
    return jdbc.sql("SELECT updated_by FROM app.tours WHERE id = :id")
        .param("id", tour)
        .query(String.class)
        .single();
  }

  private long version(UUID tour) {
    return jdbc.sql("SELECT version FROM app.tours WHERE id = :id")
        .param("id", tour)
        .query(Long.class)
        .single();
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
