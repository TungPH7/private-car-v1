package com.tungph7.learnpostgres.feature.route.integration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyMap;
import static org.mockito.Mockito.clearInvocations;
import static org.mockito.Mockito.doReturn;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.Instant;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.function.Consumer;
import java.util.stream.Stream;
import java.util.stream.StreamSupport;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.MethodSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

import com.tungph7.learnpostgres.AbstractContainerBaseTest;
import com.tungph7.learnpostgres.feature.auth.AuthFixtures;
import com.tungph7.learnpostgres.feature.auth.domain.UserAccount;
import com.tungph7.learnpostgres.feature.auth.repository.RefreshTokenRepository;
import com.tungph7.learnpostgres.feature.auth.repository.UserAccountRepository;
import com.tungph7.learnpostgres.feature.auth.service.TokenService;
import com.tungph7.learnpostgres.feature.media.repository.ImageRepository;
import com.tungph7.learnpostgres.feature.media.service.ImageFixtures;
import com.tungph7.learnpostgres.feature.route.repository.AdminRouteQueryRepository;
import com.tungph7.learnpostgres.infrastructure.media.MediaStorage;
import com.tungph7.learnpostgres.infrastructure.media.S3Mock;
import com.tungph7.learnpostgres.infrastructure.media.StoredMedia;
import com.tungph7.learnpostgres.infrastructure.web.RevalidationTag;
import com.tungph7.learnpostgres.infrastructure.web.WebRevalidationClient;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

/**
 * Thêm, đọc và sửa một tuyến trong admin end-to-end trên Postgres thật (API Contract "Tuyến của
 * admin" của docs/specs/PCAR-52/plan.md, {@code GET} một tuyến, {@code POST}, {@code PUT}; AC40 tới
 * AC44, NFR10, NFR11, NFR17): bảng của V22, quyền {@code route:manage} của SecurityConfig, token
 * thật, hình JSON của hợp đồng, và ảnh bìa tải lên S3Mock rồi gắn vào tuyến. Webhook của web là
 * mock: test kiểm api nhờ web làm mới tag {@code routes} sau khi commit. Bảng ảnh và truy vấn slug
 * là spy, để giả một lỗi giữa chừng và một lần lưu đua nhau.
 *
 * <p>Mỗi test có cùng bộ dữ liệu thử, tạo trước test và xóa sau test:
 *
 * <ul>
 *   <li>{@code ROUTE}: Huế → Hội An qua {@code HAI_VAN} rồi {@code LANG_CO}, Hiện, giá 4 và 7 chỗ,
 *       ảnh bìa {@code COVER}; en và fr Đã đăng, vi Nháp chưa có slug, ko, zh, ja chưa có dòng;
 *   <li>{@code OTHER}: Đà Nẵng → Huế, Ẩn, không giá; en Nháp có slug, vi Đã đăng;
 *   <li>{@code UNATTACHED}: ảnh chưa gắn; {@code ATTACHED_ELSEWHERE}: ảnh đang gắn ở chỗ khác;
 *       {@code RETIRED}: ảnh đã thôi dùng.
 * </ul>
 */
@SpringBootTest
@AutoConfigureMockMvc
class AdminRouteEditIntegrationTest extends AbstractContainerBaseTest {

  private static final String ROUTES_PATH = "/api/v1/admin/routes";
  private static final String UPLOAD_PATH = "/api/v1/admin/images";

  private static final List<String> LOCALES = List.of("en", "vi", "ko", "zh", "ja", "fr");

  private static final String BUCKET = S3Mock.newBucket();

  private static final UUID COVER = id("d001");
  private static final UUID UNATTACHED = id("d002");
  private static final UUID ATTACHED_ELSEWHERE = id("d003");
  private static final UUID RETIRED = id("d004");
  private static final List<UUID> IMAGES = List.of(COVER, UNATTACHED, ATTACHED_ELSEWHERE, RETIRED);

  private static final UUID HUE = id("d101");
  private static final UUID HOI_AN = id("d102");
  private static final UUID DA_NANG = id("d103");
  private static final UUID HAI_VAN = id("d104");
  private static final UUID LANG_CO = id("d105");
  private static final List<UUID> PLACES = List.of(HUE, HOI_AN, DA_NANG, HAI_VAN, LANG_CO);

  private static final UUID ROUTE = id("d201");
  private static final UUID OTHER = id("d202");
  private static final List<UUID> ROUTES = List.of(ROUTE, OTHER);

  private static final Instant EN_PUBLISHED_AT = Instant.parse("2026-12-01T03:00:00Z");
  private static final Instant FR_PUBLISHED_AT = Instant.parse("2026-12-02T03:00:00Z");

  @DynamicPropertySource
  static void imagesInS3Mock(DynamicPropertyRegistry registry) {
    registry.add("app.media.storage", () -> "s3");
    registry.add("app.media.s3.bucket", () -> BUCKET);
    registry.add("app.media.s3.region", () -> S3Mock.REGION);
    registry.add("app.media.s3.access-key-id", () -> S3Mock.ACCESS_KEY_ID);
    registry.add("app.media.s3.secret-access-key", () -> S3Mock.SECRET_ACCESS_KEY);
    registry.add("app.media.s3.endpoint", S3Mock::endpoint);
  }

  @Autowired MockMvc mockMvc;
  @Autowired ObjectMapper json;
  @Autowired JdbcClient jdbc;
  @Autowired PlatformTransactionManager transactionManager;
  @Autowired UserAccountRepository users;
  @Autowired RefreshTokenRepository refreshTokens;
  @Autowired PasswordEncoder passwordEncoder;
  @Autowired TokenService tokenService;
  @Autowired MediaStorage storage;

  @MockitoBean WebRevalidationClient webRevalidation;
  @MockitoSpyBean ImageRepository images;
  @MockitoSpyBean AdminRouteQueryRepository queries;

  private UserAccount admin;

  /** Authorization của một quản trị: ADMIN có quyền route:manage của V22. */
  private String adminBearer;

  /** Authorization của một tài khoản CUSTOMER: token hợp lệ, không có quyền route:manage. */
  private String customerBearer;

  @BeforeEach
  void signInAndCreateTheTestRoutes() {
    admin =
        AuthFixtures.saveUser(
            users, passwordEncoder, "route.edit.admin@example.com", "long password", "ADMIN");
    adminBearer = "Bearer " + tokenService.issue(admin).accessToken();
    UserAccount customer =
        AuthFixtures.saveUser(
            users, passwordEncoder, "route.edit.customer@example.com", "long password", "CUSTOMER");
    customerBearer = "Bearer " + tokenService.issue(customer).accessToken();

    inTransaction(
        () -> {
          image(COVER, "d0000000000000000000000000000001", true, false);
          image(UNATTACHED, "d0000000000000000000000000000002", false, false);
          image(ATTACHED_ELSEWHERE, "d0000000000000000000000000000003", true, false);
          image(RETIRED, "d0000000000000000000000000000004", true, true);

          place(HUE, "Hue", "Huế");
          place(HOI_AN, "Hoi An", "Hội An");
          place(DA_NANG, "Da Nang", "Đà Nẵng");
          place(HAI_VAN, "Hai Van Pass", "Đèo Hải Vân");
          place(LANG_CO, "Lang Co", "Lăng Cô");

          route(ROUTE, HUE, HOI_AN, 1, true, COVER);
          price(ROUTE, "seat-7", 1_500_000);
          price(ROUTE, "seat-4", 1_200_000);
          stop(ROUTE, 1, HAI_VAN);
          stop(ROUTE, 2, LANG_CO);
          translation(
              ROUTE,
              "en",
              EN_PUBLISHED_AT,
              "test-edit-hue-to-hoi-an",
              "Hue to Hoi An",
              "Hue to Hoi An by private car",
              "Private car from Hue to Hoi An.",
              "Over the Hai Van Pass.",
              List.of("Fuel and driver", "Tolls"),
              List.of("Entrance tickets"));
          translation(
              ROUTE, "vi", null, null, "Huế đến Hội An", null, null, null, List.of(), List.of());
          translation(
              ROUTE,
              "fr",
              FR_PUBLISHED_AT,
              "test-edit-hue-a-hoi-an",
              "Hué à Hoi An",
              "Hué à Hoi An en voiture",
              "Voiture privée de Hué à Hoi An.",
              null,
              List.of(),
              List.of());

          route(OTHER, DA_NANG, HUE, 2, false, null);
          draftTranslation(OTHER, "en", "test-edit-da-nang-to-hue", "Da Nang to Hue");
          translation(
              OTHER,
              "vi",
              Instant.parse("2026-12-03T03:00:00Z"),
              "test-edit-da-nang-den-hue",
              "Đà Nẵng đến Huế",
              "Đà Nẵng đến Huế bằng xe riêng",
              "Xe riêng từ Đà Nẵng đến Huế.",
              null,
              List.of(),
              List.of());
        });
  }

