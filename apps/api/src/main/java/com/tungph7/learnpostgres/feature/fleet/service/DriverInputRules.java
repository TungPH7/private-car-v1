package com.tungph7.learnpostgres.feature.fleet.service;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.regex.Pattern;

import com.tungph7.learnpostgres.feature.fleet.domain.DriverContent;
import com.tungph7.learnpostgres.feature.fleet.domain.DriverText;
import com.tungph7.learnpostgres.feature.fleet.domain.MissingToShow;
import com.tungph7.learnpostgres.feature.fleet.dto.DriverInput;
import com.tungph7.learnpostgres.feature.route.service.RouteInputRules;
import com.tungph7.learnpostgres.feature.route.service.RouteInputRules.Errors;

/**
 * Luật của một lần lưu tài xế ở api (API Contract "Tài xế của admin" của plan PCAR-154; AC15, AC16,
 * NFR7, NFR8), dù admin đã kiểm:
 *
 * <ul>
 *   <li>tên gọi phải có, một dòng, tối đa 40 ký tự, không chữ số;
 *   <li>năm bắt đầu lái là số nguyên từ 1960 tới năm ngoái; nơi sống và ngôn ngữ nói được theo mã
 *       của hợp đồng;
 *   <li>mọi ngôn ngữ của {@code app.locales} có mặt trong {@code translations}: thiếu một ngôn ngữ
 *       là lỗi, không phải xóa chữ của nó. Câu nổi bật là một dòng tối đa 140 ký tự, lời giới thiệu
 *       tối đa 600; cả hai không có số điện thoại ({@link PhoneNumberRule});
 *   <li>bật hiện thì phải đủ mọi điều kiện của {@link MissingToShow}, mỗi điều kiện thiếu là một
 *       lỗi ở ô của nó. api không tự tắt công tắc.
 * </ul>
 *
 * <p>Độ dài đếm theo ký tự Unicode, như {@code VARCHAR(n)} của Postgres, sau khi bỏ khoảng trắng
 * đầu và cuối. Mỗi ô tối đa một lỗi, và {@code rejectedValue} là {@code null} ở mọi ô chữ về một
 * người. Ảnh không gắn được là việc của {@link DriverService}.
 */
final class DriverInputRules {

  static final int FIRST_NAME_MAX_LENGTH = 40;
  static final int HIGHLIGHT_MAX_LENGTH = 140;
  static final int INTRODUCTION_MAX_LENGTH = 600;
  static final int FIRST_YEAR = 1960;

  /** {@code HomePlace} của API Contract, cũng là CHECK của V28. */
  static final List<String> HOME_PLACES =
      List.of("da-nang", "hoi-an", "hue", "quang-tri", "quang-binh");

  private static final String ENGLISH = "en";
  private static final String TRANSLATIONS = "translations";
  private static final String NOT_NULL = "must not be null";
  private static final String TOO_LONG = "must be at most %d characters";

  private static final Pattern CONTROL = Pattern.compile("\\p{Cc}");

  /** Lời giới thiệu có xuống dòng; ký tự điều khiển khác, như NUL, thì Postgres từ chối. */
  private static final Pattern CONTROL_BUT_LINES = Pattern.compile("[\\p{Cc}&&[^\\t\\n\\r]]");

  private DriverInputRules() {}

  /**
   * @param consentedOn ngày đồng ý đang lưu; {@code null}: chưa có
   * @param today hôm nay theo giờ Việt Nam
   * @param locales mã của {@code app.locales}, theo {@code position}
   * @param errors nhận mọi ô sai
   * @return nội dung đã chuẩn hóa; chỉ dùng được khi {@code errors} vẫn trống
   */
  static DriverContent check(
      DriverInput input,
      LocalDate consentedOn,
      LocalDate today,
      List<String> locales,
      Errors errors) {
    DriverContent content =
        new DriverContent(
            firstName(input.firstName(), errors),
            input.photoId(),
            input.drivingSince() == null
                ? null
                : RouteInputRules.whole(
                    "drivingSince", input.drivingSince(), FIRST_YEAR, today.getYear() - 1, errors),
            homePlace(input.homePlace(), errors),
            languages(input.languages(), locales, errors),
            isOn("hasConsent", input.hasConsent(), errors) ? consentDate(consentedOn, today) : null,
            Boolean.TRUE.equals(input.isVisible()),
            translations(input.translations(), locales, errors));
    isOn("isVisible", input.isVisible(), errors);
    if (content.isVisible()) {
      missingToShow(content).stream()
          .map(MissingToShow::field)
          .filter(field -> !errors.has(field))
          .forEach(field -> errors.add(field, null, "must be filled to show the driver"));
    }
    return content;
  }

