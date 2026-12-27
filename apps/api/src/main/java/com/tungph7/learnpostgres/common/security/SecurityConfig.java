package com.tungph7.learnpostgres.common.security;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.annotation.web.configurers.AuthorizeHttpRequestsConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationConverter;
import org.springframework.security.oauth2.server.resource.web.BearerTokenResolver;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.header.writers.CrossOriginOpenerPolicyHeaderWriter;
import org.springframework.security.web.header.writers.ReferrerPolicyHeaderWriter;
import org.springframework.security.web.header.writers.StaticHeadersWriter;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

@Configuration
public class SecurityConfig {

  /**
   * Đăng nhập và tài khoản: đường dẫn /api/v1/ cùng đường dẫn cũ không version, tới một Task gỡ
   * chúng (ADR-0006, bước mở rộng).
   */
  static final String[] TOKEN_PATHS = {
    "/api/v1/auth/tokens", "/api/v1/auth/revocations", "/api/auth/tokens", "/api/auth/revocations"
  };

  static final String[] CURRENT_USER_PATHS = {
    "/api/v1/users/me", "/api/v1/users/me/**", "/api/users/me", "/api/users/me/**"
  };

  /** Cài đặt site công khai: thương hiệu, theme dịp lễ, kênh liên hệ (NFR10). */
  static final String SITE_SETTINGS_PATH = "/api/v1/site-settings";

  /** Danh mục theme dịp lễ, đọc công khai. */
  static final String HOLIDAY_THEMES_PATH = "/api/v1/holiday-themes";

  /** Đổi theme dịp lễ đang dùng: mọi method đòi {@link #HOLIDAY_THEME_UPDATE}. */
  static final String HOLIDAY_THEME_SELECTION_PATH = "/api/v1/site-settings/holiday-theme";

  /** Quyền của V21 cho ADMIN, cũng là authority trong claim scope của access token. */
  static final String HOLIDAY_THEME_UPDATE = "holiday-theme:update";

  /**
   * Tải ảnh lên (AC44, NFR10 của PCAR-52): mọi method của path này, và của mọi path dưới nó, đòi
   * {@link #IMAGE_UPLOAD}.
   */
  static final String[] IMAGE_UPLOAD_PATHS = {"/api/v1/admin/images", "/api/v1/admin/images/**"};

  /** Quyền của V22 cho ADMIN, cũng là authority trong claim scope của access token. */
  static final String IMAGE_UPLOAD = "image:upload";

  /**
   * Tuyến của admin (AC44, NFR9 và NFR10 của PCAR-52): mọi method của các path này đòi {@link
   * #ROUTE_MANAGE}, kể cả {@code GET}, vì danh sách có tuyến Ẩn và bản Nháp. Matcher từng path,
   * không {@code /api/v1/admin/**}: mỗi nhóm có quyền riêng.
   */
  static final String[] ADMIN_ROUTE_PATHS = {
    "/api/v1/admin/routes",
    "/api/v1/admin/routes/**",
    "/api/v1/admin/route-order",
    "/api/v1/admin/route-order/**"
  };

  /** Quyền của V22 cho ADMIN, cũng là authority trong claim scope của access token. */
  static final String ROUTE_MANAGE = "route:manage";

  /**
   * Địa điểm của admin (AC44, NFR10 của PCAR-52): mọi method của các path này đòi {@link
   * #PLACE_MANAGE}, kể cả {@code GET}.
   */
  static final String[] ADMIN_PLACE_PATHS = {"/api/v1/admin/places", "/api/v1/admin/places/**"};

  /** Quyền của V22 cho ADMIN, cũng là authority trong claim scope của access token. */
  static final String PLACE_MANAGE = "place:manage";

  /**
   * Tỷ giá USD của admin (AC44, NFR10 của PCAR-52): mọi method của path này đòi {@link
   * #EXCHANGE_RATE_MANAGE}, kể cả {@code GET}.
   */
  static final String[] EXCHANGE_RATE_PATHS = {
    "/api/v1/admin/exchange-rate", "/api/v1/admin/exchange-rate/**"
  };

