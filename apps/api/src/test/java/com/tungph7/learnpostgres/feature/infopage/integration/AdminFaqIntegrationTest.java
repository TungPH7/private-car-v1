package com.tungph7.learnpostgres.feature.infopage.integration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.reset;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.request;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.nio.charset.StandardCharsets;
import java.sql.Connection;
import java.util.ArrayList;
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
import org.springframework.http.HttpMethod;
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
import com.tungph7.learnpostgres.feature.infopage.repository.FaqRepository;
import com.tungph7.learnpostgres.infrastructure.web.RevalidationTag;
import com.tungph7.learnpostgres.infrastructure.web.WebRevalidationClient;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

/**
 * {@code /api/v1/admin/faq-items} và {@code /api/v1/admin/faq-list} end-to-end trên Postgres thật
 * (API Contract "FAQ của admin" của docs/specs/PCAR-152/plan.md, cùng mục "Sửa sau review của PR
 * #132" của PCAR-162; AC20, AC21, AC30, NFR7, NFR14): quyền {@code info-page:manage} của
 * SecurityConfig, token thật. Webhook của web là mock: test kiểm api nhờ web làm mới tag {@code
 * info-pages} đúng lúc.
 *
 * <p>Mỗi test bắt đầu với năm câu của chính nó: ba câu {@code booking}, hai câu {@code prices}, đều
 * đang bật, có tiếng Anh và tiếng Việt, {@code version} 0. Nó lưu thật, nên bản nháp của V27 được
 * cất trước và trả lại nguyên sau mỗi test.
 */
@SpringBootTest
@AutoConfigureMockMvc
@ExtendWith(OutputCaptureExtension.class)
class AdminFaqIntegrationTest extends AbstractContainerBaseTest {

  private static final String ITEMS = "/api/v1/admin/faq-items";
  private static final String LIST = "/api/v1/admin/faq-list";
  private static final List<String> LOCALES = List.of("en", "vi", "ko", "zh", "ja", "fr");

  private static final UUID BOOKING_1 = UUID.fromString("01970000-0000-7000-8000-0000000fa011");
  private static final UUID BOOKING_2 = UUID.fromString("01970000-0000-7000-8000-0000000fa012");
  private static final UUID BOOKING_3 = UUID.fromString("01970000-0000-7000-8000-0000000fa013");
  private static final UUID PRICES_1 = UUID.fromString("01970000-0000-7000-8000-0000000fa021");
  private static final UUID PRICES_2 = UUID.fromString("01970000-0000-7000-8000-0000000fa022");
  private static final UUID UNKNOWN = UUID.fromString("01970000-0000-7000-8000-0000000fa099");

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
  @MockitoSpyBean FaqRepository repository;

  private UserAccount admin;

  /** Authorization của một quản trị: ADMIN có quyền info-page:manage của V25. */
  private String adminBearer;

  /** Authorization của một tài khoản CUSTOMER: token hợp lệ, không có quyền đó. */
  private String customerBearer;

  private String savedItems;
  private String savedTranslations;

  @BeforeEach
  void signInAndStartWithFiveQuestions() {
    admin =
        AuthFixtures.saveUser(
            users, passwordEncoder, "faq.admin@example.com", "long password", "ADMIN");
    adminBearer = "Bearer " + tokenService.issue(admin).accessToken();
    UserAccount customer =
        AuthFixtures.saveUser(
            users, passwordEncoder, "faq.customer@example.com", "long password", "CUSTOMER");
    customerBearer = "Bearer " + tokenService.issue(customer).accessToken();

    savedItems = rowsAsJson("app.faq_items");
    savedTranslations = rowsAsJson("app.faq_translations");
    inTransaction(
        () -> {
          jdbc.sql("DELETE FROM app.faq_items").update();
          insertItem(BOOKING_1, "booking", 1);
          insertItem(BOOKING_2, "booking", 2);
          insertItem(BOOKING_3, "booking", 3);
          insertItem(PRICES_1, "prices", 1);
          insertItem(PRICES_2, "prices", 2);
        });
  }

  @AfterEach
  void giveTheDraftsBackAndSignOut() {
    inTransaction(
        () -> {
          jdbc.sql("DELETE FROM app.faq_items").update();
          insertRows("app.faq_items", savedItems);
          insertRows("app.faq_translations", savedTranslations);
        });
    refreshTokens.deleteAll();
    users.deleteAll();
  }

  // ============================================================
  // GET
  // ============================================================

