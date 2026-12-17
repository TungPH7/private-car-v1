package com.tungph7.learnpostgres.feature.route.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.catchThrowableOfType;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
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

import com.tungph7.learnpostgres.common.error.BadRequestException;
import com.tungph7.learnpostgres.common.error.ErrorCode;
import com.tungph7.learnpostgres.feature.route.domain.RouteContent;
import com.tungph7.learnpostgres.feature.route.domain.RouteContent.Translation;
import com.tungph7.learnpostgres.feature.route.domain.RouteTranslation.Status;
import com.tungph7.learnpostgres.feature.route.dto.RouteInput;
import com.tungph7.learnpostgres.feature.route.dto.RouteInput.RoutePriceInput;
import com.tungph7.learnpostgres.feature.route.dto.RouteTranslationInput;
import com.tungph7.learnpostgres.feature.route.dto.UpdateRouteInput;
import com.tungph7.learnpostgres.feature.route.service.RouteInputRules.Known;

/**
 * Luật của một lần lưu tuyến ở api (API Contract "Tuyến của admin" của plan PCAR-52; AC41, NFR10,
 * NFR11), dù admin đã kiểm. Lỗi là 400 {@code VALIDATION_FAILED} với một mục {@code errors[]} cho
 * mỗi ô sai, {@code field} theo đường dẫn của request.
 */
class RouteInputRulesTest {

  private static final List<String> LOCALES = List.of("en", "vi", "ko", "zh", "ja", "fr");
  private static final List<String> VEHICLE_TYPES = List.of("seat-4", "seat-7");

  private static final UUID HUE = UUID.fromString("01970000-0000-7000-8000-0000000000a1");
  private static final UUID HOI_AN = UUID.fromString("01970000-0000-7000-8000-0000000000a2");
  private static final UUID HAI_VAN = UUID.fromString("01970000-0000-7000-8000-0000000000a3");
  private static final UUID UNKNOWN = UUID.fromString("01970000-0000-7000-8000-0000000000ff");
  private static final UUID COVER = UUID.fromString("01970000-0000-7000-8000-0000000000b1");

  private static final Known KNOWN =
      new Known(LOCALES, VEHICLE_TYPES, Set.of(HUE, HOI_AN, HAI_VAN));

  // ============================================================
  // Nội dung hợp lệ
  // ============================================================

  @Test
  void check_aValidRoute_givesItsContent() {
    RouteContent content = RouteInputRules.check(new Form().input(), KNOWN);

    assertThat(content.originPlaceId()).isEqualTo(HUE);
    assertThat(content.destinationPlaceId()).isEqualTo(HOI_AN);
    assertThat(content.distanceKm()).isEqualTo(120);
    assertThat(content.durationMinutes()).isEqualTo(180);
    assertThat(content.visible()).isTrue();
    assertThat(content.coverImageId()).isEqualTo(COVER);
    assertThat(content.stopPlaceIds()).containsExactly(HAI_VAN);
    assertThat(content.translations().keySet()).containsExactlyElementsOf(LOCALES);
    assertThat(content.translations().get("en"))
        .isEqualTo(
            new Translation(
                Status.PUBLISHED,
                "hue-to-hoi-an",
                "Hue to Hoi An",
                "Hue to Hoi An by car",
                "Private car from Hue to Hoi An.",
                "Over the Hai Van Pass.",
                List.of("Fuel and driver"),
                List.of("Tickets")));
    assertThat(content.translations().get("ko"))
        .isEqualTo(
            new Translation(Status.DRAFT, null, null, null, null, null, List.of(), List.of()));
  }

  @Test
  void check_givesThePricesInTheOrderOfTheVehicleTypes() {
    Form form = new Form();
    form.prices = new ArrayList<>(List.of(price("seat-7", 1_500_000), price("seat-4", 1_200_000)));

    RouteContent content = RouteInputRules.check(form.input(), KNOWN);

    assertThat(content.prices())
        .containsExactly(Map.entry("seat-4", 1_200_000), Map.entry("seat-7", 1_500_000));
  }

