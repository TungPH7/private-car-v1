package com.tungph7.learnpostgres.feature.infopage.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.catchThrowableOfType;
import static org.assertj.core.api.Assertions.tuple;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Stream;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.MethodSource;
import org.junit.jupiter.params.provider.NullSource;
import org.junit.jupiter.params.provider.ValueSource;

import com.tungph7.learnpostgres.common.error.BadRequestException;
import com.tungph7.learnpostgres.common.error.ErrorCode;
import com.tungph7.learnpostgres.feature.infopage.dto.InfoPageTranslation;
import com.tungph7.learnpostgres.feature.infopage.dto.UpdateInfoPageInput;

/**
 * Luật của một lần lưu trang thông tin (API Contract "Trang thông tin của admin" của plan PCAR-152;
 * AC19, NFR7), dù admin đã kiểm. Lỗi là 400 {@code VALIDATION_FAILED} với một mục {@code errors[]}
 * cho mỗi ô sai.
 */
class InfoPageInputRulesTest {

  private static final List<String> LOCALES = List.of("en", "vi", "ko", "zh", "ja", "fr");
  private static final UUID IMAGE = UUID.fromString("01970000-0000-7000-8000-00000000a001");
  private static final InfoPageTranslation ENGLISH =
      new InfoPageTranslation("Terms", "The terms of {brand}.", "Read our [FAQ](/faq).");
  private static final String REQUIRED = "must not be blank";
  private static final String ALL_OR_NONE =
      "must not be blank when another field of this language has content";

  // ============================================================
  // Trang hợp lệ
  // ============================================================

  @Test
  @DisplayName("AC19: chỉ những ngôn ngữ có nội dung, theo thứ tự của site")
  void check_givesTheLanguagesWithContent_inTheOrderOfTheSite() {
    InfoPageTranslation french = new InfoPageTranslation("Conditions", "Les conditions.", "Voici.");
    Map<String, InfoPageTranslation> sent = new LinkedHashMap<>();
    sent.put("fr", french);
    sent.putAll(translations(Map.of("en", ENGLISH, "fr", french)));

    assertThat(check("terms", sent))
        .containsExactly(Map.entry("en", ENGLISH), Map.entry("fr", french));
  }

  @Test
  @DisplayName("Ngôn ngữ có cả ba ô trống là ngôn ngữ chưa có nội dung")
  void check_aLanguageWithThreeBlankFields_hasNoContent() {
    assertThat(
            check(
                "terms",
                translations(
                    Map.of("en", ENGLISH, "vi", new InfoPageTranslation("", " \n", null)))))
        .containsOnlyKeys("en");
  }

  @Test
  @DisplayName("Bỏ khoảng trắng đầu và cuối của mỗi ô, giữ nguyên phần giữa")
  void check_stripsTheEndsOfEachField() {
    InfoPageTranslation sent =
        new InfoPageTranslation("  Terms ", "\tThe  terms.\n", "\n## One\n\n  Two  \n\n");

    assertThat(check("terms", translations(Map.of("en", sent))))
        .containsEntry("en", new InfoPageTranslation("Terms", "The  terms.", "## One\n\n  Two"));
  }

  @Test
  @DisplayName("NFR7: đúng giới hạn thì được, đếm theo ký tự Unicode như VARCHAR(n)")
  void check_theLongestFields_areAllowed() {
    InfoPageTranslation longest =
        new InfoPageTranslation("🚗".repeat(120), "🚗".repeat(160), "🚗".repeat(20_000));

    assertThat(check("terms", translations(Map.of("en", longest)))).containsEntry("en", longest);
  }

  @Test
  @DisplayName("Trang Giới thiệu được có ảnh, trang nào cũng được không có")
  void check_anImageOnTheAboutPage_isAllowed() {
    Map<String, InfoPageTranslation> sent = translations(Map.of("en", ENGLISH));

    assertThat(InfoPageInputRules.check("about", new UpdateInfoPageInput(IMAGE, sent, 0L), LOCALES))
        .containsOnlyKeys("en");
    assertThat(InfoPageInputRules.check("about", new UpdateInfoPageInput(null, sent, 0L), LOCALES))
        .containsOnlyKeys("en");
  }

  // ============================================================
  // AC19: ô sai
  // ============================================================

