package com.tungph7.learnpostgres.feature.place.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.catchThrowableOfType;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.junit.jupiter.api.Test;

import com.tungph7.learnpostgres.common.error.BadRequestException;
import com.tungph7.learnpostgres.common.error.ErrorCode;
import com.tungph7.learnpostgres.feature.place.domain.PlaceContent;
import com.tungph7.learnpostgres.feature.place.domain.PlaceTranslation;
import com.tungph7.learnpostgres.feature.place.dto.AirportPickupInput;
import com.tungph7.learnpostgres.feature.place.dto.PlaceInput;
import com.tungph7.learnpostgres.feature.place.dto.PlaceTranslationInput;
import com.tungph7.learnpostgres.feature.place.dto.UpdatePlaceInput;

/**
 * Luật của một lần lưu địa điểm ở api (API Contract "Địa điểm của admin" của plan PCAR-52; AC35,
 * AC36, NFR10, NFR11, ADM-ROUT04.7): tên 1–100 ở cả 6 ngôn ngữ, mô tả tối đa 300, đoạn "Đón sân
 * bay" đủ 3 mục hay trống, bỏ khoảng trắng đầu và cuối, ô trống thành {@code null}. Lỗi là 400
 * {@code VALIDATION_FAILED} với một mục {@code errors[]} cho mỗi ô sai, {@code field} theo đường
 * dẫn của request.
 */
class PlaceInputRulesTest {

  private static final List<String> LOCALES = List.of("en", "vi", "ko", "zh", "ja", "fr");

  private static final UUID IMAGE = UUID.fromString("0193d5b2-7c00-7000-8000-0000000000aa");

  private static final AirportPickupInput PICKUP =
      new AirportPickupInput("At the arrivals exit.", "Up to 60 minutes.", "We wait for it.");

  // ============================================================
  // Nội dung hợp lệ
  // ============================================================

  @Test
  void check_aValidPlace_givesItsContentInTheOrderOfTheLanguages() {
    PlaceContent content =
        PlaceInputRules.check(new PlaceInput(false, IMAGE, sixNames(null)), LOCALES);

    assertThat(content.airport()).isFalse();
    assertThat(content.imageId()).isEqualTo(IMAGE);
    assertThat(content.translations()).containsOnlyKeys(LOCALES);
    assertThat(content.translations().keySet()).containsExactlyElementsOf(LOCALES);
    assertThat(content.translations().get("vi"))
        .isEqualTo(new PlaceTranslation("Name vi", null, null, null, null));
  }

  @Test
  void check_withoutAnImage_givesNoImage() {
    PlaceContent content =
        PlaceInputRules.check(new PlaceInput(false, null, sixNames(null)), LOCALES);

    assertThat(content.imageId()).isNull();
  }

  @Test
  void check_stripsTheSpacesAroundEveryText() {
    Map<String, PlaceTranslationInput> translations = sixNames(null);
    translations.put(
        "ja",
        new PlaceTranslationInput(
            "　 ダナン空港\t", "\n 空港です。 ", new AirportPickupInput(" where ", "\twait\n", " late　")));

    PlaceContent content = PlaceInputRules.check(new PlaceInput(true, null, translations), LOCALES);

    assertThat(content.translations().get("ja"))
        .isEqualTo(new PlaceTranslation("ダナン空港", "空港です。", "where", "wait", "late"));
  }

  @Test
  void check_aBlankDescription_becomesNull() {
    Map<String, PlaceTranslationInput> translations = sixNames(null);
    translations.put("fr", new PlaceTranslationInput("Hué", " \n\t ", null));

    PlaceContent content =
        PlaceInputRules.check(new PlaceInput(false, null, translations), LOCALES);

    assertThat(content.translations().get("fr").getDescription()).isNull();
  }

  @Test
  void check_keepsTheLineBreaksInsideADescription() {
    Map<String, PlaceTranslationInput> translations = sixNames(null);
    translations.put("en", new PlaceTranslationInput("Hue", "First line.\n\nSecond line.", null));

    PlaceContent content =
        PlaceInputRules.check(new PlaceInput(false, null, translations), LOCALES);

    assertThat(content.translations().get("en").getDescription())
        .isEqualTo("First line.\n\nSecond line.");
  }

  // ============================================================
  // Tên (AC35)
  // ============================================================

  @Test
  void check_withoutTheTranslationOfALanguage_rejectsTheNameOfThatLanguage() {
    Map<String, PlaceTranslationInput> translations = sixNames(null);
    translations.remove("ko");

    List<Map<?, ?>> errors = errorsOf(new PlaceInput(false, null, translations));

    assertThat(errors).containsExactly(error("translations.ko.name", null, "must not be blank"));
  }

