package com.tungph7.learnpostgres.feature.site.integration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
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
import com.tungph7.learnpostgres.feature.site.dto.UpdateBrandInput;
import com.tungph7.learnpostgres.feature.site.service.BrandService;
import com.tungph7.learnpostgres.infrastructure.web.RevalidationTag;
import com.tungph7.learnpostgres.infrastructure.web.WebRevalidationClient;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

/**
 * {@code GET} và {@code PUT /api/v1/admin/brand} end-to-end trên Postgres thật (API Contract
 * "Thương hiệu của admin" của docs/specs/PCAR-152/plan.md; AC26, AC30, NFR7, NFR10): dòng {@code
 * app.site_settings} của V21 và V25, quyền {@code site-settings:manage} của SecurityConfig, token
 * thật. Webhook của web là mock: test kiểm api nhờ web làm mới tag {@code brand} đúng lúc.
 */
@SpringBootTest
@AutoConfigureMockMvc
@ExtendWith(OutputCaptureExtension.class)
class AdminBrandIntegrationTest extends AbstractContainerBaseTest {

  private static final String PATH = "/api/v1/admin/brand";
  private static final String NAME = "Night Lantern";
  private static final String EMAIL = "hello@lanterndrivers.test";

  @Autowired MockMvc mockMvc;
  @Autowired ObjectMapper json;
  @Autowired JdbcClient jdbc;
  @Autowired JdbcTemplate jdbcTemplate;
  @Autowired DataSource dataSource;
  @Autowired PlatformTransactionManager transactionManager;
  @Autowired UserAccountRepository users;
  @Autowired RefreshTokenRepository refreshTokens;
  @Autowired PasswordEncoder passwordEncoder;
  @Autowired TokenService tokenService;
  @Autowired BrandService brands;

  @MockitoBean WebRevalidationClient webRevalidation;

  private UserAccount admin;

  /** Authorization của một quản trị: ADMIN có quyền site-settings:manage của V25. */
  private String adminBearer;

  /** Authorization của một tài khoản CUSTOMER: token hợp lệ, không có quyền đó. */
  private String customerBearer;

  @BeforeEach
  void signIn() {
    admin =
        AuthFixtures.saveUser(
            users, passwordEncoder, "brand.admin@example.com", "long password", "ADMIN");
    adminBearer = "Bearer " + tokenService.issue(admin).accessToken();
    UserAccount customer =
        AuthFixtures.saveUser(
            users, passwordEncoder, "brand.customer@example.com", "long password", "CUSTOMER");
    customerBearer = "Bearer " + tokenService.issue(customer).accessToken();
  }

  @AfterEach
  void restoreTheRowOfTheMigrations() {
    commit("DELETE FROM app.holiday_theme_changes");
    commit(
        """
        UPDATE app.site_settings
        SET brand_name = 'Lantern Drivers', contact_email = NULL, brand_version = 0,
            brand_saved_at = NULL, holiday_theme_code = 'default',
            holiday_theme_changed_at = now(), updated_by = 'system', version = 0
        WHERE id = 1
        """);
    refreshTokens.deleteAll();
    users.deleteAll();
  }

  // ============================================================
  // GET
  // ============================================================

  @Test
  @DisplayName("AC26 the brand nobody saved yet has version 0, no email and no savedAt")
  void get_givesTheBrandOfTheMigrations() throws Exception {
    JsonNode brand = read(getAs(adminBearer));

    assertThat(brand.propertyNames())
        .containsExactlyInAnyOrder("brandName", "email", "version", "savedAt");
    assertThat(brand.get("brandName").asString()).isEqualTo("Lantern Drivers");
    assertThat(brand.get("email").isNull()).isTrue();
    assertThat(brand.get("version").asLong()).isZero();
    assertThat(brand.get("savedAt").isNull()).isTrue();
  }

  // ============================================================
  // PUT: 200
  // ============================================================

