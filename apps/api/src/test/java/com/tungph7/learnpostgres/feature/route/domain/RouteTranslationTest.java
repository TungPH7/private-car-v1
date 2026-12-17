package com.tungph7.learnpostgres.feature.route.domain;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Instant;
import java.util.List;

import org.junit.jupiter.api.Test;

import com.tungph7.learnpostgres.feature.route.domain.RouteContent.Translation;
import com.tungph7.learnpostgres.feature.route.domain.RouteTranslation.Status;

/**
 * Bản dịch của tuyến là một giá trị: {@link Route} so bản đang lưu với bản của form để chỉ ghi ngôn
 * ngữ đổi, và log không bao giờ in chữ của nó (NFR20).
 */
class RouteTranslationTest {

  private static final Instant PUBLISHED_AT = Instant.parse("2026-12-01T03:00:00Z");

  @Test
  void twoTranslationsWithTheSameContent_areEqual() {
    RouteTranslation first = new RouteTranslation(published(), PUBLISHED_AT);
    RouteTranslation second = new RouteTranslation(published(), PUBLISHED_AT);

    assertThat(first).isEqualTo(second).hasSameHashCodeAs(second);
    assertThat(first).isEqualTo(first);
  }

  @Test
  void translationsThatDifferInOneField_areNotEqual() {
    RouteTranslation translation = new RouteTranslation(published(), PUBLISHED_AT);

    assertThat(translation)
        .isNotEqualTo(new RouteTranslation(published(), Instant.parse("2026-12-02T03:00:00Z")))
        .isNotEqualTo(new RouteTranslation(published(), null))
        .isNotEqualTo(
            new RouteTranslation(
                new Translation(
                    Status.DRAFT,
                    "hue-to-hoi-an",
                    "Hue to Hoi An",
                    "Hue to Hoi An",
                    "By car.",
                    "Intro.",
                    List.of("Fuel"),
                    List.of("Tickets")),
                PUBLISHED_AT))
        .isNotEqualTo(
            new RouteTranslation(
                new Translation(
                    Status.PUBLISHED,
                    "hue-to-hoi-an",
                    "Hue to Hoi An",
                    "Hue to Hoi An",
                    "By car.",
                    "Intro.",
                    List.of("Fuel", "Driver"),
                    List.of("Tickets")),
                PUBLISHED_AT))
        .isNotEqualTo(null)
        .isNotEqualTo("hue-to-hoi-an");
  }

  @Test
  void aDraftWithNothingInItThatWasNeverPublished_isBlank() {
    Translation nothing =
        new Translation(Status.DRAFT, null, null, null, null, null, List.of(), List.of());

    assertThat(new RouteTranslation(nothing, null).isBlank()).isTrue();
    assertThat(new RouteTranslation(nothing, PUBLISHED_AT).isBlank()).isFalse();
    assertThat(
            new RouteTranslation(
                    new Translation(
                        Status.DRAFT, null, null, null, null, null, List.of("Fuel"), List.of()),
                    null)
                .isBlank())
        .isFalse();
    assertThat(
            new RouteTranslation(
                    new Translation(
                        Status.DRAFT, null, null, null, null, "Intro.", List.of(), List.of()),
                    null)
                .isBlank())
        .isFalse();
  }

  @Test
  void getters_giveTheContent() {
    RouteTranslation translation = new RouteTranslation(published(), PUBLISHED_AT);

    assertThat(translation.getStatus()).isEqualTo(Status.PUBLISHED);
    assertThat(translation.getPublishedAt()).isEqualTo(PUBLISHED_AT);
    assertThat(translation.getSlug()).isEqualTo("hue-to-hoi-an");
    assertThat(translation.getName()).isEqualTo("Hue to Hoi An");
    assertThat(translation.getSeoTitle()).isEqualTo("Hue to Hoi An");
    assertThat(translation.getSeoDescription()).isEqualTo("By car.");
    assertThat(translation.getIntro()).isEqualTo("Intro.");
    assertThat(translation.getIncluded()).containsExactly("Fuel");
    assertThat(translation.getExcluded()).containsExactly("Tickets");
  }

  @Test
  void toString_tellsTheStatus_withoutTheTexts() {
    RouteTranslation translation = new RouteTranslation(published(), PUBLISHED_AT);

    assertThat(translation.toString())
        .isEqualTo("RouteTranslation{status=PUBLISHED, hasSlug=true, publishedOnce=true}")
        .doesNotContain("Hue");
  }

  private static Translation published() {
    return new Translation(
        Status.PUBLISHED,
        "hue-to-hoi-an",
        "Hue to Hoi An",
        "Hue to Hoi An",
        "By car.",
        "Intro.",
        List.of("Fuel"),
        List.of("Tickets"));
  }
}
