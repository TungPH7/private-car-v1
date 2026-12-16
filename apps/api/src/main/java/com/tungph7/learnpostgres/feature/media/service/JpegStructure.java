package com.tungph7.learnpostgres.feature.media.service;

import java.io.ByteArrayOutputStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Optional;

import com.tungph7.learnpostgres.common.error.BadRequestException;
import com.tungph7.learnpostgres.common.error.ErrorCode;

/**
 * Kiểm cấu trúc của một JPEG trước khi giải mã (mục "Ảnh", phần Chuẩn hóa của plan PCAR-52, bước
 * 2), vì kích thước ở header không đủ chặn bộ nhớ và CPU của mọi JPEG:
 *
 * <ul>
 *   <li>chỉ nhận SOF0, SOF1 và SOF2: TwelveMonkeys giải mã SOF3 (lossless) ở kích thước gốc, không
 *       lấy mẫu (High 1 của security trên PR #63);
 *   <li>tối đa {@value #MAX_SCANS} scan: mỗi scan của JPEG progressive là một lượt giải mã cả ảnh
 *       (High 4);
 *   <li>tối đa {@value #MAX_SEGMENTS} marker segment trước SOS đầu tiên, và {@value #MAX_SEGMENTS}
 *       từ đó tới EOI: TwelveMonkeys giữ mọi segment trước SOS đầu tiên trên heap, và mỗi DHT, dù
 *       rỗng, thành một bảng khoảng 55 KB (High 1 của security vòng 2). Không đếm SOS, đã có giới
 *       hạn riêng; RSTn và TEM, không có độ dài; và marker lạ bị bỏ qua như byte rác;
 *   <li>bộ đệm hệ số tối đa 64 MB khi libjpeg cần nó: JPEG progressive, hay tuần tự nhiều scan.
 *       libjpeg giữ hệ số của cả ảnh gốc ở bộ nhớ native, ngoài heap, và source subsampling không
 *       làm bộ đệm này nhỏ đi (High 3, Medium 1 của reviewer);
 *   <li>profile ICC của các segment APP2 {@code ICC_PROFILE} trước SOS đầu tiên không có
 *       multiProcessElements ({@link IccProfiles}): TwelveMonkeys đổi màu theo nó sau lần gọi lại
 *       cuối của reader, nên hạn giờ giải mã không dừng được LCMS (High của security vòng 3,
 *       PCAR-97). Profile có bảng tag không đọc được thì để TwelveMonkeys bỏ qua, như trước.
 * </ul>
 *
 * <p>Đọc tới EOI đầu tiên: ảnh gắn sau đó, như ảnh thứ hai của file MPO, không được giải mã.
 *
 * <ul>
 *   <li><b>Trước SOS đầu tiên</b>, file được đọc như TwelveMonkeys đọc nó, vì TwelveMonkeys chọn
 *       decoder theo SOF nó thấy, rồi lọc các segment này trước khi đưa cho libjpeg. Marker nó
 *       không biết bị bỏ qua như byte rác, và việc tìm marker đi tiếp ngay sau đó, nên SOF giấu
 *       trong một segment của marker lạ vẫn được thấy. TEM và SOI ở đây làm TwelveMonkeys và
 *       libjpeg thấy hai file khác nhau, nên bị từ chối.
 *   <li><b>Sau SOS đầu tiên</b>, file đi thẳng tới libjpeg, nên được đọc như libjpeg: trong dữ liệu
 *       của scan, {@code FF} theo sau bởi {@code 00} hay RSTn không phải marker.
 * </ul>
 */
final class JpegStructure {

  static final int MAX_SCANS = 64;

  /**
   * Tối đa của marker segment trước SOS đầu tiên, và từ SOS đầu tiên tới EOI. Segment là mỗi marker
   * có độ dài, trừ SOS (High 1 của security vòng 2 trên PR #63).
   */
  static final int MAX_SEGMENTS = 64;

