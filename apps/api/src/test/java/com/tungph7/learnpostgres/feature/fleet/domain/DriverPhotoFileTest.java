package com.tungph7.learnpostgres.feature.fleet.domain;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.NullAndEmptySource;
import org.junit.jupiter.params.provider.ValueSource;

/** Tên file của ảnh chân dung: {@code {key}-{small|large}.jpg} (API Contract của plan PCAR-154). */
class DriverPhotoFileTest {

  private static final String PHOTO_KEY = "0a".repeat(16);

  @Test
  void parse_readsTheKeyAndTheSize() {
    assertThat(DriverPhotoFile.parse(PHOTO_KEY + "-small.jpg"))
        .contains(new DriverPhotoFile(PHOTO_KEY, DriverPhotoSize.SMALL));
    assertThat(DriverPhotoFile.parse(PHOTO_KEY + "-large.jpg"))
        .contains(new DriverPhotoFile(PHOTO_KEY, DriverPhotoSize.LARGE));
  }

  @Test
  void name_isTheNameThatParseReads() {
    assertThat(new DriverPhotoFile(PHOTO_KEY, DriverPhotoSize.LARGE).name())
        .isEqualTo(PHOTO_KEY + "-large.jpg");
  }

  @ParameterizedTest
  @NullAndEmptySource
  @ValueSource(
      strings = {
        "0a0a0a0a0a0a0a0a0a0a0a0a0a0a0a0a.jpg",
        "0a0a0a0a0a0a0a0a0a0a0a0a0a0a0a0a-medium.jpg",
        "0a0a0a0a0a0a0a0a0a0a0a0a0a0a0a0a-SMALL.jpg",
        "0a0a0a0a0a0a0a0a0a0a0a0a0a0a0a0a-small.png",
        "0a0a0a0a0a0a0a0a0a0a0a0a0a0a0a0a-small.jpg.jpg",
        "0a0a0a0a0a0a0a0a0a0a0a0a0a0a0a0a-small.jpg\n",
        "0A0A0A0A0A0A0A0A0A0A0A0A0A0A0A0A-small.jpg",
        "0a0a0a0a0a0a0a0a0a0a0a0a0a0a0a0-small.jpg",
        "0a0a0a0a0a0a0a0a0a0a0a0a0a0a0a0a0-small.jpg",
        "../0a0a0a0a0a0a0a0a0a0a0a0a0a0a0a0a-small.jpg",
        "-small.jpg"
      })
  void parse_anythingElse_isEmpty(String file) {
    assertThat(DriverPhotoFile.parse(file)).isEmpty();
  }
}
