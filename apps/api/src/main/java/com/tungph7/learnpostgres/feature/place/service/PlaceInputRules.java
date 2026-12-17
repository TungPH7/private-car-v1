package com.tungph7.learnpostgres.feature.place.service;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import com.tungph7.learnpostgres.common.error.BadRequestException;
import com.tungph7.learnpostgres.common.error.ErrorCode;
import com.tungph7.learnpostgres.feature.place.domain.PlaceContent;
import com.tungph7.learnpostgres.feature.place.domain.PlaceTranslation;
import com.tungph7.learnpostgres.feature.place.dto.AirportPickupInput;
import com.tungph7.learnpostgres.feature.place.dto.PlaceInput;
import com.tungph7.learnpostgres.feature.place.dto.PlaceTranslationInput;
import com.tungph7.learnpostgres.feature.place.dto.UpdatePlaceInput;

/**
 * Luật của một lần lưu địa điểm ở api (API Contract "Địa điểm của admin" của plan PCAR-52; AC35,
 * AC36, NFR10, NFR11, ADM-ROUT04.7), dù admin đã kiểm:
 *
 * <ul>
 *   <li>bỏ khoảng trắng đầu và cuối của mọi chữ, như {@code String.strip()}, cùng tập khoảng trắng
 *       với {@code app.has_text} của V22; chữ trống thành {@code null};
 *   <li>tên 1–100 ký tự ở mọi ngôn ngữ của {@code app.locales}; mô tả tối đa 300;
 *   <li>với sân bay, đoạn "Đón sân bay" của mỗi ngôn ngữ đủ 3 mục, mỗi mục tối đa 1.000, hay trống
 *       cả 3; với địa điểm không phải sân bay, đoạn đó bị bỏ ở mọi ngôn ngữ mà không kiểm, vì admin
 *       giữ chữ trong form tới lúc lưu.
 * </ul>
 *
 * <p>Độ dài đếm theo ký tự Unicode, như {@code VARCHAR(n)} của Postgres, không theo đơn vị UTF-16
 * của Java. Mọi ô sai được báo trong một lần, theo thứ tự của form, cùng hình {@code errors[]} với
 * lỗi Bean Validation của {@code GlobalExceptionHandler}: {@code field} là đường dẫn của request,
 * như {@code translations.vi.name}.
 */
final class PlaceInputRules {

  static final int NAME_MAX_LENGTH = 100;
  static final int DESCRIPTION_MAX_LENGTH = 300;
  static final int PICKUP_ITEM_MAX_LENGTH = 1000;

  static final String PICKUP_INCOMPLETE =
      "must be filled like the other airport pickup items, or all three left empty";

  private static final String NOT_BLANK = "must not be blank";
  private static final String NOT_NULL = "must not be null";

  private PlaceInputRules() {}

  /**
   * @param locales mã của {@code app.locales}, theo {@code position}
   * @return nội dung đã chuẩn hóa, bản dịch theo thứ tự của {@code locales}
   * @throws BadRequestException {@link ErrorCode#VALIDATION_FAILED} với mọi ô sai
   */
  static PlaceContent check(PlaceInput input, List<String> locales) {
    Errors errors = new Errors();
    PlaceContent content = content(input, locales, errors);
    errors.throwIfAny();
    return content;
  }

  /** Như {@link #check(PlaceInput, List)}, và {@code version} là bắt buộc. */
  static PlaceContent check(UpdatePlaceInput input, List<String> locales) {
    Errors errors = new Errors();
    PlaceContent content = content(input.place(), locales, errors);
    if (input.version() == null) {
      errors.add("version", null, NOT_NULL);
    }
    errors.throwIfAny();
    return content;
  }

