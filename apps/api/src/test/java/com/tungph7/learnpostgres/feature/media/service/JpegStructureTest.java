package com.tungph7.learnpostgres.feature.media.service;

import static com.tungph7.learnpostgres.feature.media.service.ImageFixtures.JPEG_EOI;
import static com.tungph7.learnpostgres.feature.media.service.ImageFixtures.concat;
import static com.tungph7.learnpostgres.feature.media.service.ImageFixtures.jpegOf;
import static com.tungph7.learnpostgres.feature.media.service.ImageFixtures.jpegScan;
import static com.tungph7.learnpostgres.feature.media.service.ImageFixtures.jpegScans;
import static com.tungph7.learnpostgres.feature.media.service.ImageFixtures.jpegSegment;
import static com.tungph7.learnpostgres.feature.media.service.ImageFixtures.jpegSof;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.Arrays;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;

import com.tungph7.learnpostgres.common.error.BusinessException;
import com.tungph7.learnpostgres.common.error.ErrorCode;

/**
 * Cấu trúc của JPEG, đọc trước khi giải mã (mục "Ảnh", phần Chuẩn hóa của plan PCAR-52, bước 2):
 * loại SOF, số scan, số marker segment và bộ đệm hệ số. Mọi file là header tự tạo, không có ảnh của
 * ai.
 */
class JpegStructureTest {

  private static final int SOF0 = 0xC0;
  private static final int SOF1 = 0xC1;
  private static final int SOF2 = 0xC2;
  private static final int SOF3 = 0xC3;
  private static final int APP1 = 0xE1;
  private static final long SIXTY_FOUR_MEGABYTES = 64L * 1024 * 1024;

  // ==== Loại SOF (High 1 của security) ====================================

  @ParameterizedTest(name = "SOF{0}")
  @ValueSource(ints = {SOF0, SOF1, SOF2})
  void check_ofBaselineExtendedOrProgressiveHuffman_passes(int sof) {
    byte[] jpeg = jpegOf(jpegSof(sof, 640, 480, 0x22, 0x11, 0x11), jpegScan(3), JPEG_EOI);

    assertThatCode(() -> JpegStructure.check(jpeg)).doesNotThrowAnyException();
  }

  @Test
  void check_ofALosslessJpegOf10000By5000_isUnsupported() {
    byte[] jpeg = jpegOf(jpegSof(SOF3, 10_000, 5_000, 0x11), jpegScan(1), JPEG_EOI);

    assertRejected(jpeg, ErrorCode.IMAGE_TYPE_UNSUPPORTED);
  }

  @ParameterizedTest(name = "marker {0}")
  @ValueSource(ints = {0xC5, 0xC6, 0xC7, 0xC9, 0xCA, 0xCB, 0xCD, 0xCE, 0xCF, 0xF7})
  void check_ofAnyOtherFrameType_isUnsupported(int sof) {
    byte[] jpeg = jpegOf(jpegSof(sof, 64, 64, 0x11), jpegScan(1), JPEG_EOI);

    assertRejected(jpeg, ErrorCode.IMAGE_TYPE_UNSUPPORTED);
  }

  @Test
  void check_ofALosslessFrameAfterABaselineOne_isUnsupported() {
    byte[] jpeg =
        jpegOf(jpegSof(SOF0, 64, 64, 0x11), jpegSof(SOF3, 64, 64, 0x11), jpegScan(1), JPEG_EOI);

    assertRejected(jpeg, ErrorCode.IMAGE_TYPE_UNSUPPORTED);
  }

  /**
   * TwelveMonkeys bỏ qua marker nó không biết như byte rác và tìm tiếp ngay sau đó, nên một SOF3
   * trong "segment" của marker lạ vẫn là SOF3 với nó.
   */
  @Test
  void check_ofALosslessFrameHiddenInAnUnknownMarker_isUnsupported() {
    byte[] hidden = jpegSegment(0x02, jpegSof(SOF3, 10_000, 5_000, 0x11));
    byte[] jpeg = jpegOf(hidden, jpegSof(SOF0, 64, 64, 0x11), jpegScan(1), JPEG_EOI);

    assertRejected(jpeg, ErrorCode.IMAGE_TYPE_UNSUPPORTED);
  }

