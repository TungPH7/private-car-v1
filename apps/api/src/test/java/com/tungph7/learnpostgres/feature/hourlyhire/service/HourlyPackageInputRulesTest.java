package com.tungph7.learnpostgres.feature.hourlyhire.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.catchThrowableOfType;

import java.math.BigDecimal;
import java.util.Arrays;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Stream;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.MethodSource;
import org.junit.jupiter.params.provider.ValueSource;

import com.tungph7.learnpostgres.common.error.BadRequestException;
import com.tungph7.learnpostgres.common.error.ErrorCode;
import com.tungph7.learnpostgres.feature.hourlyhire.domain.HourlyPackageContent;
import com.tungph7.learnpostgres.feature.hourlyhire.domain.HourlyPackageContent.Price;
import com.tungph7.learnpostgres.feature.hourlyhire.dto.HourlyPackageSetInput;
import com.tungph7.learnpostgres.feature.hourlyhire.dto.HourlyPackageSetInput.HourlyPackageInput;
import com.tungph7.learnpostgres.feature.hourlyhire.dto.HourlyPackageSetInput.HourlyPackagePriceInput;

/**
 * Luật của một lần lưu bảng gói ở api (API Contract "Gói thuê theo giờ của admin" của plan
 * PCAR-104; AC19, NFR9), dù admin đã kiểm. Lỗi là 400 {@code VALIDATION_FAILED} với một mục {@code
 * errors[]} cho mỗi ô sai, {@code field} theo đường dẫn của request.
 */
class HourlyPackageInputRulesTest {

  private static final List<String> VEHICLE_TYPES = List.of("seat-4", "seat-7");

  // ============================================================
  // Bảng hợp lệ
  // ============================================================

  @Test
  void check_validPackages_givesTheirContentInTheOrderSent() {
    HourlyPackageInput eightHours = onePackage("8", "100", price("seat-4", "1300000", null, null));
    HourlyPackageInput fourHours =
        onePackage(
            "4",
            "50",
            price("seat-4", "800000", "150000", "8000"),
            price("seat-7", "1000000", "200000", "10000"));

    assertThat(check(eightHours, fourHours))
        .containsExactly(
            new HourlyPackageContent(8, 100, List.of(new Price("seat-4", 1_300_000, null, null))),
            new HourlyPackageContent(
                4,
                50,
                List.of(
                    new Price("seat-4", 800_000, 150_000, 8_000),
                    new Price("seat-7", 1_000_000, 200_000, 10_000))));
  }

  @Test
  void check_noPackage_isAllowed() {
    assertThat(check()).isEmpty();
  }

  @ParameterizedTest(name = "{0} hours, {1} km and {2} VND are allowed")
  @MethodSource("limits")
  void check_theLimits_areAllowed(String hours, String km, String vnd) {
    HourlyPackageContent content =
        check(onePackage(hours, km, price("seat-4", vnd, vnd, vnd))).getFirst();

    int whole = new BigDecimal(vnd).intValueExact();
    assertThat(content)
        .isEqualTo(
            new HourlyPackageContent(
                new BigDecimal(hours).intValueExact(),
                new BigDecimal(km).intValueExact(),
                List.of(new Price("seat-4", whole, whole, whole))));
  }

  static Stream<Arguments> limits() {
    return Stream.of(
        Arguments.of("1", "1", "1000"),
        Arguments.of("24", "1000", "100000000"),
        Arguments.of("4.0", "50.0", "800000.0"));
  }

  @Test
  void check_aVehicleTypeWithThreeBlankPrices_isLeftOut() {
    HourlyPackageContent content =
        check(
                onePackage(
                    "4",
                    "50",
                    price("seat-4", null, null, null),
                    price("seat-7", "1000000", null, null)))
            .getFirst();

    assertThat(content.prices()).containsExactly(new Price("seat-7", 1_000_000, null, null));
  }

