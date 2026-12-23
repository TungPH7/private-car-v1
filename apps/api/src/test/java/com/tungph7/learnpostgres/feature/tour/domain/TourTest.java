package com.tungph7.learnpostgres.feature.tour.domain;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Instant;
import java.time.LocalTime;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.junit.jupiter.api.Test;

import com.tungph7.learnpostgres.feature.route.domain.RouteContent.Translation;
import com.tungph7.learnpostgres.feature.route.domain.RouteTranslation.Status;
import com.tungph7.learnpostgres.feature.tour.domain.TourContent.ItineraryLine;
import com.tungph7.learnpostgres.feature.tour.domain.TourItineraryItem.Kind;

/**
 * Một lần lưu ghi nội dung đã kiểm lên {@link Tour} (NFR15, NFR16; mục "Code của api" của plan
 * PCAR-104): lịch trình bị thay cả bằng dòng có id mới, {@code published_at} là lần đầu bản dịch
 * được đăng, và bản Nháp trống chưa từng đăng không có dòng nào.
 */
class TourTest {

  private static final UUID HUE = UUID.fromString("01970000-0000-7000-8000-0000000000a1");
  private static final UUID DA_NANG = UUID.fromString("01970000-0000-7000-8000-0000000000a2");
  private static final UUID CITADEL = UUID.fromString("01970000-0000-7000-8000-0000000000a3");
  private static final UUID COVER = UUID.fromString("01970000-0000-7000-8000-0000000000b1");

  private static final Instant CREATED = Instant.parse("2026-12-01T03:00:00Z");
  private static final Instant LATER = Instant.parse("2026-12-10T05:30:00Z");

  private static final ItineraryLine AT_THE_CITADEL =
      new ItineraryLine(LocalTime.of(8, 0), CITADEL, Map.of());
  private static final ItineraryLine LUNCH =
      new ItineraryLine(null, null, Map.of("en", "Lunch", "vi", "Ăn trưa"));

  @Test
  void aNewTour_holdsTheContentAndItsPosition() {
    Tour tour = new Tour(content(published("hue-city-tour"), AT_THE_CITADEL, LUNCH), 7, CREATED);

    assertThat(tour.getPosition()).isEqualTo(7);
    assertThat(tour.getStartPlaceId()).isEqualTo(HUE);
    assertThat(tour.getDurationMinutes()).isEqualTo(480);
    assertThat(tour.isVisible()).isTrue();
    assertThat(tour.getCoverImageId()).isEqualTo(COVER);
    assertThat(tour.getPrices()).containsOnly(Map.entry("seat-4", 1_200_000));
    assertThat(tour.getTranslations().get("en").getPublishedAt()).isEqualTo(CREATED);
  }

  @Test
  void aNewTour_holdsEachLineOfTheItineraryAtItsPlace_fromOne() {
    Tour tour = new Tour(content(published("hue-city-tour"), AT_THE_CITADEL, LUNCH), 1, CREATED);

    TourItineraryItem first = tour.getItinerary().getFirst();
    assertThat(first.getPosition()).isEqualTo(1);
    assertThat(first.getKind()).isEqualTo(Kind.PLACE);
    assertThat(first.getPlaceId()).isEqualTo(CITADEL);
    assertThat(first.getTimeOfDay()).isEqualTo(LocalTime.of(8, 0));
    assertThat(first.getTexts()).isEmpty();
    TourItineraryItem second = tour.getItinerary().getLast();
    assertThat(second.getPosition()).isEqualTo(2);
    assertThat(second.getKind()).isEqualTo(Kind.TEXT);
    assertThat(second.getPlaceId()).isNull();
    assertThat(second.getTimeOfDay()).isNull();
    assertThat(second.getTexts())
        .containsOnly(Map.entry("en", "Lunch"), Map.entry("vi", "Ăn trưa"));
  }

  @Test
  void aNewTour_keepsNoRowForABlankDraft() {
    Tour tour = new Tour(content(published("hue-city-tour")), 1, CREATED);

    assertThat(tour.getTranslations()).containsOnlyKeys("en");
  }