  @Test
  void check_ofALosslessFrameInsideAnExifThumbnail_passes() {
    byte[] thumbnail = jpegOf(jpegSof(SOF3, 160, 120, 0x11), jpegScan(1), JPEG_EOI);
    byte[] exif = jpegSegment(APP1, concat(ImageFixtures.ascii("Exif\0\0"), thumbnail));
    byte[] jpeg = jpegOf(exif, jpegSof(SOF0, 64, 64, 0x11), jpegScan(1), JPEG_EOI);

    assertThatCode(() -> JpegStructure.check(jpeg)).doesNotThrowAnyException();
  }

  @Test
  void check_skipsStrayBytesAndFillBytesBeforeAMarker() {
    byte[] jpeg =
        jpegOf(
            new byte[] {0x00, 0x11, (byte) 0xFF, (byte) 0xFF},
            jpegSof(SOF3, 64, 64, 0x11),
            jpegScan(1),
            JPEG_EOI);

    assertRejected(jpeg, ErrorCode.IMAGE_TYPE_UNSUPPORTED);
  }

  @Test
  void check_ofAReadableImageWrittenByImageIo_passes() {
    byte[] jpeg =
        ImageFixtures.withJpegMetadata(
            ImageFixtures.jpeg(ImageFixtures.rgb(64, 32, (x, y) -> ImageFixtures.RED)), 6);

    assertThatCode(() -> JpegStructure.check(jpeg)).doesNotThrowAnyException();
  }

  // ==== Số scan (High 4 của security) =======================================

  @Test
  void check_of64Scans_passes() {
    byte[] jpeg = jpegOf(jpegSof(SOF2, 64, 64, 0x11), jpegScans(64), JPEG_EOI);

    assertThatCode(() -> JpegStructure.check(jpeg)).doesNotThrowAnyException();
  }

  @Test
  void check_of65Scans_isUnsupported() {
    byte[] jpeg = jpegOf(jpegSof(SOF2, 64, 64, 0x11), jpegScans(65), JPEG_EOI);

    assertRejected(jpeg, ErrorCode.IMAGE_TYPE_UNSUPPORTED);
  }

  @Test
  void check_doesNotCountTheScansOfAThumbnailInApp1() {
    byte[] thumbnail = jpegOf(jpegSof(SOF2, 160, 120, 0x11), jpegScans(8), JPEG_EOI);
    byte[] exif = jpegSegment(APP1, concat(ImageFixtures.ascii("Exif\0\0"), thumbnail));
    byte[] jpeg = jpegOf(exif, jpegSof(SOF2, 64, 64, 0x11), jpegScans(64), JPEG_EOI);

    assertThatCode(() -> JpegStructure.check(jpeg)).doesNotThrowAnyException();
  }

  @Test
  void check_doesNotCountTheScansOfAnImageAfterTheEndOfImage() {
    byte[] second = jpegOf(jpegSof(SOF2, 64, 64, 0x11), jpegScans(8), JPEG_EOI);
    byte[] jpeg = jpegOf(jpegSof(SOF2, 64, 64, 0x11), jpegScans(64), JPEG_EOI, second);

    assertThatCode(() -> JpegStructure.check(jpeg)).doesNotThrowAnyException();
  }

