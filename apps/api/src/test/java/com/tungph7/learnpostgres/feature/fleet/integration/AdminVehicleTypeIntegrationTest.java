package com.tungph7.learnpostgres.feature.fleet.integration;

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

import java.nio.charset.StandardCharsets;
import java.sql.Connection;
import java.time.Instant;
import java.time.OffsetDateTime;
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
import com.tungph7.learnpostgres.feature.fleet.repository.VehicleTypeRepository;
import com.tungph7.learnpostgres.infrastructure.web.RevalidationTag;
import com.tungph7.learnpostgres.infrastructure.web.WebRevalidationClient;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

/**
 * {@code GET} và {@code PUT /api/v1/admin/vehicle-types} end-to-end trên Postgres thật (API
 * Contract "Loại xe của admin" của docs/specs/PCAR-154/plan.md; AC12, AC13, AC20, NFR7, NFR12):
 * quyền {@code fleet:manage} của SecurityConfig, token thật. Webhook của web là mock: test kiểm api
 * nhờ web làm mới tag {@code fleet} đúng lúc.
 *
 * <p>Mỗi test lưu thật, nên sau nó hai loại xe trở lại như V28 để lại: chưa ai lưu. Trước mỗi test,
 * xe 4 chỗ có ảnh, mẫu xe en và vi, hành lý và một tiện nghi; xe 7 chỗ trống.
 */
@SpringBootTest
@AutoConfigureMockMvc
@ExtendWith(OutputCaptureExtension.class)
class AdminVehicleTypeIntegrationTest extends AbstractContainerBaseTest {

  private static final String PATH = "/api/v1/admin/vehicle-types";
  private static final List<String> LOCALES = List.of("en", "vi", "ko", "zh", "ja", "fr");
  private static final String ENGLISH = "Demo Sedan or similar";

  /** Ảnh đang gắn ở xe 4 chỗ, ảnh vừa tải lên, và ảnh đang gắn ở chỗ khác. */
  private static final UUID CURRENT = UUID.fromString("01970000-0000-7000-8000-0000000b0001");

  private static final UUID UPLOADED = UUID.fromString("01970000-0000-7000-8000-0000000b0002");
  private static final UUID ATTACHED_ELSEWHERE =
      UUID.fromString("01970000-0000-7000-8000-0000000b0003");
  private static final UUID UNKNOWN = UUID.fromString("01970000-0000-7000-8000-0000000b0004");
  private static final List<UUID> IMAGES = List.of(CURRENT, UPLOADED, ATTACHED_ELSEWHERE);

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
  @MockitoSpyBean VehicleTypeRepository repository;

  private UserAccount admin;

  /** Authorization của một quản trị: ADMIN có quyền fleet:manage của V28. */
  private String adminBearer;

  /** Authorization của một tài khoản CUSTOMER: token hợp lệ, không có quyền đó. */
  private String customerBearer;

  @BeforeEach
  void signInAndFillTheSmallCar() {
    admin =
        AuthFixtures.saveUser(
            users, passwordEncoder, "fleet.admin@example.com", "long password", "ADMIN");
    adminBearer = "Bearer " + tokenService.issue(admin).accessToken();
    UserAccount customer =
        AuthFixtures.saveUser(
            users, passwordEncoder, "fleet.customer@example.com", "long password", "CUSTOMER");
    customerBearer = "Bearer " + tokenService.issue(customer).accessToken();

    inTransaction(
        () -> {
          insertImage(CURRENT, true);
          insertImage(UPLOADED, false);
          insertImage(ATTACHED_ELSEWHERE, true);
          jdbc.sql(
                  """
                  UPDATE app.vehicle_types
                  SET image_id = ?, large_suitcases = 2, small_bags = 1, amenities = '{wifi}'
                  WHERE code = 'seat-4'
                  """)
              .param(CURRENT)
              .update();
          jdbc.sql(
                  """
                  INSERT INTO app.vehicle_type_translations (vehicle_type, locale, model)
                  VALUES ('seat-4', 'en', 'Demo Sedan or similar'),
                         ('seat-4', 'vi', 'Demo Sedan hoặc tương đương')
                  """)
              .update();
        });
  }

