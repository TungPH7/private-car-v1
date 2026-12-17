package com.tungph7.learnpostgres.feature.exchangerate.integration;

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

import java.time.Instant;
import java.time.OffsetDateTime;
import java.util.stream.Stream;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.MethodSource;
import org.junit.jupiter.params.provider.ValueSource;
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
import com.tungph7.learnpostgres.feature.exchangerate.service.ExchangeRateService;
import com.tungph7.learnpostgres.infrastructure.web.RevalidationTag;
import com.tungph7.learnpostgres.infrastructure.web.WebRevalidationClient;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

/**
 * {@code GET} và {@code PUT /api/v1/admin/exchange-rate} end-to-end trên Postgres thật (API
 * Contract "Tỷ giá" của docs/specs/PCAR-52/plan.md; AC44, AC45, NFR10): dòng duy nhất của {@code
 * app.usd_exchange_rate} (V22), quyền {@code exchange-rate:manage} của SecurityConfig, token thật
 * và hình JSON của {@code ExchangeRate}. Webhook của web là mock: test kiểm api nhờ web làm mới tag
 * {@code routes} đúng lúc.
 *
 * <p>Mỗi test bắt đầu với tỷ giá 26.000 ở {@code version} 3, và trả dòng về {@code NULL} như V22
 * sau test.
 */
@SpringBootTest
@AutoConfigureMockMvc
class ExchangeRateIntegrationTest extends AbstractContainerBaseTest {

  private static final String PATH = "/api/v1/admin/exchange-rate";

  private static final int RATE = 26_000;
  private static final long VERSION = 3;

  @Autowired MockMvc mockMvc;
  @Autowired ObjectMapper json;
  @Autowired JdbcClient jdbc;
  @Autowired PlatformTransactionManager transactionManager;
  @Autowired UserAccountRepository users;
  @Autowired RefreshTokenRepository refreshTokens;
  @Autowired PasswordEncoder passwordEncoder;
  @Autowired TokenService tokenService;
  @Autowired ExchangeRateService exchangeRates;

  @MockitoBean WebRevalidationClient webRevalidation;

  private UserAccount admin;

  /** Authorization của một quản trị: ADMIN có quyền exchange-rate:manage của V22. */
  private String adminBearer;

  /**
   * Authorization của một tài khoản CUSTOMER: token hợp lệ, không có quyền exchange-rate:manage.
   */
  private String customerBearer;

  @BeforeEach
  void signInAndSetTheRate() {
    admin =
        AuthFixtures.saveUser(
            users, passwordEncoder, "rate.admin@example.com", "long password", "ADMIN");
    adminBearer = "Bearer " + tokenService.issue(admin).accessToken();
    UserAccount customer =
        AuthFixtures.saveUser(
            users, passwordEncoder, "rate.customer@example.com", "long password", "CUSTOMER");
    customerBearer = "Bearer " + tokenService.issue(customer).accessToken();

    inTransaction(
        () ->
            jdbc.sql(
                    """
                    UPDATE app.usd_exchange_rate
                    SET vnd_per_usd = :rate, version = :version, updated_by = 'system'
                    WHERE id = 1
                    """)
                .param("rate", RATE)
                .param("version", VERSION)
                .update());
  }

  @AfterEach
  void clearTheRateAndSignOut() {
    inTransaction(
        () ->
            jdbc.sql(
                    """
                    UPDATE app.usd_exchange_rate
                    SET vnd_per_usd = NULL, version = 0, updated_by = 'system'
                    WHERE id = 1
                    """)
                .update());
    refreshTokens.deleteAll();
    users.deleteAll();
  }

  // ============================================================
  // GET
  // ============================================================

