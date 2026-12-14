package com.tungph7.learnpostgres.feature.media.service;

import static com.tungph7.learnpostgres.feature.media.service.ImageFixtures.ascii;
import static com.tungph7.learnpostgres.feature.media.service.ImageFixtures.concat;
import static org.assertj.core.api.Assertions.assertThat;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.util.Arrays;
import java.util.zip.DeflaterOutputStream;

import org.junit.jupiter.api.Test;

/** Khối EXIF và profile ICC trong container của ảnh, kể cả container hỏng. */
class ImageChunksTest {

  private static final byte[] TIFF = ImageFixtures.exif(6, ByteOrder.BIG_ENDIAN);

  private static byte[] smallJpeg() {
    return ImageFixtures.jpeg(ImageFixtures.rgb(8, 8, (x, y) -> ImageFixtures.RED));
  }

  private static byte[] smallPng() {
    return ImageFixtures.png(ImageFixtures.rgb(8, 8, (x, y) -> ImageFixtures.RED));
  }

  private static byte[] bytesOf(ByteBuffer buffer) {
    byte[] bytes = new byte[buffer.remaining()];
    buffer.duplicate().get(bytes);
    return bytes;
  }

  // ==== JPEG ============================================================

  @Test
  void exif_ofAJpeg_isTheTiffBlockOfItsApp1Segment() {
    byte[] jpeg = ImageFixtures.withJpegExif(smallJpeg(), 6);

    assertThat(ImageChunks.exif(ImageFormat.JPEG, jpeg))
        .map(ImageChunksTest::bytesOf)
        .contains(TIFF);
  }

  @Test
  void exif_ofAJpegWithXmpBeforeExif_skipsTheXmpSegment() {
    byte[] jpeg = ImageFixtures.withJpegMetadata(smallJpeg(), 6);

    assertThat(ImageChunks.exif(ImageFormat.JPEG, jpeg))
        .map(ImageChunksTest::bytesOf)
        .contains(TIFF);
  }

  @Test
  void exif_ofAJpegWithoutExif_isEmpty() {
    assertThat(ImageChunks.exif(ImageFormat.JPEG, smallJpeg())).isEmpty();
  }

  @Test
  void exif_afterFillBytesAndAStandaloneMarker_isStillFound() {
    byte[] segment = concat(ascii("Exif\0\0"), TIFF);
    int length = segment.length + 2;
    byte[] jpeg =
        concat(
            new byte[] {(byte) 0xFF, (byte) 0xD8, (byte) 0xFF, (byte) 0xFF, (byte) 0xD0},
            new byte[] {(byte) 0xFF, (byte) 0xE1, (byte) (length >> 8), (byte) length},
            segment);

    assertThat(ImageChunks.exif(ImageFormat.JPEG, jpeg))
        .map(ImageChunksTest::bytesOf)
        .contains(TIFF);
  }

  @Test
  void exif_ofAJpegWhoseSegmentRunsPastTheEnd_isEmpty() {
    byte[] jpeg = {(byte) 0xFF, (byte) 0xD8, (byte) 0xFF, (byte) 0xE1, 0x7F, 0x7F, 'E', 'x'};

    assertThat(ImageChunks.exif(ImageFormat.JPEG, jpeg)).isEmpty();
  }

  @Test
  void exif_ofAJpegWithASegmentLengthBelowTwo_isEmpty() {
    byte[] jpeg = {(byte) 0xFF, (byte) 0xD8, (byte) 0xFF, (byte) 0xE1, 0, 1, 0, 0};

    assertThat(ImageChunks.exif(ImageFormat.JPEG, jpeg)).isEmpty();
  }

  @Test
  void exif_ofAJpegWithoutAMarkerWhereOneShouldBe_isEmpty() {
    byte[] jpeg = {(byte) 0xFF, (byte) 0xD8, 'h', 'e', 'l', 'l', 'o'};

    assertThat(ImageChunks.exif(ImageFormat.JPEG, jpeg)).isEmpty();
  }

  @Test
  void exif_ofAJpeg_isNotLookedForAfterTheStartOfScan() {
    byte[] jpeg =
        concat(
            new byte[] {(byte) 0xFF, (byte) 0xD8, (byte) 0xFF, (byte) 0xDA, 0, 2},
            new byte[] {(byte) 0xFF, (byte) 0xE1, 0, 8},
            ascii("Exif\0\0"));

    assertThat(ImageChunks.exif(ImageFormat.JPEG, jpeg)).isEmpty();
  }

  // ==== PNG =============================================================

  @Test
  void exif_ofAPng_isItsExifChunk() {
    byte[] png = ImageFixtures.withPngChunk(smallPng(), "eXIf", TIFF);

    assertThat(ImageChunks.exif(ImageFormat.PNG, png)).map(ImageChunksTest::bytesOf).contains(TIFF);
  }

  @Test
  void exif_ofAPngWithTheJpegExifHeader_dropsTheHeader() {
    byte[] png = ImageFixtures.withPngChunk(smallPng(), "eXIf", concat(ascii("Exif\0\0"), TIFF));

    assertThat(ImageChunks.exif(ImageFormat.PNG, png)).map(ImageChunksTest::bytesOf).contains(TIFF);
  }

