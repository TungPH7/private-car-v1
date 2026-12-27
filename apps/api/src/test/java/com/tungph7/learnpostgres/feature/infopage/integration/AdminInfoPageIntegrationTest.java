package com.tungph7.learnpostgres.feature.infopage.integration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.reset;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.nio.charset.StandardCharsets;
import java.sql.Connection;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.TimeUnit;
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
import com.tungph7.learnpostgres.feature.infopage.repository.InfoPageRepository;
import com.tungph7.learnpostgres.infrastructure.web.RevalidationTag;
import com.tungph7.learnpostgres.infrastructure.web.WebRevalidationClient;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

/**
 * {@code GET} và {@code PUT /api/v1/admin/info-pages} end-to-end trên Postgres thật (API Contract
 * "Trang thông tin của admin" của docs/specs/PCAR-152/plan.md; AC5, AC18, AC19, AC30, NFR7, NFR14):
 * bản nháp của V26, quyền {@code info-page:manage} của SecurityConfig, token thật. Webhook của web
 * là mock: test kiểm api nhờ web làm mới tag {@code info-pages} đúng lúc.
 *
 * <p>Mỗi test lưu thật, nên trước nó các trang được cất dưới dạng JSON và sau nó được trả lại
 * nguyên: các test khác đọc cùng bản nháp.
 */
@SpringBootTest
@AutoConfigureMockMvc
@ExtendWith(OutputCaptureExtension.class)
class AdminInfoPageIntegrationTest extends AbstractContainerBaseTest {

  private static final String PATH = "/api/v1/admin/info-pages";
  private static final List<String> LOCALES = List.of("en", "vi", "ko", "zh", "ja", "fr");

  /** Ảnh đang gắn ở trang about, ảnh vừa tải lên, và ảnh đang gắn ở chỗ khác. */
  private static final UUID CURRENT = UUID.fromString("01970000-0000-7000-8000-0000000a0001");

  private static final UUID UPLOADED = UUID.fromString("01970000-0000-7000-8000-0000000a0002");
  private static final UUID ATTACHED_ELSEWHERE =
      UUID.fromString("01970000-0000-7000-8000-0000000a0003");
  private static final UUID UNKNOWN = UUID.fromString("01970000-0000-7000-8000-0000000a0004");
  private static final List<UUID> IMAGES = List.of(CURRENT, UPLOADED, ATTACHED_ELSEWHERE);

  @Autowired MockMvc mockMvc;
  @Autowired ObjectMapper json;
  @Autowired JdbcClient jdbc;
  @Autowired PlatformTransactionManager transactionManager;
  @Autowired UserAccountRepository users;
  @Autowired RefreshTokenRepository refreshTokens;
  @Autowired PasswordEncoder passwordEncoder;
  @Autowired TokenService tokenService;
  @Autowired DataSource dataSource;
  @Autowired JdbcTemplate jdbcTemplate;

  @MockitoBean WebRevalidationClient webRevalidation;
  @MockitoSpyBean InfoPageRepository repository;

  private UserAccount admin;

  /** Authorization của một quản trị: ADMIN có quyền info-page:manage của V25. */
  private String adminBearer;

  /** Authorization của một tài khoản CUSTOMER: token hợp lệ, không có quyền đó. */
  private String customerBearer;

  private String savedPages;
  private String savedTranslations;

  @BeforeEach
  void signInAndKeepThePages() {
    admin =
        AuthFixtures.saveUser(
            users, passwordEncoder, "pages.admin@example.com", "long password", "ADMIN");
    adminBearer = "Bearer " + tokenService.issue(admin).accessToken();
    UserAccount customer =
        AuthFixtures.saveUser(
            users, passwordEncoder, "pages.customer@example.com", "long password", "CUSTOMER");
    customerBearer = "Bearer " + tokenService.issue(customer).accessToken();

    savedPages = rowsAsJson("app.info_pages");
    savedTranslations = rowsAsJson("app.info_page_translations");
    inTransaction(
        () -> {
          insertImage(CURRENT, true);
          insertImage(UPLOADED, false);
          insertImage(ATTACHED_ELSEWHERE, true);
        });
  }

