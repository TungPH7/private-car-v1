package com.tungph7.learnpostgres.feature.fleet.domain;

import java.util.Locale;
import java.util.Optional;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Tên file của một ảnh chân dung trong đường dẫn: {@code {key}-{small|large}.jpg}.
 *
 * @param key 32 chữ hex thường
 * @param size cỡ của ảnh
 */
public record DriverPhotoFile(String key, DriverPhotoSize size) {

  private static final Pattern NAME = Pattern.compile("([0-9a-f]{32})-(small|large)\\.jpg");

  /**
   * @param name đoạn cuối của đường dẫn, chưa kiểm
   * @return rỗng với mọi tên không khớp cả chuỗi
   */
  public static Optional<DriverPhotoFile> parse(String name) {
    if (name == null) {
      return Optional.empty();
    }
    Matcher matcher = NAME.matcher(name);
    if (!matcher.matches()) {
      return Optional.empty();
    }
    return Optional.of(
        new DriverPhotoFile(
            matcher.group(1), DriverPhotoSize.valueOf(matcher.group(2).toUpperCase(Locale.ROOT))));
  }

  /** Tên file mà {@link #parse} đọc lại được. */
  public String name() {
    return key + "-" + size.name().toLowerCase(Locale.ROOT) + ".jpg";
  }
}