  /** Trong dữ liệu của scan, {@code FF 00} là byte FF, và {@code FF D0}–{@code FF D7} là RSTn. */
  @Test
  void check_doesNotCountStuffedBytesOrRestartMarkersAsScans() {
    byte[] data = {(byte) 0xFF, 0x00, (byte) 0xDA, (byte) 0xFF, (byte) 0xD3, (byte) 0xDA, 0x00};
    byte[] scans = new byte[0];
    for (int i = 0; i < 64; i++) {
      scans = concat(scans, jpegScan(1), data);
    }
    byte[] jpeg = jpegOf(jpegSof(SOF2, 64, 64, 0x11), scans, JPEG_EOI);

    assertThatCode(() -> JpegStructure.check(jpeg)).doesNotThrowAnyException();
  }

  @Test
  void check_countsAScanWhoseMarkerFollowsFillBytes() {
    byte[] fill = {(byte) 0xFF, (byte) 0xFF};
    byte[] jpeg = jpegOf(jpegSof(SOF2, 64, 64, 0x11), jpegScans(64), fill, jpegScan(1), JPEG_EOI);

    assertRejected(jpeg, ErrorCode.IMAGE_TYPE_UNSUPPORTED);
  }

  // ==== Số marker segment (High 1 của security vòng 2) =========================

  @Test
  void check_of64SegmentsBeforeTheFirstScan_passes() {
    byte[] jpeg = jpegOf(jpegSof(SOF0, 64, 64, 0x11), comments(63), jpegScan(1), JPEG_EOI);

    assertThatCode(() -> JpegStructure.check(jpeg)).doesNotThrowAnyException();
  }

  @Test
  void check_of65SegmentsBeforeTheFirstScan_isUnsupported() {
    byte[] jpeg = jpegOf(jpegSof(SOF0, 64, 64, 0x11), comments(64), jpegScan(1), JPEG_EOI);

    assertRejected(jpeg, ErrorCode.IMAGE_TYPE_UNSUPPORTED);
  }

  @Test
  void check_of64SegmentsFromTheFirstScanToTheEnd_passes() {
    byte[] jpeg = jpegOf(jpegSof(SOF0, 64, 64, 0x11), jpegScan(1), comments(64), JPEG_EOI);

    assertThatCode(() -> JpegStructure.check(jpeg)).doesNotThrowAnyException();
  }

  @Test
  void check_of65SegmentsFromTheFirstScanToTheEnd_isUnsupported() {
    byte[] jpeg = jpegOf(jpegSof(SOF0, 64, 64, 0x11), jpegScan(1), comments(65), JPEG_EOI);

    assertRejected(jpeg, ErrorCode.IMAGE_TYPE_UNSUPPORTED);
  }

  /** Encoder thường ghi một DHT trước mỗi scan: JPEG 64 scan thì 63 DHT sau SOS đầu tiên. */
  @Test
  void check_of64ScansEachAfterAHuffmanTable_passes() {
    byte[] table = jpegSegment(0xC4, new byte[17]);
    byte[] scans = jpegScan(1);
    for (int i = 1; i < 64; i++) {
      scans = concat(scans, table, jpegScan(1));
    }
    byte[] jpeg = jpegOf(jpegSof(SOF2, 64, 64, 0x11), comments(63), scans, JPEG_EOI);

    assertThatCode(() -> JpegStructure.check(jpeg)).doesNotThrowAnyException();
  }

  /**
   * Trong dữ liệu của scan, RSTn, TEM và {@code FF 00} không phải marker; trước SOS đầu tiên,
   * marker lạ bị bỏ qua như byte rác. Không cái nào là segment.
   */
  @Test
  void check_doesNotCountRestartMarkersStuffedBytesOrSkippedMarkersAsSegments() {
    byte[] junk = repeat(new byte[] {(byte) 0xFF, 0x02}, 100);
    byte[] data =
        repeat(new byte[] {(byte) 0xFF, (byte) 0xD5, (byte) 0xFF, 0x01, (byte) 0xFF, 0}, 100);
    byte[] jpeg =
        jpegOf(junk, jpegSof(SOF0, 64, 64, 0x11), comments(63), jpegScan(1), data, JPEG_EOI);

    assertThatCode(() -> JpegStructure.check(jpeg)).doesNotThrowAnyException();
  }