  @Test
  @DisplayName("AC26 a save changes the name and the email the web reads")
  void save_changesTheBrandOfTheWeb() throws Exception {
    Instant before = databaseNow();

    JsonNode saved = read(save("  " + NAME + " ", " " + EMAIL + " ", 0));

    assertThat(saved).isEqualTo(read(getAs(adminBearer)));
    assertThat(saved.get("brandName").asString()).isEqualTo(NAME);
    assertThat(saved.get("email").asString()).isEqualTo(EMAIL);
    assertThat(saved.get("version").asLong()).isEqualTo(1);
    assertThat(Instant.parse(saved.get("savedAt").asString())).isBetween(before, databaseNow());
    JsonNode web = webSettings();
    assertThat(web.get("brandName").asString()).isEqualTo(NAME);
    assertThat(web.get("contactInfo").get("email").asString()).isEqualTo(EMAIL);
    assertThat(jdbc.sql("SELECT updated_by FROM app.site_settings").query(String.class).single())
        .isEqualTo(admin.getId().toString());
  }

  @ParameterizedTest(name = "AC26 a save with the email {0} takes it off the web")
  @ValueSource(strings = {"null", "\"\"", "\"  \""})
  void save_withoutAnEmail_removesIt(String email) throws Exception {
    read(save(NAME, EMAIL, 0));

    JsonNode saved =
        read(
            saveBody(
                adminBearer,
                "{\"brandName\":\"%s\",\"email\":%s,\"version\":1}".formatted(NAME, email)));

    assertThat(saved.get("email").isNull()).isTrue();
    assertThat(saved.get("version").asLong()).isEqualTo(2);
    assertThat(webSettings().get("contactInfo").get("email").isNull()).isTrue();
  }

  @Test
  @DisplayName("A save asks the web to revalidate the brand tag, once")
  void save_asksTheWebToRevalidate() throws Exception {
    read(save(NAME, EMAIL, 0));

    verify(webRevalidation, times(1)).revalidate(RevalidationTag.BRAND);
  }

  @Test
  @DisplayName("NFR7 a save keeps the version of the channel form and of the holiday theme")
  void save_keepsTheVersionsOfTheOtherForms() throws Exception {
    Map<String, Object> before = otherVersions();

    read(save(NAME, EMAIL, 0));

    assertThat(otherVersions()).isEqualTo(before);
  }

  @Test
  @DisplayName("NFR7 a holiday theme changed since the form opened gives no 409, and the reverse")
  void save_andTheHolidayTheme_doNotConflict() throws Exception {
    read(selectTheme("christmas"));
    read(save(NAME, EMAIL, 0));
    read(selectTheme("default"));
    JsonNode saved = read(save("Lantern Drivers", null, 1));

    assertThat(saved.get("version").asLong()).isEqualTo(2);
    assertThat(webSettings().get("holidayTheme").asString()).isEqualTo("default");
  }

  @Test
  @DisplayName("NFR10 the log has the account, the action and the version, not the name or email")
  void save_logsNoContent(CapturedOutput output) throws Exception {
    read(save("UNLOGGED brand", "UNLOGGED@lanterndrivers.test", 0));
    mockMvc
        .perform(save("UNLOGGED brand", "UNLOGGED lanterndrivers.test", 1))
        .andExpect(status().isBadRequest());

    assertThat(output.getOut().lines().filter(line -> line.contains("Brand saved")))
        .singleElement()
        .asString()
        .contains("version 1", admin.getId().toString());
    assertThat(output.getAll()).doesNotContain("UNLOGGED");
  }

  // ============================================================
  // PUT: 400
  // ============================================================

  static Stream<Arguments> wrongBrands() {
    return Stream.of(
        Arguments.of("a blank name", " ", EMAIL, List.of("brandName")),
        Arguments.of("no name", null, EMAIL, List.of("brandName")),
        Arguments.of("a name of 61 characters", "a".repeat(61), EMAIL, List.of("brandName")),
        Arguments.of("a malformed email", NAME, "hello", List.of("email")),
        Arguments.of("an email with a space", NAME, "hel lo@brand.test", List.of("email")),
        Arguments.of("an email with ?", NAME, EMAIL + "?bcc=x@y.test", List.of("email")),
        Arguments.of("an email with &", NAME, EMAIL + "&cc=x", List.of("email")),
        Arguments.of("an email with %", NAME, "hello%0A@brand.test", List.of("email")),
        Arguments.of("two emails", NAME, EMAIL + "," + EMAIL, List.of("email")),
        Arguments.of(
            "an email of 255 characters", NAME, "a".repeat(249) + "@b.com", List.of("email")),
        Arguments.of("both wrong", "", "hello@", List.of("brandName", "email")));
  }

