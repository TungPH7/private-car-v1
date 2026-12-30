package com.tungph7.learnpostgres.feature.route.service;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.regex.Pattern;

import com.tungph7.learnpostgres.common.error.BadRequestException;
import com.tungph7.learnpostgres.common.error.ErrorCode;
import com.tungph7.learnpostgres.feature.route.domain.RouteContent;
import com.tungph7.learnpostgres.feature.route.domain.RouteContent.Translation;
import com.tungph7.learnpostgres.feature.route.domain.RouteTranslation.Status;
import com.tungph7.learnpostgres.feature.route.dto.RouteInput;
import com.tungph7.learnpostgres.feature.route.dto.RouteInput.RoutePriceInput;
import com.tungph7.learnpostgres.feature.route.dto.RouteTranslationInput;
import com.tungph7.learnpostgres.feature.route.dto.UpdateRouteInput;

/**
 * Luật của một lần lưu tuyến ở api (API Contract "Tuyến của admin" của plan PCAR-52; AC41, NFR10,
 * NFR11), dù admin đã kiểm:
 *
 * <ul>
 *   <li>điểm đi, điểm đến là địa điểm có thật và khác nhau; quãng đường số nguyên 1–2.000 km, thời
 *       gian 1–2.880 phút, kể cả khi tuyến Ẩn;
 *   <li>giá số nguyên 1.000–100.000.000 ₫, mỗi loại xe của {@code app.vehicle_types} tối đa một
 *       lần; tuyến Hiện cần ít nhất một giá;
 *   <li>tối đa 20 điểm dừng, mỗi điểm là địa điểm có thật;
 *   <li>một bản dịch cho mỗi ngôn ngữ của {@code app.locales}: slug chỉ có chữ thường a-z, số và
 *       gạch ngang đơn giữa chúng, tối đa 100; tên và title tối đa 120, meta description 320, đoạn
 *       giới thiệu 5.000; giá gồm và giá không gồm tối đa 30 dòng, mỗi dòng tối đa 200; bản Đã đăng
 *       cần slug, tên, title và meta description;
 *   <li>bỏ khoảng trắng đầu và cuối của mọi chữ, như {@code String.strip()}, cùng tập khoảng trắng
 *       với {@code app.has_text} của V22; chữ trống thành {@code null}; dòng trống của giá gồm và
 *       giá không gồm bị bỏ.
 * </ul>
 *
 * <p>Độ dài đếm theo ký tự Unicode, như {@code VARCHAR(n)} của Postgres. Mọi ô sai được báo trong
 * một lần, theo thứ tự của form, cùng hình {@code errors[]} với lỗi Bean Validation của {@code
 * GlobalExceptionHandler}: {@code field} là đường dẫn của request, như {@code translations.vi.slug}
 * hay {@code prices[1].vnd}. Slug trùng tuyến khác và ảnh bìa không gắn được là việc của {@link
 * AdminRouteService}, vì chúng cần đọc DB trong transaction lưu.
 *
 * <p>Tour có cùng luật cho giá và bản dịch, nên {@code TourInputRules} dùng các phần {@code public}
 * ở đây.
 */
public final class RouteInputRules {

  static final int MIN_DISTANCE_KM = 1;
  static final int MAX_DISTANCE_KM = 2000;
  static final int MIN_DURATION_MINUTES = 1;
  static final int MAX_DURATION_MINUTES = 2880;
  static final int MIN_PRICE_VND = 1_000;
  static final int MAX_PRICE_VND = 100_000_000;
  static final int MAX_STOPS = 20;
  static final int SLUG_MAX_LENGTH = 100;
  static final int NAME_MAX_LENGTH = 120;
  static final int SEO_TITLE_MAX_LENGTH = 120;
  static final int SEO_DESCRIPTION_MAX_LENGTH = 320;
  static final int INTRO_MAX_LENGTH = 5000;
  static final int MAX_LINES = 30;
  static final int LINE_MAX_LENGTH = 200;