  static Stream<Arguments> englishWithoutContent() {
    return Stream.of(
        Arguments.of("null", null),
        Arguments.of("three blank fields", new InfoPageTranslation("", " ", null)));
  }

  @ParameterizedTest(name = "AC19 English as {0} fails at its three fields")
  @MethodSource("englishWithoutContent")
  void check_englishWithoutContent_failsAtItsThreeFields(String name, InfoPageTranslation english) {
    Map<String, InfoPageTranslation> sent = translations(Map.of());
    sent.put("en", english);

    assertThat(errors("terms", sent))
        .extracting(error -> error.get("field"), error -> error.get("message"))
        .containsExactly(
            tuple("translations.en.title", REQUIRED),
            tuple("translations.en.seoDescription", REQUIRED),
            tuple("translations.en.body", REQUIRED));
  }

  static Stream<Arguments> oneMissingField() {
    return Stream.of("en", "vi")
        .flatMap(
            locale ->
                Stream.of(
                    Arguments.of(locale, "title", new InfoPageTranslation(" ", "b", "c")),
                    Arguments.of(locale, "seoDescription", new InfoPageTranslation("a", null, "c")),
                    Arguments.of(locale, "body", new InfoPageTranslation("a", "b", "\n"))));
  }

  @ParameterizedTest(name = "AC19 {0} without {1} fails at that field")
  @MethodSource("oneMissingField")
  void check_aLanguageWithAMissingField_failsAtThatField(
      String locale, String field, InfoPageTranslation partial) {
    Map<String, InfoPageTranslation> sent = translations(Map.of("en", ENGLISH));
    sent.put(locale, partial);

    assertThat(errors("terms", sent))
        .singleElement()
        .satisfies(
            error -> {
              assertThat(error.get("field")).isEqualTo("translations." + locale + "." + field);
              assertThat(error.get("message"))
                  .isEqualTo("en".equals(locale) ? REQUIRED : ALL_OR_NONE);
            });
  }

  @Test
  @DisplayName("AC19: một ngôn ngữ chỉ có tiêu đề thì hai ô trống là hai lỗi")
  void check_aLanguageWithOnlyATitle_failsAtTheTwoBlankFields() {
    assertThat(
            fields(
                errors(
                    "terms",
                    translations(
                        Map.of("en", ENGLISH, "ja", new InfoPageTranslation("a", "", null))))))
        .containsExactly("translations.ja.seoDescription", "translations.ja.body");
  }

  @Test
  @DisplayName("NFR7: quá giới hạn thì lỗi ở từng ô; ô nội dung chỉ báo độ dài, không chép lại")
  void check_fieldsOverTheLimit_failAtEachField() {
    String title = "a".repeat(121);
    String description = "a".repeat(161);

    assertThat(
            errors(
                "terms",
                translations(
                    Map.of(
                        "en",
                        ENGLISH,
                        "vi",
                        new InfoPageTranslation(title, description, "a".repeat(20_001))))))
        .containsExactly(
            error("translations.vi.title", title, "must be at most 120 characters"),
            error("translations.vi.seoDescription", description, "must be at most 160 characters"),
            error("translations.vi.body", 20_001, "must be at most 20000 characters"));
  }

  @Test
  @DisplayName("AC19: link sai dạng là một lỗi ở ô nội dung, nêu đích sai đầu tiên")
  void check_wrongLinks_failOnceAtTheBody_withTheFirstWrongTarget() {
    InfoPageTranslation wrong =
        new InfoPageTranslation("a", "b", "[ok](/faq) [one](faq) [two](javascript:x)");

    assertThat(errors("terms", translations(Map.of("en", ENGLISH, "vi", wrong))))
        .containsExactly(
            error(
                "translations.vi.body",
                "faq",
                "must have only links to a path like /contact, https:// or mailto:"));
  }

  @Test
  @DisplayName("Nội dung quá dài chỉ báo độ dài: không đọc link của nó")
  void check_aBodyTooLong_isNotReadForLinks() {
    InfoPageTranslation wrong =
        new InfoPageTranslation("a", "b", "[one](faq)" + "a".repeat(20_000));

    assertThat(errors("terms", translations(Map.of("en", wrong))))
        .containsExactly(error("translations.en.body", 20_010, "must be at most 20000 characters"));
  }

