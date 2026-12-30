package com.tungph7.learnpostgres.common.security;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.request;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.List;
import java.util.stream.Stream;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.MethodSource;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.security.authentication.AnonymousAuthenticationToken;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.authority.AuthorityUtils;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.access.WebInvocationPrivilegeEvaluator;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.web.servlet.mvc.method.annotation.RequestMappingHandlerMapping;

import com.tungph7.learnpostgres.AbstractContainerBaseTest;
import com.tungph7.learnpostgres.feature.auth.AuthFixtures;
import com.tungph7.learnpostgres.feature.auth.domain.Permission;
import com.tungph7.learnpostgres.feature.auth.domain.UserAccount;
import com.tungph7.learnpostgres.feature.auth.repository.PermissionRepository;
import com.tungph7.learnpostgres.feature.auth.repository.RefreshTokenRepository;
import com.tungph7.learnpostgres.feature.auth.repository.UserAccountRepository;
import com.tungph7.learnpostgres.feature.auth.service.TokenService;
import com.tungph7.learnpostgres.infrastructure.media.MediaKeys;
import com.tungph7.learnpostgres.infrastructure.media.MediaStorage;

/**
 * {@code SecurityConfig} chặn mặc định (PCAR-153): đường dẫn {@code /api/...} không có trong danh
 * sách khai báo thì bị từ chối, kể cả đường dẫn của các module mẫu đã gỡ, và mọi endpoint của api
 * đều có trong danh sách đó.
 */
@SpringBootTest
@AutoConfigureMockMvc
class DenyByDefaultIntegrationTest extends AbstractContainerBaseTest {

  private static final byte[] JPEG = {(byte) 0xFF, (byte) 0xD8, (byte) 0xFF, 1, 2, 3};

  @Autowired MockMvc mockMvc;
  @Autowired UserAccountRepository users;
  @Autowired RefreshTokenRepository refreshTokens;
  @Autowired PasswordEncoder passwordEncoder;
  @Autowired TokenService tokenService;
  @Autowired PermissionRepository permissions;
  @Autowired MediaStorage storage;
  @Autowired WebInvocationPrivilegeEvaluator access;

  @Autowired
  @Qualifier("requestMappingHandlerMapping")
  RequestMappingHandlerMapping handlers;

  private String adminBearer;

  @BeforeEach
  void signIn() {
    UserAccount admin =
        AuthFixtures.saveUser(
            users, passwordEncoder, "deny.admin@example.com", "long password", "ADMIN");
    adminBearer = "Bearer " + tokenService.issue(admin).accessToken();
  }

  @AfterEach
  void signOut() {
    refreshTokens.deleteAll();
    users.deleteAll();
  }

  /** Đường dẫn của module mẫu đã gỡ, đường dẫn không có thật, và đường dẫn ngay cạnh endpoint. */
  static Stream<Arguments> undeclaredRequests() {
    return Stream.of(
            "/api/products",
            "/api/products/01970000-0000-7000-8000-00000000a153",
            "/api/v1/orders",
            "/api/v1/customers",
            "/api/v1/payments",
            "/api/v1/coupons",
            "/api/v1/categories",
            "/api/v1/inventory",
            "/api/v1/dashboard/overview",
            "/api/v1/search/products",
            "/api/v1/health",
            "/api/v1/admin",
            "/api/v1/admin/indexes",
            "/api/v1/admin/tables/users/stats",
            "/api/v1/routes/hoi-an/x",
            "/api/typo-not-exist",
            "/api")
        .flatMap(
            path ->
                Stream.of(HttpMethod.GET, HttpMethod.POST, HttpMethod.PUT, HttpMethod.DELETE)
                    .map(method -> Arguments.of(method, path)));
  }

  @ParameterizedTest(name = "{0} {1} without a token gives 401")
  @MethodSource("undeclaredRequests")
  void undeclaredPath_withoutAToken_givesUnauthenticated(HttpMethod method, String path)
      throws Exception {
    mockMvc
        .perform(request(method, path))
        .andExpect(status().isUnauthorized())
        .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
        .andExpect(jsonPath("$.code").value("UNAUTHENTICATED"));
  }

