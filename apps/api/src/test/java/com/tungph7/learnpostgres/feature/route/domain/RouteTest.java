package com.tungph7.learnpostgres.feature.route.domain;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.junit.jupiter.api.Test;

import com.tungph7.learnpostgres.feature.route.domain.RouteContent.Translation;
import com.tungph7.learnpostgres.feature.route.domain.RouteTranslation.Status;

/**
 * Một lần lưu ghi nội dung đã kiểm lên {@link Route} (NFR10, NFR17; mục Database Changes của plan
 * PCAR-52): chỉ phần đổi được ghi, {@code published_at} là lần đầu bản dịch được đăng, và bản Nháp
 * trống chưa từng đăng không có dòng nào.
 */
class RouteTest {

  private static final List<String> LOCALES = List.of("en", "vi", "ko", "zh", "ja", "fr");

  private static final UUID HUE = UUID.fromString("01970000-0000-7000-8000-0000000000a1");
  private static final UUID HOI_AN = UUID.fromString("01970000-0000-7000-8000-0000000000a2");
  private static final UUID HAI_VAN = UUID.fromString("01970000-0000-7000-8000-0000000000a3");
  private static final UUID LANG_CO = UUID.fromString("01970000-0000-7000-8000-0000000000a4");
  private static final UUID COVER = UUID.fromString("01970000-0000-7000-8000-0000000000b1");

  private static final Instant CREATED = Instant.parse("2026-12-01T03:00:00Z");
  private static final Instant LATER = Instant.parse("2026-12-10T05:30:00Z");
  private static final Instant LATEST = Instant.parse("2026-12-17T08:45:00Z");

  // ============================================================
  // new Route
  // ============================================================

  @Test
  void aNewRoute_holdsTheContentAndItsPosition() {
    Route route = new Route(content(), 7, CREATED);

    assertThat(route.getOriginPlaceId()).isEqualTo(HUE);
    assertThat(route.getDestinationPlaceId()).isEqualTo(HOI_AN);
    assertThat(route.getDistanceKm()).isEqualTo(120);
    assertThat(route.getDurationMinutes()).isEqualTo(180);
    assertThat(route.getPrices()).containsExactlyInAnyOrderEntriesOf(prices(1_200_000, 1_500_000));
    assertThat(route.isVisible()).isFalse();
    assertThat(route.getCoverImageId()).isEqualTo(COVER);
    assertThat(route.getStopPlaceIds()).containsExactly(HAI_VAN, LANG_CO);
    assertThat(route.getPosition()).isEqualTo(7);
  }

  @Test
  void aNewRoute_publishesItsPublishedTranslationsNow() {
    Route route = new Route(content(), 1, CREATED);

    RouteTranslation en = route.getTranslations().get("en");
    assertThat(en.getStatus()).isEqualTo(Status.PUBLISHED);
    assertThat(en.getPublishedAt()).isEqualTo(CREATED);
    assertThat(en.getSlug()).isEqualTo("hue-to-hoi-an");
    assertThat(route.getTranslations().get("vi").getPublishedAt()).isNull();
  }

  @Test
  void aNewRoute_keepsNoRowForABlankDraft() {
    Route route = new Route(content(), 1, CREATED);

    assertThat(route.getTranslations()).containsOnlyKeys("en", "vi");
  }

  // ============================================================
  // apply
  // ============================================================

  @Test
  void apply_theContentItHolds_changesNothing() {
    Route route = new Route(content(), 1, CREATED);
    Map<String, RouteTranslation> before = Map.copyOf(route.getTranslations());

    boolean changed = route.apply(content(), LATER);

    assertThat(changed).isFalse();
    assertThat(route.getTranslations()).containsExactlyInAnyOrderEntriesOf(before);
    assertThat(route.getTranslations().get("en").getPublishedAt()).isEqualTo(CREATED);
  }

  @Test
  void apply_aNewPrice_changesThatPrice() {
    Route route = new Route(content(), 1, CREATED);

    boolean changed = route.apply(withPrices(content(), prices(1_200_000, 1_800_000)), LATER);

    assertThat(changed).isTrue();
    assertThat(route.getPrices()).containsExactlyInAnyOrderEntriesOf(prices(1_200_000, 1_800_000));
  }