  /** Quyền của V22 cho ADMIN, cũng là authority trong claim scope của access token. */
  static final String EXCHANGE_RATE_MANAGE = "exchange-rate:manage";

  /**
   * Tour của admin (AC18, NFR9 của PCAR-104): mọi method của các path này đòi {@link #TOUR_MANAGE},
   * kể cả {@code GET}, vì API admin trả tour Ẩn và bản Nháp.
   */
  static final String[] ADMIN_TOUR_PATHS = {
    "/api/v1/admin/tours",
    "/api/v1/admin/tours/**",
    "/api/v1/admin/tour-order",
    "/api/v1/admin/tour-order/**"
  };

  /** Quyền của V23 cho ADMIN, cũng là authority trong claim scope của access token. */
  static final String TOUR_MANAGE = "tour:manage";

  /**
   * Gói thuê theo giờ của admin (AC18, NFR9 của PCAR-104): mọi method của path này, và của mọi path
   * dưới nó, đòi {@link #HOURLY_HIRE_MANAGE}, kể cả {@code GET}.
   */
  static final String[] ADMIN_HOURLY_PACKAGE_PATHS = {
    "/api/v1/admin/hourly-packages", "/api/v1/admin/hourly-packages/**"
  };

  /** Quyền của V23 cho ADMIN, cũng là authority trong claim scope của access token. */
  static final String HOURLY_HIRE_MANAGE = "hourly-hire:manage";

  /**
   * Trang thông tin và FAQ của admin (AC30, NFR7 của PCAR-152): mọi method của các path này đòi
   * {@link #INFO_PAGE_MANAGE}, kể cả {@code GET}, vì API admin trả cả câu FAQ đang tắt.
   */
  static final String[] ADMIN_INFO_PAGE_PATHS = {
    "/api/v1/admin/info-pages",
    "/api/v1/admin/info-pages/**",
    "/api/v1/admin/faq-items",
    "/api/v1/admin/faq-items/**",
    "/api/v1/admin/faq-list",
    "/api/v1/admin/faq-list/**"
  };

  /** Quyền của V25 cho ADMIN, cũng là authority trong claim scope của access token. */
  static final String INFO_PAGE_MANAGE = "info-page:manage";

  /**
   * Kênh liên hệ và thương hiệu của admin (AC30, NFR7 của PCAR-152): mọi method của các path này
   * đòi {@link #SITE_SETTINGS_MANAGE}, kể cả {@code GET}, vì API admin trả giá trị của kênh đang
   * tắt.
   */
  static final String[] ADMIN_SITE_SETTINGS_PATHS = {
    "/api/v1/admin/contact-settings",
    "/api/v1/admin/contact-settings/**",
    "/api/v1/admin/brand",
    "/api/v1/admin/brand/**"
  };

  /** Quyền của V25 cho ADMIN, cũng là authority trong claim scope của access token. */
  static final String SITE_SETTINGS_MANAGE = "site-settings:manage";

  /**
   * Loại xe, tài xế, danh sách tài xế và ảnh chân dung của admin (AC20, NFR7 của PCAR-154): mọi
   * method của các path này đòi {@link #FLEET_MANAGE}, kể cả {@code GET}, vì API admin trả tài xế
   * đang ẩn và ảnh của họ. Ảnh xe vẫn tải lên bằng {@link #IMAGE_UPLOAD}.
   */
  static final String[] ADMIN_FLEET_PATHS = {
    "/api/v1/admin/vehicle-types",
    "/api/v1/admin/vehicle-types/**",
    "/api/v1/admin/drivers",
    "/api/v1/admin/drivers/**",
    "/api/v1/admin/driver-list",
    "/api/v1/admin/driver-list/**",
    "/api/v1/admin/driver-photos",
    "/api/v1/admin/driver-photos/**"
  };

  /** Quyền của V28 cho ADMIN, cũng là authority trong claim scope của access token. */
  static final String FLEET_MANAGE = "fleet:manage";