  @AfterEach
  void deleteTheTestRoutesAndSignOut() {
    // Hikari tắt auto-commit: lệnh xóa cần transaction của nó. Tuyến và ảnh do test tạo qua API
    // mang id của admin trong created_by.
    inTransaction(
        () -> {
          jdbc.sql("DELETE FROM app.routes WHERE id IN (:ids) OR created_by = :admin")
              .param("ids", ROUTES)
              .param("admin", admin.getId().toString())
              .update();
          jdbc.sql("DELETE FROM app.places WHERE id IN (:ids)").param("ids", PLACES).update();
          jdbc.sql("DELETE FROM app.images WHERE id IN (:ids) OR created_by = :admin")
              .param("ids", IMAGES)
              .param("admin", admin.getId().toString())
              .update();
        });
    for (StoredMedia object : storage.list("")) {
      storage.delete(object.key());
    }
    refreshTokens.deleteAll();
    users.deleteAll();
  }

  // ============================================================
  // GET /api/v1/admin/routes/{routeId}
  // ============================================================

  @Test
  void get_givesEveryFieldOfAdminRoute() throws Exception {
    JsonNode route = read(getOne(ROUTE));

    assertThat(route.propertyNames())
        .containsExactlyInAnyOrder(
            "id",
            "position",
            "originPlaceId",
            "destinationPlaceId",
            "distanceKm",
            "durationMinutes",
            "prices",
            "isVisible",
            "stopPlaceIds",
            "coverImage",
            "translations",
            "version",
            "updatedAt");
    assertThat(route.get("id").asString()).isEqualTo(ROUTE.toString());
    assertThat(route.get("position").asInt()).isEqualTo(position(ROUTE));
    assertThat(route.get("originPlaceId").asString()).isEqualTo(HUE.toString());
    assertThat(route.get("destinationPlaceId").asString()).isEqualTo(HOI_AN.toString());
    assertThat(route.get("distanceKm").asInt()).isEqualTo(120);
    assertThat(route.get("durationMinutes").asInt()).isEqualTo(180);
    assertThat(route.get("isVisible").asBoolean()).isTrue();
  }

  @Test
  void get_givesThePricesInTheOrderOfTheVehicleTypes_andTheStopsInTheirOrder() throws Exception {
    JsonNode route = read(getOne(ROUTE));

    JsonNode prices = route.get("prices");
    assertThat(prices.get(0).propertyNames()).containsExactlyInAnyOrder("vehicleType", "vnd");
    assertThat(texts(prices, "vehicleType")).containsExactly("seat-4", "seat-7");
    assertThat(prices.get(0).get("vnd").asInt()).isEqualTo(1_200_000);
    assertThat(prices.get(1).get("vnd").asInt()).isEqualTo(1_500_000);
    assertThat(texts(route.get("stopPlaceIds")))
        .containsExactly(HAI_VAN.toString(), LANG_CO.toString());
  }

  @Test
  void get_givesTheSixTranslationsInTheirOrder_withEveryField() throws Exception {
    JsonNode translations = read(getOne(ROUTE)).get("translations");

    assertThat(translations.propertyNames()).containsExactlyElementsOf(LOCALES);
    JsonNode en = translations.get("en");
    assertThat(en.propertyNames())
        .containsExactlyInAnyOrder(
            "status",
            "slug",
            "name",
            "seoTitle",
            "seoDescription",
            "intro",
            "included",
            "excluded",
            "publishedAt");
    assertThat(en.get("status").asString()).isEqualTo("PUBLISHED");
    assertThat(en.get("slug").asString()).isEqualTo("test-edit-hue-to-hoi-an");
    assertThat(en.get("name").asString()).isEqualTo("Hue to Hoi An");
    assertThat(en.get("seoTitle").asString()).isEqualTo("Hue to Hoi An by private car");
    assertThat(en.get("seoDescription").asString()).isEqualTo("Private car from Hue to Hoi An.");
    assertThat(en.get("intro").asString()).isEqualTo("Over the Hai Van Pass.");
    assertThat(texts(en.get("included"))).containsExactly("Fuel and driver", "Tolls");
    assertThat(texts(en.get("excluded"))).containsExactly("Entrance tickets");
    assertThat(Instant.parse(en.get("publishedAt").asString())).isEqualTo(EN_PUBLISHED_AT);
  }

  @Test
  void get_givesALanguageWithoutTranslationAsABlankDraft() throws Exception {
    JsonNode ko = read(getOne(ROUTE)).get("translations").get("ko");

    assertThat(ko.get("status").asString()).isEqualTo("DRAFT");
    for (String field : List.of("slug", "name", "seoTitle", "seoDescription", "intro")) {
      assertThat(ko.get(field).isNull()).as(field).isTrue();
    }
    assertThat(ko.get("included").isEmpty()).isTrue();
    assertThat(ko.get("excluded").isEmpty()).isTrue();
    assertThat(ko.get("publishedAt").isNull()).isTrue();
    JsonNode vi = read(getOne(ROUTE)).get("translations").get("vi");
    assertThat(vi.get("name").asString()).isEqualTo("Huế đến Hội An");
    assertThat(vi.get("slug").isNull()).isTrue();
  }

  @Test
  void get_givesTheCoverImageByItsIdKeyAndSize_orNull() throws Exception {
    JsonNode cover = read(getOne(ROUTE)).get("coverImage");

    assertThat(cover.propertyNames()).containsExactlyInAnyOrder("id", "key", "width", "height");
    assertThat(cover.get("id").asString()).isEqualTo(COVER.toString());
    assertThat(cover.get("key").asString()).isEqualTo("d0000000000000000000000000000001");
    assertThat(cover.get("width").asInt()).isEqualTo(2048);
    assertThat(cover.get("height").asInt()).isEqualTo(1365);
    JsonNode other = read(getOne(OTHER));
    assertThat(other.has("coverImage")).isTrue();
    assertThat(other.get("coverImage").isNull()).isTrue();
    assertThat(other.get("prices").isEmpty()).isTrue();
    assertThat(other.get("stopPlaceIds").isEmpty()).isTrue();
  }

  @Test
  void get_givesTheVersionAndTheTimeOfTheLastSave() throws Exception {
    JsonNode route = read(getOne(ROUTE));

    assertThat(route.get("version").asLong()).isZero();
    assertThat(Instant.parse(route.get("updatedAt").asString()))
        .isEqualTo(updatedAt(ROUTE).toInstant());
  }

