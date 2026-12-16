package com.tungph7.learnpostgres.feature.media.service;

import static com.tungph7.learnpostgres.feature.media.service.ImageFixtures.BLACK;
import static com.tungph7.learnpostgres.feature.media.service.ImageFixtures.BLUE;
import static com.tungph7.learnpostgres.feature.media.service.ImageFixtures.CAMERA_MAKE;
import static com.tungph7.learnpostgres.feature.media.service.ImageFixtures.COMMENT;
import static com.tungph7.learnpostgres.feature.media.service.ImageFixtures.RED;
import static com.tungph7.learnpostgres.feature.media.service.ImageFixtures.WHITE;
import static com.tungph7.learnpostgres.feature.media.service.ImageFixtures.XMP_MARKER;
import static com.tungph7.learnpostgres.feature.media.service.ImageFixtures.ascii;
import static com.tungph7.learnpostgres.feature.media.service.ImageFixtures.cornerMarkers;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.assertj.core.api.Assertions.within;
import static org.junit.jupiter.params.provider.Arguments.arguments;

import java.awt.color.ColorSpace;
import java.awt.color.ICC_ColorSpace;
import java.awt.color.ICC_Profile;
import java.awt.image.BufferedImage;
import java.awt.image.DataBuffer;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.Semaphore;
import java.util.stream.Stream;

import javax.imageio.ImageIO;
import javax.imageio.ImageTypeSpecifier;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.Timeout;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.MethodSource;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;

import com.tungph7.learnpostgres.common.error.BusinessException;
import com.tungph7.learnpostgres.common.error.ErrorCode;

/**
 * Chuẩn hóa ảnh tải lên (NFR7, NFR13 của PCAR-52; mục "Ảnh", phần Chuẩn hóa của plan): mọi ảnh vào
 * là ảnh mẫu tự tạo của {@link ImageFixtures}.
 */
@ExtendWith(OutputCaptureExtension.class)
class ImageNormalizerTest {

  private final ImageNormalizer normalizer = new ImageNormalizer();

  // ==== Đọc mỗi định dạng ================================================

  @Test
  void normalize_jpeg_returnsAJpegOfTheSameSizeAndColors() {
    byte[] source = ImageFixtures.jpeg(ImageFixtures.rgb(64, 32, (x, y) -> x < 32 ? RED : BLUE));

    NormalizedImage result = normalizer.normalize(source);

    assertThat(result.contentType()).isEqualTo("image/jpeg");
    assertThat(result.width()).isEqualTo(64);
    assertThat(result.height()).isEqualTo(32);
    BufferedImage image = decode(result);
    assertThat(image.getWidth()).isEqualTo(64);
    assertThat(colorAt(image, 8, 16)).isEqualTo(RED);
    assertThat(colorAt(image, 56, 16)).isEqualTo(BLUE);
  }

  @Test
  void normalize_png_returnsAJpegOfTheSameSizeAndColors() {
    byte[] source = ImageFixtures.png(ImageFixtures.rgb(40, 30, (x, y) -> y < 15 ? RED : BLUE));

    NormalizedImage result = normalizer.normalize(source);

    assertThat(result.width()).isEqualTo(40);
    assertThat(result.height()).isEqualTo(30);
    BufferedImage image = decode(result);
    assertThat(colorAt(image, 20, 4)).isEqualTo(RED);
    assertThat(colorAt(image, 20, 26)).isEqualTo(BLUE);
  }

  // ==== Xoay theo EXIF ===================================================

  /**
   * Ảnh 64 x 32 có ô đỏ ở góc trên trái và ô xanh ở góc trên phải. Mỗi giá trị Orientation của EXIF
   * đưa hai ô tới hai góc riêng, và Orientation 5 tới 8 đổi chiều rộng với chiều cao.
   */
  @ParameterizedTest(name = "Orientation {0}: red {1}, blue {2}, {3} x {4}")
  @CsvSource({
    "1, TOP_LEFT, TOP_RIGHT, 64, 32",
    "2, TOP_RIGHT, TOP_LEFT, 64, 32",
    "3, BOTTOM_RIGHT, BOTTOM_LEFT, 64, 32",
    "4, BOTTOM_LEFT, BOTTOM_RIGHT, 64, 32",
    "5, TOP_LEFT, BOTTOM_LEFT, 32, 64",
    "6, TOP_RIGHT, BOTTOM_RIGHT, 32, 64",
    "7, BOTTOM_RIGHT, TOP_RIGHT, 32, 64",
    "8, BOTTOM_LEFT, TOP_LEFT, 32, 64"
  })
  void normalize_jpegWithExifOrientation_turnsTheImageUpright(
      int orientation, Corner red, Corner blue, int width, int height) {
    byte[] source =
        ImageFixtures.withJpegExif(
            ImageFixtures.jpeg(ImageFixtures.rgb(64, 32, (x, y) -> cornerMarkers(x, y, 64))),
            orientation);

    NormalizedImage result = normalizer.normalize(source);

    assertThat(result.width()).isEqualTo(width);
    assertThat(result.height()).isEqualTo(height);
    BufferedImage image = decode(result);
    assertThat(red.colorIn(image)).as("red marker").isEqualTo(RED);
    assertThat(blue.colorIn(image)).as("blue marker").isEqualTo(BLUE);
  }

  @Test
  void normalize_pngWithExifOrientation6_turnsTheImageClockwise() {
    byte[] source =
        ImageFixtures.withPngExif(
            ImageFixtures.png(ImageFixtures.rgb(64, 32, (x, y) -> cornerMarkers(x, y, 64))), 6);

    BufferedImage image = decode(normalizer.normalize(source));

    assertThat(image.getWidth()).isEqualTo(32);
    assertThat(Corner.TOP_RIGHT.colorIn(image)).isEqualTo(RED);
    assertThat(Corner.BOTTOM_RIGHT.colorIn(image)).isEqualTo(BLUE);
  }

  // ==== Đổi về sRGB theo ICC ============================================

  @Test
  void normalize_cmykJpeg_convertsTheColorsToRgb() {
    // Nửa trái cyan (C = 100%), nửa phải đen (K = 100%).
    byte[] source = ImageFixtures.cmykJpeg(32, 16, (x, y) -> x < 16 ? 0xFF000000 : 0x000000FF);

    BufferedImage image = decode(normalizer.normalize(source));

    int cyan = image.getRGB(4, 8);
    assertThat(red(cyan)).as("red of cyan").isLessThan(100);
    assertThat(green(cyan)).as("green of cyan").isGreaterThan(120);
    assertThat(blue(cyan)).as("blue of cyan").isGreaterThan(180);
    int black = image.getRGB(28, 8);
    assertThat(Math.max(red(black), Math.max(green(black), blue(black)))).isLessThan(70);
  }

