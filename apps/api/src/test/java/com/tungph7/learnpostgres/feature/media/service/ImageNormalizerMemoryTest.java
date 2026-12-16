package com.tungph7.learnpostgres.feature.media.service;

import static org.assertj.core.api.Assertions.assertThat;

import java.awt.image.BufferedImage;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.OptionalLong;
import java.util.stream.Stream;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestInfo;
import org.junit.jupiter.api.io.TempDir;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.MethodSource;

/**
 * Bộ nhớ của một ảnh (NFR7 của PCAR-52): 150 MB là bộ nhớ của cả process, heap cộng bộ nhớ ngoài
 * heap mà decoder cấp, như bộ đệm hệ số của libjpeg.
 *
 * <p>Mỗi ca chuẩn hóa ảnh trong JVM con có {@code -Xms} bằng {@code -Xmx}, {@code
 * -XX:+AlwaysPreTouch} và G1 ({@link MemoryProbe}):
 *
 * <ol>
 *   <li>Lần 1, heap 150 MB: ảnh ra đúng cỡ. Ở máy có {@code /proc}, như CI Linux, lần này cũng đo
 *       bộ nhớ ngoài heap N của lần chuẩn hóa.
 *   <li>Lần 2, khi đo được N: chuẩn hóa lại cùng file trong heap 150 MB trừ N. Ca đạt khi cả hai
 *       lần không hết heap và ra ảnh đúng cỡ: heap mà ảnh cần cộng N không quá 150 MB. Ở máy không
 *       có {@code /proc}, như Windows, chỉ lần 1 chạy.
 * </ol>
 *
 * <p>Mỗi JVM con có hạn {@value #PROBE_TIMEOUT_SECONDS} giây ({@link ChildJvm}): quá hạn thì nó bị
 * dừng và ca fail, không để build treo.
 */
class ImageNormalizerMemoryTest {

  private static final long BUDGET_MEGABYTES = 150;
  private static final long MEGABYTE = 1024 * 1024;
  private static final long PROBE_TIMEOUT_SECONDS = 180;
  private static final Duration PROBE_TIMEOUT = Duration.ofSeconds(PROBE_TIMEOUT_SECONDS);
  private static final List<String> JVM_OPTIONS =
      List.of("-XX:+AlwaysPreTouch", "-XX:+UseG1GC", "-Djava.awt.headless=true");

  /**
   * Heap dưới 80 MB, mức mà PNG bảng màu có hàng trăm nghìn chunk sau IDAT đã hết heap ở head
   * {@code ce35026} của PR #65.
   */
  private static final long HEAP_BELOW_THE_OLD_NEED_MEGABYTES = 48;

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

  // ==== Chunk chữ nén của PNG: lớp chặn sau bước 2 (PCAR-97) ==========================

  /**
   * Các file của security vòng 3 trên PR #63, mà bước 2 từ chối vì có hơn 64 chunk trước IDAT:
   * {@link MemoryProbe} gọi thẳng các bước sau bước 2, để thử lớp chặn thứ hai, {@code
   * ignoreMetadata} của reader PNG. Thiếu nó, reader giải nén mỗi chunk tới 256 KiB và giữ trong
   * metadata: theo security, 600 chunk đã hết heap 150 MB.
   */
  @ParameterizedTest(name = "{0}")
  @MethodSource("pngsWithThousandsOfCompressedTextChunks")
  void normalizeChecked_pngWithThousandsOfCompressedTextChunks_fitsIn150Megabytes(
      String kind, byte[] source) throws Exception {
    assertFitsIn150Megabytes(source, "8x8", List.of(MemoryProbe.SKIP_STRUCTURE_CHECK));
  }

  static Stream<Arguments> pngsWithThousandsOfCompressedTextChunks() {
    byte[] rgb = ImageFixtures.pngRows(8, 8, y -> ImageFixtures.RED);
    byte[] palette =
        ImageFixtures.palettePng(8, 8, new int[] {0xFF000000 | ImageFixtures.RED}, (x, y) -> 0);
    return Stream.of(
        Arguments.arguments(
            "RGB with 3,000 zTXt",
            ImageFixtures.withPngChunks(
                rgb, ImageFixtures.repeat(ImageFixtures.zeroFilledZtxtChunk(), 3000))),
        Arguments.arguments(
            "RGB with 3,000 compressed iTXt",
            ImageFixtures.withPngChunks(
                rgb, ImageFixtures.repeat(ImageFixtures.zeroFilledCompressedItxtChunk(), 3000))),
        Arguments.arguments(
            "palette with 3,000 zTXt",
            ImageFixtures.withPngChunks(
                palette, ImageFixtures.repeat(ImageFixtures.zeroFilledZtxtChunk(), 3000))));
  }