  @Test
  @DisplayName("HTML không bị từ chối: web hiện nó như chữ")
  void check_html_isAllowed() {
    InfoPageTranslation html = new InfoPageTranslation("a", "b", "<script>alert(1)</script>");

    assertThat(check("terms", translations(Map.of("en", html)))).containsEntry("en", html);
  }

  @ParameterizedTest
  @ValueSource(strings = {"how-booking-works", "cancellation-policy", "privacy-policy", "terms"})
  @DisplayName("Trang khác Giới thiệu mà có ảnh thì lỗi ở imageId")
  void check_anImageOnAnotherPage_failsAtTheImage(String page) {
    assertThat(
            errors(page, new UpdateInfoPageInput(IMAGE, translations(Map.of("en", ENGLISH)), 0L)))
        .containsExactly(error("imageId", IMAGE, "must be null: only the page about has an image"));
  }

  @Test
  @DisplayName("Thiếu một ngôn ngữ thì lỗi, không lặng lẽ xóa bản dịch; ngôn ngữ lạ cũng lỗi")
  void check_aMissingOrUnknownLanguage_failsAtThatLanguage() {
    Map<String, InfoPageTranslation> sent = translations(Map.of("en", ENGLISH));
    sent.remove("fr");
    sent.put("de", ENGLISH);

    assertThat(errors("terms", sent))
        .containsExactly(
            error("translations.fr", null, "must be present; null when it has no content"),
            error("translations.de", null, "is not a language of the site"));
  }

  @ParameterizedTest
  @NullSource
  void check_withoutTranslationsAndVersion_failsAtBoth(
      Map<String, InfoPageTranslation> translations) {
    assertThat(errors("terms", new UpdateInfoPageInput(null, translations, null)))
        .containsExactly(
            error("translations", null, "must not be null"),
            error("version", null, "must not be null"));
  }

  @Test
  @DisplayName("Mọi ô sai được báo trong một lần, theo thứ tự của form")
  void check_givesEveryErrorAtOnce() {
    Map<String, InfoPageTranslation> sent =
        translations(
            Map.of(
                "en", new InfoPageTranslation("", "b", "[a](b)"),
                "ko", new InfoPageTranslation("a", "a".repeat(161), " ")));

    assertThat(fields(errors("terms", new UpdateInfoPageInput(IMAGE, sent, null))))
        .containsExactly(
            "translations.en.title",
            "translations.en.body",
            "translations.ko.seoDescription",
            "translations.ko.body",
            "imageId",
            "version");
  }

  // ============================================================
  // Helpers
  // ============================================================

  /** Đủ 6 ngôn ngữ; ngôn ngữ không có trong {@code sent} là {@code null}. */
  private static Map<String, InfoPageTranslation> translations(
      Map<String, InfoPageTranslation> sent) {
    Map<String, InfoPageTranslation> all = new LinkedHashMap<>();
    LOCALES.forEach(locale -> all.put(locale, sent.get(locale)));
    return all;
  }

  private static Map<String, InfoPageTranslation> check(
      String page, Map<String, InfoPageTranslation> translations) {
    return InfoPageInputRules.check(page, new UpdateInfoPageInput(null, translations, 0L), LOCALES);
  }

  private static List<Map<?, ?>> errors(
      String page, Map<String, InfoPageTranslation> translations) {
    return errors(page, new UpdateInfoPageInput(null, translations, 0L));
  }

  private static List<Map<?, ?>> errors(String page, UpdateInfoPageInput input) {
    BadRequestException e =
        catchThrowableOfType(
            BadRequestException.class, () -> InfoPageInputRules.check(page, input, LOCALES));
    assertThat(e).as("the input is refused").isNotNull();
    assertThat(e.getCode()).isEqualTo(ErrorCode.VALIDATION_FAILED);
    return ((List<?>) e.getProperties().get("errors"))
        .stream().<Map<?, ?>>map(error -> (Map<?, ?>) error).toList();
  }

  private static List<String> fields(List<Map<?, ?>> errors) {
    return errors.stream().map(error -> (String) error.get("field")).toList();
  }

  private static Map<?, ?> error(String field, Object rejectedValue, String message) {
    Map<String, Object> error = new LinkedHashMap<>();
    error.put("field", field);
    error.put("rejectedValue", rejectedValue);
    error.put("message", message);
    return error;
  }
}