  @Test
  void normalize_jpegWithAnIccProfile_convertsItsColorsToSrgb() {
    byte[] source =
        ImageFixtures.withJpegIcc(
            ImageFixtures.jpeg(ImageFixtures.rgb(16, 16, (x, y) -> 0x808080)),
            ImageFixtures.linearRgbProfile());

    BufferedImage image = decode(normalizer.normalize(source));

    // 128 trong RGB tuyến tính là khoảng 188 trong sRGB.
    assertThat(green(image.getRGB(8, 8))).isBetween(182, 194);
  }

  @Test
  void normalize_pngWithAnIccProfile_convertsItsColorsToSrgb() {
    byte[] source =
        ImageFixtures.withPngIcc(
            ImageFixtures.png(ImageFixtures.rgb(16, 16, (x, y) -> 0x808080)),
            ImageFixtures.linearRgbProfile());

    BufferedImage image = decode(normalizer.normalize(source));

    assertThat(green(image.getRGB(8, 8))).isBetween(182, 194);
  }

  @Test
  void normalize_pngWithAProfileThatIsNotIcc_keepsItsColors() {
    byte[] source =
        ImageFixtures.withPngIcc(
            ImageFixtures.png(ImageFixtures.rgb(16, 16, (x, y) -> 0x808080)),
            ascii("not an ICC profile"));

    BufferedImage image = decode(normalizer.normalize(source));

    assertThat(green(image.getRGB(8, 8))).isBetween(124, 132);
  }

  /**
   * Profile qua được {@code ICC_Profile.getInstance} nhưng LCMS không đổi được: api giữ màu như với
   * profile không phải ICC, không trả 500 (Low của security, Medium 3 của reviewer trên PR #63).
   */
  @ParameterizedTest(name = "{0}")
  @CsvSource({"no tags, 128, 0", "DeviceLink class, 12, 0x6C696E6B"})
  void normalize_pngWithABrokenIccProfile_keepsItsColors(String broken, int at, int value) {
    byte[] profile = ImageFixtures.linearRgbProfile();
    ByteBuffer.wrap(profile).putInt(at, value);
    byte[] source =
        ImageFixtures.withPngIcc(
            ImageFixtures.png(ImageFixtures.rgb(16, 16, (x, y) -> 0x808080)), profile);

    BufferedImage image = decode(normalizer.normalize(source));

    assertThat(green(image.getRGB(8, 8))).isBetween(124, 132);
  }

  /**
   * Profile của security vòng 3 trên PR #63: tag D2B0 kiểu multiProcessElements, 32.000 phần tử.
   * LCMS tốn 29,7 giây với nó, trong code native mà hạn giờ giải mã không dừng được. api không dùng
   * profile như vậy, và giữ màu như không có profile (PCAR-97).
   */
  @Test
  @Timeout(10)
  void normalize_pngWithAMultiProcessElementsProfile_keepsItsColorsWithinTenSeconds() {
    byte[] source =
        ImageFixtures.withPngIcc(
            ImageFixtures.png(ImageFixtures.rgb(64, 64, (x, y) -> 0x808080)),
            ImageFixtures.multiProcessElementsProfile(32_000));
    assertThat(source.length).isLessThan(16_000);

    NormalizedImage result = normalizer.normalize(source);

    assertThat(result.width()).isEqualTo(64);
    assertThat(green(decode(result).getRGB(32, 32))).isBetween(124, 132);
  }

  /**
   * JPEG của security vòng 3: TwelveMonkeys đổi màu theo profile của APP2 sau lần gọi lại cuối của
   * reader, nên hạn giờ không thấy, và LCMS tốn 42 giây. Bước 2 từ chối nó (PCAR-97).
   */
  @Test
  void normalize_jpegWithAMultiProcessElementsProfile_isUnsupportedWithoutDecoding() {
    byte[] source =
        ImageFixtures.withJpegIccSegments(
            ImageFixtures.jpeg(ImageFixtures.rgb(64, 64, (x, y) -> 0x808080)),
            ImageFixtures.multiProcessElementsProfile(32_000));

    assertRejectedWithoutAReader(source, ErrorCode.IMAGE_TYPE_UNSUPPORTED);
  }

  /**
   * Profile CMYK của file vẫn được dùng: profile mẫu đổi chỗ cyan và magenta, nên ảnh ra khác hẳn
   * với "Generic CMYK" mà TwelveMonkeys dùng khi không có profile. Profile chia 3 segment APP2.
   */
  @Test
  void normalize_cmykJpegWithAnIccProfile_convertsItsColorsWithThatProfile() {
    byte[] profile = ImageFixtures.swappedCyanMagentaCmykProfile();
    // Nửa trái cyan (C = 100%), nửa phải magenta (M = 100%).
    byte[] cmyk = ImageFixtures.cmykJpeg(32, 16, (x, y) -> x < 16 ? 0xFF000000 : 0x00FF0000);
    byte[] source =
        ImageFixtures.withJpegSegments(
            cmyk, 0xE2, ImageFixtures.jpegIccPayloads(profile, profile.length / 3 + 1));

    BufferedImage image = decode(normalizer.normalize(source));

    int cyanInk = image.getRGB(4, 8);
    assertThat(red(cyanInk)).as("red of C 100%").isGreaterThan(180);
    assertThat(green(cyanInk)).as("green of C 100%").isLessThan(80);
    int magentaInk = image.getRGB(28, 8);
    assertThat(red(magentaInk)).as("red of M 100%").isLessThan(80);
    assertThat(green(magentaInk)).as("green of M 100%").isGreaterThan(180);
  }

  @Test
  void normalize_pngWithAnSrgbProfile_keepsItsColors() {
    byte[] source =
        ImageFixtures.withPngIcc(
            ImageFixtures.png(ImageFixtures.rgb(16, 16, (x, y) -> 0x808080)),
            ICC_Profile.getInstance(ColorSpace.CS_sRGB).getData());

    BufferedImage image = decode(normalizer.normalize(source));

    assertThat(green(image.getRGB(8, 8))).isBetween(124, 132);
  }

  @Test
  void normalize_pngWithADisplayP3Profile_convertsItsColorsToSrgb() {
    int p3 = 0xC86432; // 200, 100, 50 trong Display P3
    byte[] profile = ImageFixtures.displayP3Profile();
    int expected = srgbOf(profile, p3);
    assertThat(red(expected) - red(p3)).as("the profile changes the colors").isGreaterThan(8);
    byte[] source =
        ImageFixtures.withPngIcc(
            ImageFixtures.png(ImageFixtures.rgb(16, 16, (x, y) -> p3)), profile);

    int actual = decode(normalizer.normalize(source)).getRGB(8, 8);

    assertThat(red(actual)).isCloseTo(red(expected), within(4));
    assertThat(green(actual)).isCloseTo(green(expected), within(4));
    assertThat(blue(actual)).isCloseTo(blue(expected), within(4));
  }

