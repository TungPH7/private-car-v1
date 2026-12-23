package com.tungph7.learnpostgres.feature.tour.service;

import java.time.LocalTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.regex.Pattern;

import com.tungph7.learnpostgres.common.error.BadRequestException;
import com.tungph7.learnpostgres.common.error.ErrorCode;
import com.tungph7.learnpostgres.feature.route.domain.RouteContent.Translation;
import com.tungph7.learnpostgres.feature.route.domain.RouteTranslation.Status;
import com.tungph7.learnpostgres.feature.route.dto.RouteTranslationInput;
import com.tungph7.learnpostgres.feature.route.service.RouteInputRules;
import com.tungph7.learnpostgres.feature.route.service.RouteInputRules.Errors;
import com.tungph7.learnpostgres.feature.tour.domain.TourContent;
import com.tungph7.learnpostgres.feature.tour.domain.TourContent.ItineraryLine;
import com.tungph7.learnpostgres.feature.tour.domain.TourItineraryItem.Kind;
import com.tungph7.learnpostgres.feature.tour.dto.ItineraryItemInput;
import com.tungph7.learnpostgres.feature.tour.dto.TourInput;
import com.tungph7.learnpostgres.feature.tour.dto.UpdateTourInput;

/**
 * Luật của một lần lưu tour ở api (API Contract "Tour của admin" của plan PCAR-104; AC16, NFR9,
 * NFR10), dù admin đã kiểm. Giá và bản dịch theo {@link RouteInputRules}, vì tour có cùng luật với
 * tuyến; ở đây là phần riêng của tour:
 *
 * <ul>
 *   <li>thành phố xuất phát là địa điểm có thật; thời lượng số nguyên 1–1.440 phút, kể cả khi tour
 *       Ẩn; tour Hiện cần ít nhất một giá;
 *   <li>tối đa 20 dòng lịch trình; giờ trống hay {@code HH:mm} từ 00:00 tới 23:59;
 *   <li>dòng Địa điểm cần một địa điểm có thật;
 *   <li>dòng chữ tự do cần chữ ở ít nhất một ngôn ngữ, của bản Nháp hay Đã đăng (lỗi ở {@code
 *       itinerary[i].texts}), và ở mọi ngôn ngữ có bản Đã đăng (lỗi ở {@code
 *       itinerary[i].texts.<ngôn ngữ>}); mỗi chữ tối đa 120 ký tự.
 * </ul>
 *
 * <p>Mọi ô sai được báo trong một lần, theo thứ tự của form. Slug trùng tour khác và ảnh bìa không
 * gắn được là việc của {@link AdminTourService}, vì chúng cần đọc DB trong transaction lưu.
 */
final class TourInputRules {

  static final int MIN_DURATION_MINUTES = 1;
  static final int MAX_DURATION_MINUTES = 1440;
  static final int MAX_ITINERARY_LINES = 20;
  static final int ITINERARY_TEXT_MAX_LENGTH = 120;

  private static final Pattern TIME = Pattern.compile("([01][0-9]|2[0-3]):[0-5][0-9]");

  private static final String NOT_NULL = "must not be null";
  private static final String NOT_A_PLACE = "must be an existing place";

  private TourInputRules() {}

  /**
   * Cái DB biết, mà luật cần.
   *
   * @param locales mã của {@code app.locales}, theo {@code position}
   * @param vehicleTypes mã của {@code app.vehicle_types}, theo {@code position}
   * @param places những địa điểm có thật trong các id mà request nêu
   */
  record Known(List<String> locales, List<String> vehicleTypes, Set<UUID> places) {}

  /**
   * @return nội dung đã chuẩn hóa, giá theo thứ tự loại xe, bản dịch theo thứ tự ngôn ngữ
   * @throws BadRequestException {@link ErrorCode#VALIDATION_FAILED} với mọi ô sai
   */
  static TourContent check(TourInput input, Known known) {
    Errors errors = new Errors();
    TourContent content = content(input, known, errors);
    errors.throwIfAny();
    return content;
  }

  /** Như {@link #check(TourInput, Known)}, và {@code version} là bắt buộc. */
  static TourContent check(UpdateTourInput input, Known known) {
    Errors errors = new Errors();
    TourContent content = content(input.tour(), known, errors);
    if (input.version() == null) {
      errors.add("version", null, NOT_NULL);
    }
    errors.throwIfAny();
    return content;
  }

  /** Id của thành phố xuất phát và các địa điểm của lịch trình, để đọc xem chúng có thật không. */
  static Set<UUID> placeIds(TourInput input) {
    Set<UUID> ids = new LinkedHashSet<>();
    ids.add(input.startPlaceId());
    if (input.itinerary() != null) {
      for (ItineraryItemInput line : input.itinerary()) {
        ids.add(line == null ? null : line.placeId());
      }
    }
    ids.remove(null);
    return ids;
  }