  @Test
  void check_stripsTheSpacesAroundEveryText_andABlankTextBecomesNull() {
    Form form = new Form();
    form.translations.put(
        "en",
        translation(
            "PUBLISHED",
            "  hue-to-hoi-an\t",
            "\n Hue to Hoi An ",
            "　Hue to Hoi An by car　",
            " Private car. ",
            " \n\t ",
            List.of(),
            List.of()));

    Translation en = RouteInputRules.check(form.input(), KNOWN).translations().get("en");

    assertThat(en.slug()).isEqualTo("hue-to-hoi-an");
    assertThat(en.name()).isEqualTo("Hue to Hoi An");
    assertThat(en.seoTitle()).isEqualTo("Hue to Hoi An by car");
    assertThat(en.seoDescription()).isEqualTo("Private car.");
    assertThat(en.intro()).isNull();
  }

  @Test
  void check_keepsTheBlankLinesInsideTheIntro() {
    Form form = new Form();
    form.translations.put(
        "en",
        translation(
            "DRAFT",
            null,
            null,
            null,
            null,
            "First paragraph.\n\nSecond.\n",
            List.of(),
            List.of()));

    Translation en = RouteInputRules.check(form.input(), KNOWN).translations().get("en");

    assertThat(en.intro()).isEqualTo("First paragraph.\n\nSecond.");
  }

  @Test
  void check_stripsEachLineOfIncludedAndExcluded_andDropsTheBlankOnes() {
    Form form = new Form();
    form.translations.put(
        "vi",
        translation(
            "DRAFT",
            null,
            null,
            null,
            null,
            null,
            Arrays.asList(" Xăng và tài xế ", "", "  ", null, "Phí cầu đường"),
            List.of("\tVé tham quan\n")));

    Translation vi = RouteInputRules.check(form.input(), KNOWN).translations().get("vi");

    assertThat(vi.included()).containsExactly("Xăng và tài xế", "Phí cầu đường");
    assertThat(vi.excluded()).containsExactly("Vé tham quan");
  }

  @Test
  void check_aDraftWithoutSlugNameTitleOrDescription_isValid() {
    Form form = new Form();
    form.translations.put(
        "vi", translation("DRAFT", null, "Huế đến Hội An", null, null, null, List.of(), List.of()));

    Translation vi = RouteInputRules.check(form.input(), KNOWN).translations().get("vi");

    assertThat(vi.status()).isEqualTo(Status.DRAFT);
    assertThat(vi.slug()).isNull();
  }

  @Test
  void check_aPublishedTranslationWithoutIntroOrLists_onAVisibleRouteWithoutCover_isValid() {
    Form form = new Form();
    form.coverImageId = null;
    form.translations.put(
        "en",
        translation(
            "PUBLISHED",
            "hue-to-hoi-an",
            "Hue to Hoi An",
            "Hue to Hoi An by car",
            "Private car.",
            null,
            List.of(),
            List.of()));

    RouteContent content = RouteInputRules.check(form.input(), KNOWN);

    assertThat(content.visible()).isTrue();
    assertThat(content.coverImageId()).isNull();
    assertThat(content.translations().get("en").intro()).isNull();
  }

  @Test
  void check_aHiddenRouteWithoutPrices_isValid() {
    Form form = new Form();
    form.isVisible = false;
    form.prices = new ArrayList<>();

    RouteContent content = RouteInputRules.check(form.input(), KNOWN);

    assertThat(content.visible()).isFalse();
    assertThat(content.prices()).isEmpty();
  }

  static Stream<Arguments> valuesAtTheLimits() {
    return Stream.of(
        Arguments.of("distance 1 km", (Consumer<Form>) f -> f.distanceKm = new BigDecimal("1")),
        Arguments.of(
            "distance 2000 km", (Consumer<Form>) f -> f.distanceKm = new BigDecimal("2000")),
        Arguments.of("duration 1 min", (Consumer<Form>) f -> f.durationMinutes = BigDecimal.ONE),
        Arguments.of(
            "duration 2880 min", (Consumer<Form>) f -> f.durationMinutes = new BigDecimal("2880")),
        Arguments.of(
            "distance 120.0, a whole number",
            (Consumer<Form>) f -> f.distanceKm = new BigDecimal("120.0")),
        Arguments.of(
            "price 1000", (Consumer<Form>) f -> f.prices = List.of(price("seat-4", 1_000))),
        Arguments.of(
            "price 100000000",
            (Consumer<Form>) f -> f.prices = List.of(price("seat-4", 100_000_000))),
        Arguments.of(
            "20 stops", (Consumer<Form>) f -> f.stopPlaceIds = Collections.nCopies(20, HAI_VAN)),
        Arguments.of("slug of 100", (Consumer<Form>) f -> f.en(t -> t.slug = "a".repeat(100))),
        Arguments.of("slug with digits", (Consumer<Form>) f -> f.en(t -> t.slug = "route-2-b3")),
        Arguments.of("name of 120", (Consumer<Form>) f -> f.en(t -> t.name = "n".repeat(120))),
        Arguments.of(
            "name of 120 characters outside the BMP",
            (Consumer<Form>) f -> f.en(t -> t.name = "𝄞".repeat(120))),
        Arguments.of("title of 120", (Consumer<Form>) f -> f.en(t -> t.seoTitle = "t".repeat(120))),
        Arguments.of(
            "description of 320",
            (Consumer<Form>) f -> f.en(t -> t.seoDescription = "d".repeat(320))),
        Arguments.of("intro of 5000", (Consumer<Form>) f -> f.en(t -> t.intro = "i".repeat(5000))),
        Arguments.of(
            "30 lines included",
            (Consumer<Form>) f -> f.en(t -> t.included = Collections.nCopies(30, "Fuel"))),
        Arguments.of(
            "a line of 200 excluded",
            (Consumer<Form>) f -> f.en(t -> t.excluded = List.of("x".repeat(200)))));
  }