  @AfterEach
  void emptyTheVehicleTypesAndSignOut() {
    inTransaction(
        () -> {
          jdbc.sql("DELETE FROM app.vehicle_type_translations").update();
          jdbc.sql(
                  """
                  UPDATE app.vehicle_types
                  SET image_id = NULL, large_suitcases = NULL, small_bags = NULL, amenities = '{}',
                      version = 0, saved_at = NULL, updated_by = 'system'
                  """)
              .update();
          jdbc.sql("DELETE FROM app.images WHERE id IN (:ids)").param("ids", IMAGES).update();
        });
    refreshTokens.deleteAll();
    users.deleteAll();
  }

  // ============================================================
  // GET
  // ============================================================

  @Test
  @DisplayName("AC12 the list gives the two vehicle types, with exactly the fields of the contract")
  void list_givesTheTwoVehicleTypesOfTheContract() throws Exception {
    assertThat(read(getAs(PATH)))
        .isEqualTo(
            json.readTree(
                """
                {
                  "vehicleTypes": [
                    {
                      "code": "seat-4",
                      "seats": 4,
                      "passengers": 3,
                      "image": {
                        "id": "01970000-0000-7000-8000-0000000b0001",
                        "key": "%s",
                        "width": 1280,
                        "height": 720
                      },
                      "models": {
                        "en": "Demo Sedan or similar",
                        "vi": "Demo Sedan hoặc tương đương",
                        "ko": null, "zh": null, "ja": null, "fr": null
                      },
                      "largeSuitcases": 2,
                      "smallBags": 1,
                      "amenities": ["wifi"],
                      "version": 0,
                      "savedAt": null
                    },
                    {
                      "code": "seat-7",
                      "seats": 7,
                      "passengers": 6,
                      "image": null,
                      "models": {
                        "en": null, "vi": null, "ko": null, "zh": null, "ja": null, "fr": null
                      },
                      "largeSuitcases": null,
                      "smallBags": null,
                      "amenities": [],
                      "version": 0,
                      "savedAt": null
                    }
                  ]
                }
                """
                    .formatted(CURRENT.toString().replace("-", ""))));
  }

  @Test
  @DisplayName("AC12 the list follows the position of the vehicle types; models that of the site")
  void list_followsThePositions() throws Exception {
    inTransaction(() -> movePosition("seat-4", 10));
    try {
      JsonNode types = read(getAs(PATH)).get("vehicleTypes");

      assertThat(types.findValuesAsString("code")).containsExactly("seat-7", "seat-4");
      assertThat(types.get(0).get("models").propertyNames()).containsExactlyElementsOf(LOCALES);
    } finally {
      inTransaction(() -> movePosition("seat-4", -10));
    }
  }

  @Test
  @DisplayName("One vehicle type is the one of the list")
  void get_givesTheVehicleTypeOfTheList() throws Exception {
    JsonNode list = read(getAs(PATH)).get("vehicleTypes");

    assertThat(read(getAs(PATH + "/seat-4"))).isEqualTo(list.get(0));
    assertThat(read(getAs(PATH + "/seat-7"))).isEqualTo(list.get(1));
  }

  @ParameterizedTest(name = "{0} {1} gives 404 and changes nothing")
  @MethodSource("unknownCodes")
  void anUnknownCode_isNotFound(String method, String code) throws Exception {
    expectProblemAndNothingChanged(
        "GET".equals(method) ? getAs(PATH + "/" + code) : save(code, body()),
        404,
        "RESOURCE_NOT_FOUND");
  }

  static Stream<Arguments> unknownCodes() {
    return Stream.of("GET", "PUT")
        .flatMap(method -> Stream.of("seat-9", "SEAT-4").map(code -> Arguments.of(method, code)));
  }

  // ============================================================
  // PUT: 200
  // ============================================================

