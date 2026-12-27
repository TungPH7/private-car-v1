package com.tungph7.learnpostgres.feature.infopage.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.catchThrowableOfType;

import java.util.Arrays;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Stream;

import org.assertj.core.api.ThrowableAssert.ThrowingCallable;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.MethodSource;
import org.junit.jupiter.params.provider.NullSource;
import org.junit.jupiter.params.provider.ValueSource;

import com.tungph7.learnpostgres.common.error.BadRequestException;
import com.tungph7.learnpostgres.common.error.ErrorCode;
import com.tungph7.learnpostgres.feature.infopage.dto.FaqItemInput;
import com.tungph7.learnpostgres.feature.infopage.dto.FaqListInput;
import com.tungph7.learnpostgres.feature.infopage.dto.FaqTranslation;
import com.tungph7.learnpostgres.feature.infopage.dto.UpdateFaqItemInput;

/**
 * Luật của một lần lưu FAQ (API Contract "FAQ của admin" của plan PCAR-152; AC21, NFR7), dù admin
 * đã kiểm. Lỗi là 400 {@code VALIDATION_FAILED} với một mục {@code errors[]} cho mỗi ô sai.
 */
class FaqInputRulesTest {

  private static final List<String> LOCALES = List.of("en", "vi", "ko", "zh", "ja", "fr");
  private static final FaqTranslation ENGLISH =
      new FaqTranslation("Can I cancel?", "Yes. See our [policy](/cancellation-policy).");
  private static final UUID ONE = UUID.fromString("01970000-0000-7000-8000-00000000f001");
  private static final UUID TWO = UUID.fromString("01970000-0000-7000-8000-00000000f002");
  private static final String REQUIRED = "must not be blank";
  private static final String ALL_OR_NONE =
      "must not be blank when the other field of this language has content";

  // ============================================================
  // Một câu hợp lệ
  // ============================================================

  @ParameterizedTest
  @ValueSource(strings = {"booking", "prices", "airport", "changes"})
  void check_eachGroupOfTheContract_isAllowed(String group) {
    assertThat(check(new FaqItemInput(group, false, translations(Map.of("en", ENGLISH)))))
        .containsExactly(Map.entry("en", ENGLISH));
  }

  @Test
  @DisplayName("Chỉ những ngôn ngữ có nội dung, theo thứ tự của site; hai ô trống là không có")
  void check_givesTheLanguagesWithContent_inTheOrderOfTheSite() {
    FaqTranslation french = new FaqTranslation("Puis-je annuler ?", "Oui.");
    Map<String, FaqTranslation> sent = new LinkedHashMap<>();
    sent.put("fr", french);
    sent.putAll(
        translations(Map.of("en", ENGLISH, "fr", french, "ja", new FaqTranslation(" ", ""))));

    assertThat(check(item(sent)))
        .containsExactly(Map.entry("en", ENGLISH), Map.entry("fr", french));
  }

  @Test
  @DisplayName("Bỏ khoảng trắng đầu và cuối của mỗi ô, giữ nguyên phần giữa")
  void check_stripsTheEndsOfEachField() {
    FaqTranslation sent = new FaqTranslation("  Can  I? ", "\n- One\n\n- Two \n");

    assertThat(check(item(translations(Map.of("en", sent)))))
        .containsEntry("en", new FaqTranslation("Can  I?", "- One\n\n- Two"));
  }

  @Test
  @DisplayName("NFR7: đúng giới hạn thì được, đếm theo ký tự Unicode như VARCHAR(n)")
  void check_theLongestFields_areAllowed() {
    FaqTranslation longest = new FaqTranslation("🚗".repeat(200), "🚗".repeat(2_000));

    assertThat(check(item(translations(Map.of("en", longest))))).containsEntry("en", longest);
  }

  // ============================================================
  // AC21: ô sai của một câu
  // ============================================================

  @ParameterizedTest(name = "AC21 the group {0} fails at group")
  @NullSource
  @ValueSource(strings = {"", "Booking", "other"})
  void check_aMissingOrUnknownGroup_failsAtTheGroup(String group) {
    assertThat(errors(new FaqItemInput(group, true, translations(Map.of("en", ENGLISH)))))
        .containsExactly(error("group", group, "must be one of booking, prices, airport, changes"));
  }

  static Stream<Arguments> englishWithoutContent() {
    return Stream.of(
        Arguments.of("null", null), Arguments.of("two blanks", new FaqTranslation("", " ")));
  }

  @ParameterizedTest(name = "AC21 English as {0} fails at its two fields")
  @MethodSource("englishWithoutContent")
  void check_englishWithoutContent_failsAtItsTwoFields(String name, FaqTranslation english) {
    Map<String, FaqTranslation> sent = translations(Map.of());
    sent.put("en", english);

    assertThat(errors(item(sent)))
        .containsExactly(
            error("translations.en.question", null, REQUIRED),
            error("translations.en.answer", null, REQUIRED));
  }

  static Stream<Arguments> oneMissingField() {
    return Stream.of("en", "vi")
        .flatMap(
            locale ->
                Stream.of(
                    Arguments.of(locale, "question", new FaqTranslation(" ", "b")),
                    Arguments.of(locale, "answer", new FaqTranslation("a", null))));
  }

  @ParameterizedTest(name = "AC21 {0} without its {1} fails at that field")
  @MethodSource("oneMissingField")
  void check_aLanguageWithOneOfTheTwo_failsAtTheBlankField(
      String locale, String field, FaqTranslation partial) {
    Map<String, FaqTranslation> sent = translations(Map.of("en", ENGLISH));
    sent.put(locale, partial);

    assertThat(errors(item(sent)))
        .containsExactly(
            error(
                "translations." + locale + "." + field,
                null,
                "en".equals(locale) ? REQUIRED : ALL_OR_NONE));
  }

