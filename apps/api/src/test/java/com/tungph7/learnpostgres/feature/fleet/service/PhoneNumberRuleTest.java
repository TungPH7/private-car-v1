package com.tungph7.learnpostgres.feature.fleet.service;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.stream.Stream;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.MethodSource;

import com.tungph7.learnpostgres.feature.fleet.service.DriverTextExamples.Example;

/** AC16 và NFR8 của PCAR-154: chữ có dãy số như số điện thoại, và tên có chữ số. */
class PhoneNumberRuleTest {

  static Stream<Example> texts() {
    return DriverTextExamples.read().texts().stream();
  }

  @ParameterizedTest(name = "AC16 {0}")
  @MethodSource("texts")
  void hasPhoneNumber_agreesWithTheExamplesOfBothApps(Example example) {
    assertThat(PhoneNumberRule.hasPhoneNumber(example.text())).isEqualTo(!example.accepted());
  }

  @Test
  @DisplayName("Một chữ rất dài không làm tràn stack hay chạy lâu")
  void hasPhoneNumber_readsAVeryLongText() {
    assertThat(PhoneNumberRule.hasPhoneNumber("1 , ".repeat(100_000))).isFalse();
    assertThat(PhoneNumberRule.hasPhoneNumber("1 ".repeat(100_000))).isTrue();
    assertThat(PhoneNumberRule.hasPhoneNumber("1" + " ".repeat(100_000))).isFalse();
  }

  @Test
  @DisplayName("Chữ số sau khi về NFKC, không phải chữ viết số")
  void hasDigit_looksAtTheTextInNfkc() {
    assertThat(PhoneNumberRule.hasDigit("Demo 7")).isTrue();
    assertThat(PhoneNumberRule.hasDigit("Demo ７")).isTrue();
    assertThat(PhoneNumberRule.hasDigit("Demo²")).isTrue();
    assertThat(PhoneNumberRule.hasDigit("Demo Bảy")).isFalse();
  }
}