  @Test
  void exif_ofAPngWithoutExif_isEmpty() {
    assertThat(ImageChunks.exif(ImageFormat.PNG, smallPng())).isEmpty();
  }

  @Test
  void exif_ofAPngWhoseChunkRunsPastTheEnd_isEmpty() {
    byte[] png = ImageFixtures.withPngChunk(smallPng(), "eXIf", TIFF);
    byte[] truncated = Arrays.copyOf(png, 33 + 8 + 10);

    assertThat(ImageChunks.exif(ImageFormat.PNG, truncated)).isEmpty();
  }

  @Test
  void pngIccProfile_isTheInflatedProfileOfTheIccpChunk() {
    byte[] profile = ImageFixtures.linearRgbProfile();
    byte[] png = ImageFixtures.withPngIcc(smallPng(), profile);

    assertThat(ImageChunks.pngIccProfile(png)).contains(profile);
  }

  @Test
  void pngIccProfile_ofAPngWithoutIccp_isEmpty() {
    assertThat(ImageChunks.pngIccProfile(smallPng())).isEmpty();
  }

  @Test
  void pngIccProfile_withoutAName_isEmpty() {
    byte[] png =
        ImageFixtures.withPngChunk(smallPng(), "iCCP", concat(new byte[] {0, 0}, deflate(16)));

    assertThat(ImageChunks.pngIccProfile(png)).isEmpty();
  }

  @Test
  void pngIccProfile_withAnUnknownCompressionMethod_isEmpty() {
    byte[] png =
        ImageFixtures.withPngChunk(smallPng(), "iCCP", concat(ascii("p\0\u0001"), deflate(16)));

    assertThat(ImageChunks.pngIccProfile(png)).isEmpty();
  }

  @Test
  void pngIccProfile_thatIsNotZlib_isEmpty() {
    byte[] png = ImageFixtures.withPngChunk(smallPng(), "iCCP", ascii("p\0\0not zlib data"));

    assertThat(ImageChunks.pngIccProfile(png)).isEmpty();
  }

  @Test
  void pngIccProfile_cutShort_isEmpty() {
    byte[] zlib = deflate(4096);
    byte[] png =
        ImageFixtures.withPngChunk(
            smallPng(), "iCCP", concat(ascii("p\0\0"), Arrays.copyOf(zlib, zlib.length / 2)));

    assertThat(ImageChunks.pngIccProfile(png)).isEmpty();
  }

  @Test
  void pngIccProfile_thatInflatesBeyondOneMebibyte_isEmpty() {
    byte[] png =
        ImageFixtures.withPngChunk(
            smallPng(),
            "iCCP",
            concat(ascii("p\0\0"), deflate(ImageChunks.MAX_ICC_PROFILE_BYTES + 1)));

    assertThat(ImageChunks.pngIccProfile(png)).isEmpty();
  }

  // ==== WebP ============================================================

  @Test
  void exif_ofAWebp_isItsExifChunk() {
    byte[] webp =
        ImageFixtures.webpExtended(
            8, 8, false, (x, y) -> 0xFF000000, null, TIFF, ImageFixtures.xmp());

    assertThat(ImageChunks.exif(ImageFormat.WEBP, webp))
        .map(ImageChunksTest::bytesOf)
        .contains(TIFF);
  }

  @Test
  void exif_ofAWebpWithTheJpegExifHeader_dropsTheHeader() {
    byte[] webp =
        ImageFixtures.webpExtended(
            8, 8, false, (x, y) -> 0xFF000000, null, concat(ascii("Exif\0\0"), TIFF), null);

    assertThat(ImageChunks.exif(ImageFormat.WEBP, webp))
        .map(ImageChunksTest::bytesOf)
        .contains(TIFF);
  }

  @Test
  void exif_ofAWebpWithoutExif_isEmpty() {
    byte[] webp = ImageFixtures.webp(8, 8, false, (x, y) -> 0xFF000000);

    assertThat(ImageChunks.exif(ImageFormat.WEBP, webp)).isEmpty();
  }

  @Test
  void exif_ofAWebpWhoseChunkSizeRunsPastTheEnd_isEmpty() {
    ByteBuffer webp = ByteBuffer.allocate(24).order(ByteOrder.LITTLE_ENDIAN);
    webp.put(ascii("RIFF")).putInt(16).put(ascii("WEBP")).put(ascii("EXIF")).putInt(1000);

    assertThat(ImageChunks.exif(ImageFormat.WEBP, webp.array())).isEmpty();
  }

  // ==== WebP lossy không alpha ===========================================

  @Test
  void isOpaqueLossyWebp_ofASimpleLossyWebp_isTrue() {
    byte[] webp = ImageFixtures.webpOf(ImageFixtures.vp8Chunk(64, 32));

    assertThat(ImageChunks.isOpaqueLossyWebp(webp)).isTrue();
  }

