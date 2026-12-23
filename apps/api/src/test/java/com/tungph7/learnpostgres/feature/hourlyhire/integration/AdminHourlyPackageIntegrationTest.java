package com.tungph7.learnpostgres.feature.hourlyhire.integration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.reset;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.sql.Connection;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.util.Arrays;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.TimeUnit;
import java.util.stream.Stream;
import java.util.stream.StreamSupport;

import javax.sql.DataSource;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.MethodSource;
import org.junit.jupiter.params.provider.ValueSource;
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
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;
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
import com.tungph7.learnpostgres.feature.hourlyhire.repository.HourlyPackageQueryRepository;
import com.tungph7.learnpostgres.infrastructure.web.RevalidationTag;
import com.tungph7.learnpostgres.infrastructure.web.WebRevalidationClient;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

/**
 * {@code GET} và {@code PUT /api/v1/admin/hourly-packages} end-to-end trên Postgres thật (API
 * Contract "Gói thuê theo giờ của admin" của docs/specs/PCAR-104/plan.md; AC18, AC19, NFR9, NFR15):
 * bảng của V23, quyền {@code hourly-hire:manage} của SecurityConfig, token thật. Webhook của web là
 * mock: test kiểm api nhờ web làm mới tag {@code routes} đúng lúc.
 *
 * <p>Trước mỗi test, bảng có hai gói của AC11: 4 giờ, 50 km, đủ giá của hai loại xe; và 8 giờ, 100
 * km, chỉ có giá 4 chỗ. Bảng ở version 0, chưa lưu lần nào.
 */
@SpringBootTest
@AutoConfigureMockMvc
@ExtendWith(OutputCaptureExtension.class)
class AdminHourlyPackageIntegrationTest extends AbstractContainerBaseTest {

  private static final String PATH = "/api/v1/admin/hourly-packages";

  private static final UUID FOUR_HOURS = UUID.fromString("01970000-0000-7000-8000-00000000f401");
  private static final UUID EIGHT_HOURS = UUID.fromString("01970000-0000-7000-8000-00000000f402");

  /** Hai gói như {@link #packages} đọc chúng. */
  private static final String FOUR_HOURS_ROW =
      "4 h, 50 km, seat-4 800000/150000/8000, seat-7 1000000/200000/10000";

  private static final String EIGHT_HOURS_ROW = "8 h, 100 km, seat-4 1300000/-/-";

  @Autowired MockMvc mockMvc;
  @Autowired ObjectMapper json;
  @Autowired JdbcClient jdbc;
  @Autowired PlatformTransactionManager transactionManager;
  @Autowired UserAccountRepository users;
  @Autowired RefreshTokenRepository refreshTokens;
  @Autowired PasswordEncoder passwordEncoder;
  @Autowired TokenService tokenService;
  @Autowired DataSource dataSource;
  @Autowired JdbcTemplate jdbcTemplate;

  @MockitoBean WebRevalidationClient webRevalidation;
  @MockitoSpyBean HourlyPackageQueryRepository queries;

  private UserAccount admin;

  /** Authorization của một quản trị: ADMIN có quyền hourly-hire:manage của V23. */
  private String adminBearer;

  /** Authorization của một tài khoản CUSTOMER: token hợp lệ, không có quyền đó. */
  private String customerBearer;

  @BeforeEach
  void signInAndCreateTheTestPackages() {
    admin =
        AuthFixtures.saveUser(
            users, passwordEncoder, "hourly.admin@example.com", "long password", "ADMIN");
    adminBearer = "Bearer " + tokenService.issue(admin).accessToken();
    UserAccount customer =
        AuthFixtures.saveUser(
            users, passwordEncoder, "hourly.customer@example.com", "long password", "CUSTOMER");
    customerBearer = "Bearer " + tokenService.issue(customer).accessToken();

    emptyTheSet();
    inTransaction(
        () -> {
          insertPackage(FOUR_HOURS, 1, 4, 50);
          insertPrice(FOUR_HOURS, "seat-7", 1_000_000, 200_000, 10_000);
          insertPrice(FOUR_HOURS, "seat-4", 800_000, 150_000, 8_000);
          insertPackage(EIGHT_HOURS, 2, 8, 100);
          insertPrice(EIGHT_HOURS, "seat-4", 1_300_000, null, null);
        });
  }

