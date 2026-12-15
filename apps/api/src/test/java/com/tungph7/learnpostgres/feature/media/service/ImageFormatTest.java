package com.tungph7.learnpostgres.feature.media.service;

import static org.assertj.core.api.Assertions.assertThat;

import java.nio.charset.StandardCharsets;

import org.junit.jupiter.api.Test;

/**
 * Định dạng ảnh theo các byte đầu, không theo đuôi file hay Content-Type (NFR13 của PCAR-52): chỉ
 * JPEG và PNG.
 */
class ImageFormatTest {

  private static byte[] bytes(int... values) {
    byte[] result = new byte[values.length];
    for (int i = 0; i < values.length; i++) {
      result[i] = (byte) values[i];
    }
    return result;
  }

  private static byte[] ascii(String text) {
    return text.getBytes(StandardCharsets.ISO_8859_1);
  }

  @Test
  void detect_jpegStartOfImageMarker_isJpeg() {
    assertThat(ImageFormat.detect(bytes(0xFF, 0xD8, 0xFF, 0xE0, 0, 0x10)))
        .contains(ImageFormat.JPEG);
  }

  @Test
  void detect_pngSignature_isPng() {
    assertThat(ImageFormat.detect(bytes(0x89, 'P', 'N', 'G', 0x0D, 0x0A, 0x1A, 0x0A, 0, 0)))
        .contains(ImageFormat.PNG);
  }

  /** api không nhận WebP ở dạng nào (NFR13 của PCAR-52, chọn ngày 2026-12-15 trên PR #63). */
  @Test
  void detect_riffContainerOfWebp_isEmpty() {
    assertThat(ImageFormat.detect(ascii("RIFF$\0\0\0WEBPVP8 "))).isEmpty();
    assertThat(ImageFormat.detect(ascii("RIFF$\0\0\0WEBPVP8L"))).isEmpty();
    assertThat(ImageFormat.detect(ascii("RIFF$\0\0\0WEBPVP8X"))).isEmpty();
  }

  @Test
  void imageFormats_areJpegAndPngOnly() {
    assertThat(ImageFormat.values()).containsExactly(ImageFormat.JPEG, ImageFormat.PNG);
  }

  @Test
  void detect_riffContainerOfAnotherKind_isEmpty() {
    assertThat(ImageFormat.detect(ascii("RIFF$\0\0\0WAVEfmt "))).isEmpty();
  }

  @Test
  void detect_textFileNamedDotJpg_isEmpty() {
    assertThat(ImageFormat.detect(ascii("Hello, this is not a photo.\n"))).isEmpty();
  }

  @Test
  void detect_gif_isEmpty() {
    assertThat(ImageFormat.detect(ascii("GIF89a\u0001\0\u0001\0"))).isEmpty();
  }

  @Test
  void detect_svg_isEmpty() {
    assertThat(ImageFormat.detect(ascii("<svg xmlns=\"http://www.w3.org/2000/svg\"/>"))).isEmpty();
  }

  @Test
  void detect_heic_isEmpty() {
    assertThat(ImageFormat.detect(bytes(0, 0, 0, 0x18, 'f', 't', 'y', 'p', 'h', 'e', 'i', 'c')))
        .isEmpty();
  }

  @Test
  void detect_shorterThanAnySignature_isEmpty() {
    assertThat(ImageFormat.detect(bytes(0xFF, 0xD8))).isEmpty();
    assertThat(ImageFormat.detect(new byte[0])).isEmpty();
  }

  @Test
  void detect_jpegMarkerNotAtTheStart_isEmpty() {
    assertThat(ImageFormat.detect(bytes(' ', 0xFF, 0xD8, 0xFF, 0xE0))).isEmpty();
  }
}