  @ParameterizedTest(name = "AC26 {0} fails at {3} and saves nothing")
  @MethodSource("wrongBrands")
  void save_withAWrongField_failsAtThatFieldAndSavesNothing(
      String name, String brandName, String email, List<String> fields) throws Exception {
    JsonNode problem =
        expectProblemAndNothingChanged(save(brandName, email, 0), 400, "VALIDATION_FAILED");

    assertThat(fieldsOf(problem)).isEqualTo(fields);
  }

  @Test
  void save_withoutAVersion_failsAtTheVersionAndSavesNothing() throws Exception {
    JsonNode problem =
        expectProblemAndNothingChanged(
            saveBody(adminBearer, "{\"brandName\":\"" + NAME + "\",\"email\":null}"),
            400,
            "VALIDATION_FAILED");

    assertThat(fieldsOf(problem)).containsExactly("version");
  }

  @ParameterizedTest
  @ValueSource(strings = {"", "[]", "{\"brandName\":{},\"email\":null,\"version\":0}"})
  void save_withABodyThatIsNotTheContract_givesABadRequestAndSavesNothing(String body)
      throws Exception {
    expectProblemAndNothingChanged(saveBody(adminBearer, body), 400, "MALFORMED_REQUEST");
  }

  // ============================================================
  // PUT: 409, rollback
  // ============================================================

  @ParameterizedTest(name = "NFR7 version {0} is not the saved one: 409 and nothing changes")
  @ValueSource(longs = {0, 2})
  void save_withAnotherVersion_givesOptimisticLockConflictAndChangesNothing(long version)
      throws Exception {
    read(save(NAME, EMAIL, 0));
    reset(webRevalidation);

    expectProblemAndNothingChanged(save("Late", null, version), 409, "OPTIMISTIC_LOCK_CONFLICT");
  }

  @Test
  @DisplayName("NFR7 a save racing another one gives 409 and keeps the brand of the other")
  void save_whileAnotherSaveCommits_givesOptimisticLockConflict() throws Exception {
    MockHttpServletRequestBuilder late = save("Late", null, 0);
    CompletableFuture<Integer> waiting;
    try (Connection other =
        LockTestSupport.holdRowLock(
            dataSource,
            "UPDATE app.site_settings SET brand_version = brand_version + 1, brand_name = ?"
                + " WHERE id = 1 RETURNING id",
            NAME)) {
      waiting = CompletableFuture.supplyAsync(() -> statusOf(late));
      LockTestSupport.awaitLockWaiters(jdbcTemplate, 1);
      other.commit();
      assertThat(waiting.get(LockTestSupport.WAIT_SECONDS, TimeUnit.SECONDS)).isEqualTo(409);
    }

    JsonNode brand = read(getAs(adminBearer));
    assertThat(brand.get("brandName").asString()).isEqualTo(NAME);
    assertThat(brand.get("version").asLong()).isEqualTo(1);
    verify(webRevalidation, never()).revalidate(any(RevalidationTag[].class));
  }

  @Test
  void save_rolledBack_neitherSavesNorAsksTheWeb() {
    List<String> before = snapshot();

    new TransactionTemplate(transactionManager)
        .executeWithoutResult(
            status -> {
              brands.save(admin.getId(), new UpdateBrandInput(NAME, EMAIL, 0L));
              status.setRollbackOnly();
            });

    assertThat(snapshot()).isEqualTo(before);
    verify(webRevalidation, never()).revalidate(any(RevalidationTag[].class));
  }

  // ============================================================
  // 401, 403 (AC30), OpenAPI
  // ============================================================