  @AfterEach
  void giveThePagesBackAndSignOut() {
    inTransaction(
        () -> {
          jdbc.sql("DELETE FROM app.info_pages").update();
          insertRows("app.info_pages", savedPages);
          insertRows("app.info_page_translations", savedTranslations);
          jdbc.sql("DELETE FROM app.images WHERE id IN (:ids)").param("ids", IMAGES).update();
        });
    refreshTokens.deleteAll();
    users.deleteAll();
  }

  // ============================================================
  // GET danh sách
  // ============================================================

  @Test
  @DisplayName("AC18 the list gives the five pages with their languages and their last save")
  void list_givesTheFivePagesOfTheContract() throws Exception {
    inTransaction(() -> deleteTranslation("privacy-policy", "ja"));

    JsonNode list = read(getAs(PATH));

    assertThat(list.propertyNames()).containsExactlyInAnyOrder("pages", "faqItemCount");
    assertThat(elements(list.get("pages")).map(page -> page.get("page").asString()))
        .containsExactly(
            "about", "how-booking-works", "cancellation-policy", "privacy-policy", "terms");
    for (JsonNode page : list.get("pages")) {
      String code = page.get("page").asString();
      assertThat(page.propertyNames())
          .containsExactlyInAnyOrder("page", "locales", "contentUpdatedAt");
      assertThat(elements(page.get("locales")).map(JsonNode::asString))
          .as(code)
          .containsExactlyElementsOf(
              "privacy-policy".equals(code) ? List.of("en", "vi", "ko", "zh", "fr") : LOCALES);
      assertThat(Instant.parse(page.get("contentUpdatedAt").asString()))
          .isEqualTo(contentUpdatedAt(code));
    }
  }

  @Test
  @DisplayName("The list counts every question of the FAQ, hidden ones too")
  void list_countsTheQuestionsOfTheFaq() throws Exception {
    int before = read(getAs(PATH)).get("faqItemCount").asInt();
    UUID item = UUID.fromString("01970000-0000-7000-8000-0000000fa001");
    inTransaction(
        () ->
            jdbc.sql(
                    """
                    INSERT INTO app.faq_items (id, group_code, position, is_visible)
                    VALUES (?, 'prices', 900, false)
                    """)
                .param(item)
                .update());

    try {
      assertThat(read(getAs(PATH)).get("faqItemCount").asInt()).isEqualTo(before + 1);
    } finally {
      inTransaction(() -> jdbc.sql("DELETE FROM app.faq_items WHERE id = ?").param(item).update());
    }
  }

  // ============================================================
  // GET một trang
  // ============================================================

  @Test
  @DisplayName("AC18 a page comes with its six languages, null for one without content")
  void get_givesThePageOfTheContract() throws Exception {
    inTransaction(() -> deleteTranslation("terms", "ja"));

    JsonNode page = read(getAs(PATH + "/terms"));

    assertThat(page.propertyNames())
        .containsExactlyInAnyOrder("page", "image", "translations", "contentUpdatedAt", "version");
    assertThat(page.get("page").asString()).isEqualTo("terms");
    assertThat(page.get("image").isNull()).isTrue();
    assertThat(page.get("version").asLong()).isZero();
    assertThat(Instant.parse(page.get("contentUpdatedAt").asString()))
        .isEqualTo(contentUpdatedAt("terms"));
    assertThat(page.get("translations").propertyNames()).containsExactlyElementsOf(LOCALES);
    assertThat(page.get("translations").get("ja").isNull()).isTrue();
    JsonNode vietnamese = page.get("translations").get("vi");
    assertThat(vietnamese.propertyNames())
        .containsExactlyInAnyOrder("title", "seoDescription", "body");
    assertThat(vietnamese.get("title").asString()).isEqualTo("Điều khoản đặt xe riêng");
    assertThat(vietnamese.get("body").asString()).contains("{brand}");
  }