  @Test
  @DisplayName("AC20 the list gives every question, hidden ones too, by group and then by order")
  void list_givesTheQuestionsOfTheContract() throws Exception {
    inTransaction(
        () -> {
          insertItem(UNKNOWN, "changes", 1);
          jdbc.sql("UPDATE app.faq_items SET is_visible = false WHERE id = ?")
              .param(BOOKING_2)
              .update();
          jdbc.sql("UPDATE app.faq_items SET position = position + 10 WHERE id = ?")
              .param(BOOKING_1)
              .update();
        });

    JsonNode response = read(as(adminBearer, HttpMethod.GET, ITEMS));

    assertThat(response.propertyNames()).containsExactly("items");
    assertThat(elements(response.get("items")).map(item -> item.get("id").asString()))
        .containsExactly(
            BOOKING_2.toString(),
            BOOKING_3.toString(),
            BOOKING_1.toString(),
            PRICES_1.toString(),
            PRICES_2.toString(),
            UNKNOWN.toString());
    JsonNode first = response.get("items").get(0);
    assertThat(first.propertyNames())
        .containsExactlyInAnyOrder("id", "group", "isVisible", "translations", "version");
    assertThat(first.get("group").asString()).isEqualTo("booking");
    assertThat(first.get("isVisible").asBoolean()).isFalse();
    assertThat(first.get("version").asLong()).isZero();
    assertThat(first.get("translations").propertyNames()).containsExactlyElementsOf(LOCALES);
    assertThat(first.get("translations").get("fr").isNull()).isTrue();
    assertThat(first.get("translations").get("vi").propertyNames())
        .containsExactlyInAnyOrder("question", "answer");
    assertThat(first.get("translations").get("vi").get("question").asString())
        .isEqualTo("Question vi");
  }

  @Test
  void list_withoutAnyQuestion_isEmpty() throws Exception {
    inTransaction(() -> jdbc.sql("DELETE FROM app.faq_items").update());

    assertThat(read(as(adminBearer, HttpMethod.GET, ITEMS)).get("items")).isEmpty();
  }

  // ============================================================
  // POST
  // ============================================================

  @Test
  @DisplayName("AC20 a new question goes last in its group, and the web shows it")
  void create_addsTheQuestionLastInItsGroup() throws Exception {
    Map<String, Object> translations = new LinkedHashMap<>();
    translations.put("en", translation("  Is it new? ", "Yes, {brand} says so."));
    translations.put("ja", translation("新しい？", "はい。[連絡](/contact)"));

    JsonNode created = create(item("booking", true, translations));

    assertThat(created.get("group").asString()).isEqualTo("booking");
    assertThat(created.get("isVisible").asBoolean()).isTrue();
    assertThat(created.get("version").asLong()).isEqualTo(1);
    assertThat(created.get("translations").get("en").get("question").asString())
        .isEqualTo("Is it new?");
    assertThat(created.get("translations").get("vi").isNull()).isTrue();
    JsonNode items = read(as(adminBearer, HttpMethod.GET, ITEMS)).get("items");
    assertThat(items.get(3)).isEqualTo(created);
    assertThat(questionsOfTheWeb("ja")).containsExactly("新しい？");
    assertThat(questionsOfTheWeb("en").get(3)).isEqualTo("Is it new?");
    assertThat(updatedBy(created.get("id").asString())).isEqualTo(admin.getId().toString());
    verify(webRevalidation, times(1)).revalidate(RevalidationTag.INFO_PAGES);
  }

  @Test
  void create_theFirstQuestionOfAGroup_isAllowed() throws Exception {
    JsonNode created = create(item("airport", false, english("Where do we meet?")));

    assertThat(ids(read(as(adminBearer, HttpMethod.GET, ITEMS)))).last().isEqualTo(idOf(created));
    assertThat(questionsOfTheWeb("en")).doesNotContain("Where do we meet?");
  }

  @Test
  @DisplayName("NFR7 the 60th question is saved, the 61st gives 409 and nothing changes")
  void create_overSixtyQuestions_givesFaqLimitReached() throws Exception {
    inTransaction(() -> insertQuestionsUpTo(59));
    create(item("changes", true, english("The 60th")));
    reset(webRevalidation);

    expectProblemAndNothingChanged(
        send(HttpMethod.POST, ITEMS, item("changes", true, english("The 61st"))),
        409,
        "FAQ_LIMIT_REACHED");
  }

  @Test
  @DisplayName("NFR7 two questions added at once when one place is left: only one is saved")
  void create_twiceAtOnceWithOnePlaceLeft_savesOne() throws Exception {
    inTransaction(() -> insertQuestionsUpTo(59));

    // Hai nhóm khác nhau: UNIQUE (group_code, position) không chặn thay cho khóa
    List<Integer> statuses =
        runTogether(
            send(HttpMethod.POST, ITEMS, item("changes", true, english("One"))),
            send(HttpMethod.POST, ITEMS, item("airport", true, english("Two"))));

    assertThat(statuses).containsExactlyInAnyOrder(201, 409);
    assertThat(jdbc.sql("SELECT count(*) FROM app.faq_items").query(Integer.class).single())
        .isEqualTo(60);
  }