  @Test
  @DisplayName(
      "AC12 a save of the image, the French model, the bags and an amenity reaches the web")
  void save_changesWhatTheWebReads() throws Exception {
    Instant before = databaseNow();
    Map<String, Object> body = body();
    body.put("imageId", UPLOADED);
    body.put("models", models(ENGLISH, "fr", " Demo Sedan ou similaire "));
    body.put("largeSuitcases", 9);
    body.put("smallBags", 0);
    body.put("amenities", List.of("child-seat", "air-conditioning"));

    JsonNode saved = read(save("seat-4", body));

    assertThat(saved).isEqualTo(read(getAs(PATH + "/seat-4")));
    assertThat(saved.get("version").asLong()).isEqualTo(1);
    assertThat(Instant.parse(saved.get("savedAt").asString())).isBetween(before, databaseNow());
    assertThat(saved.get("models").get("vi").isNull()).isTrue();
    JsonNode web =
        read(get("/api/v1/vehicle-types").param("locale", "fr")).get("vehicleTypes").get(0);
    assertThat(web)
        .isEqualTo(
            json.readTree(
                """
                {
                  "code": "seat-4",
                  "seats": 4,
                  "passengers": 3,
                  "image": { "key": "%s", "width": 1280, "height": 720 },
                  "model": { "text": "Demo Sedan ou similaire", "locale": "fr" },
                  "largeSuitcases": 9,
                  "smallBags": 0,
                  "amenities": ["air-conditioning", "child-seat"]
                }
                """
                    .formatted(UPLOADED.toString().replace("-", ""))));
    assertThat(isSet(UPLOADED, "attached_at")).isTrue();
    assertThat(isSet(CURRENT, "retired_at")).isTrue();
  }

  @Test
  @DisplayName("A save with the current image keeps it, and one with null removes it")
  void save_keepsOrRemovesTheImage() throws Exception {
    assertThat(read(save("seat-4", body())).get("image").get("id").asString())
        .isEqualTo(CURRENT.toString());
    assertThat(isSet(CURRENT, "retired_at")).isFalse();

    Map<String, Object> without = body();
    without.put("imageId", null);
    without.put("version", 1);
    assertThat(read(save("seat-4", without)).get("image").isNull()).isTrue();
    assertThat(isSet(CURRENT, "retired_at")).isTrue();
  }

  @Test
  @DisplayName("The seats, the passengers, the code and the date sent are ignored")
  void save_ignoresTheReadOnlyFields() throws Exception {
    Map<String, Object> body = body();
    body.put("code", "seat-7");
    body.put("seats", 9);
    body.put("passengers", 8);
    body.put("savedAt", "2020-01-01T00:00:00Z");

    JsonNode saved = read(save("seat-4", body));

    assertThat(saved.get("code").asString()).isEqualTo("seat-4");
    assertThat(saved.get("seats").asInt()).isEqualTo(4);
    assertThat(saved.get("passengers").asInt()).isEqualTo(3);
    assertThat(Instant.parse(saved.get("savedAt").asString()))
        .isAfter(Instant.parse("2021-01-01T00:00:00Z"));
  }

  @Test
  @DisplayName("A save changes nothing of the other vehicle type, and keeps who saved")
  void save_keepsTheOtherVehicleType() throws Exception {
    JsonNode other = read(getAs(PATH + "/seat-7"));

    read(save("seat-4", body()));

    assertThat(read(getAs(PATH + "/seat-7"))).isEqualTo(other);
    assertThat(
            jdbc.sql("SELECT code || ' ' || updated_by FROM app.vehicle_types ORDER BY position")
                .query(String.class)
                .list())
        .containsExactly("seat-4 " + admin.getId(), "seat-7 system");
  }

  @Test
  @DisplayName("NFR4 a save asks the web to revalidate the fleet tag, once")
  void save_asksTheWebToRevalidate() throws Exception {
    read(save("seat-4", body()));

    verify(webRevalidation, times(1)).revalidate(RevalidationTag.FLEET);
  }

