package com.tungph7.learnpostgres.feature.media.service;

import java.io.ByteArrayOutputStream;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.Optional;
import java.util.zip.DataFormatException;
import java.util.zip.Inflater;

/**
 * Tìm các khối metadata mà {@link ImageNormalizer} cần trong container của ảnh, không giải mã ảnh:
 * khối TIFF của EXIF (để đọc Orientation) ở JPEG, PNG và WebP, profile ICC của PNG (reader PNG của
 * JDK bỏ qua chunk {@code iCCP}), và WebP có phải lossy không alpha (để chọn giới hạn kích thước).
 *
 * <p>File đến từ ngoài: mỗi độ dài được kiểm với phần còn lại của file trước khi đọc, và khối nào
 * hỏng thì coi như không có. Không gì ở đây được chép sang ảnh ra.
 */
final class ImageChunks {

  /** Profile ICC giải nén tối đa 1 MiB: profile RGB của màn hình chỉ vài KB. */
  static final int MAX_ICC_PROFILE_BYTES = 1024 * 1024;

  private static final int BYTE_MASK = 0xFF;
  private static final int SHORT_MASK = 0xFFFF;
  private static final long INT_MASK = 0xFFFF_FFFFL;

  // JPEG: marker và segment.
  private static final int JPEG_FIRST_SEGMENT = 2;
  private static final int MARKER_PREFIX = 0xFF;
  private static final int APP1 = 0xE1;
  private static final int START_OF_SCAN = 0xDA;
  private static final int END_OF_IMAGE = 0xD9;
  private static final int FIRST_RESTART = 0xD0;
  private static final int LAST_RESTART = 0xD7;
  private static final int TEM = 0x01;
  private static final int MARKER_BYTES = 2;
  private static final int SEGMENT_HEADER_BYTES = 4;
  private static final byte[] EXIF_HEADER = "Exif\0\0".getBytes(StandardCharsets.US_ASCII);

  // PNG: chunk = độ dài (4), kiểu (4), dữ liệu, CRC (4).
  private static final int PNG_FIRST_CHUNK = 8;
  private static final int PNG_CHUNK_OVERHEAD = 12;
  private static final int PNG_TYPE_OFFSET = 4;
  private static final int PNG_DATA_OFFSET = 8;
  private static final int PNG_TYPE_BYTES = 4;
  private static final byte[] PNG_EXIF = ascii("eXIf");
  private static final byte[] PNG_ICC = ascii("iCCP");
  private static final byte[] PNG_END = ascii("IEND");
  private static final int PNG_ICC_NAME_MAX = 79;
  private static final int PNG_DEFLATE = 0;

  // WebP: RIFF, kích thước, WEBP, rồi chunk = fourCC (4), kích thước LE (4), dữ liệu, đệm chẵn.
  private static final int WEBP_FIRST_CHUNK = 12;
  private static final int WEBP_CHUNK_HEADER = 8;
  private static final int WEBP_SIZE_OFFSET = 4;
  private static final int FOURCC_BYTES = 4;
  private static final byte[] WEBP_EXIF = ascii("EXIF");
  private static final byte[] WEBP_LOSSY = ascii("VP8 ");
  private static final byte[] WEBP_LOSSLESS = ascii("VP8L");
  private static final byte[] WEBP_ALPHA = ascii("ALPH");
  private static final byte[] WEBP_EXTENDED = ascii("VP8X");
  private static final byte[] WEBP_FRAME = ascii("ANMF");
  private static final int VP8X_ALPHA = 0x10;
  private static final int VP8X_ANIMATION = 0x02;

  private ImageChunks() {}

  /**
   * @return khối TIFF của EXIF đầu tiên (bắt đầu bằng {@code II} hay {@code MM}), hay rỗng
   */
  static Optional<ByteBuffer> exif(ImageFormat format, byte[] bytes) {
    return switch (format) {
      case JPEG -> jpegExif(bytes);
      case PNG -> pngChunk(bytes, PNG_EXIF).map(ImageChunks::withoutExifHeader);
      case WEBP -> webpExif(bytes);
    };
  }