  /** Như CHECK {@code ck_route_translations_slug_format} của V22. */
  private static final Pattern SLUG = Pattern.compile("[a-z0-9]+(-[a-z0-9]+)*");

  static final String SLUG_FORMAT =
      "must have only lowercase letters a-z, digits and single hyphens between them";

  private static final String NOT_NULL = "must not be null";
  private static final String NOT_A_PLACE = "must be an existing place";
  private static final String REQUIRED_WHEN_PUBLISHED = "must not be blank when published";

  private RouteInputRules() {}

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
  static RouteContent check(RouteInput input, Known known) {
    Errors errors = new Errors();
    RouteContent content = content(input, known, errors);
    errors.throwIfAny();
    return content;
  }

  /** Như {@link #check(RouteInput, Known)}, và {@code version} là bắt buộc. */
  static RouteContent check(UpdateRouteInput input, Known known) {
    Errors errors = new Errors();
    RouteContent content = content(input.route(), known, errors);
    if (input.version() == null) {
      errors.add("version", null, NOT_NULL);
    }
    errors.throwIfAny();
    return content;
  }

  /** Id của điểm đi, điểm đến và các điểm dừng mà request nêu, để đọc xem chúng có thật không. */
  static Set<UUID> placeIds(RouteInput input) {
    Set<UUID> ids = new LinkedHashSet<>();
    ids.add(input.originPlaceId());
    ids.add(input.destinationPlaceId());
    if (input.stopPlaceIds() != null) {
      ids.addAll(input.stopPlaceIds());
    }
    ids.remove(null);
    return ids;
  }

  /** Nội dung đã chuẩn hóa; {@code null} khi có ô sai. */
  private static RouteContent content(RouteInput input, Known known, Errors errors) {
    UUID origin = place("originPlaceId", input.originPlaceId(), known, errors);
    UUID destination = place("destinationPlaceId", input.destinationPlaceId(), known, errors);
    if (origin != null && origin.equals(destination)) {
      errors.add("destinationPlaceId", destination, "must differ from originPlaceId");
    }
    Integer distance =
        whole("distanceKm", input.distanceKm(), MIN_DISTANCE_KM, MAX_DISTANCE_KM, errors);
    Integer duration =
        whole(
            "durationMinutes",
            input.durationMinutes(),
            MIN_DURATION_MINUTES,
            MAX_DURATION_MINUTES,
            errors);
    Map<String, Integer> prices = prices(input.prices(), known.vehicleTypes(), errors);
    if (input.isVisible() == null) {
      errors.add("isVisible", null, NOT_NULL);
    } else if (input.isVisible() && input.prices() != null && input.prices().isEmpty()) {
      errors.add("isVisible", true, "a visible route needs at least one price");
    }
    List<UUID> stops = stops(input.stopPlaceIds(), known, errors);
    Map<String, Translation> translations =
        translations(input.translations(), known.locales(), errors);
    if (errors.any()) {
      return null;
    }
    return new RouteContent(
        origin,
        destination,
        distance,
        duration,
        prices,
        input.isVisible(),
        input.coverImageId(),
        stops,
        translations);
  }

  private static UUID place(String field, UUID id, Known known, Errors errors) {
    if (id == null) {
      errors.add(field, null, NOT_NULL);
    } else if (!known.places().contains(id)) {
      errors.add(field, id, NOT_A_PLACE);
    }
    return id;
  }

  /** Số nguyên trong [min, max]; {@code null} khi sai. {@code 120.0} là số nguyên. */
  public static Integer whole(String field, BigDecimal value, int min, int max, Errors errors) {
    if (value == null) {
      errors.add(field, null, NOT_NULL);
      return null;
    }
    if (value.stripTrailingZeros().scale() > 0
        || value.compareTo(BigDecimal.valueOf(min)) < 0
        || value.compareTo(BigDecimal.valueOf(max)) > 0) {
      errors.add(field, value, "must be a whole number from %d to %d".formatted(min, max));
      return null;
    }
    return value.intValueExact();
  }