  @Test
  void apply_withoutAPrice_removesIt() {
    Route route = new Route(content(), 1, CREATED);
    Map<String, Integer> seat4Only = new LinkedHashMap<>();
    seat4Only.put("seat-4", 1_200_000);

    assertThat(route.apply(withPrices(content(), seat4Only), LATER)).isTrue();

    assertThat(route.getPrices()).containsExactlyInAnyOrderEntriesOf(seat4Only);
  }

  @Test
  void apply_eachChangeOfTheRouteItself_isAChange() {
    RouteContent base = content();
    List<RouteContent> changes =
        List.of(
            new RouteContent(
                HOI_AN,
                HUE,
                120,
                180,
                base.prices(),
                false,
                COVER,
                base.stopPlaceIds(),
                base.translations()),
            new RouteContent(
                HUE,
                HOI_AN,
                121,
                180,
                base.prices(),
                false,
                COVER,
                base.stopPlaceIds(),
                base.translations()),
            new RouteContent(
                HUE,
                HOI_AN,
                120,
                181,
                base.prices(),
                false,
                COVER,
                base.stopPlaceIds(),
                base.translations()),
            new RouteContent(
                HUE,
                HOI_AN,
                120,
                180,
                base.prices(),
                true,
                COVER,
                base.stopPlaceIds(),
                base.translations()),
            new RouteContent(
                HUE,
                HOI_AN,
                120,
                180,
                base.prices(),
                false,
                null,
                base.stopPlaceIds(),
                base.translations()));

    for (RouteContent change : changes) {
      Route route = new Route(base, 1, CREATED);
      assertThat(route.apply(change, LATER)).as(change.toString()).isTrue();
      assertThat(route.apply(change, LATEST)).as(change.toString()).isFalse();
    }
  }

  @Test
  void apply_stopsInAnotherOrder_savesThatOrder() {
    Route route = new Route(content(), 1, CREATED);

    boolean changed = route.apply(withStops(content(), List.of(LANG_CO, HAI_VAN)), LATER);

    assertThat(changed).isTrue();
    assertThat(route.getStopPlaceIds()).containsExactly(LANG_CO, HAI_VAN);
  }

  @Test
  void apply_withoutStops_removesThem() {
    Route route = new Route(content(), 1, CREATED);

    assertThat(route.apply(withStops(content(), List.of()), LATER)).isTrue();

    assertThat(route.getStopPlaceIds()).isEmpty();
  }

  @Test
  void apply_aChangeInOneLanguage_replacesOnlyThatTranslation() {
    Route route = new Route(content(), 1, CREATED);
    RouteTranslation en = route.getTranslations().get("en");
    Map<String, Translation> translations = new LinkedHashMap<>(content().translations());
    translations.put("vi", draft("hue-den-hoi-an", "Huế đến Hội An, qua đèo"));

    boolean changed = route.apply(withTranslations(content(), translations), LATER);

    assertThat(changed).isTrue();
    assertThat(route.getTranslations().get("en")).isSameAs(en);
    assertThat(route.getTranslations().get("vi").getName()).isEqualTo("Huế đến Hội An, qua đèo");
  }

  @Test
  void apply_publishingADraftForTheFirstTime_publishesItNow() {
    Route route = new Route(content(), 1, CREATED);
    Map<String, Translation> translations = new LinkedHashMap<>(content().translations());
    translations.put("vi", published("hue-den-hoi-an", "Huế đến Hội An"));

    route.apply(withTranslations(content(), translations), LATER);

    assertThat(route.getTranslations().get("vi").getPublishedAt()).isEqualTo(LATER);
    assertThat(route.getTranslations().get("en").getPublishedAt()).isEqualTo(CREATED);
  }

  @Test
  void apply_backToDraft_keepsTheFirstPublication() {
    Route route = new Route(content(), 1, CREATED);
    Map<String, Translation> translations = new LinkedHashMap<>(content().translations());
    translations.put("en", draft("hue-to-hoi-an", "Hue to Hoi An"));

    assertThat(route.apply(withTranslations(content(), translations), LATER)).isTrue();

    RouteTranslation en = route.getTranslations().get("en");
    assertThat(en.getStatus()).isEqualTo(Status.DRAFT);
    assertThat(en.getPublishedAt()).isEqualTo(CREATED);
  }