  @Test
  void check_thirtyPackages_isAllowed() {
    assertThat(check(copies(30))).hasSize(30);
  }

  // ============================================================
  // AC19: số giờ, km, giá
  // ============================================================

  @ParameterizedTest(name = "AC19 hours of {0} fails at packages[1].hours")
  @ValueSource(strings = {"0", "25", "-1", "4.5", "1E+30"})
  void check_hoursOutOfRange_failsAtTheHours(String hours) {
    assertThat(errors(valid(), onePackage(hours, "50", price("seat-4", "800000", null, null))))
        .containsExactly(
            error(
                "packages[1].hours", new BigDecimal(hours), "must be a whole number from 1 to 24"));
  }

  @ParameterizedTest(name = "AC19 a km limit of {0} fails at packages[0].kmLimit")
  @ValueSource(strings = {"0", "1001", "50.5"})
  void check_kmLimitOutOfRange_failsAtTheKmLimit(String km) {
    assertThat(errors(onePackage("4", km, price("seat-4", "800000", null, null))))
        .containsExactly(
            error(
                "packages[0].kmLimit",
                new BigDecimal(km),
                "must be a whole number from 1 to 1000"));
  }

  @ParameterizedTest(name = "AC19 a price of {0} fails at its own field")
  @ValueSource(strings = {"0", "999", "100000001", "1000.5"})
  void check_aPriceOutOfRange_failsAtThatPrice(String wrong) {
    HourlyPackagePriceInput right = price("seat-4", "800000", null, null);

    assertThat(fields(onePackage("4", "50", price("seat-4", wrong, null, null))))
        .containsExactly("packages[0].prices[0].vnd");
    assertThat(fields(onePackage("4", "50", right, price("seat-7", "1000000", wrong, null))))
        .containsExactly("packages[0].prices[1].extraHourVnd");
    assertThat(errors(onePackage("4", "50", right, price("seat-7", "1000000", null, wrong))))
        .containsExactly(
            error(
                "packages[0].prices[1].extraKmVnd",
                new BigDecimal(wrong),
                "must be a whole number from 1000 to 100000000"));
  }

  // ============================================================
  // AC19: ít nhất một giá trọn gói; giá vượt cần giá trọn gói
  // ============================================================

  @Test
  void check_aPackageWithoutAnyPrice_failsAtItsPrices() {
    assertThat(errors(valid(), onePackage("4", "50")))
        .containsExactly(error("packages[1].prices", null, "must have at least one package price"));
    assertThat(fields(onePackage("4", "50", price("seat-4", null, null, null))))
        .containsExactly("packages[0].prices");
  }

  @Test
  void check_anExtraPriceWithoutThePackagePrice_failsAtThePackagePrice() {
    HourlyPackagePriceInput right = price("seat-4", "800000", null, null);
    Map<?, ?> error =
        error("packages[0].prices[1].vnd", null, "must not be null when there is an extra price");

    assertThat(errors(onePackage("4", "50", right, price("seat-7", null, "200000", null))))
        .containsExactly(error);
    assertThat(errors(onePackage("4", "50", right, price("seat-7", null, null, "10000"))))
        .containsExactly(error);
  }

  @Test
  void check_onlyAnExtraPrice_isOneErrorAtThePackagePrice() {
    assertThat(fields(onePackage("4", "50", price("seat-4", null, "150000", "8000"))))
        .containsExactly("packages[0].prices[0].vnd");
  }

  // ============================================================
  // Loại xe, số gói, ô thiếu
  // ============================================================

  @Test
  void check_aVehicleTypeTwice_failsAtTheSecondOne() {
    HourlyPackagePriceInput price = price("seat-4", "800000", null, null);

    assertThat(errors(onePackage("4", "50", price, price)))
        .containsExactly(error("packages[0].prices[1].vehicleType", "seat-4", "must appear once"));
  }

