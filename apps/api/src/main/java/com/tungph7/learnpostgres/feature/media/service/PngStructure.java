package com.tungph7.learnpostgres.feature.media.service;

import java.util.OptionalInt;

import javax.imageio.stream.ImageInputStream;

import com.tungph7.learnpostgres.common.error.BadRequestException;
import com.tungph7.learnpostgres.common.error.ErrorCode;

/**
 * Cấu trúc chunk của một PNG, đọc trước khi giải mã (mục "Ảnh", phần Chuẩn hóa của plan PCAR-52;
 * PCAR-97).
 *
 * <p>Bước 2, {@link #check}: tối đa {@value #MAX_CHUNKS} chunk từ sau chữ ký tới IDAT đầu tiên, kể
 * cả IHDR. Mọi loại chunk đều được đếm: IHDR, PLTE, tRNS, iCCP, tEXt, zTXt, iTXt, IEND, chunk lạ.
 * Reader PNG của JDK 21 đọc mọi chunk trước IDAT trước lần gọi lại đầu tiên của nó, nên hạn giờ
 * giải mã không chặn được việc đó. Với PNG bảng màu, nó giữ mỗi tEXt và mỗi chunk lạ trong
 * metadata, kể cả khi {@code ignoreMetadata}: file 10 MB gồm khoảng 740.000 chunk tEXt rỗng lên
 * khoảng 139 MB heap (security vòng 3 trên PR #63). Giới hạn 64 như 64 marker segment của {@link
 * JpegStructure}; IDAT không bị đếm, vì ảnh thật có thể có hàng nghìn chunk IDAT.
 *
 * <ul>
 *   <li>Đi theo độ dài của từng chunk, mỗi độ dài kiểm với phần còn lại của file. Chunk vắt qua
 *       cuối file thì dừng đếm: reader thấy PNG hỏng và trả {@code IMAGE_UNREADABLE}, như trước.
 *   <li>Không dừng ở IEND: với {@code ignoreMetadata}, reader đi tìm IDAT qua cả IEND.
 * </ul>
 *
 * <p>Bước 4, {@link #readerInput}: reader chỉ nhận phần file tới hết dãy IDAT đầu tiên, rồi một
 * IEND. Với PNG bảng màu, reader đọc metadata tới IEND, kể cả chunk sau IDAT, và giữ mỗi tEXt và
 * mỗi chunk lạ dù có {@code ignoreMetadata}: PNG 10,4 MB có khoảng 740.000 chunk tEXt rỗng sau IDAT
 * qua bước 2 và cần 80 tới 96 MB heap (comment 11042 trên PCAR-97). Chunk sau dãy IDAT không mang
 * điểm ảnh, nên ảnh ra không đổi và không ảnh nào bị từ chối thêm (bạn chọn ngày 2026-12-16 trên PR
 * #65).
 */
final class PngStructure {

  /** Tối đa của chunk trước IDAT đầu tiên, kể cả IHDR. */
  static final int MAX_CHUNKS = 64;

  private static final int SIGNATURE_BYTES = 8;

  /** Độ dài (4) và kiểu (4) của một chunk; sau dữ liệu còn CRC (4). */
  private static final int CHUNK_HEADER_BYTES = 8;

  private static final int CHUNK_OVERHEAD = 12;
  private static final int TYPE_OFFSET = 4;
  private static final long UINT32_MASK = 0xFFFF_FFFFL;
  private static final int BYTE_MASK = 0xFF;

  /** {@code IDAT} theo thứ tự byte của PNG. */
  private static final int IDAT = 0x4944_4154;

  /** Chunk IEND: độ dài 0, kiểu, rồi CRC của kiểu. */
  private static final byte[] END_CHUNK = {
    0, 0, 0, 0, 'I', 'E', 'N', 'D', (byte) 0xAE, (byte) 0x42, (byte) 0x60, (byte) 0x82
  };

  private PngStructure() {}

  /**
   * @throws BadRequestException {@code IMAGE_TYPE_UNSUPPORTED} khi có hơn {@value #MAX_CHUNKS}
   *     chunk trước IDAT đầu tiên
   */
  static void check(byte[] png) {
    long pos = SIGNATURE_BYTES;
    int chunks = 0;
    while (pos + CHUNK_HEADER_BYTES <= png.length) {
      int at = (int) pos;
      if (int32(png, at + TYPE_OFFSET) == IDAT) {
        return;
      }
      chunks++;
      if (chunks > MAX_CHUNKS) {
        throw new BadRequestException(
            ErrorCode.IMAGE_TYPE_UNSUPPORTED,
            "The PNG has more than " + MAX_CHUNKS + " chunks before its image data.");
      }
      // Tới 2³² - 1 cộng 12: pos vẫn là số dương, và vòng lặp dừng khi nó vượt cuối file.
      pos += CHUNK_OVERHEAD + chunkLength(png, at);
    }
  }

  /**
   * Luồng mà reader PNG nhận: phần file tới hết dãy IDAT đầu tiên, rồi một IEND, không chép file.
   * Khi file không có trọn dãy đó, cả file, như trước: reader thấy PNG hỏng.
   */
  static ImageInputStream readerInput(byte[] png) {
    OptionalInt end = imageDataEnd(png);
    return end.isPresent()
        ? new ByteArrayImageInputStream(png, end.getAsInt(), END_CHUNK)
        : new ByteArrayImageInputStream(png);
  }

  /**
   * Đi theo độ dài của từng chunk, như {@link #check}, tới hết các IDAT liền nhau từ IDAT đầu tiên.
   * Chunk sau dãy đó không được đọc, kể cả khi nó hỏng hay vắt qua cuối file.
   *
   * @return vị trí ngay sau CRC của IDAT cuối trong dãy IDAT đầu tiên; rỗng khi file không có IDAT,
   *     hay khi một chunk tới hết dãy đó vắt qua cuối file
   */
  static OptionalInt imageDataEnd(byte[] png) {
    long pos = SIGNATURE_BYTES;
    boolean inImageData = false;
    while (pos + CHUNK_HEADER_BYTES <= png.length) {
      int at = (int) pos;
      boolean imageData = int32(png, at + TYPE_OFFSET) == IDAT;
      if (inImageData && !imageData) {
        return OptionalInt.of(at);
      }
      pos += CHUNK_OVERHEAD + chunkLength(png, at);
      if (pos > png.length) {
        return OptionalInt.empty();
      }
      inImageData = imageData;
    }
    return inImageData ? OptionalInt.of((int) pos) : OptionalInt.empty();
  }

  /** Độ dài dữ liệu của chunk ở {@code at}, không dấu: tới 2³² - 1. */
  private static long chunkLength(byte[] png, int at) {
    return int32(png, at) & UINT32_MASK;
  }

  private static int int32(byte[] bytes, int at) {
    int value = 0;
    for (int i = 0; i < Integer.BYTES; i++) {
      value = (value << Byte.SIZE) | (bytes[at + i] & BYTE_MASK);
    }
    return value;
  }
}
