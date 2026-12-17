package com.tungph7.learnpostgres.feature.place.domain;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

/**
 * Bản dịch của địa điểm là một giá trị: {@link Place} so bản đang lưu với bản của form để biết một
 * lần lưu có đổi gì không, và log không bao giờ in chữ của nó (NFR20).
 */
class PlaceTranslationTest {

  @Test
  void twoTranslationsWithTheSameTexts_areEqual() {
    PlaceTranslation first = new PlaceTranslation("Hue", "Old capital.", "Gate", "60 min", "Wait");
    PlaceTranslation second = new PlaceTranslation("Hue", "Old capital.", "Gate", "60 min", "Wait");

    assertThat(first).isEqualTo(second).hasSameHashCodeAs(second);
    assertThat(first).isEqualTo(first);
  }

  @Test
  void translationsThatDifferInOneText_areNotEqual() {
    PlaceTranslation translation = new PlaceTranslation("Hue", null, null, null, null);

    assertThat(translation)
        .isNotEqualTo(new PlaceTranslation("Huế", null, null, null, null))
        .isNotEqualTo(new PlaceTranslation("Hue", "Old capital.", null, null, null))
        .isNotEqualTo(new PlaceTranslation("Hue", null, "Gate", "60 min", "Wait"))
        .isNotEqualTo(null)
        .isNotEqualTo("Hue");
  }

  @Test
  void toString_tellsWhatTheTranslationHas_withoutItsTexts() {
    PlaceTranslation translation =
        new PlaceTranslation("Secret name", "Secret description", "Gate", "60 min", "Wait");

    assertThat(translation.toString())
        .isEqualTo("PlaceTranslation{hasDescription=true, hasPickup=true}")
        .doesNotContain("Secret");
    assertThat(new PlaceTranslation("Hue", null, null, null, null).toString())
        .isEqualTo("PlaceTranslation{hasDescription=false, hasPickup=false}");
  }
}
