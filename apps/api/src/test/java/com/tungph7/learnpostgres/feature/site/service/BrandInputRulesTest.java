package com.tungph7.learnpostgres.feature.site.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.catchThrowableOfType;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Map;
import java.util.stream.Stream;
import java.util.stream.StreamSupport;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.MethodSource;
import org.junit.jupiter.params.provider.NullSource;
import org.junit.jupiter.params.provider.ValueSource;

import com.tungph7.learnpostgres.common.error.BadRequestException;
import com.tungph7.learnpostgres.common.error.ErrorCode;
import com.tungph7.learnpostgres.feature.site.dto.UpdateBrandInput;
import com.tungph7.learnpostgres.feature.site.service.BrandInputRules.Brand;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/**
 * Luật của một lần lưu thương hiệu (API Contract "Thương hiệu của admin" của plan PCAR-152; AC26,
 * NFR7, NFR9), dù admin đã kiểm. Email dùng cùng bộ ví dụ với web, nên api không nhận email nào mà
 * web bỏ.
 */
class BrandInputRulesTest {

  /** Maven chạy test ở {@code apps/api}. */
  private static final Path EXAMPLES =
      Path.of("..", "..", "e2e", "contract", "contact-examples.json");

  private static final String NAME = "Night Lantern";
  private static final String EMAIL = "hello@lanterndrivers.test";

  @Test
  @DisplayName("Bỏ khoảng trắng đầu và cuối của tên và email, giữ nguyên phần giữa")
  void check_stripsTheEndsOfBothFields() {
    assertThat(check(" \u00a0Night  Lantern\u3000\n", "\t" + EMAIL + " "))
        .isEqualTo(new Brand("Night  Lantern", EMAIL));
  }

  @ParameterizedTest
  @NullSource
  @ValueSource(strings = {"", "  ", "\n"})
  @DisplayName("AC26: để trống email là không có email")
  void check_aBlankEmail_isNoEmail(String email) {
    assertThat(check(NAME, email)).isEqualTo(new Brand(NAME, null));
  }

  @Test
  @DisplayName("AC26: tên đúng 60 ký tự và email đúng 254 ký tự thì được")
  void check_theLongestFields_areAllowed() {
    String name = "a".repeat(60);
    String email = "a".repeat(248) + "@b.com";

    assertThat(email).hasSize(254);
    assertThat(check(name, email)).isEqualTo(new Brand(name, email));
  }

  @ParameterizedTest
  @NullSource
  @ValueSource(strings = {"", "   ", "\u00a0", "\ufeff", "\u200b", "\u3000\t"})
  @DisplayName("AC26: tên trống, kể cả khi chỉ có ký tự không thấy được, là lỗi ở brandName")
  void check_aBlankName_failsAtTheName(String name) {
    expectErrors(name, EMAIL, Map.entry("brandName", "must not be blank"));
  }

  @Test
  @DisplayName("AC26: tên 61 ký tự là lỗi ở brandName")
  void check_aNameOf61Characters_failsAtTheName() {
    expectErrors("a".repeat(61), EMAIL, Map.entry("brandName", "must be at most 60 characters"));
  }

  @Test
  @DisplayName("Độ dài tên đếm như web: web bỏ cả cài đặt site khi tên quá 60 đơn vị UTF-16")
  void check_countsTheNameLikeTheWeb() {
    assertThat(check("🚗".repeat(30), null).name()).isEqualTo("🚗".repeat(30));

    expectErrors("🚗".repeat(31), null, Map.entry("brandName", "must be at most 60 characters"));
  }

  @ParameterizedTest
  @ValueSource(strings = {"Night\nLantern", "Night\u0000Lantern", "Night\u0085Lantern"})
  @DisplayName("Tên là một dòng chữ: ký tự điều khiển là lỗi ở brandName")
  void check_aNameWithAControlCharacter_failsAtTheName(String name) {
    expectErrors(name, EMAIL, Map.entry("brandName", "must be one line of text"));
  }

  static Stream<Arguments> emails() throws Exception {
    JsonNode emails = JsonMapper.shared().readTree(Files.readString(EXAMPLES)).get("emails");
    return StreamSupport.stream(emails.spliterator(), false)
        .map(
            email -> Arguments.of(email.get("value").asString(), email.get("accepted").asBoolean()))
        // Ô email trống hợp lệ ở form này: thương hiệu không có email.
        .filter(example -> !example.get()[0].equals(""));
  }

  @ParameterizedTest(name = "AC26 {0}: accepted {1}")
  @MethodSource("emails")
  @DisplayName("NFR9: api nhận đúng những email mà web nhận")
  void check_takesTheEmailsOfTheSharedExamples(String email, boolean accepted) {
    if (accepted) {
      assertThat(check(NAME, email).email()).isEqualTo(email);
    } else {
      expectErrors(NAME, email, Map.entry("email", "must be one email address"));
    }
  }

  @ParameterizedTest
  @ValueSource(
      strings = {
        "hello&x@lanterndrivers.test",
        "a;b@lanterndrivers.test",
        "a@b@lanterndrivers.test",
        "hello@lanterndrivers.test#x",
        "\"hello\"@lanterndrivers.test",
        "hello\\@lanterndrivers.test",
        "hel\u00a0lo@lanterndrivers.test",
        "hello@lantern\u3000drivers.test",
        "hello@lantern\ndrivers.test",
        "hello@lantern\u0000drivers.test",
        "hello@lantern\u200bdrivers.test"
      })
  @DisplayName("NFR9: email có khoảng trắng hay ký tự thêm được gì vào mailto: là lỗi ở email")
  void check_anEmailThatIsNotOneAddress_failsAtTheEmail(String email) {
    expectErrors(NAME, email, Map.entry("email", "must be one email address"));
  }

  @Test
  @DisplayName("NFR7: email 255 ký tự là lỗi ở email")
  void check_anEmailOf255Characters_failsAtTheEmail() {
    expectErrors(
        NAME, "a".repeat(249) + "@b.com", Map.entry("email", "must be at most 254 characters"));
  }

  @Test
  @DisplayName("AC26: mọi ô sai được báo trong một lần, theo thứ tự của form")
  void check_reportsEveryWrongFieldAtOnce() {
    BadRequestException refused =
        catchThrowableOfType(
            BadRequestException.class,
            () -> BrandInputRules.check(new UpdateBrandInput(null, "hello", null)));

    assertThat(errorsOf(refused))
        .extracting(error -> (String) error.get("field"))
        .containsExactly("brandName", "email", "version");
  }

  private static Brand check(String name, String email) {
    return BrandInputRules.check(new UpdateBrandInput(name, email, 0L));
  }

  @SafeVarargs
  private static void expectErrors(
      String name, String email, Map.Entry<String, String>... expected) {
    BadRequestException refused =
        catchThrowableOfType(BadRequestException.class, () -> check(name, email));

    assertThat(refused).isNotNull();
    assertThat(refused.getCode()).isEqualTo(ErrorCode.VALIDATION_FAILED);
    assertThat(errorsOf(refused))
        .extracting(error -> Map.entry((String) error.get("field"), (String) error.get("message")))
        .containsExactly(expected);
  }

  private static Stream<Map<?, ?>> errorsOf(BadRequestException refused) {
    return ((List<?>) refused.getProperties().get("errors"))
        .stream().map(error -> (Map<?, ?>) error);
  }
}
