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
 * AC20 của PCAR-154 (NFR6, NFR7; PCAR-178): matcher của mọi path admin của loại xe, tài xế, danh
 * sách tài xế và ảnh chân dung trong {@code SecurityConfig}.
 *
 * <ul>
 *   <li>mọi method của mọi path, kể cả {@code GET} và path con, trả 401 khi không có token hay
 *       token sai, và 403 khi token thiếu quyền {@code fleet:manage}, problem+json, và không gì
 *       đổi;
 *   <li>token có quyền thì không bị 401 hay 403. Test không đòi mã nào khác, nên vẫn đúng khi các
 *       Story thêm endpoint;
 *   <li>ba path công khai không cần token, và chỉ với {@code GET}.
 * </ul>
 */
@SpringBootTest
@AutoConfigureMockMvc
@TestInstance(TestInstance.Lifecycle.PER_CLASS)
class FleetAccessIntegrationTest extends AbstractContainerBaseTest {

  private static final List<HttpMethod> METHODS =
      List.of(
          HttpMethod.GET,
          HttpMethod.HEAD,
          HttpMethod.POST,
          HttpMethod.PUT,
          HttpMethod.PATCH,
          HttpMethod.DELETE);

  private static final List<String> ADMIN_PATHS =
      Stream.of(
              "/api/v1/admin/vehicle-types",
              "/api/v1/admin/drivers",
              "/api/v1/admin/driver-list",
              "/api/v1/admin/driver-photos")
          .flatMap(path -> Stream.of(path, path + "/", path + "/x", path + "/x/y"))
          .toList();

  /** Mọi quyền của ADMIN trước V28: token cấp trước khi V28 chạy, và mọi quyền của nhóm khác. */
  private static final String SCOPE_BEFORE_V28 =
      "exchange-rate:manage holiday-theme:update hourly-hire:manage image:upload info-page:manage"
          + " place:manage route:manage site-settings:manage tour:manage";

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

  @BeforeAll
  void signIn() {
    UserAccount admin =
        AuthFixtures.saveUser(
            users, passwordEncoder, "fleet.admin@example.com", "long password", "ADMIN");
    adminBearer = "Bearer " + tokenService.issue(admin).accessToken();
    UserAccount customer =
        AuthFixtures.saveUser(
            users, passwordEncoder, "fleet.customer@example.com", "long password", "CUSTOMER");
    customerBearer = "Bearer " + tokenService.issue(customer).accessToken();
  }

  @AfterAll
  void signOut() {
    refreshTokens.deleteAll();
    users.deleteAll();
  }

  static Stream<Arguments> everyMethodOfEveryAdminPath() {
    return ADMIN_PATHS.stream().flatMap(path -> METHODS.stream().map(m -> Arguments.of(m, path)));
  }

  // ---- 401: không token, token sai -------------------------------------------------

  @ParameterizedTest(name = "AC20 {0} {1} without a token gives 401")
  @MethodSource("everyMethodOfEveryAdminPath")
  void withoutAToken_givesUnauthenticated(HttpMethod method, String path) throws Exception {
    expectRefusedAndNothingChanged(method, path, null, 401, "UNAUTHENTICATED");
  }

  @ParameterizedTest(name = "AC20 {0} {1} with an invalid token gives 401")
  @MethodSource("everyMethodOfEveryAdminPath")
  void withAnInvalidToken_givesUnauthenticated(HttpMethod method, String path) throws Exception {
    expectRefusedAndNothingChanged(method, path, "Bearer not-a-token", 401, "UNAUTHENTICATED");
  }

  // ---- 403: token thiếu quyền --------------------------------------------------------

  @ParameterizedTest(name = "AC20 {0} {1} with a customer token gives 403")
  @MethodSource("everyMethodOfEveryAdminPath")
  void withACustomerToken_givesAccessDenied(HttpMethod method, String path) throws Exception {
    expectRefusedAndNothingChanged(method, path, customerBearer, 403, "ACCESS_DENIED");
  }

  @ParameterizedTest(name = "AC20 {0} {1} with every admin permission but fleet:manage gives 403")
  @MethodSource("everyMethodOfEveryAdminPath")
  void withEveryOtherAdminPermission_givesAccessDenied(HttpMethod method, String path)
      throws Exception {
    expectRefusedAndNothingChanged(
        method, path, bearerWithScope(SCOPE_BEFORE_V28), 403, "ACCESS_DENIED");
  }

  // ---- token có quyền: không 401, không 403 -------------------------------------------

  @ParameterizedTest(name = "AC20 {0} {1} with the admin token is neither 401 nor 403")
  @MethodSource("everyMethodOfEveryAdminPath")
  void withTheAdminToken_isNeitherUnauthenticatedNorDenied(HttpMethod method, String path)
      throws Exception {
    expectNeitherUnauthenticatedNorDenied(method, path, adminBearer);
  }

  @ParameterizedTest(name = "AC20 {0} {1} with only fleet:manage is neither 401 nor 403")
  @MethodSource("everyMethodOfEveryAdminPath")
  void withOnlyFleetManage_isNeitherUnauthenticatedNorDenied(HttpMethod method, String path)
      throws Exception {
    expectNeitherUnauthenticatedNorDenied(method, path, bearerWithScope("fleet:manage"));
  }

  // ---- path công khai: chỉ GET, không cần token ---------------------------------------

  static Stream<String> publicPaths() {
    return Stream.of(
        "/api/v1/vehicle-types",
        "/api/v1/vehicle-types?locale=vi",
        "/api/v1/drivers",
        "/api/v1/drivers?locale=en",
        "/api/v1/driver-photos/x.jpg");
  }

  @ParameterizedTest(name = "GET {0} without a token is neither 401 nor 403")
  @MethodSource("publicPaths")
  void publicPaths_needNoToken(String path) throws Exception {
    expectNeitherUnauthenticatedNorDenied(HttpMethod.GET, path, null);
  }

  static Stream<Arguments> writesAndNeighboursOfThePublicPaths() {
    return Stream.concat(
        Stream.of("/api/v1/vehicle-types", "/api/v1/drivers", "/api/v1/driver-photos/x.jpg")
            .flatMap(
                path ->
                    Stream.of(HttpMethod.POST, HttpMethod.PUT, HttpMethod.PATCH, HttpMethod.DELETE)
                        .map(method -> Arguments.of(method, path))),
        Stream.of(
                "/api/v1/vehicle-types/x",
                "/api/v1/drivers/x",
                "/api/v1/driver-photos",
                "/api/v1/driver-photos/x/y.jpg")
            .map(path -> Arguments.of(HttpMethod.GET, path)));
  }

  @ParameterizedTest(name = "{0} {1} without a token gives 401")
  @MethodSource("writesAndNeighboursOfThePublicPaths")
  void anythingElseAroundThePublicPaths_givesUnauthenticated(HttpMethod method, String path)
      throws Exception {
    expectRefusedAndNothingChanged(method, path, null, 401, "UNAUTHENTICATED");
  }

  // ---- helpers ---------------------------------------------------------------------------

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

  /** Mọi dòng mà API của Epic ghi: không request bị từ chối nào được đổi chúng. */
  private List<String> state() {
    return jdbc.sql(
            """
            SELECT 'vehicle type ' || v::text FROM app.vehicle_types v
            UNION ALL SELECT 'model ' || t::text FROM app.vehicle_type_translations t
            UNION ALL SELECT 'driver ' || d::text FROM app.drivers d
            UNION ALL SELECT 'driver text ' || t::text FROM app.driver_translations t
            UNION ALL SELECT 'photo ' || p.id FROM app.driver_photos p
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
