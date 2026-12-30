package com.tungph7.learnpostgres.feature.fleet.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.catchThrowableOfType;
import static org.assertj.core.api.Assertions.tuple;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Stream;

import org.assertj.core.groups.Tuple;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.EnumSource;
import org.junit.jupiter.params.provider.MethodSource;
import org.junit.jupiter.params.provider.ValueSource;

import com.tungph7.learnpostgres.common.error.BadRequestException;
import com.tungph7.learnpostgres.common.error.ErrorCode;
import com.tungph7.learnpostgres.feature.fleet.domain.DriverContent;
import com.tungph7.learnpostgres.feature.fleet.domain.DriverText;
import com.tungph7.learnpostgres.feature.fleet.domain.MissingToShow;
import com.tungph7.learnpostgres.feature.fleet.dto.DriverInput;
import com.tungph7.learnpostgres.feature.fleet.service.DriverTextExamples.Example;
import com.tungph7.learnpostgres.feature.route.service.RouteInputRules.Errors;

/**
 * Luật của một lần lưu tài xế (API Contract "Tài xế của admin" của plan PCAR-154; AC15, AC16, NFR7,
 * NFR8), dù admin đã kiểm. Mỗi ô sai một mục {@code errors[]}, mọi ô trong một lần, và {@code
 * rejectedValue} không bao giờ là chữ về một người.
 */
class DriverInputRulesTest {

  private static final List<String> LOCALES = List.of("en", "vi", "ko", "zh", "ja", "fr");
  private static final LocalDate TODAY = LocalDate.of(2026, 12, 30);
  private static final LocalDate EARLIER = LocalDate.of(2026, 3, 1);
  private static final UUID PHOTO = UUID.fromString("01970000-0000-7000-8000-0000000c0001");
  private static final DriverText EMPTY = new DriverText(null, null);
  private static final String NOT_NULL = "must not be null";
  private static final String YEARS = "must be a whole number from 1960 to 2025";

  // ============================================================
  // Tài xế hợp lệ
  // ============================================================

  @Test
  @DisplayName("AC22: tài xế đang ẩn chỉ cần tên gọi")
  void check_aHiddenDriver_needsOnlyAName() {
    DriverContent content = check(new Form());

    assertThat(content.firstName()).isEqualTo("Demo An");
    assertThat(content.photoId()).isNull();
    assertThat(content.drivingSince()).isNull();
    assertThat(content.homePlace()).isNull();
    assertThat(content.languages()).isEmpty();
    assertThat(content.consentedOn()).isNull();
    assertThat(content.isVisible()).isFalse();
    assertThat(content.translations()).isEmpty();
  }

  @Test
  @DisplayName("Bỏ khoảng trắng đầu và cuối, ngôn ngữ theo thứ tự của site, ngôn ngữ trống thì bỏ")
  void check_normalizesTheContent() {
    Form form = complete();
    form.firstName = "  Demo An ";
    form.languages = List.of("fr", "vi", "en");
    form.translations.put("vi", new DriverText(" ", "  Dòng một.\r\nDòng hai. "));
    form.translations.put("ko", new DriverText("", "\n"));

    DriverContent content = check(form);

    assertThat(content.firstName()).isEqualTo("Demo An");
    assertThat(content.languages()).containsExactly("en", "vi", "fr");
    assertThat(content.isVisible()).isTrue();
    assertThat(content.translations())
        .containsExactly(
            Map.entry("en", new DriverText("Demo highlight", "Demo introduction")),
            Map.entry("vi", new DriverText(null, "Dòng một.\r\nDòng hai.")));
  }

  // ============================================================
  // Ngày đồng ý (AC15, NFR7)
  // ============================================================

  @Test
  @DisplayName("AC15: đánh dấu đồng ý thì có ngày hôm nay; đã có ngày thì giữ ngày; bỏ dấu thì xóa")
  void check_decidesTheDateOfTheConsent() {
    Form form = new Form();
    form.hasConsent = true;
    assertThat(check(form, null).consentedOn()).isEqualTo(TODAY);
    assertThat(check(form, EARLIER).consentedOn()).isEqualTo(EARLIER);

    form.hasConsent = false;
    assertThat(check(form, EARLIER).consentedOn()).isNull();
  }

  // ============================================================
  // Ô sai (AC16)
  // ============================================================

  static Stream<Example> firstNames() {
    return DriverTextExamples.read().firstNames().stream();
  }

  @ParameterizedTest(name = "AC16 firstName: {0}")
  @MethodSource("firstNames")
  void check_firstName_agreesWithTheExamplesOfBothApps(Example example) {
    Form form = new Form();
    form.firstName = example.text();

    assertThat(fieldsOf(form)).isEqualTo(example.accepted() ? List.of() : List.of("firstName"));
  }

  static Stream<Example> texts() {
    return DriverTextExamples.read().texts().stream();
  }

