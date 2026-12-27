package com.tungph7.learnpostgres.feature.site.service;

import java.util.regex.Pattern;

import com.tungph7.learnpostgres.common.error.BadRequestException;
import com.tungph7.learnpostgres.common.error.ErrorCode;
import com.tungph7.learnpostgres.feature.route.service.RouteInputRules.Errors;
import com.tungph7.learnpostgres.feature.site.dto.UpdateBrandInput;

/**
 * Luật của một lần lưu thương hiệu ở api (API Contract "Thương hiệu của admin" của plan PCAR-152;
 * AC26, NFR7, NFR9), dù admin đã kiểm:
 *
 * <ul>
 *   <li>tên là một dòng chữ, 1–60 ký tự;
 *   <li>email trống, hay đúng một địa chỉ tối đa 254 ký tự, không có ký tự nào thêm được gì vào
 *       link {@code mailto:}.
 * </ul>
 *
 * <p>Luật ở đây không lỏng hơn {@code siteSettingsSchema} của web: web bỏ cả cài đặt site khi tên
 * trống hay quá dài. Vì vậy khoảng trắng đầu và cuối được bỏ như {@code trim()} của JavaScript, và
 * độ dài đếm theo đơn vị UTF-16. Nó cũng không lỏng hơn CHECK của V21 và V25: lỗi của CHECK ghi cả
 * dòng, có email, vào log (NFR10).
 */
final class BrandInputRules {

  static final int NAME_MAX_LENGTH = 60;
  static final int EMAIL_MAX_LENGTH = 254;

  /** Có một ký tự thấy được: không chỉ khoảng trắng, ký tự điều khiển hay ký tự rộng bằng không. */
  private static final Pattern VISIBLE = Pattern.compile("[^\\s\\p{Z}\\p{Cc}\\p{Cf}]");

  private static final Pattern CONTROL = Pattern.compile("\\p{Cc}");

  /** Ký tự bị cấm của {@code ck_site_settings_contact_email_format}, và mọi ký tự không thấy. */
  private static final String EMAIL_PART = "[^\\s\\p{Z}\\p{Cc}\\p{Cf}@?&%#,;:<>()\"\\\\]+";

  private static final Pattern EMAIL = Pattern.compile(EMAIL_PART + "@" + EMAIL_PART);

  private BrandInputRules() {}

  /**
   * Thương hiệu đã chuẩn hóa.
   *
   * @param email {@code null}: không có email
   */
  record Brand(String name, String email) {}

  /**
   * @throws BadRequestException {@link ErrorCode#VALIDATION_FAILED} với mọi ô sai
   */
  static Brand check(UpdateBrandInput input) {
    Errors errors = new Errors();
    String name = name(input.brandName(), errors);
    String email = email(input.email(), errors);
    if (input.version() == null) {
      errors.add("version", null, "must not be null");
    }
    errors.throwIfAny();
    return new Brand(name, email);
  }

  private static String name(String sent, Errors errors) {
    String name = trim(sent);
    if (!VISIBLE.matcher(name).find()) {
      errors.add("brandName", sent, "must not be blank");
    } else if (name.length() > NAME_MAX_LENGTH) {
      errors.add("brandName", sent, tooLong(NAME_MAX_LENGTH));
    } else if (CONTROL.matcher(name).find()) {
      errors.add("brandName", sent, "must be one line of text");
    }
    return name;
  }

  private static String email(String sent, Errors errors) {
    String email = trim(sent);
    if (email.isEmpty()) {
      return null;
    }
    if (email.length() > EMAIL_MAX_LENGTH) {
      errors.add("email", sent, tooLong(EMAIL_MAX_LENGTH));
    } else if (!EMAIL.matcher(email).matches()) {
      errors.add("email", sent, "must be one email address");
    }
    return email;
  }

  /** Bỏ khoảng trắng Unicode và BOM ở đầu và cuối; {@code null} thành chuỗi trống. */
  private static String trim(String text) {
    if (text == null) {
      return "";
    }
    int start = 0;
    int end = text.length();
    while (start < end && isSpace(text.charAt(start))) {
      start++;
    }
    while (end > start && isSpace(text.charAt(end - 1))) {
      end--;
    }
    return text.substring(start, end);
  }

  private static boolean isSpace(char c) {
    return Character.isWhitespace(c) || Character.isSpaceChar(c) || c == '\uFEFF';
  }

  private static String tooLong(int max) {
    return "must be at most %d characters".formatted(max);
  }
}
