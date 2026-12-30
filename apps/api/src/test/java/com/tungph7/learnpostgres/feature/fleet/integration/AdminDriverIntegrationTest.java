package com.tungph7.learnpostgres.feature.fleet.integration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.reset;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.nio.charset.StandardCharsets;
import java.sql.Connection;
import java.time.Instant;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.util.Arrays;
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
import org.junit.jupiter.params.provider.EnumSource;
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
import org.springframework.mock.web.MockHttpServletResponse;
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
import com.tungph7.learnpostgres.feature.fleet.domain.MissingToShow;
import com.tungph7.learnpostgres.feature.fleet.repository.DriverRepository;
import com.tungph7.learnpostgres.infrastructure.web.RevalidationTag;
import com.tungph7.learnpostgres.infrastructure.web.WebRevalidationClient;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

/**
 * {@code /api/v1/admin/drivers} end-to-end trên Postgres thật (API Contract "Tài xế của admin" của
 * docs/specs/PCAR-154/plan.md; AC14, AC15, AC16, AC17, AC20, AC22, NFR7, NFR10, NFR12, NFR13):
 * quyền {@code fleet:manage} của SecurityConfig, token thật. Webhook của web là mock: test kiểm api
 * nhờ web làm mới tag {@code fleet} đúng lúc.
 *
 * <p>Trước mỗi test có hai tài xế: Demo An đang hiện, đủ mọi điều kiện, đồng ý từ {@link
 * #CONSENTED_ON}; và Demo Bình đang ẩn, chỉ có tên gọi. Tên chỉ là "Demo …".
 */
@SpringBootTest
@AutoConfigureMockMvc
@ExtendWith(OutputCaptureExtension.class)
class AdminDriverIntegrationTest extends AbstractContainerBaseTest {

  private static final String PATH = "/api/v1/admin/drivers";
  private static final List<String> LOCALES = List.of("en", "vi", "ko", "zh", "ja", "fr");
  private static final String CONSENTED_ON = "2026-03-01";

  /** Demo An, đang hiện, và Demo Bình, đang ẩn. */
  private static final UUID AN = UUID.fromString("01970000-0000-7000-8000-0000000c1001");

  private static final UUID BINH = UUID.fromString("01970000-0000-7000-8000-0000000c1002");

  /** Ảnh của Demo An, ảnh vừa tải lên, và một id không ai tải lên. */
  private static final UUID CURRENT = UUID.fromString("01970000-0000-7000-8000-0000000c0001");

  private static final UUID UPLOADED = UUID.fromString("01970000-0000-7000-8000-0000000c0002");
  private static final UUID UNKNOWN = UUID.fromString("01970000-0000-7000-8000-0000000c0009");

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
  @MockitoSpyBean DriverRepository repository;

  private UserAccount admin;

  /** Authorization của một quản trị: ADMIN có quyền fleet:manage của V28. */
  private String adminBearer;

  /** Authorization của một tài khoản CUSTOMER: token hợp lệ, không có quyền đó. */
  private String customerBearer;

  @BeforeEach
  void signInAndAddTwoDrivers() {
    admin =
        AuthFixtures.saveUser(
            users, passwordEncoder, "driver.admin@example.com", "long password", "ADMIN");
    adminBearer = "Bearer " + tokenService.issue(admin).accessToken();
    UserAccount customer =
        AuthFixtures.saveUser(
            users, passwordEncoder, "driver.customer@example.com", "long password", "CUSTOMER");
    customerBearer = "Bearer " + tokenService.issue(customer).accessToken();

    inTransaction(
        () -> {
          insertPhoto(CURRENT);
          insertPhoto(UPLOADED);
          jdbc.sql(
                  """
                  INSERT INTO app.drivers (id, first_name, driving_since, home_place, languages,
                                           photo_id, consented_on, is_visible, position, version,
                                           saved_at)
                  VALUES (:an, 'Demo An', 2012, 'hue', '{en,vi}', :photo, :consentedOn::date, true,
                          1, 3, '2026-03-02T03:04:05Z'),
                         (:binh, 'Demo Bình', NULL, NULL, '{}', NULL, NULL, false,
                          2, 1, '2026-03-03T03:04:05Z')
                  """)
              .param("an", AN)
              .param("binh", BINH)
              .param("photo", CURRENT)
              .param("consentedOn", CONSENTED_ON)
              .update();
          jdbc.sql(
                  """
                  INSERT INTO app.driver_translations (driver_id, locale, highlight, introduction)
                  VALUES (:an, 'en', 'Demo highlight', 'Demo introduction'),
                         (:an, 'vi', 'Câu demo', NULL)
                  """)
              .param("an", AN)
              .update();
        });
  }