  @ParameterizedTest(name = "AC16 introduction: {0}")
  @MethodSource("texts")
  void check_introduction_agreesWithTheExamplesOfBothApps(Example example) {
    Form form = new Form();
    form.translations.put("vi", new DriverText(null, example.text()));

    assertThat(fieldsOf(form))
        .isEqualTo(example.accepted() ? List.of() : List.of("translations.vi.introduction"));
  }

  static Stream<Arguments> wrongTexts() {
    String phone = "must not have a phone number";
    return Stream.of(
        Arguments.of("a".repeat(141), null, "highlight", "must be at most 140 characters"),
        Arguments.of(null, "a".repeat(601), "introduction", "must be at most 600 characters"),
        Arguments.of("Demo 0900 000 000", null, "highlight", phone),
        Arguments.of(null, "Demo 0900 000 000", "introduction", phone),
        Arguments.of("Demo\nDemo", null, "highlight", "must be one line of text"),
        Arguments.of("Demo\u0000", null, "highlight", "must be one line of text"),
        Arguments.of(null, "Demo\u0000", "introduction", "must be plain text"));
  }

  @ParameterizedTest(name = "AC16 {2} {3}")
  @MethodSource("wrongTexts")
  void check_aWrongText_failsAtItInAnyLanguage(
      String highlight, String introduction, String field, String message) {
    for (String locale : LOCALES) {
      Form form = new Form();
      form.translations.put(locale, new DriverText(highlight, introduction));

      assertErrors(form, tuple("translations." + locale + "." + field, null, message));
    }
  }

  @Test
  @DisplayName("AC16: 140 và 600 ký tự được nhận, đếm theo ký tự Unicode")
  void check_theLongestTexts_areAllowed() {
    Form form = new Form();
    form.translations.put("ja", new DriverText("𠮷".repeat(140), "𠮷".repeat(600)));

    assertThat(fieldsOf(form)).isEmpty();
  }

  @ParameterizedTest
  @ValueSource(strings = {"1959", "2026", "2027", "2012.5", "-1"})
  @DisplayName("AC16: năm bắt đầu trước 1960 hay không trước năm hiện tại là một lỗi")
  void check_aWrongYear_failsAtDrivingSince(String year) {
    Form form = new Form();
    form.drivingSince = new BigDecimal(year);

    assertErrors(form, tuple("drivingSince", form.drivingSince, YEARS));
  }

  @ParameterizedTest
  @ValueSource(ints = {1960, 2025})
  void check_theFirstAndTheLastYear_areAllowed(int year) {
    Form form = new Form();
    form.drivingSince = BigDecimal.valueOf(year);

    assertThat(check(form).drivingSince()).isEqualTo(year);
  }

  @Test
  void check_anUnknownPlaceOrLanguage_failsAtTheField() {
    Form form = new Form();
    form.homePlace = "sai-gon";
    form.languages = Arrays.asList("en", null);
    assertErrors(
        form,
        tuple("homePlace", "sai-gon", "must be one of " + DriverInputRules.HOME_PLACES),
        tuple("languages", form.languages, "must have only " + LOCALES));

    form = new Form();
    form.languages = List.of("en", "en");
    assertErrors(form, tuple("languages", form.languages, "must have each language once"));
  }

  @Test
  @DisplayName("Thiếu một ngôn ngữ là lỗi, không phải xóa chữ của nó; ngôn ngữ lạ cũng là lỗi")
  void check_wrongLanguagesOfTheTexts_failAtEachOfThem() {
    Form form = new Form();
    form.translations.remove("fr");
    form.translations.put("ko", null);
    form.translations.put("de", EMPTY);

    assertErrors(
        form,
        tuple("translations.ko", null, NOT_NULL),
        tuple("translations.fr", null, NOT_NULL),
        tuple("translations.de", null, "is not a language of the site"));
  }

  @Test
  @DisplayName("Body {}: mỗi trường bắt buộc một lỗi, không phải lỗi 500")
  void check_anEmptyBody_failsAtEachRequiredField() {
    assertErrors(
        new DriverInput(null, null, null, null, null, null, null, null),
        tuple("firstName", null, "must not be blank"),
        tuple("languages", null, NOT_NULL),
        tuple("hasConsent", null, NOT_NULL),
        tuple("translations", null, NOT_NULL),
        tuple("isVisible", null, NOT_NULL));
  }

  // ============================================================
  // Điều kiện để hiện (AC15)
  // ============================================================

  @ParameterizedTest(name = "AC15 a visible driver without {0} fails at its field")
  @EnumSource(MissingToShow.class)
  void check_visibleWithoutACondition_failsAtItsField(MissingToShow missing) {
    Form form = complete();
    form.take(missing);

    assertErrors(form, tuple(missing.field(), null, "must be filled to show the driver"));

    form.isVisible = false;
    assertThat(DriverInputRules.missingToShow(check(form))).containsExactly(missing);
  }

