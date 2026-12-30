package com.tungph7.learnpostgres.feature.fleet.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.catchThrowableOfType;
import static org.assertj.core.api.Assertions.tuple;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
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
import com.tungph7.learnpostgres.feature.fleet.dto.UpdateVehicleTypeInput;
import com.tungph7.learnpostgres.feature.fleet.service.VehicleTypeInputRules.Content;
import com.tungph7.learnpostgres.feature.route.service.RouteInputRules.Errors;

/**
 * Luật của một lần lưu loại xe (API Contract "Loại xe của admin" của plan PCAR-154; AC13, NFR7), dù
 * admin đã kiểm. Mỗi ô sai một mục {@code errors[]}, mọi ô trong một lần.
 */
class VehicleTypeInputRulesTest {

  private static final List<String> LOCALES = List.of("en", "vi", "ko", "zh", "ja", "fr");
  private static final String ENGLISH = "Demo Sedan or similar";
  private static final String WHOLE = "must be a whole number from 0 to 9";

  // ============================================================
  // Loại xe hợp lệ
  // ============================================================

  @Test
  @DisplayName("Chỉ những ngôn ngữ có mẫu xe, theo thứ tự của site, bỏ khoảng trắng đầu và cuối")
  void check_givesTheLanguagesWithAModel_stripped() {
    Map<String, String> sent = models(ENGLISH);
    sent.put("fr", "  Demo Sedan ou similaire ");
    sent.put("vi", " ");
    sent.put("ko", "");

    assertThat(check(input(sent, 2, 0, List.of())).models())
        .containsExactly(Map.entry("en", ENGLISH), Map.entry("fr", "Demo Sedan ou similaire"));
  }

  @Test
  @DisplayName("Tiện nghi theo thứ tự cố định của hợp đồng, dù gửi theo thứ tự nào")
  void check_ordersTheAmenities() {
    List<String> sent =
        List.of("child-seat", "wifi", "phone-charger", "bottled-water", "air-conditioning");

    assertThat(check(input(models(ENGLISH), 0, 0, sent)).amenities())
        .containsExactly(
            "air-conditioning", "bottled-water", "phone-charger", "wifi", "child-seat");
  }

  @Test
  @DisplayName("AC13: 0 và 9 là hai đầu được nhận; 2.0 là số nguyên")
  void check_theEndsOfTheRange_areAllowed() {
    Content content =
        check(
            new UpdateVehicleTypeInput(
                null,
                models(ENGLISH),
                BigDecimal.valueOf(9),
                new BigDecimal("0.0"),
                List.of(),
                0L));

    assertThat(content.largeSuitcases()).isEqualTo(9);
    assertThat(content.smallBags()).isZero();
  }

  @Test
  @DisplayName("AC13: đúng 120 ký tự Unicode thì được, như VARCHAR(120)")
  void check_aModelOf120Characters_isAllowed() {
    String longest = "🚗".repeat(120);

    assertThat(check(input(models(longest), 1, 1, List.of())).models())
        .containsEntry("en", longest);
  }

  @Test
  @DisplayName("Mẫu xe là chữ thuần: HTML và Markdown giữ nguyên, không bị đọc")
  void check_keepsMarkupAsPlainText() {
    String text = "<b>Demo</b> & [Sedan](javascript:alert(1))";

    assertThat(check(input(models(text), 1, 1, List.of())).models()).containsEntry("en", text);
  }

  // ============================================================
  // Mẫu xe
  // ============================================================

  @ParameterizedTest
  @NullSource
  @ValueSource(strings = {"", "  ", "\n\t"})
  @DisplayName("AC13: thiếu mẫu xe tiếng Anh là lỗi ở models.en")
  void check_withoutTheEnglishModel_failsAtIt(String english) {
    assertErrors(
        input(models(english), 1, 1, List.of()), tuple("models.en", english, "must not be blank"));
  }

  @ParameterizedTest
  @ValueSource(strings = {"en", "vi", "ko", "zh", "ja", "fr"})
  @DisplayName("AC13: mẫu xe 121 ký tự là lỗi ở ngôn ngữ đó")
  void check_aModelOf121Characters_failsAtItsLanguage(String locale) {
    String tooLong = "a".repeat(121);
    Map<String, String> sent = models(ENGLISH);
    sent.put(locale, tooLong);

    assertErrors(
        input(sent, 1, 1, List.of()),
        tuple("models." + locale, tooLong, "must be at most 120 characters"));
  }

  @ParameterizedTest
  @ValueSource(strings = {"Demo\nSedan", "Demo\u0000Sedan", "Demo\tSedan"})
  @DisplayName("Mẫu xe là một dòng chữ: ký tự điều khiển là lỗi, trước khi tới DB")
  void check_aControlCharacter_fails(String model) {
    assertErrors(
        input(models(model), 1, 1, List.of()),
        tuple("models.en", model, "must be one line of text"));
  }

  @Test
  @DisplayName("Thiếu hẳn một ngôn ngữ là lỗi, không phải xóa mẫu xe của nó; ngôn ngữ lạ cũng vậy")
  void check_aMissingOrUnknownLanguage_fails() {
    Map<String, String> sent = models(ENGLISH);
    sent.remove("ja");
    sent.put("de", "Demo");

    assertErrors(
        input(sent, 1, 1, List.of()),
        tuple("models.ja", null, "must be present; null when it has no model"),
        tuple("models.de", null, "is not a language of the site"));
  }