  @AfterEach
  void emptyTheSetAndSignOut() {
    emptyTheSet();
    refreshTokens.deleteAll();
    users.deleteAll();
  }

  // ============================================================
  // GET
  // ============================================================

  @Test
  void get_givesThePackagesOfTheSet_withItsVersion_andNullWhenNeverSaved() throws Exception {
    JsonNode set = read(getSet(adminBearer));

    assertThat(set.propertyNames()).containsExactlyInAnyOrder("packages", "version", "updatedAt");
    assertThat(set.get("version").asLong()).isZero();
    assertThat(set.get("updatedAt").isNull()).isTrue();
    assertThat(set.get("packages")).hasSize(2);
    JsonNode fourHours = set.get("packages").get(0);
    assertThat(fourHours.propertyNames())
        .containsExactlyInAnyOrder("id", "hours", "kmLimit", "prices");
    assertThat(fourHours.get("id").asString()).isEqualTo(FOUR_HOURS.toString());
    assertThat(fourHours.get("hours").asInt()).isEqualTo(4);
    assertThat(fourHours.get("kmLimit").asInt()).isEqualTo(50);
    assertThat(fourHours.get("prices").get(0).toString())
        .isEqualTo(
            "{\"vehicleType\":\"seat-4\",\"vnd\":800000,\"extraHourVnd\":150000,"
                + "\"extraKmVnd\":8000}");
    assertThat(set.get("packages").get(1).get("prices").toString())
        .isEqualTo(
            "[{\"vehicleType\":\"seat-4\",\"vnd\":1300000,\"extraHourVnd\":null,"
                + "\"extraKmVnd\":null}]");
  }

  @Test
  void get_withoutAnyPackage_givesAnEmptyList() throws Exception {
    emptyTheSet();

    JsonNode set = read(getSet(adminBearer));

    assertThat(set.get("packages").isArray()).isTrue();
    assertThat(set.get("packages").isEmpty()).isTrue();
  }

  // ============================================================
  // PUT: 200
  // ============================================================

  @Test
  @DisplayName("AC19 one save adds, edits and removes packages and sets their order")
  void save_addsEditsRemovesAndReorders() throws Exception {
    JsonNode saved =
        read(
            save(
                0,
                // Thêm, đứng đầu.
                onePackage(
                    10, 150, price("seat-7", 1_900_000, null, 12_000), price("seat-4", 1_500_000)),
                // Sửa: km và giá.
                onePackage(4, 60, price("seat-4", 850_000))));
    // EIGHT_HOURS không có trong request: bị xóa.

    assertThat(packages())
        .containsExactly(
            "10 h, 150 km, seat-4 1500000/-/-, seat-7 1900000/-/12000",
            "4 h, 60 km, seat-4 850000/-/-");
    assertThat(saved).isEqualTo(read(getSet(adminBearer)));
    assertThat(saved.get("packages")).hasSize(2);
    assertThat(saved.get("packages").get(0).get("hours").asInt()).isEqualTo(10);
  }

  @Test
  @DisplayName("AC19 a save with the packages swapped changes their order")
  void save_swappingThePackages_changesTheirOrder() throws Exception {
    read(save(0, eightHours(), fourHours()));

    assertThat(packages()).containsExactly(EIGHT_HOURS_ROW, FOUR_HOURS_ROW);
  }

  @Test
  @DisplayName("AC19 the web reads the saved packages in their order")
  void save_givesTheWebTheNewPackages() throws Exception {
    read(save(0, eightHours(), onePackage(4, 50, price("seat-4", 900_000))));

    JsonNode packages = read(get("/api/v1/hourly-packages")).get("packages");
    assertThat(packages).hasSize(2);
    assertThat(packages.get(0).get("hours").asInt()).isEqualTo(8);
    assertThat(packages.get(1).get("prices").get(0).get("vnd").asInt()).isEqualTo(900_000);
  }

  @Test
  void save_noPackage_removesThemAll() throws Exception {
    JsonNode saved = read(save(0));

    assertThat(packages()).isEmpty();
    assertThat(saved.get("packages").isEmpty()).isTrue();
    assertThat(saved.get("version").asLong()).isEqualTo(1);
  }