  @Test
  void check_doesNotCountTheSegmentsOfAThumbnailInApp1OrOfAnImageAfterTheEnd() {
    byte[] thumbnail = jpegOf(jpegSof(SOF0, 160, 120, 0x11), comments(100), jpegScan(1), JPEG_EOI);
    byte[] exif = jpegSegment(APP1, concat(ImageFixtures.ascii("Exif\0\0"), thumbnail));
    byte[] jpeg =
        jpegOf(exif, jpegSof(SOF0, 64, 64, 0x11), comments(62), jpegScan(1), JPEG_EOI, thumbnail);

    assertThatCode(() -> JpegStructure.check(jpeg)).doesNotThrowAnyException();
  }

  /** File của security vòng 2: 48 KB, làm JVM của api thoát vì hết heap. */
  @Test
  void check_ofTwelveThousandEmptyHuffmanTables_isUnsupported() {
    byte[] jpeg = ImageFixtures.jpegAfterEmptySegments(0xC4, 12_000);

    assertThat(jpeg.length).isBetween(48_000, 49_000);
    assertRejected(jpeg, ErrorCode.IMAGE_TYPE_UNSUPPORTED);
  }

  /** File của security vòng 2: 10 MB, lên 537 MB heap khi TwelveMonkeys đọc rộng và cao. */
  @Test
  void check_ofTenMegabytesOfEmptyComments_isUnsupported() {
    byte[] jpeg = ImageFixtures.jpegAfterEmptySegments(0xFE, 2_500_000);

    assertThat(jpeg.length).isGreaterThan(10_000_000);
    assertRejected(jpeg, ErrorCode.IMAGE_TYPE_UNSUPPORTED);
  }

  private static byte[] comments(int count) {
    return repeat(jpegSegment(0xFE, ImageFixtures.ascii("test")), count);
  }

  private static byte[] repeat(byte[] part, int count) {
    byte[][] parts = new byte[count][];
    Arrays.fill(parts, part);
    return concat(parts);
  }

  // ==== Bộ đệm hệ số (High 3 của security, Medium 1 của reviewer) ===========

  @ParameterizedTest(name = "{0} x {1}, {2}: {3} bytes")
  @CsvSource({
    "8192, 4096, '0x11', 67108864", // xám: 1024 x 512 block
    "4096, 2728, '0x11,0x11,0x11', 67043328", // 4:4:4: 3 x 512 x 341 block
    "4096, 2048, '0x11,0x11,0x11,0x11', 67108864", // CMYK
    "16, 16, '0x22,0x11,0x11', 768", // 4:2:0: Y 2 x 2 block, Cb và Cr mỗi thành phần 1 block
    "17, 9, '0x22,0x11,0x11', 1536", // Y 3 x 2 block làm tròn lên 4 x 2; Cb, Cr 2 x 1
    "8, 8, '0x11', 128"
  })
  void coefficientBytes_isEveryBlockOfEveryComponentTimes128(
      int width, int height, String samplings, long expected) {
    int[] factors = Arrays.stream(samplings.split(",")).mapToInt(Integer::decode).toArray();

    assertThat(JpegStructure.coefficientBytes(width, height, factors)).isEqualTo(expected);
  }

  @ParameterizedTest(name = "{0} x {1}, {2}")
  @CsvSource({
    "8192, 4104, '0x11'",
    "4096, 2736, '0x11,0x11,0x11'",
    "4096, 2056, '0x11,0x11,0x11,0x11'",
    "6400, 3600, '0x22,0x11,0x11'", // 23 MP 4:2:0
    "10000, 5000, '0x11,0x11,0x11'"
  })
  void check_ofAProgressiveJpegWhoseCoefficientsTakeOver64Megabytes_isTooLarge(
      int width, int height, String samplings) {
    int[] factors = Arrays.stream(samplings.split(",")).mapToInt(Integer::decode).toArray();
    byte[] jpeg = jpegOf(jpegSof(SOF2, width, height, factors), jpegScan(1), JPEG_EOI);

    assertRejected(jpeg, ErrorCode.IMAGE_DIMENSIONS_TOO_LARGE);
  }