  @Test
  @DisplayName("The about page gives its image, with the id to send back")
  void get_givesTheImageOfTheAboutPage() throws Exception {
    inTransaction(() -> attachToAbout(CURRENT));

    JsonNode image = read(getAs(PATH + "/about")).get("image");

    assertThat(image.propertyNames()).containsExactlyInAnyOrder("id", "key", "width", "height");
    assertThat(image.get("id").asString()).isEqualTo(CURRENT.toString());
    assertThat(image.get("key").asString()).isEqualTo(CURRENT.toString().replace("-", ""));
    assertThat(image.get("width").asInt()).isEqualTo(1200);
    assertThat(image.get("height").asInt()).isEqualTo(1500);
  }

  @ParameterizedTest(name = "{0} {1} gives 404 and changes nothing")
  @MethodSource("unknownPages")
  void anUnknownPage_isNotFound(String method, String page) throws Exception {
    MockHttpServletRequestBuilder request =
        "GET".equals(method)
            ? getAs(PATH + "/" + page)
            : save(page, 0, null, Map.of("en", translation("Contact")));

    expectProblemAndNothingChanged(request, 404, "RESOURCE_NOT_FOUND");
  }

  static Stream<Arguments> unknownPages() {
    return Stream.of("GET", "PUT")
        .flatMap(method -> Stream.of("contact", "TERMS").map(page -> Arguments.of(method, page)));
  }

  // ============================================================
  // PUT: 200
  // ============================================================

  @Test
  @DisplayName("AC18 a save of the page changes the page the web reads, and its Last updated")
  void save_changesThePageOfTheWeb() throws Exception {
    Instant before = databaseNow();
    Map<String, Object> translations = saved("cancellation-policy");
    translations.put(
        "vi",
        translation(
            "Hủy chuyến", "Hủy miễn phí tới 24 giờ.", "Xem [liên hệ](/contact) của {brand}."));

    JsonNode saved = read(save("cancellation-policy", 0, null, translations));

    assertThat(saved).isEqualTo(read(getAs(PATH + "/cancellation-policy")));
    assertThat(saved.get("version").asLong()).isEqualTo(1);
    Instant contentUpdatedAt = Instant.parse(saved.get("contentUpdatedAt").asString());
    assertThat(contentUpdatedAt).isBetween(before, databaseNow());
    JsonNode web = read(get("/api/v1/info-pages/cancellation-policy").param("locale", "vi"));
    assertThat(web.get("title").asString()).isEqualTo("Hủy chuyến");
    assertThat(web.get("seoDescription").asString()).isEqualTo("Hủy miễn phí tới 24 giờ.");
    assertThat(web.get("body").asString()).isEqualTo("Xem [liên hệ](/contact) của {brand}.");
    assertThat(Instant.parse(web.get("contentUpdatedAt").asString())).isEqualTo(contentUpdatedAt);
  }

  @Test
  @DisplayName("AC5 a save with the Japanese content gives the web that language")
  void save_withTheMissingLanguage_givesItToTheWeb() throws Exception {
    inTransaction(() -> deleteTranslation("terms", "ja"));
    Map<String, Object> translations = saved("terms");
    assertThat(translations).containsEntry("ja", null);
    translations.put("ja", translation("利用規約", "予約の規約です。", "## 予約\n料金は1台ごとです。"));

    read(save("terms", 0, null, translations));

    JsonNode web = read(get("/api/v1/info-pages/terms").param("locale", "ja"));
    assertThat(web.get("contentLocale").asString()).isEqualTo("ja");
    assertThat(web.get("title").asString()).isEqualTo("利用規約");
    assertThat(elements(web.get("locales")).map(JsonNode::asString))
        .containsExactlyElementsOf(LOCALES);
  }

