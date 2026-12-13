package com.tungph7.learnpostgres.feature.media.service;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;

/**
 * Chạy trong một JVM con có {@code -Xmx}, cho test bộ nhớ của {@link ImageNormalizerTest}: chuẩn
 * hóa file ở {@code args[0]}, in rộng x cao của ảnh ra, và thoát với {@link #OUT_OF_MEMORY} khi hết
 * heap. Heap của JVM con chứa cả file vào, nên đo đúng cái một ảnh chiếm.
 */
final class HeapProbe {

  static final int OUT_OF_MEMORY = 3;

  private HeapProbe() {}

  public static void main(String[] args) throws IOException {
    byte[] bytes = Files.readAllBytes(Path.of(args[0]));
    try {
      NormalizedImage image = new ImageNormalizer().normalize(bytes);
      System.out.println(image.width() + "x" + image.height());
    } catch (OutOfMemoryError e) {
      System.out.println("OutOfMemoryError: " + e.getMessage());
      System.exit(OUT_OF_MEMORY);
    }
  }
}
