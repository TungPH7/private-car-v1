package com.tungph7.learnpostgres.common.security;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.request;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.UUID;
import java.util.stream.Stream;

import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.TestInstance;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.MethodSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

import com.tungph7.learnpostgres.AbstractContainerBaseTest;
import com.tungph7.learnpostgres.feature.auth.AuthFixtures;
import com.tungph7.learnpostgres.feature.auth.config.AuthProperties;
import com.tungph7.learnpostgres.feature.auth.domain.UserAccount;
import com.tungph7.learnpostgres.feature.auth.repository.RefreshTokenRepository;
import com.tungph7.learnpostgres.feature.auth.repository.UserAccountRepository;
import com.tungph7.learnpostgres.feature.auth.service.TokenService;

/**
 * AC30 của PCAR-152 (NFR6, NFR7, mục "Dữ liệu và code của api" của plan; PCAR-156): matcher của mọi
 * path admin của trang thông tin, FAQ, kênh liên hệ và thương hiệu trong {@code SecurityConfig},
 * trước khi có endpoint nào.
 *
 * <ul>
 *   <li>mọi method của mọi path admin mới, kể cả {@code GET} và path con dưới {@code /**}, trả 401
 *       khi không có token hay token sai, và 403 khi token thiếu quyền của nhóm, problem+json, và
 *       không gì đổi;
 *   <li>token có quyền thì không bị 401 hay 403. Test không đòi mã nào khác, nên vẫn đúng khi các
 *       Story thêm endpoint;
 *   <li>hai path công khai không cần token, và chỉ với {@code GET}.
 * </ul>
 *
 * <p>Token có quyền là token thật của một ADMIN (quyền của V25); token thiếu quyền là của một
 * CUSTOMER, token chỉ có quyền của nhóm kia, và token của ADMIN cấp trước khi V25 chạy. Hai tài
 * khoản được tạo một lần cho cả class: mỗi lần băm mật khẩu tốn hơn cả một request.
 */
@SpringBootTest
@AutoConfigureMockMvc
@TestInstance(TestInstance.Lifecycle.PER_CLASS)
class InfoPageAndSiteSettingsAccessIntegrationTest extends AbstractContainerBaseTest {

  private static final List<HttpMethod> METHODS =
      List.of(
          HttpMethod.GET,
          HttpMethod.HEAD,
          HttpMethod.POST,
          HttpMethod.PUT,
          HttpMethod.PATCH,
          HttpMethod.DELETE);

  /** Mọi path admin của trang thông tin và FAQ: quyền {@code info-page:manage}. */
  private static final List<String> INFO_PAGE_PATHS =
      withSubPaths("/api/v1/admin/info-pages", "/api/v1/admin/faq-items", "/api/v1/admin/faq-list");

  /** Mọi path admin của kênh liên hệ và thương hiệu: quyền {@code site-settings:manage}. */
  private static final List<String> SITE_SETTINGS_PATHS =
      withSubPaths("/api/v1/admin/contact-settings", "/api/v1/admin/brand");

  /** Mọi quyền của ADMIN trước V25 (V21, V22, V23, sau V24): token cấp trước khi V25 chạy. */
  private static final String SCOPE_BEFORE_V25 =
      "exchange-rate:manage holiday-theme:update hourly-hire:manage image:upload place:manage"
          + " route:manage tour:manage";

  @Autowired MockMvc mockMvc;
  @Autowired JdbcClient jdbc;
  @Autowired UserAccountRepository users;
  @Autowired RefreshTokenRepository refreshTokens;
  @Autowired PasswordEncoder passwordEncoder;
  @Autowired TokenService tokenService;
  @Autowired JwtEncoder jwtEncoder;
  @Autowired AuthProperties authProperties;

  private String adminBearer;
  private String customerBearer;

  private static List<String> withSubPaths(String... paths) {
    return Stream.of(paths)
        .flatMap(path -> Stream.of(path, path + "/", path + "/x", path + "/x/y"))
        .toList();
  }

  @BeforeAll
  void signIn() {
    UserAccount admin =
        AuthFixtures.saveUser(
            users, passwordEncoder, "info.admin@example.com", "long password", "ADMIN");
    adminBearer = "Bearer " + tokenService.issue(admin).accessToken();
    UserAccount customer =
        AuthFixtures.saveUser(
            users, passwordEncoder, "info.customer@example.com", "long password", "CUSTOMER");
    customerBearer = "Bearer " + tokenService.issue(customer).accessToken();
  }

  @AfterAll
  void signOut() {
    refreshTokens.deleteAll();
    users.deleteAll();
  }