  @Test
  @DisplayName("AC5 a save with a language left blank takes it off the web")
  void save_withALanguageLeftBlank_removesItsContent() throws Exception {
    Map<String, Object> translations = saved("terms");
    translations.put("ja", translation("", " ", ""));
    translations.put("ko", null);

    JsonNode saved = read(save("terms", 0, null, translations));

    assertThat(saved.get("translations").get("ja").isNull()).isTrue();
    assertThat(saved.get("translations").get("ko").isNull()).isTrue();
    JsonNode web = read(get("/api/v1/info-pages/terms").param("locale", "ja"));
    assertThat(web.get("contentLocale").asString()).isEqualTo("en");
    assertThat(elements(web.get("locales")).map(JsonNode::asString))
        .containsExactly("en", "vi", "zh", "fr");
  }

  @Test
  @DisplayName("A save changes nothing of the other pages")
  void save_keepsTheOtherPages() throws Exception {
    List<String> before = snapshotWithout("terms");

    read(save("terms", 0, null, Map.of("en", translation("Terms"))));

    assertThat(snapshotWithout("terms")).isEqualTo(before);
  }

  @Test
  @DisplayName("NFR7 every accepted save sets the date and the version, even with no change")
  void save_withoutAnyChange_stillSetsTheDateAndTheVersion() throws Exception {
    Instant first = contentUpdatedAt("terms");

    JsonNode one = read(save("terms", 0, null, saved("terms")));
    JsonNode two = read(save("terms", 1, null, saved("terms")));

    assertThat(one.get("version").asLong()).isEqualTo(1);
    assertThat(two.get("version").asLong()).isEqualTo(2);
    assertThat(Instant.parse(one.get("contentUpdatedAt").asString())).isAfter(first);
    assertThat(Instant.parse(two.get("contentUpdatedAt").asString()))
        .isAfter(Instant.parse(one.get("contentUpdatedAt").asString()));
    assertThat(one.get("translations")).isEqualTo(two.get("translations"));
    assertThat(
            jdbc.sql("SELECT updated_by FROM app.info_pages WHERE code = 'terms'")
                .query(String.class)
                .single())
        .isEqualTo(admin.getId().toString());
  }

  @Test
  @DisplayName("A save asks the web to revalidate the info-pages tag, once")
  void save_asksTheWebToRevalidate() throws Exception {
    read(save("terms", 0, null, saved("terms")));

    verify(webRevalidation, times(1)).revalidate(RevalidationTag.INFO_PAGES);
  }

  @Test
  @DisplayName("NFR10 the log has the account, the page and the version, and no text of the page")
  void save_logsNoContent(CapturedOutput output) throws Exception {
    Map<String, Object> translations = saved("terms");
    translations.put("vi", translation("UNLOGGEDTITLE", "UNLOGGEDDESCRIPTION", "UNLOGGEDBODY"));

    read(save("terms", 0, null, translations));
    translations.put(
        "vi", translation("UNLOGGEDTITLE", "UNLOGGEDDESCRIPTION", "[UNLOGGEDBODY](UNLOGGED)"));
    mockMvc.perform(save("terms", 1, null, translations)).andExpect(status().isBadRequest());

    assertThat(output.getOut().lines().filter(line -> line.contains("Information page")))
        .singleElement()
        .asString()
        .contains("terms", "version 1", admin.getId().toString());
    assertThat(output.getAll()).doesNotContain("UNLOGGED");
  }

  // ============================================================
  // PUT: ảnh của trang about
  // ============================================================

  @Test
  @DisplayName("A save of the about page attaches the new image and retires the old one")
  void save_withANewImage_attachesItAndRetiresTheOldOne() throws Exception {
    inTransaction(() -> attachToAbout(CURRENT));

    JsonNode saved = read(save("about", 0, UPLOADED, saved("about")));

    assertThat(saved.get("image").get("id").asString()).isEqualTo(UPLOADED.toString());
    assertThat(isSet(UPLOADED, "attached_at")).isTrue();
    assertThat(isSet(CURRENT, "retired_at")).isTrue();
    JsonNode web = read(get("/api/v1/info-pages/about").param("locale", "en"));
    assertThat(web.get("image").get("key").asString())
        .isEqualTo(UPLOADED.toString().replace("-", ""));
  }

