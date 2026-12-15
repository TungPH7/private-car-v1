package com.tungph7.learnpostgres.feature.media.service;

import com.tungph7.learnpostgres.common.error.BadRequestException;
import com.tungph7.learnpostgres.common.error.ErrorCode;

/**
 * Kiểm cấu trúc chunk của một PNG trước khi giải mã (mục "Ảnh", phần Chuẩn hóa của plan PCAR-52,
 * bước 2; PCAR-97): tối đa {@value #MAX_CHUNKS} chunk từ sau chữ ký tới IDAT đầu tiên, kể cả IHDR.
 * Mọi loại chunk đều được đếm: IHDR, PLTE, tRNS, iCCP, tEXt, zTXt, iTXt, IEND, chunk lạ.
 *
 * <p>Reader PNG của JDK 21 đọc mọi chunk trước IDAT trước lần gọi lại đầu tiên của nó, nên hạn giờ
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
      pos += CHUNK_OVERHEAD + (int32(png, at) & UINT32_MASK);
    }
  }

  private static int int32(byte[] bytes, int at) {
    int value = 0;
    for (int i = 0; i < Integer.BYTES; i++) {
      value = (value << Byte.SIZE) | (bytes[at + i] & BYTE_MASK);
    }
    return value;
  }
}