  @Test
  @DisplayName("Two questions added at once to a group are both saved, one after the other")
  void create_twiceAtOnce_savesBoth() throws Exception {
    List<Integer> statuses =
        runTogether(
            send(HttpMethod.POST, ITEMS, item("prices", true, english("One"))),
            send(HttpMethod.POST, ITEMS, item("prices", true, english("Two"))));

    assertThat(statuses).containsExactly(201, 201);
    assertThat(positions("prices")).containsExactly(1, 2, 3, 4);
  }

  // ============================================================
  // PUT một câu
  // ============================================================

  @Test
  @DisplayName("AC20 a saved question keeps its place, and the web shows its new text")
  void update_changesTheQuestionInItsPlace() throws Exception {
    Map<String, Object> translations = english("Changed?");
    translations.put("fr", translation("Changé ?", "Oui."));

    JsonNode saved = read(update(BOOKING_2, 0, item("booking", true, translations)));

    assertThat(saved.get("version").asLong()).isEqualTo(1);
    assertThat(saved.get("translations").get("vi").isNull()).isTrue();
    assertThat(saved.get("translations").get("fr").get("question").asString())
        .isEqualTo("Changé ?");
    JsonNode items = read(as(adminBearer, HttpMethod.GET, ITEMS)).get("items");
    assertThat(items.get(1)).isEqualTo(saved);
    assertThat(versionsWithout(BOOKING_2)).containsOnly(0L);
    assertThat(questionsOfTheWeb("en")).element(1).isEqualTo("Changed?");
    assertThat(questionsOfTheWeb("fr")).containsExactly("Changé ?");
    assertThat(updatedBy(BOOKING_2.toString())).isEqualTo(admin.getId().toString());
    verify(webRevalidation, times(1)).revalidate(RevalidationTag.INFO_PAGES);
  }

  @Test
  @DisplayName("AC20 a question moved to another group goes last there")
  void update_withAnotherGroup_movesTheQuestionToItsEnd() throws Exception {
    read(update(BOOKING_1, 0, item("prices", true, english("Moved"))));

    assertThat(ids(read(as(adminBearer, HttpMethod.GET, ITEMS))))
        .containsExactly(BOOKING_2, BOOKING_3, PRICES_1, PRICES_2, BOOKING_1);
    assertThat(versionsWithout(BOOKING_1)).containsOnly(0L);
  }

  @ParameterizedTest(name = "NFR7 version {0} is not the saved one: 409 and nothing changes")
  @ValueSource(longs = {0, 2})
  void update_withAnotherVersion_givesOptimisticLockConflict(long version) throws Exception {
    read(update(BOOKING_1, 0, item("booking", true, english("First save"))));
    reset(webRevalidation);

    expectProblemAndNothingChanged(
        update(BOOKING_1, version, item("prices", false, english("Late"))),
        409,
        "OPTIMISTIC_LOCK_CONFLICT");
  }

  @Test
  @DisplayName("NFR7 two saves of a question at once: the second gives 409")
  void update_twiceAtOnce_savesOne() throws Exception {
    List<Integer> statuses =
        runTogether(
            update(BOOKING_1, 0, item("booking", true, english("One"))),
            update(BOOKING_1, 0, item("booking", true, english("Two"))));

    assertThat(statuses).containsExactlyInAnyOrder(200, 409);
  }

  @Test
  void update_anUnknownQuestion_isNotFound() throws Exception {
    expectProblemAndNothingChanged(
        update(UNKNOWN, 0, item("booking", true, english("Nobody"))), 404, "RESOURCE_NOT_FOUND");
  }

  @Test
  @DisplayName("NFR14 a save failing at its last step changes nothing, the translations too")
  void update_failingAtItsLastStep_changesNothing() throws Exception {
    doThrow(new IllegalStateException("Simulated failure")).when(repository).find(BOOKING_1);

    expectProblemAndNothingChanged(
        update(BOOKING_1, 0, item("prices", false, english("Lost"))), 500, "INTERNAL_ERROR");
  }

  // ============================================================
  // POST, PUT: 400
  // ============================================================

