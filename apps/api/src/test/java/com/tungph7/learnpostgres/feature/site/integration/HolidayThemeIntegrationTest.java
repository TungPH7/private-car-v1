package com.tungph7.learnpostgres.feature.site.integration;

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
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;

import javax.sql.DataSource;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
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
import com.tungph7.learnpostgres.feature.site.service.HolidayThemeService;
import com.tungph7.learnpostgres.infrastructure.web.RevalidationTag;
import com.tungph7.learnpostgres.infrastructure.web.WebRevalidationClient;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

/**
 * Theme dịp lễ end-to-end trên Postgres thật: {@code GET /api/v1/holiday-themes} và {@code PUT
 * /api/v1/site-settings/holiday-theme}, với bộ lọc của SecurityConfig, token thật và hình JSON của
 * API Contract "Theme dịp lễ" (docs/specs/PCAR-8/plan.md). Webhook của web là mock: test kiểm api
 * nhờ web làm mới đúng lúc, còn cách gọi web có test riêng ở {@code WebRevalidationClientTest}.
 */
@SpringBootTest
@AutoConfigureMockMvc
class HolidayThemeIntegrationTest extends AbstractContainerBaseTest {

  private static final String THEMES = "/api/v1/holiday-themes";
  private static final String SELECTION = "/api/v1/site-settings/holiday-theme";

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
  @Autowired HolidayThemeService holidayThemes;

  @MockitoBean WebRevalidationClient webRevalidation;

  private UserAccount admin;

  /** Authorization của một quản trị: ADMIN có quyền holiday-theme:update của V21. */
  private String adminBearer;

  /** Authorization của một tài khoản CUSTOMER: token hợp lệ, không có quyền đổi theme. */
  private String customerBearer;

  @BeforeEach
  void signIn() {
    admin =
        AuthFixtures.saveUser(
            users, passwordEncoder, "theme.admin@example.com", "long password", "ADMIN");
    adminBearer = "Bearer " + tokenService.issue(admin).accessToken();
    UserAccount customer =
        AuthFixtures.saveUser(
            users, passwordEncoder, "theme.customer@example.com", "long password", "CUSTOMER");
    customerBearer = "Bearer " + tokenService.issue(customer).accessToken();
  }

  @AfterEach
  void restoreTheSeedOfV21() {
    commit("DELETE FROM app.holiday_theme_changes");
    commit(
        "UPDATE app.site_settings SET holiday_theme_code = 'default',"
            + " holiday_theme_changed_at = now() WHERE id = 1");
    refreshTokens.deleteAll();
    users.deleteAll();
  }

  // ============================================================
  // GET /api/v1/holiday-themes
  // ============================================================

  @Test
  void list_withoutAToken_givesTheCatalogByPositionWithTheActiveTheme() throws Exception {
    JsonNode body = readJson(mockMvc.perform(get(THEMES)).andExpect(status().isOk()));

    assertThat(body.isArray()).isTrue();
    assertThat(body).hasSize(2);
    assertThat(body.get(0).propertyNames())
        .containsExactlyInAnyOrder("code", "group", "position", "active");
    assertThat(body.get(0).get("code").asString()).isEqualTo("default");
    assertThat(body.get(0).get("group").asString()).isEqualTo("YEAR_ROUND");
    assertThat(body.get(0).get("position").asInt()).isEqualTo(1);
    assertThat(body.get(0).get("active").asBoolean()).isTrue();
    assertThat(body.get(1).get("code").asString()).isEqualTo("christmas");
    assertThat(body.get(1).get("group").asString()).isEqualTo("HOLIDAY");
    assertThat(body.get(1).get("position").asInt()).isEqualTo(2);
    assertThat(body.get(1).get("active").asBoolean()).isFalse();
  }

