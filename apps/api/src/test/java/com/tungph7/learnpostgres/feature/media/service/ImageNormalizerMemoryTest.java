package com.tungph7.learnpostgres.feature.media.service;

import static org.assertj.core.api.Assertions.assertThat;

import java.awt.image.BufferedImage;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.OptionalLong;
import java.util.concurrent.TimeUnit;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestInfo;
import org.junit.jupiter.api.io.TempDir;

/**
 * Bộ nhớ của một ảnh (NFR7 của PCAR-52): 150 MB là bộ nhớ của cả process, heap cộng bộ nhớ native
 * mà decoder cấp ngoài heap, như bộ đệm hệ số của libjpeg.
 *
 * <p>Mỗi ảnh chuẩn hóa trong một JVM con {@code -Xms150m -Xmx150m -XX:+AlwaysPreTouch} và G1
 * ({@link MemoryProbe}). Ca đạt khi không hết heap, và, ở máy có {@code /proc} như CI Linux, ảnh
 * vẫn chuẩn hóa được trong heap 150 MB trừ phần tăng của {@code VmHWM} đo được: heap mà ảnh cần
 * cộng bộ nhớ native không quá 150 MB. Ở máy không có {@code /proc}, như Windows, phần đo process
 * được bỏ qua, và phần heap vẫn chạy.
 */
class ImageNormalizerMemoryTest {

  private static final long BUDGET_MEGABYTES = 150;
  private static final long MEGABYTE = 1024 * 1024;
  private static final long PROBE_TIMEOUT_SECONDS = 180;
  private static final List<String> JVM_OPTIONS =
      List.of("-XX:+AlwaysPreTouch", "-XX:+UseG1GC", "-Djava.awt.headless=true");

  @TempDir Path dir;

  private String testName;

  @BeforeEach
  void rememberTheName(TestInfo test) {
    testName = test.getDisplayName();
  }

  // ==== 10.000 x 5.000: lấy 1 điểm của mỗi 4 ================================

  @Test
  void normalize_baselineJpegOf10000By5000_fitsIn150Megabytes() throws Exception {
    BufferedImage big = new BufferedImage(10_000, 5_000, BufferedImage.TYPE_3BYTE_BGR);

    assertFitsIn150Megabytes(ImageFixtures.jpeg(big), "2048x1024");
  }

  @Test
  void normalize_pngOf10000By5000_fitsIn150Megabytes() throws Exception {
    byte[] source = ImageFixtures.pngRows(10_000, 5_000, y -> (y * 31) & 0xFFFFFF);

    assertFitsIn150Megabytes(source, "2048x1024");
  }

  @Test
  void normalize_opaqueLossyWebpOf10000By5000_fitsIn150Megabytes() throws Exception {
    // VP8 giải mã theo từng hàng macroblock, nên WebP lossy không alpha nhận tới 50 MP.
    assertFitsIn150Megabytes(ImageFixtures.webpResource("lossy-10000x5000.webp"), "2048x1024");
  }

  // ==== JPEG progressive: bộ đệm hệ số lớn nhất, 64 MB ===========================

  @Test
  void normalize_progressiveJpeg444Of4096By2728_fitsIn150Megabytes() throws Exception {
    assertFitsIn150Megabytes(ImageFixtures.progressiveJpeg(4096, 2728, 3, 1), "2048x1364");
  }

  @Test
  void normalize_progressiveCmykJpegOf4096By2048_fitsIn150Megabytes() throws Exception {
    assertFitsIn150Megabytes(ImageFixtures.progressiveJpeg(4096, 2048, 4, 1), "2048x1024");
  }

  // ==== 4.095 x 4.095: ảnh lớn nhất giải mã ở mức lấy mẫu 1 với 8 bit ===============

  @Test
  void normalize_jpegOf4095Square_fitsIn150Megabytes() throws Exception {
    BufferedImage big = new BufferedImage(4095, 4095, BufferedImage.TYPE_3BYTE_BGR);

    assertFitsIn150Megabytes(ImageFixtures.jpeg(big), "2048x2048");
  }

  @Test
  void normalize_transparentPngOf4095Square_fitsIn150Megabytes() throws Exception {
    BufferedImage big = new BufferedImage(4095, 4095, BufferedImage.TYPE_INT_ARGB);

    assertFitsIn150Megabytes(ImageFixtures.png(big), "2048x2048");
  }

  @Test
  void normalize_rgbPng16BitOf4095Square_fitsIn150Megabytes() throws Exception {
    byte[] source = ImageFixtures.png16Rows(4095, 4095, false, y -> (y * 31) & 0xFFFFFF);

    assertFitsIn150Megabytes(source, "2048x2048");
  }

