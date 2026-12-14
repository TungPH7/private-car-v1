package com.tungph7.learnpostgres.feature.media.service;

import static com.tungph7.learnpostgres.feature.media.service.ImageFixtures.anmfChunk;
import static com.tungph7.learnpostgres.feature.media.service.ImageFixtures.ascii;
import static com.tungph7.learnpostgres.feature.media.service.ImageFixtures.vp8Chunk;
import static com.tungph7.learnpostgres.feature.media.service.ImageFixtures.vp8xChunk;
import static com.tungph7.learnpostgres.feature.media.service.ImageFixtures.webpChunk;
import static com.tungph7.learnpostgres.feature.media.service.ImageFixtures.webpOf;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.util.Arrays;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

import com.tungph7.learnpostgres.common.error.BusinessException;
import com.tungph7.learnpostgres.common.error.ErrorCode;

/**
 * Cấu trúc của WebP, đọc trước khi giải mã (mục "Ảnh", phần Chuẩn hóa của plan PCAR-52, bước 2):
 * chỉ WebP lossy, và WebP nào giới hạn ở 24 MP. Mọi file là chunk tự tạo, không có ảnh của ai.
 */
class WebpStructureTest {

  private static final byte[] TIFF = ImageFixtures.exif(6, ByteOrder.BIG_ENDIAN);
  private static final byte[] UNCOMPRESSED_ALPHA = new byte[] {0, 0, 0, 0};

  // ==== WebP được nhận ======================================================

  @Test
  void read_ofASimpleLossyWebp_isOpaqueAndStill() {
    WebpStructure webp = WebpStructure.read(webpOf(vp8Chunk(64, 32)));

    assertThat(webp.alpha()).isFalse();
    assertThat(webp.animated()).isFalse();
    assertThat(webp.limitedTo24Megapixels()).isFalse();
  }

  @Test
  void read_ofAnExtendedLossyWebpWithoutAlpha_isOpaque() {
    byte[] bytes = webpOf(vp8xChunk(0x08, 64, 32), vp8Chunk(64, 32), webpChunk("EXIF", TIFF));

    assertThat(WebpStructure.read(bytes).limitedTo24Megapixels()).isFalse();
  }

  @Test
  void read_ofALossyWebpWithUncompressedAlpha_hasAlpha() {
    byte[] bytes =
        webpOf(vp8xChunk(0x10, 64, 32), webpChunk("ALPH", UNCOMPRESSED_ALPHA), vp8Chunk(64, 32));

    WebpStructure webp = WebpStructure.read(bytes);

    assertThat(webp.alpha()).isTrue();
    assertThat(webp.limitedTo24Megapixels()).isTrue();
  }

  @Test
  void read_whenTheAlphaFlagIsSetWithoutAnAlphaChunk_hasAlpha() {
    byte[] bytes = webpOf(vp8xChunk(0x10, 64, 32), vp8Chunk(64, 32));

    assertThat(WebpStructure.read(bytes).alpha()).isTrue();
  }

  @Test
  void read_whenAnAlphaChunkComesWithoutTheAlphaFlag_hasAlpha() {
    byte[] bytes =
        webpOf(vp8xChunk(0, 64, 32), webpChunk("ALPH", UNCOMPRESSED_ALPHA), vp8Chunk(64, 32));

    assertThat(WebpStructure.read(bytes).alpha()).isTrue();
  }

  @Test
  void read_ofAnAnimationOfLossyFrames_isAnimated() {
    byte[] bytes =
        ImageFixtures.animatedWebp(
            64, 32, anmfChunk(64, 32, vp8Chunk(64, 32)), anmfChunk(64, 32, vp8Chunk(64, 32)));

    WebpStructure webp = WebpStructure.read(bytes);

    assertThat(webp.animated()).isTrue();
    assertThat(webp.alpha()).isFalse();
    assertThat(webp.limitedTo24Megapixels()).isTrue();
  }

  @Test
  void read_ofAFrameWithUncompressedAlpha_hasAlpha() {
    byte[] frame = anmfChunk(64, 32, webpChunk("ALPH", UNCOMPRESSED_ALPHA), vp8Chunk(64, 32));

    assertThat(WebpStructure.read(webpOf(vp8xChunk(0, 64, 32), frame)).alpha()).isTrue();
  }

