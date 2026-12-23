package com.tungph7.learnpostgres.feature.tour.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.catchThrowableOfType;

import java.math.BigDecimal;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.function.Consumer;
import java.util.stream.Stream;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.MethodSource;
import org.junit.jupiter.params.provider.ValueSource;

import com.tungph7.learnpostgres.common.error.BadRequestException;
import com.tungph7.learnpostgres.common.error.ErrorCode;
import com.tungph7.learnpostgres.feature.route.domain.RouteContent.Translation;
import com.tungph7.learnpostgres.feature.route.domain.RouteTranslation.Status;
import com.tungph7.learnpostgres.feature.route.dto.RouteInput.RoutePriceInput;
import com.tungph7.learnpostgres.feature.route.dto.RouteTranslationInput;
import com.tungph7.learnpostgres.feature.tour.domain.TourContent;
import com.tungph7.learnpostgres.feature.tour.domain.TourContent.ItineraryLine;
import com.tungph7.learnpostgres.feature.tour.dto.ItineraryItemInput;
import com.tungph7.learnpostgres.feature.tour.dto.TourInput;
import com.tungph7.learnpostgres.feature.tour.dto.UpdateTourInput;
import com.tungph7.learnpostgres.feature.tour.service.TourInputRules.Known;

/**
 * Luật của một lần lưu tour ở api (API Contract "Tour của admin" của plan PCAR-104; AC16, NFR9,
 * NFR10), dù admin đã kiểm. Lỗi là 400 {@code VALIDATION_FAILED} với một mục {@code errors[]} cho
 * mỗi ô sai, {@code field} theo đường dẫn của request.
 */
class TourInputRulesTest {

  private static final List<String> LOCALES = List.of("en", "vi", "ko", "zh", "ja", "fr");
  private static final List<String> VEHICLE_TYPES = List.of("seat-4", "seat-7");

  private static final UUID HUE = UUID.fromString("01970000-0000-7000-8000-0000000000a1");
  private static final UUID CITADEL = UUID.fromString("01970000-0000-7000-8000-0000000000a2");
  private static final UUID UNKNOWN = UUID.fromString("01970000-0000-7000-8000-0000000000ff");
  private static final UUID COVER = UUID.fromString("01970000-0000-7000-8000-0000000000b1");

  private static final Known KNOWN = new Known(LOCALES, VEHICLE_TYPES, Set.of(HUE, CITADEL));

  // ============================================================
  // Nội dung hợp lệ
  // ============================================================

  @Test
  void check_aValidTour_givesItsContent() {
    TourContent content = TourInputRules.check(new Form().input(), KNOWN);

    assertThat(content.startPlaceId()).isEqualTo(HUE);
    assertThat(content.durationMinutes()).isEqualTo(480);
    assertThat(content.prices())
        .containsExactly(Map.entry("seat-4", 1_200_000), Map.entry("seat-7", 1_500_000));
    assertThat(content.visible()).isTrue();
    assertThat(content.coverImageId()).isEqualTo(COVER);
    assertThat(content.itinerary())
        .containsExactly(
            new ItineraryLine(LocalTime.of(8, 0), CITADEL, Map.of()),
            new ItineraryLine(null, null, Map.of("en", "Lunch in the city")));
    assertThat(content.translations().keySet()).containsExactlyElementsOf(LOCALES);
    assertThat(content.translations().get("en"))
        .isEqualTo(
            new Translation(
                Status.PUBLISHED,
                "hue-city-tour",
                "Hue City Tour",
                "Hue City Tour by car",
                "A day in Hue.",
                null,
                List.of("Fuel and driver"),
                List.of()));
  }

  @Test
  void check_aHiddenTourWithoutPricesItineraryOrCover_isValid() {
    Form form = new Form();
    form.isVisible = false;
    form.prices = List.of();
    form.coverImageId = null;
    form.itinerary = List.of();

    TourContent content = TourInputRules.check(form.input(), KNOWN);

    assertThat(content.visible()).isFalse();
    assertThat(content.prices()).isEmpty();
    assertThat(content.itinerary()).isEmpty();
  }

  @Test
  void check_stripsTheTextsOfAFreeLine_andDropsTheBlankOnes() {
    Form form = new Form();
    form.itinerary =
        List.of(text(" 12:00 ", texts("en", "  Lunch\t", "vi", " \n ", "ko", null, "fr", "")));

    ItineraryLine line = TourInputRules.check(form.input(), KNOWN).itinerary().getFirst();

    assertThat(line).isEqualTo(new ItineraryLine(LocalTime.NOON, null, Map.of("en", "Lunch")));
  }

