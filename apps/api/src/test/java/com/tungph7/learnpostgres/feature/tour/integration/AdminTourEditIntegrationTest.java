package com.tungph7.learnpostgres.feature.tour.integration;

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
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.sql.Connection;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.TimeUnit;
import java.util.function.Consumer;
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
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;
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
import com.tungph7.learnpostgres.feature.tour.repository.AdminTourQueryRepository;
import com.tungph7.learnpostgres.feature.tour.repository.TourSlugRedirectRepository;
import com.tungph7.learnpostgres.infrastructure.web.RevalidationTag;
import com.tungph7.learnpostgres.infrastructure.web.WebRevalidationClient;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

/**
 * Thêm, đọc và sửa một tour trong admin end-to-end trên Postgres thật (API Contract "Tour của
 * admin" của docs/specs/PCAR-104/plan.md; AC9, AC15, AC16, AC18, NFR9, NFR15, NFR16): bảng của V23,
 * quyền {@code tour:manage}, token thật và hình JSON của hợp đồng. Webhook của web là mock: test
 * kiểm api nhờ web làm mới tag {@code routes} sau khi commit. Bảng chuyển hướng và truy vấn slug là
 * spy, để giả một lỗi giữa chừng và một lần lưu đua nhau. {@code TourInputRulesTest} kiểm mọi giá
 * trị biên của luật; ở đây mỗi luật có một lần đi hết đường HTTP.
 *
 * <p>Mỗi test có cùng bộ dữ liệu thử, tạo trước test và xóa sau test:
 *
 * <ul>
 *   <li>{@code TOUR}: từ Huế, Hiện, giá 4 và 7 chỗ, ảnh bìa {@code COVER}; en Đã đăng, vi Nháp có
 *       slug chưa từng đăng; lịch trình: 08:00 Đại Nội, 12:00 chữ tự do "Lunch" chỉ có tiếng Anh,
 *       rồi Lăng Khải Định không giờ;
 *   <li>{@code OTHER}: từ Đà Nẵng, Ẩn, không giá, không lịch trình; en Đã đăng, với một slug cũ;
 *   <li>{@code UNATTACHED}: ảnh chưa gắn; {@code ATTACHED_ELSEWHERE}: ảnh đang gắn ở chỗ khác.
 * </ul>
 */
@SpringBootTest
@AutoConfigureMockMvc
@ExtendWith(OutputCaptureExtension.class)
class AdminTourEditIntegrationTest extends AbstractContainerBaseTest {

  private static final String TOURS_PATH = "/api/v1/admin/tours";

  private static final List<String> LOCALES = List.of("en", "vi", "ko", "zh", "ja", "fr");

  private static final UUID COVER = id("e001");
  private static final UUID UNATTACHED = id("e002");
  private static final UUID ATTACHED_ELSEWHERE = id("e003");
  private static final List<UUID> IMAGES = List.of(COVER, UNATTACHED, ATTACHED_ELSEWHERE);

  private static final UUID HUE = id("e101");
  private static final UUID DA_NANG = id("e102");
  private static final UUID CITADEL = id("e103");
  private static final UUID TOMB = id("e104");
  private static final List<UUID> PLACES = List.of(HUE, DA_NANG, CITADEL, TOMB);

  private static final UUID TOUR = id("e201");
  private static final UUID OTHER = id("e202");
  private static final UUID UNKNOWN = id("e2ff");

  private static final String EN_SLUG = "test-edit-hue-city-tour";
  private static final String VI_DRAFT_SLUG = "test-edit-tham-quan-hue";
  private static final String OTHER_SLUG = "test-edit-ba-na-hills";
  private static final String OTHER_OLD_SLUG = "test-edit-bana-hills";
  private static final String NEW_SLUG = "test-edit-new-tour";

  private static final Instant PUBLISHED_AT = Instant.parse("2026-12-01T03:00:00Z");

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

  @MockitoBean WebRevalidationClient webRevalidation;
  @MockitoSpyBean AdminTourQueryRepository queries;
  @MockitoSpyBean TourSlugRedirectRepository redirects;

  private UserAccount admin;

  /** Authorization của một quản trị: ADMIN có quyền tour:manage của V23. */
  private String adminBearer;

  /** Authorization của một tài khoản CUSTOMER: token hợp lệ, không có quyền tour:manage. */
  private String customerBearer;

  @BeforeEach
  void signInAndCreateTheTestTours() {
    admin =
        AuthFixtures.saveUser(
            users, passwordEncoder, "tour.edit.admin@example.com", "long password", "ADMIN");
    adminBearer = "Bearer " + tokenService.issue(admin).accessToken();
    UserAccount customer =
        AuthFixtures.saveUser(
            users, passwordEncoder, "tour.edit.customer@example.com", "long password", "CUSTOMER");
    customerBearer = "Bearer " + tokenService.issue(customer).accessToken();

    inTransaction(
        () -> {
          image(COVER, true);
          image(UNATTACHED, false);
          image(ATTACHED_ELSEWHERE, true);
          place(HUE, "Hue");
          place(DA_NANG, "Da Nang");
          place(CITADEL, "Imperial Citadel");
          place(TOMB, "Khai Dinh Tomb");

          tour(TOUR, HUE, 1, true, COVER);
          price(TOUR, "seat-7", 1_500_000);
          price(TOUR, "seat-4", 1_200_000);
          translation(TOUR, "en", "PUBLISHED", EN_SLUG);
          translation(TOUR, "vi", "DRAFT", VI_DRAFT_SLUG);
          line(TOUR, 1, "08:00", CITADEL, null);
          line(TOUR, 2, "12:00", null, "Lunch");
          line(TOUR, 3, null, TOMB, null);

          tour(OTHER, DA_NANG, 2, false, null);
          translation(OTHER, "en", "PUBLISHED", OTHER_SLUG);
          jdbc.sql(
                  """
                  INSERT INTO app.tour_slug_redirects (locale, slug, tour_id)
                  VALUES ('en', :slug, :tour)
                  """)
              .param("slug", OTHER_OLD_SLUG)
              .param("tour", OTHER)
              .update();
        });
  }