  @Test
  void list_marksTheThemeInUseAsTheOnlyActiveOne() throws Exception {
    commit("UPDATE app.site_settings SET holiday_theme_code = 'christmas' WHERE id = 1");

    mockMvc
        .perform(get(THEMES))
        .andExpect(status().isOk())
        .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_JSON))
        .andExpect(jsonPath("$[0].code").value("default"))
        .andExpect(jsonPath("$[0].active").value(false))
        .andExpect(jsonPath("$[1].code").value("christmas"))
        .andExpect(jsonPath("$[1].active").value(true));
  }

  // ============================================================
  // PUT /api/v1/site-settings/holiday-theme: 200
  // ============================================================

  @Test
  void select_anotherTheme_savesItAndGivesTheTimeOfTheChange() throws Exception {
    Instant before = Instant.now().minusSeconds(5);

    JsonNode body =
        readJson(
            mockMvc
                .perform(selection(adminBearer, "{\"code\":\"christmas\"}"))
                .andExpect(status().isOk())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_JSON)));

    assertThat(body.propertyNames()).containsExactlyInAnyOrder("code", "changedAt");
    assertThat(body.get("code").asString()).isEqualTo("christmas");
    String changedAt = body.get("changedAt").asString();
    assertThat(changedAt).endsWith("Z");
    assertThat(Instant.parse(changedAt)).isAfter(before);
    assertThat(themeInUse()).isEqualTo("christmas");
    mockMvc
        .perform(get("/api/v1/site-settings"))
        .andExpect(jsonPath("$.holidayTheme").value("christmas"));
  }

  @Test
  void select_anotherTheme_writesOneLineOfHistory() throws Exception {
    mockMvc
        .perform(selection(adminBearer, "{\"code\":\"christmas\"}"))
        .andExpect(status().isOk());

    var change =
        jdbc.sql(
                "SELECT changed_by, from_code, to_code, changed_at FROM app.holiday_theme_changes")
            .query(
                (rs, n) ->
                    List.of(
                        rs.getObject("changed_by", UUID.class).toString(),
                        rs.getString("from_code"),
                        rs.getString("to_code")))
            .single();
    assertThat(change).containsExactly(admin.getId().toString(), "default", "christmas");
  }

  @Test
  void select_anotherTheme_asksTheWebToRevalidateTheHolidayThemeAfterTheCommit() throws Exception {
    mockMvc
        .perform(selection(adminBearer, "{\"code\":\"christmas\"}"))
        .andExpect(status().isOk());

    verify(webRevalidation, times(1)).revalidate(RevalidationTag.HOLIDAY_THEME);
  }

  @Test
  void select_theThemeInUse_givesThePreviousChangeWithoutHistoryOrWebhook() throws Exception {
    Instant previous = Instant.parse("2026-12-01T08:30:00Z");
    commit(
        "UPDATE app.site_settings SET holiday_theme_changed_at = '2026-12-01T08:30:00Z'"
            + " WHERE id = 1");

    mockMvc
        .perform(selection(adminBearer, "{\"code\":\"default\"}"))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.code").value("default"))
        .andExpect(jsonPath("$.changedAt").value(previous.toString()));

    assertThat(historyCount()).isZero();
    verify(webRevalidation, never()).revalidate(any(RevalidationTag[].class));
  }

  @Test
  void select_twiceInARow_goesBackAndKeepsBothChanges() throws Exception {
    mockMvc
        .perform(selection(adminBearer, "{\"code\":\"christmas\"}"))
        .andExpect(status().isOk());
    mockMvc
        .perform(selection(adminBearer, "{\"code\":\"default\"}"))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.code").value("default"));

    assertThat(themeInUse()).isEqualTo("default");
    assertThat(
            jdbc.sql(
                    "SELECT from_code || '>' || to_code FROM app.holiday_theme_changes"
                        + " ORDER BY changed_at, id")
                .query(String.class)
                .list())
        .containsExactly("default>christmas", "christmas>default");
    verify(webRevalidation, times(2)).revalidate(RevalidationTag.HOLIDAY_THEME);
  }

  @Test
  void select_withTheAccessTokenHeader_isAcceptedLikeBearer() throws Exception {
    mockMvc
        .perform(
            put(SELECTION)
                .header("X-Access-Token", adminBearer.substring("Bearer ".length()))
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"code\":\"christmas\"}"))
        .andExpect(status().isOk());

    assertThat(themeInUse()).isEqualTo("christmas");
  }

  // ============================================================
  // 400
  // ============================================================

  @Test
  void select_withoutACode_givesValidationFailed() throws Exception {
    expectProblem(selection(adminBearer, "{}"), 400, "VALIDATION_FAILED");
  }

  @Test
  void select_withABlankCode_givesValidationFailed() throws Exception {
    expectProblem(selection(adminBearer, "{\"code\":\"  \"}"), 400, "VALIDATION_FAILED");
  }

  @Test
  void select_withACodeOver32Characters_givesValidationFailed() throws Exception {
    String code = "a".repeat(33);

    expectProblem(
        selection(adminBearer, "{\"code\":\"" + code + "\"}"), 400, "VALIDATION_FAILED");
  }

  @Test
  void select_withACodeOutsideTheCatalog_givesHolidayThemeUnknown() throws Exception {
    expectProblem(
        selection(adminBearer, "{\"code\":\"halloween\"}"), 400, "HOLIDAY_THEME_UNKNOWN");
    verify(webRevalidation, never()).revalidate(any(RevalidationTag[].class));
  }

  // ============================================================
  // 401, 403 (AC26)
  // ============================================================

  @Test
  void select_withoutAToken_givesUnauthenticatedAndKeepsTheTheme() throws Exception {
    expectProblem(selection(null, "{\"code\":\"christmas\"}"), 401, "UNAUTHENTICATED");
  }

  @Test
  void select_withAnInvalidToken_givesUnauthenticatedAndKeepsTheTheme() throws Exception {
    expectProblem(
        selection("Bearer not-a-token", "{\"code\":\"christmas\"}"), 401, "UNAUTHENTICATED");
  }

  @Test
  void select_withoutThePermission_givesAccessDeniedAndKeepsTheTheme() throws Exception {
    expectProblem(selection(customerBearer, "{\"code\":\"christmas\"}"), 403, "ACCESS_DENIED");
  }

  // ============================================================
  // Transaction: rollback, two saves at once
  // ============================================================

  @Test
  void select_rolledBack_neitherSavesNorAsksTheWeb() {
    new TransactionTemplate(transactionManager)
        .executeWithoutResult(
            status -> {
              holidayThemes.select(admin.getId(), "christmas");
              status.setRollbackOnly();
            });

    assertThat(themeInUse()).isEqualTo("default");
    assertThat(historyCount()).isZero();
    verify(webRevalidation, never()).revalidate(any(RevalidationTag[].class));
  }

  @Test
  void select_twoSavesAtOnce_waitForTheRowLockAndChangeTheThemeOnce() throws Exception {
    ExecutorService pool = Executors.newFixedThreadPool(2);
    try (Connection gate =
        LockTestSupport.holdRowLock(
            dataSource, "SELECT 1 FROM app.site_settings WHERE id = 1 FOR UPDATE")) {
      Future<?> first = pool.submit(() -> holidayThemes.select(admin.getId(), "christmas"));
      Future<?> second = pool.submit(() -> holidayThemes.select(admin.getId(), "christmas"));
      LockTestSupport.awaitLockWaiters(jdbcTemplate, 2);
      gate.commit();
      first.get(LockTestSupport.WAIT_SECONDS, TimeUnit.SECONDS);
      second.get(LockTestSupport.WAIT_SECONDS, TimeUnit.SECONDS);
    } finally {
      pool.shutdownNow();
    }

    // Lần sau đọc theme sau khi lần trước commit: christmas đã là theme đang dùng, nên chỉ một
    // dòng lịch sử. Không khóa thì cả hai đọc default và ghi hai dòng default > christmas.
    assertThat(themeInUse()).isEqualTo("christmas");
    assertThat(historyCount()).isEqualTo(1);
    verify(webRevalidation, times(1)).revalidate(RevalidationTag.HOLIDAY_THEME);
  }

  // ============================================================
  // Helpers
  // ============================================================

  private MockHttpServletRequestBuilder selection(
      String authorization, String body) {
    var request = put(SELECTION).contentType(MediaType.APPLICATION_JSON).content(body);
    return authorization == null ? request : request.header("Authorization", authorization);
  }

  private void expectProblem(
      MockHttpServletRequestBuilder request,
      int status,
      String code)
      throws Exception {
    mockMvc
        .perform(request)
        .andExpect(status().is(status))
        .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
        .andExpect(jsonPath("$.status").value(status))
        .andExpect(jsonPath("$.code").value(code));
    assertThat(themeInUse()).isEqualTo("default");
    assertThat(historyCount()).isZero();
  }

  private String themeInUse() {
    return jdbc.sql("SELECT holiday_theme_code FROM app.site_settings WHERE id = 1")
        .query(String.class)
        .single();
  }

  private long historyCount() {
    return jdbc.sql("SELECT count(*) FROM app.holiday_theme_changes").query(Long.class).single();
  }

  /** Hikari của app tắt auto-commit: câu ghi cần transaction của chính nó để request thấy. */
  private void commit(String sql) {
    new TransactionTemplate(transactionManager)
        .executeWithoutResult(status -> jdbc.sql(sql).update());
  }

  private JsonNode readJson(ResultActions result) throws Exception {
    return json.readTree(result.andReturn().getResponse().getContentAsString());
  }
}
