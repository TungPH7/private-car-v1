package com.tungph7.learnpostgres.infrastructure.media;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.HashSet;
import java.util.Set;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.NullAndEmptySource;
import org.junit.jupiter.params.provider.ValueSource;

class MediaKeysTest {

  private static final String IMAGE_HEX = "0123456789abcdef0123456789abcdef";

  @Test
  void newKey_is32LowercaseHexCharacters() {
    assertThat(MediaKeys.newKey()).matches("^[0-9a-f]{32}$");
  }

  @Test
  void newKey_givesADifferentKeyEachTime() {
    Set<String> keys = new HashSet<>();
    for (int i = 0; i < 1000; i++) {
      keys.add(MediaKeys.newKey());
    }

    assertThat(keys).hasSize(1000);
  }

  @Test
  void requireValid_with32LowercaseHexCharacters_returnsTheKey() {
    assertThat(MediaKeys.requireValid(IMAGE_HEX)).isEqualTo(IMAGE_HEX);
  }

  @ParameterizedTest
  @NullAndEmptySource
  @ValueSource(
      strings = {
        "../x",
        "../0123456789abcdef0123456789abcd",
        "0123456789ABCDEF0123456789ABCDEF",
        "0123456789abcdef0123456789abcde",
        "0123456789abcdef0123456789abcdef0",
        "0123456789abcdef0123456789abcdeg",
        "0123456789abcdef0123456789abcdef.jpg",
        "0123456789abcdef0123456789abcdef\n",
        " 0123456789abcdef0123456789abcdef",
        "0123456789abcdef/123456789abcdef",
        "0123456789abcdef\\123456789abcdef",
        "０123456789abcdef0123456789abcdef"
      })
  void requireValid_withAnyOtherString_throwsWithoutEchoingIt(String key) {
    assertThat(MediaKeys.isValid(key)).isFalse();
    assertThatThrownBy(() -> MediaKeys.requireValid(key))
        .isInstanceOf(IllegalArgumentException.class)
        .hasMessage("A media key is 32 lowercase hex characters");
  }

  @Test
  void objectName_isTheKeyUnderImagesWithJpgExtension() {
    assertThat(MediaKeys.objectName(IMAGE_HEX)).isEqualTo("images/" + IMAGE_HEX + ".jpg");
  }

  @Test
  void objectName_withInvalidKey_throws() {
    assertThatThrownBy(() -> MediaKeys.objectName("../x"))
        .isInstanceOf(IllegalArgumentException.class);
  }

  @Test
  void keyOfObjectName_withObjectOfAValidKey_returnsTheKey() {
    assertThat(MediaKeys.keyOfObjectName("images/" + IMAGE_HEX + ".jpg")).contains(IMAGE_HEX);
  }

  @ParameterizedTest
  @ValueSource(
      strings = {
        "images/0123456789ABCDEF0123456789ABCDEF.jpg",
        "images/0123456789abcdef0123456789abcdef.png",
        "images/0123456789abcdef0123456789abcdef",
        "other/0123456789abcdef0123456789abcdef.jpg",
        "images/sub/0123456789abcdef0123456789abcdef.jpg",
        "images/",
        "0123456789abcdef0123456789abcdef.jpg"
      })
  void keyOfObjectName_withAnyOtherName_isEmpty(String objectName) {
    assertThat(MediaKeys.keyOfObjectName(objectName)).isEmpty();
  }

  @ParameterizedTest
  @ValueSource(strings = {"", "0", "ab", "0123456789abcdef0123456789abcdef"})
  void requireValidPrefix_withUpTo32LowercaseHexCharacters_returnsThePrefix(String prefix) {
    assertThat(MediaKeys.requireValidPrefix(prefix)).isEqualTo(prefix);
  }

  @ParameterizedTest
  @ValueSource(strings = {"../", "AB", "images/", "0123456789abcdef0123456789abcdef0", "a*"})
  void requireValidPrefix_withAnyOtherString_throws(String prefix) {
    assertThatThrownBy(() -> MediaKeys.requireValidPrefix(prefix))
        .isInstanceOf(IllegalArgumentException.class)
        .hasMessage("A media key prefix is up to 32 lowercase hex characters");
  }

  @Test
  void requireValidPrefix_withNull_throws() {
    assertThatThrownBy(() -> MediaKeys.requireValidPrefix(null))
        .isInstanceOf(IllegalArgumentException.class);
  }
}