  @Test
  void get_givesTheRateWithItsVersionAndTimeOfTheContract() throws Exception {
    JsonNode body = read(withAuthorization(get(PATH), adminBearer));

    assertThat(body.propertyNames()).containsExactlyInAnyOrder("vndPerUsd", "version", "updatedAt");
    assertThat(body.get("vndPerUsd").isInt()).isTrue();
    assertThat(body.get("vndPerUsd").asInt()).isEqualTo(RATE);
    assertThat(body.get("version").asLong()).isEqualTo(VERSION);
    assertThat(Instant.parse(body.get("updatedAt").asString())).isEqualTo(updatedAt());
  }

  @Test
  void get_withoutARate_givesNull() throws Exception {
    inTransaction(
        () ->
            jdbc.sql("UPDATE app.usd_exchange_rate SET vnd_per_usd = NULL WHERE id = 1").update());

    JsonNode body = read(withAuthorization(get(PATH), adminBearer));

    assertThat(body.has("vndPerUsd")).isTrue();
    assertThat(body.get("vndPerUsd").isNull()).isTrue();
  }

  @Test
  void get_answersAsJsonThatNoCacheKeeps() throws Exception {
    mockMvc
        .perform(withAuthorization(get(PATH), adminBearer))
        .andExpect(status().isOk())
        .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_JSON))
        .andExpect(
            result ->
                assertThat(result.getResponse().getHeader("Cache-Control")).contains("no-store"));
  }

  // ============================================================
  // PUT: 200
  // ============================================================

  @Test
  void put_savesTheRateAndGivesTheNewVersion() throws Exception {
    JsonNode body = read(save(adminBearer, "27000", VERSION));

    assertThat(body.propertyNames()).containsExactlyInAnyOrder("vndPerUsd", "version", "updatedAt");
    assertThat(body.get("vndPerUsd").asInt()).isEqualTo(27_000);
    assertThat(body.get("version").asLong()).isEqualTo(VERSION + 1);
    assertThat(Instant.parse(body.get("updatedAt").asString())).isEqualTo(updatedAt());
    assertThat(rate()).isEqualTo(27_000);
    assertThat(version()).isEqualTo(VERSION + 1);
  }

  @Test
  void put_givesWhatTheNextGetGives() throws Exception {
    JsonNode saved = read(save(adminBearer, "27000", VERSION));

    assertThat(read(withAuthorization(get(PATH), adminBearer))).isEqualTo(saved);
  }

  @Test
  void put_recordsTheAdminWhoSavedTheRate() throws Exception {
    mockMvc.perform(save(adminBearer, "27000", VERSION)).andExpect(status().isOk());

    assertThat(updatedBy()).isEqualTo(admin.getId().toString());
  }

  @Test
  void put_withNull_clearsTheRate() throws Exception {
    JsonNode body = read(save(adminBearer, "null", VERSION));

    assertThat(body.get("vndPerUsd").isNull()).isTrue();
    assertThat(body.get("version").asLong()).isEqualTo(VERSION + 1);
    assertThat(rate()).isNull();
  }

  @ParameterizedTest(name = "AC45 the rate {0} is saved")
  @ValueSource(strings = {"10000", "100000", "26000"})
  void put_withAWholeNumberFrom10000To100000_savesIt(String vndPerUsd) throws Exception {
    JsonNode body = read(save(adminBearer, vndPerUsd, VERSION));

    assertThat(body.get("vndPerUsd").asInt()).isEqualTo(Integer.parseInt(vndPerUsd));
    assertThat(rate()).isEqualTo(Integer.parseInt(vndPerUsd));
  }

  @Test
  void put_withTheSameRate_stillSavesItAndAsksTheWeb() throws Exception {
    JsonNode body = read(save(adminBearer, String.valueOf(RATE), VERSION));

    assertThat(body.get("version").asLong()).isEqualTo(VERSION + 1);
    verify(webRevalidation, times(1)).revalidate(RevalidationTag.ROUTES);
  }

  @Test
  void put_givesTheRateToThePublicRouteList() throws Exception {
    mockMvc.perform(save(adminBearer, "27000", VERSION)).andExpect(status().isOk());

    mockMvc
        .perform(get("/api/v1/routes").param("locale", "en"))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.vndPerUsd").value(27_000));
  }

  @Test
  void put_asksTheWebToRevalidateTheRoutesAfterTheCommit() throws Exception {
    mockMvc.perform(save(adminBearer, "27000", VERSION)).andExpect(status().isOk());

    verify(webRevalidation, times(1)).revalidate(RevalidationTag.ROUTES);
  }

  @Test
  void put_rolledBack_neitherSavesNorAsksTheWeb() {
    new TransactionTemplate(transactionManager)
        .executeWithoutResult(
            status -> {
              exchangeRates.update(admin.getId(), 27_000, VERSION);
              status.setRollbackOnly();
            });

    assertThat(rate()).isEqualTo(RATE);
    assertThat(version()).isEqualTo(VERSION);
    verify(webRevalidation, never()).revalidate(any(RevalidationTag[].class));
  }

  @Test
  void put_withTheAccessTokenHeader_isAcceptedLikeBearer() throws Exception {
    mockMvc
        .perform(
            put(PATH)
                .header("X-Access-Token", adminBearer.substring("Bearer ".length()))
                .contentType(MediaType.APPLICATION_JSON)
                .content(body("27000", VERSION)))
        .andExpect(status().isOk());

    assertThat(rate()).isEqualTo(27_000);
  }

  // ============================================================
  // PUT: 400, 409
  // ============================================================

  @ParameterizedTest(name = "AC45 the rate {0} is refused and the old rate stays")
  @ValueSource(strings = {"9999", "100001", "26000.5", "0", "-26000", "1e9"})
  void put_withARateThatIsNotAWholeNumberFrom10000To100000_givesValidationFailed(String vndPerUsd)
      throws Exception {
    expectProblemAndNothingChanged(save(adminBearer, vndPerUsd, VERSION), 400, "VALIDATION_FAILED");
    mockMvc
        .perform(save(adminBearer, vndPerUsd, VERSION))
        .andExpect(jsonPath("$.errors[0].field").value("vndPerUsd"));
  }

  @Test
  void put_withoutVersion_givesValidationFailed() throws Exception {
    expectProblemAndNothingChanged(
        withAuthorization(
            put(PATH).contentType(MediaType.APPLICATION_JSON).content("{\"vndPerUsd\":27000}"),
            adminBearer),
        400,
        "VALIDATION_FAILED");
  }

  @Test
  void put_withoutTheRate_isRefusedRatherThanClearingIt() throws Exception {
    MockHttpServletRequestBuilder request =
        withAuthorization(
            put(PATH).contentType(MediaType.APPLICATION_JSON).content("{\"version\":3}"),
            adminBearer);

    mockMvc
        .perform(request)
        .andExpect(status().isBadRequest())
        .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON));
    assertThat(rate()).isEqualTo(RATE);
    assertThat(version()).isEqualTo(VERSION);
    verify(webRevalidation, never()).revalidate(any(RevalidationTag[].class));
  }

  @Test
  void put_withARateThatIsText_givesABadRequestAndChangesNothing() throws Exception {
    mockMvc
        .perform(save(adminBearer, "\"abc\"", VERSION))
        .andExpect(status().isBadRequest())
        .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON));
    assertThat(rate()).isEqualTo(RATE);
  }

  @ParameterizedTest(name = "the version {0} is stale")
  @ValueSource(longs = {2, 4, 0})
  void put_withAnotherVersion_givesOptimisticLockConflictAndChangesNothing(long staleVersion)
      throws Exception {
    expectProblemAndNothingChanged(
        save(adminBearer, "27000", staleVersion), 409, "OPTIMISTIC_LOCK_CONFLICT");
  }

  // ============================================================
  // 401, 403 (AC44): mọi method, kể cả GET
  // ============================================================

  static Stream<Arguments> everyMethodOfTheExchangeRate() {
    return Stream.of(
        Arguments.of("GET", PATH),
        Arguments.of("PUT", PATH),
        Arguments.of("POST", PATH),
        Arguments.of("DELETE", PATH),
        Arguments.of("PUT", PATH + "/"),
        Arguments.of("GET", PATH + "/1"));
  }

  @ParameterizedTest(name = "AC44 {0} {1} without a token gives 401")
  @MethodSource("everyMethodOfTheExchangeRate")
  void withoutAToken_givesUnauthenticatedAndChangesNothing(String method, String path)
      throws Exception {
    expectProblemAndNothingChanged(request(method, path, null), 401, "UNAUTHENTICATED");
  }

  @ParameterizedTest(name = "AC44 {0} {1} with an invalid token gives 401")
  @MethodSource("everyMethodOfTheExchangeRate")
  void withAnInvalidToken_givesUnauthenticatedAndChangesNothing(String method, String path)
      throws Exception {
    expectProblemAndNothingChanged(
        request(method, path, "Bearer not-a-token"), 401, "UNAUTHENTICATED");
  }

  @ParameterizedTest(name = "AC44 {0} {1} without exchange-rate:manage gives 403")
  @MethodSource("everyMethodOfTheExchangeRate")
  void withoutThePermission_givesAccessDeniedAndChangesNothing(String method, String path)
      throws Exception {
    expectProblemAndNothingChanged(request(method, path, customerBearer), 403, "ACCESS_DENIED");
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

  private MockHttpServletRequestBuilder save(String authorization, String vndPerUsd, long version) {
    return withAuthorization(
        put(PATH).contentType(MediaType.APPLICATION_JSON).content(body(vndPerUsd, version)),
        authorization);
  }

  private MockHttpServletRequestBuilder request(String method, String path, String authorization) {
    MockHttpServletRequestBuilder request =
        switch (method) {
          case "GET" -> get(path);
          case "POST" ->
              post(path).contentType(MediaType.APPLICATION_JSON).content(body("27000", 3));
          case "PUT" -> put(path).contentType(MediaType.APPLICATION_JSON).content(body("27000", 3));
          case "DELETE" -> delete(path);
          default -> throw new IllegalArgumentException(method);
        };
    return withAuthorization(request, authorization);
  }

  private static MockHttpServletRequestBuilder withAuthorization(
      MockHttpServletRequestBuilder request, String authorization) {
    return authorization == null ? request : request.header("Authorization", authorization);
  }

  private static String body(String vndPerUsd, long version) {
    return "{\"vndPerUsd\":" + vndPerUsd + ",\"version\":" + version + "}";
  }

  private void expectProblemAndNothingChanged(
      MockHttpServletRequestBuilder request, int status, String code) throws Exception {
    Instant updatedAt = updatedAt();

    mockMvc
        .perform(request)
        .andExpect(status().is(status))
        .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
        .andExpect(jsonPath("$.status").value(status))
        .andExpect(jsonPath("$.code").value(code));

    assertThat(rate()).isEqualTo(RATE);
    assertThat(version()).isEqualTo(VERSION);
    assertThat(updatedBy()).isEqualTo("system");
    assertThat(updatedAt()).isEqualTo(updatedAt);
    verify(webRevalidation, never()).revalidate(any(RevalidationTag[].class));
  }

  private Integer rate() {
    return jdbc.sql("SELECT vnd_per_usd FROM app.usd_exchange_rate WHERE id = 1")
        .query((rs, rowNum) -> rs.getObject(1, Integer.class))
        .list()
        .getFirst();
  }

  private long version() {
    return jdbc.sql("SELECT version FROM app.usd_exchange_rate WHERE id = 1")
        .query(Long.class)
        .single();
  }

  private String updatedBy() {
    return jdbc.sql("SELECT updated_by FROM app.usd_exchange_rate WHERE id = 1")
        .query(String.class)
        .single();
  }

  private Instant updatedAt() {
    return jdbc.sql("SELECT updated_at FROM app.usd_exchange_rate WHERE id = 1")
        .query((rs, rowNum) -> rs.getObject(1, OffsetDateTime.class).toInstant())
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
}