  @AfterEach
  void deleteTheTestToursAndSignOut() {
    // Hikari tắt auto-commit: lệnh xóa cần transaction của nó. Giá, bản dịch, lịch trình và chuyển
    // hướng đi theo tour (ON DELETE CASCADE); tour do test tạo mang id của admin ở created_by.
    inTransaction(
        () -> {
          jdbc.sql("DELETE FROM app.tours WHERE id IN (:ids) OR created_by = :admin")
              .param("ids", List.of(TOUR, OTHER))
              .param("admin", admin.getId().toString())
              .update();
          jdbc.sql("DELETE FROM app.places WHERE id IN (:ids)").param("ids", PLACES).update();
          jdbc.sql("DELETE FROM app.images WHERE id IN (:ids)").param("ids", IMAGES).update();
        });
    refreshTokens.deleteAll();
    users.deleteAll();
  }

  // ============================================================
  // GET /api/v1/admin/tours/{tourId}
  // ============================================================

  @Test
  void get_givesEveryFieldOfAdminTour() throws Exception {
    JsonNode tour = read(getOne(TOUR));

    assertThat(tour.propertyNames())
        .containsExactlyInAnyOrder(
            "id",
            "position",
            "startPlaceId",
            "durationMinutes",
            "prices",
            "isVisible",
            "coverImage",
            "itinerary",
            "translations",
            "version",
            "updatedAt");
    assertThat(tour.get("id").asString()).isEqualTo(TOUR.toString());
    assertThat(tour.get("position").asInt()).isEqualTo(80_001);
    assertThat(tour.get("startPlaceId").asString()).isEqualTo(HUE.toString());
    assertThat(tour.get("durationMinutes").asInt()).isEqualTo(480);
    assertThat(tour.get("prices").toString())
        .isEqualTo(
            """
            [{"vehicleType":"seat-4","vnd":1200000},{"vehicleType":"seat-7","vnd":1500000}]""");
    assertThat(tour.get("isVisible").asBoolean()).isTrue();
    assertThat(tour.get("version").asLong()).isZero();
    assertThat(Instant.parse(tour.get("updatedAt").asString())).isEqualTo(updatedAt(TOUR));
    JsonNode cover = tour.get("coverImage");
    assertThat(cover.propertyNames()).containsExactlyInAnyOrder("id", "key", "width", "height");
    assertThat(cover.get("id").asString()).isEqualTo(COVER.toString());
  }

  @Test
  void get_givesEachLineOfTheItinerary_withTheFieldsOfItsKindAlone() throws Exception {
    assertThat(read(getOne(TOUR)).get("itinerary").toString())
        .isEqualTo(
            """
            [{"kind":"PLACE","time":"08:00","placeId":"%s"},\
            {"kind":"TEXT","time":"12:00","texts":{"en":"Lunch"}},\
            {"kind":"PLACE","time":null,"placeId":"%s"}]"""
                .formatted(CITADEL, TOMB));
  }

  @Test
  void get_givesTheSixTranslations_aBlankDraftWhereThereIsNone() throws Exception {
    JsonNode translations = read(getOne(TOUR)).get("translations");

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
    assertThat(en.get("slug").asString()).isEqualTo(EN_SLUG);
    assertThat(en.get("included").toString()).isEqualTo("[\"Fuel and driver\"]");
    assertThat(Instant.parse(en.get("publishedAt").asString())).isEqualTo(PUBLISHED_AT);
    JsonNode ko = translations.get("ko");
    assertThat(ko.get("status").asString()).isEqualTo("DRAFT");
    assertThat(ko.get("slug").isNull()).isTrue();
    assertThat(ko.get("included").isEmpty()).isTrue();
    assertThat(ko.get("publishedAt").isNull()).isTrue();
  }

  @Test
  void get_aHiddenTourWithoutCoverPricesOrItinerary_givesThemEmpty() throws Exception {
    JsonNode tour = read(getOne(OTHER));

    assertThat(tour.get("isVisible").asBoolean()).isFalse();
    assertThat(tour.get("coverImage").isNull()).isTrue();
    assertThat(tour.get("prices").isEmpty()).isTrue();
    assertThat(tour.get("itinerary").isEmpty()).isTrue();
  }

  @Test
  void get_anUnknownTour_isNotFound() throws Exception {
    expectProblemAndNothingChanged(getOne(UNKNOWN), 404, "RESOURCE_NOT_FOUND");
  }

  // ============================================================
  // POST /api/v1/admin/tours
  // ============================================================

  @Test
  @DisplayName("AC15 create gives 201 with the new tour, hidden, last on the web")
  void create_gives201WithTheNewTour_hiddenAndLastOnTheWeb() throws Exception {
    int last = jdbc.sql("SELECT max(position) FROM app.tours").query(Integer.class).single();

    String body =
        mockMvc
            .perform(create(newTour()))
            .andExpect(status().isCreated())
            .andExpect(
                result ->
                    header()
                        .string(
                            "Location",
                            TOURS_PATH + "/" + body(result.getResponse()).get("id").asString())
                        .match(result))
            .andReturn()
            .getResponse()
            .getContentAsString();

    JsonNode tour = json.readTree(body);
    UUID id = UUID.fromString(tour.get("id").asString());
    assertThat(tour.get("isVisible").asBoolean()).isFalse();
    assertThat(tour.get("position").asInt()).isEqualTo(last + 1);
    assertThat(tour.get("translations").get("en").get("publishedAt").isNull()).isFalse();
    assertThat(tour).isEqualTo(read(getOne(id)));
    assertThat(tourColumn(id, "created_by")).isEqualTo(admin.getId().toString());
    verify(webRevalidation, times(1)).revalidate(RevalidationTag.ROUTES);
  }

  @Test
  @DisplayName("AC15 create saves the itinerary, a place line and a free line, with their times")
  void create_savesTheItinerary() throws Exception {
    UUID id = created(newTour());

    assertThat(itinerary(id))
        .containsExactly(
            "1|PLACE|07:30|" + CITADEL + "|{}", "2|TEXT||null|{\"en\": \"Lunch by the river\"}");
    assertThat(prices(id)).containsExactly("seat-4=900000");
    assertThat(translationLocales(id)).containsExactly("en");
  }

  @Test
  @DisplayName(
      "AC16 create a published translation without intro or lists, visible without cover, saves")
  void create_visibleWithoutCoverIntroOrLists_saves() throws Exception {
    Form form = newTour();
    form.visible = true;

    JsonNode tour = read(getOne(created(form)));

    assertThat(tour.get("isVisible").asBoolean()).isTrue();
    assertThat(tour.get("coverImage").isNull()).isTrue();
    assertThat(tour.get("translations").get("en").get("intro").isNull()).isTrue();
  }

