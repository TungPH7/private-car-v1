package com.tungph7.learnpostgres.feature.route.integration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyMap;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

import com.tungph7.learnpostgres.AbstractContainerBaseTest;
import com.tungph7.learnpostgres.feature.auth.AuthFixtures;
import com.tungph7.learnpostgres.feature.auth.domain.UserAccount;
import com.tungph7.learnpostgres.feature.auth.repository.RefreshTokenRepository;
import com.tungph7.learnpostgres.feature.auth.repository.UserAccountRepository;
import com.tungph7.learnpostgres.feature.auth.service.TokenService;
import com.tungph7.learnpostgres.feature.route.repository.RouteSlugRedirectRepository;
import com.tungph7.learnpostgres.infrastructure.web.RevalidationTag;
import com.tungph7.learnpostgres.infrastructure.web.WebRevalidationClient;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

/**
 * Đổi slug và chuyển hướng 308 end-to-end trên Postgres thật (Story PCAR-94; AC30, NFR17, NFR18;
 * mục Database Changes, phần Chuyển hướng slug của docs/specs/PCAR-52/plan.md): lần lưu tuyến của
 * admin ghi slug cũ vào {@code app.route_slug_redirects} trong transaction của nó, và API công khai
 * trả tuyến với slug đang dùng cho slug cũ, nên web trả 308 một bước tới URL mới. Webhook của web
 * là mock; bảng chuyển hướng là spy, để giả một lỗi giữa chừng.
 *
 * <p>Mỗi test có cùng bộ dữ liệu thử, tạo trước test và xóa sau test:
 *
 * <ul>
 *   <li>{@code ROUTE}: Huế → Hội An, Hiện, giá 4 chỗ; en Đã đăng {@code EN_SLUG}, fr Đã đăng {@code
 *       FR_SLUG}, vi Nháp {@code VI_DRAFT_SLUG} chưa từng đăng, ko, zh, ja chưa có dòng;
 *   <li>{@code OTHER}: Đà Nẵng → Huế, Hiện, giá 4 chỗ; en Đã đăng {@code OTHER_SLUG}, với slug en
 *       cũ {@code OTHER_OLD_SLUG}.
 * </ul>
 */
@SpringBootTest
@AutoConfigureMockMvc
class AdminRouteSlugRedirectIntegrationTest extends AbstractContainerBaseTest {

  private static final String ROUTES_PATH = "/api/v1/admin/routes";
  private static final String PUBLIC_PATH = "/api/v1/routes/{slug}";

  private static final List<String> LOCALES = List.of("en", "vi", "ko", "zh", "ja", "fr");

  private static final UUID HUE = id("5c01");
  private static final UUID HOI_AN = id("5c02");
  private static final UUID DA_NANG = id("5c03");
  private static final List<UUID> PLACES = List.of(HUE, HOI_AN, DA_NANG);

  private static final UUID ROUTE = id("5c11");
  private static final UUID OTHER = id("5c12");
  private static final List<UUID> ROUTES = List.of(ROUTE, OTHER);

  private static final String EN_SLUG = "test-slug-hue-to-hoi-an";
  private static final String FR_SLUG = "test-slug-hue-a-hoi-an";
  private static final String VI_DRAFT_SLUG = "test-slug-hue-den-hoi-an";
  private static final String OTHER_SLUG = "test-slug-da-nang-to-hue";
  private static final String OTHER_OLD_SLUG = "test-slug-danang-to-hue";

  @Autowired MockMvc mockMvc;
  @Autowired ObjectMapper json;
  @Autowired JdbcClient jdbc;
  @Autowired PlatformTransactionManager transactionManager;
  @Autowired UserAccountRepository users;
  @Autowired RefreshTokenRepository refreshTokens;
  @Autowired PasswordEncoder passwordEncoder;
  @Autowired TokenService tokenService;

  @MockitoBean WebRevalidationClient webRevalidation;
  @MockitoSpyBean RouteSlugRedirectRepository redirects;

  private UserAccount admin;