  @ParameterizedTest(name = "{0} x {1}, {2}")
  @CsvSource({
    "8192, 4096, '0x11'",
    "4096, 2728, '0x11,0x11,0x11'",
    "4096, 2048, '0x11,0x11,0x11,0x11'",
    "6000, 3600, '0x22,0x11,0x11'" // 21,6 MP 4:2:0
  })
  void check_ofAProgressiveJpegWhoseCoefficientsFitIn64Megabytes_passes(
      int width, int height, String samplings) {
    int[] factors = Arrays.stream(samplings.split(",")).mapToInt(Integer::decode).toArray();
    byte[] jpeg = jpegOf(jpegSof(SOF2, width, height, factors), jpegScan(1), JPEG_EOI);

    assertThatCode(() -> JpegStructure.check(jpeg)).doesNotThrowAnyException();
    assertThat(JpegStructure.coefficientBytes(width, height, factors))
        .isLessThanOrEqualTo(SIXTY_FOUR_MEGABYTES);
  }

  @Test
  void check_ofABaselineJpegOf10000By5000InOneScan_passes() {
    byte[] jpeg = jpegOf(jpegSof(SOF0, 10_000, 5_000, 0x11, 0x11, 0x11), jpegScan(3), JPEG_EOI);

    assertThatCode(() -> JpegStructure.check(jpeg)).doesNotThrowAnyException();
  }

  /** libjpeg giữ bộ đệm hệ số cho JPEG tuần tự nhiều scan, như cho JPEG progressive. */
  @Test
  void check_ofASequentialJpegOf10000By5000InSeveralScans_isTooLarge() {
    byte[] jpeg =
        jpegOf(
            jpegSof(SOF1, 10_000, 5_000, 0x11, 0x11, 0x11),
            jpegScan(1),
            jpegScan(1),
            jpegScan(1),
            JPEG_EOI);

    assertRejected(jpeg, ErrorCode.IMAGE_DIMENSIONS_TOO_LARGE);
  }

  /** Scan đầu thiếu thành phần: libjpeg cũng giữ bộ đệm hệ số ({@code has_multiple_scans}). */
  @Test
  void check_ofASequentialJpegWhoseOnlyScanLacksAComponent_isTooLarge() {
    byte[] jpeg = jpegOf(jpegSof(SOF0, 10_000, 5_000, 0x11, 0x11, 0x11), jpegScan(1), JPEG_EOI);

    assertRejected(jpeg, ErrorCode.IMAGE_DIMENSIONS_TOO_LARGE);
  }

  // ==== Cấu trúc hỏng ======================================================

  @Test
  void check_ofAScanBeforeAnyFrame_isUnreadable() {
    byte[] jpeg = jpegOf(jpegScan(1), jpegSof(SOF0, 64, 64, 0x11), JPEG_EOI);

    assertRejected(jpeg, ErrorCode.IMAGE_UNREADABLE);
  }

  @Test
  void check_withoutAFrame_isUnreadable() {
    assertRejected(jpegOf(JPEG_EOI), ErrorCode.IMAGE_UNREADABLE);
    assertRejected(jpegOf(ImageFixtures.ascii("hello")), ErrorCode.IMAGE_UNREADABLE);
  }

  @Test
  void check_ofAFrameCutShort_isUnreadable() {
    byte[] whole = jpegOf(jpegSof(SOF0, 64, 64, 0x11, 0x11, 0x11));

    assertRejected(Arrays.copyOf(whole, whole.length - 3), ErrorCode.IMAGE_UNREADABLE);
  }