  @Test
  void create_stripsTheTexts_andSavesABlankOneAsNull() throws Exception {
    Form form = newTour();
    form.translations.get("en").put("name", "\n New tour ");
    form.translations.get("en").put("intro", " \t ");
    form.itinerary = List.of(textLine(" 12:00 ", Map.of("en", "  Lunch ", "vi", "  ")));

    UUID id = created(form);

    assertThat(translationColumn(id, "en", "name")).isEqualTo("New tour");
    assertThat(translationColumn(id, "en", "intro")).isNull();
    assertThat(itinerary(id)).containsExactly("1|TEXT|12:00|null|{\"en\": \"Lunch\"}");
  }

  static Stream<Arguments> wrongForms() {
    return Stream.of(
        wrong("no start place", "startPlaceId", f -> f.startPlaceId = null),
        wrong("no duration", "durationMinutes", f -> f.durationMinutes = null),
        wrong("a duration of 0", "durationMinutes", f -> f.durationMinutes = 0),
        wrong("a duration of 1441", "durationMinutes", f -> f.durationMinutes = 1441),
        wrong("a price of 999", "prices[0].vnd", f -> f.prices = List.of(price("seat-4", 999))),
        wrong(
            "a price of 100000001",
            "prices[0].vnd",
            f -> f.prices = List.of(price("seat-4", 100_000_001))),
        wrong(
            "a price of 1200000.5",
            "prices[0].vnd",
            f -> f.prices = List.of(price("seat-4", 1_200_000.5))),
        wrong(
            "a visible tour without prices",
            "isVisible",
            f -> {
              f.visible = true;
              f.prices = List.of();
            }),
        wrong(
            "a place line without place",
            "itinerary[1].placeId",
            f -> f.itinerary = List.of(placeLine(null, CITADEL), placeLine(null, null))),
        wrong(
            "a place line with an unknown place",
            "itinerary[0].placeId",
            f -> f.itinerary = List.of(placeLine(null, UNKNOWN))),
        wrong(
            "a free line without text in any language",
            "itinerary[0].texts",
            f -> f.itinerary = List.of(textLine(null, Map.of()))),
        wrong(
            "a free line without the text of the published language",
            "itinerary[0].texts.en",
            f -> f.itinerary = List.of(textLine(null, Map.of("vi", "Ăn trưa")))),
        wrong(
            "a time of 8:00",
            "itinerary[0].time",
            f -> f.itinerary = List.of(placeLine("8:00", CITADEL))),
        wrong(
            "21 lines",
            "itinerary",
            f -> f.itinerary = Collections.nCopies(21, placeLine(null, CITADEL))),
        wrong(
            "a slug with a capital",
            "translations.en.slug",
            f -> f.translations.get("en").put("slug", "Hue-tour")),
        wrong(
            "a published translation without slug",
            "translations.en.slug",
            f -> f.translations.get("en").put("slug", null)),
        wrong(
            "a published translation without name",
            "translations.en.name",
            f -> f.translations.get("en").put("name", " ")),
        wrong(
            "a published translation without title",
            "translations.en.seoTitle",
            f -> f.translations.get("en").put("seoTitle", null)),
        wrong(
            "a published translation without meta description",
            "translations.en.seoDescription",
            f -> f.translations.get("en").put("seoDescription", "")),
        wrong(
            "a cover attached elsewhere",
            "coverImageId",
            f -> f.cover = ATTACHED_ELSEWHERE.toString()),
        wrong("an unknown cover", "coverImageId", f -> f.cover = UNKNOWN.toString()));
  }

  @ParameterizedTest(name = "AC16 create with {0} fails at {1} and saves nothing")
  @MethodSource("wrongForms")
  void create_withAWrongField_failsAtThatFieldAndSavesNothing(
      String name, String field, Consumer<Form> change) throws Exception {
    Form form = newTour();
    change.accept(form);

    expectValidationFailedAndNothingSaved(create(form), field);
  }

  @ParameterizedTest(name = "AC16 update with {0} fails at {1} and changes nothing")
  @MethodSource("wrongForms")
  void update_withAWrongField_failsAtThatFieldAndChangesNothing(
      String name, String field, Consumer<Form> change) throws Exception {
    Form form = theTour();
    change.accept(form);

    expectValidationFailedAndNothingSaved(update(TOUR, form), field);
  }

  @Test
  @DisplayName("AC16 create reports every wrong field at once")
  void create_reportsEveryWrongFieldAtOnce() throws Exception {
    Form form = newTour();
    form.startPlaceId = null;
    form.itinerary = List.of(placeLine("25:00", null));
    form.translations.get("en").put("slug", "Not A Slug");

    expectValidationFailedAndNothingSaved(
        create(form),
        "startPlaceId",
        "itinerary[0].time",
        "itinerary[0].placeId",
        "translations.en.slug");
  }

  @Test
  @DisplayName("AC16 create with the slug of another tour in the language gives TOUR_SLUG_TAKEN")
  void create_withTheSlugOfAnotherTour_givesTourSlugTakenAndSavesNothing() throws Exception {
    Form form = newTour();
    form.translations.get("en").put("slug", OTHER_SLUG);

    expectSlugTakenAndNothingSaved(create(form), "en", OTHER_SLUG);
  }

  @Test
  void create_withTheSlugOfADraftOfAnotherTour_givesTourSlugTaken() throws Exception {
    Form form = newTour();
    form.translations.get("vi").put("slug", VI_DRAFT_SLUG);

    expectSlugTakenAndNothingSaved(create(form), "vi", VI_DRAFT_SLUG);
  }

  @Test
  void create_withTheSlugOfAnotherTourInAnotherLanguage_saves() throws Exception {
    Form form = newTour();
    form.translations.get("en").put("slug", VI_DRAFT_SLUG);

    assertThat(translationColumn(created(form), "en", "slug")).isEqualTo(VI_DRAFT_SLUG);
  }

  @Test
  @DisplayName("AC16 a create racing for a slug is stopped by the unique key: TOUR_SLUG_TAKEN")
  void create_racingAnotherSaveForTheSlug_givesTourSlugTaken() throws Exception {
    // Lần lưu kia commit giữa lần kiểm và lần ghi: lần kiểm không thấy ai giữ slug.
    doReturn(List.of()).when(queries).slugHolders(anyMap());
    Form form = newTour();
    form.translations.get("en").put("slug", OTHER_SLUG);

    expectSlugTakenAndNothingSaved(create(form), "en", OTHER_SLUG);
  }