  /** Authorization của một quản trị: ADMIN có quyền route:manage của V22. */
  private String adminBearer;

  @BeforeEach
  void signInAndCreateTheTestRoutes() {
    admin =
        AuthFixtures.saveUser(
            users, passwordEncoder, "route.slug.admin@example.com", "long password", "ADMIN");
    adminBearer = "Bearer " + tokenService.issue(admin).accessToken();

    inTransaction(
        () -> {
          place(HUE, "Hue");
          place(HOI_AN, "Hoi An");
          place(DA_NANG, "Da Nang");

          route(ROUTE, HUE, HOI_AN, 1);
          translation(ROUTE, "en", "PUBLISHED", EN_SLUG);
          translation(ROUTE, "fr", "PUBLISHED", FR_SLUG);
          translation(ROUTE, "vi", "DRAFT", VI_DRAFT_SLUG);

          route(OTHER, DA_NANG, HUE, 2);
          translation(OTHER, "en", "PUBLISHED", OTHER_SLUG);
          redirect("en", OTHER_OLD_SLUG, OTHER);
        });
  }

  @AfterEach
  void deleteTheTestRoutesAndSignOut() {
    // Hikari tắt auto-commit: lệnh xóa cần transaction của nó. Dòng chuyển hướng đi theo tuyến (ON
    // DELETE CASCADE); tuyến do test tạo qua API mang id của admin trong created_by.
    inTransaction(
        () -> {
          jdbc.sql("DELETE FROM app.routes WHERE id IN (:ids) OR created_by = :admin")
              .param("ids", ROUTES)
              .param("admin", admin.getId().toString())
              .update();
          jdbc.sql("DELETE FROM app.places WHERE id IN (:ids)").param("ids", PLACES).update();
        });
    refreshTokens.deleteAll();
    users.deleteAll();
  }

  // ============================================================
  // Một slug cũ
  // ============================================================

  @Test
  @DisplayName("AC30 a new slug of a published translation redirects the old one to the route")
  void update_aNewSlugOfAPublishedTranslation_redirectsTheOldSlugToTheRoute() throws Exception {
    Map<String, Map<String, Object>> translations = translations();
    translations.put("en", published("test-slug-hue-to-hoi-an-private-car"));

    save(translations).andExpect(status().isOk());

    assertThat(redirectRows()).contains("en|" + EN_SLUG + "|" + ROUTE);
    assertThat(redirectRowsOf(ROUTE)).containsExactly("en|" + EN_SLUG + "|" + ROUTE);
    assertThat(publicSlug(EN_SLUG, "en")).isEqualTo("test-slug-hue-to-hoi-an-private-car");
    verify(webRevalidation, times(1)).revalidate(RevalidationTag.ROUTES);
  }

  @Test
  void update_newSlugsInTwoLanguages_redirectsEachOldSlugInItsLanguage() throws Exception {
    Map<String, Map<String, Object>> translations = translations();
    translations.put("en", published("test-slug-hue-to-hoi-an-by-car"));
    translations.put("fr", published("test-slug-hue-a-hoi-an-en-voiture"));

    save(translations).andExpect(status().isOk());

    assertThat(redirectRowsOf(ROUTE))
        .containsExactly("en|" + EN_SLUG + "|" + ROUTE, "fr|" + FR_SLUG + "|" + ROUTE);
    assertThat(publicSlug(FR_SLUG, "fr")).isEqualTo("test-slug-hue-a-hoi-an-en-voiture");
  }