  /** Màu sRGB của {@code rgb} trong không gian của {@code profile}, theo LCMS của JDK. */
  private static int srgbOf(byte[] profile, int rgb) {
    ICC_ColorSpace space = new ICC_ColorSpace(ICC_Profile.getInstance(profile));
    float[] srgb = space.toRGB(new float[] {red(rgb) / 255f, green(rgb) / 255f, blue(rgb) / 255f});
    return Math.round(srgb[0] * 255) << 16
        | Math.round(srgb[1] * 255) << 8
        | Math.round(srgb[2] * 255);
  }

  // ==== Phần trong suốt ==================================================

  @Test
  void normalize_transparentPng_putsWhiteUnderTheTransparentPart() {
    // Trái: đen trong suốt hẳn. Giữa: đen trong suốt một nửa. Phải: đỏ đặc.
    byte[] source =
        ImageFixtures.png(
            ImageFixtures.argb(
                48, 16, (x, y) -> x < 16 ? 0x00000000 : x < 32 ? 0x80000000 : 0xFF000000 | RED));

    BufferedImage image = decode(normalizer.normalize(source));

    assertThat(colorAt(image, 8, 8)).isEqualTo(WHITE);
    assertThat(green(image.getRGB(24, 8))).isBetween(118, 136);
    assertThat(colorAt(image, 40, 8)).isEqualTo(RED);
  }

  /**
   * Reader PNG vẫn đọc tRNS khi {@code ignoreMetadata} (PCAR-97): ở PNG bảng màu, nó đọc cả
   * metadata; ở PNG RGB và xám, nó chỉ đọc tRNS.
   */
  @Test
  void normalize_palettePngWithATransparentColor_putsWhiteUnderIt() {
    int[] palette = {0xFF000000 | RED, 0x00000000};
    byte[] source = ImageFixtures.palettePng(32, 16, palette, (x, y) -> x < 16 ? 0 : 1);
    assertThat(new String(source, StandardCharsets.ISO_8859_1)).contains("PLTE", "tRNS");

    BufferedImage image = decode(normalizer.normalize(source));

    assertThat(colorAt(image, 8, 8)).isEqualTo(RED);
    assertThat(colorAt(image, 24, 8)).isEqualTo(WHITE);
  }

  @Test
  void normalize_rgbPngWithATransparentColorKey_putsWhiteUnderThatColor() {
    byte[] key = {0, 0, 0, 0, 0, (byte) 0xFF}; // xanh 0000FF, 16 bit mỗi kênh
    byte[] source =
        ImageFixtures.withPngChunk(
            ImageFixtures.pngRows(16, 16, y -> y < 8 ? RED : BLUE), "tRNS", key);

    BufferedImage image = decode(normalizer.normalize(source));

    assertThat(colorAt(image, 8, 4)).isEqualTo(RED);
    assertThat(colorAt(image, 8, 12)).isEqualTo(WHITE);
  }

  @Test
  void normalize_grayPng_keepsItsGray() {
    BufferedImage gray = new BufferedImage(16, 16, BufferedImage.TYPE_BYTE_GRAY);
    gray.getRaster().setSamples(0, 0, 16, 16, 0, new int[16 * 16]);
    gray.getRaster().setSamples(0, 8, 16, 8, 0, filled(16 * 8, 200));

    BufferedImage image = decode(normalizer.normalize(ImageFixtures.png(gray)));

    assertThat(green(image.getRGB(8, 4))).isLessThan(8);
    assertThat(green(image.getRGB(8, 12))).isBetween(196, 204);
    assertThat(red(image.getRGB(8, 12))).isEqualTo(blue(image.getRGB(8, 12)));
  }

  private static int[] filled(int length, int value) {
    int[] samples = new int[length];
    java.util.Arrays.fill(samples, value);
    return samples;
  }

  // ==== Thu nhỏ ==========================================================

  @Test
  void normalize_landscapeLargerThan2048_scalesItsLongSideTo2048() {
    byte[] source = ImageFixtures.pngRows(3000, 1500, y -> y < 750 ? RED : BLUE);

    NormalizedImage result = normalizer.normalize(source);

    assertThat(result.width()).isEqualTo(2048);
    assertThat(result.height()).isEqualTo(1024);
    BufferedImage image = decode(result);
    assertThat(image.getWidth()).isEqualTo(2048);
    assertThat(colorAt(image, 1024, 200)).isEqualTo(RED);
    assertThat(colorAt(image, 1024, 800)).isEqualTo(BLUE);
  }

  @Test
  void normalize_portraitTwiceAsTallAs2048_scalesItsLongSideTo2048() {
    byte[] source = ImageFixtures.pngRows(1200, 4100, y -> RED);

    NormalizedImage result = normalizer.normalize(source);

    assertThat(result.height()).isEqualTo(2048);
    assertThat(result.width()).isEqualTo(599);
  }

  @Test
  void normalize_imageOf2048OrLess_keepsItsSize() {
    byte[] source = ImageFixtures.pngRows(2048, 10, y -> RED);

    NormalizedImage result = normalizer.normalize(source);

    assertThat(result.width()).isEqualTo(2048);
    assertThat(result.height()).isEqualTo(10);
  }

  @ParameterizedTest(name = "long side {0}: one pixel of every {1}")
  @CsvSource({"1, 1", "2047, 1", "2048, 1", "4095, 1", "4096, 2", "6143, 2", "10000, 4"})
  void subsampling_isTheLongSideOver2048RoundedDownAndAtLeastOne(int longSide, int expected) {
    assertThat(ImageNormalizer.subsampling(longSide, 1, 3)).isEqualTo(expected);
  }

  /** Ảnh giải mã tối đa 64 MB (Medium 2 của reviewer trên PR #63): PNG 16 bit lấy mẫu thêm. */
  @ParameterizedTest(name = "{0} x {1}, {2} bytes per pixel: one pixel of every {3}")
  @CsvSource({
    "4095, 4095, 4, 1", // 8 bit RGBA: 67.076.100 byte, vừa dưới 64 MB
    "4095, 4095, 6, 2", // PNG RGB 16 bit: 100 MB ở mức 1
    "4095, 4095, 8, 2", // PNG RGBA 16 bit: 134 MB ở mức 1
    "3000, 3000, 8, 2",
    "2896, 2896, 8, 1", // 67.094.528 byte
    "10000, 5000, 8, 4",
    "1, 1, 8, 1"
  })
  void subsampling_keepsTheDecodedImageWithin64Megabytes(
      int width, int height, int bytesPerPixel, int expected) {
    int step = ImageNormalizer.subsampling(width, height, bytesPerPixel);

    assertThat(step).isEqualTo(expected);
    long decoded = (long) ceilDiv(width, step) * ceilDiv(height, step) * bytesPerPixel;
    assertThat(decoded).isLessThanOrEqualTo(64L * 1024 * 1024);
  }