  @Test
  void isOpaqueLossyWebp_ofAnExtendedLossyWebpWithoutAlpha_isTrue() {
    byte[] webp =
        ImageFixtures.webpOf(
            ImageFixtures.vp8xChunk(0x08, 64, 32),
            ImageFixtures.vp8Chunk(64, 32),
            ImageFixtures.webpChunk("EXIF", TIFF));

    assertThat(ImageChunks.isOpaqueLossyWebp(webp)).isTrue();
  }

  @Test
  void isOpaqueLossyWebp_ofALosslessWebp_isFalse() {
    byte[] webp = ImageFixtures.webp(8, 8, false, (x, y) -> 0xFF000000);

    assertThat(ImageChunks.isOpaqueLossyWebp(webp)).isFalse();
  }

  @Test
  void isOpaqueLossyWebp_ofAnExtendedLosslessWebp_isFalse() {
    byte[] webp = ImageFixtures.webpExtended(8, 8, false, (x, y) -> 0xFF000000, null, TIFF, null);

    assertThat(ImageChunks.isOpaqueLossyWebp(webp)).isFalse();
  }

  @Test
  void isOpaqueLossyWebp_ofALossyWebpWithAnAlphaChunk_isFalse() {
    byte[] webp = ImageFixtures.webpLossyHeaderOnly(64, 32, true);

    assertThat(ImageChunks.isOpaqueLossyWebp(webp)).isFalse();
  }

  @Test
  void isOpaqueLossyWebp_whenTheAlphaFlagIsSetWithoutAnAlphaChunk_isFalse() {
    byte[] webp =
        ImageFixtures.webpOf(ImageFixtures.vp8xChunk(0x10, 64, 32), ImageFixtures.vp8Chunk(64, 32));

    assertThat(ImageChunks.isOpaqueLossyWebp(webp)).isFalse();
  }

  @Test
  void isOpaqueLossyWebp_whenAnAlphaChunkComesWithoutTheAlphaFlag_isFalse() {
    byte[] webp =
        ImageFixtures.webpOf(
            ImageFixtures.vp8xChunk(0, 64, 32),
            ImageFixtures.webpChunk("ALPH", new byte[1]),
            ImageFixtures.vp8Chunk(64, 32));

    assertThat(ImageChunks.isOpaqueLossyWebp(webp)).isFalse();
  }

  @Test
  void isOpaqueLossyWebp_ofAnAnimation_isFalse() {
    byte[] frame = concat(new byte[16], ImageFixtures.vp8Chunk(64, 32));
    byte[] webp =
        ImageFixtures.webpOf(
            ImageFixtures.vp8xChunk(0x02, 64, 32),
            ImageFixtures.webpChunk("ANIM", new byte[6]),
            ImageFixtures.webpChunk("ANMF", frame));

    assertThat(ImageChunks.isOpaqueLossyWebp(webp)).isFalse();
  }

  @Test
  void isOpaqueLossyWebp_whenTheAnimationFlagIsSet_isFalse() {
    byte[] webp =
        ImageFixtures.webpOf(ImageFixtures.vp8xChunk(0x02, 64, 32), ImageFixtures.vp8Chunk(64, 32));

    assertThat(ImageChunks.isOpaqueLossyWebp(webp)).isFalse();
  }

  @Test
  void isOpaqueLossyWebp_whenALosslessChunkFollowsTheLossyOne_isFalse() {
    byte[] webp =
        ImageFixtures.webpOf(
            ImageFixtures.vp8Chunk(64, 32), ImageFixtures.webpChunk("VP8L", new byte[4]));

    assertThat(ImageChunks.isOpaqueLossyWebp(webp)).isFalse();
  }

  @Test
  void isOpaqueLossyWebp_withoutAnImageChunk_isFalse() {
    byte[] webp = ImageFixtures.webpOf(ImageFixtures.vp8xChunk(0, 64, 32));

    assertThat(ImageChunks.isOpaqueLossyWebp(webp)).isFalse();
  }

  @Test
  void isOpaqueLossyWebp_whenTheLossyChunkRunsPastTheEnd_isFalse() {
    byte[] whole = ImageFixtures.webpOf(ImageFixtures.vp8Chunk(64, 32));
    byte[] cut = Arrays.copyOf(whole, whole.length - 4);

    assertThat(ImageChunks.isOpaqueLossyWebp(cut)).isFalse();
  }

  @Test
  void isOpaqueLossyWebp_whenTheExtendedHeaderRunsPastTheEnd_isFalse() {
    ByteBuffer webp = ByteBuffer.allocate(24).order(ByteOrder.LITTLE_ENDIAN);
    webp.put(ascii("RIFF")).putInt(16).put(ascii("WEBP")).put(ascii("VP8X")).putInt(10);

    assertThat(ImageChunks.isOpaqueLossyWebp(webp.array())).isFalse();
  }

  private static byte[] deflate(int size) {
    ByteArrayOutputStream out = new ByteArrayOutputStream();
    try (DeflaterOutputStream zip = new DeflaterOutputStream(out)) {
      zip.write(new byte[size]);
    } catch (IOException e) {
      throw new IllegalStateException(e);
    }
    return out.toByteArray();
  }
}