  @Test
  @DisplayName("AC30 two slug changes redirect both old slugs in one step to the slug in use")
  void update_twoSlugChanges_redirectBothOldSlugsInOneStepToTheSlugInUse() throws Exception {
    Map<String, Map<String, Object>> translations = translations();
    translations.put("en", published("test-slug-hue-to-hoi-an-2"));
    save(translations).andExpect(status().isOk());
    translations.put("en", published("test-slug-hue-to-hoi-an-3"));

    save(translations).andExpect(status().isOk());

    assertThat(redirectRowsOf(ROUTE))
        .containsExactly("en|" + EN_SLUG + "|" + ROUTE, "en|test-slug-hue-to-hoi-an-2|" + ROUTE);
    assertThat(publicSlug(EN_SLUG, "en")).isEqualTo("test-slug-hue-to-hoi-an-3");
    assertThat(publicSlug("test-slug-hue-to-hoi-an-2", "en"))
        .isEqualTo("test-slug-hue-to-hoi-an-3");
  }

  @Test
  void update_backToAnOldSlug_removesItsRedirect() throws Exception {
    Map<String, Map<String, Object>> translations = translations();
    translations.put("en", published("test-slug-hue-to-hoi-an-2"));
    save(translations).andExpect(status().isOk());
    translations.put("en", published(EN_SLUG));

    save(translations).andExpect(status().isOk());

    assertThat(redirectRowsOf(ROUTE)).containsExactly("en|test-slug-hue-to-hoi-an-2|" + ROUTE);
    assertThat(publicSlug(EN_SLUG, "en")).isEqualTo(EN_SLUG);
    assertThat(publicSlug("test-slug-hue-to-hoi-an-2", "en")).isEqualTo(EN_SLUG);
  }

  // ============================================================
  // Slug cũ của tuyến khác
  // ============================================================

  @Test
  @DisplayName(
      "NFR18 taking the old slug of another route removes its redirect: the slug in use wins")
  void update_takingTheOldSlugOfAnotherRoute_removesItsRedirect_andTheSlugInUseWins()
      throws Exception {
    Map<String, Map<String, Object>> translations = translations();
    translations.put("en", published(OTHER_OLD_SLUG));

    save(translations).andExpect(status().isOk());

    assertThat(redirectRowsOf(OTHER)).isEmpty();
    assertThat(redirectRowsOf(ROUTE)).containsExactly("en|" + EN_SLUG + "|" + ROUTE);
    JsonNode route = publicRoute(OTHER_OLD_SLUG, "en");
    assertThat(route.get("id").asString()).isEqualTo(ROUTE.toString());
    assertThat(route.get("slug").asString()).isEqualTo(OTHER_OLD_SLUG);
  }

  @Test
  void update_takingTheOldSlugOfAnotherRouteInAnotherLanguage_keepsItsRedirect() throws Exception {
    Map<String, Map<String, Object>> translations = translations();
    translations.put("fr", published(OTHER_OLD_SLUG));

    save(translations).andExpect(status().isOk());

    assertThat(redirectRowsOf(OTHER)).containsExactly("en|" + OTHER_OLD_SLUG + "|" + OTHER);
    assertThat(publicSlug(OTHER_OLD_SLUG, "en")).isEqualTo(OTHER_SLUG);
  }

  @Test
  @DisplayName("NFR18 a new route with the old slug of another route removes its redirect")
  void create_withTheOldSlugOfAnotherRoute_removesItsRedirect() throws Exception {
    Map<String, Map<String, Object>> translations = new LinkedHashMap<>();
    for (String locale : LOCALES) {
      translations.put(locale, blank());
    }
    translations.put("en", published(OTHER_OLD_SLUG));

    mockMvc
        .perform(
            post(ROUTES_PATH)
                .header("Authorization", adminBearer)
                .contentType(MediaType.APPLICATION_JSON)
                .content(body(DA_NANG, HOI_AN, translations, null)))
        .andExpect(status().isCreated());

    assertThat(redirectRows()).noneMatch(row -> row.startsWith("en|" + OTHER_OLD_SLUG + "|"));
  }