  @Test
  @DisplayName("AC15: thiếu mọi điều kiện thì mọi ô báo lỗi; ngày đồng ý cũ không thay cho dấu")
  void check_visibleWithNothing_failsAtEveryCondition() {
    Form form = new Form();
    form.isVisible = true;

    assertThat(fieldsOf(form))
        .containsExactly(
            "hasConsent",
            "photoId",
            "drivingSince",
            "homePlace",
            "languages",
            "translations.en.highlight",
            "translations.en.introduction");
    assertThat(errorsOf(form.input(), EARLIER)).hasSize(7);
  }

  @Test
  @DisplayName("Ô đã sai thì không báo thêm lỗi thiếu")
  void check_visibleWithWrongFields_givesOneErrorForEach() {
    Form form = complete();
    form.drivingSince = BigDecimal.ONE;
    form.homePlace = "sai-gon";
    form.languages = List.of("de");
    form.hasConsent = null;
    form.translations.put("en", new DriverText("0900 000 000", "a".repeat(601)));

    assertThat(fieldsOf(form))
        .containsExactlyInAnyOrder(
            "drivingSince",
            "homePlace",
            "languages",
            "hasConsent",
            "translations.en.highlight",
            "translations.en.introduction");
  }

  @Test
  @DisplayName("AC14: đủ mọi điều kiện thì không thiếu gì, dù chỉ có chữ tiếng Anh")
  void missingToShow_ofACompleteDriver_isEmpty() {
    assertThat(DriverInputRules.missingToShow(check(complete()))).isEmpty();
  }

  // ============================================================
  // Helpers
  // ============================================================

  /** Form của một tài xế đang ẩn, chỉ có tên gọi. */
  private static final class Form {
    private String firstName = "Demo An";
    private UUID photoId;
    private BigDecimal drivingSince;
    private String homePlace;
    private List<String> languages = List.of();
    private Boolean hasConsent = false;
    private Boolean isVisible = false;
    private final Map<String, DriverText> translations = new LinkedHashMap<>();

    Form() {
      LOCALES.forEach(locale -> translations.put(locale, EMPTY));
    }

    DriverInput input() {
      return new DriverInput(
          firstName,
          photoId,
          drivingSince,
          homePlace,
          languages,
          hasConsent,
          isVisible,
          translations);
    }

    void take(MissingToShow part) {
      switch (part) {
        case CONSENT -> hasConsent = false;
        case PHOTO -> photoId = null;
        case DRIVING_SINCE -> drivingSince = null;
        case HOME_PLACE -> homePlace = null;
        case LANGUAGES -> languages = List.of();
        case HIGHLIGHT -> translations.put("en", new DriverText(" ", "Demo introduction"));
        case INTRODUCTION -> translations.put("en", new DriverText("Demo highlight", null));
      }
    }
  }

  /** Form của một tài xế đang hiện, đủ mọi điều kiện. */
  private static Form complete() {
    Form form = new Form();
    form.photoId = PHOTO;
    form.drivingSince = BigDecimal.valueOf(2012);
    form.homePlace = "hue";
    form.languages = List.of("en");
    form.hasConsent = true;
    form.isVisible = true;
    form.translations.put("en", new DriverText("Demo highlight", "Demo introduction"));
    return form;
  }

  private static DriverContent check(Form form) {
    return check(form, null);
  }

  /** Nội dung của một request không có lỗi nào. */
  private static DriverContent check(Form form, LocalDate consentedOn) {
    Errors errors = new Errors();
    DriverContent content =
        DriverInputRules.check(form.input(), consentedOn, TODAY, LOCALES, errors);
    assertThatCode(errors::throwIfAny).doesNotThrowAnyException();
    return content;
  }

  private static List<Object> fieldsOf(Form form) {
    return errorsOf(form.input(), null).stream().<Object>map(error -> error.get("field")).toList();
  }

  private static void assertErrors(Form form, Tuple... expected) {
    assertErrors(form.input(), expected);
  }

  /**
   * @param expected {@code (field, rejectedValue, message)} của mỗi lỗi, đúng thứ tự
   */
  private static void assertErrors(DriverInput input, Tuple... expected) {
    assertThat(errorsOf(input, null))
        .extracting(
            one -> one.get("field"), one -> one.get("rejectedValue"), one -> one.get("message"))
        .containsExactly(expected);
  }

  private static List<Map<?, ?>> errorsOf(DriverInput input, LocalDate consentedOn) {
    Errors errors = new Errors();
    DriverInputRules.check(input, consentedOn, TODAY, LOCALES, errors);
    BadRequestException thrown =
        catchThrowableOfType(BadRequestException.class, errors::throwIfAny);
    List<Map<?, ?>> found = new ArrayList<>();
    if (thrown != null) {
      assertThat(thrown.getCode()).isEqualTo(ErrorCode.VALIDATION_FAILED);
      ((List<?>) thrown.getProperties().get("errors")).forEach(one -> found.add((Map<?, ?>) one));
    }
    return found;
  }
}