  @Test
  void create_withAnUploadedCover_attachesIt() throws Exception {
    Form form = newTour();
    form.cover = UNATTACHED.toString();

    UUID id = created(form);

    assertThat(tourColumn(id, "cover_image_id")).isEqualTo(UNATTACHED.toString());
    assertThat(imageColumn(UNATTACHED, "attached_at")).isNotNull();
  }

  @Test
  void create_twoTours_putsEachLastOnTheWeb() throws Exception {
    UUID first = created(newTour());
    Form second = newTour();
    second.translations.get("en").put("slug", NEW_SLUG + "-2");

    UUID next = created(second);

    assertThat(Integer.parseInt(tourColumn(next, "position")))
        .isEqualTo(Integer.parseInt(tourColumn(first, "position")) + 1);
  }

  // ============================================================
  // PUT /api/v1/admin/tours/{tourId}
  // ============================================================

  @Test
  void update_savesTheContent_andGivesTheTourAsGetReadsIt() throws Exception {
    Form form = theTour();
    form.durationMinutes = 300;
    form.translations.get("en").put("name", "Hue in a day");

    JsonNode tour = read(update(TOUR, form));

    assertThat(tour.get("durationMinutes").asInt()).isEqualTo(300);
    assertThat(tour.get("translations").get("en").get("name").asString()).isEqualTo("Hue in a day");
    assertThat(tour).isEqualTo(read(getOne(TOUR)));
    assertThat(tour.get("position").asInt()).isEqualTo(80_001);
    assertThat(tourColumn(TOUR, "updated_by")).isEqualTo(admin.getId().toString());
    assertThat(Instant.parse(translationsOf(tour).get("en").get("publishedAt").asString()))
        .isEqualTo(PUBLISHED_AT);
  }

  @Test
  void update_withTheVersionOfTheLastResponse_savesAgain() throws Exception {
    Form form = theTour();
    form.durationMinutes = 300;
    form.version = read(update(TOUR, form)).get("version").asLong();
    form.durationMinutes = 310;

    JsonNode tour = read(update(TOUR, form));

    assertThat(tour.get("durationMinutes").asInt()).isEqualTo(310);
    assertThat(tour.get("version").asLong()).isGreaterThan(form.version);
  }

  @Test
  @DisplayName("AC15 update of the 7-seat price saves it and asks the web to revalidate")
  void update_ofThe7SeatPrice_savesItAndAsksTheWebToRevalidate() throws Exception {
    Form form = theTour();
    form.prices = List.of(price("seat-4", 1_200_000), price("seat-7", 1_650_000));

    read(update(TOUR, form));

    assertThat(prices(TOUR)).containsExactly("seat-4=1200000", "seat-7=1650000");
    verify(webRevalidation, times(1)).revalidate(RevalidationTag.ROUTES);
  }

  @Test
  @DisplayName("AC15 update hides a tour from the public api, and shows it again at the same URL")
  void update_hidesATour_andShowsItAgainAtTheSameUrl() throws Exception {
    Form form = theTour();
    form.visible = false;
    form.version = read(update(TOUR, form)).get("version").asLong();
    mockMvc.perform(publicTour(EN_SLUG)).andExpect(status().isNotFound());
    form.visible = true;

    read(update(TOUR, form));

    assertThat(publicSlug(EN_SLUG)).isEqualTo(EN_SLUG);
    verify(webRevalidation, times(2)).revalidate(RevalidationTag.ROUTES);
  }

  @Test
  @DisplayName(
      "AC16 a free line without vi text saves while vi is a draft, and fails once vi is published")
  void update_publishingALanguageWithoutTheTextOfAFreeLine_failsAtThatText() throws Exception {
    Form form = theTour();
    form.version = read(update(TOUR, form)).get("version").asLong();
    form.translations.put("vi", published(VI_DRAFT_SLUG));

    expectValidationFailedAndNothingSaved(update(TOUR, form), "itinerary[1].texts.vi");
  }

  @Test
  @DisplayName("AC16 update turning a free line into a place and a place into a free line saves")
  void update_changingTheKindOfTwoLines_savesTheNewItineraryAlone() throws Exception {
    Form form = theTour();
    form.itinerary =
        List.of(
            textLine("08:00", Map.of("en", "Breakfast")),
            placeLine("12:00", CITADEL),
            placeLine(null, TOMB));

    read(update(TOUR, form));

    assertThat(itinerary(TOUR))
        .containsExactly(
            "1|TEXT|08:00|null|{\"en\": \"Breakfast\"}",
            "2|PLACE|12:00|" + CITADEL + "|{}",
            "3|PLACE||" + TOMB + "|{}");
    assertThat(allItineraryTexts()).containsExactly("Breakfast");
  }

  @Test
  void update_replacesEveryLineWithOneOfANewId() throws Exception {
    List<String> before = itineraryIds(TOUR);

    read(update(TOUR, theTour()));

    assertThat(itineraryIds(TOUR)).hasSize(3).doesNotContainAnyElementsOf(before);
  }

  @Test
  void update_withoutLines_removesTheItinerary() throws Exception {
    Form form = theTour();
    form.itinerary = List.of();

    assertThat(read(update(TOUR, form)).get("itinerary").isEmpty()).isTrue();
    assertThat(allItineraryTexts()).isEmpty();
  }

  @Test
  @DisplayName("NFR9 a save that changes only the text of a line makes the version of a form stale")
  void update_withAVersionReadBeforeOnlyTheTextOfALineChanged_givesOptimisticLockConflict()
      throws Exception {
    Form form = theTour();
    form.itinerary =
        List.of(
            placeLine("08:00", CITADEL),
            textLine("12:00", Map.of("en", "Lunch by the river")),
            placeLine(null, TOMB));
    JsonNode saved = read(update(TOUR, form));
    assertThat(saved.get("version").asLong()).isPositive();
    assertThat(tourColumn(TOUR, "updated_by")).isEqualTo(admin.getId().toString());
    clearInvocations(webRevalidation);

    expectProblemAndNothingChanged(update(TOUR, theTour()), 409, "OPTIMISTIC_LOCK_CONFLICT");
  }