  @ParameterizedTest(name = "check accepts {0}")
  @MethodSource("valuesAtTheLimits")
  void check_acceptsTheValuesAtTheLimits(String name, Consumer<Form> change) {
    Form form = new Form();
    change.accept(form);

    RouteContent content = RouteInputRules.check(form.input(), KNOWN);

    assertThat(content).isNotNull();
  }

  // ============================================================
  // Lỗi, mỗi lỗi ở ô của nó
  // ============================================================

  static Stream<Arguments> wrongFields() {
    return Stream.of(
        Arguments.of("no origin", "originPlaceId", (Consumer<Form>) f -> f.originPlaceId = null),
        Arguments.of(
            "an unknown origin", "originPlaceId", (Consumer<Form>) f -> f.originPlaceId = UNKNOWN),
        Arguments.of(
            "no destination",
            "destinationPlaceId",
            (Consumer<Form>) f -> f.destinationPlaceId = null),
        Arguments.of(
            "an unknown destination",
            "destinationPlaceId",
            (Consumer<Form>) f -> f.destinationPlaceId = UNKNOWN),
        Arguments.of(
            "the origin as the destination",
            "destinationPlaceId",
            (Consumer<Form>) f -> f.destinationPlaceId = HUE),
        Arguments.of("no distance", "distanceKm", (Consumer<Form>) f -> f.distanceKm = null),
        Arguments.of(
            "distance 0", "distanceKm", (Consumer<Form>) f -> f.distanceKm = BigDecimal.ZERO),
        Arguments.of(
            "distance 2001",
            "distanceKm",
            (Consumer<Form>) f -> f.distanceKm = new BigDecimal("2001")),
        Arguments.of(
            "distance 1.5",
            "distanceKm",
            (Consumer<Form>) f -> f.distanceKm = new BigDecimal("1.5")),
        Arguments.of(
            "no duration", "durationMinutes", (Consumer<Form>) f -> f.durationMinutes = null),
        Arguments.of(
            "duration 0",
            "durationMinutes",
            (Consumer<Form>) f -> f.durationMinutes = BigDecimal.ZERO),
        Arguments.of(
            "duration 2881",
            "durationMinutes",
            (Consumer<Form>) f -> f.durationMinutes = new BigDecimal("2881")),
        Arguments.of("no prices", "prices", (Consumer<Form>) f -> f.prices = null),
        Arguments.of(
            "a price of 999",
            "prices[1].vnd",
            (Consumer<Form>)
                f -> f.prices = List.of(price("seat-4", 1_200_000), price("seat-7", 999))),
        Arguments.of(
            "a price of 100000001",
            "prices[0].vnd",
            (Consumer<Form>) f -> f.prices = List.of(price("seat-4", 100_000_001))),
        Arguments.of(
            "a price of 1200000.5",
            "prices[0].vnd",
            (Consumer<Form>)
                f ->
                    f.prices = List.of(new RoutePriceInput("seat-4", new BigDecimal("1200000.5")))),
        Arguments.of(
            "a price without vnd",
            "prices[0].vnd",
            (Consumer<Form>) f -> f.prices = List.of(new RoutePriceInput("seat-4", null))),
        Arguments.of(
            "a price without vehicle type",
            "prices[0].vehicleType",
            (Consumer<Form>) f -> f.prices = List.of(price(null, 1_200_000))),
        Arguments.of(
            "a price of an unknown vehicle type",
            "prices[0].vehicleType",
            (Consumer<Form>) f -> f.prices = List.of(price("seat-16", 1_200_000))),
        Arguments.of(
            "two prices of one vehicle type",
            "prices[1].vehicleType",
            (Consumer<Form>)
                f -> f.prices = List.of(price("seat-4", 1_200_000), price("seat-4", 1_300_000))),
        Arguments.of(
            "a null price",
            "prices[0]",
            (Consumer<Form>) f -> f.prices = Collections.singletonList(null)),
        Arguments.of(
            "a visible route without prices",
            "isVisible",
            (Consumer<Form>) f -> f.prices = List.of()),
        Arguments.of("no visibility", "isVisible", (Consumer<Form>) f -> f.isVisible = null),
        Arguments.of("no stops list", "stopPlaceIds", (Consumer<Form>) f -> f.stopPlaceIds = null),
        Arguments.of(
            "21 stops",
            "stopPlaceIds",
            (Consumer<Form>) f -> f.stopPlaceIds = Collections.nCopies(21, HAI_VAN)),
        Arguments.of(
            "a null stop",
            "stopPlaceIds[1]",
            (Consumer<Form>) f -> f.stopPlaceIds = Arrays.asList(HAI_VAN, null)),
        Arguments.of(
            "an unknown stop",
            "stopPlaceIds[0]",
            (Consumer<Form>) f -> f.stopPlaceIds = List.of(UNKNOWN)),
        Arguments.of(
            "no translations", "translations", (Consumer<Form>) f -> f.translations = null),
        Arguments.of(
            "no translation for ko",
            "translations.ko",
            (Consumer<Form>) f -> f.translations.remove("ko")),
        Arguments.of(
            "a translation for a language the site lacks",
            "translations.de",
            (Consumer<Form>) f -> f.translations.put("de", blank())),
        Arguments.of(
            "no status",
            "translations.en.status",
            (Consumer<Form>) f -> f.en(t -> t.status = null)),
        Arguments.of(
            "an unknown status",
            "translations.en.status",
            (Consumer<Form>) f -> f.en(t -> t.status = "LIVE")),
        Arguments.of(
            "a slug with a capital",
            "translations.en.slug",
            (Consumer<Form>) f -> f.en(t -> t.slug = "Hue-to-hoi-an")),
        Arguments.of(
            "a slug with an accent",
            "translations.en.slug",
            (Consumer<Form>) f -> f.en(t -> t.slug = "huế-to-hoi-an")),
        Arguments.of(
            "a slug with a space",
            "translations.en.slug",
            (Consumer<Form>) f -> f.en(t -> t.slug = "hue to-hoi-an")),
        Arguments.of(
            "a slug with two hyphens",
            "translations.en.slug",
            (Consumer<Form>) f -> f.en(t -> t.slug = "hue--hoi-an")),
        Arguments.of(
            "a slug that ends with a hyphen",
            "translations.en.slug",
            (Consumer<Form>) f -> f.en(t -> t.slug = "hue-")),
        Arguments.of(
            "a slug with an underscore",
            "translations.en.slug",
            (Consumer<Form>) f -> f.en(t -> t.slug = "hue_hoi_an")),
        Arguments.of(
            "a slug of 101",
            "translations.en.slug",
            (Consumer<Form>) f -> f.en(t -> t.slug = "a".repeat(101))),
        Arguments.of(
            "a wrong slug on a draft",
            "translations.ko.slug",
            (Consumer<Form>)
                f ->
                    f.translations.put(
                        "ko",
                        translation("DRAFT", "Hue", null, null, null, null, List.of(), List.of()))),
        Arguments.of(
            "a published translation without slug",
            "translations.en.slug",
            (Consumer<Form>) f -> f.en(t -> t.slug = " ")),
        Arguments.of(
            "a published translation without name",
            "translations.en.name",
            (Consumer<Form>) f -> f.en(t -> t.name = null)),
        Arguments.of(
            "a published translation without title",
            "translations.en.seoTitle",
            (Consumer<Form>) f -> f.en(t -> t.seoTitle = "")),
        Arguments.of(
            "a published translation without meta description",
            "translations.en.seoDescription",
            (Consumer<Form>) f -> f.en(t -> t.seoDescription = null)),
        Arguments.of(
            "a name of 121",
            "translations.en.name",
            (Consumer<Form>) f -> f.en(t -> t.name = "n".repeat(121))),
        Arguments.of(
            "a title of 121",
            "translations.en.seoTitle",
            (Consumer<Form>) f -> f.en(t -> t.seoTitle = "t".repeat(121))),
        Arguments.of(
            "a meta description of 321",
            "translations.en.seoDescription",
            (Consumer<Form>) f -> f.en(t -> t.seoDescription = "d".repeat(321))),
        Arguments.of(
            "an intro of 5001",
            "translations.en.intro",
            (Consumer<Form>) f -> f.en(t -> t.intro = "i".repeat(5001))),
        Arguments.of(
            "31 lines included",
            "translations.en.included",
            (Consumer<Form>) f -> f.en(t -> t.included = Collections.nCopies(31, "Fuel"))),
        Arguments.of(
            "a line of 201 excluded",
            "translations.en.excluded[1]",
            (Consumer<Form>) f -> f.en(t -> t.excluded = List.of("Tickets", "x".repeat(201)))),
        Arguments.of(
            "no included list",
            "translations.en.included",
            (Consumer<Form>) f -> f.en(t -> t.included = null)),
        Arguments.of(
            "no excluded list",
            "translations.en.excluded",
            (Consumer<Form>) f -> f.en(t -> t.excluded = null)));
  }