  /**
   * @return profile ICC của chunk {@code iCCP}, đã giải nén, hay rỗng khi không có, hỏng, hay lớn
   *     hơn {@link #MAX_ICC_PROFILE_BYTES}
   */
  static Optional<byte[]> pngIccProfile(byte[] png) {
    return pngChunk(png, PNG_ICC).flatMap(ImageChunks::inflateIccChunk);
  }

  /**
   * WebP lossy không alpha: loại duy nhất mà TwelveMonkeys giải mã theo từng hàng macroblock. Nó
   * giải mã WebP lossless (VP8L), kênh alpha (ALPH) và các frame của ảnh động ở kích thước gốc rồi
   * mới lấy mẫu.
   *
   * @return {@code true} khi có chunk {@code VP8 } nguyên vẹn, và không có chunk {@code VP8L},
   *     {@code ALPH}, {@code ANMF} hay cờ alpha, animation của {@code VP8X}; {@code false} cả khi
   *     không đọc được tới chunk ảnh
   */
  static boolean isOpaqueLossyWebp(byte[] webp) {
    boolean lossy = false;
    long pos = WEBP_FIRST_CHUNK;
    while (pos + WEBP_CHUNK_HEADER <= webp.length) {
      int at = (int) pos;
      if (isFourCc(webp, at, WEBP_LOSSLESS)
          || isFourCc(webp, at, WEBP_ALPHA)
          || isFourCc(webp, at, WEBP_FRAME)) {
        return false;
      }
      long size = webpChunkSize(webp, at);
      if (pos + WEBP_CHUNK_HEADER + size > webp.length) {
        break;
      }
      if (isFourCc(webp, at, WEBP_EXTENDED)
          && size > 0
          && (webp[at + WEBP_CHUNK_HEADER] & (VP8X_ALPHA | VP8X_ANIMATION)) != 0) {
        return false;
      }
      lossy |= isFourCc(webp, at, WEBP_LOSSY);
      pos += WEBP_CHUNK_HEADER + size + (size & 1);
    }
    return lossy;
  }

  private static Optional<ByteBuffer> jpegExif(byte[] bytes) {
    int pos = JPEG_FIRST_SEGMENT;
    while (pos + SEGMENT_HEADER_BYTES <= bytes.length && unsigned(bytes[pos]) == MARKER_PREFIX) {
      int marker = unsigned(bytes[pos + 1]);
      if (marker == MARKER_PREFIX) {
        pos++; // byte đệm trước marker
        continue;
      }
      if (marker == START_OF_SCAN || marker == END_OF_IMAGE) {
        break;
      }
      if (marker == TEM || (marker >= FIRST_RESTART && marker <= LAST_RESTART)) {
        pos += MARKER_BYTES; // marker không có độ dài
        continue;
      }
      int length = uint16(bytes, pos + MARKER_BYTES);
      if (length < MARKER_BYTES || pos + MARKER_BYTES + length > bytes.length) {
        break;
      }
      ByteBuffer payload =
          ByteBuffer.wrap(bytes, pos + SEGMENT_HEADER_BYTES, length - MARKER_BYTES).slice();
      if (marker == APP1 && startsWith(payload, EXIF_HEADER)) {
        return Optional.of(payload.position(EXIF_HEADER.length).slice());
      }
      pos += MARKER_BYTES + length;
    }
    return Optional.empty();
  }

  private static Optional<ByteBuffer> pngChunk(byte[] bytes, byte[] type) {
    long pos = PNG_FIRST_CHUNK;
    while (pos + PNG_CHUNK_OVERHEAD <= bytes.length) {
      int at = (int) pos;
      long length = ByteBuffer.wrap(bytes, at, Integer.BYTES).getInt() & INT_MASK;
      if (pos + PNG_CHUNK_OVERHEAD + length > bytes.length) {
        break;
      }
      int typeAt = at + PNG_TYPE_OFFSET;
      if (Arrays.equals(bytes, typeAt, typeAt + PNG_TYPE_BYTES, type, 0, PNG_TYPE_BYTES)) {
        return Optional.of(ByteBuffer.wrap(bytes, at + PNG_DATA_OFFSET, (int) length).slice());
      }
      if (Arrays.equals(bytes, typeAt, typeAt + PNG_TYPE_BYTES, PNG_END, 0, PNG_TYPE_BYTES)) {
        break;
      }
      pos += PNG_CHUNK_OVERHEAD + length;
    }
    return Optional.empty();
  }