  /**
   * Các điều kiện mà tài xế còn thiếu để hiện trên web, dù đang ẩn hay hiện (AC14, AC15).
   *
   * @return theo thứ tự của {@link MissingToShow}; trống khi đã đủ
   */
  static List<MissingToShow> missingToShow(DriverContent driver) {
    DriverText english = driver.translations().getOrDefault(ENGLISH, new DriverText(null, null));
    List<MissingToShow> missing = new ArrayList<>();
    addIf(driver.consentedOn() == null, MissingToShow.CONSENT, missing);
    addIf(driver.photoId() == null, MissingToShow.PHOTO, missing);
    addIf(driver.drivingSince() == null, MissingToShow.DRIVING_SINCE, missing);
    addIf(driver.homePlace() == null, MissingToShow.HOME_PLACE, missing);
    addIf(driver.languages().isEmpty(), MissingToShow.LANGUAGES, missing);
    addIf(english.highlight() == null, MissingToShow.HIGHLIGHT, missing);
    addIf(english.introduction() == null, MissingToShow.INTRODUCTION, missing);
    return List.copyOf(missing);
  }

  private static void addIf(boolean isMissing, MissingToShow part, List<MissingToShow> missing) {
    if (isMissing) {
      missing.add(part);
    }
  }

  private static boolean isOn(String field, Boolean sent, Errors errors) {
    if (sent == null) {
      errors.add(field, null, NOT_NULL);
    }
    return Boolean.TRUE.equals(sent);
  }

  /** Đã đồng ý từ trước thì ngày đó đứng yên, dù lưu lại bao nhiêu lần (NFR7). */
  private static LocalDate consentDate(LocalDate consentedOn, LocalDate today) {
    return consentedOn == null ? today : consentedOn;
  }

  private static String firstName(String sent, Errors errors) {
    String field = "firstName";
    String name = RouteInputRules.strip(sent);
    if (name == null) {
      errors.add(field, null, "must not be blank");
    } else if (CONTROL.matcher(name).find()) {
      errors.add(field, null, "must be one line of text");
    } else if (length(name) > FIRST_NAME_MAX_LENGTH) {
      errors.add(field, null, TOO_LONG.formatted(FIRST_NAME_MAX_LENGTH));
    } else if (PhoneNumberRule.hasDigit(name)) {
      errors.add(field, null, "must not have a digit");
    }
    return name;
  }

  private static String homePlace(String sent, Errors errors) {
    if (sent != null && !HOME_PLACES.contains(sent)) {
      errors.add("homePlace", sent, "must be one of " + HOME_PLACES);
    }
    return sent;
  }

  private static List<String> languages(List<String> sent, List<String> locales, Errors errors) {
    String field = "languages";
    if (sent == null) {
      errors.add(field, null, NOT_NULL);
      return List.of();
    }
    // stream, không phải containsAll: một danh sách của List.of ném NPE khi hỏi null.
    if (sent.stream().anyMatch(one -> one == null || !locales.contains(one))) {
      errors.add(field, sent, "must have only " + locales);
    } else if (new HashSet<>(sent).size() < sent.size()) {
      errors.add(field, sent, "must have each language once");
    }
    return locales.stream().filter(sent::contains).toList();
  }

  /** Chỉ những ngôn ngữ có ít nhất một trong hai chữ. */
  private static Map<String, DriverText> translations(
      Map<String, DriverText> sent, List<String> locales, Errors errors) {
    Map<String, DriverText> texts = new LinkedHashMap<>();
    if (sent == null) {
      errors.add(TRANSLATIONS, null, NOT_NULL);
      return texts;
    }
    for (String locale : locales) {
      String field = TRANSLATIONS + "." + locale;
      DriverText text = sent.get(locale);
      if (text == null) {
        errors.add(field, null, NOT_NULL);
        continue;
      }
      String highlight = highlight(field + ".highlight", text.highlight(), errors);
      String introduction = introduction(field + ".introduction", text.introduction(), errors);
      if (highlight != null || introduction != null) {
        texts.put(locale, new DriverText(highlight, introduction));
      }
    }
    sent.keySet().stream()
        .filter(locale -> !locales.contains(locale))
        .forEach(
            locale ->
                errors.add(TRANSLATIONS + "." + locale, null, "is not a language of the site"));
    return texts;
  }

  private static String highlight(String field, String sent, Errors errors) {
    String text = RouteInputRules.strip(sent);
    if (text != null && CONTROL.matcher(text).find()) {
      errors.add(field, null, "must be one line of text");
    } else {
      checkAboutADriver(field, text, HIGHLIGHT_MAX_LENGTH, errors);
    }
    return text;
  }

  private static String introduction(String field, String sent, Errors errors) {
    String text = RouteInputRules.strip(sent);
    if (text != null && CONTROL_BUT_LINES.matcher(text).find()) {
      errors.add(field, null, "must be plain text");
    } else {
      checkAboutADriver(field, text, INTRODUCTION_MAX_LENGTH, errors);
    }
    return text;
  }

  private static void checkAboutADriver(String field, String text, int max, Errors errors) {
    if (text == null) {
      return;
    }
    if (length(text) > max) {
      errors.add(field, null, TOO_LONG.formatted(max));
    } else if (PhoneNumberRule.hasPhoneNumber(text)) {
      errors.add(field, null, "must not have a phone number");
    }
  }

  private static int length(String text) {
    return text.codePointCount(0, text.length());
  }
}