  @Test
  void check_aNullTranslation_rejectsTheNameOfThatLanguage() {
    Map<String, PlaceTranslationInput> translations = sixNames(null);
    translations.put("zh", null);

    List<Map<?, ?>> errors = errorsOf(new PlaceInput(false, null, translations));

    assertThat(errors).containsExactly(error("translations.zh.name", null, "must not be blank"));
  }

  @Test
  void check_aBlankName_isRejectedWithTheValueSent() {
    Map<String, PlaceTranslationInput> translations = sixNames(null);
    translations.put("vi", new PlaceTranslationInput(" 　 ", null, null));

    List<Map<?, ?>> errors = errorsOf(new PlaceInput(false, null, translations));

    assertThat(errors).containsExactly(error("translations.vi.name", " 　 ", "must not be blank"));
  }

  @Test
  void check_withoutTranslations_rejectsTheNameOfEveryLanguage() {
    List<Map<?, ?>> errors = errorsOf(new PlaceInput(false, null, null));

    assertThat(errors)
        .extracting(error -> String.valueOf(error.get("field")))
        .containsExactly(
            "translations.en.name",
            "translations.vi.name",
            "translations.ko.name",
            "translations.zh.name",
            "translations.ja.name",
            "translations.fr.name");
  }

  @Test
  void check_aNameOf100Characters_isAccepted() {
    String name = "a".repeat(100);
    Map<String, PlaceTranslationInput> translations = sixNames(null);
    translations.put("en", new PlaceTranslationInput(name, null, null));

    PlaceContent content =
        PlaceInputRules.check(new PlaceInput(false, null, translations), LOCALES);

    assertThat(content.translations().get("en").getName()).isEqualTo(name);
  }

  @Test
  void check_aNameOf101Characters_isRejected() {
    String name = "a".repeat(101);
    Map<String, PlaceTranslationInput> translations = sixNames(null);
    translations.put("en", new PlaceTranslationInput(name, null, null));

    List<Map<?, ?>> errors = errorsOf(new PlaceInput(false, null, translations));

    assertThat(errors)
        .containsExactly(error("translations.en.name", name, "must be at most 100 characters"));
  }

  @Test
  void check_countsTheCharactersOfANameAsTheDatabaseDoes_notItsUtf16Units() {
    // 100 chữ ngoài BMP: 200 đơn vị UTF-16 của Java, 100 ký tự của VARCHAR(100).
    String name = "𠀀".repeat(100);
    Map<String, PlaceTranslationInput> translations = sixNames(null);
    translations.put("zh", new PlaceTranslationInput(name, null, null));

    PlaceContent content =
        PlaceInputRules.check(new PlaceInput(false, null, translations), LOCALES);

    assertThat(content.translations().get("zh").getName()).isEqualTo(name);
  }

  @Test
  void check_countsTheLengthOfANameAfterStrippingIt() {
    String name = "  " + "a".repeat(100) + "  ";
    Map<String, PlaceTranslationInput> translations = sixNames(null);
    translations.put("en", new PlaceTranslationInput(name, null, null));

    PlaceContent content =
        PlaceInputRules.check(new PlaceInput(false, null, translations), LOCALES);

    assertThat(content.translations().get("en").getName()).hasSize(100);
  }

  // ============================================================
  // Mô tả ngắn
  // ============================================================

  @Test
  void check_aDescriptionOf300Characters_isAccepted() {
    Map<String, PlaceTranslationInput> translations = sixNames(null);
    translations.put("ko", new PlaceTranslationInput("Hue", "b".repeat(300), null));

    PlaceContent content =
        PlaceInputRules.check(new PlaceInput(false, null, translations), LOCALES);

    assertThat(content.translations().get("ko").getDescription()).hasSize(300);
  }

  @Test
  void check_aDescriptionOf301Characters_isRejected() {
    String description = "b".repeat(301);
    Map<String, PlaceTranslationInput> translations = sixNames(null);
    translations.put("ko", new PlaceTranslationInput("Hue", description, null));

    List<Map<?, ?>> errors = errorsOf(new PlaceInput(false, null, translations));

    assertThat(errors)
        .containsExactly(
            error("translations.ko.description", description, "must be at most 300 characters"));
  }

  // ============================================================
  // Đón sân bay (AC36, ADM-ROUT04.7)
  // ============================================================