  @Test
  void check_anUnknownOrMissingVehicleType_failsAtTheVehicleType() {
    assertThat(errors(onePackage("4", "50", price("bus", "800000", null, null))))
        .containsExactly(
            error("packages[0].prices[0].vehicleType", "bus", "must be one of [seat-4, seat-7]"));
    assertThat(errors(onePackage("4", "50", price(null, "800000", null, null))))
        .containsExactly(error("packages[0].prices[0].vehicleType", null, "must not be null"));
  }

  @Test
  void check_thirtyOnePackages_failsAtThePackages() {
    assertThat(errors(copies(31)))
        .containsExactly(error("packages", 31, "must have at most 30 packages"));
  }

  @Test
  void check_missingFields_failAtEachOfThem() {
    assertThat(errorsOf(new HourlyPackageSetInput(null, null)))
        .extracting(error -> (String) error.get("field"))
        .containsExactly("packages", "version");
    assertThat(fields((HourlyPackageInput) null)).containsExactly("packages[0]");
    assertThat(fields(new HourlyPackageInput(null, null, null)))
        .containsExactly("packages[0].hours", "packages[0].kmLimit", "packages[0].prices");
    assertThat(fields(onePackage("4", "50", (HourlyPackagePriceInput) null)))
        .containsExactly("packages[0].prices[0]");
  }

  @Test
  void check_manyWrongFields_reportsThemAllInTheOrderOfTheForm() {
    assertThat(
            fields(
                onePackage("0", "50", price("seat-4", "1", "150000", "8000")),
                onePackage("4", "0", price("seat-7", null, null, "10000"))))
        .containsExactly(
            "packages[0].hours",
            "packages[0].prices[0].vnd",
            "packages[1].kmLimit",
            "packages[1].prices[0].vnd");
  }

  // ============================================================
  // Helpers
  // ============================================================

  private static HourlyPackageInput valid() {
    return onePackage("8", "100", price("seat-4", "1300000", null, null));
  }

  private static HourlyPackageInput[] copies(int count) {
    return Collections.nCopies(count, valid()).toArray(HourlyPackageInput[]::new);
  }

  private static HourlyPackageInput onePackage(
      String hours, String km, HourlyPackagePriceInput... prices) {
    return new HourlyPackageInput(number(hours), number(km), Arrays.asList(prices));
  }

  private static HourlyPackagePriceInput price(
      String vehicleType, String vnd, String extraHourVnd, String extraKmVnd) {
    return new HourlyPackagePriceInput(
        vehicleType, number(vnd), number(extraHourVnd), number(extraKmVnd));
  }

  private static BigDecimal number(String value) {
    return value == null ? null : new BigDecimal(value);
  }

  private static List<HourlyPackageContent> check(HourlyPackageInput... packages) {
    return HourlyPackageInputRules.check(
        new HourlyPackageSetInput(Arrays.asList(packages), 0L), VEHICLE_TYPES);
  }

  private static List<String> fields(HourlyPackageInput... packages) {
    return errors(packages).stream().map(error -> (String) error.get("field")).toList();
  }

  private static List<Map<?, ?>> errors(HourlyPackageInput... packages) {
    return errorsOf(new HourlyPackageSetInput(Arrays.asList(packages), 0L));
  }

  private static List<Map<?, ?>> errorsOf(HourlyPackageSetInput input) {
    BadRequestException e =
        catchThrowableOfType(
            BadRequestException.class, () -> HourlyPackageInputRules.check(input, VEHICLE_TYPES));
    assertThat(e).isNotNull();
    assertThat(e.getCode()).isEqualTo(ErrorCode.VALIDATION_FAILED);
    return ((List<?>) e.getProperties().get("errors"))
        .stream().<Map<?, ?>>map(error -> (Map<?, ?>) error).toList();
  }

  private static Map<?, ?> error(String field, Object rejectedValue, String message) {
    Map<String, Object> error = new LinkedHashMap<>();
    error.put("field", field);
    error.put("rejectedValue", rejectedValue);
    error.put("message", message);
    return error;
  }
}
