package com.tungph7.learnpostgres.feature.media.service;

import java.util.Arrays;
import java.util.Optional;

/**
 * Định dạng ảnh mà api nhận khi tải lên: chỉ JPEG và PNG (NFR13 của PCAR-52).
 *
 * <p>Nhận ra theo các byte đầu của file, không theo đuôi file hay {@code Content-Type} mà client
 * gửi. Mọi loại khác không có signature nào dưới đây, nên bị từ chối trước khi gọi reader nào: WebP
 * ở mọi dạng, SVG, GIF, HEIC. api bỏ WebP ngày 2026-12-15 (PR #63 của PCAR-57): reader WebP của
 * TwelveMonkeys giải mã mọi chunk ảnh có trong file, theo cỡ ghi trong chính chunk đó, và không
 * dừng được giữa chừng.
 */
public enum ImageFormat {
  /** {@code FF D8 FF}: Start Of Image, rồi marker kế tiếp. */
  JPEG("jpeg"),
  /** Signature 8 byte của PNG. */
  PNG("png");

  private static final byte[] JPEG_SIGNATURE = {(byte) 0xFF, (byte) 0xD8, (byte) 0xFF};
  private static final byte[] PNG_SIGNATURE = {
    (byte) 0x89, 'P', 'N', 'G', (byte) 0x0D, (byte) 0x0A, (byte) 0x1A, (byte) 0x0A
  };

  private final String imageIoName;

  ImageFormat(String imageIoName) {
    this.imageIoName = imageIoName;
  }

  /** Tên định dạng của ImageIO, cho {@code ImageIO.getImageReadersByFormatName}. */
  String imageIoName() {
    return imageIoName;
  }

  /**
   * @return định dạng mà các byte đầu của {@code bytes} khai, hay rỗng với mọi loại khác
   */
  public static Optional<ImageFormat> detect(byte[] bytes) {
    if (startsWith(bytes, JPEG_SIGNATURE)) {
      return Optional.of(JPEG);
    }
    if (startsWith(bytes, PNG_SIGNATURE)) {
      return Optional.of(PNG);
    }
    return Optional.empty();
  }

  private static boolean startsWith(byte[] bytes, byte[] signature) {
    return bytes.length >= signature.length
        && Arrays.equals(bytes, 0, signature.length, signature, 0, signature.length);
  }
}