  static Stream<Arguments> everyMethodOfEveryInfoPagePath() {
    return everyMethodOf(INFO_PAGE_PATHS);
  }

  static Stream<Arguments> everyMethodOfEverySiteSettingsPath() {
    return everyMethodOf(SITE_SETTINGS_PATHS);
  }

  static Stream<Arguments> everyMethodOfEveryAdminPath() {
    return Stream.concat(everyMethodOfEveryInfoPagePath(), everyMethodOfEverySiteSettingsPath());
  }

  private static Stream<Arguments> everyMethodOf(List<String> paths) {
    return paths.stream().flatMap(path -> METHODS.stream().map(m -> Arguments.of(m, path)));
  }

  // ============================================================
  // 401: không token, token sai
  // ============================================================

  @ParameterizedTest(name = "AC30 {0} {1} without a token gives 401")
  @MethodSource("everyMethodOfEveryAdminPath")
  void withoutAToken_givesUnauthenticated(HttpMethod method, String path) throws Exception {
    expectRefusedAndNothingChanged(method, path, null, 401, "UNAUTHENTICATED");
  }

  @ParameterizedTest(name = "AC30 {0} {1} with an invalid token gives 401")
  @MethodSource("everyMethodOfEveryAdminPath")
  void withAnInvalidToken_givesUnauthenticated(HttpMethod method, String path) throws Exception {
    expectRefusedAndNothingChanged(method, path, "Bearer not-a-token", 401, "UNAUTHENTICATED");
  }

  // ============================================================
  // 403: token thiếu quyền
  // ============================================================

  @ParameterizedTest(name = "AC30 {0} {1} with a customer token gives 403")
  @MethodSource("everyMethodOfEveryAdminPath")
  void withACustomerToken_givesAccessDenied(HttpMethod method, String path) throws Exception {
    expectRefusedAndNothingChanged(method, path, customerBearer, 403, "ACCESS_DENIED");
  }

  @ParameterizedTest(name = "AC30 {0} {1} with an admin token issued before V25 gives 403")
  @MethodSource("everyMethodOfEveryAdminPath")
  void withAnAdminTokenIssuedBeforeV25_givesAccessDenied(HttpMethod method, String path)
      throws Exception {
    expectRefusedAndNothingChanged(
        method, path, bearerWithScope(SCOPE_BEFORE_V25), 403, "ACCESS_DENIED");
  }

  @ParameterizedTest(name = "AC30 {0} {1} with only site-settings:manage gives 403")
  @MethodSource("everyMethodOfEveryInfoPagePath")
  void infoPagePaths_withOnlyTheSiteSettingsPermission_giveAccessDenied(
      HttpMethod method, String path) throws Exception {
    expectRefusedAndNothingChanged(
        method, path, bearerWithScope("site-settings:manage"), 403, "ACCESS_DENIED");
  }

  @ParameterizedTest(name = "AC30 {0} {1} with only info-page:manage gives 403")
  @MethodSource("everyMethodOfEverySiteSettingsPath")
  void siteSettingsPaths_withOnlyTheInfoPagePermission_giveAccessDenied(
      HttpMethod method, String path) throws Exception {
    expectRefusedAndNothingChanged(
        method, path, bearerWithScope("info-page:manage"), 403, "ACCESS_DENIED");
  }

  // ============================================================
  // Token có quyền: không 401, không 403
  // ============================================================

  @ParameterizedTest(name = "AC30 {0} {1} with the admin token is neither 401 nor 403")
  @MethodSource("everyMethodOfEveryAdminPath")
  void withTheAdminToken_isNeitherUnauthenticatedNorDenied(HttpMethod method, String path)
      throws Exception {
    expectNeitherUnauthenticatedNorDenied(method, path, adminBearer);
  }

  @ParameterizedTest(name = "AC30 {0} {1} with only info-page:manage is neither 401 nor 403")
  @MethodSource("everyMethodOfEveryInfoPagePath")
  void infoPagePaths_withOnlyTheirPermission_areNeitherUnauthenticatedNorDenied(
      HttpMethod method, String path) throws Exception {
    expectNeitherUnauthenticatedNorDenied(method, path, bearerWithScope("info-page:manage"));
  }

  @ParameterizedTest(name = "AC30 {0} {1} with only site-settings:manage is neither 401 nor 403")
  @MethodSource("everyMethodOfEverySiteSettingsPath")
  void siteSettingsPaths_withOnlyTheirPermission_areNeitherUnauthenticatedNorDenied(
      HttpMethod method, String path) throws Exception {
    expectNeitherUnauthenticatedNorDenied(method, path, bearerWithScope("site-settings:manage"));
  }

