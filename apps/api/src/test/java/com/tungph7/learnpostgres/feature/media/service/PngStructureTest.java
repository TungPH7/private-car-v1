package com.tungph7.learnpostgres.feature.media.service;

import static com.tungph7.learnpostgres.feature.media.service.ImageFixtures.RED;
import static com.tungph7.learnpostgres.feature.media.service.ImageFixtures.ascii;
import static com.tungph7.learnpostgres.feature.media.service.ImageFixtures.concat;
import static com.tungph7.learnpostgres.feature.media.service.ImageFixtures.emptyTextChunk;
import static com.tungph7.learnpostgres.feature.media.service.ImageFixtures.pngChunk;
import static com.tungph7.learnpostgres.feature.media.service.ImageFixtures.pngRows;
import static com.tungph7.learnpostgres.feature.media.service.ImageFixtures.pngWithChunksBeforeItsImageData;
import static com.tungph7.learnpostgres.feature.media.service.ImageFixtures.repeat;
import static com.tungph7.learnpostgres.feature.media.service.ImageFixtures.withPngChunks;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

import com.tungph7.learnpostgres.common.error.BusinessException;
import com.tungph7.learnpostgres.common.error.ErrorCode;

/**
 * Cấu trúc chunk của PNG, đọc trước khi giải mã (mục "Ảnh", phần Chuẩn hóa của plan PCAR-52, bước
 * 2; PCAR-97): tối đa 64 chunk trước IDAT đầu tiên. Mọi file là PNG tự tạo, không có ảnh của ai.
 */
class PngStructureTest {

  // ==== Tối đa 64 chunk trước IDAT đầu tiên ====================================

  @Test
  void check_of64ChunksBeforeTheImageDataCountingTheHeader_passes() {
    byte[] png = pngWithChunksBeforeItsImageData(64);

    assertThat(chunkTypesBeforeTheImageData(png)).hasSize(64).startsWith("IHDR");
    assertThatCode(() -> PngStructure.check(png)).doesNotThrowAnyException();
  }

  @Test
  void check_of65ChunksBeforeTheImageData_isUnsupported() {
    byte[] png = pngWithChunksBeforeItsImageData(65);

    assertThat(chunkTypesBeforeTheImageData(png)).hasSize(65);
    assertRejected(png, ErrorCode.IMAGE_TYPE_UNSUPPORTED);
  }

  /** Mọi loại chunk đều được đếm, kể cả loại mà reader PNG bỏ qua hay không biết. */
  @ParameterizedTest(name = "{0}")
  @ValueSource(strings = {"PLTE", "tRNS", "iCCP", "tEXt", "zTXt", "iTXt", "eXIf", "abCd", "IEND"})
  void check_countsEveryKindOfChunk(String type) {
    byte[] chunk = pngChunk(type, ascii("a\0"));

    assertThatCode(
            () -> PngStructure.check(withPngChunks(pngRows(8, 8, y -> RED), repeat(chunk, 63))))
        .doesNotThrowAnyException();
    assertRejected(
        withPngChunks(pngRows(8, 8, y -> RED), repeat(chunk, 64)),
        ErrorCode.IMAGE_TYPE_UNSUPPORTED);
  }

  /** Với {@code ignoreMetadata}, reader đi tìm IDAT qua cả IEND, nên IEND không dừng việc đếm. */
  @Test
  void check_keepsCountingPastAnEndChunkBeforeTheImageData() {
    byte[] chunks = concat(pngChunk("IEND", new byte[0]), repeat(emptyTextChunk(), 63));

    assertRejected(
        withPngChunks(pngRows(8, 8, y -> RED), chunks), ErrorCode.IMAGE_TYPE_UNSUPPORTED);
  }

  /** Ảnh thật có nhiều IDAT, như 1.300 chunk 8 KB của một PNG 10 MB: chúng không bị đếm. */
  @Test
  void check_doesNotCountTheImageDataChunks() {
    byte[] png = pngRows(8, 8, y -> RED);
    byte[] idat = pngChunk("IDAT", new byte[0]);
    byte[] end = pngChunk("IEND", new byte[0]);
    byte[] withManyImageDataChunks =
        concat(Arrays.copyOf(png, png.length - end.length), repeat(idat, 2000), end);

    assertThatCode(() -> PngStructure.check(withManyImageDataChunks)).doesNotThrowAnyException();
  }

  /** File của security vòng 3 trên PR #63: lên khoảng 139 MB heap ở head {@code 72551ec}. */
  @Test
  void check_ofTenMegabytesOfEmptyTextChunks_isUnsupported() {
    byte[] png = withPngChunks(pngRows(8, 8, y -> RED), repeat(emptyTextChunk(), 740_000));

    assertThat(png.length).isBetween(10_000_000, 10 * 1024 * 1024);
    assertRejected(png, ErrorCode.IMAGE_TYPE_UNSUPPORTED);
  }

  // ==== Cấu trúc hỏng: để reader trả IMAGE_UNREADABLE, như trước ========================

  @Test
  void check_ofAPngWhoseChunkRunsPastTheEnd_stopsCounting() {
    byte[] png = pngWithChunksBeforeItsImageData(64);
    byte[] cut = Arrays.copyOf(png, 8 + 25 + 14 * 10 + 6);

    assertThatCode(() -> PngStructure.check(cut)).doesNotThrowAnyException();
  }

  /** Độ dài từ 2³¹ trở lên: reader thấy nó âm và báo PNG hỏng. */
  @ParameterizedTest(name = "length {0}")
  @ValueSource(ints = {0x7FFF_FFFF, 0x8000_0000, 0xFFFF_FFFF})
  void check_ofAChunkLengthLargerThanTheFile_stopsCounting(int length) {
    byte[] chunk = pngChunk("tEXt", ascii("a\0"));
    ByteBuffer.wrap(chunk).putInt(0, length);
    byte[] png =
        withPngChunks(pngRows(8, 8, y -> RED), concat(chunk, repeat(emptyTextChunk(), 100)));

    assertThatCode(() -> PngStructure.check(png)).doesNotThrowAnyException();
  }

  @Test
  void check_ofASignatureAlone_passes() {
    byte[] signature = Arrays.copyOf(pngRows(8, 8, y -> RED), 8);

    assertThatCode(() -> PngStructure.check(signature)).doesNotThrowAnyException();
  }

  @Test
  void check_of65ChunksWithoutImageData_isUnsupported() {
    byte[] png = pngWithChunksBeforeItsImageData(65);
    byte[] withoutImageData = Arrays.copyOf(png, 8 + 25 + 14 * 64);

    assertRejected(withoutImageData, ErrorCode.IMAGE_TYPE_UNSUPPORTED);
  }

  // ==== Hàm phụ ===========================================================

  /** Kiểu của các chunk từ sau chữ ký tới IDAT đầu tiên, đi theo độ dài của chúng. */
  private static List<String> chunkTypesBeforeTheImageData(byte[] png) {
    List<String> types = new ArrayList<>();
    int pos = 8;
    while (pos + 8 <= png.length) {
      String type = new String(png, pos + 4, 4, StandardCharsets.US_ASCII);
      if (type.equals("IDAT")) {
        break;
      }
      types.add(type);
      pos += 12 + ByteBuffer.wrap(png, pos, 4).getInt();
    }
    return types;
  }

  private static void assertRejected(byte[] png, ErrorCode code) {
    assertThatThrownBy(() -> PngStructure.check(png))
        .isInstanceOfSatisfying(
            BusinessException.class,
            e -> {
              assertThat(e.getCode()).isEqualTo(code);
              assertThat(e.getStatus().value()).isEqualTo(400);
            });
  }
}