  /** Đọc ảnh theo key: công khai (NFR9 của PCAR-52), vì ảnh nào trên web cũng công khai. */
  static final String MEDIA_PATHS = "/api/v1/media/**";

  /**
   * Danh sách tuyến và trang tuyến theo slug: công khai (NFR9 của PCAR-52), chỉ {@code GET}. Mẫu
   * thứ hai khớp đúng một đoạn: slug.
   */
  static final String[] PUBLIC_ROUTES_PATHS = {"/api/v1/routes", "/api/v1/routes/*"};

  /**
   * Danh sách tour, trang tour theo slug và các gói thuê theo giờ: công khai (NFR8 của PCAR-104),
   * chỉ {@code GET}. Mẫu {@code /api/v1/tours/*} khớp đúng một đoạn: slug.
   */
  static final String[] PUBLIC_TRIPS_PATHS = {
    "/api/v1/tours", "/api/v1/tours/*", "/api/v1/hourly-packages"
  };

  /**
   * Một trang thông tin theo mã và danh sách FAQ: công khai (NFR6 của PCAR-152), chỉ {@code GET}.
   * Mẫu {@code /api/v1/info-pages/*} khớp đúng một đoạn: mã trang.
   */
  static final String[] PUBLIC_INFO_PATHS = {"/api/v1/info-pages/*", "/api/v1/faq"};

  /**
   * Loại xe, tài xế đang hiện, và ảnh chân dung của họ: công khai (NFR6 của PCAR-154), chỉ {@code
   * GET}. Mẫu {@code /api/v1/driver-photos/*} khớp đúng một đoạn, tên file; câu truy vấn của ảnh tự
   * lọc tài xế đang ẩn hay hết đồng ý (NFR9).
   */
  static final String[] PUBLIC_FLEET_PATHS = {
    "/api/v1/vehicle-types", "/api/v1/drivers", "/api/v1/driver-photos/*"
  };

  /** AC35: không crawler nào lập chỉ mục host của api, trên mọi response kể cả lỗi. */
  static final String X_ROBOTS_TAG = "X-Robots-Tag";

  static final String NOINDEX_NOFOLLOW = "noindex, nofollow";

  @Bean
  public SecurityFilterChain securityFilterChain(
      HttpSecurity http,
      SecurityProperties props,
      SecurityProblemHandler problemHandler,
      JwtDecoder jwtDecoder,
      JwtAuthenticationConverter jwtAuthenticationConverter,
      BearerTokenResolver bearerTokenResolver)
      throws Exception {
    SecurityProperties.Headers h = props.headers();
    return http.sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
        .csrf(AbstractHttpConfigurer::disable)
        .cors(Customizer.withDefaults())
        .formLogin(AbstractHttpConfigurer::disable)
        .httpBasic(AbstractHttpConfigurer::disable)
        .logout(AbstractHttpConfigurer::disable)
        // Access token JWT (docs/adr/0001-api-authentication.md): Authorization: Bearer, hoặc
        // X-Access-Token sau basic auth của môi trường (AccessTokenResolver). Token sai hay hết
        // hạn là 401 problem+json, kể cả trên endpoint mở.
        .oauth2ResourceServer(
            rs ->
                rs.bearerTokenResolver(bearerTokenResolver)
                    .jwt(
                        jwt ->
                            jwt.decoder(jwtDecoder)
                                .jwtAuthenticationConverter(jwtAuthenticationConverter))
                    .authenticationEntryPoint(problemHandler)
                    .accessDeniedHandler(problemHandler))
        .authorizeHttpRequests(SecurityConfig::authorizeRequests)
        // 401/403 → problem+json
        .exceptionHandling(
            eh -> eh.authenticationEntryPoint(problemHandler).accessDeniedHandler(problemHandler))
        .headers(
            headers ->
                headers
                    .contentTypeOptions(Customizer.withDefaults())
                    .frameOptions(f -> f.deny())
                    .httpStrictTransportSecurity(
                        hsts ->
                            hsts.includeSubDomains(h.hsts().includeSubdomains())
                                .preload(h.hsts().preload())
                                .maxAgeInSeconds(h.hsts().maxAge()))
                    .referrerPolicy(rp -> rp.policy(parseReferrerPolicy(h.referrerPolicy())))
                    .permissionsPolicyHeader(pp -> pp.policy(h.permissionsPolicy()))
                    .contentSecurityPolicy(csp -> csp.policyDirectives(h.csp()))
                    .crossOriginOpenerPolicy(
                        coop ->
                            coop.policy(
                                CrossOriginOpenerPolicyHeaderWriter.CrossOriginOpenerPolicy
                                    .SAME_ORIGIN))
                    .addHeaderWriter(new StaticHeadersWriter(X_ROBOTS_TAG, NOINDEX_NOFOLLOW)))
        .build();
  }

