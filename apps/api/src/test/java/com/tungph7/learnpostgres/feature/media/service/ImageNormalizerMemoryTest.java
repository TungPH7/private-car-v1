package com.tungph7.learnpostgres.feature.media.service;

import static org.assertj.core.api.Assertions.assertThat;

import java.awt.image.BufferedImage;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.concurrent.TimeUnit;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

/**
 * Bộ nhớ của một ảnh (NFR7 của PCAR-52): ảnh lớn nhất mà api nhận giải mã được trong 150 MB heap.
 *
 * <p>Mỗi ảnh chuẩn hóa trong một JVM con có {@code -Xmx150m} và G1 như container của api ({@link
 * HeapProbe}). Heap đó chứa cả JVM, file vào và ảnh ra, nên ảnh qua được thì chiếm dưới 150 MB. Đếm
 * byte cấp phát trong JVM của test thì tính cả rác, nên không đo được đỉnh của heap.
 */
class ImageNormalizerMemoryTest {

  private static final String MAX_HEAP = "-Xmx150m";
  private static final long PROBE_TIMEOUT_SECONDS = 120;

  @TempDir Path dir;

  // ==== 10.000 x 5.000: lấy 1 điểm của mỗi 4 ================================

  @Test
  void normalize_jpegOf10000By5000_fitsIn150MegabytesOfHeap() throws Exception {
    BufferedImage big = new BufferedImage(10_000, 5_000, BufferedImage.TYPE_3BYTE_BGR);

    assertThat(probe(ImageFixtures.jpeg(big))).isEqualTo("2048x1024");
  }

  @Test
  void normalize_pngOf10000By5000_fitsIn150MegabytesOfHeap() throws Exception {
    byte[] source = ImageFixtures.pngRows(10_000, 5_000, y -> (y * 31) & 0xFFFFFF);

    assertThat(probe(source)).isEqualTo("2048x1024");
  }

  @Test
  void normalize_lossyWebpOf10000By5000_fitsIn150MegabytesOfHeap() throws Exception {
    // VP8 giải mã theo từng hàng macroblock, nên WebP lossy không alpha nhận tới 50 MP.
    byte[] source = ImageFixtures.webpResource("lossy-10000x5000.webp");

    assertThat(probe(source)).isEqualTo("2048x1024");
  }

  // ==== 6.000 x 4.000: WebP lớn nhất giải mã ở kích thước gốc =================
  // WebP lossless và WebP có alpha 10.000 x 5.000 bị từ chối trước khi giải mã
  // (ImageNormalizerTest).

  @Test
  void normalize_webpOf6000By4000_fitsIn150MegabytesOfHeap() throws Exception {
    byte[] source = ImageFixtures.webp(6000, 4000, false, ImageNormalizerMemoryTest::noise);

    assertThat(probe(source)).isEqualTo("2048x1365");
  }

  @Test
  void normalize_transparentWebpOf6000By4000_fitsIn150MegabytesOfHeap() throws Exception {
    byte[] source =
        ImageFixtures.webp(6000, 4000, true, ImageNormalizerMemoryTest::transparentNoise);

    assertThat(probe(source)).isEqualTo("2048x1365");
  }

  @Test
  void normalize_transparentLossyWebpOf6000By4000_fitsIn150MegabytesOfHeap() throws Exception {
    byte[] source = ImageFixtures.webpResource("lossy-alpha-6000x4000.webp");

    assertThat(probe(source)).isEqualTo("2048x1365");
  }

  // ==== 4.095 x 4.095: ảnh lớn nhất giải mã không lấy mẫu ======================

  @Test
  void normalize_jpegOf4095Square_fitsIn150MegabytesOfHeap() throws Exception {
    BufferedImage big = new BufferedImage(4095, 4095, BufferedImage.TYPE_3BYTE_BGR);

    assertThat(probe(ImageFixtures.jpeg(big))).isEqualTo("2048x2048");
  }

  @Test
  void normalize_transparentPngOf4095Square_fitsIn150MegabytesOfHeap() throws Exception {
    BufferedImage big = new BufferedImage(4095, 4095, BufferedImage.TYPE_INT_ARGB);

    assertThat(probe(ImageFixtures.png(big))).isEqualTo("2048x2048");
  }

  @Test
  void normalize_webpOf4095Square_fitsIn150MegabytesOfHeap() throws Exception {
    byte[] source = ImageFixtures.webp(4095, 4095, false, ImageNormalizerMemoryTest::noise);

    assertThat(probe(source)).isEqualTo("2048x2048");
  }

  @Test
  void normalize_transparentWebpOf4095Square_fitsIn150MegabytesOfHeap() throws Exception {
    byte[] source =
        ImageFixtures.webp(4095, 4095, true, ImageNormalizerMemoryTest::transparentNoise);

    assertThat(probe(source)).isEqualTo("2048x2048");
  }

  /** Đen hay trắng, đặc hay trong suốt hẳn, theo vị trí. */
  private static int transparentNoise(int x, int y) {
    return (x + y) % 3 == 0 ? noise(x, y) & 0x00FFFFFF : noise(x, y);
  }

  /** Đen hay trắng theo vị trí, không lặp lại theo hàng hay cột. */
  private static int noise(int x, int y) {
    return (x * 7 + y * 13) % 5 < 2 ? 0xFF000000 : 0xFFFFFFFF;
  }

  /**
   * Chuẩn hóa {@code source} trong một JVM con có {@value #MAX_HEAP}.
   *
   * @return rộng x cao của ảnh ra
   */
  private String probe(byte[] source) throws IOException, InterruptedException {
    Path file = dir.resolve("source.bin");
    Files.write(file, source);
    Path java = Path.of(System.getProperty("java.home"), "bin", "java");
    Process process =
        new ProcessBuilder(
                java.toString(),
                MAX_HEAP,
                "-XX:+UseG1GC",
                "-Djava.awt.headless=true",
                "-cp",
                System.getProperty("java.class.path"),
                HeapProbe.class.getName(),
                file.toString())
            .redirectErrorStream(true)
            .start();
    String output = new String(process.getInputStream().readAllBytes(), StandardCharsets.UTF_8);
    assertThat(process.waitFor(PROBE_TIMEOUT_SECONDS, TimeUnit.SECONDS)).as("probe ended").isTrue();
    assertThat(process.exitValue()).as("probe exit code; output:%n%s", output).isZero();
    return output.strip();
  }
}