  @AfterEach
  void removeDriversPhotosAndAccounts() {
    inTransaction(
        () -> {
          jdbc.sql("DELETE FROM app.drivers").update();
          jdbc.sql("DELETE FROM app.driver_photos").update();
        });
    refreshTokens.deleteAll();
    users.deleteAll();
  }

  // ============================================================
  // GET
  // ============================================================

  @Test
  @DisplayName("AC14 the list gives every driver, with exactly the fields of the contract")
  void list_givesTheDriversOfTheContract() throws Exception {
    assertThat(read(getAs(PATH)))
        .isEqualTo(
            json.readTree(
                """
                {
                  "drivers": [
                    {
                      "id": "01970000-0000-7000-8000-0000000c1001",
                      "firstName": "Demo An",
                      "photo": {
                        "id": "01970000-0000-7000-8000-0000000c0001",
                        "key": "%s",
                        "width": 800,
                        "height": 1000
                      },
                      "drivingSince": 2012,
                      "homePlace": "hue",
                      "languages": ["en", "vi"],
                      "consentedOn": "2026-03-01",
                      "isVisible": true,
                      "translations": {
                        "en": {
                          "highlight": "Demo highlight", "introduction": "Demo introduction"
                        },
                        "vi": { "highlight": "Câu demo", "introduction": null },
                        "ko": { "highlight": null, "introduction": null },
                        "zh": { "highlight": null, "introduction": null },
                        "ja": { "highlight": null, "introduction": null },
                        "fr": { "highlight": null, "introduction": null }
                      },
                      "missingToShow": [],
                      "version": 3,
                      "savedAt": "2026-03-02T03:04:05Z"
                    },
                    {
                      "id": "01970000-0000-7000-8000-0000000c1002",
                      "firstName": "Demo Bình",
                      "photo": null,
                      "drivingSince": null,
                      "homePlace": null,
                      "languages": [],
                      "consentedOn": null,
                      "isVisible": false,
                      "translations": {
                        "en": { "highlight": null, "introduction": null },
                        "vi": { "highlight": null, "introduction": null },
                        "ko": { "highlight": null, "introduction": null },
                        "zh": { "highlight": null, "introduction": null },
                        "ja": { "highlight": null, "introduction": null },
                        "fr": { "highlight": null, "introduction": null }
                      },
                      "missingToShow": [
                        "consent", "photo", "drivingSince", "homePlace", "languages", "highlight",
                        "introduction"
                      ],
                      "version": 1,
                      "savedAt": "2026-03-03T03:04:05Z"
                    }
                  ]
                }
                """
                    .formatted(keyOf(CURRENT))));
  }

  @Test
  @DisplayName("AC14 the list follows the position; the texts follow the languages of the site")
  void list_followsThePositions() throws Exception {
    inTransaction(
        () -> jdbc.sql("UPDATE app.drivers SET position = 9 WHERE id = ?").param(AN).update());

    JsonNode drivers = read(getAs(PATH)).get("drivers");

    assertThat(drivers.findValuesAsString("firstName")).containsExactly("Demo Bình", "Demo An");
    assertThat(drivers.get(1).get("translations").propertyNames())
        .containsExactlyElementsOf(LOCALES);
  }

  @Test
  @DisplayName("Without a driver the list is empty")
  void list_withoutDrivers_isEmpty() throws Exception {
    inTransaction(() -> jdbc.sql("DELETE FROM app.drivers").update());

    assertThat(read(getAs(PATH))).isEqualTo(json.readTree("{\"drivers\": []}"));
  }

  @Test
  @DisplayName("One driver is the one of the list")
  void get_givesTheDriverOfTheList() throws Exception {
    JsonNode list = read(getAs(PATH)).get("drivers");

    assertThat(read(getAs(PATH + "/" + AN))).isEqualTo(list.get(0));
    assertThat(read(getAs(PATH + "/" + BINH))).isEqualTo(list.get(1));
  }

  @ParameterizedTest(name = "{0} of an unknown driver gives 404 and changes nothing")
  @ValueSource(strings = {"GET", "PUT"})
  void anUnknownDriver_isNotFound(String method) throws Exception {
    expectProblemAndNothingChanged(
        "GET".equals(method) ? getAs(PATH + "/" + UNKNOWN) : save(UNKNOWN, an()),
        404,
        "RESOURCE_NOT_FOUND");
  }

  // ============================================================
  // POST
  // ============================================================