  static Stream<Arguments> wrongQuestions() {
    Object right = translation("Right", "Right");
    return Stream.of(
        wrong("no group", null, with("en", right), "group"),
        wrong("an unknown group", "other", with("en", right), "group"),
        wrong(
            "English without a question",
            "booking",
            with("en", translation(" ", "b")),
            "translations.en.question"),
        wrong(
            "English without an answer",
            "booking",
            with("en", translation("a", null)),
            "translations.en.answer"),
        wrong(
            "no English at all",
            "booking",
            with("vi", right),
            "translations.en.question",
            "translations.en.answer"),
        wrong(
            "another language with only a question",
            "booking",
            with("en", right, "ja", translation("a", "")),
            "translations.ja.answer"),
        wrong(
            "another language with only an answer",
            "booking",
            with("en", right, "vi", translation("", "b")),
            "translations.vi.question"),
        wrong(
            "a question of 201 characters",
            "booking",
            with("en", translation("a".repeat(201), "b")),
            "translations.en.question"),
        wrong(
            "an answer of 2001 characters",
            "booking",
            with("en", translation("a", "b".repeat(2_001))),
            "translations.en.answer"),
        wrong(
            "a javascript link",
            "booking",
            with("en", right, "fr", translation("a", "[x](javascript:alert(1))")),
            "translations.fr.answer"));
  }

  @ParameterizedTest(name = "AC21 {0} fails at {3} and saves nothing")
  @MethodSource("wrongQuestions")
  void aWrongQuestion_failsAtItsFieldsAndSavesNothing(
      String name, String group, Map<String, Object> translations, List<String> fields)
      throws Exception {
    Map<String, Object> item = item(group, true, translations);

    expectValidationFailedAndNothingSaved(send(HttpMethod.POST, ITEMS, item), fields);
    expectValidationFailedAndNothingSaved(update(BOOKING_1, 0, item), fields);
  }

  @Test
  void anEmptyBody_failsAtEveryField() throws Exception {
    expectValidationFailedAndNothingSaved(
        send(HttpMethod.POST, ITEMS, Map.of()), List.of("group", "isVisible", "translations"));
    expectValidationFailedAndNothingSaved(
        send(HttpMethod.PUT, ITEMS + "/" + BOOKING_1, Map.of()),
        List.of("group", "isVisible", "translations", "version"));
    expectValidationFailedAndNothingSaved(send(HttpMethod.PUT, LIST, Map.of()), List.of("items"));
  }

  // ============================================================
  // DELETE
  // ============================================================

  @Test
  @DisplayName("AC20 a deleted question leaves the admin and the web, the others stay as they are")
  void delete_removesTheQuestion() throws Exception {
    expectNoContent(as(adminBearer, HttpMethod.DELETE, ITEMS + "/" + BOOKING_2));

    assertThat(ids(read(as(adminBearer, HttpMethod.GET, ITEMS))))
        .containsExactly(BOOKING_1, BOOKING_3, PRICES_1, PRICES_2);
    assertThat(questionsOfTheWeb("en")).hasSize(4);
    assertThat(versionsWithout(BOOKING_2)).containsOnly(0L);
    verify(webRevalidation, times(1)).revalidate(RevalidationTag.INFO_PAGES);
    reset(webRevalidation);

    expectProblemAndNothingChanged(
        as(adminBearer, HttpMethod.DELETE, ITEMS + "/" + BOOKING_2), 404, "RESOURCE_NOT_FOUND");
  }

  // ============================================================
  // PUT danh sách
  // ============================================================

  @Test
  @DisplayName("AC20 the list saves the new order and the switches, on the web too")
  void saveList_changesTheOrderAndTheSwitches() throws Exception {
    expectNoContent(
        saveList(
            entry(BOOKING_2, true, 0),
            entry(BOOKING_1, true, 0),
            entry(BOOKING_3, true, 0),
            entry(PRICES_1, true, 0),
            entry(PRICES_2, false, 0)));

    JsonNode items = read(as(adminBearer, HttpMethod.GET, ITEMS)).get("items");
    assertThat(elements(items).map(AdminFaqIntegrationTest::idOf))
        .containsExactly(BOOKING_2, BOOKING_1, BOOKING_3, PRICES_1, PRICES_2);
    assertThat(elements(items).map(item -> item.get("isVisible").asBoolean()))
        .containsExactly(true, true, true, true, false);
    // Chỉ câu đổi chỗ hay đổi công tắc tăng version: migration sau còn sửa được câu version 0
    assertThat(elements(items).map(item -> item.get("version").asLong()))
        .containsExactly(1L, 1L, 0L, 0L, 1L);
    assertThat(updatedBy(BOOKING_1.toString())).isEqualTo(admin.getId().toString());
    assertThat(updatedBy(BOOKING_3.toString())).isEqualTo("system");
    assertThat(idsOfTheWeb()).containsExactly(BOOKING_2, BOOKING_1, BOOKING_3, PRICES_1);
    verify(webRevalidation, times(1)).revalidate(RevalidationTag.INFO_PAGES);
  }

  @Test
  @DisplayName("AC20 a question turned off and on again comes back to its place")
  void saveList_turnedOffAndOnAgain_keepsItsPlace() throws Exception {
    expectNoContent(saveList(currentList(BOOKING_2, false)));
    assertThat(idsOfTheWeb()).containsExactly(BOOKING_1, BOOKING_3, PRICES_1, PRICES_2);

    expectNoContent(saveList(currentList(BOOKING_2, true)));
    assertThat(idsOfTheWeb()).containsExactly(BOOKING_1, BOOKING_2, BOOKING_3, PRICES_1, PRICES_2);
  }

