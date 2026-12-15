package com.tungph7.learnpostgres.feature.media.service;

import static com.tungph7.learnpostgres.feature.media.service.ImageFixtures.RED;
import static com.tungph7.learnpostgres.feature.media.service.ImageFixtures.ascii;
import static com.tungph7.learnpostgres.feature.media.service.ImageFixtures.concat;
import static com.tungph7.learnpostgres.feature.media.service.ImageFixtures.emptyTextChunk;
import static com.tungph7.learnpostgres.feature.media.service.ImageFixtures.pngChunk;
import static com.tungph7.learnpostgres.feature.media.service.ImageFixtures.pngRows;
import static com.tungph7.learnpostgres.feature.media.service.ImageFixtures.pngWithChunksBeforeItsImageData;
import static com.tungph7.learnpostgres.feature.media.service.ImageFixtures.repeat;
import static com.tungph7.learnpostgres.feature.media.service.ImageFixtures.withImageDataInChunks;
import static com.tungph7.learnpostgres.feature.media.service.ImageFixtures.withPngChunks;
import static com.tungph7.learnpostgres.feature.media.service.ImageFixtures.withPngChunksAfterItsImageData;
import static com.tungph7.learnpostgres.feature.media.service.ImageFixtures.withoutPngEnd;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.io.IOException;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

import javax.imageio.stream.ImageInputStream;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

import com.tungph7.learnpostgres.common.error.BusinessException;
import com.tungph7.learnpostgres.common.error.ErrorCode;