  @ParameterizedTest(name = "check with {0} fails at {1}")
  @MethodSource("wrongFields")
  void check_aWrongField_failsAtThatFieldAlone(String name, String field, Consumer<Form> change) {
    Form form = new Form();
    change.accept(form);

    List<Map<?, ?>> errors = errorsOf(() -> RouteInputRules.check(form.input(), KNOWN));

    assertThat(errors).extracting(error -> (Object) error.get("field")).containsExactly(field);
  }

  @Test
  void check_reportsEveryWrongField_inTheOrderOfTheForm() {
    Form form = new Form();
    form.destinationPlaceId = HUE;
    form.distanceKm = BigDecimal.ZERO;
    form.prices = List.of(price("seat-4", 999));
    form.en(t -> t.slug = "Hue");
    form.translations.put(
        "fr", translation("PUBLISHED", null, null, null, null, null, List.of(), List.of()));

    List<Map<?, ?>> errors = errorsOf(() -> RouteInputRules.check(form.input(), KNOWN));

    assertThat(errors)
        .extracting(error -> (Object) error.get("field"))
        .containsExactly(
            "destinationPlaceId",
            "distanceKm",
            "prices[0].vnd",
            "translations.en.slug",
            "translations.fr.slug",
            "translations.fr.name",
            "translations.fr.seoTitle",
            "translations.fr.seoDescription");
  }