  @Test
  void check_aBlankTime_isNoTime() {
    Form form = new Form();
    form.itinerary = List.of(place("  ", CITADEL));

    assertThat(TourInputRules.check(form.input(), KNOWN).itinerary().getFirst().time()).isNull();
  }

  @Test
  void check_ignoresTheFieldsOfTheOtherKindOfLine() {
    Form form = new Form();
    form.itinerary =
        List.of(
            new ItineraryItemInput("PLACE", null, CITADEL, texts("en", "Left over")),
            new ItineraryItemInput("TEXT", null, UNKNOWN, texts("en", "Lunch")));

    assertThat(TourInputRules.check(form.input(), KNOWN).itinerary())
        .containsExactly(
            new ItineraryLine(null, CITADEL, Map.of()),
            new ItineraryLine(null, null, Map.of("en", "Lunch")));
  }

  @Test
  void check_aFreeLineWithTextInThePublishedLanguage_andNoneInADraft_isValid() {
    Form form = new Form();
    form.translations.put("vi", draft("Tour Huế"));
    form.itinerary = List.of(text(null, texts("en", "Lunch")));

    assertThat(TourInputRules.check(form.input(), KNOWN).itinerary()).hasSize(1);
  }

  @Test
  void check_aFreeLineWithTextInADraftAlone_isValidWhenNothingIsPublished() {
    Form form = new Form();
    form.translations.put("en", draft("Hue City Tour"));
    form.itinerary = List.of(text(null, texts("vi", "Ăn trưa")));

    assertThat(TourInputRules.check(form.input(), KNOWN).itinerary()).hasSize(1);
  }

  static Stream<Arguments> valuesAtTheLimits() {
    return Stream.of(
        valid("duration 1", f -> f.durationMinutes = BigDecimal.ONE),
        valid("duration 1440", f -> f.durationMinutes = new BigDecimal("1440")),
        valid("20 lines", f -> f.itinerary = Collections.nCopies(20, place("08:00", CITADEL))),
        valid("time 00:00", f -> f.itinerary = List.of(place("00:00", CITADEL))),
        valid("time 23:59", f -> f.itinerary = List.of(place("23:59", CITADEL))),
        valid(
            "a line of 120 characters outside the BMP",
            f -> f.itinerary = List.of(text(null, texts("en", "𝄞".repeat(120))))));
  }

  @ParameterizedTest(name = "check accepts {0}")
  @MethodSource("valuesAtTheLimits")
  void check_acceptsTheValuesAtTheLimits(String name, Consumer<Form> change) {
    Form form = new Form();
    change.accept(form);

    assertThat(TourInputRules.check(form.input(), KNOWN)).isNotNull();
  }

  // ============================================================
  // Lỗi, mỗi lỗi ở ô của nó
  // ============================================================