  @Test
  @DisplayName("NFR10 the log has the account and the code, and no text of the form")
  void save_logsNoContent(CapturedOutput output) throws Exception {
    Map<String, Object> body = body();
    body.put("models", models("UNLOGGEDMODEL"));

    read(save("seat-4", body));
    body.put("version", 1);
    body.put("models", models("UNLOGGEDMODEL".repeat(10)));
    mockMvc.perform(save("seat-4", body)).andExpect(status().isBadRequest());

    assertThat(output.getOut().lines().filter(line -> line.contains("Vehicle type")))
        .singleElement()
        .asString()
        .contains("seat-4", admin.getId().toString());
    assertThat(output.getAll()).doesNotContain("UNLOGGED");
  }

  // ============================================================
  // PUT: 400
  // ============================================================

  static Stream<Arguments> wrongFields() {
    return Stream.of(
        wrong("no English model", "models", models(null, "fr", "Demo"), "models.en"),
        wrong("a blank English model", "models", models("  "), "models.en"),
        wrong("an English model of 121 characters", "models", models("a".repeat(121)), "models.en"),
        wrong(
            "a French model of 121 characters",
            "models",
            models(ENGLISH, "fr", "a".repeat(121)),
            "models.fr"),
        wrong("a NUL character", "models", models("Demo\u0000"), "models.en"),
        wrong("no models", "models", null, "models"),
        wrong("-1 large suitcases", "largeSuitcases", -1, "largeSuitcases"),
        wrong("10 large suitcases", "largeSuitcases", 10, "largeSuitcases"),
        wrong("2.5 large suitcases", "largeSuitcases", 2.5, "largeSuitcases"),
        wrong("no number of large suitcases", "largeSuitcases", null, "largeSuitcases"),
        wrong("10 small bags", "smallBags", 10, "smallBags"),
        wrong("0.5 small bags", "smallBags", 0.5, "smallBags"),
        wrong("no number of small bags", "smallBags", null, "smallBags"),
        wrong("an unknown amenity", "amenities", List.of("sauna"), "amenities"),
        wrong("an amenity twice", "amenities", List.of("wifi", "wifi"), "amenities"),
        wrong("an image of another place", "imageId", ATTACHED_ELSEWHERE, "imageId"),
        wrong("an image nobody uploaded", "imageId", UNKNOWN, "imageId"),
        wrong("no version", "version", null, "version"));
  }

  @ParameterizedTest(name = "AC13 {0} fails at {3} and saves nothing")
  @MethodSource("wrongFields")
  void save_withAWrongField_failsAtItAndSavesNothing(
      String name, String key, Object value, String field) throws Exception {
    Map<String, Object> body = body();
    body.put(key, value);

    expectValidationFailedAndNothingSaved(save("seat-4", body), field);
  }

  @Test
  @DisplayName("AC13 every wrong field in one answer, the image too, and nothing is saved")
  void save_withSeveralWrongFields_failsAtEachOfThem() throws Exception {
    Map<String, Object> body = body();
    body.put("imageId", UNKNOWN);
    body.put("models", models(null));
    body.put("largeSuitcases", 10);
    body.put("smallBags", -1);
    body.put("amenities", List.of("sauna"));

    expectValidationFailedAndNothingSaved(
        save("seat-4", body), "models.en", "largeSuitcases", "smallBags", "amenities", "imageId");
  }

  @Test
  @DisplayName("AC13 a wrong field with a new image leaves the image free for the next save")
  void save_withAWrongField_doesNotTakeTheNewImage() throws Exception {
    Map<String, Object> body = body();
    body.put("imageId", UPLOADED);
    body.put("smallBags", 10);
    expectValidationFailedAndNothingSaved(save("seat-4", body), "smallBags");

    body.put("smallBags", 1);

    assertThat(read(save("seat-4", body)).get("image").get("id").asString())
        .isEqualTo(UPLOADED.toString());
  }

  @ParameterizedTest
  @ValueSource(
      strings = {
        "",
        "null",
        "{\"imageId\":\"not-an-id\"}",
        "{\"models\":[]}",
        "{\"largeSuitcases\":\"two\"}",
        "{\"amenities\":\"wifi\"}"
      })
  void save_withABodyThatIsNotTheContract_givesABadRequestAndSavesNothing(String body)
      throws Exception {
    expectProblemAndNothingChanged(saveBody("seat-4", adminBearer, body), 400, "MALFORMED_REQUEST");
  }