  @Test
  @DisplayName("AC14 a new driver with only a name goes last, hidden, and says what is missing")
  void create_withOnlyAName_goesLast() throws Exception {
    Instant before = databaseNow();
    Map<String, Object> body = hidden("  Demo Chi ");

    MockHttpServletResponse response =
        mockMvc.perform(create(body)).andExpect(status().isCreated()).andReturn().getResponse();
    JsonNode created = json.readTree(response.getContentAsString(StandardCharsets.UTF_8));

    String path = PATH + "/" + created.get("id").asString();
    assertThat(response.getHeader("Location")).isEqualTo(path);
    assertThat(read(getAs(path))).isEqualTo(created);
    assertThat(created.get("firstName").asString()).isEqualTo("Demo Chi");
    assertThat(created.get("isVisible").asBoolean()).isFalse();
    assertThat(created.get("missingToShow").size()).isEqualTo(MissingToShow.values().length);
    // Không phải 0: 0 nghĩa là chưa ai lưu, và seed của Development sửa dòng như vậy.
    assertThat(created.get("version").asLong()).isEqualTo(1);
    assertThat(Instant.parse(created.get("savedAt").asString())).isBetween(before, databaseNow());
    assertThat(read(getAs(PATH)).get("drivers").findValuesAsString("firstName"))
        .containsExactly("Demo An", "Demo Bình", "Demo Chi");
    assertThat(savedBy()).contains("Demo Chi " + admin.getId() + " " + admin.getId());
    verify(webRevalidation, times(1)).revalidate(RevalidationTag.FLEET);
  }

  @Test
  @DisplayName("The first driver of all takes the first place")
  void create_theFirstDriver() throws Exception {
    inTransaction(() -> jdbc.sql("DELETE FROM app.drivers").update());

    mockMvc.perform(create(hidden("Demo Chi"))).andExpect(status().isCreated());

    assertThat(positions()).containsExactly("Demo Chi 1");
  }

  @Test
  @DisplayName("AC15 a new driver with every condition is on the web at once, with its photo")
  void create_visible_isOnTheWeb() throws Exception {
    Map<String, Object> body = an();
    body.remove("version");
    body.put("firstName", "Demo Chi");
    body.put("photoId", UPLOADED);

    JsonNode created =
        json.readTree(
            mockMvc
                .perform(create(body))
                .andExpect(status().isCreated())
                .andReturn()
                .getResponse()
                .getContentAsString(StandardCharsets.UTF_8));

    assertThat(created.get("consentedOn").asString()).isEqualTo(todayInVietnam());
    assertThat(created.get("missingToShow").size()).isZero();
    assertThat(namesOnTheWeb()).containsExactly("Demo An", "Demo Chi");
    expectPublicPhoto(UPLOADED, 200);
  }

  @Test
  @DisplayName("Two drivers added at the same time take two places")
  void create_twoAtTheSameTime_takeTwoPlaces() throws Exception {
    MockHttpServletRequestBuilder one = create(hidden("Demo Chi"));
    MockHttpServletRequestBuilder two = create(hidden("Demo Dung"));
    try (Connection gate =
        LockTestSupport.holdRowLock(
            dataSource, "SELECT pg_advisory_xact_lock('app.drivers'::regclass::oid::bigint)")) {
      CompletableFuture<Integer> first = CompletableFuture.supplyAsync(() -> statusOf(one));
      CompletableFuture<Integer> second = CompletableFuture.supplyAsync(() -> statusOf(two));
      LockTestSupport.awaitLockWaiters(jdbcTemplate, 2);
      gate.commit();
      assertThat(first.get(LockTestSupport.WAIT_SECONDS, TimeUnit.SECONDS)).isEqualTo(201);
      assertThat(second.get(LockTestSupport.WAIT_SECONDS, TimeUnit.SECONDS)).isEqualTo(201);
    }

    assertThat(positions()).hasSize(4).last().asString().endsWith(" 4");
  }

  // ============================================================
  // PUT: 200
  // ============================================================

  @Test
  @DisplayName("AC15 a save of every field reaches the web, and the version moves")
  void save_changesWhatTheWebReads() throws Exception {
    Instant before = databaseNow();
    Map<String, Object> body = an();
    body.put("firstName", "Demo Em");
    body.put("photoId", UPLOADED);
    body.put("drivingSince", 1999);
    body.put("homePlace", "da-nang");
    body.put("languages", List.of("fr", "ko", "en"));
    body.put(
        "translations",
        texts(
            Map.of(
                "en", text("New highlight", "New introduction"),
                "fr", text(null, "Ligne une.\nLigne deux."))));

    JsonNode saved = read(save(AN, body));

    assertThat(saved).isEqualTo(read(getAs(PATH + "/" + AN)));
    assertThat(saved.get("version").asLong()).isEqualTo(4);
    assertThat(Instant.parse(saved.get("savedAt").asString())).isBetween(before, databaseNow());
    assertThat(saved.get("translations").get("vi").get("highlight").isNull()).isTrue();
    assertThat(read(get("/api/v1/drivers").param("locale", "fr")).get("drivers").get(0))
        .isEqualTo(
            json.readTree(
                """
                {
                  "id": "01970000-0000-7000-8000-0000000c1001",
                  "firstName": "Demo Em",
                  "photo": { "key": "%s", "width": 800, "height": 1000 },
                  "languages": ["en", "ko", "fr"],
                  "drivingSince": 1999,
                  "homePlace": "da-nang",
                  "highlight": { "text": "New highlight", "locale": "en" },
                  "introduction": { "text": "Ligne une.\\nLigne deux.", "locale": "fr" }
                }
                """
                    .formatted(keyOf(UPLOADED))));
    assertThat(positions()).containsExactly("Demo Em 1", "Demo Bình 2");
    verify(webRevalidation, times(1)).revalidate(RevalidationTag.FLEET);
  }