  @Test
  void bytesPerPixel_isTheBandsTimesTheBytesOfTheirDataType() {
    assertThat(ImageNormalizer.bytesPerPixel(rawType(BufferedImage.TYPE_3BYTE_BGR))).isEqualTo(3);
    assertThat(ImageNormalizer.bytesPerPixel(rawType(BufferedImage.TYPE_4BYTE_ABGR))).isEqualTo(4);
    assertThat(ImageNormalizer.bytesPerPixel(rawType(BufferedImage.TYPE_USHORT_GRAY))).isEqualTo(2);
    ImageTypeSpecifier rgba16 =
        ImageTypeSpecifier.createInterleaved(
            ColorSpace.getInstance(ColorSpace.CS_sRGB),
            new int[] {0, 1, 2, 3},
            DataBuffer.TYPE_USHORT,
            true,
            false);
    assertThat(ImageNormalizer.bytesPerPixel(rgba16)).isEqualTo(8);
  }

  @Test
  void bytesPerPixel_ofAReaderWithoutARawType_isEight() {
    assertThat(ImageNormalizer.bytesPerPixel(null)).isEqualTo(8);
  }

  @ParameterizedTest(name = "alpha {0}")
  @CsvSource({"false", "true"})
  void normalize_png16Bit_returnsAJpegOfTheSameColors(boolean alpha) {
    byte[] source = ImageFixtures.png16Rows(64, 32, alpha, y -> y < 16 ? RED : BLUE);

    NormalizedImage result = normalizer.normalize(source);

    assertThat(result.width()).isEqualTo(64);
    BufferedImage image = decode(result);
    assertThat(colorAt(image, 32, 4)).isEqualTo(RED);
    assertThat(colorAt(image, 32, 28)).isEqualTo(BLUE);
  }

  private static ImageTypeSpecifier rawType(int bufferedImageType) {
    return ImageTypeSpecifier.createFromBufferedImageType(bufferedImageType);
  }

  private static int ceilDiv(int value, int divisor) {
    return (value + divisor - 1) / divisor;
  }

  // ==== Kích thước đọc từ header ==========================================

  @Test
  void normalize_jpegHeaderClaiming60Megapixels_isRejectedBeforeDecoding() {
    assertRejected(
        ImageFixtures.jpegHeaderOnly(10_000, 6_000), ErrorCode.IMAGE_DIMENSIONS_TOO_LARGE);
  }

  @Test
  void normalize_pngHeaderClaiming60Megapixels_isRejectedBeforeDecoding() {
    assertRejected(
        ImageFixtures.pngHeaderOnly(10_000, 6_000), ErrorCode.IMAGE_DIMENSIONS_TOO_LARGE);
  }

  @Test
  void normalize_headerWithALongSideOver10000_isRejectedBeforeDecoding() {
    assertRejected(ImageFixtures.pngHeaderOnly(10_001, 100), ErrorCode.IMAGE_DIMENSIONS_TOO_LARGE);
    assertRejected(ImageFixtures.jpegHeaderOnly(100, 10_001), ErrorCode.IMAGE_DIMENSIONS_TOO_LARGE);
  }

  @Test
  void normalize_jpegHeaderOfZeroLines_isUnreadable() {
    assertRejected(ImageFixtures.jpegHeaderOnly(100, 0), ErrorCode.IMAGE_UNREADABLE);
  }

  // ==== Cấu trúc của JPEG (JpegStructureTest có từng ca) =======================

  @Test
  void normalize_losslessJpegOf10000By5000_isUnsupported() {
    byte[] source =
        ImageFixtures.jpegOf(
            ImageFixtures.jpegSof(0xC3, 10_000, 5_000, 0x11),
            ImageFixtures.jpegScan(1),
            ImageFixtures.JPEG_EOI);

    assertRejected(source, ErrorCode.IMAGE_TYPE_UNSUPPORTED);
  }

  @Test
  void normalize_jpegOf65Scans_isUnsupported() {
    assertRejected(ImageFixtures.progressiveJpeg(64, 64, 1, 64), ErrorCode.IMAGE_TYPE_UNSUPPORTED);
  }

  @Test
  void normalize_progressiveJpegWhoseCoefficientsTakeOver64Megabytes_isTooLarge() {
    assertRejected(
        ImageFixtures.progressiveJpeg(4096, 2736, 3, 1), ErrorCode.IMAGE_DIMENSIONS_TOO_LARGE);
  }

  @ParameterizedTest(name = "{0} components")
  @CsvSource({"1", "3", "4"})
  void normalize_progressiveJpegOf64Scans_isDecoded(int components) {
    // 1 scan DC, rồi 63 lượt scan AC: chỉ 1 thành phần mới vừa 64 scan.
    int acScans = components == 1 ? 63 : 1;
    byte[] source = ImageFixtures.progressiveJpeg(64, 32, components, acScans);

    NormalizedImage result = normalizer.normalize(source);

    assertThat(result.width()).isEqualTo(64);
    assertThat(result.height()).isEqualTo(32);
  }

  @Test
  void normalize_jpegWith64SegmentsBeforeItsFirstScan_isDecoded() {
    NormalizedImage result = normalizer.normalize(jpegWithSegmentsBeforeItsScan(64));

    assertThat(result.width()).isEqualTo(64);
    assertThat(colorAt(decode(result), 32, 16)).isEqualTo(RED);
  }

  @Test
  void normalize_jpegWith65SegmentsBeforeItsFirstScan_isUnsupportedWithoutDecoding() {
    assertRejectedWithoutAReader(
        jpegWithSegmentsBeforeItsScan(65), ErrorCode.IMAGE_TYPE_UNSUPPORTED);
  }

  /** Hai file của security vòng 2 trên PR #63, tự tạo lại: 48 KB và 10 MB. */
  @ParameterizedTest(name = "{1} empty segments FF {0}")
  @CsvSource({"C4, 12000", "FE, 2500000"})
  void normalize_jpegWithThousandsOfEmptySegments_isUnsupportedWithoutDecoding(
      String marker, int count) {
    byte[] source = ImageFixtures.jpegAfterEmptySegments(Integer.parseInt(marker, 16), count);

    assertRejectedWithoutAReader(source, ErrorCode.IMAGE_TYPE_UNSUPPORTED);
  }