  // ============================================================
  // PUT: 409, và lỗi giữa chừng
  // ============================================================

  @ParameterizedTest(name = "NFR7 version {0} is not the saved one: 409 and nothing changes")
  @ValueSource(longs = {0, 2})
  void save_withAnotherVersion_givesOptimisticLockConflictAndChangesNothing(long version)
      throws Exception {
    read(save("seat-4", body()));
    reset(webRevalidation);
    Map<String, Object> late = body();
    late.put("version", version);
    late.put("imageId", UPLOADED);

    expectProblemAndNothingChanged(save("seat-4", late), 409, "OPTIMISTIC_LOCK_CONFLICT");
  }

  @Test
  @DisplayName(
      "NFR7 a tab left open with the image another tab replaced gets 409, not a wrong image")
  void save_withTheOldImageAndVersion_givesOptimisticLockConflict() throws Exception {
    Map<String, Object> first = body();
    first.put("imageId", UPLOADED);
    read(save("seat-4", first));
    reset(webRevalidation);

    expectProblemAndNothingChanged(save("seat-4", body()), 409, "OPTIMISTIC_LOCK_CONFLICT");
  }

  @Test
  @DisplayName("NFR7 a save racing another one gives 409 and keeps the vehicle type of the other")
  void save_whileAnotherSaveCommits_givesOptimisticLockConflict() throws Exception {
    Map<String, Object> body = body();
    body.put("models", models("Late"));
    MockHttpServletRequestBuilder late = save("seat-4", body);
    try (Connection other =
        LockTestSupport.holdRowLock(
            dataSource,
            "UPDATE app.vehicle_types SET version = version + 1 WHERE code = ? RETURNING code",
            "seat-4")) {
      CompletableFuture<Integer> waiting = CompletableFuture.supplyAsync(() -> statusOf(late));
      LockTestSupport.awaitLockWaiters(jdbcTemplate, 1);
      other.commit();
      assertThat(waiting.get(LockTestSupport.WAIT_SECONDS, TimeUnit.SECONDS)).isEqualTo(409);
    }

    JsonNode kept = read(getAs(PATH + "/seat-4"));
    assertThat(kept.get("version").asLong()).isEqualTo(1);
    assertThat(kept.get("models").get("en").asString()).isEqualTo(ENGLISH);
    verify(webRevalidation, never()).revalidate(any(RevalidationTag[].class));
  }

  @Test
  @DisplayName("NFR12 a save failing at its last step changes nothing, the images too")
  void save_failingAtItsLastStep_changesNothing() throws Exception {
    doThrow(new IllegalStateException("Simulated failure")).when(repository).find("seat-4");
    Map<String, Object> body = body();
    body.put("imageId", UPLOADED);
    body.put("models", models("New"));

    expectProblemAndNothingChanged(save("seat-4", body), 500, "INTERNAL_ERROR");
  }

  // ============================================================
  // 401, 403 (AC20)
  // ============================================================

  static Stream<Arguments> everyOperation() {
    return Stream.of(
        Arguments.of("GET", PATH),
        Arguments.of("GET", PATH + "/seat-4"),
        Arguments.of("PUT", PATH + "/seat-4"));
  }

  @ParameterizedTest(name = "AC20 {0} {1} without a token gives 401 and changes nothing")
  @MethodSource("everyOperation")
  void withoutAToken_givesUnauthenticatedAndChangesNothing(String method, String path)
      throws Exception {
    expectProblemAndNothingChanged(request(method, path, null), 401, "UNAUTHENTICATED");
  }

  @ParameterizedTest(name = "AC20 {0} {1} without fleet:manage gives 403 and changes nothing")
  @MethodSource("everyOperation")
  void withoutThePermission_givesAccessDeniedAndChangesNothing(String method, String path)
      throws Exception {
    expectProblemAndNothingChanged(request(method, path, customerBearer), 403, "ACCESS_DENIED");
  }