  // ============================================================
  // Hành lý, tiện nghi
  // ============================================================

  static Stream<BigDecimal> wrongCounts() {
    return Stream.of("-1", "10", "2.5", "1e20", "1e-20").map(BigDecimal::new);
  }

  @ParameterizedTest
  @MethodSource("wrongCounts")
  @DisplayName("AC13: vali lớn và túi nhỏ phải là số nguyên từ 0 tới 9")
  void check_aCountThatIsNotAWholeNumberFrom0To9_fails(BigDecimal count) {
    assertErrors(
        new UpdateVehicleTypeInput(null, models(ENGLISH), count, count, List.of(), 0L),
        tuple("largeSuitcases", count, WHOLE),
        tuple("smallBags", count, WHOLE));
  }

  static Stream<Arguments> wrongAmenities() {
    return Stream.of(
        Arguments.of(null, "must not be null"),
        Arguments.of(List.of("wifi", "sauna"), VehicleTypeInputRules.AMENITIES_KNOWN),
        Arguments.of(List.of("WIFI"), VehicleTypeInputRules.AMENITIES_KNOWN),
        Arguments.of(Arrays.asList("wifi", null), VehicleTypeInputRules.AMENITIES_KNOWN),
        Arguments.of(List.of("wifi", "wifi"), "must have each amenity once"));
  }

  @ParameterizedTest
  @MethodSource("wrongAmenities")
  @DisplayName("Tiện nghi thiếu, lạ hay lặp là một lỗi ở amenities")
  void check_wrongAmenities_failAtTheField(List<String> amenities, String message) {
    assertErrors(input(models(ENGLISH), 1, 1, amenities), tuple("amenities", amenities, message));
  }

  // ============================================================
  // Mọi lỗi cùng lúc
  // ============================================================

  @Test
  @DisplayName("AC13: mọi ô sai trong một lần, theo thứ tự của form")
  void check_givesEveryErrorAtOnce() {
    List<String> amenities = List.of("sauna");
    BigDecimal ten = BigDecimal.TEN;

    assertErrors(
        new UpdateVehicleTypeInput(null, models(null), ten, null, amenities, null),
        tuple("models.en", null, "must not be blank"),
        tuple("largeSuitcases", ten, WHOLE),
        tuple("smallBags", null, "must not be null"),
        tuple("amenities", amenities, VehicleTypeInputRules.AMENITIES_KNOWN),
        tuple("version", null, "must not be null"));
  }

  @Test
  @DisplayName("Body {}: mỗi trường bắt buộc một lỗi, không phải lỗi 500")
  void check_anEmptyBody_failsAtEachRequiredField() {
    assertErrors(
        new UpdateVehicleTypeInput(null, null, null, null, null, null),
        tuple("models", null, "must not be null"),
        tuple("largeSuitcases", null, "must not be null"),
        tuple("smallBags", null, "must not be null"),
        tuple("amenities", null, "must not be null"),
        tuple("version", null, "must not be null"));
  }

  // ============================================================
  // Helpers
  // ============================================================

  /** Đủ 6 ngôn ngữ, chỉ tiếng Anh có mẫu xe. */
  private static Map<String, String> models(String english) {
    Map<String, String> models = new LinkedHashMap<>();
    LOCALES.forEach(locale -> models.put(locale, null));
    models.put("en", english);
    return models;
  }

  private static UpdateVehicleTypeInput input(
      Map<String, String> models, int largeSuitcases, int smallBags, List<String> amenities) {
    return new UpdateVehicleTypeInput(
        null,
        models,
        BigDecimal.valueOf(largeSuitcases),
        BigDecimal.valueOf(smallBags),
        amenities,
        0L);
  }

  /** Nội dung của một request không có lỗi nào. */
  private static Content check(UpdateVehicleTypeInput input) {
    Errors errors = new Errors();
    Content content = VehicleTypeInputRules.check(input, LOCALES, errors);
    assertThatCode(errors::throwIfAny).doesNotThrowAnyException();
    return content;
  }

  /**
   * @param expected {@code (field, rejectedValue, message)} của mỗi lỗi, đúng thứ tự
   */
  private static void assertErrors(
      UpdateVehicleTypeInput input, org.assertj.core.groups.Tuple... expected) {
    Errors errors = new Errors();
    VehicleTypeInputRules.check(input, LOCALES, errors);

    BadRequestException thrown =
        catchThrowableOfType(BadRequestException.class, errors::throwIfAny);

    assertThat(thrown).isNotNull();
    assertThat(thrown.getCode()).isEqualTo(ErrorCode.VALIDATION_FAILED);
    List<Map<?, ?>> actual = new ArrayList<>();
    ((List<?>) thrown.getProperties().get("errors")).forEach(one -> actual.add((Map<?, ?>) one));
    assertThat(actual)
        .extracting(
            one -> one.get("field"), one -> one.get("rejectedValue"), one -> one.get("message"))
        .containsExactly(expected);
  }
}