  @Test
  void normalize_rgbaPng16BitOf4095Square_fitsIn150Megabytes() throws Exception {
    byte[] source = ImageFixtures.png16Rows(4095, 4095, true, y -> (y * 31) & 0xFFFFFF);

    assertFitsIn150Megabytes(source, "2048x2048");
  }

  // ==== WebP có alpha hay động: 24 MP (lựa chọn A) ============================

  /** ALPH không nén giữ 1 byte mỗi điểm, nên file 24 MP này nặng 24 MB, hơn 10 MB của API. */
  @Test
  void normalize_lossyWebpWithUncompressedAlphaOf6000By4000_fitsIn150Megabytes() throws Exception {
    byte[] source =
        ImageFixtures.lossyWebpExtended(
            6000,
            4000,
            ImageFixtures.uncompressedAlpha(6000, 4000, (x, y) -> x < 3000 ? 0xFF : 0),
            lossy6000By4000(),
            null,
            null,
            null);

    assertFitsIn150Megabytes(source, "2048x1365");
  }

  @Test
  void normalize_animatedWebpOf6000By4000_fitsIn150Megabytes() throws Exception {
    byte[] frame = ImageFixtures.anmfChunk(6000, 4000, lossy6000By4000());

    assertFitsIn150Megabytes(ImageFixtures.animatedWebp(6000, 4000, frame, frame), "2048x1365");
  }

  /** Chunk {@code VP8 } 6.000 x 4.000 của một WebP do libwebp viết (README của media/webp). */
  private static byte[] lossy6000By4000() {
    return ImageFixtures.webpChunkOf(
        ImageFixtures.webpResource("lossy-alpha-6000x4000.webp"), "VP8 ");
  }

  /**
   * Lần 1, heap 150 MB: ảnh ra đúng cỡ, và đo phần native N ở máy có {@code /proc}. Lần 2, khi đo
   * được N: chuẩn hóa lại trong heap chỉ còn 150 MB trừ N. Qua được thì heap mà ảnh cần cộng N
   * không quá 150 MB. Không dùng "heap đã dùng" của JVM: nó gồm cả rác chưa dọn, và với G1 nó lên
   * gần cỡ heap tùy lúc GC chạy.
   */
  private void assertFitsIn150Megabytes(byte[] source, String size)
      throws IOException, InterruptedException {
    Path file = dir.resolve("source.bin");
    Files.write(file, source);

    Probe first = probe(file, BUDGET_MEGABYTES);
    assertThat(first.size()).isEqualTo(size);
    if (first.nativeGrowth().isEmpty()) {
      System.out.printf("Memory of %s: fits in a 150 MB heap; native not measured%n", testName);
      return;
    }
    long nativeMegabytes = Math.ceilDiv(Math.max(0, first.nativeGrowth().getAsLong()), MEGABYTE);
    long heapMegabytes = BUDGET_MEGABYTES - nativeMegabytes;
    System.out.printf(
        "Memory of %s: native %d MB; checking a %d MB heap%n",
        testName, nativeMegabytes, heapMegabytes);
    assertThat(heapMegabytes)
        .as("heap left after %d MB of native memory", nativeMegabytes)
        .isPositive();

    assertThat(probe(file, heapMegabytes).size()).isEqualTo(size);
  }

  /** Chuẩn hóa {@code file} trong một JVM con có heap {@code heapMegabytes} MB. */
  private static Probe probe(Path file, long heapMegabytes)
      throws IOException, InterruptedException {
    Path java = Path.of(System.getProperty("java.home"), "bin", "java");
    List<String> command = new ArrayList<>(List.of(java.toString()));
    command.add("-Xms" + heapMegabytes + "m");
    command.add("-Xmx" + heapMegabytes + "m");
    command.addAll(JVM_OPTIONS);
    command.addAll(
        List.of(
            "-cp",
            System.getProperty("java.class.path"),
            MemoryProbe.class.getName(),
            file.toString()));
    Process process = new ProcessBuilder(command).redirectErrorStream(true).start();
    String output = new String(process.getInputStream().readAllBytes(), StandardCharsets.UTF_8);
    assertThat(process.waitFor(PROBE_TIMEOUT_SECONDS, TimeUnit.SECONDS)).as("probe ended").isTrue();
    assertThat(process.exitValue())
        .as("exit code with a %d MB heap; output:%n%s", heapMegabytes, output)
        .isZero();
    List<String> lines = output.strip().lines().toList();
    String nativeLine = lines.get(lines.size() - 1);
    return new Probe(
        lines.get(lines.size() - 2),
        nativeLine.equals("native unknown")
            ? OptionalLong.empty()
            : OptionalLong.of(Long.parseLong(nativeLine.substring("native ".length()))));
  }

  private record Probe(String size, OptionalLong nativeGrowth) {}
}