  @Test
  @DisplayName("A save changes nothing of the other driver, and keeps who saved")
  void save_keepsTheOtherDriver() throws Exception {
    JsonNode other = read(getAs(PATH + "/" + BINH));

    read(save(AN, an()));

    assertThat(read(getAs(PATH + "/" + BINH))).isEqualTo(other);
    assertThat(savedBy())
        .containsExactly("Demo An system " + admin.getId(), "Demo Bình system system");
  }

  // ---- ngày đồng ý (AC15, NFR7) ------------------------------------------------------

  @Test
  @DisplayName("AC15 the date of the consent stays, goes with the mark, and comes back as today")
  void save_keepsRemovesAndRenewsTheConsent() throws Exception {
    Map<String, Object> body = an();
    body.put("firstName", "Demo Em");
    assertThat(read(save(AN, body)).get("consentedOn").asString()).isEqualTo(CONSENTED_ON);

    body.put("hasConsent", false);
    body.put("isVisible", false);
    body.put("version", 4);
    JsonNode without = read(save(AN, body));
    assertThat(without.get("consentedOn").isNull()).isTrue();
    assertThat(without.get("missingToShow")).isEqualTo(json.readTree("[\"consent\"]"));

    body.put("hasConsent", true);
    body.put("version", 5);
    assertThat(read(save(AN, body)).get("consentedOn").asString()).isEqualTo(todayInVietnam());
  }

  @Test
  @DisplayName("AC15 a date sent by the request is ignored, and so are the other read-only fields")
  void save_ignoresTheReadOnlyFields() throws Exception {
    Map<String, Object> body = an();
    body.put("consentedOn", "2020-01-01");
    body.put("savedAt", "2020-01-01T00:00:00Z");
    body.put("missingToShow", List.of("photo"));
    body.put("position", 9);
    JsonNode kept = read(save(AN, body));
    assertThat(kept.get("consentedOn").asString()).isEqualTo(CONSENTED_ON);
    assertThat(kept.get("missingToShow").size()).isZero();

    Map<String, Object> binh = hidden("Demo Bình");
    binh.put("version", 1);
    binh.put("consentedOn", "2020-01-01");
    assertThat(read(save(BINH, binh)).get("consentedOn").isNull()).isTrue();

    binh.put("version", 2);
    binh.put("hasConsent", true);
    assertThat(read(save(BINH, binh)).get("consentedOn").asString()).isEqualTo(todayInVietnam());
    assertThat(positions()).containsExactly("Demo An 1", "Demo Bình 2");
  }

  // ---- ẩn, rút đồng ý, gỡ (AC17, AC22) -----------------------------------------------

  @ParameterizedTest(
      name = "AC17 hidden with hasConsent {0}, the driver and the photo leave the web")
  @ValueSource(booleans = {true, false})
  void save_hidden_leavesTheWebAtOnce(boolean hasConsent) throws Exception {
    expectPublicPhoto(CURRENT, 200);
    Map<String, Object> body = an();
    body.put("isVisible", false);
    body.put("hasConsent", hasConsent);

    read(save(AN, body));

    assertThat(namesOnTheWeb()).isEmpty();
    expectPublicPhoto(CURRENT, 404);
    verify(webRevalidation, times(1)).revalidate(RevalidationTag.FLEET);

    // Bật lại thì ảnh hiện lại, không phải tải lên lần nữa (NFR9).
    body.put("isVisible", true);
    body.put("hasConsent", true);
    body.put("version", 4);
    read(save(AN, body));
    assertThat(namesOnTheWeb()).containsExactly("Demo An");
    expectPublicPhoto(CURRENT, 200);
  }

  @Test
  @DisplayName("AC22 a driver without a consent can be emptied: no photo or text stays in the DB")
  void save_emptied_leavesNothingInTheDatabase() throws Exception {
    Map<String, Object> body = hidden("Demo cũ");
    body.put("version", 3);

    JsonNode saved = read(save(AN, body));

    assertThat(saved.get("firstName").asString()).isEqualTo("Demo cũ");
    assertThat(saved.get("photo").isNull()).isTrue();
    assertThat(saved.get("translations").findValuesAsString("introduction")).containsOnly("");
    assertThat(photos()).containsExactly(UPLOADED);
    assertThat(jdbc.sql("SELECT count(*) FROM app.driver_translations").query(Long.class).single())
        .isZero();
    assertThat(snapshot()).noneMatch(line -> line.contains("Demo An") || line.contains("Câu demo"));
    expectPublicPhoto(CURRENT, 404);
    for (String size : List.of("small", "large")) {
      mockMvc
          .perform(getAs("/api/v1/admin/driver-photos/%s-%s.jpg".formatted(keyOf(CURRENT), size)))
          .andExpect(status().isNotFound());
    }
  }

