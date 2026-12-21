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

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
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
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

import com.tungph7.learnpostgres.AbstractContainerBaseTest;
import com.tungph7.learnpostgres.feature.auth.AuthFixtures;
import com.tungph7.learnpostgres.feature.auth.config.AuthProperties;
import com.tungph7.learnpostgres.feature.auth.domain.UserAccount;
import com.tungph7.learnpostgres.feature.auth.repository.RefreshTokenRepository;
import com.tungph7.learnpostgres.feature.auth.repository.UserAccountRepository;
import com.tungph7.learnpostgres.feature.auth.service.TokenService;

/**
 * AC18 của PCAR-104 (NFR9, mục "Quyền của admin" của plan; PCAR-108): matcher của mọi path admin
 * của tour và gói thuê theo giờ trong {@code SecurityConfig}, trước khi có endpoint nào.
 *
 * <ul>
 *   <li>mọi method của mọi path admin mới, kể cả {@code GET} và path con dưới {@code /**}, trả 401
 *       khi không có token hay token sai, và 403 khi token thiếu quyền của nhóm, problem+json, và
 *       không gì đổi;
 *   <li>token có quyền thì không bị 401 hay 403. Test không đòi mã nào khác, nên vẫn đúng khi các
 *       Story thêm endpoint;
 *   <li>ba path công khai không cần token.
 * </ul>
 *
 * <p>Token có quyền là token thật của một ADMIN (quyền của V23); token thiếu quyền là của một
 * CUSTOMER, và token chỉ có quyền của nhóm kia hay chỉ có quyền của PCAR-52, như token cấp trước
 * khi V23 chạy.
 */
@SpringBootTest
@AutoConfigureMockMvc
class TourAndHourlyHireAccessIntegrationTest extends AbstractContainerBaseTest {

  private static final List<HttpMethod> METHODS =
      List.of(HttpMethod.GET, HttpMethod.POST, HttpMethod.PUT, HttpMethod.PATCH, HttpMethod.DELETE);

  private static final String SOME_TOUR = "01970000-0000-7000-8000-00000000a108";

  /** Mọi path admin của tour: quyền {@code tour:manage}. */
  private static final List<String> TOUR_PATHS =
      List.of(
          "/api/v1/admin/tours",
          "/api/v1/admin/tours/",
          "/api/v1/admin/tours/" + SOME_TOUR,
          "/api/v1/admin/tours/" + SOME_TOUR + "/x",
          "/api/v1/admin/tour-order",
          "/api/v1/admin/tour-order/",
          "/api/v1/admin/tour-order/x");

  /** Mọi path admin của gói thuê theo giờ: quyền {@code hourly-hire:manage}. */
  private static final List<String> HOURLY_PATHS =
      List.of(
          "/api/v1/admin/hourly-packages",
          "/api/v1/admin/hourly-packages/",
          "/api/v1/admin/hourly-packages/x",
          "/api/v1/admin/hourly-packages/x/y");

  /** Quyền của ADMIN trước V23 (V20, V21, V22): token cấp trước khi V23 chạy. */
  private static final String SCOPE_BEFORE_V23 =
      "exchange-rate:manage holiday-theme:update image:upload place:manage product:create"
          + " product:delete product:update route:manage";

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

  @BeforeEach
  void signIn() {
    UserAccount admin =
        AuthFixtures.saveUser(
            users, passwordEncoder, "trips.admin@example.com", "long password", "ADMIN");
    adminBearer = "Bearer " + tokenService.issue(admin).accessToken();
    UserAccount customer =
        AuthFixtures.saveUser(
            users, passwordEncoder, "trips.customer@example.com", "long password", "CUSTOMER");
    customerBearer = "Bearer " + tokenService.issue(customer).accessToken();
  }

  @AfterEach
  void signOut() {
    refreshTokens.deleteAll();
    users.deleteAll();
  }

  static Stream<Arguments> everyMethodOfEveryTourPath() {
    return everyMethodOf(TOUR_PATHS);
  }

  static Stream<Arguments> everyMethodOfEveryHourlyPath() {
    return everyMethodOf(HOURLY_PATHS);
  }

  static Stream<Arguments> everyMethodOfEveryAdminPath() {
    return Stream.concat(everyMethodOfEveryTourPath(), everyMethodOfEveryHourlyPath());
  }

  private static Stream<Arguments> everyMethodOf(List<String> paths) {
    return paths.stream().flatMap(path -> METHODS.stream().map(m -> Arguments.of(m, path)));
  }

  // ============================================================
  // 401: không token, token sai
  // ============================================================

  @ParameterizedTest(name = "AC18 {0} {1} without a token gives 401")
  @MethodSource("everyMethodOfEveryAdminPath")
  void withoutAToken_givesUnauthenticated(HttpMethod method, String path) throws Exception {
    expectProblemAndNothingChanged(call(method, path, null), 401, "UNAUTHENTICATED");
  }

  @ParameterizedTest(name = "AC18 {0} {1} with an invalid token gives 401")
  @MethodSource("everyMethodOfEveryAdminPath")
  void withAnInvalidToken_givesUnauthenticated(HttpMethod method, String path) throws Exception {
    expectProblemAndNothingChanged(
        call(method, path, "Bearer not-a-token"), 401, "UNAUTHENTICATED");
  }

  // ============================================================
  // 403: token thiếu quyền
  // ============================================================

  @ParameterizedTest(name = "AC18 {0} {1} with a customer token gives 403")
  @MethodSource("everyMethodOfEveryAdminPath")
  void withACustomerToken_givesAccessDenied(HttpMethod method, String path) throws Exception {
    expectProblemAndNothingChanged(call(method, path, customerBearer), 403, "ACCESS_DENIED");
  }