  /**
   * Luật của từng đường dẫn, và {@code anyRequest()} cuối cùng từ chối mọi đường dẫn khác: 401 khi
   * chưa đăng nhập, 403 khi đã đăng nhập, dù có handler hay không. Endpoint mới phải có luật ở đây
   * ({@code DenyByDefaultIntegrationTest}). Luật đầu tiên khớp thắng.
   */
  private static void authorizeRequests(
      AuthorizeHttpRequestsConfigurer<HttpSecurity>.AuthorizationManagerRequestMatcherRegistry
          auth) {
    auth
        // === Probe & monitoring ===
        // liveness: HEALTHCHECK của apps/api/Dockerfile. Chỉ đúng hai probe, không
        // /actuator/health/**, để các component khác (db, diskSpace...) vẫn đóng.
        .requestMatchers(
            "/actuator/health",
            "/actuator/health/liveness",
            "/actuator/health/readiness",
            "/actuator/info")
        .permitAll()

        // === API documentation: profile prod tắt nó (application-prod.yml), và path trả 404 ===
        .requestMatchers(
            "/v3/api-docs/**", "/v3/api-docs.yaml", "/swagger-ui/**", "/swagger-ui.html")
        .permitAll()

        // === robots.txt: gốc, không version (ADR-0006), chặn mọi crawler (AC35) ===
        .requestMatchers("/robots.txt")
        .permitAll()

        // === Spring error dispatch (bypass auth tránh recursion) ===
        .requestMatchers("/error")
        .permitAll()

        // === Đăng nhập, làm mới, đăng xuất ===
        .requestMatchers(HttpMethod.POST, TOKEN_PATHS)
        .permitAll()

        // === Cài đặt site và danh mục theme dịp lễ: đọc công khai (NFR10) ===
        // Chỉ GET: PUT .../holiday-theme đóng theo quyền, không lọt qua matcher này.
        .requestMatchers(HttpMethod.GET, SITE_SETTINGS_PATH, HOLIDAY_THEMES_PATH)
        .permitAll()

        // === Đổi theme dịp lễ (AC26) ===
        .requestMatchers(HOLIDAY_THEME_SELECTION_PATH)
        .hasAuthority(HOLIDAY_THEME_UPDATE)

        // === Ảnh (AC44, NFR9 của PCAR-52) ===
        // Tải lên: mọi method đòi quyền, kể cả method không có handler.
        .requestMatchers(IMAGE_UPLOAD_PATHS)
        .hasAuthority(IMAGE_UPLOAD)
        // Đọc theo key: chỉ GET, không cần token.
        .requestMatchers(HttpMethod.GET, MEDIA_PATHS)
        .permitAll()

        // === Tuyến của admin (AC44 của PCAR-52) ===
        // Mọi method đòi quyền, kể cả GET và method không có handler.
        .requestMatchers(ADMIN_ROUTE_PATHS)
        .hasAuthority(ROUTE_MANAGE)

        // === Địa điểm của admin (AC44 của PCAR-52) ===
        // Mọi method đòi quyền, kể cả GET và method không có handler.
        .requestMatchers(ADMIN_PLACE_PATHS)
        .hasAuthority(PLACE_MANAGE)

        // === Tỷ giá của admin (AC44 của PCAR-52) ===
        // Mọi method đòi quyền, kể cả GET và method không có handler.
        .requestMatchers(EXCHANGE_RATE_PATHS)
        .hasAuthority(EXCHANGE_RATE_MANAGE)

        // === Tour của admin (AC18 của PCAR-104) ===
        // Mọi method đòi quyền, kể cả GET và method không có handler.
        .requestMatchers(ADMIN_TOUR_PATHS)
        .hasAuthority(TOUR_MANAGE)

        // === Gói thuê theo giờ của admin (AC18 của PCAR-104) ===
        // Mọi method đòi quyền, kể cả GET và method không có handler.
        .requestMatchers(ADMIN_HOURLY_PACKAGE_PATHS)
        .hasAuthority(HOURLY_HIRE_MANAGE)

        // === Trang thông tin và FAQ của admin (AC30 của PCAR-152) ===
        // Mọi method đòi quyền, kể cả GET và method không có handler.
        .requestMatchers(ADMIN_INFO_PAGE_PATHS)
        .hasAuthority(INFO_PAGE_MANAGE)

        // === Kênh liên hệ và thương hiệu của admin (AC30 của PCAR-152) ===
        // Mọi method đòi quyền, kể cả GET và method không có handler.
        .requestMatchers(ADMIN_SITE_SETTINGS_PATHS)
        .hasAuthority(SITE_SETTINGS_MANAGE)

        // === Loại xe, tài xế và ảnh chân dung của admin (AC20 của PCAR-154) ===
        // Mọi method đòi quyền, kể cả GET và method không có handler.
        .requestMatchers(ADMIN_FLEET_PATHS)
        .hasAuthority(FLEET_MANAGE)

        // === Tuyến công khai (NFR9 của PCAR-52): chỉ GET, không cần token ===
        .requestMatchers(HttpMethod.GET, PUBLIC_ROUTES_PATHS)
        .permitAll()

        // === Tour và gói thuê theo giờ công khai (NFR8 của PCAR-104): chỉ GET, không token ===
        .requestMatchers(HttpMethod.GET, PUBLIC_TRIPS_PATHS)
        .permitAll()

        // === Trang thông tin và FAQ công khai (NFR6 của PCAR-152): chỉ GET, không token ===
        .requestMatchers(HttpMethod.GET, PUBLIC_INFO_PATHS)
        .permitAll()

        // === Loại xe, tài xế và ảnh chân dung công khai (NFR6 của PCAR-154): chỉ GET ===
        .requestMatchers(HttpMethod.GET, PUBLIC_FLEET_PATHS)
        .permitAll()

        // === Tài khoản đang đăng nhập ===
        .requestMatchers(CURRENT_USER_PATHS)
        .authenticated()

        // === Còn lại, gồm mọi /api/** không khai báo ở trên: từ chối (PCAR-153) ===
        .anyRequest()
        .denyAll();
  }