  @Test
  void update_retiringASlugThatAStaleRedirectStillHolds_pointsTheRedirectToTheRoute()
      throws Exception {
    // Dòng lệch của dữ liệu cũ: OTHER từng giữ EN_SLUG, và dòng của nó còn khi ROUTE lấy slug đó.
    inTransaction(() -> redirect("en", EN_SLUG, OTHER));
    Map<String, Map<String, Object>> translations = translations();
    translations.put("en", published("test-slug-hue-to-hoi-an-2"));

    save(translations).andExpect(status().isOk());

    assertThat(redirectRowsOf(ROUTE)).containsExactly("en|" + EN_SLUG + "|" + ROUTE);
    assertThat(publicSlug(EN_SLUG, "en")).isEqualTo("test-slug-hue-to-hoi-an-2");
  }

  // ============================================================
  // Bản chưa từng đăng, bản Nháp đã từng đăng, lần lưu không đổi slug
  // ============================================================

  @Test
  @DisplayName("NFR18 a new slug of a draft never published adds no redirect")
  void update_aNewSlugOfADraftNeverPublished_addsNoRedirect() throws Exception {
    Map<String, Map<String, Object>> translations = translations();
    translations.put("vi", draft("test-slug-hue-di-hoi-an"));

    save(translations).andExpect(status().isOk());

    assertThat(redirectRowsOf(ROUTE)).isEmpty();
  }

  @Test
  void update_publishingForTheFirstTimeWithANewSlug_addsNoRedirect() throws Exception {
    Map<String, Map<String, Object>> translations = translations();
    translations.put("vi", published("test-slug-hue-di-hoi-an"));

    save(translations).andExpect(status().isOk());

    assertThat(redirectRowsOf(ROUTE)).isEmpty();
  }

  @Test
  void update_aNewSlugOfADraftPublishedOnce_redirectsTheOldSlug_notFoundWhileADraft()
      throws Exception {
    Map<String, Map<String, Object>> translations = translations();
    translations.put("en", draft("test-slug-hue-to-hoi-an-2"));

    save(translations).andExpect(status().isOk());

    assertThat(redirectRowsOf(ROUTE)).containsExactly("en|" + EN_SLUG + "|" + ROUTE);
    mockMvc
        .perform(get(PUBLIC_PATH, EN_SLUG).param("locale", "en"))
        .andExpect(status().isNotFound())
        .andExpect(jsonPath("$.code").value("RESOURCE_NOT_FOUND"));
  }

  @Test
  void update_clearingTheSlugOfADraftPublishedOnce_redirectsItToTheNextSlug() throws Exception {
    Map<String, Map<String, Object>> translations = translations();
    translations.put("en", draft(null));
    save(translations).andExpect(status().isOk());
    translations.put("en", published("test-slug-hue-to-hoi-an-2"));

    save(translations).andExpect(status().isOk());

    assertThat(redirectRowsOf(ROUTE)).containsExactly("en|" + EN_SLUG + "|" + ROUTE);
    assertThat(publicSlug(EN_SLUG, "en")).isEqualTo("test-slug-hue-to-hoi-an-2");
  }

  @Test
  void update_keepingEverySlug_addsNoRedirect() throws Exception {
    Map<String, Map<String, Object>> translations = translations();
    translations.get("en").put("name", "Hue to Hoi An, over the pass");

    save(translations).andExpect(status().isOk());

    assertThat(redirectRowsOf(ROUTE)).isEmpty();
    assertThat(redirectRowsOf(OTHER)).containsExactly("en|" + OTHER_OLD_SLUG + "|" + OTHER);
  }

  // ============================================================
  // Một transaction (NFR17)
  // ============================================================

  @Test
  @DisplayName(
      "NFR17 a save failing after the redirect of another route is removed changes nothing")
  void update_failingAfterTheRedirectOfAnotherRouteIsRemoved_changesNothing() throws Exception {
    doThrow(new IllegalStateException("Simulated failure"))
        .when(redirects)
        .redirect(any(UUID.class), anyMap());
    Map<String, Map<String, Object>> translations = translations();
    translations.put("en", published(OTHER_OLD_SLUG));

    save(translations)
        .andExpect(status().isInternalServerError())
        .andExpect(jsonPath("$.code").value("INTERNAL_ERROR"));

    verify(redirects).deleteSlugs(anyMap());
    assertThat(redirectRowsOf(OTHER)).containsExactly("en|" + OTHER_OLD_SLUG + "|" + OTHER);
    assertThat(redirectRowsOf(ROUTE)).isEmpty();
    assertThat(enSlug(ROUTE)).isEqualTo(EN_SLUG);
    assertThat(version(ROUTE)).isZero();
    verify(webRevalidation, never()).revalidate(any(RevalidationTag[].class));
  }