  @ParameterizedTest(name = "{0} {1} with the admin token gives 403")
  @MethodSource("undeclaredRequests")
  void undeclaredPath_withTheAdminToken_givesAccessDenied(HttpMethod method, String path)
      throws Exception {
    mockMvc
        .perform(request(method, path).header("Authorization", adminBearer))
        .andExpect(status().isForbidden())
        .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
        .andExpect(jsonPath("$.code").value("ACCESS_DENIED"));
  }

  @ParameterizedTest(name = "GET {0} without a token gives 200")
  @ValueSource(
      strings = {
        "/api/v1/site-settings",
        "/api/v1/holiday-themes",
        "/api/v1/routes?locale=en",
        "/api/v1/tours?locale=en",
        "/api/v1/hourly-packages",
        "/robots.txt",
        "/actuator/health",
        "/v3/api-docs"
      })
  void publicEndpoint_withoutAToken_givesOk(String path) throws Exception {
    mockMvc.perform(get(path)).andExpect(status().isOk());
  }

  @Test
  @DisplayName("GET /api/v1/media/{key}.jpg without a token gives 200")
  void storedImage_withoutAToken_givesOk() throws Exception {
    String imageId = MediaKeys.newKey();
    storage.put(imageId, JPEG);
    try {
      mockMvc
          .perform(get("/api/v1/media/" + imageId + ".jpg"))
          .andExpect(status().isOk())
          .andExpect(content().bytes(JPEG));
    } finally {
      storage.delete(imageId);
    }
  }

  /** Một endpoint mới mà quên khai báo thì đỏ ở đây, không phải ở màn hình của admin. */
  @Test
  @DisplayName("Every endpoint of the api is declared: the admin is allowed on all of them")
  void everyEndpoint_isAllowedForTheAdmin() {
    String[] adminPermissions =
        permissions.permissionsOf("ADMIN").stream().map(Permission::code).toArray(String[]::new);
    Authentication admin =
        new UsernamePasswordAuthenticationToken(
            "admin", null, AuthorityUtils.createAuthorityList(adminPermissions));

    assertThat(apiEndpoints()).hasSizeGreaterThan(20).allMatch(e -> e.isAllowedFor(admin));
  }

  @Test
  @DisplayName("Only the public reads and the sign-in endpoints are open without a token")
  void onlyThePublicEndpoints_areOpenWithoutAToken() {
    Authentication anonymous =
        new AnonymousAuthenticationToken(
            "test", "anonymousUser", AuthorityUtils.createAuthorityList("ROLE_ANONYMOUS"));

    assertThat(apiEndpoints().stream().filter(e -> e.isAllowedFor(anonymous)).map(Endpoint::name))
        .containsExactlyInAnyOrder(
            "GET /api/v1/site-settings",
            "GET /api/v1/holiday-themes",
            "GET /api/v1/routes",
            "GET /api/v1/routes/{slug}",
            "GET /api/v1/tours",
            "GET /api/v1/tours/{slug}",
            "GET /api/v1/hourly-packages",
            "GET /api/v1/info-pages/{page}",
            "GET /api/v1/faq",
            "GET /api/v1/media/{key}.jpg",
            "GET /api/v1/driver-photos/{file}",
            "GET /api/v1/vehicle-types",
            "GET /api/v1/drivers",
            "POST /api/v1/auth/tokens",
            "POST /api/v1/auth/revocations",
            "POST /api/auth/tokens",
            "POST /api/auth/revocations");
  }

  private record Endpoint(String method, String path, WebInvocationPrivilegeEvaluator access) {

    String name() {
      return method + " " + path;
    }

    /** Hỏi đúng luật của {@code SecurityConfig}, không chạy endpoint. */
    boolean isAllowedFor(Authentication who) {
      return access.isAllowed("", path.replaceAll("\\{[^}]+}", "x"), method, who);
    }
  }

  /** Mọi cặp method và path dưới {@code /api} mà một controller của api nhận. */
  private List<Endpoint> apiEndpoints() {
    return handlers.getHandlerMethods().keySet().stream()
        .flatMap(
            info ->
                info.getPatternValues().stream()
                    .filter(path -> path.startsWith("/api"))
                    .flatMap(
                        path ->
                            info.getMethodsCondition().getMethods().stream()
                                .map(method -> new Endpoint(method.name(), path, access))))
        .toList();
  }
}