  // ============================================================
  // Helpers: bodies and requests
  // ============================================================

  /** Một lần lưu xe 4 chỗ như form gửi lại đúng cái nó đọc trước mỗi test. */
  private static Map<String, Object> body() {
    Map<String, Object> body = new LinkedHashMap<>();
    body.put("imageId", CURRENT);
    body.put("models", models(ENGLISH, "vi", "Demo Sedan hoặc tương đương"));
    body.put("largeSuitcases", 2);
    body.put("smallBags", 1);
    body.put("amenities", List.of("wifi"));
    body.put("version", 0);
    return body;
  }

  /** Đủ 6 ngôn ngữ: tiếng Anh, rồi {@code ngôn ngữ, mẫu xe…}; ngôn ngữ còn lại là {@code null}. */
  private static Map<String, String> models(String english, String... others) {
    Map<String, String> models = new LinkedHashMap<>();
    LOCALES.forEach(locale -> models.put(locale, null));
    models.put("en", english);
    for (int i = 0; i < others.length; i += 2) {
      models.put(others[i], others[i + 1]);
    }
    return models;
  }

  private static Arguments wrong(String name, String key, Object value, String field) {
    return Arguments.of(name, key, value, field);
  }

  private MockHttpServletRequestBuilder getAs(String path) {
    return get(path).header("Authorization", adminBearer);
  }

  private MockHttpServletRequestBuilder save(String code, Map<String, Object> body) {
    return saveBody(code, adminBearer, json.writeValueAsString(body));
  }

  private static MockHttpServletRequestBuilder saveBody(
      String code, String authorization, String body) {
    MockHttpServletRequestBuilder request =
        put(PATH + "/" + code).contentType(MediaType.APPLICATION_JSON).content(body);
    return authorization == null ? request : request.header("Authorization", authorization);
  }

  /** Một request mà, với quyền fleet:manage, sẽ đọc hay đổi xe 4 chỗ. */
  private MockHttpServletRequestBuilder request(String method, String path, String authorization) {
    if ("PUT".equals(method)) {
      return saveBody("seat-4", authorization, json.writeValueAsString(body()));
    }
    MockHttpServletRequestBuilder request = get(path);
    return authorization == null ? request : request.header("Authorization", authorization);
  }

  private JsonNode read(MockHttpServletRequestBuilder request) throws Exception {
    return json.readTree(
        mockMvc
            .perform(request)
            .andExpect(status().isOk())
            .andReturn()
            .getResponse()
            .getContentAsString(StandardCharsets.UTF_8));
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
            .getContentAsString(StandardCharsets.UTF_8);

    assertThat(
            StreamSupport.stream(json.readTree(problem).get("errors").spliterator(), false)
                .map(error -> error.get("field").asString()))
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

  /** Mọi thứ một lần lưu có thể đổi, mỗi dòng một chuỗi, theo thứ tự cố định. */
  private List<String> snapshot() {
    return jdbc.sql(
            """
            SELECT 'type' || v::text AS line FROM app.vehicle_types v
            UNION ALL SELECT 'model' || t::text FROM app.vehicle_type_translations t
            UNION ALL SELECT 'image' || i::text FROM app.images i
            ORDER BY line
            """)
        .query(String.class)
        .list();
  }

  private void movePosition(String code, int by) {
    jdbc.sql("UPDATE app.vehicle_types SET position = position + ? WHERE code = ?")
        .params(by, code)
        .update();
  }

  private void insertImage(UUID id, boolean attached) {
    jdbc.sql(
            """
            INSERT INTO app.images
                (id, storage_key, content_type, width, height, byte_size, attached_at)
            VALUES (:id, replace(cast(:id AS text), '-', ''), 'image/jpeg', 1280, 720, 1000,
                    CASE WHEN :attached THEN now() END)
            """)
        .param("id", id)
        .param("attached", attached)
        .update();
  }

  private boolean isSet(UUID image, String column) {
    return jdbc.sql("SELECT " + column + " IS NOT NULL FROM app.images WHERE id = ?")
        .param(image)
        .query(Boolean.class)
        .single();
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