  @Test
  void save_thirtyPackages_keepsThemInOrder() throws Exception {
    Object[] thirty =
        Stream.iterate(1, i -> i <= 30, i -> i + 1)
            .map(i -> onePackage(1, i, price("seat-4", 500_000)))
            .toArray();

    JsonNode saved = read(save(0, thirty));

    assertThat(StreamSupport.stream(saved.get("packages").spliterator(), false))
        .extracting(one -> one.get("kmLimit").asInt())
        .isEqualTo(Stream.iterate(1, i -> i <= 30, i -> i + 1).toList());
  }

  @Test
  void save_movesTheVersion_andRecordsWhoAndWhen() throws Exception {
    Instant before = databaseNow();

    JsonNode saved = read(save(0, fourHours()));

    assertThat(saved.get("version").asLong()).isEqualTo(1);
    assertThat(Instant.parse(saved.get("updatedAt").asString())).isBetween(before, databaseNow());
    assertThat(
            jdbc.sql(
                    """
                    SELECT updated_by FROM app.hourly_package_set
                    UNION ALL SELECT created_by FROM app.hourly_packages
                    UNION ALL SELECT updated_by FROM app.hourly_packages
                    """)
                .query(String.class)
                .list())
        .hasSize(3)
        .containsOnly(admin.getId().toString());
  }

  @Test
  void save_thenAnotherWithTheNewVersion_isAccepted() throws Exception {
    long version = read(save(0, fourHours())).get("version").asLong();

    assertThat(read(save(version, eightHours())).get("version").asLong()).isEqualTo(2);
    assertThat(packages()).containsExactly(EIGHT_HOURS_ROW);
  }

  @Test
  void save_asksTheWebToRevalidateTheRoutesTag_once() throws Exception {
    read(save(0, fourHours()));

    verify(webRevalidation, times(1)).revalidate(RevalidationTag.ROUTES);
  }

  @Test
  void save_logsTheAccountAndTheSet_withoutAnyPrice(CapturedOutput output) throws Exception {
    read(save(0, onePackage(4, 50, price("seat-4", 876_000))));

    assertThat(output.getOut().lines().filter(line -> line.contains("Hourly package set")))
        .singleElement()
        .asString()
        .contains("set 1", "version 1", admin.getId().toString())
        .doesNotContain("876000");
  }

  // ============================================================
  // PUT: 400
  // ============================================================

  static Stream<Arguments> wrongPackages() {
    Map<String, Object> right = price("seat-4", 800_000);
    return Stream.of(
        wrong("0 hours", "packages[1].hours", onePackage(0, 50, right)),
        wrong("25 hours", "packages[1].hours", onePackage(25, 50, right)),
        wrong("4.5 hours", "packages[1].hours", onePackage(4.5, 50, right)),
        wrong("no hours", "packages[1].hours", onePackage(null, 50, right)),
        wrong("0 km", "packages[1].kmLimit", onePackage(4, 0, right)),
        wrong("1001 km", "packages[1].kmLimit", onePackage(4, 1001, right)),
        wrong(
            "a price of 999", "packages[1].prices[0].vnd", onePackage(4, 50, price("seat-4", 999))),
        wrong(
            "a price of 1000.5",
            "packages[1].prices[0].vnd",
            onePackage(4, 50, price("seat-4", 1000.5))),
        wrong(
            "an extra hour of 100000001",
            "packages[1].prices[1].extraHourVnd",
            onePackage(4, 50, right, price("seat-7", 1_000_000, 100_000_001, null))),
        wrong(
            "an extra km of 999",
            "packages[1].prices[1].extraKmVnd",
            onePackage(4, 50, right, price("seat-7", 1_000_000, null, 999))),
        wrong("no price", "packages[1].prices", onePackage(4, 50)),
        wrong(
            "an extra price without the package price",
            "packages[1].prices[1].vnd",
            onePackage(4, 50, right, price("seat-7", null, 200_000, null))),
        wrong(
            "a vehicle type twice",
            "packages[1].prices[1].vehicleType",
            onePackage(4, 50, right, right)),
        wrong(
            "an unknown vehicle type",
            "packages[1].prices[0].vehicleType",
            onePackage(4, 50, price("bus", 800_000))));
  }

