package com.tungph7.learnpostgres.infrastructure.media;

import java.security.SecureRandom;
import java.util.HexFormat;
import java.util.Optional;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Key của một ảnh và tên object của nó (ADR-0008; mục "Ảnh" của plan PCAR-52, phần Nơi lưu).
 *
 * <p>Key là 16 byte của {@link SecureRandom} viết thành 32 chữ hex thường. Object của nó là {@code
 * images/<key>.jpg}. Mọi bản {@link MediaStorage} kiểm key bằng {@link #requireValid} trước mọi
 * thao tác, nên không key nào mở được đường dẫn hay object khác, như {@code ../x}.
 */
public final class MediaKeys {

  /** Tiền tố của mọi object ảnh, trong bucket hay trong thư mục ở máy. */
  public static final String OBJECT_PREFIX = "images/";

  /** Đuôi của mọi object ảnh: api chỉ lưu JPEG. */
  public static final String EXTENSION = ".jpg";

  /** Số byte ngẫu nhiên của một key: 128 bit. */
  static final int KEY_BYTES = 16;

  private static final Pattern KEY = Pattern.compile("[0-9a-f]{32}");
  private static final Pattern PREFIX = Pattern.compile("[0-9a-f]{0,32}");
  private static final Pattern OBJECT_NAME = Pattern.compile("images/([0-9a-f]{32})\\.jpg");
  private static final SecureRandom RANDOM = new SecureRandom();

  /** Lỗi không nhắc lại key nhận được: key có thể đến từ URL, và không nên vào log nguyên văn. */
  private static final String INVALID_KEY = "A media key is 32 lowercase hex characters";

  private static final String INVALID_PREFIX =
      "A media key prefix is up to 32 lowercase hex characters";

  private MediaKeys() {}

  /** Một key mới: 16 byte của {@link SecureRandom}, 32 chữ hex thường. */
  public static String newKey() {
    byte[] bytes = new byte[KEY_BYTES];
    RANDOM.nextBytes(bytes);
    return HexFormat.of().formatHex(bytes);
  }

  /** {@code true} khi {@code key} khớp {@code ^[0-9a-f]{32}$}, cả chuỗi, không thừa ký tự nào. */
  public static boolean isValid(String key) {
    return key != null && KEY.matcher(key).matches();
  }

  /**
   * @return chính {@code key}
   * @throws IllegalArgumentException khi key không khớp {@code ^[0-9a-f]{32}$}
   */
  public static String requireValid(String key) {
    if (!isValid(key)) {
      throw new IllegalArgumentException(INVALID_KEY);
    }
    return key;
  }

  /**
   * @return chính {@code prefix}, từ 0 tới 32 chữ hex thường
   * @throws IllegalArgumentException với tiền tố khác
   */
  static String requireValidPrefix(String prefix) {
    if (prefix == null || !PREFIX.matcher(prefix).matches()) {
      throw new IllegalArgumentException(INVALID_PREFIX);
    }
    return prefix;
  }

  /** {@code images/<key>.jpg}, sau khi kiểm key. */
  static String objectName(String key) {
    return OBJECT_PREFIX + requireValid(key) + EXTENSION;
  }

  /** Key của một object {@code images/<key>.jpg}; rỗng với mọi tên khác. */
  static Optional<String> keyOfObjectName(String objectName) {
    Matcher matcher = OBJECT_NAME.matcher(objectName);
    return matcher.matches() ? Optional.of(matcher.group(1)) : Optional.empty();
  }
}