  @Test
  void read_whenTheAnimationFlagIsSet_isAnimated() {
    byte[] bytes = webpOf(vp8xChunk(0x02, 64, 32), vp8Chunk(64, 32));

    assertThat(WebpStructure.read(bytes).animated()).isTrue();
  }

  @Test
  void read_ofTheLossyFilesWrittenByLibwebp_isOpaqueAndStill() {
    for (String name : new String[] {"lossy-64x32.webp", "lossy-gray-16x16.webp"}) {
      assertThat(WebpStructure.read(ImageFixtures.webpResource(name)).limitedTo24Megapixels())
          .as(name)
          .isFalse();
    }
  }

  // ==== Lossless (High 2 của security) ======================================

  @Test
  void read_ofASimpleLosslessWebp_isUnsupported() {
    assertRejected(
        ImageFixtures.webp(8, 8, false, (x, y) -> 0xFF000000), ErrorCode.IMAGE_TYPE_UNSUPPORTED);
  }

  @Test
  void read_ofAnExtendedLosslessWebp_isUnsupported() {
    byte[] bytes = ImageFixtures.webpExtended(8, 8, true, (x, y) -> 0xFF000000, null, TIFF, null);

    assertRejected(bytes, ErrorCode.IMAGE_TYPE_UNSUPPORTED);
  }

  /** File đầu của security: 64 x 64 px mà nêu 65.536 nhóm prefix code. */
  @Test
  void read_ofTheLosslessWebpWith65536PrefixGroups_isUnsupported() {
    assertRejected(
        ImageFixtures.losslessWebpWithPrefixGroups(64, 64, 65_535),
        ErrorCode.IMAGE_TYPE_UNSUPPORTED);
  }

  @Test
  void read_whenALosslessChunkFollowsTheLossyOne_isUnsupported() {
    byte[] bytes = webpOf(vp8Chunk(64, 32), webpChunk("VP8L", new byte[4]));

    assertRejected(bytes, ErrorCode.IMAGE_TYPE_UNSUPPORTED);
  }

  @Test
  void read_ofALosslessFrame_isUnsupported() {
    byte[] lossless = webpChunk("VP8L", new byte[8]);
    byte[] bytes =
        ImageFixtures.animatedWebp(
            64, 32, anmfChunk(64, 32, vp8Chunk(64, 32)), anmfChunk(64, 32, lossless));

    assertRejected(bytes, ErrorCode.IMAGE_TYPE_UNSUPPORTED);
  }

  @Test
  void read_ofALosslessChunkWhoseSizeRunsPastTheEnd_isUnsupported() {
    ByteBuffer chunk = ByteBuffer.allocate(12).order(ByteOrder.LITTLE_ENDIAN);
    chunk.put(ascii("VP8L")).putInt(1_000_000).putInt(0);

    assertRejected(webpOf(chunk.array()), ErrorCode.IMAGE_TYPE_UNSUPPORTED);
  }

  // ==== Alpha nén (High 2 của security) ======================================

  /** File thứ hai của security: WebP lossy 64 x 32 với ALPH nén bằng VP8L nhiều nhóm. */
  @Test
  void read_ofTheLossyWebpWithLosslessAlpha_isUnsupported() {
    byte[] bytes =
        ImageFixtures.lossyWebpExtended(
            64,
            32,
            ImageFixtures.losslessAlphaWithPrefixGroups(65_535),
            vp8Chunk(64, 32),
            null,
            null,
            null);

    assertRejected(bytes, ErrorCode.IMAGE_TYPE_UNSUPPORTED);
  }

  @Test
  void read_ofTheLosslessAlphaThatLibwebpWritesByDefault_isUnsupported() {
    assertRejected(
        ImageFixtures.webpResource("lossy-alpha-64x32.webp"), ErrorCode.IMAGE_TYPE_UNSUPPORTED);
  }

  /** 2 bit thấp của byte đầu là compression: 2 và 3 không có trong đặc tả. */
  @ParameterizedTest(name = "header byte {0}")
  @ValueSource(ints = {0x01, 0x02, 0x03, 0x3D})
  void read_ofAnAlphaChunkThatIsCompressed_isUnsupported(int header) {
    byte[] bytes =
        webpOf(
            vp8xChunk(0x10, 64, 32),
            webpChunk("ALPH", new byte[] {(byte) header, 0}),
            vp8Chunk(64, 32));

    assertRejected(bytes, ErrorCode.IMAGE_TYPE_UNSUPPORTED);
  }

