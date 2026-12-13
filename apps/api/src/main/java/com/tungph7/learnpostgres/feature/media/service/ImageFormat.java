package com.tungph7.learnpostgres.feature.media.service;

import java.util.Arrays;
import java.util.Optional;

/**
 * Định dạng ảnh mà api nhận khi tải lên: JPEG, PNG và WebP (NFR13 của PCAR-52).
 *
 * <p>Nhận ra theo các byte đầu của file, không theo đuôi file hay {@code Content-Type} mà client
 * gửi. SVG, GIF, HEIC và mọi loại khác không có signature nào dưới đây, nên bị từ chối.
 */
public enum ImageFormat {
  /** {@code FF D8 FF}: Start Of Image, rồi marker kế tiếp. */
  JPEG("jpeg"),
  /** Signature 8 byte của PNG. */
  PNG("png"),
  /** {@code RIFF} rồi 4 byte kích thước rồi {@code WEBP}. */
  WEBP("webp");

  private static final byte[] JPEG_SIGNATURE = {(byte) 0xFF, (byte) 0xD8, (byte) 0xFF};
  private static final byte[] PNG_SIGNATURE = {
    (byte) 0x89, 'P', 'N', 'G', (byte) 0x0D, (byte) 0x0A, (byte) 0x1A, (byte) 0x0A
  };
  private static final byte[] RIFF = {'R', 'I', 'F', 'F'};
  private static final byte[] WEBP_FORM = {'W', 'E', 'B', 'P'};

  /** Vị trí của {@code WEBP} trong header RIFF: sau {@code RIFF} và 4 byte kích thước. */
  private static final int WEBP_FORM_OFFSET = 8;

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
    if (startsWith(bytes, 0, JPEG_SIGNATURE)) {
      return Optional.of(JPEG);
    }
    if (startsWith(bytes, 0, PNG_SIGNATURE)) {
      return Optional.of(PNG);
    }
    if (startsWith(bytes, 0, RIFF) && startsWith(bytes, WEBP_FORM_OFFSET, WEBP_FORM)) {
      return Optional.of(WEBP);
    }
    return Optional.empty();
  }

  private static boolean startsWith(byte[] bytes, int offset, byte[] signature) {
    int end = offset + signature.length;
    return bytes.length >= end
        && Arrays.equals(bytes, offset, end, signature, 0, signature.length);
  }
}