  @Test
  @DisplayName("A save with the current image keeps it, and one with null removes it")
  void save_keepsOrRemovesTheImage() throws Exception {
    inTransaction(() -> attachToAbout(CURRENT));

    assertThat(read(save("about", 0, CURRENT, saved("about"))).get("image").get("id").asString())
        .isEqualTo(CURRENT.toString());
    assertThat(isSet(CURRENT, "retired_at")).isFalse();

    assertThat(read(save("about", 1, null, saved("about"))).get("image").isNull()).isTrue();
    assertThat(isSet(CURRENT, "retired_at")).isTrue();
  }

  static Stream<UUID> imagesThatCannotBeAttached() {
    return Stream.of(ATTACHED_ELSEWHERE, UNKNOWN);
  }

  @ParameterizedTest(name = "AC19 the image {0} cannot be attached: 400 at imageId, nothing saved")
  @MethodSource("imagesThatCannotBeAttached")
  void save_withAnImageItCannotAttach_failsAtTheImage(UUID image) throws Exception {
    inTransaction(() -> attachToAbout(CURRENT));

    expectValidationFailedAndNothingSaved(
        save("about", 0, image, Map.of("en", translation("New"))), "imageId");
  }

  @Test
  @DisplayName("AC19 an image on a page that has none: 400 at imageId, nothing saved")
  void save_withAnImageOnAnotherPage_failsAtTheImage() throws Exception {
    expectValidationFailedAndNothingSaved(
        save("terms", 0, UPLOADED, Map.of("en", translation("New"))), "imageId");
  }

  // ============================================================
  // PUT: 400
  // ============================================================

  static Stream<Arguments> wrongPages() {
    Object right = translation("Right");
    return Stream.of(
        wrong("English without a title", with("en", translation("", "b", "c")), "en.title"),
        wrong(
            "English without a description",
            with("en", translation("a", null, "c")),
            "en.seoDescription"),
        wrong("English without a body", with("en", translation("a", "b", " ")), "en.body"),
        wrong("no English at all", with("en", null), "en.title", "en.seoDescription", "en.body"),
        wrong(
            "a language with only a body",
            with("en", right, "vi", translation("", "", "c")),
            "vi.title",
            "vi.seoDescription"),
        wrong(
            "a javascript link",
            with("en", right, "vi", translation("a", "b", "[x](javascript:alert(1))")),
            "vi.body"),
        wrong(
            "an http link",
            with("en", right, "fr", translation("a", "b", "[x](http://example.test)")),
            "fr.body"),
        wrong(
            "a link to another host",
            with("en", right, "ja", translation("a", "b", "[x](//example.test)")),
            "ja.body"),
        wrong(
            "a title of 121 characters",
            with("en", translation("a".repeat(121), "b", "c")),
            "en.title"),
        wrong(
            "a description of 161 characters",
            with("en", translation("a", "b".repeat(161), "c")),
            "en.seoDescription"),
        wrong(
            "a body of 20001 characters",
            with("en", translation("a", "b", "c".repeat(20_001))),
            "en.body"),
        wrong(
            "errors in three languages",
            with(
                "en",
                translation("", "b", "[x](y)"),
                "ko",
                translation("a", "b", null),
                "fr",
                translation("a".repeat(121), "b", "c")),
            "en.title",
            "en.body",
            "ko.body",
            "fr.title"));
  }

  @ParameterizedTest(name = "AC19 {0} fails at {2} and saves nothing")
  @MethodSource("wrongPages")
  void save_withAWrongField_failsAtThatFieldAndSavesNothing(
      String name, Map<String, Object> translations, List<String> fields) throws Exception {
    expectValidationFailedAndNothingSaved(
        save("terms", 0, null, translations),
        fields.stream().map(field -> "translations." + field).toArray(String[]::new));
  }

  @Test
  void save_withoutTranslationsAndVersion_failsAtBothAndSavesNothing() throws Exception {
    expectValidationFailedAndNothingSaved(
        saveBody("terms", adminBearer, "{}"), "translations", "version");
  }

