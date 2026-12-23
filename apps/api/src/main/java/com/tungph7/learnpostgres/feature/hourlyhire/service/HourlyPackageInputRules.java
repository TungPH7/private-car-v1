package com.tungph7.learnpostgres.feature.hourlyhire.service;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

import com.tungph7.learnpostgres.common.error.BadRequestException;
import com.tungph7.learnpostgres.common.error.ErrorCode;
import com.tungph7.learnpostgres.feature.hourlyhire.domain.HourlyPackageContent;
import com.tungph7.learnpostgres.feature.hourlyhire.domain.HourlyPackageContent.Price;
import com.tungph7.learnpostgres.feature.hourlyhire.dto.HourlyPackageSetInput;
import com.tungph7.learnpostgres.feature.hourlyhire.dto.HourlyPackageSetInput.HourlyPackageInput;
import com.tungph7.learnpostgres.feature.hourlyhire.dto.HourlyPackageSetInput.HourlyPackagePriceInput;
import com.tungph7.learnpostgres.feature.route.service.RouteInputRules;
import com.tungph7.learnpostgres.feature.route.service.RouteInputRules.Errors;

/**
 * Luật của một lần lưu bảng gói thuê theo giờ ở api (API Contract "Gói thuê theo giờ của admin" của
 * plan PCAR-104; AC19, NFR9), dù admin đã kiểm:
 *
 * <ul>
 *   <li>tối đa 30 gói; không gói nào cũng được, vì gói nào cũng xóa được;
 *   <li>số giờ là số nguyên 1–24, giới hạn km 1–1.000;
 *   <li>mỗi giá là số nguyên 1.000–100.000.000 ₫; mỗi loại xe của {@code app.vehicle_types} tối đa
 *       một lần trong một gói;
 *   <li>mỗi gói có ít nhất một giá trọn gói (lỗi ở {@code packages[i].prices});
 *   <li>giá vượt cần giá trọn gói của cùng loại xe (lỗi ở {@code packages[i].prices[j].vnd}); loại
 *       xe mà cả ba giá trống thì như không gửi.
 * </ul>
 *
 * <p>Mọi ô sai được báo trong một lần, theo thứ tự của form. Quá 30 gói thì chỉ báo lỗi đó: không
 * kiểm một danh sách dài bao nhiêu cũng được.
 */
final class HourlyPackageInputRules {

  static final int MAX_PACKAGES = 30;
  static final int MIN_HOURS = 1;
  static final int MAX_HOURS = 24;
  static final int MIN_KM_LIMIT = 1;
  static final int MAX_KM_LIMIT = 1000;
  static final int MIN_PRICE_VND = 1_000;
  static final int MAX_PRICE_VND = 100_000_000;

  private static final String NOT_NULL = "must not be null";

  private HourlyPackageInputRules() {}

  /**
   * @param vehicleTypes mã của {@code app.vehicle_types}
   * @return các gói theo thứ tự của request
   * @throws BadRequestException {@link ErrorCode#VALIDATION_FAILED} với mọi ô sai
   */
  static List<HourlyPackageContent> check(HourlyPackageSetInput input, List<String> vehicleTypes) {
    Errors errors = new Errors();
    List<HourlyPackageContent> packages = packages(input.packages(), vehicleTypes, errors);
    if (input.version() == null) {
      errors.add("version", null, NOT_NULL);
    }
    errors.throwIfAny();
    return packages;
  }

  private static List<HourlyPackageContent> packages(
      List<HourlyPackageInput> sent, List<String> vehicleTypes, Errors errors) {
    if (sent == null) {
      errors.add("packages", null, NOT_NULL);
      return List.of();
    }
    if (sent.size() > MAX_PACKAGES) {
      errors.add("packages", sent.size(), "must have at most %d packages".formatted(MAX_PACKAGES));
      return List.of();
    }
    List<HourlyPackageContent> packages = new ArrayList<>();
    for (int i = 0; i < sent.size(); i++) {
      String path = "packages[" + i + "]";
      HourlyPackageInput one = sent.get(i);
      if (one == null) {
        errors.add(path, null, NOT_NULL);
        continue;
      }
      Integer hours =
          RouteInputRules.whole(path + ".hours", one.hours(), MIN_HOURS, MAX_HOURS, errors);
      Integer kmLimit =
          RouteInputRules.whole(
              path + ".kmLimit", one.kmLimit(), MIN_KM_LIMIT, MAX_KM_LIMIT, errors);
      List<Price> prices = prices(path + ".prices", one.prices(), vehicleTypes, errors);
      if (!errors.any()) {
        packages.add(new HourlyPackageContent(hours, kmLimit, prices));
      }
    }
    return packages;
  }

  private static List<Price> prices(
      String field, List<HourlyPackagePriceInput> sent, List<String> vehicleTypes, Errors errors) {
    if (sent == null) {
      errors.add(field, null, NOT_NULL);
      return List.of();
    }
    if (sent.stream().allMatch(price -> price != null && isBlank(price))) {
      errors.add(field, null, "must have at least one package price");
    }
    List<Price> prices = new ArrayList<>();
    Set<String> seen = new HashSet<>();
    for (int i = 0; i < sent.size(); i++) {
      String path = field + "[" + i + "]";
      HourlyPackagePriceInput price = sent.get(i);
      if (price == null) {
        errors.add(path, null, NOT_NULL);
        continue;
      }
      checkVehicleType(path + ".vehicleType", price.vehicleType(), vehicleTypes, seen, errors);
      if (isBlank(price)) {
        continue;
      }
      Integer vnd = price(path + ".vnd", price.vnd(), errors);
      if (price.vnd() == null) {
        errors.add(path + ".vnd", null, "must not be null when there is an extra price");
      }
      Integer extraHour = price(path + ".extraHourVnd", price.extraHourVnd(), errors);
      Integer extraKm = price(path + ".extraKmVnd", price.extraKmVnd(), errors);
      if (!errors.any()) {
        prices.add(new Price(price.vehicleType(), vnd, extraHour, extraKm));
      }
    }
    return prices;
  }

  /** Cả ba giá trống: loại xe này không có giá ở gói này. */
  private static boolean isBlank(HourlyPackagePriceInput price) {
    return price.vnd() == null && price.extraHourVnd() == null && price.extraKmVnd() == null;
  }

  /**
   * @param seen loại xe của các dòng trước trong cùng gói, thêm loại xe này
   */
  private static void checkVehicleType(
      String field, String type, List<String> vehicleTypes, Set<String> seen, Errors errors) {
    if (type == null) {
      errors.add(field, null, NOT_NULL);
    } else if (!vehicleTypes.contains(type)) {
      errors.add(field, type, "must be one of " + vehicleTypes);
    } else if (!seen.add(type)) {
      errors.add(field, type, "must appear once");
    }
  }

  /** Một giá, trống được; {@code null} khi trống hay sai. */
  private static Integer price(String field, BigDecimal value, Errors errors) {
    return value == null
        ? null
        : RouteInputRules.whole(field, value, MIN_PRICE_VND, MAX_PRICE_VND, errors);
  }
}