  private static Optional<ByteBuffer> webpExif(byte[] bytes) {
    long pos = WEBP_FIRST_CHUNK;
    while (pos + WEBP_CHUNK_HEADER <= bytes.length) {
      int at = (int) pos;
      long size = webpChunkSize(bytes, at);
      if (pos + WEBP_CHUNK_HEADER + size > bytes.length) {
        break;
      }
      if (isFourCc(bytes, at, WEBP_EXIF)) {
        return Optional.of(
            withoutExifHeader(ByteBuffer.wrap(bytes, at + WEBP_CHUNK_HEADER, (int) size).slice()));
      }
      pos += WEBP_CHUNK_HEADER + size + (size & 1);
    }
    return Optional.empty();
  }

  /** Kích thước của chunk WebP ở {@code at}, little-endian, không tính header và byte đệm. */
  private static long webpChunkSize(byte[] bytes, int at) {
    return ByteBuffer.wrap(bytes, at + WEBP_SIZE_OFFSET, Integer.BYTES)
            .order(ByteOrder.LITTLE_ENDIAN)
            .getInt()
        & INT_MASK;
  }

  private static boolean isFourCc(byte[] bytes, int at, byte[] fourCc) {
    return Arrays.equals(bytes, at, at + FOURCC_BYTES, fourCc, 0, FOURCC_BYTES);
  }

  /** Vài writer đặt {@code Exif\0\0} của JPEG trước khối TIFF ở PNG và WebP. */
  private static ByteBuffer withoutExifHeader(ByteBuffer data) {
    return startsWith(data, EXIF_HEADER) ? data.position(EXIF_HEADER.length).slice() : data;
  }

  /** Chunk {@code iCCP}: tên 1 tới 79 byte, NUL, phương thức nén (0 = deflate), dữ liệu zlib. */
  private static Optional<byte[]> inflateIccChunk(ByteBuffer chunk) {
    int nameEnd = -1;
    for (int i = 0; i < Math.min(chunk.limit(), PNG_ICC_NAME_MAX + 1); i++) {
      if (chunk.get(i) == 0) {
        nameEnd = i;
        break;
      }
    }
    if (nameEnd < 1 || nameEnd + 2 > chunk.limit() || chunk.get(nameEnd + 1) != PNG_DEFLATE) {
      return Optional.empty();
    }
    return inflate(chunk.position(nameEnd + 2).slice());
  }

  private static Optional<byte[]> inflate(ByteBuffer compressed) {
    Inflater inflater = new Inflater();
    try {
      inflater.setInput(compressed);
      ByteArrayOutputStream out = new ByteArrayOutputStream();
      byte[] buffer = new byte[Short.MAX_VALUE];
      while (!inflater.finished()) {
        int count = inflater.inflate(buffer);
        if (count == 0 && !inflater.finished()) {
          return Optional.empty(); // dữ liệu zlib bị cắt cụt, hay cần dictionary
        }
        if (out.size() + count > MAX_ICC_PROFILE_BYTES) {
          return Optional.empty();
        }
        out.write(buffer, 0, count);
      }
      return Optional.of(out.toByteArray());
    } catch (DataFormatException e) {
      return Optional.empty(); // không phải zlib: coi như không có profile
    } finally {
      inflater.end();
    }
  }

  private static boolean startsWith(ByteBuffer data, byte[] prefix) {
    if (data.remaining() < prefix.length) {
      return false;
    }
    for (int i = 0; i < prefix.length; i++) {
      if (data.get(data.position() + i) != prefix[i]) {
        return false;
      }
    }
    return true;
  }

  private static int unsigned(byte value) {
    return value & BYTE_MASK;
  }

  private static int uint16(byte[] bytes, int at) {
    return ByteBuffer.wrap(bytes, at, Short.BYTES).getShort() & SHORT_MASK;
  }

  private static byte[] ascii(String text) {
    return text.getBytes(StandardCharsets.US_ASCII);
  }
}