  @Test
  @DisplayName("The place left by a deleted question does not count as a new order")
  void saveList_afterADelete_changesOnlyTheSwitchedQuestion() throws Exception {
    expectNoContent(as(adminBearer, HttpMethod.DELETE, ITEMS + "/" + BOOKING_1));

    expectNoContent(saveList(currentList(PRICES_1, false)));

    assertThat(versionsWithout(PRICES_1)).containsOnly(0L);
    assertThat(positions("booking")).containsExactly(2, 3);
  }

  @Test
  @DisplayName("The list as it is saved already: nothing changes, and the web is not asked")
  void saveList_withoutAnyChange_changesNothing() throws Exception {
    List<String> before = snapshot();

    expectNoContent(saveList(currentList(BOOKING_1, true)));

    assertThat(snapshot()).isEqualTo(before);
    verify(webRevalidation, never()).revalidate(any(RevalidationTag[].class));
  }

  @Test
  void saveList_ofAnEmptyFaq_isAllowed() throws Exception {
    inTransaction(() -> jdbc.sql("DELETE FROM app.faq_items").update());

    expectNoContent(saveList());
  }

  @Test
  @DisplayName("NFR7 a question too many, too few, or another one: 409 and nothing changes")
  void saveList_withOtherQuestions_givesFaqListStale() throws Exception {
    List<Map<String, Object>> tooFew = currentList(PRICES_1, false);
    tooFew.removeLast();
    List<Map<String, Object>> tooMany = currentList(PRICES_1, false);
    tooMany.add(entry(UNKNOWN, true, 0));
    List<Map<String, Object>> another = currentList(PRICES_1, false);
    another.set(0, entry(UNKNOWN, true, 0));

    for (List<Map<String, Object>> stale : List.of(tooFew, tooMany, another)) {
      expectProblemAndNothingChanged(saveList(stale), 409, "FAQ_LIST_STALE");
    }
  }

  @Test
  @DisplayName("AC20 tab B, loaded before tab A turned a question off, cannot turn it on again")
  void saveList_ofATabLoadedBeforeASwitch_givesFaqListStale() throws Exception {
    List<Map<String, Object>> tabA = currentList(BOOKING_1, false);
    List<Map<String, Object>> tabB = currentList(BOOKING_1, true);
    tabB.addLast(tabB.remove(3)); // đổi chỗ hai câu prices

    expectNoContent(saveList(tabA));
    reset(webRevalidation);

    expectProblemAndNothingChanged(saveList(tabB), 409, "FAQ_LIST_STALE");
    assertThat(idsOfTheWeb()).containsExactly(BOOKING_2, BOOKING_3, PRICES_1, PRICES_2);
  }

  @Test
  @DisplayName("Tab B, loaded before tab A changed the order, cannot undo it")
  void saveList_ofATabLoadedBeforeANewOrder_givesFaqListStale() throws Exception {
    List<Map<String, Object>> tabA = currentList(BOOKING_1, true);
    tabA.addLast(tabA.remove(3));
    List<Map<String, Object>> tabB = currentList(BOOKING_1, false);

    expectNoContent(saveList(tabA));
    reset(webRevalidation);

    expectProblemAndNothingChanged(saveList(tabB), 409, "FAQ_LIST_STALE");
  }

  @Test
  @DisplayName("NFR7 the dialog of the same tab does not make its next list save stale")
  void saveList_withTheVersionOfTheDialog_isAllowed() throws Exception {
    List<Map<String, Object>> tab = currentList(PRICES_2, false);
    JsonNode saved = read(update(BOOKING_1, 0, item("booking", true, english("Edited"))));
    expectNoContent(as(adminBearer, HttpMethod.DELETE, ITEMS + "/" + BOOKING_3));

    tab.set(0, entry(BOOKING_1, true, saved.get("version").asLong()));
    tab.remove(2);

    expectNoContent(saveList(tab));
  }

  @Test
  @DisplayName("NFR7 two lists saved at once: the second gives 409")
  void saveList_twiceAtOnce_savesOne() throws Exception {
    List<Integer> statuses =
        runTogether(
            saveList(currentList(BOOKING_1, false)), saveList(currentList(BOOKING_2, false)));

    assertThat(statuses).containsExactlyInAnyOrder(204, 409);
  }

  @Test
  void saveList_withAQuestionTwice_failsAtTheSecond() throws Exception {
    List<Map<String, Object>> list = currentList(BOOKING_1, false);
    list.add(entry(BOOKING_1, true, 0));

    expectValidationFailedAndNothingSaved(saveList(list), List.of("items[5].id"));
  }