  @Test
  @DisplayName("NFR9 a save that changes nothing still moves the version")
  void update_thatChangesNothing_stillMovesTheVersion() throws Exception {
    Form form = new Form();
    form.startPlaceId = DA_NANG.toString();
    UUID id = created(form);

    form.version = read(update(id, form)).get("version").asLong();
    assertThat(form.version).isPositive();
    long next = read(update(id, form)).get("version").asLong();

    assertThat(next).isGreaterThan(form.version);
    assertThat(tourColumn(id, "version")).isEqualTo(Long.toString(next));
  }

  @Test
  void update_twoSavesOfTheSameVersionAtOnce_savesOneAndRefusesTheOther() throws Exception {
    Form form = theTour();
    List<CompletableFuture<Integer>> saves = new ArrayList<>();
    try (Connection gate =
        LockTestSupport.holdRowLock(
            dataSource, "SELECT id FROM app.tours WHERE id = ? FOR UPDATE", TOUR)) {
      for (int i = 0; i < 2; i++) {
        saves.add(CompletableFuture.supplyAsync(() -> statusOf(update(TOUR, form))));
      }
      LockTestSupport.awaitLockWaiters(jdbcTemplate, 2);
      gate.commit();
      for (CompletableFuture<Integer> save : saves) {
        save.get(LockTestSupport.WAIT_SECONDS, TimeUnit.SECONDS);
      }
    }

    assertThat(saves).extracting(CompletableFuture::join).containsExactlyInAnyOrder(200, 409);
    assertThat(itinerary(TOUR)).hasSize(3);
  }

  @Test
  void update_withoutAVersion_failsAtVersion() throws Exception {
    Form form = theTour();
    form.version = null;

    expectValidationFailedAndNothingSaved(update(TOUR, form), "version");
  }

  @Test
  void update_anUnknownTour_isNotFound() throws Exception {
    expectProblemAndNothingChanged(update(UNKNOWN, theTour()), 404, "RESOURCE_NOT_FOUND");
  }

  @Test
  @DisplayName("AC16 update with the slug of another tour in the language gives TOUR_SLUG_TAKEN")
  void update_withTheSlugOfAnotherTour_givesTourSlugTakenAndChangesNothing() throws Exception {
    Form form = theTour();
    form.translations.get("en").put("slug", OTHER_SLUG);

    expectSlugTakenAndNothingSaved(update(TOUR, form), "en", OTHER_SLUG);
  }

  @Test
  void update_racingAnotherSaveForTheSlug_givesTourSlugTakenAndChangesNothing() throws Exception {
    doReturn(List.of()).when(queries).slugHolders(anyMap());
    Form form = theTour();
    form.translations.get("en").put("slug", OTHER_SLUG);

    expectSlugTakenAndNothingSaved(update(TOUR, form), "en", OTHER_SLUG);
  }

  @Test
  void update_withANewCover_attachesItAndRetiresTheOldOne() throws Exception {
    Form form = theTour();
    form.cover = UNATTACHED.toString();

    JsonNode tour = read(update(TOUR, form));

    assertThat(tour.get("coverImage").get("id").asString()).isEqualTo(UNATTACHED.toString());
    assertThat(imageColumn(UNATTACHED, "attached_at")).isNotNull();
    assertThat(imageColumn(COVER, "retired_at")).isNotNull();
  }

  @Test
  void update_withoutCover_retiresTheOldOne() throws Exception {
    Form form = theTour();
    form.cover = null;

    assertThat(read(update(TOUR, form)).get("coverImage").isNull()).isTrue();
    assertThat(imageColumn(COVER, "retired_at")).isNotNull();
  }

  // ============================================================
  // Đổi slug (AC9, NFR16)
  // ============================================================

  @Test
  @DisplayName("AC9 a new slug of a published translation redirects the old one to the tour")
  void update_aNewSlugOfAPublishedTranslation_redirectsTheOldSlugToTheTour() throws Exception {
    Form form = theTour();
    form.translations.get("en").put("slug", NEW_SLUG);

    read(update(TOUR, form));

    assertThat(redirectsOf(TOUR)).containsExactly("en|" + EN_SLUG);
    assertThat(publicSlug(EN_SLUG)).isEqualTo(NEW_SLUG);
  }

  @Test
  @DisplayName("NFR16 two slug changes redirect both old slugs in one step; going back removes one")
  void update_twoSlugChangesAndBack_redirectsInOneStepToTheSlugInUse() throws Exception {
    Form form = theTour();
    form.translations.get("en").put("slug", NEW_SLUG);
    form.version = read(update(TOUR, form)).get("version").asLong();
    form.translations.get("en").put("slug", NEW_SLUG + "-2");
    form.version = read(update(TOUR, form)).get("version").asLong();
    assertThat(redirectsOf(TOUR)).containsExactly("en|" + EN_SLUG, "en|" + NEW_SLUG);
    assertThat(publicSlug(EN_SLUG)).isEqualTo(NEW_SLUG + "-2");
    form.translations.get("en").put("slug", EN_SLUG);

    read(update(TOUR, form));

    assertThat(redirectsOf(TOUR)).containsExactly("en|" + NEW_SLUG, "en|" + NEW_SLUG + "-2");
    assertThat(publicSlug(NEW_SLUG)).isEqualTo(EN_SLUG);
  }

  @Test
  void update_aNewSlugOfADraftNeverPublished_addsNoRedirect() throws Exception {
    Form form = theTour();
    form.translations.get("vi").put("slug", NEW_SLUG);

    read(update(TOUR, form));

    assertThat(redirectsOf(TOUR)).isEmpty();
  }

  @Test
  @DisplayName("NFR16 taking the old slug of another tour removes its redirect")
  void update_takingTheOldSlugOfAnotherTour_removesItsRedirect() throws Exception {
    Form form = theTour();
    form.translations.get("en").put("slug", OTHER_OLD_SLUG);

    read(update(TOUR, form));

    assertThat(redirectsOf(OTHER)).isEmpty();
    assertThat(publicSlug(OTHER_OLD_SLUG)).isEqualTo(OTHER_OLD_SLUG);
  }

  @Test
  void create_withTheOldSlugOfAnotherTour_removesItsRedirect() throws Exception {
    Form form = newTour();
    form.translations.get("en").put("slug", OTHER_OLD_SLUG);

    created(form);

    assertThat(redirectsOf(OTHER)).isEmpty();
  }

