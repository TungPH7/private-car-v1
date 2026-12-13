package com.tungph7.learnpostgres.feature.media.service;

/**
 * Bản chuẩn hóa của một ảnh tải lên: JPEG sRGB, cạnh dài tối đa 2.048 px, không metadata (NFR13 của
 * PCAR-52). API tải ảnh lên đưa {@code bytes} lên nơi lưu, và ghi {@code width}, {@code height},
 * {@code contentType} vào {@code app.images}.
 *
 * @param bytes các byte của file JPEG
 * @param width chiều rộng, px
 * @param height chiều cao, px
 * @param contentType kiểu của file: luôn {@value #JPEG}
 */
public record NormalizedImage(byte[] bytes, int width, int height, String contentType) {

  /** Kiểu của mọi bản chuẩn hóa. */
  public static final String JPEG = "image/jpeg";
}