  @Test
  @DisplayName("NFR13 a replaced photo is gone with that save, and its link gives 404")
  void save_withANewPhoto_deletesTheOldOne() throws Exception {
    Map<String, Object> body = an();
    body.put("photoId", UPLOADED);

    assertThat(read(save(AN, body)).get("photo").get("id").asString())
        .isEqualTo(UPLOADED.toString());

    assertThat(photos()).containsExactly(UPLOADED);
    expectPublicPhoto(CURRENT, 404);
    expectPublicPhoto(UPLOADED, 200);
  }

  // ============================================================
  // 400
  // ============================================================

  static Stream<Arguments> wrongFields() {
    return Stream.of(
        wrong("no name", "firstName", " ", "firstName"),
        wrong("a name of 41 characters", "firstName", "a".repeat(41), "firstName"),
        wrong("a name with a digit", "firstName", "Demo 7", "firstName"),
        wrong("a start in 1959", "drivingSince", 1959, "drivingSince"),
        wrong("a start in this year", "drivingSince", yearInVietnam(), "drivingSince"),
        wrong("a start in half a year", "drivingSince", 2012.5, "drivingSince"),
        wrong("an unknown place", "homePlace", "sai-gon", "homePlace"),
        wrong("an unknown language", "languages", List.of("de"), "languages"),
        wrong("no languages", "languages", null, "languages"),
        wrong("no mark for the consent", "hasConsent", null, "hasConsent"),
        wrong("no switch", "isVisible", null, "isVisible"),
        wrong("no translations", "translations", null, "translations"),
        wrongText("a highlight of 141 characters", "vi", text("a".repeat(141), null), "highlight"),
        wrongText("an introduction of 601", "vi", text(null, "a".repeat(601)), "introduction"),
        wrongText("a phone number", "ko", text("0900 000 000", null), "highlight"),
        wrongText("a full-width phone number", "ja", text(null, "０９００　０００　０００"), "introduction"),
        wrongText("a NUL character", "fr", text(null, "Demo\u0000"), "introduction"),
        wrong("a photo nobody uploaded", "photoId", UNKNOWN, "photoId"));
  }

  @ParameterizedTest(name = "AC16 {0} fails at {3} and saves nothing")
  @MethodSource("wrongFields")
  void aWrongField_failsAtItAndSavesNothing(String name, String key, Object value, String field)
      throws Exception {
    Map<String, Object> body = hidden("Demo An");
    body.put(key, value);

    expectValidationFailedAndNothingSaved(create(body), field);
    body.put("version", 3);
    expectValidationFailedAndNothingSaved(save(AN, body), field);
  }

  @Test
  @DisplayName("NFR9 the photo of another driver cannot be taken")
  void thePhotoOfAnotherDriver_failsAtThePhoto() throws Exception {
    Map<String, Object> body = hidden("Demo Bình");
    body.put("photoId", CURRENT);

    expectValidationFailedAndNothingSaved(create(body), "photoId");
    body.put("version", 1);
    expectValidationFailedAndNothingSaved(save(BINH, body), "photoId");
  }

  @Test
  @DisplayName("AC16 every wrong field in one answer, the photo too, and no text comes back")
  void severalWrongFields_failTogetherWithoutTheText() throws Exception {
    Map<String, Object> body = an();
    body.put("photoId", UNKNOWN);
    body.put("firstName", "UNSAIDNAME 7");
    body.put("drivingSince", 1950);
    body.put(
        "translations",
        texts(Map.of("en", text("UNSAIDTEXT 0900 000 000", "UNSAIDTEXT".repeat(61)))));
    body.put("version", null);

    String problem =
        expectValidationFailedAndNothingSaved(
            save(AN, body),
            "firstName",
            "drivingSince",
            "translations.en.highlight",
            "translations.en.introduction",
            "version",
            "photoId");

    assertThat(problem).doesNotContain("UNSAID");
  }