  // ============================================================
  // Body không đúng hợp đồng, log
  // ============================================================

  static Stream<Arguments> malformedRequests() {
    return Stream.of(
        Arguments.of("POST", ITEMS, ""),
        Arguments.of("POST", ITEMS, "{\"group\":\"booking\",\"translations\":[]}"),
        Arguments.of("PUT", ITEMS + "/" + BOOKING_1, "{\"version\":\"new\"}"),
        Arguments.of("PUT", LIST, "{\"items\":[{\"id\":\"not-an-id\"}]}"));
  }

  @ParameterizedTest(name = "{0} {1} with the body {2} gives 400 and saves nothing")
  @MethodSource("malformedRequests")
  void aBodyThatIsNotTheContract_givesABadRequest(String method, String path, String body)
      throws Exception {
    expectProblemAndNothingChanged(
        as(adminBearer, HttpMethod.valueOf(method), path)
            .contentType(MediaType.APPLICATION_JSON)
            .content(body),
        400,
        "MALFORMED_REQUEST");
  }

  @ParameterizedTest
  @ValueSource(strings = {"PUT", "DELETE"})
  void anIdThatIsNotAUuid_givesABadRequest(String method) throws Exception {
    MockHttpServletRequestBuilder request =
        as(adminBearer, HttpMethod.valueOf(method), ITEMS + "/first")
            .contentType(MediaType.APPLICATION_JSON)
            .content("{}");

    expectProblemAndNothingChanged(request, 400, "INVALID_PARAMETER");
  }

  @Test
  @DisplayName("NFR10 the log has the account, the action and the id, and no text of a question")
  void theLog_hasNoText(CapturedOutput output) throws Exception {
    JsonNode created = create(item("changes", true, english("UNLOGGED")));
    UUID id = idOf(created);
    read(update(id, 1, item("changes", true, english("UNLOGGED again"))));
    expectNoContent(saveList(currentList(id, false)));
    expectNoContent(as(adminBearer, HttpMethod.DELETE, ITEMS + "/" + id));
    mockMvc
        .perform(
            send(HttpMethod.POST, ITEMS, item("UNLOGGED", true, english("[UNLOGGED](UNLOGGED)"))))
        .andExpect(status().isBadRequest());

    assertThat(output.getOut().lines().filter(line -> line.contains("FAQ")))
        .hasSize(4)
        .allSatisfy(line -> assertThat(line).contains(admin.getId().toString(), id.toString()));
    assertThat(output.getAll()).doesNotContain("UNLOGGED");
  }

  // ============================================================
  // 401, 403 (AC30), OpenAPI
  // ============================================================

  static Stream<Arguments> everyOperation() {
    return Stream.of(
        Arguments.of("GET", ITEMS),
        Arguments.of("POST", ITEMS),
        Arguments.of("PUT", ITEMS + "/" + BOOKING_1),
        Arguments.of("DELETE", ITEMS + "/" + BOOKING_1),
        Arguments.of("PUT", LIST));
  }

  @ParameterizedTest(name = "AC30 {0} {1} without a token gives 401 and changes nothing")
  @MethodSource("everyOperation")
  void withoutAToken_givesUnauthenticatedAndChangesNothing(String method, String path)
      throws Exception {
    expectProblemAndNothingChanged(rightRequest(method, path, null), 401, "UNAUTHENTICATED");
  }

  @ParameterizedTest(name = "AC30 {0} {1} without info-page:manage gives 403, changes nothing")
  @MethodSource("everyOperation")
  void withoutThePermission_givesAccessDeniedAndChangesNothing(String method, String path)
      throws Exception {
    expectProblemAndNothingChanged(
        rightRequest(method, path, customerBearer), 403, "ACCESS_DENIED");
  }

  @Test
  void apiDocs_declareTheStatusesOfTheFiveOperations() throws Exception {
    JsonNode paths = read(get("/v3/api-docs")).get("paths");

    assertThat(statuses(paths, ITEMS, "get")).contains("200", "401", "403");
    assertThat(statuses(paths, ITEMS, "post")).contains("201", "400", "401", "403", "409");
    assertThat(statuses(paths, ITEMS + "/{itemId}", "put"))
        .contains("200", "400", "401", "403", "404", "409");
    assertThat(statuses(paths, ITEMS + "/{itemId}", "delete")).contains("204", "401", "403", "404");
    assertThat(statuses(paths, LIST, "put")).contains("204", "400", "401", "403", "409");
  }

  // ============================================================
  // Helpers: bodies and requests
  // ============================================================

  private static Map<String, Object> translation(String question, String answer) {
    Map<String, Object> translation = new LinkedHashMap<>();
    translation.put("question", question);
    translation.put("answer", answer);
    return translation;
  }