  @ParameterizedTest
  @ValueSource(
      strings = {
        "",
        "{\"imageId\":\"not-an-id\",\"translations\":{},\"version\":0}",
        "{\"imageId\":null,\"translations\":[],\"version\":0}",
        "{\"imageId\":null,\"translations\":{\"en\":\"text\"},\"version\":0}"
      })
  void save_withABodyThatIsNotTheContract_givesABadRequestAndSavesNothing(String body)
      throws Exception {
    expectProblemAndNothingChanged(saveBody("terms", adminBearer, body), 400, "MALFORMED_REQUEST");
  }

  // ============================================================
  // PUT: 409, và lỗi giữa chừng
  // ============================================================

  @ParameterizedTest(name = "NFR7 version {0} is not the saved one: 409 and nothing changes")
  @ValueSource(longs = {0, 2})
  void save_withAnotherVersion_givesOptimisticLockConflictAndChangesNothing(long version)
      throws Exception {
    read(save("about", 0, null, saved("about")));
    reset(webRevalidation);

    expectProblemAndNothingChanged(
        save("about", version, UPLOADED, Map.of("en", translation("Late"))),
        409,
        "OPTIMISTIC_LOCK_CONFLICT");
  }

  @Test
  @DisplayName("NFR7 a save racing another one gives 409 and keeps the page of the other")
  void save_whileAnotherSaveCommits_givesOptimisticLockConflict() throws Exception {
    MockHttpServletRequestBuilder late = save("terms", 0, null, Map.of("en", translation("Late")));
    CompletableFuture<Integer> waiting;
    try (Connection other =
        LockTestSupport.holdRowLock(
            dataSource,
            "UPDATE app.info_pages SET version = version + 1 WHERE code = ? RETURNING code",
            "terms")) {
      waiting = CompletableFuture.supplyAsync(() -> statusOf(late));
      LockTestSupport.awaitLockWaiters(jdbcTemplate, 1);
      other.commit();
      assertThat(waiting.get(LockTestSupport.WAIT_SECONDS, TimeUnit.SECONDS)).isEqualTo(409);
    }

    JsonNode page = read(getAs(PATH + "/terms"));
    assertThat(page.get("version").asLong()).isEqualTo(1);
    assertThat(page.get("translations").get("en").get("title").asString()).isNotEqualTo("Late");
    verify(webRevalidation, never()).revalidate(any(RevalidationTag[].class));
  }

  @Test
  @DisplayName("NFR14 a save failing at its last step changes nothing, the images too")
  void save_failingAtItsLastStep_changesNothing() throws Exception {
    inTransaction(() -> attachToAbout(CURRENT));
    doThrow(new IllegalStateException("Simulated failure")).when(repository).find("about");

    expectProblemAndNothingChanged(
        save("about", 0, UPLOADED, Map.of("en", translation("New"))), 500, "INTERNAL_ERROR");
  }

  // ============================================================
  // 401, 403 (AC30), OpenAPI
  // ============================================================

  static Stream<Arguments> everyOperation() {
    return Stream.of(
        Arguments.of("GET", PATH),
        Arguments.of("GET", PATH + "/terms"),
        Arguments.of("PUT", PATH + "/terms"));
  }

  @ParameterizedTest(name = "AC30 {0} {1} without a token gives 401 and changes nothing")
  @MethodSource("everyOperation")
  void withoutAToken_givesUnauthenticatedAndChangesNothing(String method, String path)
      throws Exception {
    expectProblemAndNothingChanged(request(method, path, null), 401, "UNAUTHENTICATED");
  }

  @ParameterizedTest(name = "AC30 {0} {1} without info-page:manage gives 403, changes nothing")
  @MethodSource("everyOperation")
  void withoutThePermission_givesAccessDeniedAndChangesNothing(String method, String path)
      throws Exception {
    expectProblemAndNothingChanged(request(method, path, customerBearer), 403, "ACCESS_DENIED");
  }