  @ParameterizedTest(name = "AC15 shown without {0}: 400 at its field, and nothing is saved")
  @EnumSource(MissingToShow.class)
  void shownWithoutACondition_failsAndSavesNothing(MissingToShow missing) throws Exception {
    Map<String, Object> body = an();
    body.put("firstName", "Demo Em");
    body.put("photoId", UPLOADED);
    switch (missing) {
      case CONSENT -> body.put("hasConsent", false);
      case PHOTO -> body.put("photoId", null);
      case DRIVING_SINCE -> body.put("drivingSince", null);
      case HOME_PLACE -> body.put("homePlace", null);
      case LANGUAGES -> body.put("languages", List.of());
      case HIGHLIGHT -> body.put("translations", texts(Map.of("en", text(null, "Demo"))));
      case INTRODUCTION -> body.put("translations", texts(Map.of("en", text("Demo", " "))));
    }

    expectValidationFailedAndNothingSaved(create(body), missing.field());
    expectValidationFailedAndNothingSaved(save(AN, body), missing.field());
  }

  @Test
  @DisplayName("AC16 a wrong field with a new photo leaves the photo free for the next save")
  void aWrongField_doesNotTakeTheNewPhoto() throws Exception {
    Map<String, Object> body = an();
    body.put("photoId", UPLOADED);
    body.put("firstName", "Demo 7");
    expectValidationFailedAndNothingSaved(save(AN, body), "firstName");

    body.put("firstName", "Demo An");

    assertThat(read(save(AN, body)).get("photo").get("id").asString())
        .isEqualTo(UPLOADED.toString());
  }

  @ParameterizedTest
  @ValueSource(
      strings = {
        "",
        "null",
        "{\"firstName\": UNREADABLE}",
        "{\"photoId\":\"UNREADABLE\"}",
        "{\"drivingSince\":\"UNREADABLE\"}",
        "{\"hasConsent\":\"UNREADABLE\"}",
        "{\"translations\":{\"en\":\"UNREADABLE\"}}"
      })
  @DisplayName("NFR10 a body that is not the contract gives 400, and its text is not in the log")
  void aBodyThatIsNotTheContract_givesABadRequest(String body, CapturedOutput output)
      throws Exception {
    expectProblemAndNothingChanged(
        withBody(post(PATH), adminBearer, body), 400, "MALFORMED_REQUEST");
    expectProblemAndNothingChanged(
        withBody(put(PATH + "/" + AN), adminBearer, body), 400, "MALFORMED_REQUEST");

    assertThat(output.getAll()).contains("Malformed request body").doesNotContain("UNREADABLE");
  }

  // ============================================================
  // 409, và lỗi giữa chừng
  // ============================================================

  @ParameterizedTest(name = "NFR7 version {0} is not the saved one: 409 and nothing changes")
  @ValueSource(longs = {2, 4})
  void save_withAnotherVersion_givesOptimisticLockConflictAndChangesNothing(long version)
      throws Exception {
    Map<String, Object> late = an();
    late.put("version", version);
    late.put("photoId", UPLOADED);

    expectProblemAndNothingChanged(save(AN, late), 409, "OPTIMISTIC_LOCK_CONFLICT");
  }

  @Test
  @DisplayName("NFR7 a tab left open cannot show a driver that another tab hid and emptied")
  void save_fromATabLeftOpen_givesOptimisticLockConflict() throws Exception {
    Map<String, Object> first = hidden("Demo cũ");
    first.put("version", 3);
    read(save(AN, first));
    reset(webRevalidation);

    // Ảnh của tab cũ đã bị xóa: vẫn là 409, không phải lỗi ở ô ảnh.
    expectProblemAndNothingChanged(save(AN, an()), 409, "OPTIMISTIC_LOCK_CONFLICT");
  }

  @Test
  @DisplayName("NFR7 a save racing another one gives 409 and keeps the driver of the other")
  void save_whileAnotherSaveCommits_givesOptimisticLockConflict() throws Exception {
    Map<String, Object> body = an();
    body.put("firstName", "Demo Late");
    MockHttpServletRequestBuilder late = save(AN, body);
    try (Connection other =
        LockTestSupport.holdRowLock(
            dataSource,
            "UPDATE app.drivers SET version = version + 1 WHERE id = ? RETURNING id",
            AN)) {
      CompletableFuture<Integer> waiting = CompletableFuture.supplyAsync(() -> statusOf(late));
      LockTestSupport.awaitLockWaiters(jdbcTemplate, 1);
      other.commit();
      assertThat(waiting.get(LockTestSupport.WAIT_SECONDS, TimeUnit.SECONDS)).isEqualTo(409);
    }

    JsonNode kept = read(getAs(PATH + "/" + AN));
    assertThat(kept.get("version").asLong()).isEqualTo(4);
    assertThat(kept.get("firstName").asString()).isEqualTo("Demo An");
    verify(webRevalidation, never()).revalidate(any(RevalidationTag[].class));
  }