  @Test
  void check_anError_hasTheValueSentAndAMessage() {
    Form form = new Form();
    form.prices = List.of(price("seat-4", 999));

    List<Map<?, ?>> errors = errorsOf(() -> RouteInputRules.check(form.input(), KNOWN));

    assertThat(errors)
        .containsExactly(
            error(
                "prices[0].vnd",
                new BigDecimal("999"),
                "must be a whole number from 1000 to 100000000"));
  }

  @Test
  void check_aMalformedSlug_saysWhichCharactersItTakes() {
    Form form = new Form();
    form.en(t -> t.slug = "Hue");

    List<Map<?, ?>> errors = errorsOf(() -> RouteInputRules.check(form.input(), KNOWN));

    assertThat(errors)
        .containsExactly(
            error(
                "translations.en.slug",
                "Hue",
                "must have only lowercase letters a-z, digits and single hyphens between them"));
  }

  // ============================================================
  // UpdateRouteInput
  // ============================================================

  @Test
  void check_anUpdate_givesTheSameContent() {
    RouteContent content = RouteInputRules.check(new Form().update(4L), KNOWN);

    assertThat(content).isEqualTo(RouteInputRules.check(new Form().input(), KNOWN));
  }

  @Test
  void check_anUpdateWithoutVersion_failsAtVersion() {
    List<Map<?, ?>> errors = errorsOf(() -> RouteInputRules.check(new Form().update(null), KNOWN));

    assertThat(errors).extracting(error -> (Object) error.get("field")).containsExactly("version");
  }

  // ============================================================
  // placeIds
  // ============================================================