  static Stream<Arguments> wrongFields() {
    return Stream.of(
        wrong("no start place", "startPlaceId", f -> f.startPlaceId = null),
        wrong("an unknown start place", "startPlaceId", f -> f.startPlaceId = UNKNOWN),
        wrong("no duration", "durationMinutes", f -> f.durationMinutes = null),
        wrong("duration 0", "durationMinutes", f -> f.durationMinutes = BigDecimal.ZERO),
        wrong("duration 1441", "durationMinutes", f -> f.durationMinutes = new BigDecimal("1441")),
        wrong("duration 1.5", "durationMinutes", f -> f.durationMinutes = new BigDecimal("1.5")),
        wrong("no prices list", "prices", f -> f.prices = null),
        wrong("a price of 999", "prices[0].vnd", f -> f.prices = List.of(price("seat-4", 999))),
        wrong("a visible tour without prices", "isVisible", f -> f.prices = List.of()),
        wrong("no visibility", "isVisible", f -> f.isVisible = null),
        wrong("no itinerary list", "itinerary", f -> f.itinerary = null),
        wrong(
            "21 lines",
            "itinerary",
            f -> f.itinerary = Collections.nCopies(21, place(null, CITADEL))),
        wrong(
            "a null line",
            "itinerary[0]",
            f -> f.itinerary = Arrays.asList((ItineraryItemInput) null)),
        wrong(
            "a line without kind",
            "itinerary[0].kind",
            f -> f.itinerary = List.of(new ItineraryItemInput(null, null, CITADEL, null))),
        wrong(
            "a line of an unknown kind",
            "itinerary[0].kind",
            f -> f.itinerary = List.of(new ItineraryItemInput("LUNCH", null, null, null))),
        wrong(
            "a place line without place",
            "itinerary[1].placeId",
            f -> f.itinerary = List.of(place(null, CITADEL), place(null, null))),
        wrong(
            "a place line with an unknown place",
            "itinerary[0].placeId",
            f -> f.itinerary = List.of(place(null, UNKNOWN))),
        wrong(
            "a line of 121",
            "itinerary[0].texts.en",
            f -> f.itinerary = List.of(text(null, texts("en", "l".repeat(121))))),
        wrong(
            "a text in a language the site lacks",
            "itinerary[0].texts.de",
            f -> f.itinerary = List.of(text(null, texts("en", "Lunch", "de", "Mittagessen")))),
        wrong(
            "a free line without the text of a published language",
            "itinerary[0].texts.en",
            f -> f.itinerary = List.of(text(null, texts("vi", "Ăn trưa")))),
        wrong(
            "a slug with a capital",
            "translations.en.slug",
            f -> f.translations.put("en", published("Hue-city-tour"))),
        wrong(
            "a published translation without slug",
            "translations.en.slug",
            f -> f.translations.put("en", published(null))),
        wrong("no translations", "translations", f -> f.translations = null),
        wrong("no translation for ko", "translations.ko", f -> f.translations.remove("ko")));
  }

  @ParameterizedTest(name = "check with {0} fails at {1}")
  @MethodSource("wrongFields")
  void check_aWrongField_failsAtThatFieldAlone(String name, String field, Consumer<Form> change) {
    Form form = new Form();
    change.accept(form);

    assertThat(fieldsOf(() -> TourInputRules.check(form.input(), KNOWN))).containsExactly(field);
  }

  @ParameterizedTest(name = "check with the time \"{0}\" fails at itinerary[0].time")
  @ValueSource(strings = {"8:00", "24:00", "12:60", "12.30", "12:30:00", "noon", "１２:30"})
  void check_aTimeThatIsNotHhMm_failsAtThatTime(String time) {
    Form form = new Form();
    form.itinerary = List.of(place(time, CITADEL));

    assertThat(fieldsOf(() -> TourInputRules.check(form.input(), KNOWN)))
        .containsExactly("itinerary[0].time");
  }

  @Test
  void check_aFreeLineWithoutTextInAnyLanguage_failsAtItsTexts_draftsAlone() {
    Form form = new Form();
    form.translations.put("en", draft("Hue City Tour"));
    form.itinerary = List.of(text("12:00", texts("en", " ")), text(null, null));

    assertThat(fieldsOf(() -> TourInputRules.check(form.input(), KNOWN)))
        .containsExactly("itinerary[0].texts", "itinerary[1].texts");
  }

  @Test
  void check_aFreeLineWithoutText_failsAtItsTextsAndAtEachPublishedLanguage() {
    Form form = new Form();
    form.translations.put("vi", published("hue-mot-ngay"));
    form.itinerary = List.of(text(null, Map.of()));

    assertThat(fieldsOf(() -> TourInputRules.check(form.input(), KNOWN)))
        .containsExactly("itinerary[0].texts", "itinerary[0].texts.en", "itinerary[0].texts.vi");
  }

  @Test
  void check_reportsEveryWrongField_inTheOrderOfTheForm() {
    Form form = new Form();
    form.startPlaceId = null;
    form.durationMinutes = BigDecimal.ZERO;
    form.prices = List.of(price("seat-4", 999));
    form.itinerary = List.of(place("8:00", null), text(null, texts("vi", "Ăn trưa")));
    form.translations.put("en", published(null));

    assertThat(fieldsOf(() -> TourInputRules.check(form.input(), KNOWN)))
        .containsExactly(
            "startPlaceId",
            "durationMinutes",
            "prices[0].vnd",
            "itinerary[0].time",
            "itinerary[0].placeId",
            "itinerary[1].texts.en",
            "translations.en.slug");
  }

  // ============================================================
  // UpdateTourInput, placeIds
  // ============================================================

  @Test
  void check_anUpdate_givesTheSameContent() {
    assertThat(TourInputRules.check(new Form().update(4L), KNOWN))
        .isEqualTo(TourInputRules.check(new Form().input(), KNOWN));
  }