  // ============================================================
  // Helpers: forms and requests
  // ============================================================

  /** Bản dịch của {@code ROUTE} như form vừa đọc. */
  private static Map<String, Map<String, Object>> translations() {
    Map<String, Map<String, Object>> translations = new LinkedHashMap<>();
    for (String locale : LOCALES) {
      translations.put(locale, blank());
    }
    translations.put("en", published(EN_SLUG));
    translations.put("vi", draft(VI_DRAFT_SLUG));
    translations.put("fr", published(FR_SLUG));
    return translations;
  }

  /** {@code PUT} của {@code ROUTE} với {@code translations}, ở {@code version} đang lưu. */
  private ResultActions save(Map<String, Map<String, Object>> translations) throws Exception {
    return mockMvc.perform(
        put(ROUTES_PATH + "/" + ROUTE)
            .header("Authorization", adminBearer)
            .contentType(MediaType.APPLICATION_JSON)
            .content(body(HUE, HOI_AN, translations, version(ROUTE))));
  }

  /**
   * Body của form tuyến: Hiện, giá 4 chỗ, không ảnh bìa, không điểm dừng.
   *
   * @param version {@code null} khi thêm tuyến
   */
  private String body(
      UUID origin, UUID destination, Map<String, Map<String, Object>> translations, Long version) {
    Map<String, Object> price = new LinkedHashMap<>();
    price.put("vehicleType", "seat-4");
    price.put("vnd", 1_200_000);
    Map<String, Object> body = new LinkedHashMap<>();
    body.put("originPlaceId", origin.toString());
    body.put("destinationPlaceId", destination.toString());
    body.put("distanceKm", 120);
    body.put("durationMinutes", 180);
    body.put("prices", List.of(price));
    body.put("isVisible", true);
    body.put("coverImageId", null);
    body.put("stopPlaceIds", List.of());
    body.put("translations", translations);
    if (version != null) {
      body.put("version", version);
    }
    return json.writeValueAsString(body);
  }

  private static Map<String, Object> published(String slug) {
    return translationBody("PUBLISHED", slug, "Name " + slug);
  }

  private static Map<String, Object> draft(String slug) {
    return translationBody("DRAFT", slug, "Draft name");
  }

  private static Map<String, Object> blank() {
    return translationBody("DRAFT", null, null);
  }

  private static Map<String, Object> translationBody(String status, String slug, String name) {
    boolean published = "PUBLISHED".equals(status);
    Map<String, Object> translation = new LinkedHashMap<>();
    translation.put("status", status);
    translation.put("slug", slug);
    translation.put("name", name);
    translation.put("seoTitle", published ? "Title " + slug : null);
    translation.put("seoDescription", published ? "Description " + slug : null);
    translation.put("intro", null);
    translation.put("included", List.of());
    translation.put("excluded", List.of());
    return translation;
  }

  /** {@code route} của API công khai cho {@code slug} ở {@code locale}, như web đọc. */
  private JsonNode publicRoute(String slug, String locale) throws Exception {
    String body =
        mockMvc
            .perform(get(PUBLIC_PATH, slug).param("locale", locale))
            .andExpect(status().isOk())
            .andReturn()
            .getResponse()
            .getContentAsString();
    return json.readTree(body).get("route");
  }

  /**
   * Slug đang dùng mà API công khai trả cho {@code slug}: khác {@code slug} thì web trả 308 tới nó.
   */
  private String publicSlug(String slug, String locale) throws Exception {
    return publicRoute(slug, locale).get("slug").asString();
  }

  // ============================================================
  // Helpers: data
  // ============================================================