  @Test
  void apply_publishedAgain_keepsTheFirstPublication() {
    Route route = new Route(content(), 1, CREATED);
    Map<String, Translation> translations = new LinkedHashMap<>(content().translations());
    translations.put("en", draft("hue-to-hoi-an", "Hue to Hoi An"));
    route.apply(withTranslations(content(), translations), LATER);

    route.apply(content(), LATEST);

    RouteTranslation en = route.getTranslations().get("en");
    assertThat(en.getStatus()).isEqualTo(Status.PUBLISHED);
    assertThat(en.getPublishedAt()).isEqualTo(CREATED);
  }

  @Test
  void apply_aBlankDraftThatWasNeverPublished_removesItsRow() {
    Route route = new Route(content(), 1, CREATED);
    Map<String, Translation> translations = new LinkedHashMap<>(content().translations());
    translations.put("vi", blank());

    assertThat(route.apply(withTranslations(content(), translations), LATER)).isTrue();

    assertThat(route.getTranslations()).containsOnlyKeys("en");
  }

  @Test
  void apply_aBlankDraftThatWasPublishedOnce_keepsItsFirstPublication() {
    Route route = new Route(content(), 1, CREATED);
    Map<String, Translation> translations = new LinkedHashMap<>(content().translations());
    translations.put("en", blank());

    route.apply(withTranslations(content(), translations), LATER);

    RouteTranslation en = route.getTranslations().get("en");
    assertThat(en.getStatus()).isEqualTo(Status.DRAFT);
    assertThat(en.getSlug()).isNull();
    assertThat(en.getPublishedAt()).isEqualTo(CREATED);
  }

  @Test
  void apply_aLanguageThatIsNotInTheContent_removesItsTranslation() {
    Route route = new Route(content(), 1, CREATED);
    Map<String, Translation> translations = new LinkedHashMap<>(content().translations());
    translations.remove("vi");

    assertThat(route.apply(withTranslations(content(), translations), LATER)).isTrue();

    assertThat(route.getTranslations()).containsOnlyKeys("en");
  }

  @Test
  void slugs_giveTheSlugOfEachTranslationThatHasOne() {
    Route route = new Route(content(), 1, CREATED);

    assertThat(route.slugs()).containsExactlyInAnyOrderEntriesOf(Map.of("en", "hue-to-hoi-an"));
  }

  // ============================================================
  // slugsRetiredBy (NFR18)
  // ============================================================

  @Test
  void slugsRetiredBy_aNewSlugOfAPublishedTranslation_givesTheSlugItReplaces() {
    Route route = new Route(content(), 1, CREATED);
    Map<String, Translation> translations = new LinkedHashMap<>(content().translations());
    translations.put("en", published("hue-to-hoi-an-private-car", "Hue to Hoi An"));

    Map<String, String> retired = route.slugsRetiredBy(withTranslations(content(), translations));

    assertThat(retired).containsExactlyEntriesOf(Map.of("en", "hue-to-hoi-an"));
  }

  @Test
  void slugsRetiredBy_theSlugsItHolds_givesNothing() {
    Route route = new Route(content(), 1, CREATED);

    assertThat(route.slugsRetiredBy(content())).isEmpty();
  }

  @Test
  void slugsRetiredBy_aNewSlugOfATranslationNeverPublished_givesNothing() {
    Route route = new Route(content(), 1, CREATED);
    Map<String, Translation> translations = new LinkedHashMap<>(content().translations());
    translations.put("vi", draft("hue-den-hoi-an", "Huế đến Hội An"));
    route.apply(withTranslations(content(), translations), LATER);
    translations.put("vi", published("hue-di-hoi-an", "Huế đến Hội An"));

    assertThat(route.slugsRetiredBy(withTranslations(content(), translations))).isEmpty();
  }

  @Test
  void slugsRetiredBy_aNewSlugOfADraftPublishedOnce_givesTheSlugItReplaces() {
    Route route = new Route(content(), 1, CREATED);
    Map<String, Translation> translations = new LinkedHashMap<>(content().translations());
    translations.put("en", draft("hue-to-hoi-an", "Hue to Hoi An"));
    route.apply(withTranslations(content(), translations), LATER);
    translations.put("en", draft("hue-to-hoi-an-by-car", "Hue to Hoi An"));

    Map<String, String> retired = route.slugsRetiredBy(withTranslations(content(), translations));

    assertThat(retired).containsExactlyEntriesOf(Map.of("en", "hue-to-hoi-an"));
  }