/**
 * Cấu trúc chunk của PNG, đọc trước khi giải mã (mục "Ảnh", phần Chuẩn hóa của plan PCAR-52, bước 2
 * và 4; PCAR-97): tối đa 64 chunk trước IDAT đầu tiên, và reader chỉ nhận phần file tới hết dãy
 * IDAT đầu tiên, rồi IEND. Mọi file là PNG tự tạo, không có ảnh của ai.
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

  // ==== Phần file mà reader PNG nhận: tới hết dãy IDAT đầu tiên, rồi IEND ==================

  @Test
  void imageDataEnd_ofAnOrdinaryPng_isTheEndOfItsImageDataChunk() {
    byte[] png = pngRows(8, 8, y -> RED);

    assertThat(PngStructure.imageDataEnd(png)).hasValue(png.length - END.length);
  }

  /** Ảnh thật có nhiều IDAT liền nhau: reader cần cả dãy. */
  @Test
  void imageDataEnd_ofSeveralImageDataChunksInARow_isTheEndOfTheLast() {
    byte[] png = withImageDataInChunks(pngRows(8, 8, y -> RED), 3);

    assertThat(chunkTypes(png)).containsExactly("IHDR", "IDAT", "IDAT", "IDAT", "IEND");
    assertThat(PngStructure.imageDataEnd(png)).hasValue(png.length - END.length);
  }

  /** Như file 10 MB của security, nhưng các chunk tEXt nằm sau IDAT, nên qua bước kiểm. */
  @Test
  void imageDataEnd_ofThousandsOfChunksAfterTheImageData_isTheEndOfTheImageData() {
    byte[] rgb = pngRows(8, 8, y -> RED);
    byte[] png = withPngChunksAfterItsImageData(rgb, repeat(emptyTextChunk(), 740_000));

    assertThatCode(() -> PngStructure.check(png)).doesNotThrowAnyException();
    assertThat(PngStructure.imageDataEnd(png)).hasValue(rgb.length - END.length);
  }

  /** Reader chỉ đọc dãy IDAT đầu tiên: IDAT sau một chunk khác không mang gì nó cần. */
  @Test
  void imageDataEnd_ofImageDataChunksSplitByAnotherChunk_isTheEndOfTheFirstRun() {
    byte[] rgb = pngRows(8, 8, y -> RED);
    byte[] png =
        withPngChunksAfterItsImageData(
            rgb, concat(emptyTextChunk(), pngChunk("IDAT", new byte[] {1, 2})));

    assertThat(PngStructure.imageDataEnd(png)).hasValue(rgb.length - END.length);
  }

  /** Chunk sau dãy IDAT không được đọc, kể cả khi nó hỏng. */
  @Test
  void imageDataEnd_ofAChunkAfterTheImageDataRunningPastTheEnd_isTheEndOfTheImageData() {
    byte[] rgb = pngRows(8, 8, y -> RED);
    byte[] broken = pngChunk("tEXt", ascii("a\0"));
    ByteBuffer.wrap(broken).putInt(0, 0x7FFF_FFFF);

    assertThat(PngStructure.imageDataEnd(withPngChunksAfterItsImageData(rgb, broken)))
        .hasValue(rgb.length - END.length);
  }

  @Test
  void imageDataEnd_ofAPngEndingRightAfterItsImageData_isTheEndOfTheFile() {
    byte[] png = withoutPngEnd(pngRows(8, 8, y -> RED));

    assertThat(PngStructure.imageDataEnd(png)).hasValue(png.length);
  }

  @Test
  void imageDataEnd_ofAPngEndingFewerThanEightBytesAfterItsImageData_isTheEndOfTheImageData() {
    byte[] withoutEnd = withoutPngEnd(pngRows(8, 8, y -> RED));
    byte[] png = concat(withoutEnd, new byte[] {0, 0, 0, 0, 'I', 'E', 'N'});

    assertThat(PngStructure.imageDataEnd(png)).hasValue(withoutEnd.length);
  }

  // ==== Cấu trúc hỏng tới hết dãy IDAT: cả file tới reader, như trước ===================

  @Test
  void imageDataEnd_ofAPngWithoutImageData_isEmpty() {
    assertThat(PngStructure.imageDataEnd(ImageFixtures.pngHeaderOnly(8, 8))).isEmpty();
  }

  @Test
  void imageDataEnd_ofAnImageDataChunkRunningPastTheEnd_isEmpty() {
    byte[] png = pngRows(8, 8, y -> RED);

    assertThat(PngStructure.imageDataEnd(Arrays.copyOf(png, png.length - END.length - 5)))
        .isEmpty();
  }

  @ParameterizedTest(name = "length {0}")
  @ValueSource(ints = {0x7FFF_FFFF, 0x8000_0000, 0xFFFF_FFFF})
  void imageDataEnd_ofAChunkBeforeTheImageDataRunningPastTheEnd_isEmpty(int length) {
    byte[] chunk = pngChunk("tEXt", ascii("a\0"));
    ByteBuffer.wrap(chunk).putInt(0, length);

    assertThat(PngStructure.imageDataEnd(withPngChunks(pngRows(8, 8, y -> RED), chunk))).isEmpty();
  }

  @Test
  void imageDataEnd_ofASignatureAlone_isEmpty() {
    assertThat(PngStructure.imageDataEnd(Arrays.copyOf(pngRows(8, 8, y -> RED), 8))).isEmpty();
  }

  // ==== Luồng của reader ==================================================

  @Test
  void readerInput_isTheFileUpToTheEndOfItsImageDataThenAnEndChunk() throws IOException {
    byte[] rgb = pngRows(8, 8, y -> RED);
    byte[] png = withPngChunksAfterItsImageData(rgb, repeat(emptyTextChunk(), 10));

    assertThat(readAll(PngStructure.readerInput(png))).isEqualTo(rgb);
  }

  @Test
  void readerInput_ofAPngWithoutAnEndChunk_endsWithOne() throws IOException {
    byte[] rgb = pngRows(8, 8, y -> RED);

    assertThat(readAll(PngStructure.readerInput(withoutPngEnd(rgb)))).isEqualTo(rgb);
  }

  @Test
  void readerInput_ofABrokenPng_isTheWholeFile() throws IOException {
    byte[] png = pngRows(8, 8, y -> RED);
    byte[] truncated = Arrays.copyOf(png, png.length - END.length - 5);

    assertThat(readAll(PngStructure.readerInput(truncated))).isEqualTo(truncated);
  }

  // ==== Hàm phụ ===========================================================

  /** IEND của mọi PNG: độ dài 0, kiểu, CRC. */
  private static final byte[] END = pngChunk("IEND", new byte[0]);

  private static byte[] readAll(ImageInputStream input) throws IOException {
    try (input) {
      byte[] bytes = new byte[(int) input.length()];
      input.readFully(bytes);
      assertThat(input.read()).isEqualTo(-1);
      return bytes;
    }
  }

  /** Kiểu của mọi chunk, đi theo độ dài của chúng. */
  private static List<String> chunkTypes(byte[] png) {
    List<String> types = new ArrayList<>();
    int pos = 8;
    while (pos + 8 <= png.length) {
      types.add(new String(png, pos + 4, 4, StandardCharsets.US_ASCII));
      pos += 12 + ByteBuffer.wrap(png, pos, 4).getInt();
    }
    return types;
  }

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
