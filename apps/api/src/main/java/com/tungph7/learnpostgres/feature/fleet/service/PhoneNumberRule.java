package com.tungph7.learnpostgres.feature.fleet.service;

import java.text.Normalizer;
import java.util.regex.Pattern;

/**
 * Luật nhận ra số điện thoại trong chữ về tài xế (AC16, NFR8 của PCAR-154). Admin có một bản
 * TypeScript của luật này, và test của hai app đọc cùng {@code
 * e2e/contract/driver-text-examples.json}: sửa luật thì sửa ở đó trước.
 *
 * <p>Chữ được đổi về NFKC chỉ để tìm số, nên số toàn khổ như {@code ０９０} cũng bị nhận ra; chữ được
 * lưu vẫn là chữ đã gõ.
 */
final class PhoneNumberRule {

  /** Từ chừng này chữ số trong một dãy là số điện thoại; "2012 đến 2024" có hai dãy bốn số. */
  private static final int PHONE_DIGITS = 9;

  /**
   * Thứ không cắt đứt một dãy số: dấu cách mọi loại, tab, gạch mọi loại, dấu chấm, ngoặc tròn, dấu
   * cộng và ký tự không ai thấy. Xuống dòng thì cắt, để mỗi năm một dòng không thành số điện thoại.
   */
  private static final String BETWEEN = "[\\t\\p{Zs}\\p{Pd}\\p{Cf}.()+\\u2212]*";

  /** Số lần lặp cố định: một dãy dài hơn cũng khớp, và regex không đệ quy theo độ dài của chữ. */
  private static final Pattern PHONE =
      Pattern.compile("\\p{Nd}(?:" + BETWEEN + "\\p{Nd}){" + (PHONE_DIGITS - 1) + "}");

  private static final Pattern DIGIT = Pattern.compile("\\p{Nd}");

  private PhoneNumberRule() {}

  /** Chữ có một dãy từ 9 chữ số trở lên. */
  static boolean hasPhoneNumber(String text) {
    return PHONE.matcher(normalized(text)).find();
  }

  /** Chữ có một chữ số bất kỳ: tên gọi không được có. */
  static boolean hasDigit(String text) {
    return DIGIT.matcher(normalized(text)).find();
  }

  private static String normalized(String text) {
    return Normalizer.normalize(text, Normalizer.Form.NFKC);
  }
}