  @Test
  void apiDocs_declareTheStatusesOfTheThreeOperations() throws Exception {
    JsonNode paths = read(get("/v3/api-docs")).get("paths");

    assertThat(paths.get(PATH).get("get").get("responses").propertyNames())
        .contains("200", "401", "403");
    assertThat(paths.get(PATH + "/{page}").get("get").get("responses").propertyNames())
        .contains("200", "401", "403", "404");
    assertThat(paths.get(PATH + "/{page}").get("put").get("responses").propertyNames())
        .contains("200", "400", "401", "403", "404", "409");
  }

  // ============================================================
  // Helpers: bodies and requests
  // ============================================================

  private static Map<String, Object> translation(String title) {
    return translation(title, "A description.", "A body.");
  }

  private static Map<String, Object> translation(String title, String seoDescription, String body) {
    Map<String, Object> translation = new LinkedHashMap<>();
    translation.put("title", title);
    translation.put("seoDescription", seoDescription);
    translation.put("body", body);
    return translation;
  }

  /** {@code ngôn ngữ, bản dịch, ngôn ngữ, bản dịch…}; ngôn ngữ còn lại là {@code null}. */
  private static Map<String, Object> with(Object... translations) {
    Map<String, Object> sent = new LinkedHashMap<>();
    for (int i = 0; i < translations.length; i += 2) {
      sent.put((String) translations[i], translations[i + 1]);
    }
    return sent;
  }

  private static Arguments wrong(String name, Map<String, Object> translations, String... fields) {
    return Arguments.of(name, translations, List.of(fields));
  }

  /** Bản dịch đang lưu của trang, như form đọc rồi gửi lại. */
  private Map<String, Object> saved(String page) throws Exception {
    Map<String, Object> translations = new LinkedHashMap<>();
    for (Map.Entry<String, JsonNode> one :
        read(getAs(PATH + "/" + page)).get("translations").properties()) {
      translations.put(one.getKey(), one.getValue().isNull() ? null : one.getValue());
    }
    return translations;
  }

  private MockHttpServletRequestBuilder getAs(String path) {
    return get(path).header("Authorization", adminBearer);
  }

  /** Lưu với đủ 6 ngôn ngữ: ngôn ngữ không có trong {@code translations} là {@code null}. */
  private MockHttpServletRequestBuilder save(
      String page, long version, UUID imageId, Map<String, Object> translations) {
    Map<String, Object> all = new LinkedHashMap<>();
    LOCALES.forEach(locale -> all.put(locale, translations.get(locale)));
    Map<String, Object> body = new LinkedHashMap<>();
    body.put("imageId", imageId);
    body.put("translations", all);
    body.put("version", version);
    return saveBody(page, adminBearer, json.writeValueAsString(body));
  }

  private static MockHttpServletRequestBuilder saveBody(
      String page, String authorization, String body) {
    MockHttpServletRequestBuilder request =
        put(PATH + "/" + page).contentType(MediaType.APPLICATION_JSON).content(body);
    return authorization == null ? request : request.header("Authorization", authorization);
  }

  /** Một request mà, với quyền info-page:manage, sẽ đọc hay đổi trang. */
  private MockHttpServletRequestBuilder request(String method, String path, String authorization) {
    if ("PUT".equals(method)) {
      Map<String, Object> translations = new LinkedHashMap<>();
      LOCALES.forEach(locale -> translations.put(locale, translation("Refused")));
      return saveBody(
          "terms",
          authorization,
          json.writeValueAsString(Map.of("translations", translations, "version", 0)));
    }
    MockHttpServletRequestBuilder request = get(path);
    return authorization == null ? request : request.header("Authorization", authorization);
  }

  private JsonNode read(MockHttpServletRequestBuilder request) throws Exception {
    return json.readTree(
        mockMvc
            .perform(request)
            .andExpect(status().isOk())
            .andReturn()
            .getResponse()
            .getContentAsString(StandardCharsets.UTF_8));
  }