  @Test
  @DisplayName("NFR9 two saves with the same new photo: the second fails at the photo")
  void save_whileAnotherDriverTakesThePhoto_failsAtThePhoto() throws Exception {
    Map<String, Object> body = hidden("Demo Bình");
    body.put("version", 1);
    body.put("photoId", UPLOADED);
    MockHttpServletRequestBuilder late = save(BINH, body);
    try (Connection other =
        LockTestSupport.holdRowLock(
            dataSource,
            "UPDATE app.drivers SET photo_id = ? WHERE id = ? RETURNING id",
            UPLOADED,
            AN)) {
      CompletableFuture<Integer> waiting = CompletableFuture.supplyAsync(() -> statusOf(late));
      LockTestSupport.awaitLockWaiters(jdbcTemplate, 1);
      other.commit();
      assertThat(waiting.get(LockTestSupport.WAIT_SECONDS, TimeUnit.SECONDS)).isEqualTo(400);
    }

    assertThat(read(getAs(PATH + "/" + BINH)).get("photo").isNull()).isTrue();
  }

  @Test
  @DisplayName("NFR12 a save failing at its last step changes nothing, the photos too")
  void save_failingAtItsLastStep_changesNothing() throws Exception {
    doThrow(new IllegalStateException("Simulated failure")).when(repository).find(any());
    Map<String, Object> body = an();
    body.put("photoId", UPLOADED);

    expectProblemAndNothingChanged(save(AN, body), 500, "INTERNAL_ERROR");
    body.put("photoId", null);
    body.put("isVisible", false);
    expectProblemAndNothingChanged(create(body), 500, "INTERNAL_ERROR");
  }

  // ============================================================
  // Log (NFR10), quyền (AC20), không có DELETE (AC22)
  // ============================================================

  @Test
  @DisplayName("NFR10 the log has the account, the action and the id, and no text of the form")
  void save_logsNoContent(CapturedOutput output) throws Exception {
    Map<String, Object> body = hidden("UNLOGGEDNAME");
    body.put("translations", texts(Map.of("vi", text("UNLOGGEDTEXT", "UNLOGGEDTEXT"))));
    String created =
        mockMvc
            .perform(create(body))
            .andExpect(status().isCreated())
            .andReturn()
            .getResponse()
            .getContentAsString(StandardCharsets.UTF_8);
    body.put("version", 1);
    read(save(BINH, body));
    mockMvc.perform(save(BINH, body)).andExpect(status().isConflict());
    body.put("firstName", "UNLOGGEDNAME 7");
    mockMvc.perform(save(BINH, body)).andExpect(status().isBadRequest());

    String id = json.readTree(created).get("id").asString();
    // Tài khoản là của riêng test này; output có cả log của các test trước.
    assertThat(
            output
                .getOut()
                .lines()
                .filter(
                    line -> line.contains("Driver ") && line.contains(admin.getId().toString())))
        .satisfiesExactly(
            line -> assertThat(line).contains("Driver " + id + " added by " + admin.getId()),
            line -> assertThat(line).contains("Driver " + BINH + " saved by " + admin.getId()));
    assertThat(output.getAll()).doesNotContain("UNLOGGED");
  }