  @Bean
  public CorsConfigurationSource corsConfigurationSource(SecurityProperties props) {
    SecurityProperties.Cors c = props.cors();
    CorsConfiguration cfg = new CorsConfiguration();
    cfg.setAllowedOrigins(c.allowedOrigins());
    cfg.setAllowedMethods(c.allowedMethods());
    cfg.setAllowedHeaders(c.allowedHeaders());
    cfg.setExposedHeaders(c.exposedHeaders());
    cfg.setAllowCredentials(c.allowCredentials());
    cfg.setMaxAge(c.maxAgeSeconds());

    UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
    source.registerCorsConfiguration("/**", cfg);
    return source;
  }

  private static ReferrerPolicyHeaderWriter.ReferrerPolicy parseReferrerPolicy(String raw) {
    if (raw == null || raw.isBlank()) {
      return ReferrerPolicyHeaderWriter.ReferrerPolicy.NO_REFERRER;
    }
    String normalized = raw.trim().toLowerCase().replace('_', '-');
    for (var p : ReferrerPolicyHeaderWriter.ReferrerPolicy.values()) {
      if (p.getPolicy().equalsIgnoreCase(normalized)) {
        return p;
      }
    }
    throw new IllegalArgumentException("Unknown referrer-policy: " + raw);
  }
}