  private static PlaceContent content(PlaceInput input, List<String> locales, Errors errors) {
    if (input.isAirport() == null) {
      errors.add("isAirport", null, NOT_NULL);
    }
    boolean airport = Boolean.TRUE.equals(input.isAirport());
    Map<String, PlaceTranslationInput> sent =
        input.translations() == null ? Map.of() : input.translations();
    Map<String, PlaceTranslation> translations = new LinkedHashMap<>();
    for (String locale : locales) {
      PlaceTranslationInput translation = sent.get(locale);
      translations.put(
          locale,
          translation(
              "translations." + locale + ".",
              translation == null ? new PlaceTranslationInput(null, null, null) : translation,
              airport,
              errors));
    }
    sent.keySet().stream()
        .filter(locale -> !locales.contains(locale))
        .forEach(
            locale -> errors.add("translations." + locale, null, "is not a language of the site"));
    return new PlaceContent(airport, input.imageId(), translations);
  }

  private static PlaceTranslation translation(
      String path, PlaceTranslationInput input, boolean airport, Errors errors) {
    String name = strip(input.name());
    if (name == null) {
      errors.add(path + "name", input.name(), NOT_BLANK);
    } else {
      errors.checkLength(path + "name", input.name(), name, NAME_MAX_LENGTH);
    }
    String description = strip(input.description());
    errors.checkLength(
        path + "description", input.description(), description, DESCRIPTION_MAX_LENGTH);
    if (!airport || input.airportPickup() == null) {
      return new PlaceTranslation(name, description, null, null, null);
    }
    String[] pickup = pickup(path + "airportPickup.", input.airportPickup(), errors);
    return new PlaceTranslation(name, description, pickup[0], pickup[1], pickup[2]);
  }

  /** Ba mục đã chuẩn hóa, hay ba {@code null} khi cả ba trống. */
  private static String[] pickup(String path, AirportPickupInput input, Errors errors) {
    String[] fields = {"whereDriverWaits", "howLongWeWait", "ifFlightIsLate"};
    String[] sent = {input.whereDriverWaits(), input.howLongWeWait(), input.ifFlightIsLate()};
    String[] items = new String[sent.length];
    int filled = 0;
    for (int i = 0; i < sent.length; i++) {
      items[i] = strip(sent[i]);
      if (items[i] != null) {
        filled++;
      }
    }
    for (int i = 0; i < sent.length; i++) {
      if (items[i] == null) {
        if (filled > 0) {
          errors.add(path + fields[i], sent[i], PICKUP_INCOMPLETE);
        }
      } else {
        errors.checkLength(path + fields[i], sent[i], items[i], PICKUP_ITEM_MAX_LENGTH);
      }
    }
    return items;
  }

  /** Chữ không khoảng trắng đầu và cuối; {@code null} khi trống (NFR11). */
  private static String strip(String text) {
    if (text == null) {
      return null;
    }
    String stripped = text.strip();
    return stripped.isEmpty() ? null : stripped;
  }

  /** Các ô sai của một lần lưu, theo thứ tự được thấy. */
  private static final class Errors {

    private final List<Map<String, Object>> list = new ArrayList<>();

    void add(String field, Object rejectedValue, String message) {
      Map<String, Object> error = new LinkedHashMap<>();
      error.put("field", field);
      error.put("rejectedValue", rejectedValue);
      error.put("message", message);
      list.add(error);
    }

    /** Ô quá {@code max} ký tự Unicode sau khi bỏ khoảng trắng; {@code null} không bị đếm. */
    void checkLength(String field, Object rejectedValue, String text, int max) {
      if (text != null && text.codePointCount(0, text.length()) > max) {
        add(field, rejectedValue, "must be at most %d characters".formatted(max));
      }
    }

    void throwIfAny() {
      if (list.isEmpty()) {
        return;
      }
      var exception =
          new BadRequestException(
              ErrorCode.VALIDATION_FAILED,
              "Validation failed for %d field(s).".formatted(list.size()));
      exception.putProperty("errors", List.copyOf(list));
      throw exception;
    }
  }
}