  /** JPEG của ImageIO, với COM chèn thêm cho đủ {@code segments} segment trước SOS. */
  private static byte[] jpegWithSegmentsBeforeItsScan(int segments) {
    byte[] jpeg = ImageFixtures.jpeg(ImageFixtures.rgb(64, 32, (x, y) -> RED));
    int written = markersOf(jpeg).size() - 1; // trừ SOS
    for (int i = written; i < segments; i++) {
      jpeg = ImageFixtures.withJpegSegment(jpeg, 0xFE, ascii("test"));
    }
    return jpeg;
  }

  // ==== Cấu trúc của PNG (PngStructureTest có từng ca) ========================

  @Test
  void normalize_pngWith64ChunksBeforeItsImageData_isDecoded() {
    NormalizedImage result =
        normalizer.normalize(ImageFixtures.pngWithChunksBeforeItsImageData(64));

    assertThat(result.width()).isEqualTo(8);
    assertThat(colorAt(decode(result), 4, 4)).isEqualTo(RED);
  }

  @Test
  void normalize_pngWith65ChunksBeforeItsImageData_isUnsupportedWithoutDecoding() {
    assertRejectedWithoutAReader(
        ImageFixtures.pngWithChunksBeforeItsImageData(65), ErrorCode.IMAGE_TYPE_UNSUPPORTED);
  }

  /**
   * Các file của security vòng 3 trên PR #63, tự tạo lại: bị từ chối ở bước 2, trước khi lấy chỗ xử
   * lý. Lớp thứ hai, {@code ignoreMetadata}, thì {@link ImageNormalizerMemoryTest} thử với chúng.
   */
  @ParameterizedTest(name = "{0}")
  @MethodSource("pngsWithThousandsOfTextChunks")
  void normalize_pngWithThousandsOfTextChunks_isUnsupportedWithoutDecoding(
      String kind, byte[] png) {
    assertRejectedWithoutAReader(png, ErrorCode.IMAGE_TYPE_UNSUPPORTED);
  }

  static Stream<Arguments> pngsWithThousandsOfTextChunks() {
    byte[] rgb = ImageFixtures.pngRows(8, 8, y -> RED);
    byte[] palette = ImageFixtures.palettePng(8, 8, new int[] {0xFF000000 | RED}, (x, y) -> 0);
    return Stream.of(
        arguments(
            "10 MB of 740,000 empty tEXt",
            ImageFixtures.withPngChunks(
                rgb, ImageFixtures.repeat(ImageFixtures.emptyTextChunk(), 740_000))),
        arguments(
            "RGB with 3,000 zTXt",
            ImageFixtures.withPngChunks(
                rgb, ImageFixtures.repeat(ImageFixtures.zeroFilledZtxtChunk(), 3000))),
        arguments(
            "RGB with 3,000 compressed iTXt",
            ImageFixtures.withPngChunks(
                rgb, ImageFixtures.repeat(ImageFixtures.zeroFilledCompressedItxtChunk(), 3000))),
        arguments(
            "palette with 3,000 zTXt",
            ImageFixtures.withPngChunks(
                palette, ImageFixtures.repeat(ImageFixtures.zeroFilledZtxtChunk(), 3000))));
  }

  // ==== Chunk sau dữ liệu ảnh của PNG: reader chỉ nhận phần file tới hết dãy IDAT (PCAR-97) ====

  /**
   * File của comment 11042 trên PCAR-97: qua bước 2, vì các chunk nằm sau IDAT. Bộ nhớ của nó thì
   * {@link ImageNormalizerMemoryTest} đo.
   */
  @Test
  void normalize_palettePngWithTenMegabytesOfTextChunksAfterItsImageData_isDecoded() {
    byte[] palette = ImageFixtures.palettePng(8, 8, new int[] {0xFF000000 | RED}, (x, y) -> 0);
    byte[] source =
        ImageFixtures.withPngChunksAfterItsImageData(
            palette, ImageFixtures.repeat(ImageFixtures.emptyTextChunk(), 740_000));
    assertThat(source.length).isBetween(10_000_000, 10 * 1024 * 1024);

    NormalizedImage result = normalizer.normalize(source);

    assertThat(result.width()).isEqualTo(8);
    assertThat(colorAt(decode(result), 4, 4)).isEqualTo(RED);
  }

  /**
   * Chunk sau dãy IDAT không tới reader nào (bạn chọn ngày 2026-12-16 trên PR #65). Ở head {@code
   * ce35026}, reader của PNG bảng màu đọc chúng tới IEND, nên một chunk hỏng ở đó, hay thiếu IEND,
   * làm ảnh thành {@code IMAGE_UNREADABLE}. Reader của PNG RGB và xám đã dừng ở IDAT đầu tiên.
   */
  @ParameterizedTest(name = "{0}")
  @MethodSource("palettePngsBrokenAfterTheirImageData")
  void normalize_palettePngBrokenAfterItsImageData_isDecoded(String kind, byte[] source) {
    BufferedImage image = decode(normalizer.normalize(source));

    assertThat(colorAt(image, 8, 8)).isEqualTo(RED);
    assertThat(colorAt(image, 24, 8)).isEqualTo(WHITE);
  }

  static Stream<Arguments> palettePngsBrokenAfterTheirImageData() {
    int[] palette = {0xFF000000 | RED, 0x00000000};
    byte[] png = ImageFixtures.palettePng(32, 16, palette, (x, y) -> x < 16 ? 0 : 1);
    byte[] pastTheEnd = ImageFixtures.pngChunk("tEXt", ascii("a\0"));
    ByteBuffer.wrap(pastTheEnd).putInt(0, 0x7FFF_FFFF);
    return Stream.of(
        arguments("without IEND", ImageFixtures.withoutPngEnd(png)),
        arguments(
            "with a chunk running past the end",
            ImageFixtures.withPngChunksAfterItsImageData(png, pastTheEnd)));
  }

  /** Reader nhận cả dãy IDAT liền nhau, nên mọi hàng của ảnh được giải mã. */
  @ParameterizedTest(name = "{0}")
  @MethodSource("pngsOfARedHalfAndABlueHalf")
  void normalize_pngWithItsImageDataInSeveralChunks_decodesEveryRow(String kind, byte[] png) {
    byte[] source =
        ImageFixtures.withPngChunksAfterItsImageData(
            ImageFixtures.withImageDataInChunks(png, 3),
            ImageFixtures.repeat(ImageFixtures.emptyTextChunk(), 100));

    BufferedImage image = decode(normalizer.normalize(source));

    assertThat(colorAt(image, 8, 2)).isEqualTo(RED);
    assertThat(colorAt(image, 8, 29)).isEqualTo(BLUE);
  }

  static Stream<Arguments> pngsOfARedHalfAndABlueHalf() {
    int[] palette = {0xFF000000 | RED, 0xFF000000 | BLUE};
    return Stream.of(
        arguments("RGB", ImageFixtures.pngRows(16, 32, y -> y < 16 ? RED : BLUE)),
        arguments("palette", ImageFixtures.palettePng(16, 32, palette, (x, y) -> y < 16 ? 0 : 1)));
  }