  /** Giá theo thứ tự của {@code vehicleTypes}. */
  public static Map<String, Integer> prices(
      List<RoutePriceInput> sent, List<String> vehicleTypes, Errors errors) {
    if (sent == null) {
      errors.add("prices", null, NOT_NULL);
      return Map.of();
    }
    Map<String, Integer> byType = new LinkedHashMap<>();
    Set<String> seen = new HashSet<>();
    for (int i = 0; i < sent.size(); i++) {
      String path = "prices[" + i + "]";
      RoutePriceInput price = sent.get(i);
      if (price == null) {
        errors.add(path, null, NOT_NULL);
        continue;
      }
      String type = price.vehicleType();
      boolean typeValid = false;
      if (type == null) {
        errors.add(path + ".vehicleType", null, NOT_NULL);
      } else if (!vehicleTypes.contains(type)) {
        errors.add(path + ".vehicleType", type, "must be one of " + vehicleTypes);
      } else if (!seen.add(type)) {
        errors.add(path + ".vehicleType", type, "must appear once");
      } else {
        typeValid = true;
      }
      Integer vnd = whole(path + ".vnd", price.vnd(), MIN_PRICE_VND, MAX_PRICE_VND, errors);
      if (typeValid && vnd != null) {
        byType.put(type, vnd);
      }
    }
    Map<String, Integer> ordered = new LinkedHashMap<>();
    vehicleTypes.stream()
        .filter(byType::containsKey)
        .forEach(type -> ordered.put(type, byType.get(type)));
    return ordered;
  }

  private static List<UUID> stops(List<UUID> sent, Known known, Errors errors) {
    if (sent == null) {
      errors.add("stopPlaceIds", null, NOT_NULL);
      return List.of();
    }
    if (sent.size() > MAX_STOPS) {
      errors.add("stopPlaceIds", sent.size(), "must have at most %d stops".formatted(MAX_STOPS));
    }
    for (int i = 0; i < sent.size(); i++) {
      place("stopPlaceIds[" + i + "]", sent.get(i), known, errors);
    }
    // contains(null) ném NPE với List.of(...) mà Jackson có thể đưa vào.
    return sent.stream().anyMatch(Objects::isNull) ? List.of() : List.copyOf(sent);
  }

  /** Bản dịch đã chuẩn hóa của mỗi ngôn ngữ trong {@code locales}, theo thứ tự đó. */
  public static Map<String, Translation> translations(
      Map<String, RouteTranslationInput> sent, List<String> locales, Errors errors) {
    if (sent == null) {
      errors.add("translations", null, NOT_NULL);
      return Map.of();
    }
    Map<String, Translation> translations = new LinkedHashMap<>();
    for (String locale : locales) {
      RouteTranslationInput translation = sent.get(locale);
      if (translation == null) {
        errors.add("translations." + locale, null, NOT_NULL);
      } else {
        translations.put(locale, translation("translations." + locale + ".", translation, errors));
      }
    }
    sent.keySet().stream()
        .filter(locale -> !locales.contains(locale))
        .forEach(
            locale -> errors.add("translations." + locale, null, "is not a language of the site"));
    return translations;
  }