  /** 64 MB, 64 × 2²⁰ byte. */
  static final long MAX_COEFFICIENT_BYTES = 64L * 1024 * 1024;

  /** Một block là 64 hệ số 16 bit. */
  private static final int BLOCK_BYTES = 128;

  private static final int BLOCK_SIDE = 8;
  private static final int MAX_SAMPLING_FACTOR = 4;

  private static final int BYTE_MASK = 0xFF;
  private static final int MARKER_PREFIX = 0xFF;
  private static final int FIRST_MARKER = 2;
  private static final int LENGTH_BYTES = 2;

  private static final int STUFFED_ZERO = 0x00;
  private static final int TEM = 0x01;
  private static final int SOF0 = 0xC0;
  private static final int SOF1 = 0xC1;
  private static final int SOF2 = 0xC2;
  private static final int SOF15 = 0xCF;
  private static final int DHT = 0xC4;
  private static final int JPG = 0xC8;
  private static final int DAC = 0xCC;
  private static final int SOF55 = 0xF7;
  private static final int LSE = 0xF8;
  private static final int RST0 = 0xD0;
  private static final int RST7 = 0xD7;
  private static final int SOI = 0xD8;
  private static final int EOI = 0xD9;
  private static final int SOS = 0xDA;
  private static final int EXP = 0xDF;
  private static final int APP0 = 0xE0;
  private static final int APP2 = 0xE2;
  private static final int APP15 = 0xEF;
  private static final int COM = 0xFE;

  // Segment APP2 của profile ICC: ICC_PROFILE\0, số thứ tự (1), tổng số segment (1), rồi profile.
  private static final byte[] ICC_IDENTIFIER = "ICC_PROFILE\0".getBytes(StandardCharsets.US_ASCII);
  private static final int ICC_HEADER_BYTES = ICC_IDENTIFIER.length + 2;

  /** Số thứ tự của segment là 1 byte: tối đa 255 chỗ. */
  private static final int MAX_ICC_CHUNKS = 255;

  // Frame header: P (1), Y (2), X (2), Nf (1), rồi mỗi thành phần C (1), H << 4 | V (1), Tq (1).
  private static final int FRAME_HEADER_BYTES = 6;
  private static final int COMPONENT_BYTES = 3;
  private static final int LINES_OFFSET = 1;
  private static final int SAMPLES_OFFSET = 3;
  private static final int COMPONENTS_OFFSET = 5;
  private static final int SAMPLING_OFFSET = 1;
  private static final int NIBBLE = 4;
  private static final int NIBBLE_MASK = 0x0F;

  private JpegStructure() {}