  private static UUID id(String suffix) {
    return UUID.fromString("01970000-0000-7000-8000-00000000" + suffix);
  }

  /** Mọi dòng chuyển hướng của test, {@code locale|slug|route_id}, theo ngôn ngữ rồi slug. */
  private List<String> redirectRows() {
    return jdbc.sql(
            """
            SELECT concat_ws('|', locale, slug, route_id) FROM app.route_slug_redirects
            WHERE slug LIKE 'test-slug-%' ORDER BY locale, slug
            """)
        .query(String.class)
        .list();
  }

  /** Dòng chuyển hướng trỏ tuyến {@code route}, {@code locale|slug|route_id}. */
  private List<String> redirectRowsOf(UUID route) {
    return jdbc.sql(
            """
            SELECT concat_ws('|', locale, slug, route_id) FROM app.route_slug_redirects
            WHERE route_id = :route ORDER BY locale, slug
            """)
        .param("route", route)
        .query(String.class)
        .list();
  }

  private String enSlug(UUID route) {
    return jdbc.sql(
            "SELECT slug FROM app.route_translations WHERE route_id = :route AND locale = 'en'")
        .param("route", route)
        .query(String.class)
        .single();
  }

  private long version(UUID route) {
    return jdbc.sql("SELECT version FROM app.routes WHERE id = :id")
        .param("id", route)
        .query(Long.class)
        .single();
  }

  private void place(UUID id, String name) {
    jdbc.sql("INSERT INTO app.places (id, is_airport) VALUES (:id, false)")
        .param("id", id)
        .update();
    jdbc.sql(
            "INSERT INTO app.place_translations (place_id, locale, name) VALUES (:id, 'en', :name)")
        .param("id", id)
        .param("name", name)
        .update();
  }

  /** Tuyến Hiện, giá 4 chỗ, không ảnh bìa. */
  private void route(UUID id, UUID origin, UUID destination, int order) {
    jdbc.sql(
            """
            INSERT INTO app.routes (id, origin_place_id, destination_place_id, distance_km,
                                    duration_minutes, is_visible, position)
            VALUES (:id, :origin, :destination, 120, 180, true, :position)
            """)
        .param("id", id)
        .param("origin", origin)
        .param("destination", destination)
        // Xa các position mà test khác có thể dùng.
        .param("position", 75_000 + order)
        .update();
    jdbc.sql(
            """
            INSERT INTO app.route_prices (route_id, vehicle_type, price_vnd)
            VALUES (:route, 'seat-4', 1200000)
            """)
        .param("route", id)
        .update();
  }

  /** Bản Đã đăng có {@code published_at}; bản Nháp chưa từng đăng. Chữ khớp {@link #published}. */
  private void translation(UUID route, String locale, String status, String slug) {
    boolean published = "PUBLISHED".equals(status);
    jdbc.sql(
            """
            INSERT INTO app.route_translations (route_id, locale, status, published_at, slug,
                                                name, seo_title, seo_description)
            VALUES (:route, :locale, :status, CASE WHEN :published THEN now() END,
                    :slug, :name, :title, :description)
            """)
        .param("route", route)
        .param("locale", locale)
        .param("status", status)
        .param("published", published)
        .param("slug", slug)
        .param("name", published ? "Name " + slug : "Draft name")
        .param("title", published ? "Title " + slug : null)
        .param("description", published ? "Description " + slug : null)
        .update();
  }

  private void redirect(String locale, String slug, UUID route) {
    jdbc.sql(
            """
            INSERT INTO app.route_slug_redirects (locale, slug, route_id)
            VALUES (:locale, :slug, :route)
            """)
        .param("locale", locale)
        .param("slug", slug)
        .param("route", route)
        .update();
  }

  /** Hikari của app tắt auto-commit: câu ghi cần transaction của chính nó để request thấy. */
  private void inTransaction(Runnable writes) {
    new TransactionTemplate(transactionManager).executeWithoutResult(status -> writes.run());
  }
}