  /**
   * EXIF Orientation vẫn được đọc từ file gốc ({@link ImageChunks}), kể cả khi eXIf nằm sau IDAT,
   * ngoài phần file mà reader nhận.
   */
  @Test
  void normalize_palettePngWithExifAfterItsImageData_turnsTheImageClockwise() {
    int[] palette = {0xFF000000 | WHITE, 0xFF000000 | RED, 0xFF000000 | BLUE};
    byte[] png =
        ImageFixtures.palettePng(
            64,
            32,
            palette,
            (x, y) ->
                switch (cornerMarkers(x, y, 64)) {
                  case RED -> 1;
                  case BLUE -> 2;
                  default -> 0;
                });
    byte[] source =
        ImageFixtures.withPngChunksAfterItsImageData(
            png, ImageFixtures.pngChunk("eXIf", ImageFixtures.exif(6, ByteOrder.LITTLE_ENDIAN)));

    BufferedImage image = decode(normalizer.normalize(source));

    assertThat(image.getWidth()).isEqualTo(32);
    assertThat(Corner.TOP_RIGHT.colorIn(image)).isEqualTo(RED);
    assertThat(Corner.BOTTOM_RIGHT.colorIn(image)).isEqualTo(BLUE);
  }

  @Test
  void normalize_jpegRejectedByItsStructure_isRejectedWithoutWaitingForASlot() {
    Semaphore slots = new Semaphore(2);
    slots.acquireUninterruptibly(2);
    ImageNormalizer busy =
        new ImageNormalizer(slots, Duration.ofSeconds(30), ImageNormalizer.DECODE_DEADLINE);

    assertThatThrownBy(() -> busy.normalize(ImageFixtures.progressiveJpeg(64, 64, 1, 64)))
        .isInstanceOfSatisfying(
            BusinessException.class,
            e -> assertThat(e.getCode()).isEqualTo(ErrorCode.IMAGE_TYPE_UNSUPPORTED));
  }

  // ==== File không phải ảnh ===============================================

  @Test
  void normalize_textFileRenamedToJpg_isRejectedAsUnsupported() {
    assertRejected(
        "name,phone\nTest,0000\n".getBytes(StandardCharsets.UTF_8),
        ErrorCode.IMAGE_TYPE_UNSUPPORTED);
  }

  @Test
  void normalize_gif_isRejectedAsUnsupported() {
    assertRejected(ascii("GIF89a\u0001\0\u0001\0\0\0\0;"), ErrorCode.IMAGE_TYPE_UNSUPPORTED);
  }

  @Test
  void normalize_jpegSignatureFollowedByText_isUnreadable() {
    assertRejected(
        ImageFixtures.concat(new byte[] {(byte) 0xFF, (byte) 0xD8, (byte) 0xFF}, ascii("hello")),
        ErrorCode.IMAGE_UNREADABLE);
  }

  @Test
  void normalize_truncatedPng_isUnreadable() {
    byte[] png = ImageFixtures.png(ImageFixtures.rgb(64, 64, (x, y) -> x * 4 << 8 | y * 4));
    byte[] truncated = java.util.Arrays.copyOf(png, png.length / 2);

    assertRejected(truncated, ErrorCode.IMAGE_UNREADABLE);
  }

  // ==== WebP: không nhận ở dạng nào (bước 1) ===================================

  /**
   * Mọi WebP ra {@code IMAGE_TYPE_UNSUPPORTED} theo các byte đầu, trước khi gọi reader nào (NFR13;
   * chọn ngày 2026-12-15 trên PR #63). Bước 1 chỉ đọc 12 byte đầu, nên các file này chỉ cần đúng
   * dạng RIFF và chunk: WebP lossy chỉ có frame header của VP8.
   */
  @ParameterizedTest(name = "{0}")
  @MethodSource("webpFiles")
  void normalize_anyWebp_isUnsupportedWithoutDecoding(String kind, byte[] webp) {
    assertThat(new String(webp, 8, 4, StandardCharsets.ISO_8859_1)).isEqualTo("WEBP");

    assertRejectedWithoutAReader(webp, ErrorCode.IMAGE_TYPE_UNSUPPORTED);
  }

  static Stream<Arguments> webpFiles() {
    byte[] lossy = ImageFixtures.vp8Chunk(64, 32);
    byte[] frame = ImageFixtures.anmfChunk(64, 32, lossy);
    byte[] opaque = ImageFixtures.uncompressedAlpha(64, 32, (x, y) -> 0xFF);
    return Stream.of(
        arguments("lossy", ImageFixtures.webpOf(lossy)),
        arguments("lossless", ImageFixtures.webp(48, 24, false, (x, y) -> 0xFF000000 | RED)),
        arguments(
            "lossless with alpha",
            ImageFixtures.webp(48, 24, true, (x, y) -> x < 24 ? 0 : 0xFF000000 | RED)),
        arguments(
            "lossy with uncompressed alpha",
            ImageFixtures.lossyWebpWithAlpha(64, 32, opaque, lossy)),
        arguments("animated", ImageFixtures.animatedWebp(64, 32, frame, frame)),
        // Vòng 1 của security: mỗi file nêu 65.536 nhóm prefix code.
        arguments(
            "security 1: VP8L 64 x 64 with 65,536 prefix code groups",
            ImageFixtures.losslessWebpWithPrefixGroups(64, 64, 65_535)),
        arguments(
            "security 1: ALPH compression 1 with 65,536 prefix code groups",
            ImageFixtures.lossyWebpWithAlpha(
                64, 32, ImageFixtures.losslessAlphaWithPrefixGroups(65_535), lossy)),
        // Vòng 2 của security và của reviewer.
        arguments(
            "security 2: VP8L header running past the end of its ANMF",
            ImageFixtures.animatedWebpWithAChunkPastItsFrame(65_535)),
        arguments(
            "security 2: 3,400 ALPH chunks in a 4,095 x 4,095 canvas",
            ImageFixtures.webpOf(
                ImageFixtures.vp8xChunk(0x10, 4095, 4095),
                lossy,
                ImageFixtures.repeat(ImageFixtures.webpChunk("ALPH", new byte[1]), 3400))),
        arguments(
            "security 2: VP8 frame of 16,383 x 16,383 in a 64 x 64 canvas",
            ImageFixtures.webpOf(
                ImageFixtures.vp8xChunk(0, 64, 64), ImageFixtures.vp8Chunk(16_383, 16_383))),
        arguments(
            "reviewer 2: 80 VP8 chunks in a 10,000 x 5,000 canvas",
            ImageFixtures.webpOf(
                ImageFixtures.vp8xChunk(0, 10_000, 5_000),
                ImageFixtures.repeat(ImageFixtures.vp8Chunk(10_000, 5_000), 80))));
  }