  /**
   * @throws BadRequestException {@code IMAGE_TYPE_UNSUPPORTED} với SOF khác SOF0, SOF1, SOF2, hơn
   *     {@value #MAX_SCANS} scan, hơn {@value #MAX_SEGMENTS} marker segment trước SOS đầu tiên hay
   *     từ đó tới EOI, hay profile ICC có multiProcessElements; {@code IMAGE_DIMENSIONS_TOO_LARGE}
   *     khi bộ đệm hệ số vượt 64 MB; {@code IMAGE_UNREADABLE} khi không có SOF trước SOS, hay SOF
   *     mà libjpeg từ chối
   */
  static void check(byte[] jpeg) {
    int[] samplings = null;
    int width = 0;
    int height = 0;
    boolean progressive = false;
    int scans = 0;
    int segments = 0;
    boolean firstScanHasEveryComponent = true;
    List<IccChunk> iccChunks = new ArrayList<>();

    int pos = FIRST_MARKER;
    while (true) {
      int at = nextMarker(jpeg, pos, scans > 0);
      if (at < 0) {
        break;
      }
      int marker = unsigned(jpeg[at]);
      if (marker == EOI) {
        break;
      }
      if (marker == SOI || marker == TEM) {
        throw unreadable("The JPEG has a second SOI, or a TEM before its first scan.");
      }
      pos = at + 1;
      if (pos + LENGTH_BYTES > jpeg.length) {
        break;
      }
      int length = uint16(jpeg, pos);
      if (length < LENGTH_BYTES) {
        throw unreadable("The JPEG has a segment shorter than its length field.");
      }
      int payload = pos + LENGTH_BYTES;
      int end = Math.min(pos + length, jpeg.length);
      if (marker == SOS) {
        if (samplings == null) {
          throw unreadable("The JPEG has a scan before its frame header.");
        }
        scans++;
        if (scans > MAX_SCANS) {
          throw new BadRequestException(
              ErrorCode.IMAGE_TYPE_UNSUPPORTED, "The JPEG has more than " + MAX_SCANS + " scans.");
        }
        if (scans == 1) {
          segments = 0;
          firstScanHasEveryComponent =
              payload >= end || unsigned(jpeg[payload]) >= samplings.length;
        }
      } else {
        segments = oneMoreSegment(segments, scans > 0);
        if (scans == 0 && marker == APP2 && pos + length <= jpeg.length) {
          IccChunk.of(jpeg, payload, end).ifPresent(iccChunks::add);
        }
        if (isFrame(marker)) {
          requireSupportedFrame(marker);
          if (samplings == null) {
            samplings = samplingsOf(jpeg, payload, end);
            height = uint16(jpeg, payload + LINES_OFFSET);
            width = uint16(jpeg, payload + SAMPLES_OFFSET);
            progressive = marker == SOF2;
          }
        }
      }
      pos = end;
    }

    if (samplings == null) {
      throw unreadable("The JPEG has no frame header.");
    }
    requireNoMultiProcessElements(jpeg, iccChunks);
    if (progressive || scans > 1 || !firstScanHasEveryComponent) {
      long coefficients = coefficientBytes(width, height, samplings);
      if (coefficients > MAX_COEFFICIENT_BYTES) {
        throw new BadRequestException(
            ErrorCode.IMAGE_DIMENSIONS_TOO_LARGE,
            "The JPEG needs "
                + coefficients
                + " bytes of coefficients to decode its scans: the most is 64 MB.");
      }
    }
  }

  /**
   * @param segments số segment đã đếm trong phần hiện tại của file: trước SOS đầu tiên, hay từ nó
   * @return {@code segments + 1}, khi nó không quá {@value #MAX_SEGMENTS}
   */
  private static int oneMoreSegment(int segments, boolean inScans) {
    if (segments >= MAX_SEGMENTS) {
      throw new BadRequestException(
          ErrorCode.IMAGE_TYPE_UNSUPPORTED,
          "The JPEG has more than "
              + MAX_SEGMENTS
              + " marker segments "
              + (inScans ? "from its first scan to its end." : "before its first scan."));
    }
    return segments + 1;
  }

  /**
   * Từ chối file khi profile ICC của các segment APP2 {@code ICC_PROFILE} có multiProcessElements,
   * với một trong hai cách ghép các segment: theo thứ tự trong file, và theo số thứ tự như
   * TwelveMonkeys 3.15.3 ghép ({@code JPEGImageReader.getEmbeddedICCProfile}). Ở đó, segment số n
   * vào chỗ n, segment sau đè segment trước cùng số, và profile dừng ở chỗ trống đầu tiên.
   */
  private static void requireNoMultiProcessElements(byte[] jpeg, List<IccChunk> chunks) {
    if (chunks.isEmpty()) {
      return;
    }
    List<IccChunk> numbered = inNumberOrder(chunks);
    for (List<IccChunk> order :
        numbered.equals(chunks) ? List.of(chunks) : List.of(chunks, numbered)) {
      if (IccProfiles.tagTable(join(jpeg, order)) == IccProfiles.TagTable.MULTI_PROCESS_ELEMENTS) {
        throw new BadRequestException(
            ErrorCode.IMAGE_TYPE_UNSUPPORTED,
            "The JPEG has an ICC profile with multiProcessElements, or D2Bx or B2Dx tags.");
      }
    }
  }

