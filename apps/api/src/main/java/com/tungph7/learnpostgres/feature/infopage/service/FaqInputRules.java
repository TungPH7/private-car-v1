package com.tungph7.learnpostgres.feature.infopage.service;

import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

import com.tungph7.learnpostgres.common.error.BadRequestException;
import com.tungph7.learnpostgres.common.error.ErrorCode;
import com.tungph7.learnpostgres.feature.infopage.dto.FaqItemInput;
import com.tungph7.learnpostgres.feature.infopage.dto.FaqListInput;
import com.tungph7.learnpostgres.feature.infopage.dto.FaqTranslation;
import com.tungph7.learnpostgres.feature.infopage.dto.UpdateFaqItemInput;
import com.tungph7.learnpostgres.feature.route.service.RouteInputRules;
import com.tungph7.learnpostgres.feature.route.service.RouteInputRules.Errors;

/**
 * Luật của một lần lưu FAQ ở api (API Contract "FAQ của admin" của plan PCAR-152; AC21, NFR7), dù
 * admin đã kiểm:
 *
 * <ul>
 *   <li>nhóm là một trong bốn nhóm của {@code app.faq_items};
 *   <li>tiếng Anh có đủ câu hỏi và câu trả lời; ngôn ngữ khác có đủ cả hai, hay trống cả hai;
 *   <li>câu hỏi tối đa 200 ký tự, câu trả lời 2.000, và link của câu trả lời như nội dung trang
 *       ({@link InfoPageInputRules#checkMarkdown});
 *   <li>mọi ngôn ngữ của {@code app.locales} có mặt trong {@code translations}, và khoảng trắng đầu
 *       và cuối của mỗi ô bị bỏ, như {@link InfoPageInputRules}.
 * </ul>
 *
 * <p>Mọi ô sai được báo trong một lần, theo thứ tự của hộp thoại. Mỗi ô tối đa một lỗi.
 */
final class FaqInputRules {

  static final int QUESTION_MAX_LENGTH = 200;
  static final int ANSWER_MAX_LENGTH = 2_000;

  private static final List<String> GROUPS = List.of("booking", "prices", "airport", "changes");
  private static final String ENGLISH = "en";

  private static final String NOT_NULL = "must not be null";
  private static final String REQUIRED = "must not be blank";
  private static final String ALL_OR_NONE =
      "must not be blank when the other field of this language has content";

  private FaqInputRules() {}

  /**
   * Kiểm một câu mới.
   *
   * @param locales mã của {@code app.locales}, theo {@code position}
   * @return những ngôn ngữ có nội dung, đã bỏ khoảng trắng đầu và cuối, theo thứ tự của {@code
   *     locales}
   * @throws BadRequestException {@link ErrorCode#VALIDATION_FAILED} với mọi ô sai
   */
  static Map<String, FaqTranslation> check(FaqItemInput input, List<String> locales) {
    Errors errors = new Errors();
    Map<String, FaqTranslation> translations = item(input, locales, errors);
    errors.throwIfAny();
    return translations;
  }

  /** Như {@link #check(FaqItemInput, List)}, với lần sửa một câu: {@code version} cũng phải có. */
  static Map<String, FaqTranslation> check(UpdateFaqItemInput input, List<String> locales) {
    Errors errors = new Errors();
    Map<String, FaqTranslation> translations = item(input.item(), locales, errors);
    requirePresent("version", input.version(), errors);
    errors.throwIfAny();
    return translations;
  }

  /**
   * Kiểm hình dạng của danh sách: mỗi dòng đủ ba phần, mỗi câu một lần. Tập câu và {@code version}
   * có khớp DB không là việc của {@code FaqService}, dưới khóa.
   *
   * @throws BadRequestException {@link ErrorCode#VALIDATION_FAILED} với mọi ô sai
   */
  static void checkList(FaqListInput input) {
    Errors errors = new Errors();
    requirePresent("items", input.items(), errors);
    errors.throwIfAny();
    Set<UUID> seen = new HashSet<>();
    for (int i = 0; i < input.items().size(); i++) {
      String path = "items[" + i + "]";
      FaqListInput.Entry entry = input.items().get(i);
      if (entry == null) {
        errors.add(path, null, NOT_NULL);
        continue;
      }
      requirePresent(path + ".id", entry.id(), errors);
      if (entry.id() != null && !seen.add(entry.id())) {
        errors.add(path + ".id", entry.id(), "must list each question once");
      }
      requirePresent(path + ".isVisible", entry.isVisible(), errors);
      requirePresent(path + ".version", entry.version(), errors);
    }
    errors.throwIfAny();
  }

  private static Map<String, FaqTranslation> item(
      FaqItemInput input, List<String> locales, Errors errors) {
    if (input.group() == null || !GROUPS.contains(input.group())) {
      errors.add("group", input.group(), "must be one of " + String.join(", ", GROUPS));
    }
    requirePresent("isVisible", input.isVisible(), errors);
    return translations(input.translations(), locales, errors);
  }

  private static Map<String, FaqTranslation> translations(
      Map<String, FaqTranslation> sent, List<String> locales, Errors errors) {
    Map<String, FaqTranslation> translations = new LinkedHashMap<>();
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
      FaqTranslation translation =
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
  private static FaqTranslation translation(
      String path, FaqTranslation sent, boolean isRequired, Errors errors) {
    String question = sent == null ? null : RouteInputRules.strip(sent.question());
    String answer = sent == null ? null : RouteInputRules.strip(sent.answer());
    if (!isRequired && question == null && answer == null) {
      return null;
    }
    String whenBlank = isRequired ? REQUIRED : ALL_OR_NONE;
    if (question == null) {
      errors.add(path + ".question", null, whenBlank);
    } else {
      errors.checkLength(path + ".question", sent.question(), question, QUESTION_MAX_LENGTH);
    }
    if (answer == null) {
      errors.add(path + ".answer", null, whenBlank);
    } else {
      InfoPageInputRules.checkMarkdown(path + ".answer", answer, ANSWER_MAX_LENGTH, errors);
    }
    return new FaqTranslation(question, answer);
  }

  private static void requirePresent(String field, Object value, Errors errors) {
    if (value == null) {
      errors.add(field, null, NOT_NULL);
    }
  }
}