  @Test
  void check_anAirportWithTheThreePickupItems_keepsThem() {
    PlaceContent content =
        PlaceInputRules.check(new PlaceInput(true, null, sixNames(PICKUP)), LOCALES);

    assertThat(content.airport()).isTrue();
    assertThat(content.translations().get("en"))
        .isEqualTo(
            new PlaceTranslation(
                "Name en", null, "At the arrivals exit.", "Up to 60 minutes.", "We wait for it."));
  }

  @Test
  void check_anAirportWithoutPickup_givesNoPickup() {
    PlaceContent content =
        PlaceInputRules.check(new PlaceInput(true, null, sixNames(null)), LOCALES);

    assertThat(content.translations().get("en").getPickupWhere()).isNull();
    assertThat(content.translations().get("en").getPickupWait()).isNull();
    assertThat(content.translations().get("en").getPickupLate()).isNull();
  }

  @Test
  void check_anAirportWithThreeBlankPickupItems_givesNoPickup() {
    Map<String, PlaceTranslationInput> translations = sixNames(null);
    translations.put(
        "vi", new PlaceTranslationInput("Sân bay", null, new AirportPickupInput(" ", "", "\n")));

    PlaceContent content = PlaceInputRules.check(new PlaceInput(true, null, translations), LOCALES);

    assertThat(content.translations().get("vi"))
        .isEqualTo(new PlaceTranslation("Sân bay", null, null, null, null));
  }

  @Test
  void check_anAirportWithOneOfTheThreePickupItems_rejectsTheTwoBlankOnes() {
    Map<String, PlaceTranslationInput> translations = sixNames(null);
    translations.put(
        "vi",
        new PlaceTranslationInput(
            "Sân bay", null, new AirportPickupInput("Cửa ra ga đến.", " ", null)));

    List<Map<?, ?>> errors = errorsOf(new PlaceInput(true, null, translations));

    assertThat(errors)
        .containsExactly(
            error(
                "translations.vi.airportPickup.howLongWeWait",
                " ",
                PlaceInputRules.PICKUP_INCOMPLETE),
            error(
                "translations.vi.airportPickup.ifFlightIsLate",
                null,
                PlaceInputRules.PICKUP_INCOMPLETE));
  }

  @Test
  void check_anAirportWithTwoOfTheThreePickupItems_rejectsTheBlankOne() {
    Map<String, PlaceTranslationInput> translations = sixNames(null);
    translations.put(
        "en",
        new PlaceTranslationInput(
            "Airport", null, new AirportPickupInput("", "Up to 60 minutes.", "We wait.")));

    List<Map<?, ?>> errors = errorsOf(new PlaceInput(true, null, translations));

    assertThat(errors)
        .containsExactly(
            error(
                "translations.en.airportPickup.whereDriverWaits",
                "",
                PlaceInputRules.PICKUP_INCOMPLETE));
  }

  @Test
  void check_aPickupItemOf1000Characters_isAccepted() {
    Map<String, PlaceTranslationInput> translations = sixNames(null);
    translations.put(
        "fr",
        new PlaceTranslationInput(
            "Aéroport", null, new AirportPickupInput("w".repeat(1000), "wait", "late")));

    PlaceContent content = PlaceInputRules.check(new PlaceInput(true, null, translations), LOCALES);

    assertThat(content.translations().get("fr").getPickupWhere()).hasSize(1000);
  }

  @Test
  void check_aPickupItemOf1001Characters_isRejected() {
    String late = "l".repeat(1001);
    Map<String, PlaceTranslationInput> translations = sixNames(null);
    translations.put(
        "fr",
        new PlaceTranslationInput("Aéroport", null, new AirportPickupInput("where", "wait", late)));

    List<Map<?, ?>> errors = errorsOf(new PlaceInput(true, null, translations));

    assertThat(errors)
        .containsExactly(
            error(
                "translations.fr.airportPickup.ifFlightIsLate",
                late,
                "must be at most 1000 characters"));
  }

  @Test
  void check_aPlaceThatIsNotAnAirport_dropsThePickupOfEveryLanguage() {
    PlaceContent content =
        PlaceInputRules.check(new PlaceInput(false, null, sixNames(PICKUP)), LOCALES);

    assertThat(content.translations().values())
        .allSatisfy(
            translation -> {
              assertThat(translation.getPickupWhere()).isNull();
              assertThat(translation.getPickupWait()).isNull();
              assertThat(translation.getPickupLate()).isNull();
            });
  }