  private static List<IccChunk> inNumberOrder(List<IccChunk> chunks) {
    IccChunk[] slots = new IccChunk[MAX_ICC_CHUNKS];
    for (IccChunk chunk : chunks) {
      if (chunk.number() >= 1) {
        slots[chunk.number() - 1] = chunk;
      }
    }
    List<IccChunk> numbered = new ArrayList<>();
    for (IccChunk slot : slots) {
      if (slot == null) {
        break;
      }
      numbered.add(slot);
    }
    return numbered;
  }

  private static byte[] join(byte[] jpeg, List<IccChunk> chunks) {
    ByteArrayOutputStream profile = new ByteArrayOutputStream();
    for (IccChunk chunk : chunks) {
      profile.write(jpeg, chunk.from(), chunk.to() - chunk.from());
    }
    return profile.toByteArray();
  }

  /**
   * Phần profile ICC của một segment APP2: {@code ICC_PROFILE\0}, số thứ tự (1 byte), tổng số
   * segment (1 byte), rồi các byte từ {@code from} tới trước {@code to} của file.
   */
  private record IccChunk(int number, int from, int to) {

    /**
     * @return phần profile của segment có payload từ {@code payload} tới trước {@code end}, hay
     *     rỗng khi nó không phải segment {@code ICC_PROFILE}, hay ngắn hơn 14 byte
     */
    static Optional<IccChunk> of(byte[] jpeg, int payload, int end) {
      int identifierEnd = payload + ICC_IDENTIFIER.length;
      if (end - payload < ICC_HEADER_BYTES
          || !Arrays.equals(
              jpeg, payload, identifierEnd, ICC_IDENTIFIER, 0, ICC_IDENTIFIER.length)) {
        return Optional.empty();
      }
      return Optional.of(
          new IccChunk(unsigned(jpeg[identifierEnd]), payload + ICC_HEADER_BYTES, end));
    }
  }

  /**
   * Bộ đệm hệ số mà libjpeg cấp cho cả ảnh ({@code jdcoefct.c}): với mỗi thành phần, số block theo
   * chiều ngang và dọc, làm tròn lên bội của hệ số lấy mẫu của nó, nhân {@value #BLOCK_BYTES} byte.
   *
   * @param samplings hệ số lấy mẫu của mỗi thành phần, {@code 0xHV}
   */
  static long coefficientBytes(int width, int height, int[] samplings) {
    int maxH = 1;
    int maxV = 1;
    for (int sampling : samplings) {
      maxH = Math.max(maxH, sampling >> NIBBLE);
      maxV = Math.max(maxV, sampling & NIBBLE_MASK);
    }
    long blocks = 0;
    for (int sampling : samplings) {
      int h = sampling >> NIBBLE;
      int v = sampling & NIBBLE_MASK;
      long across = roundUp(Math.ceilDiv((long) width * h, (long) BLOCK_SIDE * maxH), h);
      long down = roundUp(Math.ceilDiv((long) height * v, (long) BLOCK_SIDE * maxV), v);
      blocks += across * down;
    }
    return blocks * BLOCK_BYTES;
  }

  /**
   * Vị trí của byte marker kế tiếp từ {@code from}, sau {@code FF} và các byte {@code FF} đệm; -1
   * khi hết file. Byte khác {@code FF} trước marker bị bỏ qua, như cả TwelveMonkeys và libjpeg làm.
   *
   * @param inScans sau SOS đầu tiên: {@code FF 00}, RSTn và TEM không phải marker, như với libjpeg;
   *     trước đó, marker mà TwelveMonkeys không biết bị bỏ qua
   */
  private static int nextMarker(byte[] jpeg, int from, boolean inScans) {
    int pos = from;
    while (pos < jpeg.length) {
      if (unsigned(jpeg[pos]) != MARKER_PREFIX) {
        pos++;
        continue;
      }
      while (pos + 1 < jpeg.length && unsigned(jpeg[pos + 1]) == MARKER_PREFIX) {
        pos++;
      }
      if (pos + 1 >= jpeg.length) {
        return -1;
      }
      int marker = unsigned(jpeg[pos + 1]);
      boolean skipped = inScans ? isNotAMarkerInScans(marker) : !isKnownToTwelveMonkeys(marker);
      if (!skipped) {
        return pos + 1;
      }
      pos += 2;
    }
    return -1;
  }