  @Test
  @DisplayName("AC30 GET and PUT without a token give 401 and change nothing")
  void withoutAToken_givesUnauthenticatedAndChangesNothing() throws Exception {
    expectProblemAndNothingChanged(get(PATH), 401, "UNAUTHENTICATED");
    expectProblemAndNothingChanged(saveBody(null, body(NAME, EMAIL, 0)), 401, "UNAUTHENTICATED");
  }

  @Test
  @DisplayName("AC30 GET and PUT without site-settings:manage give 403 and change nothing")
  void withoutThePermission_givesAccessDeniedAndChangesNothing() throws Exception {
    expectProblemAndNothingChanged(getAs(customerBearer), 403, "ACCESS_DENIED");
    expectProblemAndNothingChanged(
        saveBody(customerBearer, body(NAME, EMAIL, 0)), 403, "ACCESS_DENIED");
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
  // Helpers
  // ============================================================

  private static MockHttpServletRequestBuilder getAs(String authorization) {
    return get(PATH).header("Authorization", authorization);
  }

  private MockHttpServletRequestBuilder save(String brandName, String email, long version) {
    return saveBody(adminBearer, body(brandName, email, version));
  }

  private String body(String brandName, String email, long version) {
    Map<String, Object> body = new LinkedHashMap<>();
    body.put("brandName", brandName);
    body.put("email", email);
    body.put("version", version);
    return json.writeValueAsString(body);
  }

  private static MockHttpServletRequestBuilder saveBody(String authorization, String body) {
    MockHttpServletRequestBuilder request =
        put(PATH).contentType(MediaType.APPLICATION_JSON).content(body);
    return authorization == null ? request : request.header("Authorization", authorization);
  }

  private MockHttpServletRequestBuilder selectTheme(String code) {
    return put("/api/v1/site-settings/holiday-theme")
        .header("Authorization", adminBearer)
        .contentType(MediaType.APPLICATION_JSON)
        .content("{\"code\":\"" + code + "\"}");
  }

  private JsonNode webSettings() throws Exception {
    return read(get("/api/v1/site-settings"));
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

  private JsonNode expectProblemAndNothingChanged(
      MockHttpServletRequestBuilder request, int status, String code) throws Exception {
    List<String> before = snapshot();

    String problem =
        mockMvc
            .perform(request)
            .andExpect(status().is(status))
            .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
            .andExpect(jsonPath("$.code").value(code))
            .andReturn()
            .getResponse()
            .getContentAsString(StandardCharsets.UTF_8);

    assertThat(snapshot()).isEqualTo(before);
    verify(webRevalidation, never()).revalidate(any(RevalidationTag[].class));
    return json.readTree(problem);
  }

  private static List<String> fieldsOf(JsonNode problem) {
    return StreamSupport.stream(problem.get("errors").spliterator(), false)
        .map(error -> error.get("field").asString())
        .toList();
  }

  /** Mọi cột của cài đặt site và cài đặt liên hệ, mỗi dòng một chuỗi. */
  private List<String> snapshot() {
    return jdbc.sql(
            """
            SELECT s::text FROM app.site_settings s
            UNION ALL SELECT c::text FROM app.contact_settings c
            """)
        .query(String.class)
        .list();
  }

  /** {@code version} của theme dịp lễ và của form kênh. */
  private Map<String, Object> otherVersions() {
    return jdbc.sql(
            """
            SELECT s.version AS theme, c.version AS channels, c.saved_at
            FROM app.site_settings s
            JOIN app.contact_settings c ON c.id = s.id
            """)
        .query()
        .singleRow();
  }

  private Instant databaseNow() {
    return jdbc.sql("SELECT clock_timestamp()")
        .query((rs, rowNum) -> rs.getObject(1, OffsetDateTime.class).toInstant())
        .single();
  }

  /** Hikari của app tắt auto-commit: câu ghi cần transaction của chính nó để request thấy. */
  private void commit(String sql) {
    new TransactionTemplate(transactionManager)
        .executeWithoutResult(status -> jdbc.sql(sql).update());
  }
}
