package com.tungph7.learnpostgres.feature.media.service;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;

/**
 * Chạy trong JVM con của {@link ImageNormalizerMemoryTest}: chuẩn hóa file ở {@code args[0]}, hay
 * chỉ chạy các bước sau bước 2 khi {@code args[1]} là {@value #SKIP_STRUCTURE_CHECK}, rồi in hai
 * dòng:
 *
 * <ol>
 *   <li>rộng x cao của ảnh ra;
 *   <li>{@code native <byte>}: phần tăng của {@code VmHWM} so với {@code VmRSS} ngay trước lần
 *       chuẩn hóa, đọc ở {@code /proc/self/status}; hay {@code native unknown} ở máy không có
 *       {@code /proc}, như Windows.
 * </ol>
 *
 * <p>JVM con chạy với {@code -Xms} bằng {@code -Xmx} và {@code -XX:+AlwaysPreTouch}: heap đã nằm
 * sẵn trong bộ nhớ trước lần chuẩn hóa, nên phần tăng của {@code VmHWM} là bộ nhớ ngoài heap, như
 * bộ đệm hệ số của libjpeg. Thoát với {@link #OUT_OF_MEMORY} khi hết heap.
 */
final class MemoryProbe {

  static final int OUT_OF_MEMORY = 3;

  /**
   * {@code args[1]} này bỏ qua bước 1 và 2 của {@link ImageNormalizer}: chỉ chạy các bước sau chúng
   * ({@link ImageNormalizer#normalizeChecked}), để thử lớp chặn thứ hai với file mà bước 2 từ chối.
   */
  static final String SKIP_STRUCTURE_CHECK = "--skip-structure-check";

  private static final Path STATUS = Path.of("/proc/self/status");
  private static final Path CLEAR_REFS = Path.of("/proc/self/clear_refs");
  private static final long KIBIBYTE = 1024;

  private MemoryProbe() {}

  public static void main(String[] args) throws IOException {
    byte[] bytes = Files.readAllBytes(Path.of(args[0]));
    boolean skipStructureCheck = args.length > 1 && SKIP_STRUCTURE_CHECK.equals(args[1]);
    ImageNormalizer normalizer = new ImageNormalizer();
    warmUp(normalizer);
    System.gc();
    resetPeakResidentSize();
    long residentBefore = statusKibibytes("VmRSS:");
    try {
      NormalizedImage image =
          skipStructureCheck
              ? normalizer.normalizeChecked(ImageFormat.detect(bytes).orElseThrow(), bytes)
              : normalizer.normalize(bytes);
      long peakResident = statusKibibytes("VmHWM:");
      System.out.println(image.width() + "x" + image.height());
      System.out.println(
          residentBefore < 0 || peakResident < 0
              ? "native unknown"
              : "native " + (peakResident - residentBefore) * KIBIBYTE);
    } catch (OutOfMemoryError e) {
      System.out.println("OutOfMemoryError: " + e.getMessage());
      System.exit(OUT_OF_MEMORY);
    }
  }

  /** Nạp class và thư viện native của mỗi reader trước, để chúng không bị tính vào lần đo. */
  private static void warmUp(ImageNormalizer normalizer) {
    normalizer.normalize(ImageFixtures.jpeg(ImageFixtures.rgb(16, 16, (x, y) -> 0)));
    normalizer.normalize(ImageFixtures.progressiveJpeg(16, 16, 3, 1));
    normalizer.normalize(ImageFixtures.progressiveJpeg(16, 16, 4, 1));
    normalizer.normalize(ImageFixtures.png(ImageFixtures.argb(16, 16, (x, y) -> 0)));
    normalizer.normalize(ImageFixtures.png16Rows(16, 16, true, y -> 0));
  }

  /**
   * Đặt {@code VmHWM} về {@code VmRSS} hiện tại (Linux 4.0 trở lên). Không làm được thì {@code
   * VmHWM} còn tính cả đỉnh lúc JVM khởi động, nên phần tăng đo được chỉ lớn hơn, không nhỏ hơn.
   */
  private static void resetPeakResidentSize() {
    try {
      Files.writeString(CLEAR_REFS, "5");
    } catch (IOException | UnsupportedOperationException | SecurityException e) {
      // Không có /proc, hay không được ghi: xem trên.
    }
  }

  /**
   * @return giá trị, theo KiB, của dòng {@code field} trong {@code /proc/self/status}, hay -1 khi
   *     không đọc được
   */
  private static long statusKibibytes(String field) {
    try {
      for (String line : Files.readAllLines(STATUS)) {
        if (line.startsWith(field)) {
          return Long.parseLong(line.substring(field.length()).replace("kB", "").strip());
        }
      }
    } catch (IOException | NumberFormatException e) {
      return -1;
    }
    return -1;
  }
}