  private static Map<String, Object> english(String question) {
    Map<String, Object> translations = new LinkedHashMap<>();
    translations.put("en", translation(question, "An answer."));
    return translations;
  }

  /** {@code ngôn ngữ, bản dịch, ngôn ngữ, bản dịch…}. */
  private static Map<String, Object> with(Object... translations) {
    Map<String, Object> sent = new LinkedHashMap<>();
    for (int i = 0; i < translations.length; i += 2) {
      sent.put((String) translations[i], translations[i + 1]);
    }
    return sent;
  }

  private static Arguments wrong(
      String name, String group, Map<String, Object> translations, String... fields) {
    return Arguments.of(name, group, translations, List.of(fields));
  }

  /** Một câu với đủ 6 ngôn ngữ: ngôn ngữ không có trong {@code translations} là {@code null}. */
  private static Map<String, Object> item(
      String group, boolean isVisible, Map<String, Object> translations) {
    Map<String, Object> all = new LinkedHashMap<>();
    LOCALES.forEach(locale -> all.put(locale, translations.get(locale)));
    Map<String, Object> item = new LinkedHashMap<>();
    item.put("group", group);
    item.put("isVisible", isVisible);
    item.put("translations", all);
    return item;
  }

  private static Map<String, Object> entry(UUID id, boolean isVisible, long version) {
    return Map.of("id", id, "isVisible", isVisible, "version", version);
  }

  /** Danh sách như một tab vừa tải, với công tắc của {@code id} là {@code isVisible}. */
  private List<Map<String, Object>> currentList(UUID id, boolean isVisible) throws Exception {
    List<Map<String, Object>> list = new ArrayList<>();
    for (JsonNode item : read(as(adminBearer, HttpMethod.GET, ITEMS)).get("items")) {
      UUID itemId = idOf(item);
      list.add(
          entry(
              itemId,
              itemId.equals(id) ? isVisible : item.get("isVisible").asBoolean(),
              item.get("version").asLong()));
    }
    return list;
  }

  @SafeVarargs
  private MockHttpServletRequestBuilder saveList(Map<String, Object>... entries) {
    return saveList(List.of(entries));
  }

  private MockHttpServletRequestBuilder saveList(List<Map<String, Object>> entries) {
    return send(HttpMethod.PUT, LIST, Map.of("items", entries));
  }

  private MockHttpServletRequestBuilder update(UUID id, long version, Map<String, Object> item) {
    Map<String, Object> body = new LinkedHashMap<>(item);
    body.put("version", version);
    return send(HttpMethod.PUT, ITEMS + "/" + id, body);
  }

  private JsonNode create(Map<String, Object> item) throws Exception {
    return json.readTree(
        mockMvc
            .perform(send(HttpMethod.POST, ITEMS, item))
            .andExpect(status().isCreated())
            .andReturn()
            .getResponse()
            .getContentAsString(StandardCharsets.UTF_8));
  }

  private MockHttpServletRequestBuilder send(HttpMethod method, String path, Object body) {
    return as(adminBearer, method, path)
        .contentType(MediaType.APPLICATION_JSON)
        .content(json.writeValueAsString(body));
  }

  private static MockHttpServletRequestBuilder as(
      String authorization, HttpMethod method, String path) {
    MockHttpServletRequestBuilder request = request(method, path);
    return authorization == null ? request : request.header("Authorization", authorization);
  }