  private int statusOf(MockHttpServletRequestBuilder request) {
    try {
      return mockMvc.perform(request).andReturn().getResponse().getStatus();
    } catch (Exception e) {
      throw new IllegalStateException(e);
    }
  }

  private static Stream<JsonNode> elements(JsonNode array) {
    return StreamSupport.stream(array.spliterator(), false);
  }

  /** 400 {@code VALIDATION_FAILED} với đúng các ô của {@code fields}, và không gì đổi. */
  private void expectValidationFailedAndNothingSaved(
      MockHttpServletRequestBuilder request, String... fields) throws Exception {
    List<String> before = snapshot();

    String problem =
        mockMvc
            .perform(request)
            .andExpect(status().isBadRequest())
            .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
            .andExpect(jsonPath("$.code").value("VALIDATION_FAILED"))
            .andReturn()
            .getResponse()
            .getContentAsString(StandardCharsets.UTF_8);

    assertThat(
            elements(json.readTree(problem).get("errors"))
                .map(error -> error.get("field").asString()))
        .containsExactly(fields);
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

  // ============================================================
  // Helpers: data
  // ============================================================

  /** Mọi thứ một lần lưu có thể đổi, mỗi dòng một chuỗi, theo thứ tự cố định. */
  private List<String> snapshot() {
    return snapshotWithout("");
  }

  private List<String> snapshotWithout(String page) {
    return jdbc.sql(
            """
            SELECT 'page' || p::text AS line FROM app.info_pages p WHERE p.code <> :page
            UNION ALL
            SELECT 'translation' || t::text FROM app.info_page_translations t
            WHERE t.page_code <> :page
            UNION ALL SELECT 'image' || i::text FROM app.images i
            ORDER BY line
            """)
        .param("page", page)
        .query(String.class)
        .list();
  }

  private String rowsAsJson(String table) {
    return jdbc.sql("SELECT coalesce(json_agg(t), '[]')::text FROM " + table + " t")
        .query(String.class)
        .single();
  }

  private void insertRows(String table, String rows) {
    jdbc.sql(
            "INSERT INTO %1$s SELECT * FROM json_populate_recordset(NULL::%1$s, ?::json)"
                .formatted(table))
        .param(rows)
        .update();
  }

  private void deleteTranslation(String page, String locale) {
    jdbc.sql("DELETE FROM app.info_page_translations WHERE page_code = ? AND locale = ?")
        .params(page, locale)
        .update();
  }

  private void insertImage(UUID id, boolean attached) {
    jdbc.sql(
            """
            INSERT INTO app.images
                (id, storage_key, content_type, width, height, byte_size, attached_at)
            VALUES (:id, replace(cast(:id AS text), '-', ''), 'image/jpeg', 1200, 1500, 1000,
                    CASE WHEN :attached THEN now() END)
            """)
        .param("id", id)
        .param("attached", attached)
        .update();
  }

  private void attachToAbout(UUID image) {
    jdbc.sql("UPDATE app.info_pages SET image_id = ? WHERE code = 'about'").param(image).update();
  }

  private boolean isSet(UUID image, String column) {
    return jdbc.sql("SELECT " + column + " IS NOT NULL FROM app.images WHERE id = ?")
        .param(image)
        .query(Boolean.class)
        .single();
  }

  private Instant contentUpdatedAt(String page) {
    return jdbc.sql("SELECT content_updated_at FROM app.info_pages WHERE code = ?")
        .param(page)
        .query((rs, rowNum) -> rs.getObject(1, OffsetDateTime.class).toInstant())
        .single();
  }

  private Instant databaseNow() {
    return jdbc.sql("SELECT clock_timestamp()")
        .query((rs, rowNum) -> rs.getObject(1, OffsetDateTime.class).toInstant())
        .single();
  }

  /** Hikari của app tắt auto-commit: câu ghi cần transaction của chính nó để request thấy. */
  private void inTransaction(Runnable writes) {
    new TransactionTemplate(transactionManager).executeWithoutResult(status -> writes.run());
  }
}