  @Test
  @DisplayName("NFR15 a save failing at its last step changes nothing")
  void update_failingAtItsLastStep_changesNothing() throws Exception {
    doThrow(new IllegalStateException("Simulated failure"))
        .when(redirects)
        .redirect(any(UUID.class), anyMap());
    Form form = theTour();
    form.durationMinutes = 300;
    form.prices = List.of(price("seat-4", 1_300_000));
    form.cover = UNATTACHED.toString();
    form.itinerary = List.of(textLine(null, Map.of("en", "Breakfast")));
    form.translations.get("en").put("slug", OTHER_OLD_SLUG);

    expectProblemAndNothingChanged(update(TOUR, form), 500, "INTERNAL_ERROR");

    verify(redirects).deleteSlugs(anyMap());
  }

  // ============================================================
  // Log, 401, 403 (AC18), OpenAPI
  // ============================================================

  @Test
  void saves_logTheAccountAndTheId_withoutAnyText(CapturedOutput output) throws Exception {
    UUID id = created(newTour());
    read(update(TOUR, theTour()));

    List<String> lines =
        output.getOut().lines().filter(l -> l.contains("AdminTourService")).toList();
    assertThat(lines).hasSize(2);
    assertThat(lines.getFirst()).contains(id.toString(), admin.getId().toString());
    assertThat(lines.getLast()).contains(TOUR.toString(), admin.getId().toString());
    assertThat(String.join("\n", lines)).doesNotContain("Lunch", NEW_SLUG, EN_SLUG);
  }

  @ParameterizedTest(name = "AC18 {0} without a token gives 401 and changes nothing")
  @ValueSource(strings = {"GET", "POST", "PUT"})
  void withoutAToken_givesUnauthenticatedAndChangesNothing(String method) throws Exception {
    expectProblemAndNothingChanged(request(method, null), 401, "UNAUTHENTICATED");
  }

  @ParameterizedTest(name = "AC18 {0} without tour:manage gives 403 and changes nothing")
  @ValueSource(strings = {"GET", "POST", "PUT"})
  void withoutThePermission_givesAccessDeniedAndChangesNothing(String method) throws Exception {
    expectProblemAndNothingChanged(request(method, customerBearer), 403, "ACCESS_DENIED");
  }

  @Test
  void apiDocs_declareTheStatusesOfEveryOperation() throws Exception {
    JsonNode paths = read(get("/v3/api-docs")).get("paths");

    assertThat(paths.get(TOURS_PATH).get("post").get("responses").propertyNames())
        .contains("201", "400", "401", "403", "409");
    JsonNode one = paths.get(TOURS_PATH + "/{tourId}");
    assertThat(one.get("get").get("responses").propertyNames())
        .contains("200", "401", "403", "404");
    assertThat(one.get("put").get("responses").propertyNames())
        .contains("200", "400", "401", "403", "404", "409");
  }

  // ============================================================
  // Helpers: forms
  // ============================================================

  /**
   * Body của form tour: các ô của {@code TourInput} và {@code version}. Mặc định: 480 phút, Ẩn,
   * không giá, không lịch trình, mọi ngôn ngữ Nháp trống, {@code version} 0. Số để kiểu {@link
   * Object} để gửi được cả số lẻ.
   */
  static final class Form {
    String startPlaceId;
    Object durationMinutes = 480;
    List<Map<String, Object>> prices = List.of();
    boolean visible;
    String cover;
    List<Map<String, Object>> itinerary = List.of();
    Map<String, Map<String, Object>> translations = new LinkedHashMap<>();
    Long version = 0L;

    Form() {
      LOCALES.forEach(locale -> translations.put(locale, translationBody("DRAFT", null, null)));
    }
  }

  private String json(Form form) {
    Map<String, Object> body = new LinkedHashMap<>();
    body.put("startPlaceId", form.startPlaceId);
    body.put("durationMinutes", form.durationMinutes);
    body.put("prices", form.prices);
    body.put("isVisible", form.visible);
    body.put("coverImageId", form.cover);
    body.put("itinerary", form.itinerary);
    body.put("translations", form.translations);
    body.put("version", form.version);
    return json.writeValueAsString(body);
  }

  /** Tour mới từ Đà Nẵng, Ẩn, giá 4 chỗ, một dòng Địa điểm và một dòng chữ tự do, en Đã đăng. */
  private static Form newTour() {
    Form form = new Form();
    form.startPlaceId = DA_NANG.toString();
    form.prices = List.of(price("seat-4", 900_000));
    form.itinerary =
        List.of(placeLine("07:30", CITADEL), textLine(null, Map.of("en", "Lunch by the river")));
    form.translations.put("en", published(NEW_SLUG));
    return form;
  }

  /** {@code TOUR} như form vừa đọc. */
  private static Form theTour() {
    Form form = new Form();
    form.startPlaceId = HUE.toString();
    form.prices = List.of(price("seat-4", 1_200_000), price("seat-7", 1_500_000));
    form.visible = true;
    form.cover = COVER.toString();
    form.itinerary =
        List.of(
            placeLine("08:00", CITADEL),
            textLine("12:00", Map.of("en", "Lunch")),
            placeLine(null, TOMB));
    form.translations.put("en", published(EN_SLUG));
    form.translations.put("vi", translationBody("DRAFT", VI_DRAFT_SLUG, "Name"));
    return form;
  }

  private static Map<String, Object> price(String vehicleType, Number vnd) {
    return Map.of("vehicleType", vehicleType, "vnd", vnd);
  }

  private static Map<String, Object> placeLine(String time, UUID placeId) {
    Map<String, Object> line = new LinkedHashMap<>();
    line.put("kind", "PLACE");
    line.put("time", time);
    line.put("placeId", placeId == null ? null : placeId.toString());
    return line;
  }

  private static Map<String, Object> textLine(String time, Map<String, String> texts) {
    Map<String, Object> line = new LinkedHashMap<>();
    line.put("kind", "TEXT");
    line.put("time", time);
    line.put("texts", texts);
    return line;
  }

  private static Map<String, Object> published(String slug) {
    return translationBody("PUBLISHED", slug, "Name");
  }