  @ParameterizedTest(name = "AC18 {0} {1} with an admin token issued before V23 gives 403")
  @MethodSource("everyMethodOfEveryAdminPath")
  void withAnAdminTokenIssuedBeforeV23_givesAccessDenied(HttpMethod method, String path)
      throws Exception {
    expectProblemAndNothingChanged(
        call(method, path, bearerWithScope(SCOPE_BEFORE_V23)), 403, "ACCESS_DENIED");
  }

  @ParameterizedTest(name = "AC18 {0} {1} with only hourly-hire:manage gives 403")
  @MethodSource("everyMethodOfEveryTourPath")
  void tourPaths_withOnlyTheHourlyHirePermission_giveAccessDenied(HttpMethod method, String path)
      throws Exception {
    expectProblemAndNothingChanged(
        call(method, path, bearerWithScope("hourly-hire:manage")), 403, "ACCESS_DENIED");
  }

  @ParameterizedTest(name = "AC18 {0} {1} with only tour:manage gives 403")
  @MethodSource("everyMethodOfEveryHourlyPath")
  void hourlyPaths_withOnlyTheTourPermission_giveAccessDenied(HttpMethod method, String path)
      throws Exception {
    expectProblemAndNothingChanged(
        call(method, path, bearerWithScope("tour:manage")), 403, "ACCESS_DENIED");
  }

  // ============================================================
  // Token có quyền: không 401, không 403
  // ============================================================

  @ParameterizedTest(name = "AC18 {0} {1} with the admin token is neither 401 nor 403")
  @MethodSource("everyMethodOfEveryAdminPath")
  void withTheAdminToken_isNeitherUnauthenticatedNorDenied(HttpMethod method, String path)
      throws Exception {
    expectNeitherUnauthenticatedNorDenied(call(method, path, adminBearer));
  }

  @ParameterizedTest(name = "AC18 {0} {1} with only tour:manage is neither 401 nor 403")
  @MethodSource("everyMethodOfEveryTourPath")
  void tourPaths_withOnlyTheTourPermission_areNeitherUnauthenticatedNorDenied(
      HttpMethod method, String path) throws Exception {
    expectNeitherUnauthenticatedNorDenied(call(method, path, bearerWithScope("tour:manage")));
  }

  @ParameterizedTest(name = "AC18 {0} {1} with only hourly-hire:manage is neither 401 nor 403")
  @MethodSource("everyMethodOfEveryHourlyPath")
  void hourlyPaths_withOnlyTheHourlyHirePermission_areNeitherUnauthenticatedNorDenied(
      HttpMethod method, String path) throws Exception {
    expectNeitherUnauthenticatedNorDenied(
        call(method, path, bearerWithScope("hourly-hire:manage")));
  }

  @ParameterizedTest(name = "AC18 {0} {1} with X-Access-Token is neither 401 nor 403")
  @MethodSource("everyMethodOfEveryAdminPath")
  void withTheAccessTokenHeader_isAcceptedLikeBearer(HttpMethod method, String path)
      throws Exception {
    expectNeitherUnauthenticatedNorDenied(
        withBody(method, request(method, path))
            .header("X-Access-Token", adminBearer.substring("Bearer ".length())));
  }

  // ============================================================
  // Ba path công khai: không cần token
  // ============================================================

  static Stream<String> publicPaths() {
    return Stream.of(
        "/api/v1/tours",
        "/api/v1/tours?locale=en",
        "/api/v1/tours/hue-city-tour-3-sites",
        "/api/v1/tours/hue-city-tour-3-sites?locale=vi",
        "/api/v1/hourly-packages");
  }

  @ParameterizedTest(name = "GET {0} without a token is neither 401 nor 403")
  @MethodSource("publicPaths")
  void publicPaths_needNoToken(String path) throws Exception {
    expectNeitherUnauthenticatedNorDenied(call(HttpMethod.GET, path, null));
  }

  // ============================================================
  // Helpers
  // ============================================================

  private MockHttpServletRequestBuilder call(HttpMethod method, String path, String authorization) {
    MockHttpServletRequestBuilder builder = withBody(method, request(method, path));
    return authorization == null ? builder : builder.header("Authorization", authorization);
  }

  private static MockHttpServletRequestBuilder withBody(
      HttpMethod method, MockHttpServletRequestBuilder builder) {
    return method == HttpMethod.GET || method == HttpMethod.DELETE
        ? builder
        : builder.contentType(MediaType.APPLICATION_JSON).content("{}");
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

  /** Số tour, số gói và version của bảng gói: không request nào ở đây được đổi chúng. */
  private List<Long> state() {
    return jdbc.sql(
            """
            SELECT count(*) FROM app.tours
            UNION ALL SELECT count(*) FROM app.hourly_packages
            UNION ALL SELECT version FROM app.hourly_package_set
            """)
        .query(Long.class)
        .list();
  }

  private void expectProblemAndNothingChanged(
      MockHttpServletRequestBuilder request, int status, String code) throws Exception {
    List<Long> before = state();

    mockMvc
        .perform(request)
        .andExpect(status().is(status))
        .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
        .andExpect(jsonPath("$.status").value(status))
        .andExpect(jsonPath("$.code").value(code));

    assertThat(state()).isEqualTo(before);
  }

  private void expectNeitherUnauthenticatedNorDenied(MockHttpServletRequestBuilder request)
      throws Exception {
    MvcResult result = mockMvc.perform(request).andReturn();

    assertThat(result.getResponse().getStatus()).isNotIn(401, 403);
  }
}