  @Test
  void read_ofACompressedAlphaChunkInAFrame_isUnsupported() {
    byte[] frame = anmfChunk(64, 32, webpChunk("ALPH", new byte[] {1, 0}), vp8Chunk(64, 32));

    assertRejected(ImageFixtures.animatedWebp(64, 32, frame), ErrorCode.IMAGE_TYPE_UNSUPPORTED);
  }

  /**
   * TwelveMonkeys đọc byte header của ALPH ngay sau header của chunk, kể cả khi chunk rỗng: ở đây
   * đó là "V" của chunk kế, compression 2.
   */
  @Test
  void read_ofAnEmptyAlphaChunk_readsTheByteAfterItAsTwelveMonkeysDoes() {
    byte[] bytes =
        webpOf(vp8xChunk(0x10, 64, 32), webpChunk("ALPH", new byte[0]), vp8Chunk(64, 32));

    assertRejected(bytes, ErrorCode.IMAGE_TYPE_UNSUPPORTED);
  }

  @Test
  void read_ofAnAlphaChunkAtTheEndOfTheFile_isUnreadable() {
    byte[] whole = webpOf(vp8Chunk(64, 32), webpChunk("ALPH", new byte[0]));

    assertRejected(whole, ErrorCode.IMAGE_UNREADABLE);
  }

  // ==== Không tới được chunk ảnh ===========================================

  @Test
  void read_withoutAnImageChunk_isUnreadable() {
    assertRejected(webpOf(vp8xChunk(0, 64, 32)), ErrorCode.IMAGE_UNREADABLE);
  }

  @Test
  void read_whenTheExtendedHeaderRunsPastTheEnd_isUnreadable() {
    ByteBuffer bytes = ByteBuffer.allocate(24).order(ByteOrder.LITTLE_ENDIAN);
    bytes.put(ascii("RIFF")).putInt(16).put(ascii("WEBP")).put(ascii("VP8X")).putInt(10);

    assertRejected(bytes.array(), ErrorCode.IMAGE_UNREADABLE);
  }

  @Test
  void read_whenAChunkBeforeTheImageRunsPastTheEnd_isUnreadable() {
    byte[] bytes = webpOf(vp8xChunk(0x20, 64, 32), webpChunk("ICCP", new byte[64]), vp8Chunk(8, 8));

    assertRejected(Arrays.copyOf(bytes, 30 + 20), ErrorCode.IMAGE_UNREADABLE);
  }

  @Test
  void read_ofAFrameWithoutAnImageChunk_isUnreadable() {
    byte[] bytes =
        ImageFixtures.animatedWebp(64, 32, anmfChunk(64, 32, vp8Chunk(64, 32)), anmfChunk(64, 32));

    assertRejected(bytes, ErrorCode.IMAGE_UNREADABLE);
  }

  @Test
  void read_ofAFrameCutShortBeforeItsImageChunk_isUnreadable() {
    byte[] whole = ImageFixtures.animatedWebp(64, 32, anmfChunk(64, 32, vp8Chunk(64, 32)));

    assertRejected(Arrays.copyOf(whole, whole.length - 30), ErrorCode.IMAGE_UNREADABLE);
  }

  @Test
  void read_ofAFrameWhoseLossyChunkRunsPastTheFrame_passesToTheDecoder() {
    ByteBuffer lossy = ByteBuffer.allocate(8).order(ByteOrder.LITTLE_ENDIAN);
    lossy.put(ascii("VP8 ")).putInt(1_000);
    byte[] bytes = ImageFixtures.animatedWebp(64, 32, anmfChunk(64, 32, lossy.array()));

    assertThat(WebpStructure.read(bytes).animated()).isTrue();
  }

  @Test
  void read_ofALossyChunkThatRunsPastTheEnd_passesToTheDecoder() {
    byte[] whole = webpOf(vp8Chunk(64, 32));

    assertThat(WebpStructure.read(Arrays.copyOf(whole, whole.length - 4)).alpha()).isFalse();
  }

  private static void assertRejected(byte[] webp, ErrorCode code) {
    assertThatThrownBy(() -> WebpStructure.read(webp))
        .isInstanceOfSatisfying(
            BusinessException.class,
            e -> {
              assertThat(e.getCode()).isEqualTo(code);
              assertThat(e.getStatus().value()).isEqualTo(400);
            });
  }
}