  @Test
  void check_aPlaceThatIsNotAnAirport_ignoresAnIncompletePickup() {
    Map<String, PlaceTranslationInput> translations = sixNames(null);
    translations.put(
        "ja",
        new PlaceTranslationInput(
            "ダナン", null, new AirportPickupInput("x".repeat(1001), null, null)));

    PlaceContent content =
        PlaceInputRules.check(new PlaceInput(false, null, translations), LOCALES);

    assertThat(content.translations().get("ja").getPickupWhere()).isNull();
  }

  // ============================================================
  // Các trường khác
  // ============================================================

  @Test
  void check_withoutIsAirport_rejectsIt() {
    List<Map<?, ?>> errors = errorsOf(new PlaceInput(null, null, sixNames(null)));

    assertThat(errors).containsExactly(error("isAirport", null, "must not be null"));
  }

  @Test
  void check_aLanguageThatIsNotOfTheSite_isRejected() {
    Map<String, PlaceTranslationInput> translations = sixNames(null);
    translations.put("de", new PlaceTranslationInput("Flughafen", null, null));

    List<Map<?, ?>> errors = errorsOf(new PlaceInput(false, null, translations));

    assertThat(errors)
        .containsExactly(error("translations.de", null, "is not a language of the site"));
  }

  @Test
  void check_collectsTheErrorsOfEveryField_inTheOrderOfTheForm() {
    Map<String, PlaceTranslationInput> translations = sixNames(null);
    translations.put("vi", new PlaceTranslationInput("", "c".repeat(301), null));
    translations.remove("fr");

    BadRequestException rejected =
        catchThrowableOfType(
            BadRequestException.class,
            () -> PlaceInputRules.check(new PlaceInput(null, null, translations), LOCALES));

    assertThat(rejected.getCode()).isEqualTo(ErrorCode.VALIDATION_FAILED);
    assertThat(rejected.getDetail()).isEqualTo("Validation failed for 4 field(s).");
    assertThat(errorsOf(rejected))
        .extracting(error -> String.valueOf(error.get("field")))
        .containsExactly(
            "isAirport",
            "translations.vi.name",
            "translations.vi.description",
            "translations.fr.name");
  }

  // ============================================================
  // PUT: version (NFR10)
  // ============================================================

  @Test
  void checkUpdate_withAVersion_givesTheContent() {
    PlaceContent content =
        PlaceInputRules.check(new UpdatePlaceInput(true, IMAGE, sixNames(PICKUP), 3L), LOCALES);

    assertThat(content.airport()).isTrue();
    assertThat(content.imageId()).isEqualTo(IMAGE);
  }

  @Test
  void checkUpdate_withoutAVersion_rejectsItAfterTheOtherFields() {
    Map<String, PlaceTranslationInput> translations = sixNames(null);
    translations.remove("en");

    BadRequestException rejected =
        catchThrowableOfType(
            BadRequestException.class,
            () ->
                PlaceInputRules.check(
                    new UpdatePlaceInput(false, null, translations, null), LOCALES));

    assertThat(errorsOf(rejected))
        .containsExactly(
            error("translations.en.name", null, "must not be blank"),
            error("version", null, "must not be null"));
  }

  // ============================================================
  // Helpers
  // ============================================================

  /** Tên ở cả 6 ngôn ngữ, như {@code Name vi}, cùng một đoạn đón sân bay hay {@code null}. */
  private static Map<String, PlaceTranslationInput> sixNames(AirportPickupInput pickup) {
    Map<String, PlaceTranslationInput> translations = new LinkedHashMap<>();
    // Thứ tự khác app.locales: kết quả vẫn theo thứ tự của app.locales.
    for (String locale : List.of("fr", "ja", "zh", "ko", "vi", "en")) {
      translations.put(locale, new PlaceTranslationInput("Name " + locale, null, pickup));
    }
    return translations;
  }

  private static List<Map<?, ?>> errorsOf(PlaceInput input) {
    return errorsOf(
        catchThrowableOfType(
            BadRequestException.class, () -> PlaceInputRules.check(input, LOCALES)));
  }

  private static List<Map<?, ?>> errorsOf(BadRequestException rejected) {
    assertThat(rejected).isNotNull();
    assertThat(rejected.getCode()).isEqualTo(ErrorCode.VALIDATION_FAILED);
    Object errors = rejected.getProperties().get("errors");
    assertThat(errors).isInstanceOf(List.class);
    return ((List<?>) errors).stream().<Map<?, ?>>map(error -> (Map<?, ?>) error).toList();
  }

  private static Map<String, Object> error(String field, Object rejectedValue, String message) {
    Map<String, Object> error = new LinkedHashMap<>();
    error.put("field", field);
    error.put("rejectedValue", rejectedValue);
    error.put("message", message);
    return error;
  }
}