  // ==== Không metadata ===================================================

  @Test
  void normalize_jpegWithExifGpsXmpAndAComment_writesNoneOfThem() {
    byte[] source =
        ImageFixtures.withJpegMetadata(
            ImageFixtures.jpeg(ImageFixtures.rgb(32, 32, (x, y) -> RED)), 1);
    assertThat(contains(source, CAMERA_MAKE)).as("fixture has EXIF").isTrue();

    assertHasNoMetadata(normalizer.normalize(source));
  }

  @Test
  void normalize_pngWithExifGpsXmpAndText_writesNoneOfThem() {
    byte[] source =
        ImageFixtures.withPngMetadata(
            ImageFixtures.png(ImageFixtures.rgb(32, 32, (x, y) -> RED)), 1);

    assertHasNoMetadata(normalizer.normalize(source));
  }

  /** Ảnh ra chỉ có SOI, APP0 của JFIF, bảng lượng tử và Huffman, SOF, SOS và EOI. */
  private static void assertHasNoMetadata(NormalizedImage result) {
    byte[] jpeg = result.bytes();
    assertThat(markersOf(jpeg))
        .as("JPEG markers")
        .allMatch(marker -> marker == 0xE0 || marker == 0xDB || marker == 0xC4 || isFrame(marker))
        .contains(0xE0);
    assertThat(contains(jpeg, "Exif")).as("EXIF").isFalse();
    assertThat(contains(jpeg, CAMERA_MAKE)).as("camera make").isFalse();
    assertThat(contains(jpeg, "http://ns.adobe.com/xap")).as("XMP").isFalse();
    assertThat(contains(jpeg, XMP_MARKER)).as("XMP text").isFalse();
    assertThat(contains(jpeg, COMMENT)).as("comment").isFalse();
    assertThat(contains(jpeg, "ICC_PROFILE")).as("ICC").isFalse();
  }

  private static boolean isFrame(int marker) {
    return marker == 0xC0 || marker == 0xC1 || marker == 0xC2 || marker == 0xDA;
  }

  // ==== Tối đa 2 ảnh cùng lúc ===============================================

  @Test
  void normalize_whenEverySlotIsTaken_waitsThenThrowsServiceUnavailable() {
    Semaphore slots = new Semaphore(2);
    slots.acquireUninterruptibly(2);
    ImageNormalizer busy =
        new ImageNormalizer(slots, Duration.ofMillis(50), ImageNormalizer.DECODE_DEADLINE);
    byte[] source = ImageFixtures.png(ImageFixtures.rgb(8, 8, (x, y) -> RED));

    long start = System.nanoTime();
    assertThatThrownBy(() -> busy.normalize(source))
        .isInstanceOfSatisfying(
            BusinessException.class,
            e -> {
              assertThat(e.getCode()).isEqualTo(ErrorCode.IMAGE_STORAGE_UNAVAILABLE);
              assertThat(e.getStatus().value()).isEqualTo(503);
            });
    assertThat(Duration.ofNanos(System.nanoTime() - start))
        .isGreaterThanOrEqualTo(Duration.ofMillis(50));
  }

  @Test
  void normalize_whenASlotIsFree_takesItAndGivesItBack() {
    Semaphore slots = new Semaphore(2);
    slots.acquireUninterruptibly(1);
    ImageNormalizer oneFree =
        new ImageNormalizer(slots, Duration.ofMillis(50), ImageNormalizer.DECODE_DEADLINE);

    NormalizedImage result =
        oneFree.normalize(ImageFixtures.png(ImageFixtures.rgb(8, 8, (x, y) -> RED)));

    assertThat(result.width()).isEqualTo(8);
    assertThat(slots.availablePermits()).isEqualTo(1);
  }

  @Test
  void normalize_givesItsSlotBackAfterAFailure() {
    Semaphore slots = new Semaphore(2);
    ImageNormalizer withSlots =
        new ImageNormalizer(slots, Duration.ofMillis(50), ImageNormalizer.DECODE_DEADLINE);

    assertThatThrownBy(() -> withSlots.normalize(ImageFixtures.pngHeaderOnly(10_000, 6_000)))
        .isInstanceOf(BusinessException.class);
    assertThat(slots.availablePermits()).isEqualTo(2);
  }

  @Test
  void normalize_whenInterruptedWhileWaiting_throwsServiceUnavailableAndKeepsTheInterrupt() {
    Semaphore slots = new Semaphore(2);
    slots.acquireUninterruptibly(2);
    ImageNormalizer busy =
        new ImageNormalizer(slots, Duration.ofSeconds(30), ImageNormalizer.DECODE_DEADLINE);
    Thread.currentThread().interrupt();
    try {
      assertThatThrownBy(
              () -> busy.normalize(ImageFixtures.png(ImageFixtures.rgb(8, 8, (x, y) -> RED))))
          .isInstanceOfSatisfying(
              BusinessException.class,
              e -> assertThat(e.getCode()).isEqualTo(ErrorCode.IMAGE_STORAGE_UNAVAILABLE));
      assertThat(Thread.currentThread().isInterrupted()).isTrue();
    } finally {
      Thread.interrupted();
    }
  }

  @Test
  void normalize_fileThatIsNotAnImage_isRejectedWithoutWaitingForASlot() {
    Semaphore slots = new Semaphore(2);
    slots.acquireUninterruptibly(2);
    ImageNormalizer busy =
        new ImageNormalizer(slots, Duration.ofSeconds(30), ImageNormalizer.DECODE_DEADLINE);

    assertThatThrownBy(() -> busy.normalize(ascii("not an image")))
        .isInstanceOfSatisfying(
            BusinessException.class,
            e -> assertThat(e.getCode()).isEqualTo(ErrorCode.IMAGE_TYPE_UNSUPPORTED));
  }

  // ==== Hạn giờ giải mã (lớp chặn thứ hai, sau giới hạn số scan) ===================

  @Test
  void decodeDeadline_isTenSeconds() {
    assertThat(ImageNormalizer.DECODE_DEADLINE).isEqualTo(Duration.ofSeconds(10));
  }