  // ==== Chunk sau dữ liệu ảnh của PNG: reader chỉ nhận phần file tới hết dãy IDAT (PCAR-97) ====

  /**
   * PNG bảng màu 8 x 8 nặng 10,4 MB, có khoảng 740.000 chunk tEXt rỗng, hay 870.000 chunk lạ, sau
   * IDAT: qua bước 2, vì các chunk nằm sau IDAT (comment 11042 trên PCAR-97).
   */
  @ParameterizedTest(name = "{0}")
  @MethodSource("palettePngsWithTenMegabytesOfChunksAfterTheirImageData")
  void normalize_palettePngWithTenMegabytesOfChunksAfterItsImageData_fitsIn150Megabytes(
      String kind, byte[] source) throws Exception {
    assertFitsIn150Megabytes(source, "8x8");
  }

  /**
   * Ở head {@code ce35026}, reader của PNG bảng màu đọc mọi chunk sau IDAT tới IEND và giữ chúng
   * trên heap: các file này hết heap ở 80 MB và vừa 96 MB. Nay reader chỉ nhận phần file tới hết
   * dãy IDAT, rồi IEND, nên cả lần chuẩn hóa vừa {@value #HEAP_BELOW_THE_OLD_NEED_MEGABYTES} MB.
   */
  @ParameterizedTest(name = "{0}")
  @MethodSource("palettePngsWithTenMegabytesOfChunksAfterTheirImageData")
  void normalize_palettePngWithTenMegabytesOfChunksAfterItsImageData_needsLessThan80Megabytes(
      String kind, byte[] source) throws Exception {
    Path file = dir.resolve("source.bin");
    Files.write(file, source);

    Probe probe = probe(file, HEAP_BELOW_THE_OLD_NEED_MEGABYTES, List.of());

    assertThat(probe.size()).isEqualTo("8x8");
  }

  static Stream<Arguments> palettePngsWithTenMegabytesOfChunksAfterTheirImageData() {
    byte[] palette =
        ImageFixtures.palettePng(8, 8, new int[] {0xFF000000 | ImageFixtures.RED}, (x, y) -> 0);
    return Stream.of(
        Arguments.arguments(
            "740,000 empty tEXt",
            ImageFixtures.withPngChunksAfterItsImageData(
                palette, ImageFixtures.repeat(ImageFixtures.emptyTextChunk(), 740_000))),
        Arguments.arguments(
            "870,000 unknown chunks",
            ImageFixtures.withPngChunksAfterItsImageData(
                palette,
                ImageFixtures.repeat(ImageFixtures.pngChunk("abCd", new byte[0]), 870_000))));
  }

  private void assertFitsIn150Megabytes(byte[] source, String size)
      throws IOException, InterruptedException {
    assertFitsIn150Megabytes(source, size, List.of());
  }

  /**
   * Lần 1, heap 150 MB: ảnh ra đúng cỡ, và đo phần native N ở máy có {@code /proc}. Lần 2, khi đo
   * được N: chuẩn hóa lại trong heap chỉ còn 150 MB trừ N. Qua được thì heap mà ảnh cần cộng N
   * không quá 150 MB. Không dùng "heap đã dùng" của JVM: nó gồm cả rác chưa dọn, và với G1 nó lên
   * gần cỡ heap tùy lúc GC chạy.
   *
   * @param probeArgs các đối số của {@link MemoryProbe} sau đường dẫn của file
   */
  private void assertFitsIn150Megabytes(byte[] source, String size, List<String> probeArgs)
      throws IOException, InterruptedException {
    Path file = dir.resolve("source.bin");
    Files.write(file, source);

    Probe first = probe(file, BUDGET_MEGABYTES, probeArgs);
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

    assertThat(probe(file, heapMegabytes, probeArgs).size()).isEqualTo(size);
  }

  /**
   * Chuẩn hóa {@code file} trong một JVM con có heap {@code heapMegabytes} MB, trong hạn {@value
   * #PROBE_TIMEOUT_SECONDS} giây.
   */
  private Probe probe(Path file, long heapMegabytes, List<String> probeArgs)
      throws IOException, InterruptedException {
    List<String> options = new ArrayList<>();
    options.add("-Xms" + heapMegabytes + "m");
    options.add("-Xmx" + heapMegabytes + "m");
    options.addAll(JVM_OPTIONS);
    ChildJvm.Result result =
        ChildJvm.run(
            options,
            MemoryProbe.class,
            Stream.concat(Stream.of(file.toString()), probeArgs.stream()).toList(),
            dir.resolve("probe-" + heapMegabytes + "m.txt"),
            PROBE_TIMEOUT);
    String output = result.output();
    assertThat(result.exitCode())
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