  private static Translation translation(String path, RouteTranslationInput input, Errors errors) {
    Status status = status(path + "status", input.status(), errors);
    boolean published = status == Status.PUBLISHED;
    String slug = strip(input.slug());
    if (slug == null) {
      requireWhenPublished(path + "slug", input.slug(), published, errors);
    } else if (slug.length() > SLUG_MAX_LENGTH) {
      errors.add(
          path + "slug", input.slug(), "must be at most %d characters".formatted(SLUG_MAX_LENGTH));
    } else if (!SLUG.matcher(slug).matches()) {
      errors.add(path + "slug", input.slug(), SLUG_FORMAT);
    }
    String name = text(path + "name", input.name(), NAME_MAX_LENGTH, published, errors);
    String seoTitle =
        text(path + "seoTitle", input.seoTitle(), SEO_TITLE_MAX_LENGTH, published, errors);
    String seoDescription =
        text(
            path + "seoDescription",
            input.seoDescription(),
            SEO_DESCRIPTION_MAX_LENGTH,
            published,
            errors);
    String intro = text(path + "intro", input.intro(), INTRO_MAX_LENGTH, false, errors);
    List<String> included = lines(path + "included", input.included(), errors);
    List<String> excluded = lines(path + "excluded", input.excluded(), errors);
    return new Translation(
        status == null ? Status.DRAFT : status,
        slug,
        name,
        seoTitle,
        seoDescription,
        intro,
        included,
        excluded);
  }

  private static Status status(String field, String sent, Errors errors) {
    if (sent == null) {
      errors.add(field, null, NOT_NULL);
      return null;
    }
    for (Status status : Status.values()) {
      if (status.name().equals(sent)) {
        return status;
      }
    }
    errors.add(field, sent, "must be DRAFT or PUBLISHED");
    return null;
  }

  /** Chữ đã chuẩn hóa, kiểm độ dài; trống thì lỗi khi bản dịch Đã đăng và {@code required}. */
  private static String text(String field, String sent, int max, boolean required, Errors errors) {
    String text = strip(sent);
    if (text == null) {
      requireWhenPublished(field, sent, required, errors);
    } else {
      errors.checkLength(field, sent, text, max);
    }
    return text;
  }

  private static void requireWhenPublished(
      String field, String sent, boolean published, Errors errors) {
    if (published) {
      errors.add(field, sent, REQUIRED_WHEN_PUBLISHED);
    }
  }

  /** Các dòng đã bỏ khoảng trắng đầu và cuối, không dòng trống. */
  private static List<String> lines(String field, List<String> sent, Errors errors) {
    if (sent == null) {
      errors.add(field, null, NOT_NULL);
      return List.of();
    }
    List<String> lines = new ArrayList<>();
    for (int i = 0; i < sent.size(); i++) {
      String line = strip(sent.get(i));
      if (line != null) {
        errors.checkLength(field + "[" + i + "]", sent.get(i), line, LINE_MAX_LENGTH);
        lines.add(line);
      }
    }
    if (lines.size() > MAX_LINES) {
      errors.add(field, lines.size(), "must have at most %d lines".formatted(MAX_LINES));
    }
    return lines;
  }

  /** Chữ không khoảng trắng đầu và cuối; {@code null} khi trống (NFR11). */
  public static String strip(String text) {
    if (text == null) {
      return null;
    }
    String stripped = text.strip();
    return stripped.isEmpty() ? null : stripped;
  }

  /** Các ô sai của một lần lưu, theo thứ tự được thấy. */
  public static final class Errors {

    private final List<Map<String, Object>> list = new ArrayList<>();

    public void add(String field, Object rejectedValue, String message) {
      Map<String, Object> error = new LinkedHashMap<>();
      error.put("field", field);
      error.put("rejectedValue", rejectedValue);
      error.put("message", message);
      list.add(error);
    }

    /** Ô quá {@code max} ký tự Unicode sau khi bỏ khoảng trắng. */
    public void checkLength(String field, Object rejectedValue, String text, int max) {
      if (text.codePointCount(0, text.length()) > max) {
        add(field, rejectedValue, "must be at most %d characters".formatted(max));
      }
    }

    public boolean any() {
      return !list.isEmpty();
    }

    /** Ô {@code field} đã có lỗi. */
    public boolean has(String field) {
      return list.stream().anyMatch(error -> field.equals(error.get("field")));
    }

    public void throwIfAny() {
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