  @Test
  void check_anUpdateWithoutVersion_failsAtVersion() {
    assertThat(fieldsOf(() -> TourInputRules.check(new Form().update(null), KNOWN)))
        .containsExactly("version");
  }

  @Test
  void placeIds_givesTheStartPlaceAndThePlacesOfTheItinerary_withoutNulls() {
    Form form = new Form();
    form.itinerary =
        Arrays.asList(
            place(null, CITADEL),
            null,
            place(null, null),
            text(null, texts("en", "Lunch")),
            place(null, UNKNOWN));

    assertThat(TourInputRules.placeIds(form.input()))
        .containsExactlyInAnyOrder(HUE, CITADEL, UNKNOWN);
  }

  @Test
  void placeIds_withoutStartPlaceOrItinerary_isEmpty() {
    Form form = new Form();
    form.startPlaceId = null;
    form.itinerary = null;

    assertThat(TourInputRules.placeIds(form.input())).isEmpty();
  }

  // ============================================================
  // Helpers
  // ============================================================

  private static Arguments valid(String name, Consumer<Form> change) {
    return Arguments.of(name, change);
  }

  private static Arguments wrong(String name, String field, Consumer<Form> change) {
    return Arguments.of(name, field, change);
  }

  /** {@code field} của mỗi lỗi, theo thứ tự của {@code errors[]}. */
  private static List<String> fieldsOf(Runnable check) {
    BadRequestException e = catchThrowableOfType(BadRequestException.class, check::run);
    assertThat(e).as("a BadRequestException").isNotNull();
    assertThat(e.getCode()).isEqualTo(ErrorCode.VALIDATION_FAILED);
    return ((List<?>) e.getProperties().get("errors"))
        .stream().map(error -> (String) ((Map<?, ?>) error).get("field")).toList();
  }

  private static RoutePriceInput price(String vehicleType, int vnd) {
    return new RoutePriceInput(vehicleType, BigDecimal.valueOf(vnd));
  }

  private static ItineraryItemInput place(String time, UUID placeId) {
    return new ItineraryItemInput("PLACE", time, placeId, null);
  }

  private static ItineraryItemInput text(String time, Map<String, String> texts) {
    return new ItineraryItemInput("TEXT", time, null, texts);
  }

  /** Chữ theo ngôn ngữ; giá trị {@code null} được, như JSON. */
  private static Map<String, String> texts(String... localeThenText) {
    Map<String, String> texts = new HashMap<>();
    for (int i = 0; i < localeThenText.length; i += 2) {
      texts.put(localeThenText[i], localeThenText[i + 1]);
    }
    return texts;
  }

  private static RouteTranslationInput published(String slug) {
    return new RouteTranslationInput(
        "PUBLISHED",
        slug,
        "Hue City Tour",
        "Hue City Tour by car",
        "A day in Hue.",
        null,
        List.of("Fuel and driver"),
        List.of());
  }

  private static RouteTranslationInput draft(String name) {
    return new RouteTranslationInput("DRAFT", null, name, null, null, null, List.of(), List.of());
  }

  /**
   * Form hợp lệ của tour từ Huế, Hiện, có ảnh bìa: Đại Nội lúc 08:00, rồi bữa trưa có chữ tiếng
   * Anh; en Đã đăng, các ngôn ngữ khác Nháp trống. Mỗi test đổi một phần rồi gửi.
   */
  static final class Form {
    UUID startPlaceId = HUE;
    BigDecimal durationMinutes = new BigDecimal("480");
    List<RoutePriceInput> prices = List.of(price("seat-7", 1_500_000), price("seat-4", 1_200_000));
    Boolean isVisible = true;
    UUID coverImageId = COVER;
    List<ItineraryItemInput> itinerary =
        new ArrayList<>(
            List.of(place("08:00", CITADEL), text(null, texts("en", "Lunch in the city"))));
    Map<String, RouteTranslationInput> translations = new LinkedHashMap<>();

    Form() {
      LOCALES.forEach(locale -> translations.put(locale, draft(null)));
      translations.put("en", published("hue-city-tour"));
    }

    TourInput input() {
      return update(0L).tour();
    }

    UpdateTourInput update(Long version) {
      return new UpdateTourInput(
          startPlaceId,
          durationMinutes,
          prices,
          isVisible,
          coverImageId,
          itinerary,
          translations,
          version);
    }
  }
}