  @Test
  void slugsRetiredBy_clearingTheSlugOfADraftPublishedOnce_givesThatSlug() {
    Route route = new Route(content(), 1, CREATED);
    Map<String, Translation> translations = new LinkedHashMap<>(content().translations());
    translations.put("en", blank());

    Map<String, String> retired = route.slugsRetiredBy(withTranslations(content(), translations));

    assertThat(retired).containsExactlyEntriesOf(Map.of("en", "hue-to-hoi-an"));
  }

  @Test
  void slugsRetiredBy_givesTheLanguagesInTheOrderOfTheContent_andChangesNothing() {
    Map<String, Translation> before = new LinkedHashMap<>(content().translations());
    before.put("fr", published("hue-a-hoi-an", "Hué à Hoi An"));
    Route route = new Route(withTranslations(content(), before), 1, CREATED);
    Map<String, Translation> after = new LinkedHashMap<>(before);
    after.put("fr", published("hue-a-hoi-an-en-voiture", "Hué à Hoi An"));
    after.put("en", published("hue-to-hoi-an-by-car", "Hue to Hoi An"));

    Map<String, String> retired = route.slugsRetiredBy(withTranslations(content(), after));

    assertThat(retired)
        .containsExactly(Map.entry("en", "hue-to-hoi-an"), Map.entry("fr", "hue-a-hoi-an"));
    assertThat(route.slugs())
        .containsExactlyInAnyOrderEntriesOf(Map.of("en", "hue-to-hoi-an", "fr", "hue-a-hoi-an"));
  }

  // ============================================================
  // Helpers
  // ============================================================

  /**
   * Huế → Hội An qua đèo Hải Vân và Lăng Cô, Ẩn, có ảnh bìa: en Đã đăng, vi Nháp chưa có slug, các
   * ngôn ngữ khác trống.
   */
  private static RouteContent content() {
    Map<String, Translation> translations = new LinkedHashMap<>();
    for (String locale : LOCALES) {
      translations.put(locale, blank());
    }
    translations.put("en", published("hue-to-hoi-an", "Hue to Hoi An"));
    translations.put("vi", draft(null, "Huế đến Hội An"));
    return new RouteContent(
        HUE,
        HOI_AN,
        120,
        180,
        prices(1_200_000, 1_500_000),
        false,
        COVER,
        List.of(HAI_VAN, LANG_CO),
        translations);
  }

  private static Map<String, Integer> prices(int seat4, int seat7) {
    Map<String, Integer> prices = new LinkedHashMap<>();
    prices.put("seat-4", seat4);
    prices.put("seat-7", seat7);
    return prices;
  }

  private static RouteContent withPrices(RouteContent c, Map<String, Integer> prices) {
    return new RouteContent(
        c.originPlaceId(),
        c.destinationPlaceId(),
        c.distanceKm(),
        c.durationMinutes(),
        prices,
        c.visible(),
        c.coverImageId(),
        c.stopPlaceIds(),
        c.translations());
  }

  private static RouteContent withStops(RouteContent c, List<UUID> stops) {
    return new RouteContent(
        c.originPlaceId(),
        c.destinationPlaceId(),
        c.distanceKm(),
        c.durationMinutes(),
        c.prices(),
        c.visible(),
        c.coverImageId(),
        stops,
        c.translations());
  }

  private static RouteContent withTranslations(
      RouteContent c, Map<String, Translation> translations) {
    return new RouteContent(
        c.originPlaceId(),
        c.destinationPlaceId(),
        c.distanceKm(),
        c.durationMinutes(),
        c.prices(),
        c.visible(),
        c.coverImageId(),
        c.stopPlaceIds(),
        translations);
  }

  private static Translation published(String slug, String name) {
    return new Translation(
        Status.PUBLISHED,
        slug,
        name,
        name + " | Private car",
        "Private car from Hue to Hoi An.",
        null,
        List.of("Fuel and driver"),
        List.of());
  }

  private static Translation draft(String slug, String name) {
    return new Translation(Status.DRAFT, slug, name, null, null, null, List.of(), List.of());
  }

  private static Translation blank() {
    return new Translation(Status.DRAFT, null, null, null, null, null, List.of(), List.of());
  }
}