  /** Nội dung đã chuẩn hóa; {@code null} khi có ô sai. */
  private static TourContent content(TourInput input, Known known, Errors errors) {
    checkPlace("startPlaceId", input.startPlaceId(), known, errors);
    Integer duration =
        RouteInputRules.whole(
            "durationMinutes",
            input.durationMinutes(),
            MIN_DURATION_MINUTES,
            MAX_DURATION_MINUTES,
            errors);
    Map<String, Integer> prices =
        RouteInputRules.prices(input.prices(), known.vehicleTypes(), errors);
    if (input.isVisible() == null) {
      errors.add("isVisible", null, NOT_NULL);
    } else if (input.isVisible() && input.prices() != null && input.prices().isEmpty()) {
      errors.add("isVisible", true, "a visible tour needs at least one price");
    }
    List<ItineraryLine> itinerary = itinerary(input, known, errors);
    Map<String, Translation> translations =
        RouteInputRules.translations(input.translations(), known.locales(), errors);
    if (errors.any()) {
      return null;
    }
    return new TourContent(
        input.startPlaceId(),
        duration,
        prices,
        input.isVisible(),
        input.coverImageId(),
        itinerary,
        translations);
  }

  private static void checkPlace(String field, UUID id, Known known, Errors errors) {
    if (id == null) {
      errors.add(field, null, NOT_NULL);
    } else if (!known.places().contains(id)) {
      errors.add(field, id, NOT_A_PLACE);
    }
  }

  private static List<ItineraryLine> itinerary(TourInput input, Known known, Errors errors) {
    List<ItineraryItemInput> sent = input.itinerary();
    if (sent == null) {
      errors.add("itinerary", null, NOT_NULL);
      return List.of();
    }
    if (sent.size() > MAX_ITINERARY_LINES) {
      errors.add(
          "itinerary", sent.size(), "must have at most %d lines".formatted(MAX_ITINERARY_LINES));
    }
    Set<String> publishedLocales = publishedLocales(input.translations());
    List<ItineraryLine> lines = new ArrayList<>();
    for (int i = 0; i < sent.size(); i++) {
      String path = "itinerary[" + i + "]";
      ItineraryItemInput line = sent.get(i);
      if (line == null) {
        errors.add(path, null, NOT_NULL);
        continue;
      }
      LocalTime time = time(path + ".time", line.time(), errors);
      if (Kind.PLACE.name().equals(line.kind())) {
        checkPlace(path + ".placeId", line.placeId(), known, errors);
        lines.add(new ItineraryLine(time, line.placeId(), Map.of()));
      } else if (Kind.TEXT.name().equals(line.kind())) {
        lines.add(
            new ItineraryLine(
                time,
                null,
                texts(path + ".texts", line.texts(), known.locales(), publishedLocales, errors)));
      } else {
        errors.add(path + ".kind", line.kind(), "must be PLACE or TEXT");
      }
    }
    return lines;
  }

  /** Ngôn ngữ mà request đặt Đã đăng; lỗi của bản dịch do {@link RouteInputRules} báo. */
  private static Set<String> publishedLocales(Map<String, RouteTranslationInput> translations) {
    Set<String> published = new LinkedHashSet<>();
    if (translations != null) {
      translations.forEach(
          (locale, translation) -> {
            if (translation != null && Status.PUBLISHED.name().equals(translation.status())) {
              published.add(locale);
            }
          });
    }
    return published;
  }

  private static LocalTime time(String field, String sent, Errors errors) {
    String time = RouteInputRules.strip(sent);
    if (time == null) {
      return null;
    }
    if (!TIME.matcher(time).matches()) {
      errors.add(field, sent, "must be a time of day as HH:mm, from 00:00 to 23:59");
      return null;
    }
    return LocalTime.parse(time);
  }

  /** Chữ đã chuẩn hóa của một dòng tự do, theo thứ tự ngôn ngữ; ngôn ngữ trống không có mục. */
  private static Map<String, String> texts(
      String field,
      Map<String, String> sentOrNull,
      List<String> locales,
      Set<String> publishedLocales,
      Errors errors) {
    Map<String, String> sent = sentOrNull == null ? Map.of() : sentOrNull;
    Map<String, String> texts = new LinkedHashMap<>();
    for (String locale : locales) {
      String text = RouteInputRules.strip(sent.get(locale));
      if (text != null) {
        texts.put(locale, text);
      }
    }
    if (texts.isEmpty()) {
      errors.add(field, null, "must have a text in at least one language");
    }
    for (String locale : locales) {
      String path = field + "." + locale;
      String text = texts.get(locale);
      if (text != null) {
        errors.checkLength(path, sent.get(locale), text, ITINERARY_TEXT_MAX_LENGTH);
      } else if (publishedLocales.contains(locale)) {
        errors.add(path, sent.get(locale), "must not be blank when the language is published");
      }
    }
    sent.keySet().stream()
        .filter(locale -> !locales.contains(locale))
        .forEach(locale -> errors.add(field + "." + locale, null, "is not a language of the site"));
    return texts;
  }
}