  // ============================================================
  // Hai path công khai: chỉ GET, không cần token
  // ============================================================

  static Stream<String> publicPaths() {
    return Stream.of(
        "/api/v1/info-pages/about",
        "/api/v1/info-pages/terms?locale=vi",
        "/api/v1/faq",
        "/api/v1/faq?locale=en");
  }

  @ParameterizedTest(name = "GET {0} without a token is neither 401 nor 403")
  @MethodSource("publicPaths")
  void publicPaths_needNoToken(String path) throws Exception {
    expectNeitherUnauthenticatedNorDenied(HttpMethod.GET, path, null);
  }

  static Stream<Arguments> writesAndNeighboursOfThePublicPaths() {
    return Stream.concat(
        Stream.of("/api/v1/info-pages/about", "/api/v1/faq")
            .flatMap(
                path ->
                    Stream.of(HttpMethod.POST, HttpMethod.PUT, HttpMethod.PATCH, HttpMethod.DELETE)
                        .map(method -> Arguments.of(method, path))),
        Stream.of("/api/v1/info-pages", "/api/v1/info-pages/about/x", "/api/v1/faq/x")
            .map(path -> Arguments.of(HttpMethod.GET, path)));
  }

  @ParameterizedTest(name = "{0} {1} without a token gives 401")
  @MethodSource("writesAndNeighboursOfThePublicPaths")
  void anythingElseAroundThePublicPaths_givesUnauthenticated(HttpMethod method, String path)
      throws Exception {
    expectRefusedAndNothingChanged(method, path, null, 401, "UNAUTHENTICATED");
  }

  // ============================================================
  // Helpers
  // ============================================================

  private MockHttpServletRequestBuilder call(HttpMethod method, String path, String authorization) {
    MockHttpServletRequestBuilder builder = request(method, path);
    if (List.of(HttpMethod.POST, HttpMethod.PUT, HttpMethod.PATCH).contains(method)) {
      builder.contentType(MediaType.APPLICATION_JSON).content("{}");
    }
    return authorization == null ? builder : builder.header("Authorization", authorization);
  }

  /** Access token hợp lệ, ký bằng khóa của api, chỉ mang {@code scope}. */
  private String bearerWithScope(String scope) {
    Instant now = Instant.now().truncatedTo(ChronoUnit.SECONDS);
    JwtClaimsSet claims =
        JwtClaimsSet.builder()
            .issuer(authProperties.issuer())
            .subject(UUID.randomUUID().toString())
            .id(UUID.randomUUID().toString())
            .issuedAt(now)
            .expiresAt(now.plusSeconds(300))
            .claim("roleName", "ADMIN")
            .claim("scope", scope)
            .build();
    JwsHeader header = JwsHeader.with(MacAlgorithm.HS256).type("JWT").build();
    return "Bearer " + jwtEncoder.encode(JwtEncoderParameters.from(header, claims)).getTokenValue();
  }

  /** Mọi dòng mà API của Epic ghi: không request nào ở đây được đổi chúng. */
  private List<String> state() {
    return jdbc.sql(
            """
            SELECT 'channel ' || c::text FROM app.contact_channels c
            UNION ALL SELECT 'contact ' || c::text FROM app.contact_settings c
            UNION ALL SELECT 'message ' || m::text FROM app.contact_opening_messages m
            UNION ALL SELECT 'site ' || s::text FROM app.site_settings s
            UNION ALL SELECT 'page ' || p::text FROM app.info_pages p
            UNION ALL SELECT 'page text ' || md5(t::text) FROM app.info_page_translations t
            UNION ALL SELECT 'faq ' || f::text FROM app.faq_items f
            UNION ALL SELECT 'faq text ' || md5(t::text) FROM app.faq_translations t
            ORDER BY 1
            """)
        .query(String.class)
        .list();
  }

  private void expectRefusedAndNothingChanged(
      HttpMethod method, String path, String authorization, int status, String code)
      throws Exception {
    List<String> before = state();

    mockMvc
        .perform(call(method, path, authorization))
        .andExpect(status().is(status))
        .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
        .andExpect(jsonPath("$.status").value(status))
        .andExpect(jsonPath("$.code").value(code));

    assertThat(state()).isEqualTo(before);
  }

  private void expectNeitherUnauthenticatedNorDenied(
      HttpMethod method, String path, String authorization) throws Exception {
    int status =
        mockMvc.perform(call(method, path, authorization)).andReturn().getResponse().getStatus();

    assertThat(status).isNotIn(401, 403);
  }
}