  static Stream<Arguments> everyOperation() {
    return Stream.of(
        Arguments.of("GET", PATH),
        Arguments.of("POST", PATH),
        Arguments.of("GET", PATH + "/" + AN),
        Arguments.of("PUT", PATH + "/" + AN));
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

  @Test
  @DisplayName("AC22 a driver cannot be deleted")
  void delete_isNotSupported() throws Exception {
    expectProblemAndNothingChanged(
        delete(PATH + "/" + AN).header("Authorization", adminBearer), 405, "METHOD_NOT_SUPPORTED");
  }

  // ============================================================
  // Helpers: bodies and requests
  // ============================================================

  /** Một lần lưu Demo An như form gửi lại đúng cái nó đọc trước mỗi test. */
  private static Map<String, Object> an() {
    Map<String, Object> body = new LinkedHashMap<>();
    body.put("firstName", "Demo An");
    body.put("photoId", CURRENT);
    body.put("drivingSince", 2012);
    body.put("homePlace", "hue");
    body.put("languages", List.of("en", "vi"));
    body.put("hasConsent", true);
    body.put("isVisible", true);
    body.put(
        "translations",
        texts(
            Map.of(
                "en", text("Demo highlight", "Demo introduction"), "vi", text("Câu demo", null))));
    body.put("version", 3);
    return body;
  }

  /** Form của một tài xế đang ẩn, không đồng ý, chỉ có tên gọi; chưa có {@code version}. */
  private static Map<String, Object> hidden(String firstName) {
    Map<String, Object> body = new LinkedHashMap<>();
    body.put("firstName", firstName);
    body.put("photoId", null);
    body.put("drivingSince", null);
    body.put("homePlace", null);
    body.put("languages", List.of());
    body.put("hasConsent", false);
    body.put("isVisible", false);
    body.put("translations", texts(Map.of()));
    return body;
  }

  /** Đủ 6 ngôn ngữ; ngôn ngữ không có trong {@code some} thì hai ô trống. */
  private static Map<String, Object> texts(Map<String, Map<String, String>> some) {
    Map<String, Object> texts = new LinkedHashMap<>();
    LOCALES.forEach(locale -> texts.put(locale, some.getOrDefault(locale, text(null, null))));
    return texts;
  }

  private static Map<String, String> text(String highlight, String introduction) {
    Map<String, String> text = new LinkedHashMap<>();
    text.put("highlight", highlight);
    text.put("introduction", introduction);
    return text;
  }

  private static Arguments wrong(String name, String key, Object value, String field) {
    return Arguments.of(name, key, value, field);
  }

  private static Arguments wrongText(
      String name, String locale, Map<String, String> text, String field) {
    return Arguments.of(
        name, "translations", texts(Map.of(locale, text)), "translations." + locale + "." + field);
  }

  private MockHttpServletRequestBuilder getAs(String path) {
    return get(path).header("Authorization", adminBearer);
  }

  private MockHttpServletRequestBuilder create(Map<String, Object> body) {
    return withBody(post(PATH), adminBearer, json.writeValueAsString(body));
  }

  private MockHttpServletRequestBuilder save(UUID driver, Map<String, Object> body) {
    return withBody(put(PATH + "/" + driver), adminBearer, json.writeValueAsString(body));
  }

  private static MockHttpServletRequestBuilder withBody(
      MockHttpServletRequestBuilder request, String authorization, String body) {
    request.contentType(MediaType.APPLICATION_JSON).content(body);
    return authorization == null ? request : request.header("Authorization", authorization);
  }

  /** Một request mà, với quyền fleet:manage, sẽ đọc hay đổi dữ liệu. */
  private MockHttpServletRequestBuilder request(String method, String path, String authorization) {
    if ("GET".equals(method)) {
      MockHttpServletRequestBuilder request = get(path);
      return authorization == null ? request : request.header("Authorization", authorization);
    }
    Map<String, Object> body = "PUT".equals(method) ? an() : hidden("Demo Chi");
    return withBody(
        "PUT".equals(method) ? put(path) : post(path),
        authorization,
        json.writeValueAsString(body));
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

  private List<String> namesOnTheWeb() throws Exception {
    return read(get("/api/v1/drivers").param("locale", "en")).findValuesAsString("firstName");
  }

  private void expectPublicPhoto(UUID photo, int status) throws Exception {
    for (String size : List.of("small", "large")) {
      mockMvc
          .perform(get("/api/v1/driver-photos/%s-%s.jpg".formatted(keyOf(photo), size)))
          .andExpect(status().is(status));
    }
  }

  /**
   * 400 {@code VALIDATION_FAILED} với đúng các ô của {@code fields}, và không gì đổi.
   *
   * @return body của lỗi
   */
  private String expectValidationFailedAndNothingSaved(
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
        .containsExactlyInAnyOrder(fields);
    assertThat(snapshot()).isEqualTo(before);
    verify(webRevalidation, never()).revalidate(any(RevalidationTag[].class));
    return problem;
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
            SELECT 'driver' || d::text AS line FROM app.drivers d
            UNION ALL SELECT 'text' || t::text FROM app.driver_translations t
            UNION ALL SELECT 'photo' || p.id FROM app.driver_photos p
            ORDER BY line
            """)
        .query(String.class)
        .list();
  }

  private List<UUID> photos() {
    return jdbc.sql("SELECT id FROM app.driver_photos").query(UUID.class).list();
  }

  private List<String> positions() {
    return jdbc.sql("SELECT first_name || ' ' || position FROM app.drivers ORDER BY position")
        .query(String.class)
        .list();
  }

  private List<String> savedBy() {
    return jdbc.sql(
            """
            SELECT first_name || ' ' || created_by || ' ' || updated_by
            FROM app.drivers ORDER BY position
            """)
        .query(String.class)
        .list();
  }

  private void insertPhoto(UUID id) {
    byte[] bytes = new byte[8];
    Arrays.fill(bytes, (byte) 1);
    jdbc.sql(
            """
            INSERT INTO app.driver_photos (id, photo_key, large, small, width, height)
            VALUES (:id, :photoKey, :bytes, :bytes, 800, 1000)
            """)
        .param("id", id)
        .param("photoKey", keyOf(id))
        .param("bytes", bytes)
        .update();
  }

  private static String keyOf(UUID photo) {
    return photo.toString().replace("-", "");
  }

  private static LocalDate nowInVietnam() {
    return LocalDate.now(ZoneId.of("Asia/Ho_Chi_Minh"));
  }

  private static String todayInVietnam() {
    return nowInVietnam().toString();
  }

  private static int yearInVietnam() {
    return nowInVietnam().getYear();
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