  @ParameterizedTest(name = "{0}")
  @CsvSource({
    "zero lines, 64, 0, 0x11",
    "zero samples per line, 0, 64, 0x11",
    "sampling factor 0, 64, 64, 0x01",
    "sampling factor 5, 64, 64, 0x51"
  })
  void check_ofAFrameThatLibjpegRefuses_isUnreadable(
      String broken, int width, int height, int sampling) {
    byte[] jpeg = jpegOf(jpegSof(SOF2, width, height, sampling), jpegScan(1), JPEG_EOI);

    assertRejected(jpeg, ErrorCode.IMAGE_UNREADABLE);
  }

  @Test
  void check_ofAFrameWithoutComponents_isUnreadable() {
    byte[] jpeg = jpegOf(jpegSof(SOF0, 64, 64), jpegScan(1), JPEG_EOI);

    assertRejected(jpeg, ErrorCode.IMAGE_UNREADABLE);
  }

  @Test
  void check_ofASegmentLengthBelowTwo_isUnreadable() {
    byte[] jpeg =
        jpegOf(new byte[] {(byte) 0xFF, (byte) 0xE0, 0, 1}, jpegSof(SOF0, 64, 64, 0x11), JPEG_EOI);

    assertRejected(jpeg, ErrorCode.IMAGE_UNREADABLE);
  }

  /**
   * TwelveMonkeys đọc độ dài sau TEM và SOI, libjpeg thì không: hai bên thấy hai file khác nhau.
   */
  @ParameterizedTest(name = "marker {0}")
  @ValueSource(ints = {0x01, 0xD8})
  void check_ofAMarkerThatTwelveMonkeysAndLibjpegReadDifferently_isUnreadable(int marker) {
    byte[] jpeg =
        jpegOf(
            new byte[] {(byte) 0xFF, (byte) marker},
            jpegSof(SOF0, 64, 64, 0x11),
            jpegScan(1),
            JPEG_EOI);

    assertRejected(jpeg, ErrorCode.IMAGE_UNREADABLE);
  }

  @Test
  void check_ofAFileThatEndsInsideASegment_keepsWhatItRead() {
    byte[] whole = jpegOf(jpegSof(SOF0, 64, 64, 0x11), jpegSegment(0xFE, new byte[40]));

    assertThatCode(() -> JpegStructure.check(Arrays.copyOf(whole, whole.length - 20)))
        .doesNotThrowAnyException();
  }

  @Test
  void check_ofAFileThatEndsWithAMarkerOrFillBytes_keepsWhatItRead() {
    byte[] frame = jpegSof(SOF0, 64, 64, 0x11);

    assertThatCode(() -> JpegStructure.check(jpegOf(frame, new byte[] {(byte) 0xFF, (byte) 0xC4})))
        .doesNotThrowAnyException();
    assertThatCode(() -> JpegStructure.check(jpegOf(frame, new byte[] {(byte) 0xFF, (byte) 0xFF})))
        .doesNotThrowAnyException();
    assertRejected(jpegOf(new byte[] {(byte) 0xFF, (byte) 0xC4}), ErrorCode.IMAGE_UNREADABLE);
  }

  @Test
  void check_ofAFrameHeaderShorterThanItsFixedPart_isUnreadable() {
    byte[] jpeg = jpegOf(jpegSegment(SOF0, new byte[5]), jpegScan(1), JPEG_EOI);

    assertRejected(jpeg, ErrorCode.IMAGE_UNREADABLE);
  }

  private static void assertRejected(byte[] jpeg, ErrorCode code) {
    assertThatThrownBy(() -> JpegStructure.check(jpeg))
        .isInstanceOfSatisfying(
            BusinessException.class,
            e -> {
              assertThat(e.getCode()).isEqualTo(code);
              assertThat(e.getStatus().value()).isEqualTo(400);
            });
  }
}