  @Test
  void apply_replacesEveryLineOfTheItinerary_evenAnEqualOne_withANewId() {
    Tour tour = new Tour(content(published("hue-city-tour"), AT_THE_CITADEL, LUNCH), 1, CREATED);
    List<TourItineraryItem> before = List.copyOf(tour.getItinerary());

    tour.apply(content(published("hue-city-tour"), LUNCH, AT_THE_CITADEL), LATER);

    assertThat(tour.getItinerary())
        .extracting(TourItineraryItem::getKind)
        .containsExactly(Kind.TEXT, Kind.PLACE);
    assertThat(tour.getItinerary()).doesNotContainAnyElementsOf(before);
  }

  @Test
  void apply_changesTheTourAndDropsAPriceThatWasNotSent() {
    Tour tour = new Tour(content(published("hue-city-tour")), 1, CREATED);

    tour.apply(
        new TourContent(
            DA_NANG,
            300,
            Map.of("seat-7", 1_700_000),
            false,
            null,
            List.of(),
            translations(published("hue-city-tour"))),
        LATER);

    assertThat(tour.getStartPlaceId()).isEqualTo(DA_NANG);
    assertThat(tour.getDurationMinutes()).isEqualTo(300);
    assertThat(tour.isVisible()).isFalse();
    assertThat(tour.getCoverImageId()).isNull();
    assertThat(tour.getPrices()).containsOnly(Map.entry("seat-7", 1_700_000));
    assertThat(tour.getPosition()).isEqualTo(1);
  }

  @Test
  void apply_backToDraftAndPublishedAgain_keepsTheFirstPublication() {
    Tour tour = new Tour(content(published("hue-city-tour")), 1, CREATED);

    tour.apply(content(draft("hue-city-tour")), LATER);
    assertThat(tour.getTranslations().get("en").getPublishedAt()).isEqualTo(CREATED);
    tour.apply(content(published("hue-city-tour")), LATER);

    assertThat(tour.getTranslations().get("en").getPublishedAt()).isEqualTo(CREATED);
  }

  @Test
  void apply_aBlankDraftThatWasNeverPublished_removesItsRow() {
    Tour tour = new Tour(content(draft("hue-city-tour")), 1, CREATED);

    tour.apply(content(blank()), LATER);

    assertThat(tour.getTranslations()).isEmpty();
  }

  @Test
  void slugsRetiredBy_aNewOrClearedSlugOfATranslationPublishedOnce_givesTheSlugItHad() {
    Tour tour = new Tour(content(published("hue-city-tour")), 1, CREATED);

    assertThat(tour.slugsRetiredBy(content(published("hue-in-a-day"))))
        .containsOnly(Map.entry("en", "hue-city-tour"));
    assertThat(tour.slugsRetiredBy(content(blank())))
        .containsOnly(Map.entry("en", "hue-city-tour"));
  }

  @Test
  void slugsRetiredBy_theSameSlug_orTheSlugOfADraftNeverPublished_givesNothing() {
    Tour published = new Tour(content(published("hue-city-tour")), 1, CREATED);
    Tour draft = new Tour(content(draft("hue-city-tour")), 2, CREATED);
    Tour empty = new Tour(content(blank()), 3, CREATED);

    assertThat(published.slugsRetiredBy(content(published("hue-city-tour")))).isEmpty();
    assertThat(draft.slugsRetiredBy(content(published("hue-in-a-day")))).isEmpty();
    assertThat(empty.slugsRetiredBy(content(published("hue-in-a-day")))).isEmpty();
  }

  private static TourContent content(Translation en, ItineraryLine... itinerary) {
    return new TourContent(
        HUE, 480, Map.of("seat-4", 1_200_000), true, COVER, List.of(itinerary), translations(en));
  }

  /** {@code en} như đã cho, {@code vi} Nháp trống. */
  private static Map<String, Translation> translations(Translation en) {
    Map<String, Translation> translations = new LinkedHashMap<>();
    translations.put("en", en);
    translations.put("vi", blank());
    return translations;
  }

  private static Translation published(String slug) {
    return translation(Status.PUBLISHED, slug, "Hue City Tour");
  }

  private static Translation draft(String slug) {
    return translation(Status.DRAFT, slug, "Hue City Tour");
  }

  private static Translation blank() {
    return translation(Status.DRAFT, null, null);
  }

  private static Translation translation(Status status, String slug, String name) {
    return new Translation(status, slug, name, name, name, null, List.of(), List.of());
  }
}