  /** Một request mà, với quyền info-page:manage, sẽ đọc hay đổi FAQ. */
  private MockHttpServletRequestBuilder rightRequest(
      String method, String path, String authorization) {
    MockHttpServletRequestBuilder request = as(authorization, HttpMethod.valueOf(method), path);
    if ("GET".equals(method) || "DELETE".equals(method)) {
      return request;
    }
    Map<String, Object> question = item("booking", false, english("Refused"));
    question.put("version", 0);
    Object list =
        Map.of(
            "items",
            Stream.of(BOOKING_1, BOOKING_2, BOOKING_3, PRICES_1, PRICES_2)
                .map(id -> entry(id, false, 0))
                .toList());
    return request
        .contentType(MediaType.APPLICATION_JSON)
        .content(json.writeValueAsString(LIST.equals(path) ? list : question));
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

  private void expectNoContent(MockHttpServletRequestBuilder request) throws Exception {
    mockMvc.perform(request).andExpect(status().isNoContent()).andExpect(content().string(""));
  }

  /**
   * Hai request chồng nhau thật: một transaction khác giữ khóa bảng cho tới khi cả hai cùng chờ,
   * một ở câu ghi của nó, một ở khóa của lần ghi FAQ.
   */
  private List<Integer> runTogether(
      MockHttpServletRequestBuilder one, MockHttpServletRequestBuilder two) throws Exception {
    try (Connection gate =
        LockTestSupport.holdTableLock(dataSource, "LOCK TABLE app.faq_items IN EXCLUSIVE MODE")) {
      CompletableFuture<Integer> first = CompletableFuture.supplyAsync(() -> statusOf(one));
      CompletableFuture<Integer> second = CompletableFuture.supplyAsync(() -> statusOf(two));
      LockTestSupport.awaitLockWaiters(jdbcTemplate, 2);
      gate.commit();
      return List.of(
          first.get(LockTestSupport.WAIT_SECONDS, TimeUnit.SECONDS),
          second.get(LockTestSupport.WAIT_SECONDS, TimeUnit.SECONDS));
    }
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

  private static UUID idOf(JsonNode item) {
    return UUID.fromString(item.get("id").asString());
  }

  private static List<UUID> ids(JsonNode list) {
    return elements(list.get("items")).map(AdminFaqIntegrationTest::idOf).toList();
  }

  private static List<String> statuses(JsonNode paths, String path, String method) {
    return List.copyOf(paths.get(path).get(method).get("responses").propertyNames());
  }

  private List<UUID> idsOfTheWeb() throws Exception {
    return ids(read(get("/api/v1/faq").param("locale", "en")));
  }

  private List<String> questionsOfTheWeb(String locale) throws Exception {
    return elements(read(get("/api/v1/faq").param("locale", locale)).get("items"))
        .map(item -> item.get("question").asString())
        .toList();
  }

  /** 400 {@code VALIDATION_FAILED} với đúng các ô của {@code fields}, và không gì đổi. */
  private void expectValidationFailedAndNothingSaved(
      MockHttpServletRequestBuilder request, List<String> fields) throws Exception {
    JsonNode problem = expectProblemAndNothingChanged(request, 400, "VALIDATION_FAILED");

    assertThat(elements(problem.get("errors")).map(error -> error.get("field").asString()))
        .containsExactlyElementsOf(fields);
  }

  private JsonNode expectProblemAndNothingChanged(
      MockHttpServletRequestBuilder request, int status, String code) throws Exception {
    List<String> before = snapshot();

    String problem =
        mockMvc
            .perform(request)
            .andExpect(status().is(status))
            .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
            .andExpect(jsonPath("$.code").value(code))
            .andReturn()
            .getResponse()
            .getContentAsString(StandardCharsets.UTF_8);

    assertThat(snapshot()).isEqualTo(before);
    verify(webRevalidation, never()).revalidate(any(RevalidationTag[].class));
    return json.readTree(problem);
  }

  // ============================================================
  // Helpers: data
  // ============================================================

  /** Mọi thứ một lần lưu có thể đổi, mỗi dòng một chuỗi, theo thứ tự cố định. */
  private List<String> snapshot() {
    return jdbc.sql(
            """
            SELECT 'item' || i::text AS line FROM app.faq_items i
            UNION ALL SELECT 'translation' || t::text FROM app.faq_translations t
            ORDER BY line
            """)
        .query(String.class)
        .list();
  }

  private List<Long> versionsWithout(UUID id) {
    return jdbc.sql("SELECT version FROM app.faq_items WHERE id <> ?")
        .param(id)
        .query(Long.class)
        .list();
  }

  private List<Integer> positions(String group) {
    return jdbc.sql("SELECT position FROM app.faq_items WHERE group_code = ? ORDER BY position")
        .param(group)
        .query(Integer.class)
        .list();
  }

  private String updatedBy(String id) {
    return jdbc.sql("SELECT updated_by FROM app.faq_items WHERE id = ?::uuid")
        .param(id)
        .query(String.class)
        .single();
  }

  private void insertItem(UUID id, String group, int position) {
    jdbc.sql(
            "INSERT INTO app.faq_items (id, group_code, position, is_visible) VALUES (?, ?, ?,"
                + " true)")
        .params(id, group, position)
        .update();
    for (String locale : List.of("en", "vi")) {
      jdbc.sql(
              "INSERT INTO app.faq_translations (item_id, locale, question, answer)"
                  + " VALUES (?, ?, ?, 'An answer.')")
          .params(id, locale, "Question " + locale)
          .update();
    }
  }

  /** Thêm câu vào nhóm {@code changes} cho tới khi FAQ có {@code count} câu. */
  private void insertQuestionsUpTo(int count) {
    int present = jdbc.sql("SELECT count(*) FROM app.faq_items").query(Integer.class).single();
    for (int i = 1; i <= count - present; i++) {
      insertItem(UUID.randomUUID(), "changes", i);
    }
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

  /** Hikari của app tắt auto-commit: câu ghi cần transaction của chính nó để request thấy. */
  private void inTransaction(Runnable writes) {
    new TransactionTemplate(transactionManager).executeWithoutResult(status -> writes.run());
  }
}
