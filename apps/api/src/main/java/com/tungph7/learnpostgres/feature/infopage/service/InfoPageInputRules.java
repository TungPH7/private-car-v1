package com.tungph7.learnpostgres.feature.infopage.service;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import com.tungph7.learnpostgres.common.error.BadRequestException;
import com.tungph7.learnpostgres.common.error.ErrorCode;
import com.tungph7.learnpostgres.feature.infopage.dto.InfoPageTranslation;
import com.tungph7.learnpostgres.feature.infopage.dto.UpdateInfoPageInput;
import com.tungph7.learnpostgres.feature.infopage.service.MarkdownLinks.Link;
import com.tungph7.learnpostgres.feature.route.service.RouteInputRules;
import com.tungph7.learnpostgres.feature.route.service.RouteInputRules.Errors;

/**
 * Luật của một lần lưu trang thông tin ở api (API Contract "Trang thông tin của admin" của plan
 * PCAR-152; AC19, NFR7), dù admin đã kiểm:
 *
 * <ul>
 *   <li>tiếng Anh có đủ tiêu đề, mô tả và nội dung; ngôn ngữ khác có đủ cả ba, hay trống cả ba;
 *   <li>tiêu đề tối đa 120 ký tự, mô tả 160, nội dung 20.000;
 *   <li>mọi link của nội dung thuộc ba dạng của {@link MarkdownLinks#isAccepted};
 *   <li>chỉ trang Giới thiệu có ảnh. Ảnh không gắn được là việc của {@code ImageService.replace};
 *   <li>mọi ngôn ngữ của {@code app.locales} có mặt trong {@code translations}: thiếu một ngôn ngữ
 *       là lỗi, không phải bỏ bản dịch của nó;
 *   <li>bỏ khoảng trắng đầu và cuối của mỗi ô, như {@code String.strip()}, cùng tập khoảng trắng
 *       với {@code app.has_text}.
 * </ul>
 *
 * <p>Độ dài đếm theo ký tự Unicode, như {@code VARCHAR(n)} của Postgres. Mọi ô sai được báo trong
 * một lần, theo thứ tự của form. Mỗi ô tối đa một lỗi.
 */
final class InfoPageInputRules {

  static final int TITLE_MAX_LENGTH = 120;
  static final int SEO_DESCRIPTION_MAX_LENGTH = 160;
  static final int BODY_MAX_LENGTH = 20_000;

  private static final String ENGLISH = "en";
  private static final String PAGE_WITH_IMAGE = "about";

  private static final String NOT_NULL = "must not be null";
  private static final String REQUIRED = "must not be blank";
  private static final String ALL_OR_NONE =
      "must not be blank when another field of this language has content";

  private InfoPageInputRules() {}

  /**
   * @param page mã của trang đang lưu
   * @param locales mã của {@code app.locales}, theo {@code position}
   * @return những ngôn ngữ có nội dung, đã bỏ khoảng trắng đầu và cuối, theo thứ tự của {@code
   *     locales}
   * @throws BadRequestException {@link ErrorCode#VALIDATION_FAILED} với mọi ô sai
   */
  static Map<String, InfoPageTranslation> check(
      String page, UpdateInfoPageInput input, List<String> locales) {
    Errors errors = new Errors();
    Map<String, InfoPageTranslation> translations =
        translations(input.translations(), locales, errors);
    checkImage(page, input.imageId(), errors);
    if (input.version() == null) {
      errors.add("version", null, NOT_NULL);
    }
    errors.throwIfAny();
    return translations;
  }

  private static Map<String, InfoPageTranslation> translations(
      Map<String, InfoPageTranslation> sent, List<String> locales, Errors errors) {
    Map<String, InfoPageTranslation> translations = new LinkedHashMap<>();
    if (sent == null) {
      errors.add("translations", null, NOT_NULL);
      return translations;
    }
    for (String locale : locales) {
      String path = "translations." + locale;
      if (!sent.containsKey(locale)) {
        errors.add(path, null, "must be present; null when it has no content");
        continue;
      }
      InfoPageTranslation translation =
          translation(path, sent.get(locale), ENGLISH.equals(locale), errors);
      if (translation != null) {
        translations.put(locale, translation);
      }
    }
    sent.keySet().stream()
        .filter(locale -> !locales.contains(locale))
        .forEach(
            locale -> errors.add("translations." + locale, null, "is not a language of the site"));
    return translations;
  }

  /** Nội dung đã chuẩn hóa của một ngôn ngữ; {@code null} khi nó không có nội dung. */
  private static InfoPageTranslation translation(
      String path, InfoPageTranslation sent, boolean isRequired, Errors errors) {
    String title = sent == null ? null : RouteInputRules.strip(sent.title());
    String seoDescription = sent == null ? null : RouteInputRules.strip(sent.seoDescription());
    String body = sent == null ? null : RouteInputRules.strip(sent.body());
    if (!isRequired && title == null && seoDescription == null && body == null) {
      return null;
    }
    String whenBlank = isRequired ? REQUIRED : ALL_OR_NONE;
    if (title == null) {
      errors.add(path + ".title", null, whenBlank);
    } else {
      errors.checkLength(path + ".title", sent.title(), title, TITLE_MAX_LENGTH);
    }
    if (seoDescription == null) {
      errors.add(path + ".seoDescription", null, whenBlank);
    } else {
      errors.checkLength(
          path + ".seoDescription",
          sent.seoDescription(),
          seoDescription,
          SEO_DESCRIPTION_MAX_LENGTH);
    }
    if (body == null) {
      errors.add(path + ".body", null, whenBlank);
    } else {
      checkMarkdown(path + ".body", body, BODY_MAX_LENGTH, errors);
    }
    return new InfoPageTranslation(title, seoDescription, body);
  }

  /**
   * Độ dài, rồi link, của một ô Markdown: nội dung trang, hay câu trả lời của FAQ. Lỗi không chép
   * lại nội dung: {@code rejectedValue} là số ký tự, hay đích sai đầu tiên, là phần cần tìm trong
   * một nội dung dài.
   */
  static void checkMarkdown(String field, String markdown, int maxLength, Errors errors) {
    int length = markdown.codePointCount(0, markdown.length());
    if (length > maxLength) {
      errors.add(field, length, "must be at most %d characters".formatted(maxLength));
      return;
    }
    MarkdownLinks.find(markdown).stream()
        .filter(link -> !link.accepted())
        .map(Link::target)
        .findFirst()
        .ifPresent(
            target ->
                errors.add(
                    field,
                    target,
                    "must have only links to a path like /contact, https:// or mailto:"));
  }

  private static void checkImage(String page, UUID imageId, Errors errors) {
    if (imageId != null && !PAGE_WITH_IMAGE.equals(page)) {
      errors.add("imageId", imageId, "must be null: only the page about has an image");
    }
  }
}