  /**
   * JPEG progressive xám 8.192 x 4.096 với 64 scan, lớn nhất mà bước kiểm cấu trúc nhận: mỗi scan
   * là một lượt giải mã cả ảnh, nên giải mã đủ mất cỡ 2 giây. Hạn 0 thì reader dừng ngay lượt đầu.
   */
  @Test
  void normalize_progressiveJpegPastTheDeadline_stopsDecodingAndIsUnreadable(
      CapturedOutput output) {
    Semaphore slots = new Semaphore(2);
    ImageNormalizer hurried = new ImageNormalizer(slots, Duration.ofSeconds(30), Duration.ZERO);
    byte[] source = ImageFixtures.progressiveJpeg(8192, 4096, 1, 63);

    long start = System.nanoTime();
    assertThatThrownBy(() -> hurried.normalize(source))
        .isInstanceOfSatisfying(
            BusinessException.class,
            e -> assertThat(e.getCode()).isEqualTo(ErrorCode.IMAGE_UNREADABLE));
    Duration elapsed = Duration.ofNanos(System.nanoTime() - start);

    assertThat(elapsed).isLessThan(Duration.ofSeconds(1));
    assertThat(slots.availablePermits()).isEqualTo(2);
    assertThat(output.getOut()).contains("WARN").contains("JPEG image of 8192 x 4096 px");
  }

  /** Ảnh dở dang không được dùng, với mọi reader. */
  @ParameterizedTest(name = "{0}")
  @CsvSource({"jpeg", "png", "cmyk"})
  void normalize_anyImagePastTheDeadline_isUnreadable(String kind) {
    ImageNormalizer hurried =
        new ImageNormalizer(new Semaphore(2), Duration.ofSeconds(30), Duration.ZERO);
    BufferedImage image = ImageFixtures.rgb(64, 32, (x, y) -> RED);
    byte[] source =
        switch (kind) {
          case "jpeg" -> ImageFixtures.jpeg(image);
          case "png" -> ImageFixtures.png(image);
          default -> ImageFixtures.cmykJpeg(64, 32, (x, y) -> 0xFF000000);
        };

    assertRejected(hurried, source, ErrorCode.IMAGE_UNREADABLE);
  }

  // ==== Plugin của ImageIO ================================================

  /**
   * api không cài {@code imageio-webp}: không reader WebP nào được đăng ký, nên không file nào được
   * giải mã như WebP. Chỉ kiểm trên classpath phẳng của test, nơi ImageIO tự thấy TwelveMonkeys.
   * Việc {@code ImageIO.scanForPlugins()} tìm được reader JPEG của TwelveMonkeys trong jar của
   * Spring Boot thì integration test của API tải ảnh lên (PCAR-59) kiểm, bằng một JPEG CMYK gửi qua
   * API.
   */
  @Test
  void imageIo_hasNoWebpReaderAndTheJpegReaderOfTwelveMonkeysFirst() {
    assertThat(ImageIO.getImageReadersByFormatName("webp")).isExhausted();
    assertThat(ImageIO.getImageReadersByMIMEType("image/webp")).isExhausted();
    assertThat(ImageIO.getImageReadersByFormatName("jpeg").next().getClass().getName())
        .startsWith("com.twelvemonkeys.");
  }

  // ==== Hàm phụ ===========================================================

  private void assertRejected(byte[] source, ErrorCode code) {
    assertRejected(normalizer, source, code);
  }

  /**
   * Mọi chỗ xử lý đều bận, và không chờ chỗ nào: reader chỉ được lấy sau khi có chỗ, nên lỗi {@code
   * code}, không phải 503, là file bị từ chối trước khi gọi reader nào.
   */
  private static void assertRejectedWithoutAReader(byte[] source, ErrorCode code) {
    ImageNormalizer busy =
        new ImageNormalizer(new Semaphore(0), Duration.ZERO, ImageNormalizer.DECODE_DEADLINE);

    assertRejected(busy, source, code);
  }

  private static void assertRejected(ImageNormalizer normalizer, byte[] source, ErrorCode code) {
    assertThatThrownBy(() -> normalizer.normalize(source))
        .isInstanceOfSatisfying(
            BusinessException.class,
            e -> {
              assertThat(e.getCode()).isEqualTo(code);
              assertThat(e.getStatus().value()).isEqualTo(400);
            });
  }

  private static BufferedImage decode(NormalizedImage result) {
    try {
      BufferedImage image = ImageIO.read(new ByteArrayInputStream(result.bytes()));
      assertThat(image).as("decodable JPEG").isNotNull();
      assertThat(image.getWidth()).isEqualTo(result.width());
      assertThat(image.getHeight()).isEqualTo(result.height());
      return image;
    } catch (IOException e) {
      throw new UncheckedIOException(e);
    }
  }

  /** Màu gần nhất trong đỏ, xanh, trắng, đen: JPEG làm lệch màu vài đơn vị. */
  private static int colorAt(BufferedImage image, int x, int y) {
    int rgb = image.getRGB(x, y);
    int best = WHITE;
    int bestDistance = Integer.MAX_VALUE;
    for (int candidate : new int[] {RED, BLUE, WHITE, BLACK}) {
      int distance =
          Math.abs(red(rgb) - red(candidate))
              + Math.abs(green(rgb) - green(candidate))
              + Math.abs(blue(rgb) - blue(candidate));
      if (distance < bestDistance) {
        best = candidate;
        bestDistance = distance;
      }
    }
    assertThat(bestDistance).as("color %06x at %d,%d", rgb & 0xFFFFFF, x, y).isLessThan(90);
    return best;
  }

  private static int red(int rgb) {
    return (rgb >> 16) & 0xFF;
  }

  private static int green(int rgb) {
    return (rgb >> 8) & 0xFF;
  }

  private static int blue(int rgb) {
    return rgb & 0xFF;
  }

  /** Marker của mỗi segment trước SOS, rồi SOS: phần sau SOS là dữ liệu ảnh. */
  private static List<Integer> markersOf(byte[] jpeg) {
    List<Integer> markers = new ArrayList<>();
    int pos = 2;
    while (pos + 4 <= jpeg.length && (jpeg[pos] & 0xFF) == 0xFF) {
      int marker = jpeg[pos + 1] & 0xFF;
      markers.add(marker);
      if (marker == 0xDA) {
        break;
      }
      pos += 2 + (((jpeg[pos + 2] & 0xFF) << 8) | (jpeg[pos + 3] & 0xFF));
    }
    return markers;
  }

  private static boolean contains(byte[] bytes, String text) {
    return new String(bytes, StandardCharsets.ISO_8859_1).contains(text);
  }

  /** Góc của ảnh ra, đọc ở giữa ô 16 x 16 của góc đó. */
  enum Corner {
    TOP_LEFT,
    TOP_RIGHT,
    BOTTOM_LEFT,
    BOTTOM_RIGHT;

    int colorIn(BufferedImage image) {
      int x = this == TOP_LEFT || this == BOTTOM_LEFT ? 8 : image.getWidth() - 8;
      int y = this == TOP_LEFT || this == TOP_RIGHT ? 8 : image.getHeight() - 8;
      return colorAt(image, x, y);
    }
  }
}
