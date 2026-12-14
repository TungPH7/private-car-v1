package com.tungph7.learnpostgres.feature.media.service;

import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;

import com.tungph7.learnpostgres.common.error.BadRequestException;
import com.tungph7.learnpostgres.common.error.ErrorCode;

/**
 * Cấu trúc của một WebP, đọc từ các chunk của RIFF trước khi giải mã (mục "Ảnh", phần Chuẩn hóa của
 * plan PCAR-52, bước 2 và 3).
 *
 * <p>Chỉ nhận WebP lossy. Một chunk {@code VP8L}, hay chunk {@code ALPH} có compression khác 0, ở
 * cấp ngoài cùng hay trong một frame {@code ANMF}, bị từ chối: {@code VP8LDecoder} của
 * TwelveMonkeys cấp bảng Huffman theo số nhóm mà file nêu, tới 65.536 nhóm, dù ảnh chỉ 64 x 64, nên
 * không giới hạn số điểm nào chặn được (High 2 của security trên PR #63). Alpha nén lossless dùng
 * chính decoder đó.
 *
 * @param alpha có cờ alpha của {@code VP8X} hay một chunk {@code ALPH} (không nén)
 * @param animated có cờ animation của {@code VP8X} hay một chunk {@code ANMF}
 */
record WebpStructure(boolean alpha, boolean animated) {

  private static final long INT_MASK = 0xFFFF_FFFFL;
  private static final int FIRST_CHUNK = 12;
  private static final int CHUNK_HEADER = 8;
  private static final int SIZE_OFFSET = 4;
  private static final int FOURCC_BYTES = 4;
  private static final int FRAME_HEADER = 16;
  private static final int VP8X_ALPHA = 0x10;
  private static final int VP8X_ANIMATION = 0x02;
  private static final int ALPHA_COMPRESSION = 0x03;

  private static final byte[] LOSSY = ascii("VP8 ");
  private static final byte[] LOSSLESS = ascii("VP8L");
  private static final byte[] ALPHA = ascii("ALPH");
  private static final byte[] EXTENDED = ascii("VP8X");
  private static final byte[] FRAME = ascii("ANMF");

  /**
   * WebP có alpha hay động thì tối đa 24 MP (lựa chọn A, comment 11020 trên PCAR-57): TwelveMonkeys
   * giải mã các loại này ở kích thước gốc rồi mới lấy mẫu.
   */
  boolean limitedTo24Megapixels() {
    return alpha || animated;
  }

  /**
   * Đi theo độ dài của mỗi chunk, như TwelveMonkeys, kể cả các chunk trong mỗi {@code ANMF}.
   *
   * @throws BadRequestException {@code IMAGE_TYPE_UNSUPPORTED} với chunk {@code VP8L} hay {@code
   *     ALPH} nén; {@code IMAGE_UNREADABLE} khi không đi tới được chunk ảnh {@code VP8 }, hay chunk
   *     ảnh của mỗi {@code ANMF}: khi đó không biết được file có {@code VP8L} hay không
   */
  static WebpStructure read(byte[] webp) {
    boolean alpha = false;
    boolean animated = false;
    boolean image = false;
    long pos = FIRST_CHUNK;
    while (pos + CHUNK_HEADER <= webp.length) {
      int at = (int) pos;
      long size = chunkSize(webp, at);
      long end = pos + CHUNK_HEADER + size;
      int dataEnd = (int) Math.min(end, webp.length);
      requireLossy(webp, at);
      if (is(webp, at, ALPHA)) {
        alpha = true;
      } else if (is(webp, at, LOSSY)) {
        image = true;
      } else if (is(webp, at, EXTENDED) && at + CHUNK_HEADER < dataEnd) {
        int flags = webp[at + CHUNK_HEADER];
        alpha |= (flags & VP8X_ALPHA) != 0;
        animated |= (flags & VP8X_ANIMATION) != 0;
      } else if (is(webp, at, FRAME)) {
        animated = true;
        image = true;
        alpha |= frameHasAlpha(webp, at + CHUNK_HEADER, dataEnd);
      }
      if (end > webp.length) {
        break;
      }
      pos = end + (size & 1);
    }
    if (!image) {
      throw unreadable("The WebP has no lossy image chunk that can be reached.");
    }
    return new WebpStructure(alpha, animated);
  }

  /** Các chunk trong một frame, từ {@code from} tới {@code to}, sau 16 byte header của frame. */
  private static boolean frameHasAlpha(byte[] webp, int from, int to) {
    if (from + FRAME_HEADER > to) {
      throw unreadable("A frame of the WebP animation is cut short.");
    }
    boolean alpha = false;
    boolean image = false;
    long pos = from + FRAME_HEADER;
    while (pos + CHUNK_HEADER <= to) {
      int at = (int) pos;
      long size = chunkSize(webp, at);
      long end = pos + CHUNK_HEADER + size;
      requireLossy(webp, at);
      alpha |= is(webp, at, ALPHA);
      image |= is(webp, at, LOSSY);
      if (end > to) {
        break;
      }
      pos = end + (size & 1);
    }
    if (!image) {
      throw unreadable("A frame of the WebP animation has no lossy image chunk.");
    }
    return alpha;
  }

  /**
   * Từ chối {@code VP8L}, và {@code ALPH} có compression, tức 2 bit thấp của byte đầu, khác 0.
   * TwelveMonkeys đọc byte đó ngay sau header của chunk, kể cả khi chunk rỗng, nên ở đây cũng vậy.
   */
  private static void requireLossy(byte[] webp, int at) {
    if (is(webp, at, LOSSLESS)) {
      throw new BadRequestException(
          ErrorCode.IMAGE_TYPE_UNSUPPORTED, "Lossless WebP is not accepted: only lossy WebP is.");
    }
    if (is(webp, at, ALPHA)) {
      if (at + CHUNK_HEADER >= webp.length) {
        throw unreadable("The WebP alpha chunk has no header byte.");
      }
      if ((webp[at + CHUNK_HEADER] & ALPHA_COMPRESSION) != 0) {
        throw new BadRequestException(
            ErrorCode.IMAGE_TYPE_UNSUPPORTED,
            "WebP with compressed alpha is not accepted: only uncompressed alpha is.");
      }
    }
  }

  /** Kích thước của chunk ở {@code at}, little-endian, không tính header và byte đệm. */
  private static long chunkSize(byte[] webp, int at) {
    return ByteBuffer.wrap(webp, at + SIZE_OFFSET, Integer.BYTES)
            .order(ByteOrder.LITTLE_ENDIAN)
            .getInt()
        & INT_MASK;
  }

  private static boolean is(byte[] webp, int at, byte[] fourCc) {
    return Arrays.equals(webp, at, at + FOURCC_BYTES, fourCc, 0, FOURCC_BYTES);
  }

  private static BadRequestException unreadable(String detail) {
    return new BadRequestException(ErrorCode.IMAGE_UNREADABLE, detail);
  }

  private static byte[] ascii(String text) {
    return text.getBytes(StandardCharsets.US_ASCII);
  }
}