  @ParameterizedTest(name = "AC19 {0} fails at {1} and saves nothing")
  @MethodSource("wrongPackages")
  void save_withAWrongField_failsAtThatFieldAndSavesNothing(String name, String field, Object wrong)
      throws Exception {
    expectValidationFailedAndNothingSaved(save(0, eightHours(), wrong), field);
  }

  @Test
  @DisplayName("NFR9 31 packages are refused and nothing is saved")
  void save_thirtyOnePackages_failsAtThePackagesAndSavesNothing() throws Exception {
    expectValidationFailedAndNothingSaved(
        save(0, Collections.nCopies(31, fourHours()).toArray()), "packages");
  }

  @Test
  void save_withoutPackagesOrVersion_failsAtBothAndSavesNothing() throws Exception {
    expectValidationFailedAndNothingSaved(saveBody(adminBearer, "{}"), "packages", "version");
  }

  @ParameterizedTest
  @ValueSource(
      strings = {
        "",
        "{\"packages\":[{\"hours\":\"four\",\"kmLimit\":50,\"prices\":[]}],\"version\":0}",
        "{\"packages\":{},\"version\":0}"
      })
  void save_withABodyThatIsNotTheContract_givesABadRequestAndSavesNothing(String body)
      throws Exception {
    List<String> before = snapshot();

    mockMvc
        .perform(saveBody(adminBearer, body))
        .andExpect(status().isBadRequest())
        .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON));

    assertThat(snapshot()).isEqualTo(before);
  }

  // ============================================================
  // PUT: 409, và lỗi giữa chừng
  // ============================================================

  @ParameterizedTest(name = "NFR9 version {0} is not the saved one: 409 and nothing changes")
  @ValueSource(longs = {0, 2})
  void save_withAnotherVersion_givesOptimisticLockConflictAndChangesNothing(long version)
      throws Exception {
    read(save(0, fourHours(), eightHours()));
    reset(webRevalidation);

    expectProblemAndNothingChanged(
        save(version, onePackage(2, 20, price("seat-4", 400_000))),
        409,
        "OPTIMISTIC_LOCK_CONFLICT");
  }

  /** Tab kia commit khi lần lưu này đang chờ khóa: lần lưu này không được xóa gói của tab kia. */
  @Test
  @DisplayName("NFR9 a save racing another one gives 409 and keeps the packages of the other")
  void save_whileAnotherSaveCommits_givesOptimisticLockConflict() throws Exception {
    CompletableFuture<Integer> waiting;
    try (Connection other =
        LockTestSupport.holdRowLock(
            dataSource,
            """
            WITH bumped AS (
              UPDATE app.hourly_package_set SET version = version + 1 WHERE id = 1 RETURNING id
            )
            UPDATE app.hourly_packages k SET km_limit = 77 FROM bumped WHERE k.id = ?
            RETURNING k.id
            """,
            FOUR_HOURS)) {
      waiting = CompletableFuture.supplyAsync(() -> statusOf(save(0, eightHours())));
      LockTestSupport.awaitLockWaiters(jdbcTemplate, 1);
      other.commit();
      assertThat(waiting.get(LockTestSupport.WAIT_SECONDS, TimeUnit.SECONDS)).isEqualTo(409);
    }

    assertThat(packages())
        .containsExactly(FOUR_HOURS_ROW.replace("50 km", "77 km"), EIGHT_HOURS_ROW);
    verify(webRevalidation, never()).revalidate(any(RevalidationTag[].class));
  }

  @Test
  @DisplayName("NFR15 a save failing at its last step changes nothing")
  void save_failingAtItsLastStep_changesNothing() throws Exception {
    doThrow(new IllegalStateException("Simulated failure")).when(queries).packages();

    expectProblemAndNothingChanged(
        save(0, onePackage(2, 20, price("seat-4", 400_000))), 500, "INTERNAL_ERROR");
  }

  // ============================================================
  // 401, 403 (AC18), OpenAPI
  // ============================================================

  @ParameterizedTest(name = "AC18 {0} without a token gives 401 and changes nothing")
  @ValueSource(strings = {"GET", "PUT"})
  void withoutAToken_givesUnauthenticatedAndChangesNothing(String method) throws Exception {
    expectProblemAndNothingChanged(request(method, null), 401, "UNAUTHENTICATED");
  }

  @ParameterizedTest(name = "AC18 {0} without hourly-hire:manage gives 403 and changes nothing")
  @ValueSource(strings = {"GET", "PUT"})
  void withoutThePermission_givesAccessDeniedAndChangesNothing(String method) throws Exception {
    expectProblemAndNothingChanged(request(method, customerBearer), 403, "ACCESS_DENIED");
  }

  @Test
  void apiDocs_declareTheStatusesOfBothOperations() throws Exception {
    JsonNode operations = read(get("/v3/api-docs")).get("paths").get(PATH);

    assertThat(operations.get("get").get("responses").propertyNames())
        .contains("200", "401", "403");
    assertThat(operations.get("put").get("responses").propertyNames())
        .contains("200", "400", "401", "403", "409");
  }

  // ============================================================
  // Helpers: bodies and requests
  // ============================================================

  private static Map<String, Object> fourHours() {
    return onePackage(
        4,
        50,
        price("seat-4", 800_000, 150_000, 8_000),
        price("seat-7", 1_000_000, 200_000, 10_000));
  }

  private static Map<String, Object> eightHours() {
    return onePackage(8, 100, price("seat-4", 1_300_000));
  }

  @SafeVarargs
  private static Map<String, Object> onePackage(
      Number hours, Number kmLimit, Map<String, Object>... prices) {
    Map<String, Object> one = new LinkedHashMap<>();
    one.put("hours", hours);
    one.put("kmLimit", kmLimit);
    one.put("prices", List.of(prices));
    return one;
  }

  private static Map<String, Object> price(String vehicleType, Number vnd) {
    return price(vehicleType, vnd, null, null);
  }

  private static Map<String, Object> price(
      String vehicleType, Number vnd, Number extraHourVnd, Number extraKmVnd) {
    Map<String, Object> price = new LinkedHashMap<>();
    price.put("vehicleType", vehicleType);
    price.put("vnd", vnd);
    price.put("extraHourVnd", extraHourVnd);
    price.put("extraKmVnd", extraKmVnd);
    return price;
  }

  private static Arguments wrong(String name, String field, Map<String, Object> wrong) {
    return Arguments.of(name, field, wrong);
  }

  private MockHttpServletRequestBuilder getSet(String authorization) {
    MockHttpServletRequestBuilder request = get(PATH);
    return authorization == null ? request : request.header("Authorization", authorization);
  }

  private MockHttpServletRequestBuilder save(long version, Object... packages) {
    return saveBody(adminBearer, body(version, packages));
  }

  private String body(long version, Object... packages) {
    return json.writeValueAsString(Map.of("packages", Arrays.asList(packages), "version", version));
  }

  private static MockHttpServletRequestBuilder saveBody(String authorization, String body) {
    MockHttpServletRequestBuilder request =
        put(PATH).contentType(MediaType.APPLICATION_JSON).content(body);
    return authorization == null ? request : request.header("Authorization", authorization);
  }

  /** Một request mà, với quyền hourly-hire:manage, sẽ đọc hay đổi bảng gói. */
  private MockHttpServletRequestBuilder request(String method, String authorization) {
    return "GET".equals(method)
        ? getSet(authorization)
        : saveBody(authorization, body(0, eightHours()));
  }

  private JsonNode read(MockHttpServletRequestBuilder request) throws Exception {
    return json.readTree(
        mockMvc
            .perform(request)
            .andExpect(status().isOk())
            .andReturn()
            .getResponse()
            .getContentAsString());
  }

  private int statusOf(MockHttpServletRequestBuilder request) {
    try {
      return mockMvc.perform(request).andReturn().getResponse().getStatus();
    } catch (Exception e) {
      throw new IllegalStateException(e);
    }
  }

  /** 400 {@code VALIDATION_FAILED} với đúng các ô của {@code fields}, và không gì đổi. */
  private void expectValidationFailedAndNothingSaved(
      MockHttpServletRequestBuilder request, String... fields) throws Exception {
    List<String> before = snapshot();

    String problem =
        mockMvc
            .perform(request)
            .andExpect(status().isBadRequest())
            .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
            .andExpect(jsonPath("$.code").value("VALIDATION_FAILED"))
            .andReturn()
            .getResponse()
            .getContentAsString();

    assertThat(StreamSupport.stream(json.readTree(problem).get("errors").spliterator(), false))
        .extracting(error -> error.get("field").asString())
        .containsExactly(fields);
    assertThat(snapshot()).isEqualTo(before);
    verify(webRevalidation, never()).revalidate(any(RevalidationTag[].class));
  }

  private void expectProblemAndNothingChanged(
      MockHttpServletRequestBuilder request, int status, String code) throws Exception {
    List<String> before = snapshot();

    mockMvc
        .perform(request)
        .andExpect(status().is(status))
        .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
        .andExpect(jsonPath("$.code").value(code));

    assertThat(snapshot()).isEqualTo(before);
    verify(webRevalidation, never()).revalidate(any(RevalidationTag[].class));
  }

  // ============================================================
  // Helpers: data
  // ============================================================

  /** Không gói nào, version 0, chưa lưu lần nào, như V23 để lại; trigger tự đặt updated_at. */
  private void emptyTheSet() {
    inTransaction(
        () -> {
          jdbc.sql("DELETE FROM app.hourly_packages").update();
          jdbc.sql("DELETE FROM app.hourly_package_set").update();
          jdbc.sql("INSERT INTO app.hourly_package_set (id) VALUES (1)").update();
        });
  }

  private void insertPackage(UUID id, int position, int hours, int kmLimit) {
    jdbc.sql(
            """
            INSERT INTO app.hourly_packages (id, position, hours, km_limit)
            VALUES (:id, :position, :hours, :km)
            """)
        .param("id", id)
        .param("position", position)
        .param("hours", hours)
        .param("km", kmLimit)
        .update();
  }

  private void insertPrice(
      UUID packageId, String vehicleType, int vnd, Integer extraHourVnd, Integer extraKmVnd) {
    jdbc.sql(
            """
            INSERT INTO app.hourly_package_prices
                (package_id, vehicle_type, price_vnd, extra_hour_vnd, extra_km_vnd)
            VALUES (:package, :type, :vnd, :hour, :km)
            """)
        .param("package", packageId)
        .param("type", vehicleType)
        .param("vnd", vnd)
        .param("hour", extraHourVnd)
        .param("km", extraKmVnd)
        .update();
  }

  /** Các gói trong DB theo thứ tự, mỗi gói {@code 4 h, 50 km, seat-4 trọn gói/giờ/km, …}. */
  private List<String> packages() {
    return jdbc.sql(
            """
            SELECT concat(k.hours, ' h, ', k.km_limit, ' km', string_agg(
                     concat(', ', p.vehicle_type, ' ', p.price_vnd, '/',
                            coalesce(p.extra_hour_vnd::text, '-'), '/',
                            coalesce(p.extra_km_vnd::text, '-')),
                     '' ORDER BY p.vehicle_type))
            FROM app.hourly_packages k
            LEFT JOIN app.hourly_package_prices p ON p.package_id = k.id
            GROUP BY k.id ORDER BY k.position
            """)
        .query(String.class)
        .list();
  }

  /** Mọi thứ một lần lưu có thể đổi, mỗi dòng một chuỗi, theo thứ tự cố định. */
  private List<String> snapshot() {
    return jdbc.sql(
            """
            SELECT 'package' || k::text AS line FROM app.hourly_packages k
            UNION ALL SELECT 'price' || p::text FROM app.hourly_package_prices p
            UNION ALL SELECT 'set' || s::text FROM app.hourly_package_set s
            ORDER BY line
            """)
        .query(String.class)
        .list();
  }

  private Instant databaseNow() {
    return jdbc.sql("SELECT clock_timestamp()")
        .query((rs, rowNum) -> rs.getObject(1, OffsetDateTime.class).toInstant())
        .single();
  }

  /** Hikari của app tắt auto-commit: câu ghi cần transaction của chính nó để request thấy. */
  private void inTransaction(Runnable writes) {
    new TransactionTemplate(transactionManager).executeWithoutResult(status -> writes.run());
  }
}
