package com.tungph7.learnpostgres.feature.fleet.service;

import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.regex.Pattern;

import com.tungph7.learnpostgres.feature.fleet.dto.UpdateVehicleTypeInput;
import com.tungph7.learnpostgres.feature.route.service.RouteInputRules;
import com.tungph7.learnpostgres.feature.route.service.RouteInputRules.Errors;

/**
 * Luật của một lần lưu loại xe ở api (API Contract "Loại xe của admin" của plan PCAR-154; AC13,
 * NFR7), dù admin đã kiểm:
 *
 * <ul>
 *   <li>mẫu xe tiếng Anh phải có; ngôn ngữ khác được để trống. Mỗi mẫu xe là một dòng chữ thuần,
 *       tối đa 120 ký tự, đã bỏ khoảng trắng đầu và cuối;
 *   <li>mọi ngôn ngữ của {@code app.locales} có mặt trong {@code models}: thiếu một ngôn ngữ là
 *       lỗi, không phải bỏ mẫu xe của nó;
 *   <li>số vali lớn và số túi nhỏ là số nguyên 0–9;
 *   <li>tiện nghi là một tập con của {@link #AMENITIES}.
 * </ul>
 *
 * <p>Độ dài đếm theo ký tự Unicode, như {@code VARCHAR(n)} của Postgres. Mỗi ô tối đa một lỗi, theo
 * thứ tự của form. Ảnh không gắn được là việc của {@code ImageService.replace}.
 */
final class VehicleTypeInputRules {

  static final int MODEL_MAX_LENGTH = 120;
  static final int MAX_BAGS = 9;

  /** {@code Amenity} của API Contract, cũng là CHECK của V28; web và admin hiện theo thứ tự này. */
  static final List<String> AMENITIES =
      List.of("air-conditioning", "bottled-water", "phone-charger", "wifi", "child-seat");

  static final String AMENITIES_KNOWN = "must have only " + AMENITIES;

  private static final String ENGLISH = "en";
  private static final String NOT_NULL = "must not be null";

  /** Postgres từ chối ký tự NUL, và một mẫu xe là một dòng. */
  private static final Pattern CONTROL = Pattern.compile("\\p{Cc}");

  private VehicleTypeInputRules() {}

  /**
   * Nội dung đã chuẩn hóa của một loại xe.
   *
   * @param models chỉ những ngôn ngữ có mẫu xe
   * @param amenities theo thứ tự của {@link #AMENITIES}
   */
  record Content(
      Map<String, String> models,
      Integer largeSuitcases,
      Integer smallBags,
      List<String> amenities) {}

  /**
   * @param locales mã của {@code app.locales}, theo {@code position}
   * @param errors nhận mọi ô sai
   * @return chỉ dùng được khi {@code errors} vẫn trống
   */
  static Content check(UpdateVehicleTypeInput input, List<String> locales, Errors errors) {
    Content content =
        new Content(
            models(input.models(), locales, errors),
            RouteInputRules.whole("largeSuitcases", input.largeSuitcases(), 0, MAX_BAGS, errors),
            RouteInputRules.whole("smallBags", input.smallBags(), 0, MAX_BAGS, errors),
            amenities(input.amenities(), errors));
    if (input.version() == null) {
      errors.add("version", null, NOT_NULL);
    }
    return content;
  }

  private static Map<String, String> models(
      Map<String, String> sent, List<String> locales, Errors errors) {
    Map<String, String> models = new LinkedHashMap<>();
    if (sent == null) {
      errors.add("models", null, NOT_NULL);
      return models;
    }
    for (String locale : locales) {
      String field = "models." + locale;
      if (!sent.containsKey(locale)) {
        errors.add(field, null, "must be present; null when it has no model");
        continue;
      }
      String model = RouteInputRules.strip(sent.get(locale));
      if (model != null) {
        checkModel(field, sent.get(locale), model, errors);
        models.put(locale, model);
      } else if (ENGLISH.equals(locale)) {
        errors.add(field, sent.get(locale), "must not be blank");
      }
    }
    sent.keySet().stream()
        .filter(locale -> !locales.contains(locale))
        .forEach(locale -> errors.add("models." + locale, null, "is not a language of the site"));
    return models;
  }

  private static void checkModel(String field, String sent, String model, Errors errors) {
    if (CONTROL.matcher(model).find()) {
      errors.add(field, sent, "must be one line of text");
    } else {
      errors.checkLength(field, sent, model, MODEL_MAX_LENGTH);
    }
  }

  private static List<String> amenities(List<String> sent, Errors errors) {
    if (sent == null) {
      errors.add("amenities", null, NOT_NULL);
      return List.of();
    }
    // stream, không phải containsAll: List.of(...).contains(null) ném NPE.
    if (sent.stream().anyMatch(one -> one == null || !AMENITIES.contains(one))) {
      errors.add("amenities", sent, AMENITIES_KNOWN);
    } else if (new HashSet<>(sent).size() < sent.size()) {
      errors.add("amenities", sent, "must have each amenity once");
    }
    return AMENITIES.stream().filter(sent::contains).toList();
  }
}