  @Test
  @DisplayName("NFR7: quá giới hạn thì lỗi ở từng ô; câu trả lời chỉ báo độ dài, không chép lại")
  void check_fieldsOverTheLimit_failAtEachField() {
    String question = "a".repeat(201);

    assertThat(
            errors(
                item(translations(Map.of("en", new FaqTranslation(question, "a".repeat(2_001)))))))
        .containsExactly(
            error("translations.en.question", question, "must be at most 200 characters"),
            error("translations.en.answer", 2_001, "must be at most 2000 characters"));
  }

  @Test
  @DisplayName("Link sai dạng là một lỗi ở câu trả lời; câu hỏi là chữ thường nên không đọc link")
  void check_aWrongLink_failsAtTheAnswerOnly() {
    FaqTranslation wrong = new FaqTranslation("[a](b)", "[ok](/faq) [no](javascript:x)");

    assertThat(errors(item(translations(Map.of("en", ENGLISH, "vi", wrong)))))
        .containsExactly(
            error(
                "translations.vi.answer",
                "javascript:x",
                "must have only links to a path like /contact, https:// or mailto:"));
  }

  @Test
  @DisplayName("Thiếu một ngôn ngữ thì lỗi, không lặng lẽ xóa bản dịch; ngôn ngữ lạ cũng lỗi")
  void check_aMissingOrUnknownLanguage_failsAtThatLanguage() {
    Map<String, FaqTranslation> sent = translations(Map.of("en", ENGLISH));
    sent.remove("fr");
    sent.put("de", ENGLISH);

    assertThat(errors(item(sent)))
        .containsExactly(
            error("translations.fr", null, "must be present; null when it has no content"),
            error("translations.de", null, "is not a language of the site"));
  }

  @Test
  @DisplayName("Mọi ô sai được báo trong một lần, theo thứ tự của hộp thoại")
  void check_anEmptyUpdate_failsAtEveryField() {
    UpdateFaqItemInput empty = new UpdateFaqItemInput(null, null, null, null);

    assertThat(errorsOf(() -> FaqInputRules.check(empty, LOCALES)))
        .extracting(error -> (Object) error.get("field"))
        .containsExactly("group", "isVisible", "translations", "version");
  }

  @Test
  void check_aRightUpdate_givesItsLanguagesWithContent() {
    UpdateFaqItemInput right =
        new UpdateFaqItemInput("prices", false, translations(Map.of("en", ENGLISH)), 0L);

    assertThat(FaqInputRules.check(right, LOCALES)).containsExactly(Map.entry("en", ENGLISH));
  }

  // ============================================================
  // Danh sách
  // ============================================================

  @Test
  void checkList_eachQuestionOnce_isAllowed() {
    assertThatCode(() -> FaqInputRules.checkList(list(entry(ONE), entry(TWO))))
        .doesNotThrowAnyException();
  }

  @Test
  void checkList_withoutItems_failsAtItems() {
    assertThat(errorsOf(() -> FaqInputRules.checkList(new FaqListInput(null))))
        .containsExactly(error("items", null, "must not be null"));
  }

  @Test
  void checkList_withMissingParts_failsAtEachPart() {
    FaqListInput list = list(null, new FaqListInput.Entry(null, null, null));

    assertThat(errorsOf(() -> FaqInputRules.checkList(list)))
        .containsExactly(
            error("items[0]", null, "must not be null"),
            error("items[1].id", null, "must not be null"),
            error("items[1].isVisible", null, "must not be null"),
            error("items[1].version", null, "must not be null"));
  }

  @Test
  void checkList_aQuestionTwice_failsAtTheSecond() {
    FaqListInput list = list(entry(ONE), entry(TWO), entry(ONE));

    assertThat(errorsOf(() -> FaqInputRules.checkList(list)))
        .containsExactly(error("items[2].id", ONE, "must list each question once"));
  }

  // ============================================================
  // Helpers
  // ============================================================

  private static FaqListInput list(FaqListInput.Entry... entries) {
    return new FaqListInput(Arrays.asList(entries));
  }

  private static FaqListInput.Entry entry(UUID id) {
    return new FaqListInput.Entry(id, true, 0L);
  }

  private static FaqItemInput item(Map<String, FaqTranslation> translations) {
    return new FaqItemInput("booking", true, translations);
  }

  /** Đủ 6 ngôn ngữ của site; ngôn ngữ không có trong {@code content} là {@code null}. */
  private static Map<String, FaqTranslation> translations(Map<String, FaqTranslation> content) {
    Map<String, FaqTranslation> translations = new LinkedHashMap<>();
    LOCALES.forEach(locale -> translations.put(locale, content.get(locale)));
    return translations;
  }

  private static Map<String, FaqTranslation> check(FaqItemInput input) {
    return FaqInputRules.check(input, LOCALES);
  }

  private static List<Map<?, ?>> errors(FaqItemInput input) {
    return errorsOf(() -> check(input));
  }

  private static List<Map<?, ?>> errorsOf(ThrowingCallable check) {
    BadRequestException exception = catchThrowableOfType(BadRequestException.class, check);
    assertThat(exception).isNotNull();
    assertThat(exception.getCode()).isEqualTo(ErrorCode.VALIDATION_FAILED);
    return ((List<?>) exception.getProperties().get("errors"))
        .stream().<Map<?, ?>>map(error -> (Map<?, ?>) error).toList();
  }

  private static Map<?, ?> error(String field, Object rejectedValue, String message) {
    Map<String, Object> error = new LinkedHashMap<>();
    error.put("field", field);
    error.put("rejectedValue", rejectedValue);
    error.put("message", message);
    return error;
  }
}