  private static boolean isNotAMarkerInScans(int marker) {
    return marker == STUFFED_ZERO || marker == TEM || (marker >= RST0 && marker <= RST7);
  }

  /** Các marker của {@code JPEGSegmentUtil.isKnownJPEGMarker} trong TwelveMonkeys 3.15.3. */
  private static boolean isKnownToTwelveMonkeys(int marker) {
    return marker == TEM
        || isFrame(marker)
        || marker == DHT
        || marker == DAC
        || (marker >= SOI && marker <= EXP)
        || (marker >= APP0 && marker <= APP15)
        || marker == LSE
        || marker == COM;
  }

  /** SOF0 tới SOF15, trừ DHT, JPG và DAC, cùng SOF55 (JPEG-LS). */
  private static boolean isFrame(int marker) {
    return (marker >= SOF0 && marker <= SOF15 && marker != DHT && marker != JPG && marker != DAC)
        || marker == SOF55;
  }

  private static void requireSupportedFrame(int marker) {
    if (marker != SOF0 && marker != SOF1 && marker != SOF2) {
      throw new BadRequestException(
          ErrorCode.IMAGE_TYPE_UNSUPPORTED,
          "The JPEG is coded as SOF"
              + (marker - SOF0)
              + ": only baseline, extended and progressive Huffman JPEG are accepted.");
    }
  }

  /** Hệ số lấy mẫu {@code 0xHV} của mỗi thành phần, sau khi kiểm như libjpeg kiểm frame header. */
  private static int[] samplingsOf(byte[] jpeg, int payload, int end) {
    if (payload + FRAME_HEADER_BYTES > end) {
      throw unreadable("The JPEG frame header is cut short.");
    }
    int components = unsigned(jpeg[payload + COMPONENTS_OFFSET]);
    if (components == 0 || payload + FRAME_HEADER_BYTES + components * COMPONENT_BYTES > end) {
      throw unreadable("The JPEG frame header has no components or is cut short.");
    }
    if (uint16(jpeg, payload + LINES_OFFSET) == 0 || uint16(jpeg, payload + SAMPLES_OFFSET) == 0) {
      throw unreadable("The JPEG frame header gives no width or height.");
    }
    int[] samplings = new int[components];
    for (int i = 0; i < components; i++) {
      int sampling =
          unsigned(jpeg[payload + FRAME_HEADER_BYTES + i * COMPONENT_BYTES + SAMPLING_OFFSET]);
      if (!isSamplingFactor(sampling >> NIBBLE) || !isSamplingFactor(sampling & NIBBLE_MASK)) {
        throw unreadable("The JPEG frame header has a sampling factor out of 1 to 4.");
      }
      samplings[i] = sampling;
    }
    return samplings;
  }

  private static boolean isSamplingFactor(int factor) {
    return factor >= 1 && factor <= MAX_SAMPLING_FACTOR;
  }

  private static long roundUp(long value, int multiple) {
    return Math.ceilDiv(value, multiple) * multiple;
  }

  private static BadRequestException unreadable(String detail) {
    return new BadRequestException(ErrorCode.IMAGE_UNREADABLE, detail);
  }

  private static int unsigned(byte value) {
    return value & BYTE_MASK;
  }

  private static int uint16(byte[] bytes, int at) {
    return (unsigned(bytes[at]) << Byte.SIZE) | unsigned(bytes[at + 1]);
  }
}