  @Test
  void placeIds_givesTheOriginTheDestinationAndTheStops_withoutNulls() {
    Form form = new Form();
    form.originPlaceId = null;
    form.stopPlaceIds = Arrays.asList(HAI_VAN, null, UNKNOWN);

    assertThat(RouteInputRules.placeIds(form.input()))
        .containsExactlyInAnyOrder(HOI_AN, HAI_VAN, UNKNOWN);
  }

  @Test
  void placeIds_withoutStops_givesTheOriginAndTheDestination() {
    Form form = new Form();
    form.stopPlaceIds = null;

    assertThat(RouteInputRules.placeIds(form.input())).containsExactlyInAnyOrder(HUE, HOI_AN);
  }

  // ============================================================
  // Helpers
  // ============================================================

  private static List<Map<?, ?>> errorsOf(Runnable check) {
    BadRequestException e = catchThrowableOfType(BadRequestException.class, check::run);
    assertThat(e).as("a BadRequestException").isNotNull();
    assertThat(e.getCode()).isEqualTo(ErrorCode.VALIDATION_FAILED);
    Object errors = e.getProperties().get("errors");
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

  private static RoutePriceInput price(String vehicleType, int vnd) {
    return new RoutePriceInput(vehicleType, BigDecimal.valueOf(vnd));
  }

  private static RouteTranslationInput translation(
      String status,
      String slug,
      String name,
      String seoTitle,
      String seoDescription,
      String intro,
      List<String> included,
      List<String> excluded) {
    return new RouteTranslationInput(
        status, slug, name, seoTitle, seoDescription, intro, included, excluded);
  }

  private static RouteTranslationInput blank() {
    return translation("DRAFT", null, null, null, null, null, List.of(), List.of());
  }

  /**
   * Form hợp lệ của tuyến Huế → Hội An qua đèo Hải Vân, Hiện, có ảnh bìa: en Đã đăng, các ngôn ngữ
   * khác Nháp trống. Mỗi test đổi một phần rồi gửi.
   */
  static final class Form {
    UUID originPlaceId = HUE;
    UUID destinationPlaceId = HOI_AN;
    BigDecimal distanceKm = new BigDecimal("120");
    BigDecimal durationMinutes = new BigDecimal("180");
    List<RoutePriceInput> prices =
        new ArrayList<>(List.of(price("seat-4", 1_200_000), price("seat-7", 1_500_000)));
    Boolean isVisible = true;
    UUID coverImageId = COVER;
    List<UUID> stopPlaceIds = new ArrayList<>(List.of(HAI_VAN));
    Map<String, RouteTranslationInput> translations = new LinkedHashMap<>();

    Form() {
      for (String locale : LOCALES) {
        translations.put(locale, blank());
      }
      translations.put(
          "en",
          translation(
              "PUBLISHED",
              "hue-to-hoi-an",
              "Hue to Hoi An",
              "Hue to Hoi An by car",
              "Private car from Hue to Hoi An.",
              "Over the Hai Van Pass.",
              List.of("Fuel and driver"),
              List.of("Tickets")));
    }

    /** Đổi bản en qua một bản chép có thể sửa. */
    void en(Consumer<MutableTranslation> change) {
      MutableTranslation t = new MutableTranslation(translations.get("en"));
      change.accept(t);
      translations.put("en", t.input());
    }

    RouteInput input() {
      return new RouteInput(
          originPlaceId,
          destinationPlaceId,
          distanceKm,
          durationMinutes,
          prices,
          isVisible,
          coverImageId,
          stopPlaceIds,
          translations);
    }

    UpdateRouteInput update(Long version) {
      return new UpdateRouteInput(
          originPlaceId,
          destinationPlaceId,
          distanceKm,
          durationMinutes,
          prices,
          isVisible,
          coverImageId,
          stopPlaceIds,
          translations,
          version);
    }
  }

  static final class MutableTranslation {
    String status;
    String slug;
    String name;
    String seoTitle;
    String seoDescription;
    String intro;
    List<String> included;
    List<String> excluded;

    MutableTranslation(RouteTranslationInput input) {
      status = input.status();
      slug = input.slug();
      name = input.name();
      seoTitle = input.seoTitle();
      seoDescription = input.seoDescription();
      intro = input.intro();
      included = input.included();
      excluded = input.excluded();
    }

    RouteTranslationInput input() {
      return new RouteTranslationInput(
          status, slug, name, seoTitle, seoDescription, intro, included, excluded);
    }
  }
}