  private static Map<String, Object> translationBody(String status, String slug, String name) {
    boolean published = "PUBLISHED".equals(status);
    Map<String, Object> translation = new LinkedHashMap<>();
    translation.put("status", status);
    translation.put("slug", slug);
    translation.put("name", name);
    translation.put("seoTitle", published ? "Title" : null);
    translation.put("seoDescription", published ? "Description" : null);
    translation.put("intro", null);
    translation.put("included", List.of());
    translation.put("excluded", List.of());
    return translation;
  }

  private static Arguments wrong(String name, String field, Consumer<Form> change) {
    return Arguments.of(name, field, change);
  }

  // ============================================================
  // Helpers: requests
  // ============================================================

  private MockHttpServletRequestBuilder getOne(UUID tour) {
    return get(TOURS_PATH + "/" + tour).header("Authorization", adminBearer);
  }

  private MockHttpServletRequestBuilder create(Form form) {
    return post(TOURS_PATH)
        .header("Authorization", adminBearer)
        .contentType(MediaType.APPLICATION_JSON)
        .content(json(form));
  }

  private MockHttpServletRequestBuilder update(UUID tour, Form form) {
    return put(TOURS_PATH + "/" + tour)
        .header("Authorization", adminBearer)
        .contentType(MediaType.APPLICATION_JSON)
        .content(json(form));
  }

  /** Một request mà, với quyền tour:manage, sẽ đọc, thêm hay đổi một tour. */
  private MockHttpServletRequestBuilder request(String method, String authorization) {
    Form changed = theTour();
    changed.durationMinutes = 300;
    MockHttpServletRequestBuilder request =
        switch (method) {
          case "GET" -> get(TOURS_PATH + "/" + TOUR);
          case "POST" -> post(TOURS_PATH).content(json(newTour()));
          case "PUT" -> put(TOURS_PATH + "/" + TOUR).content(json(changed));
          default -> throw new IllegalArgumentException(method);
        };
    request.contentType(MediaType.APPLICATION_JSON);
    return authorization == null ? request : request.header("Authorization", authorization);
  }

  private static MockHttpServletRequestBuilder publicTour(String slug) {
    return get("/api/v1/tours/{slug}", slug).param("locale", "en");
  }

  /** Slug đang dùng mà API công khai trả cho {@code slug}: khác nó thì web trả 308 tới slug đó. */
  private String publicSlug(String slug) throws Exception {
    return read(publicTour(slug)).get("tour").get("slug").asString();
  }

  private UUID created(Form form) throws Exception {
    var response =
        mockMvc.perform(create(form)).andExpect(status().isCreated()).andReturn().getResponse();
    return UUID.fromString(body(response).get("id").asString());
  }

  private JsonNode read(MockHttpServletRequestBuilder request) throws Exception {
    return body(mockMvc.perform(request).andExpect(status().isOk()).andReturn().getResponse());
  }

  private JsonNode body(MockHttpServletResponse response) throws Exception {
    return json.readTree(response.getContentAsString());
  }

  private int statusOf(MockHttpServletRequestBuilder request) {
    try {
      return mockMvc.perform(request).andReturn().getResponse().getStatus();
    } catch (Exception e) {
      throw new IllegalStateException(e);
    }
  }

  /** 400 {@code VALIDATION_FAILED} có lỗi ở mỗi ô của {@code fields}, và không gì đổi. */
  private void expectValidationFailedAndNothingSaved(
      MockHttpServletRequestBuilder request, String... fields) throws Exception {
    List<String> before = snapshot();

    var result =
        mockMvc
            .perform(request)
            .andExpect(status().isBadRequest())
            .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
            .andExpect(jsonPath("$.code").value("VALIDATION_FAILED"))
            .andReturn();

    JsonNode errors = body(result.getResponse()).get("errors");
    assertThat(StreamSupport.stream(errors.spliterator(), false))
        .extracting(error -> error.get("field").asString())
        .contains(fields);
    assertThat(snapshot()).isEqualTo(before);
  }

  private void expectSlugTakenAndNothingSaved(
      MockHttpServletRequestBuilder request, String locale, String slug) throws Exception {
    List<String> before = snapshot();

    mockMvc
        .perform(request)
        .andExpect(status().isConflict())
        .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
        .andExpect(jsonPath("$.code").value("TOUR_SLUG_TAKEN"))
        .andExpect(jsonPath("$.locale").value(locale))
        .andExpect(jsonPath("$.slug").value(slug));

    assertThat(snapshot()).isEqualTo(before);
    verify(webRevalidation, never()).revalidate(any(RevalidationTag[].class));
  }

  private void expectProblemAndNothingChanged(
      MockHttpServletRequestBuilder request, int status, String code) throws Exception {
    List<String> before = snapshot();

    mockMvc
        .perform(request)
        .andExpect(status().is(status))
        .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
        .andExpect(jsonPath("$.code").value(code));

    assertThat(snapshot()).isEqualTo(before);
    verify(webRevalidation, never()).revalidate(any(RevalidationTag[].class));
  }

  private static JsonNode translationsOf(JsonNode tour) {
    return tour.get("translations");
  }

  // ============================================================
  // Helpers: data
  // ============================================================

  private static UUID id(String suffix) {
    return UUID.fromString("01970000-0000-7000-8000-00000000" + suffix);
  }