  @Test
  void get_answersAsJsonThatNoCacheKeeps() throws Exception {
    mockMvc
        .perform(getOne(ROUTE))
        .andExpect(status().isOk())
        .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_JSON))
        .andExpect(
            result ->
                assertThat(result.getResponse().getHeader("Cache-Control")).contains("no-store"));
  }

  @Test
  void get_anUnknownRoute_isNotFound() throws Exception {
    mockMvc
        .perform(getOne(id("d2ff")))
        .andExpect(status().isNotFound())
        .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
        .andExpect(jsonPath("$.code").value("RESOURCE_NOT_FOUND"));
  }

  @Test
  void get_aMalformedId_givesABadRequest() throws Exception {
    mockMvc
        .perform(get(ROUTES_PATH + "/not-a-uuid").header("Authorization", adminBearer))
        .andExpect(status().isBadRequest())
        .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON));
  }

  // ============================================================
  // POST /api/v1/admin/routes
  // ============================================================

  @Test
  @DisplayName("AC40 create gives 201 with the new route, hidden, last on the web")
  void create_gives201WithTheNewRoute_hiddenAndLastOnTheWeb() throws Exception {
    int last = lastPosition();

    ResultActions result =
        mockMvc
            .perform(create(newRoute().json()))
            .andExpect(status().isCreated())
            .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_JSON));

    JsonNode route = json.readTree(result.andReturn().getResponse().getContentAsString());
    String id = route.get("id").asString();
    result.andExpect(header().string("Location", ROUTES_PATH + "/" + id));
    assertThat(route.get("isVisible").asBoolean()).isFalse();
    assertThat(route.get("position").asInt()).isEqualTo(last + 1);
    assertThat(route.get("version").asLong()).isZero();
    JsonNode en = route.get("translations").get("en");
    assertThat(en.get("status").asString()).isEqualTo("PUBLISHED");
    assertThat(en.get("slug").asString()).isEqualTo("test-edit-new-route");
    assertThat(en.get("publishedAt").isNull()).isFalse();
    assertThat(route.get("translations").get("vi").get("publishedAt").isNull()).isTrue();
  }

  @Test
  @DisplayName("AC40 create saves the route, its prices, stops and translations, by the admin")
  void create_savesTheRouteItsPricesStopsAndTranslations() throws Exception {
    UUID id = created(newRoute().json());

    assertThat(routeColumn(id, "origin_place_id")).isEqualTo(DA_NANG.toString());
    assertThat(routeColumn(id, "destination_place_id")).isEqualTo(HOI_AN.toString());
    assertThat(routeColumn(id, "distance_km")).isEqualTo("30");
    assertThat(routeColumn(id, "duration_minutes")).isEqualTo("45");
    assertThat(routeColumn(id, "is_visible")).isEqualTo("false");
    assertThat(routeColumn(id, "cover_image_id")).isNull();
    assertThat(routeColumn(id, "created_by")).isEqualTo(admin.getId().toString());
    assertThat(prices(id)).containsExactly("seat-4=900000");
    assertThat(stops(id)).containsExactly("1=" + HAI_VAN);
    assertThat(translationColumn(id, "en", "status")).isEqualTo("PUBLISHED");
    assertThat(translationColumn(id, "en", "published_at")).isNotNull();
    assertThat(translationColumn(id, "en", "seo_description"))
        .isEqualTo("Private car from Da Nang to Hoi An.");
    assertThat(translationLocales(id)).containsExactly("en");
    assertThat(read(list()).toString()).contains(id.toString());
  }

  @Test
  @DisplayName("AC41 create a published translation without intro or lists, visible without cover")
  void create_aPublishedTranslationWithoutIntroOrLists_onAVisibleRouteWithoutCover_saves()
      throws Exception {
    RouteForm form = newRoute();
    form.visible = true;
    form.translation("en").put("intro", null);
    form.translation("en").put("included", List.of());
    form.translation("en").put("excluded", List.of());

    JsonNode route = createdBody(form.json());

    assertThat(route.get("isVisible").asBoolean()).isTrue();
    assertThat(route.get("coverImage").isNull()).isTrue();
    assertThat(route.get("translations").get("en").get("intro").isNull()).isTrue();
    assertThat(route.get("translations").get("en").get("included").isEmpty()).isTrue();
  }

  @Test
  @DisplayName("AC41 create a draft without slug, name, title or meta description saves")
  void create_aDraftWithoutSlugNameTitleOrDescription_saves() throws Exception {
    RouteForm form = newRoute();
    form.translations.put("en", blankTranslation());
    form.translations.put("vi", draft(null, "Đà Nẵng đến Hội An"));

    UUID id = created(form.json());

    assertThat(translationLocales(id)).containsExactly("vi");
    assertThat(translationColumn(id, "vi", "slug")).isNull();
    assertThat(translationColumn(id, "vi", "name")).isEqualTo("Đà Nẵng đến Hội An");
  }

  @Test
  void create_stripsTheSpaces_savesABlankTextAsNull_andDropsBlankLines() throws Exception {
    RouteForm form = newRoute();
    Map<String, Object> en = form.translation("en");
    en.put("slug", "  test-edit-new-route\t");
    en.put("name", "\n Da Nang to Hoi An ");
    en.put("intro", " \n\t ");
    en.put("included", List.of(" Fuel and driver ", "", "   ", "Tolls"));

    UUID id = created(form.json());

    assertThat(translationColumn(id, "en", "slug")).isEqualTo("test-edit-new-route");
    assertThat(translationColumn(id, "en", "name")).isEqualTo("Da Nang to Hoi An");
    assertThat(translationColumn(id, "en", "intro")).isNull();
    assertThat(translationColumn(id, "en", "included")).isEqualTo("{\"Fuel and driver\",Tolls}");
  }

  static Stream<Arguments> wrongForms() {
    return Stream.of(
        Arguments.of(
            "the origin as the destination",
            "destinationPlaceId",
            (Consumer<RouteForm>) f -> f.destination = f.origin),
        Arguments.of(
            "a price of 999",
            "prices[0].vnd",
            (Consumer<RouteForm>) f -> f.prices = List.of(price("seat-4", 999))),
        Arguments.of(
            "a price of 100000001",
            "prices[1].vnd",
            (Consumer<RouteForm>)
                f -> f.prices = List.of(price("seat-4", 900_000), price("seat-7", 100_000_001))),
        Arguments.of(
            "a price of 1200000.5",
            "prices[0].vnd",
            (Consumer<RouteForm>) f -> f.prices = List.of(price("seat-4", 1_200_000.5))),
        Arguments.of(
            "a visible route without prices",
            "isVisible",
            (Consumer<RouteForm>)
                f -> {
                  f.visible = true;
                  f.prices = List.of();
                }),
        Arguments.of(
            "a slug with a capital",
            "translations.en.slug",
            (Consumer<RouteForm>) f -> f.translation("en").put("slug", "Test-edit-new-route")),
        Arguments.of(
            "a slug with an accent",
            "translations.en.slug",
            (Consumer<RouteForm>) f -> f.translation("en").put("slug", "test-edit-đà-nẵng")),
        Arguments.of(
            "a slug of 101",
            "translations.en.slug",
            (Consumer<RouteForm>) f -> f.translation("en").put("slug", "t".repeat(101))),
        Arguments.of("no origin", "originPlaceId", (Consumer<RouteForm>) f -> f.origin = null),
        Arguments.of(
            "no place at all",
            "destinationPlaceId",
            (Consumer<RouteForm>)
                f -> {
                  f.origin = null;
                  f.destination = null;
                  f.stops = List.of();
                }),
        Arguments.of(
            "no destination",
            "destinationPlaceId",
            (Consumer<RouteForm>) f -> f.destination = null),
        Arguments.of("no distance", "distanceKm", (Consumer<RouteForm>) f -> f.distanceKm = null),
        Arguments.of(
            "no duration", "durationMinutes", (Consumer<RouteForm>) f -> f.durationMinutes = null),
        Arguments.of("distance 0", "distanceKm", (Consumer<RouteForm>) f -> f.distanceKm = 0),
        Arguments.of("distance 2001", "distanceKm", (Consumer<RouteForm>) f -> f.distanceKm = 2001),
        Arguments.of(
            "duration 0", "durationMinutes", (Consumer<RouteForm>) f -> f.durationMinutes = 0),
        Arguments.of(
            "duration 2881",
            "durationMinutes",
            (Consumer<RouteForm>) f -> f.durationMinutes = 2881),
        Arguments.of(
            "a published translation without slug",
            "translations.en.slug",
            (Consumer<RouteForm>) f -> f.translation("en").put("slug", " ")),
        Arguments.of(
            "a published translation without name",
            "translations.en.name",
            (Consumer<RouteForm>) f -> f.translation("en").put("name", null)),
        Arguments.of(
            "a published translation without title",
            "translations.en.seoTitle",
            (Consumer<RouteForm>) f -> f.translation("en").put("seoTitle", "")),
        Arguments.of(
            "a published translation without meta description",
            "translations.en.seoDescription",
            (Consumer<RouteForm>) f -> f.translation("en").put("seoDescription", null)),
        Arguments.of(
            "an unknown stop",
            "stopPlaceIds[0]",
            (Consumer<RouteForm>) f -> f.stops = List.of(id("d1ff").toString())),
        Arguments.of(
            "21 stops",
            "stopPlaceIds",
            (Consumer<RouteForm>) f -> f.stops = Collections.nCopies(21, HAI_VAN.toString())),
        Arguments.of(
            "a title of 121",
            "translations.en.seoTitle",
            (Consumer<RouteForm>) f -> f.translation("en").put("seoTitle", "t".repeat(121))),
        Arguments.of(
            "a meta description of 321",
            "translations.en.seoDescription",
            (Consumer<RouteForm>) f -> f.translation("en").put("seoDescription", "d".repeat(321))),
        Arguments.of(
            "no translation for ja",
            "translations.ja",
            (Consumer<RouteForm>) f -> f.translations.remove("ja")));
  }

  @ParameterizedTest(name = "AC41 create with {0} fails at {1} and saves nothing")
  @MethodSource("wrongForms")
  void create_withAWrongField_failsAtThatFieldAndSavesNothing(
      String name, String field, Consumer<RouteForm> change) throws Exception {
    RouteForm form = newRoute();
    change.accept(form);

    expectValidationFailedAndNothingSaved(create(form.json()), field);
  }

  static Stream<Arguments> formsAtTheLimits() {
    return Stream.of(
        Arguments.of(
            "prices of 1000 and 100000000",
            (Consumer<RouteForm>)
                f -> f.prices = List.of(price("seat-4", 1_000), price("seat-7", 100_000_000))),
        Arguments.of(
            "a distance of 1 and a duration of 2880",
            (Consumer<RouteForm>)
                f -> {
                  f.distanceKm = 1;
                  f.durationMinutes = 2880;
                }),
        Arguments.of(
            "a distance of 2000 and a duration of 1",
            (Consumer<RouteForm>)
                f -> {
                  f.distanceKm = 2000;
                  f.durationMinutes = 1;
                }),
        Arguments.of(
            "a slug of 100",
            (Consumer<RouteForm>) f -> f.translation("en").put("slug", "t".repeat(100))),
        Arguments.of(
            "20 stops",
            (Consumer<RouteForm>) f -> f.stops = Collections.nCopies(20, LANG_CO.toString())),
        Arguments.of(
            "a title of 120 and a meta description of 320",
            (Consumer<RouteForm>)
                f -> {
                  f.translation("en").put("seoTitle", "t".repeat(120));
                  f.translation("en").put("seoDescription", "d".repeat(320));
                }));
  }

  @ParameterizedTest(name = "AC41 create with {0} saves")
  @MethodSource("formsAtTheLimits")
  void create_withValuesAtTheLimits_saves(String name, Consumer<RouteForm> change)
      throws Exception {
    RouteForm form = newRoute();
    change.accept(form);

    UUID id = created(form.json());

    assertThat(routeColumn(id, "id")).isEqualTo(id.toString());
  }

  @Test
  @DisplayName("AC41 create reports every wrong field at once")
  void create_reportsEveryWrongFieldAtOnce() throws Exception {
    RouteForm form = newRoute();
    form.destination = form.origin;
    form.prices = List.of(price("seat-4", 999));
    form.translation("en").put("slug", "Not A Slug");
    form.translations.put("fr", published(null, null));

    String errors =
        expectValidationFailedAndNothingSaved(create(form.json()), "destinationPlaceId");

    assertThat(errors)
        .contains(
            "\"prices[0].vnd\"",
            "\"translations.en.slug\"",
            "\"translations.fr.slug\"",
            "\"translations.fr.name\"");
  }

  @Test
  @DisplayName("AC41 create with the slug of another route in the language gives ROUTE_SLUG_TAKEN")
  void create_withTheSlugOfAnotherRouteInTheSameLanguage_givesRouteSlugTakenAndSavesNothing()
      throws Exception {
    RouteForm form = newRoute();
    form.translation("en").put("slug", "test-edit-hue-to-hoi-an");

    expectSlugTakenAndNothingSaved(create(form.json()), "en", "test-edit-hue-to-hoi-an");
  }

  @Test
  void create_withTheSlugOfADraftOfAnotherRoute_givesRouteSlugTaken() throws Exception {
    RouteForm form = newRoute();
    form.translations.put("en", draft("test-edit-da-nang-to-hue", "Draft"));

    expectSlugTakenAndNothingSaved(create(form.json()), "en", "test-edit-da-nang-to-hue");
  }

  @Test
  void create_withTheSlugOfAnotherRouteInAnotherLanguage_saves() throws Exception {
    RouteForm form = newRoute();
    form.translation("en").put("slug", "test-edit-hue-a-hoi-an");

    UUID id = created(form.json());

    assertThat(translationColumn(id, "en", "slug")).isEqualTo("test-edit-hue-a-hoi-an");
  }

  @Test
  @DisplayName("AC41 two saves racing for a slug: the unique key stops one, ROUTE_SLUG_TAKEN")
  void create_racingAnotherSaveForTheSlug_isStoppedByTheUniqueKeyAndGivesRouteSlugTaken()
      throws Exception {
    // The other save commits between the check and the insert: the check sees no holder.
    doReturn(List.of()).when(queries).slugHolders(anyMap());
    RouteForm form = newRoute();
    form.translation("en").put("slug", "test-edit-hue-to-hoi-an");

    expectSlugTakenAndNothingSaved(create(form.json()), "en", "test-edit-hue-to-hoi-an");
  }

  @Test
  void create_withAnUploadedCover_attachesIt() throws Exception {
    JsonNode uploaded = upload();
    UUID imageId = UUID.fromString(uploaded.get("id").asString());
    RouteForm form = newRoute();
    form.cover = imageId.toString();

    JsonNode route = createdBody(form.json());

    assertThat(route.get("coverImage").get("id").asString()).isEqualTo(imageId.toString());
    assertThat(route.get("coverImage").get("key").asString())
        .isEqualTo(uploaded.get("key").asString());
    assertThat(attachedAt(imageId)).isNotNull();
    assertThat(retiredAt(imageId)).isNull();
  }

  static Stream<Arguments> coversThatCannotBeAttached() {
    return Stream.of(
        Arguments.of("attached to another route", COVER),
        Arguments.of("attached elsewhere", ATTACHED_ELSEWHERE),
        Arguments.of("retired", RETIRED),
        Arguments.of("unknown or cleaned up", id("d0ff")));
  }

  @ParameterizedTest(name = "AC41 create with a cover {0} fails at coverImageId, saves nothing")
  @MethodSource("coversThatCannotBeAttached")
  void create_withACoverThatCannotBeAttached_failsAtCoverImageIdAndSavesNothing(
      String why, UUID imageId) throws Exception {
    RouteForm form = newRoute();
    form.cover = imageId.toString();

    expectValidationFailedAndNothingSaved(create(form.json()), "coverImageId");
  }

  @Test
  @DisplayName("AC40 create asks the web to revalidate the routes after the commit")
  void create_asksTheWebToRevalidateTheRoutesAfterTheCommit() throws Exception {
    created(newRoute().json());

    verify(webRevalidation, times(1)).revalidate(RevalidationTag.ROUTES);
  }

  @Test
  void create_twoRoutes_putsEachLastOnTheWeb() throws Exception {
    UUID first = created(newRoute().json());
    RouteForm second = newRoute();
    second.translation("en").put("slug", "test-edit-second-new-route");

    UUID next = created(second.json());

    assertThat(position(next)).isEqualTo(position(first) + 1);
  }

  @Test
  void create_withAMalformedBody_givesABadRequest() throws Exception {
    expectProblemAndNothingChanged(create("{\"originPlaceId\": "), 400, "MALFORMED_REQUEST");
  }

  // ============================================================
  // PUT /api/v1/admin/routes/{routeId}
  // ============================================================

  @Test
  void update_savesTheNewContentAndGivesTheNextVersion() throws Exception {
    RouteForm form = route();
    form.distanceKm = 125;
    form.translation("en").put("name", "Hue to Hoi An, over the pass");

    JsonNode route = read(update(ROUTE, form.json()));

    assertThat(route.get("version").asLong()).isEqualTo(1);
    assertThat(route.get("distanceKm").asInt()).isEqualTo(125);
    assertThat(route.get("translations").get("en").get("name").asString())
        .isEqualTo("Hue to Hoi An, over the pass");
    assertThat(routeColumn(ROUTE, "distance_km")).isEqualTo("125");
    assertThat(translationColumn(ROUTE, "en", "name")).isEqualTo("Hue to Hoi An, over the pass");
    assertThat(routeColumn(ROUTE, "updated_by")).isEqualTo(admin.getId().toString());
    assertThat(Instant.parse(route.get("updatedAt").asString()))
        .isEqualTo(updatedAt(ROUTE).toInstant());
  }

  @Test
  void update_sendingBackWhatGetGave_changesNothingAndDoesNotAskTheWeb() throws Exception {
    List<Object> before = snapshot();

    JsonNode route = read(update(ROUTE, formOf(read(getOne(ROUTE)))));

    assertThat(route.get("version").asLong()).isZero();
    assertThat(snapshot()).isEqualTo(before);
    verify(webRevalidation, never()).revalidate(any(RevalidationTag[].class));
  }

  @Test
  @DisplayName("AC42 update of the 7-seat price saves it and asks the web to revalidate")
  void update_ofThe7SeatPrice_savesItAndAsksTheWebToRevalidate() throws Exception {
    RouteForm form = route();
    form.prices = List.of(price("seat-4", 1_200_000), price("seat-7", 1_650_000));

    JsonNode route = read(update(ROUTE, form.json()));

    assertThat(route.get("prices").get(1).get("vnd").asInt()).isEqualTo(1_650_000);
    assertThat(prices(ROUTE)).containsExactly("seat-4=1200000", "seat-7=1650000");
    verify(webRevalidation, times(1)).revalidate(RevalidationTag.ROUTES);
  }

  @Test
  void update_withoutThe7SeatPrice_removesIt() throws Exception {
    RouteForm form = route();
    form.prices = List.of(price("seat-4", 1_200_000));

    read(update(ROUTE, form.json()));

    assertThat(prices(ROUTE)).containsExactly("seat-4=1200000");
  }

  @Test
  void update_ofOneLanguage_leavesTheFiveOthersAsTheyWere() throws Exception {
    List<String> before = translationRows(ROUTE);
    RouteForm form = route();
    form.translation("vi").put("name", "Huế – Hội An");

    read(update(ROUTE, form.json()));

    List<String> after = translationRows(ROUTE);
    assertThat(after).hasSameSizeAs(before);
    assertThat(after.stream().filter(row -> !row.startsWith("vi|")))
        .containsExactlyElementsOf(before.stream().filter(row -> !row.startsWith("vi|")).toList());
    assertThat(translationColumn(ROUTE, "vi", "name")).isEqualTo("Huế – Hội An");
  }

  @Test
  @DisplayName("AC43 update hiding a visible route saves it and asks the web to revalidate")
  void update_hidingAVisibleRoute_savesItAndAsksTheWebToRevalidate() throws Exception {
    RouteForm form = route();
    form.visible = false;

    JsonNode route = read(update(ROUTE, form.json()));

    assertThat(route.get("isVisible").asBoolean()).isFalse();
    assertThat(routeColumn(ROUTE, "is_visible")).isEqualTo("false");
    assertThat(translationColumn(ROUTE, "en", "status")).isEqualTo("PUBLISHED");
    verify(webRevalidation, times(1)).revalidate(RevalidationTag.ROUTES);
  }

  @Test
  @DisplayName(
      "AC43 update of one language back to draft keeps the others and its first publication")
  void update_ofOneLanguageBackToDraft_keepsTheOthersAndItsFirstPublication() throws Exception {
    RouteForm form = route();
    form.translation("fr").put("status", "DRAFT");

    JsonNode route = read(update(ROUTE, form.json()));

    JsonNode fr = route.get("translations").get("fr");
    assertThat(fr.get("status").asString()).isEqualTo("DRAFT");
    assertThat(Instant.parse(fr.get("publishedAt").asString())).isEqualTo(FR_PUBLISHED_AT);
    assertThat(translationColumn(ROUTE, "fr", "slug")).isEqualTo("test-edit-hue-a-hoi-an");
    assertThat(translationColumn(ROUTE, "en", "status")).isEqualTo("PUBLISHED");
  }

  @Test
  void update_publishedAgain_keepsTheFirstPublication() throws Exception {
    RouteForm form = route();
    form.translation("fr").put("status", "DRAFT");
    read(update(ROUTE, form.json()));
    form.translation("fr").put("status", "PUBLISHED");
    form.version = 1L;

    JsonNode fr = read(update(ROUTE, form.json())).get("translations").get("fr");

    assertThat(fr.get("status").asString()).isEqualTo("PUBLISHED");
    assertThat(Instant.parse(fr.get("publishedAt").asString())).isEqualTo(FR_PUBLISHED_AT);
  }

  @Test
  void update_publishingADraftForTheFirstTime_recordsWhen() throws Exception {
    Instant before = Instant.now().minusSeconds(1);
    RouteForm form = route();
    form.translations.put("vi", published("test-edit-hue-den-hoi-an", "Huế đến Hội An"));

    JsonNode vi = read(update(ROUTE, form.json())).get("translations").get("vi");

    assertThat(vi.get("status").asString()).isEqualTo("PUBLISHED");
    assertThat(Instant.parse(vi.get("publishedAt").asString())).isAfter(before);
  }

  @Test
  void update_withAStaleVersion_givesOptimisticLockConflictAndChangesNothing() throws Exception {
    RouteForm form = route();
    form.translation("en").put("name", "First tab");
    read(update(ROUTE, form.json()));
    form.translation("en").put("name", "Second tab");
    clearInvocations(webRevalidation);

    expectProblemAndNothingChanged(update(ROUTE, form.json()), 409, "OPTIMISTIC_LOCK_CONFLICT");

    assertThat(translationColumn(ROUTE, "en", "name")).isEqualTo("First tab");
    assertThat(version(ROUTE)).isEqualTo(1);
  }

  @Test
  void update_withoutAVersion_failsAtVersionAndChangesNothing() throws Exception {
    RouteForm form = route();
    form.version = null;

    expectValidationFailedAndNothingSaved(update(ROUTE, form.json()), "version");
  }

  @Test
  void update_anUnknownRoute_isNotFound() throws Exception {
    RouteForm form = newRoute();
    form.version = 0L;

    expectProblemAndNothingChanged(update(id("d2ff"), form.json()), 404, "RESOURCE_NOT_FOUND");
  }

  @Test
  void update_keepingItsOwnSlugs_saves() throws Exception {
    RouteForm form = route();
    form.durationMinutes = 200;

    read(update(ROUTE, form.json()));

    assertThat(translationColumn(ROUTE, "en", "slug")).isEqualTo("test-edit-hue-to-hoi-an");
    assertThat(routeColumn(ROUTE, "duration_minutes")).isEqualTo("200");
  }

  @Test
  @DisplayName("AC41 update with the slug of another route in the language gives ROUTE_SLUG_TAKEN")
  void update_withTheSlugOfAnotherRoute_givesRouteSlugTakenAndChangesNothing() throws Exception {
    RouteForm form = route();
    form.translations.put("vi", published("test-edit-da-nang-den-hue", "Huế đến Hội An"));

    expectSlugTakenAndNothingSaved(update(ROUTE, form.json()), "vi", "test-edit-da-nang-den-hue");
  }

  @Test
  void update_racingAnotherSaveForTheSlug_givesRouteSlugTakenAndChangesNothing() throws Exception {
    doReturn(List.of()).when(queries).slugHolders(anyMap());
    RouteForm form = route();
    form.translation("en").put("slug", "test-edit-da-nang-to-hue");

    expectSlugTakenAndNothingSaved(update(ROUTE, form.json()), "en", "test-edit-da-nang-to-hue");
  }

  @Test
  void update_withANewCover_attachesItAndRetiresTheOldOne() throws Exception {
    RouteForm form = route();
    form.cover = UNATTACHED.toString();

    JsonNode route = read(update(ROUTE, form.json()));

    assertThat(route.get("coverImage").get("id").asString()).isEqualTo(UNATTACHED.toString());
    assertThat(routeColumn(ROUTE, "cover_image_id")).isEqualTo(UNATTACHED.toString());
    assertThat(attachedAt(UNATTACHED)).isNotNull();
    assertThat(retiredAt(UNATTACHED)).isNull();
    assertThat(retiredAt(COVER)).isNotNull();
    assertThat(version(ROUTE)).isEqualTo(1);
    verify(webRevalidation, times(1)).revalidate(RevalidationTag.ROUTES);
  }

  @Test
  void update_withoutCover_retiresTheOldOne() throws Exception {
    RouteForm form = route();
    form.cover = null;

    JsonNode route = read(update(ROUTE, form.json()));

    assertThat(route.get("coverImage").isNull()).isTrue();
    assertThat(routeColumn(ROUTE, "cover_image_id")).isNull();
    assertThat(retiredAt(COVER)).isNotNull();
  }

  @Test
  void update_keepingTheCover_changesNoImage() throws Exception {
    List<Object> before = imageStates();
    RouteForm form = route();
    form.translation("ja").put("name", "フエ → ホイアン");

    read(update(ROUTE, form.json()));

    assertThat(imageStates()).isEqualTo(before);
  }

  @Test
  void update_withACoverAttachedElsewhere_failsAtCoverImageIdAndChangesNothing() throws Exception {
    RouteForm form = route();
    form.cover = ATTACHED_ELSEWHERE.toString();

    expectValidationFailedAndNothingSaved(update(ROUTE, form.json()), "coverImageId");

    assertThat(routeColumn(ROUTE, "cover_image_id")).isEqualTo(COVER.toString());
  }

  @Test
  @DisplayName("AC41 update failing after the new cover is attached changes nothing")
  void update_failingAfterTheNewCoverIsAttached_changesNothing() throws Exception {
    doThrow(new IllegalStateException("Simulated failure"))
        .when(images)
        .retire(any(UUID.class), any(UUID.class));
    RouteForm form = route();
    form.cover = UNATTACHED.toString();
    form.translation("en").put("name", "Changed");
    form.prices = List.of(price("seat-4", 1_300_000));

    expectProblemAndNothingChanged(update(ROUTE, form.json()), 500, "INTERNAL_ERROR");

    verify(images).attach(UNATTACHED, admin.getId());
    assertThat(attachedAt(UNATTACHED)).isNull();
    assertThat(translationColumn(ROUTE, "en", "name")).isEqualTo("Hue to Hoi An");
    assertThat(prices(ROUTE)).containsExactly("seat-4=1200000", "seat-7=1500000");
  }

  @Test
  void update_reorderingAndRemovingStops_savesTheNewOrder() throws Exception {
    RouteForm form = route();
    form.stops = List.of(LANG_CO.toString());

    JsonNode route = read(update(ROUTE, form.json()));

    assertThat(texts(route.get("stopPlaceIds"))).containsExactly(LANG_CO.toString());
    assertThat(stops(ROUTE)).containsExactly("1=" + LANG_CO);
    form.stops = List.of(HAI_VAN.toString(), LANG_CO.toString(), DA_NANG.toString());
    form.version = 1L;
    read(update(ROUTE, form.json()));
    assertThat(stops(ROUTE)).containsExactly("1=" + HAI_VAN, "2=" + LANG_CO, "3=" + DA_NANG);
  }

  @Test
  @DisplayName("AC41 update removing every price of a visible route fails at isVisible")
  void update_removingEveryPriceOfAVisibleRoute_failsAtIsVisible() throws Exception {
    RouteForm form = route();
    form.prices = List.of();

    expectValidationFailedAndNothingSaved(update(ROUTE, form.json()), "isVisible");
  }

  @Test
  void update_doesNotMoveTheRoute() throws Exception {
    int position = position(ROUTE);
    RouteForm form = route();
    form.distanceKm = 130;

    JsonNode route = read(update(ROUTE, form.json()));

    assertThat(route.get("position").asInt()).isEqualTo(position);
    assertThat(position(ROUTE)).isEqualTo(position);
  }

  // ============================================================
  // 401, 403 (AC44)
  // ============================================================

  static Stream<Arguments> theOperationsOfAStory27() {
    return Stream.of(
        Arguments.of("GET", ROUTES_PATH + "/" + ROUTE),
        Arguments.of("POST", ROUTES_PATH),
        Arguments.of("PUT", ROUTES_PATH + "/" + ROUTE));
  }

  @ParameterizedTest(name = "AC44 {0} {1} without a token gives 401 and changes nothing")
  @MethodSource("theOperationsOfAStory27")
  void withoutAToken_givesUnauthenticatedAndChangesNothing(String method, String path)
      throws Exception {
    expectProblemAndNothingChanged(request(method, path, null), 401, "UNAUTHENTICATED");
  }

  @ParameterizedTest(name = "AC44 {0} {1} with an invalid token gives 401 and changes nothing")
  @MethodSource("theOperationsOfAStory27")
  void withAnInvalidToken_givesUnauthenticatedAndChangesNothing(String method, String path)
      throws Exception {
    expectProblemAndNothingChanged(
        request(method, path, "Bearer not-a-token"), 401, "UNAUTHENTICATED");
  }

  @ParameterizedTest(name = "AC44 {0} {1} without route:manage gives 403 and changes nothing")
  @MethodSource("theOperationsOfAStory27")
  void withoutThePermission_givesAccessDeniedAndChangesNothing(String method, String path)
      throws Exception {
    expectProblemAndNothingChanged(request(method, path, customerBearer), 403, "ACCESS_DENIED");
  }

  @Test
  void update_withTheAccessTokenHeader_isAcceptedLikeBearer() throws Exception {
    RouteForm form = route();
    form.translation("en").put("name", "Through the header");

    mockMvc
        .perform(
            put(ROUTES_PATH + "/" + ROUTE)
                .header("X-Access-Token", adminBearer.substring("Bearer ".length()))
                .contentType(MediaType.APPLICATION_JSON)
                .content(form.json()))
        .andExpect(status().isOk());

    assertThat(translationColumn(ROUTE, "en", "name")).isEqualTo("Through the header");
  }

  @Test
  void apiDocs_declareTheStatusesOfEveryOperation() throws Exception {
    JsonNode paths = read(get("/v3/api-docs")).get("paths");

    assertThat(paths.get(ROUTES_PATH).get("post").get("responses").propertyNames())
        .contains("201", "400", "401", "403", "409");
    JsonNode one = paths.get(ROUTES_PATH + "/{routeId}");
    assertThat(one.get("get").get("responses").propertyNames())
        .contains("200", "401", "403", "404");
    assertThat(one.get("put").get("responses").propertyNames())
        .contains("200", "400", "401", "403", "404", "409");
  }

  // ============================================================
  // Helpers: forms
  // ============================================================

  /**
   * Body của form tuyến: các ô của {@code RouteInput} và {@code version}. Test đổi một phần rồi
   * gửi; số để kiểu {@link Object} để gửi được cả số lẻ.
   */
  final class RouteForm {
    String origin;
    String destination;
    Object distanceKm;
    Object durationMinutes;
    List<Map<String, Object>> prices;
    boolean visible;
    String cover;
    List<String> stops;
    Map<String, Map<String, Object>> translations = new LinkedHashMap<>();
    Long version;

    Map<String, Object> translation(String locale) {
      return translations.get(locale);
    }

    String json() {
      Map<String, Object> body = new LinkedHashMap<>();
      body.put("originPlaceId", origin);
      body.put("destinationPlaceId", destination);
      body.put("distanceKm", distanceKm);
      body.put("durationMinutes", durationMinutes);
      body.put("prices", prices);
      body.put("isVisible", visible);
      body.put("coverImageId", cover);
      body.put("stopPlaceIds", stops);
      body.put("translations", translations);
      if (version != null) {
        body.put("version", version);
      }
      return json.writeValueAsString(body);
    }
  }

  /**
   * Tuyến mới Đà Nẵng → Hội An qua đèo Hải Vân, Ẩn, giá 4 chỗ, en Đã đăng, mọi ngôn ngữ khác trống.
   */
  private RouteForm newRoute() {
    RouteForm form = new RouteForm();
    form.origin = DA_NANG.toString();
    form.destination = HOI_AN.toString();
    form.distanceKm = 30;
    form.durationMinutes = 45;
    form.prices = List.of(price("seat-4", 900_000));
    form.visible = false;
    form.cover = null;
    form.stops = List.of(HAI_VAN.toString());
    for (String locale : LOCALES) {
      form.translations.put(locale, blankTranslation());
    }
    Map<String, Object> en = published("test-edit-new-route", "Da Nang to Hoi An");
    en.put("seoDescription", "Private car from Da Nang to Hoi An.");
    en.put("intro", "Along the coast.");
    en.put("included", List.of("Fuel and driver"));
    form.translations.put("en", en);
    return form;
  }

  /** {@code ROUTE} như form vừa đọc, với {@code version} 0. */
  private RouteForm route() {
    RouteForm form = new RouteForm();
    form.origin = HUE.toString();
    form.destination = HOI_AN.toString();
    form.distanceKm = 120;
    form.durationMinutes = 180;
    form.prices = List.of(price("seat-4", 1_200_000), price("seat-7", 1_500_000));
    form.visible = true;
    form.cover = COVER.toString();
    form.stops = List.of(HAI_VAN.toString(), LANG_CO.toString());
    for (String locale : LOCALES) {
      form.translations.put(locale, blankTranslation());
    }
    form.translations.put(
        "en",
        translationBody(
            "PUBLISHED",
            "test-edit-hue-to-hoi-an",
            "Hue to Hoi An",
            "Hue to Hoi An by private car",
            "Private car from Hue to Hoi An.",
            "Over the Hai Van Pass.",
            List.of("Fuel and driver", "Tolls"),
            List.of("Entrance tickets")));
    form.translations.put("vi", draft(null, "Huế đến Hội An"));
    form.translations.put(
        "fr",
        translationBody(
            "PUBLISHED",
            "test-edit-hue-a-hoi-an",
            "Hué à Hoi An",
            "Hué à Hoi An en voiture",
            "Voiture privée de Hué à Hoi An.",
            null,
            List.of(),
            List.of()));
    form.version = 0L;
    return form;
  }

  /** Body của {@code PUT} mà admin dựng từ response của {@code GET}, không đổi gì. */
  private String formOf(JsonNode route) {
    Map<String, Object> body = new LinkedHashMap<>();
    body.put("originPlaceId", route.get("originPlaceId").asString());
    body.put("destinationPlaceId", route.get("destinationPlaceId").asString());
    body.put("distanceKm", route.get("distanceKm").asInt());
    body.put("durationMinutes", route.get("durationMinutes").asInt());
    List<Map<String, Object>> prices = new ArrayList<>();
    route
        .get("prices")
        .forEach(p -> prices.add(price(p.get("vehicleType").asString(), p.get("vnd").asInt())));
    body.put("prices", prices);
    body.put("isVisible", route.get("isVisible").asBoolean());
    JsonNode cover = route.get("coverImage");
    body.put("coverImageId", cover.isNull() ? null : cover.get("id").asString());
    body.put("stopPlaceIds", texts(route.get("stopPlaceIds")));
    Map<String, Object> translations = new LinkedHashMap<>();
    for (String locale : LOCALES) {
      JsonNode t = route.get("translations").get(locale);
      translations.put(
          locale,
          translationBody(
              t.get("status").asString(),
              nullable(t.get("slug")),
              nullable(t.get("name")),
              nullable(t.get("seoTitle")),
              nullable(t.get("seoDescription")),
              nullable(t.get("intro")),
              texts(t.get("included")),
              texts(t.get("excluded"))));
    }
    body.put("translations", translations);
    body.put("version", route.get("version").asLong());
    return json.writeValueAsString(body);
  }

  private static Map<String, Object> price(String vehicleType, Number vnd) {
    Map<String, Object> price = new LinkedHashMap<>();
    price.put("vehicleType", vehicleType);
    price.put("vnd", vnd);
    return price;
  }

  private static Map<String, Object> published(String slug, String name) {
    return translationBody(
        "PUBLISHED",
        slug,
        name,
        name == null ? null : name + " by private car",
        name == null ? null : "Private car: " + name + ".",
        null,
        List.of(),
        List.of());
  }

  private static Map<String, Object> draft(String slug, String name) {
    return translationBody("DRAFT", slug, name, null, null, null, List.of(), List.of());
  }

  private static Map<String, Object> blankTranslation() {
    return translationBody("DRAFT", null, null, null, null, null, List.of(), List.of());
  }

  private static Map<String, Object> translationBody(
      String status,
      String slug,
      String name,
      String seoTitle,
      String seoDescription,
      String intro,
      List<String> included,
      List<String> excluded) {
    Map<String, Object> translation = new LinkedHashMap<>();
    translation.put("status", status);
    translation.put("slug", slug);
    translation.put("name", name);
    translation.put("seoTitle", seoTitle);
    translation.put("seoDescription", seoDescription);
    translation.put("intro", intro);
    translation.put("included", included);
    translation.put("excluded", excluded);
    return translation;
  }

  // ============================================================
  // Helpers: requests
  // ============================================================

  private MockHttpServletRequestBuilder list() {
    return get(ROUTES_PATH).header("Authorization", adminBearer);
  }

  private MockHttpServletRequestBuilder getOne(UUID route) {
    return get(ROUTES_PATH + "/" + route).header("Authorization", adminBearer);
  }

  private MockHttpServletRequestBuilder create(String body) {
    return post(ROUTES_PATH)
        .header("Authorization", adminBearer)
        .contentType(MediaType.APPLICATION_JSON)
        .content(body);
  }

  private MockHttpServletRequestBuilder update(UUID route, String body) {
    return put(ROUTES_PATH + "/" + route)
        .header("Authorization", adminBearer)
        .contentType(MediaType.APPLICATION_JSON)
        .content(body);
  }

  /** Một request mà, với quyền route:manage, sẽ thêm hay đổi một tuyến. */
  private MockHttpServletRequestBuilder request(String method, String path, String authorization) {
    RouteForm form = route();
    form.translation("en").put("name", "Intruder");
    MockHttpServletRequestBuilder request =
        switch (method) {
          case "GET" -> get(path);
          case "POST" ->
              post(path).contentType(MediaType.APPLICATION_JSON).content(newRoute().json());
          case "PUT" -> put(path).contentType(MediaType.APPLICATION_JSON).content(form.json());
          default -> throw new IllegalArgumentException(method);
        };
    return authorization == null ? request : request.header("Authorization", authorization);
  }

  /** Tải một JPEG thật lên S3Mock qua API ảnh: ảnh chưa gắn của admin. */
  private JsonNode upload() throws Exception {
    byte[] jpeg = ImageFixtures.jpeg(ImageFixtures.rgb(64, 48, (x, y) -> ImageFixtures.RED));
    String body =
        mockMvc
            .perform(
                multipart(UPLOAD_PATH)
                    .file(new MockMultipartFile("file", "cover.jpg", "image/jpeg", jpeg))
                    .header("Authorization", adminBearer))
            .andExpect(status().isCreated())
            .andReturn()
            .getResponse()
            .getContentAsString();
    return json.readTree(body);
  }

  private UUID created(String body) throws Exception {
    return UUID.fromString(createdBody(body).get("id").asString());
  }

  private JsonNode createdBody(String body) throws Exception {
    String response =
        mockMvc
            .perform(create(body))
            .andExpect(status().isCreated())
            .andReturn()
            .getResponse()
            .getContentAsString();
    return json.readTree(response);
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

  /**
   * 400 {@code VALIDATION_FAILED} có một lỗi ở {@code field}, và không gì đổi.
   *
   * @return {@code errors[]} của response, dạng chữ
   */
  private String expectValidationFailedAndNothingSaved(
      MockHttpServletRequestBuilder request, String field) throws Exception {
    List<Object> before = snapshot();

    String body =
        mockMvc
            .perform(request)
            .andExpect(status().isBadRequest())
            .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
            .andExpect(jsonPath("$.code").value("VALIDATION_FAILED"))
            .andReturn()
            .getResponse()
            .getContentAsString();

    JsonNode errors = json.readTree(body).get("errors");
    assertThat(texts(errors, "field")).contains(field);
    assertThat(snapshot()).isEqualTo(before);
    verify(webRevalidation, never()).revalidate(any(RevalidationTag[].class));
    return errors.toString();
  }

  /** 409 {@code ROUTE_SLUG_TAKEN} nêu ngôn ngữ và slug, và không gì đổi. */
  private void expectSlugTakenAndNothingSaved(
      MockHttpServletRequestBuilder request, String locale, String slug) throws Exception {
    List<Object> before = snapshot();

    mockMvc
        .perform(request)
        .andExpect(status().isConflict())
        .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
        .andExpect(jsonPath("$.code").value("ROUTE_SLUG_TAKEN"))
        .andExpect(jsonPath("$.locale").value(locale))
        .andExpect(jsonPath("$.slug").value(slug));

    assertThat(snapshot()).isEqualTo(before);
    verify(webRevalidation, never()).revalidate(any(RevalidationTag[].class));
  }

  private void expectProblemAndNothingChanged(
      MockHttpServletRequestBuilder request, int status, String code) throws Exception {
    List<Object> before = snapshot();

    mockMvc
        .perform(request)
        .andExpect(status().is(status))
        .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
        .andExpect(jsonPath("$.status").value(status))
        .andExpect(jsonPath("$.code").value(code));

    assertThat(snapshot()).isEqualTo(before);
    verify(webRevalidation, never()).revalidate(any(RevalidationTag[].class));
  }

  // ============================================================
  // Helpers: data
  // ============================================================

  private static UUID id(String suffix) {
    return UUID.fromString("01970000-0000-7000-8000-00000000" + suffix);
  }

  private void image(UUID id, String key, boolean attached, boolean retired) {
    jdbc.sql(
            """
            INSERT INTO app.images
                (id, storage_key, content_type, width, height, byte_size, attached_at, retired_at)
            VALUES (:id, :key, 'image/jpeg', 2048, 1365, 1000,
                    CASE WHEN :attached THEN now() END, CASE WHEN :retired THEN now() END)
            """)
        .param("id", id)
        .param("key", key)
        .param("attached", attached)
        .param("retired", retired)
        .update();
  }

  private void place(UUID id, String en, String vi) {
    jdbc.sql("INSERT INTO app.places (id, is_airport) VALUES (:id, false)")
        .param("id", id)
        .update();
    jdbc.sql(
            """
            INSERT INTO app.place_translations (place_id, locale, name)
            VALUES (:id, 'en', :en), (:id, 'vi', :vi)
            """)
        .param("id", id)
        .param("en", en)
        .param("vi", vi)
        .update();
  }

  private void route(
      UUID id, UUID origin, UUID destination, int order, boolean visible, UUID cover) {
    jdbc.sql(
            """
            INSERT INTO app.routes (id, origin_place_id, destination_place_id, distance_km,
                                    duration_minutes, is_visible, position, cover_image_id)
            VALUES (:id, :origin, :destination, 120, 180, :visible, :position, :cover)
            """)
        .param("id", id)
        .param("origin", origin)
        .param("destination", destination)
        .param("visible", visible)
        // Xa các position mà test khác có thể dùng.
        .param("position", 70_000 + order)
        .param("cover", cover)
        .update();
  }

  private void price(UUID route, String vehicleType, int vnd) {
    jdbc.sql(
            """
            INSERT INTO app.route_prices (route_id, vehicle_type, price_vnd)
            VALUES (:route, :type, :vnd)
            """)
        .param("route", route)
        .param("type", vehicleType)
        .param("vnd", vnd)
        .update();
  }

  private void stop(UUID route, int position, UUID place) {
    jdbc.sql(
            """
            INSERT INTO app.route_stops (route_id, position, place_id)
            VALUES (:route, :position, :place)
            """)
        .param("route", route)
        .param("position", position)
        .param("place", place)
        .update();
  }

  /** Bản Đã đăng khi có {@code publishedAt}, Nháp khi không. */
  private void translation(
      UUID route,
      String locale,
      Instant publishedAt,
      String slug,
      String name,
      String seoTitle,
      String seoDescription,
      String intro,
      List<String> included,
      List<String> excluded) {
    jdbc.sql(
            """
            INSERT INTO app.route_translations (route_id, locale, status, published_at, slug,
                                                name, seo_title, seo_description, intro,
                                                included, excluded)
            VALUES (:route, :locale, :status, :publishedAt, :slug, :name, :seoTitle,
                    :seoDescription, :intro, :included::text[], :excluded::text[])
            """)
        .param("route", route)
        .param("locale", locale)
        .param("status", publishedAt == null ? "DRAFT" : "PUBLISHED")
        .param(
            "publishedAt",
            publishedAt == null ? null : OffsetDateTime.parse(publishedAt.toString()))
        .param("slug", slug)
        .param("name", name)
        .param("seoTitle", seoTitle)
        .param("seoDescription", seoDescription)
        .param("intro", intro)
        .param("included", arrayLiteral(included))
        .param("excluded", arrayLiteral(excluded))
        .update();
  }

  private void draftTranslation(UUID route, String locale, String slug, String name) {
    translation(route, locale, null, slug, name, null, null, null, List.of(), List.of());
  }

  /** Mảng chữ của Postgres, như {@code {"Fuel and driver","Tolls"}}. */
  private static String arrayLiteral(List<String> items) {
    return items.stream()
        .map(item -> "\"" + item.replace("\\", "\\\\").replace("\"", "\\\"") + "\"")
        .collect(java.util.stream.Collectors.joining(",", "{", "}"));
  }

  /**
   * Mọi thứ một lần lưu có thể đổi: tuyến, giá, điểm dừng, bản dịch và ảnh, mỗi thứ một dòng chữ,
   * theo thứ tự cố định.
   */
  private List<Object> snapshot() {
    List<Object> rows = new ArrayList<>();
    rows.addAll(
        jdbc.sql(
                """
                SELECT concat_ws('|', id, origin_place_id, destination_place_id, distance_km,
                                 duration_minutes, is_visible, position, cover_image_id, version,
                                 updated_by)
                FROM app.routes ORDER BY id
                """)
            .query(String.class)
            .list());
    rows.addAll(
        jdbc.sql(
                """
                SELECT concat_ws('|', route_id, vehicle_type, price_vnd)
                FROM app.route_prices ORDER BY route_id, vehicle_type
                """)
            .query(String.class)
            .list());
    rows.addAll(
        jdbc.sql(
                """
                SELECT concat_ws('|', route_id, position, place_id)
                FROM app.route_stops ORDER BY route_id, position
                """)
            .query(String.class)
            .list());
    rows.addAll(
        jdbc.sql(
                """
                SELECT concat_ws('|', route_id, locale, status, published_at, slug, name,
                                 seo_title, seo_description, intro, included, excluded)
                FROM app.route_translations ORDER BY route_id, locale
                """)
            .query(String.class)
            .list());
    rows.addAll(imageStates());
    return rows;
  }

  private List<Object> imageStates() {
    return List.copyOf(
        jdbc.sql(
                """
                SELECT concat_ws('|', id, attached_at, retired_at, updated_by)
                FROM app.images ORDER BY id
                """)
            .query(String.class)
            .list());
  }

  /** Các dòng bản dịch của tuyến, mỗi dòng mọi cột, bắt đầu bằng {@code <locale>|}. */
  private List<String> translationRows(UUID route) {
    return jdbc.sql(
            """
            SELECT concat_ws('|', locale, status, published_at, slug, name, seo_title,
                             seo_description, intro, included, excluded)
            FROM app.route_translations WHERE route_id = :route ORDER BY locale
            """)
        .param("route", route)
        .query(String.class)
        .list();
  }

  private List<String> translationLocales(UUID route) {
    return jdbc.sql("SELECT locale FROM app.route_translations WHERE route_id = :r ORDER BY locale")
        .param("r", route)
        .query(String.class)
        .list();
  }

  private List<String> prices(UUID route) {
    return jdbc.sql(
            """
            SELECT vehicle_type || '=' || price_vnd FROM app.route_prices
            WHERE route_id = :r ORDER BY vehicle_type
            """)
        .param("r", route)
        .query(String.class)
        .list();
  }

  private List<String> stops(UUID route) {
    return jdbc.sql(
            """
            SELECT position || '=' || place_id FROM app.route_stops
            WHERE route_id = :r ORDER BY position
            """)
        .param("r", route)
        .query(String.class)
        .list();
  }

  /** Một cột của tuyến; {@code column} là tên cột cố định của test, không từ request. */
  private String routeColumn(UUID route, String column) {
    return jdbc.sql("SELECT " + column + "::text FROM app.routes WHERE id = :id")
        .param("id", route)
        .query(String.class)
        .optional()
        .orElse(null);
  }

  /** Một cột của bản dịch; {@code column} là tên cột cố định của test, không từ request. */
  private String translationColumn(UUID route, String locale, String column) {
    List<String> values =
        jdbc.sql(
                "SELECT "
                    + column
                    + "::text FROM app.route_translations"
                    + " WHERE route_id = :id AND locale = :locale")
            .param("id", route)
            .param("locale", locale)
            .query(String.class)
            .list();
    assertThat(values).hasSize(1);
    return values.get(0);
  }

  private int position(UUID route) {
    return jdbc.sql("SELECT position FROM app.routes WHERE id = :id")
        .param("id", route)
        .query(Integer.class)
        .single();
  }

  private int lastPosition() {
    return jdbc.sql("SELECT max(position) FROM app.routes").query(Integer.class).single();
  }

  private long version(UUID route) {
    return jdbc.sql("SELECT version FROM app.routes WHERE id = :id")
        .param("id", route)
        .query(Long.class)
        .single();
  }

  private OffsetDateTime updatedAt(UUID route) {
    return jdbc.sql("SELECT updated_at FROM app.routes WHERE id = :id")
        .param("id", route)
        .query(OffsetDateTime.class)
        .single();
  }

  private OffsetDateTime attachedAt(UUID image) {
    return jdbc.sql("SELECT attached_at FROM app.images WHERE id = :id")
        .param("id", image)
        .query(OffsetDateTime.class)
        .optional()
        .orElse(null);
  }

  private OffsetDateTime retiredAt(UUID image) {
    return jdbc.sql("SELECT retired_at FROM app.images WHERE id = :id")
        .param("id", image)
        .query(OffsetDateTime.class)
        .optional()
        .orElse(null);
  }

  /** Hikari của app tắt auto-commit: câu ghi cần transaction của chính nó để request thấy. */
  private void inTransaction(Runnable writes) {
    new TransactionTemplate(transactionManager).executeWithoutResult(status -> writes.run());
  }

  private static String nullable(JsonNode node) {
    return node.isNull() ? null : node.asString();
  }

  private static List<String> texts(JsonNode array) {
    return StreamSupport.stream(array.spliterator(), false).map(JsonNode::asString).toList();
  }

  private static List<String> texts(JsonNode array, String field) {
    return StreamSupport.stream(array.spliterator(), false)
        .map(item -> item.get(field).asString())
        .toList();
  }
}