  private void image(UUID id, boolean attached) {
    jdbc.sql(
            """
            INSERT INTO app.images
                (id, storage_key, content_type, width, height, byte_size, attached_at)
            VALUES (:id, replace(cast(:id AS text), '-', ''), 'image/jpeg', 2048, 1365, 1000,
                    CASE WHEN :attached THEN now() END)
            """)
        .param("id", id)
        .param("attached", attached)
        .update();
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

  private void tour(UUID id, UUID startPlace, int order, boolean visible, UUID cover) {
    jdbc.sql(
            """
            INSERT INTO app.tours (id, start_place_id, duration_minutes, is_visible, position,
                                   cover_image_id)
            VALUES (:id, :start, 480, :visible, :position, :cover)
            """)
        .param("id", id)
        .param("start", startPlace)
        .param("visible", visible)
        // Xa các position mà test khác có thể dùng.
        .param("position", 80_000 + order)
        .param("cover", cover)
        .update();
  }

  private void price(UUID tour, String vehicleType, int vnd) {
    jdbc.sql(
            """
            INSERT INTO app.tour_prices (tour_id, vehicle_type, price_vnd)
            VALUES (:tour, :type, :vnd)
            """)
        .param("tour", tour)
        .param("type", vehicleType)
        .param("vnd", vnd)
        .update();
  }

  /** Bản Đã đăng có từ {@code PUBLISHED_AT}; bản Nháp chưa từng đăng. */
  private void translation(UUID tour, String locale, String status, String slug) {
    boolean published = "PUBLISHED".equals(status);
    jdbc.sql(
            """
            INSERT INTO app.tour_translations (tour_id, locale, status, published_at, slug, name,
                                               seo_title, seo_description, included)
            VALUES (:tour, :locale, :status, cast(:publishedAt AS timestamptz), :slug, 'Name',
                    :title, :description, cast(:included AS text[]))
            """)
        .param("tour", tour)
        .param("locale", locale)
        .param("status", status)
        .param("publishedAt", published ? PUBLISHED_AT.toString() : null)
        .param("slug", slug)
        .param("title", published ? "Title" : null)
        .param("description", published ? "Description" : null)
        .param("included", published ? "{Fuel and driver}" : "{}")
        .update();
  }

  /** Dòng Địa điểm khi có {@code place}, dòng chữ tự do {@code en} khi không. */
  private void line(UUID tour, int position, String time, UUID place, String en) {
    UUID item =
        jdbc.sql(
                """
                INSERT INTO app.tour_itinerary_items (tour_id, position, kind, time_of_day,
                                                      place_id)
                VALUES (:tour, :position, :kind, cast(:time AS time), :place)
                RETURNING id
                """)
            .param("tour", tour)
            .param("position", position)
            .param("kind", place == null ? "TEXT" : "PLACE")
            .param("time", time)
            .param("place", place)
            .query(UUID.class)
            .single();
    if (en != null) {
      jdbc.sql(
              """
              INSERT INTO app.tour_itinerary_texts (item_id, locale, text)
              VALUES (:item, 'en', :text)
              """)
          .param("item", item)
          .param("text", en)
          .update();
    }
  }

  /** Mọi thứ một lần lưu có thể đổi, mỗi dòng một chuỗi, theo thứ tự cố định. */
  private List<String> snapshot() {
    return jdbc.sql(
            """
            SELECT 'tour' || t::text AS line FROM app.tours t
            UNION ALL SELECT 'price' || p::text FROM app.tour_prices p
            UNION ALL SELECT 'translation' || t::text FROM app.tour_translations t
            UNION ALL SELECT 'item' || i::text FROM app.tour_itinerary_items i
            UNION ALL SELECT 'text' || x::text FROM app.tour_itinerary_texts x
            UNION ALL SELECT 'redirect' || r::text FROM app.tour_slug_redirects r
            UNION ALL SELECT 'image' || i::text FROM app.images i
            ORDER BY line
            """)
        .query(String.class)
        .list();
  }

  /** Lịch trình của tour, mỗi dòng {@code position|kind|HH:mm|place_id|chữ theo ngôn ngữ}. */
  private List<String> itinerary(UUID tour) {
    return jdbc.sql(
            """
            SELECT concat(i.position, '|', i.kind, '|', to_char(i.time_of_day, 'HH24:MI'), '|',
                          coalesce(i.place_id::text, 'null'), '|',
                          (SELECT coalesce(jsonb_object_agg(x.locale, x.text), '{}')
                           FROM app.tour_itinerary_texts x WHERE x.item_id = i.id))
            FROM app.tour_itinerary_items i
            WHERE i.tour_id = :tour ORDER BY i.position
            """)
        .param("tour", tour)
        .query(String.class)
        .list();
  }

  private List<String> itineraryIds(UUID tour) {
    return jdbc.sql("SELECT id::text FROM app.tour_itinerary_items WHERE tour_id = :tour")
        .param("tour", tour)
        .query(String.class)
        .list();
  }

  /**
   * Mọi chữ của lịch trình trong DB: chỉ {@code TOUR} có chữ, nên chữ sót lại của dòng cũ lộ ra.
   */
  private List<String> allItineraryTexts() {
    return jdbc.sql("SELECT text FROM app.tour_itinerary_texts").query(String.class).list();
  }

  private List<String> prices(UUID tour) {
    return jdbc.sql(
            """
            SELECT vehicle_type || '=' || price_vnd FROM app.tour_prices
            WHERE tour_id = :tour ORDER BY vehicle_type
            """)
        .param("tour", tour)
        .query(String.class)
        .list();
  }

  private List<String> translationLocales(UUID tour) {
    return jdbc.sql(
            "SELECT locale FROM app.tour_translations WHERE tour_id = :tour ORDER BY locale")
        .param("tour", tour)
        .query(String.class)
        .list();
  }

  /** Dòng chuyển hướng tới tour, {@code locale|slug}. */
  private List<String> redirectsOf(UUID tour) {
    return jdbc.sql(
            """
            SELECT locale || '|' || slug FROM app.tour_slug_redirects
            WHERE tour_id = :tour ORDER BY locale, slug
            """)
        .param("tour", tour)
        .query(String.class)
        .list();
  }

  /** Một cột của tour; {@code column} là tên cột cố định của test, không từ request. */
  private String tourColumn(UUID tour, String column) {
    return column("app.tours WHERE id = :id", column, Map.of("id", tour));
  }

  private String translationColumn(UUID tour, String locale, String column) {
    return column(
        "app.tour_translations WHERE tour_id = :id AND locale = :locale",
        column,
        Map.of("id", tour, "locale", locale));
  }

  private String imageColumn(UUID image, String column) {
    return column("app.images WHERE id = :id", column, Map.of("id", image));
  }

  private String column(String from, String column, Map<String, Object> params) {
    List<String> values =
        jdbc.sql("SELECT " + column + "::text FROM " + from)
            .params(params)
            .query(String.class)
            .list();
    assertThat(values).hasSize(1);
    return values.getFirst();
  }

  private Instant updatedAt(UUID tour) {
    return jdbc.sql("SELECT updated_at FROM app.tours WHERE id = :id")
        .param("id", tour)
        .query(OffsetDateTime.class)
        .single()
        .toInstant();
  }

  /** Hikari của app tắt auto-commit: câu ghi cần transaction của chính nó để request thấy. */
  private void inTransaction(Runnable writes) {
    new TransactionTemplate(transactionManager).executeWithoutResult(status -> writes.run());
  }
}
