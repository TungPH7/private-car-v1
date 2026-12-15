package com.tungph7.learnpostgres.feature.media.service;

import java.awt.geom.AffineTransform;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;

/**
 * Orientation của EXIF (tag 274): cách xoay hay lật ảnh đã giải mã để thấy nó đứng như lúc chụp.
 * Điện thoại ghi điểm ảnh theo chiều của cảm biến, rồi ghi giá trị này.
 *
 * <p>Chỉ đọc IFD0 của khối TIFF; giá trị lạ, hay khối hỏng, là {@link #NORMAL}.
 */
enum Orientation {
  /** 1: đã đứng thẳng. */
  NORMAL(1, 0, 0, 1, false),
  /** 2: lật ngang. */
  FLIP_HORIZONTAL(-1, 0, 0, 1, false),
  /** 3: xoay 180°. */
  ROTATE_180(-1, 0, 0, -1, false),
  /** 4: lật dọc. */
  FLIP_VERTICAL(1, 0, 0, -1, false),
  /** 5: lật theo đường chéo từ góc trên trái. */
  TRANSPOSE(0, 1, 1, 0, true),
  /** 6: xoay 90° theo chiều kim đồng hồ. */
  ROTATE_90(0, -1, 1, 0, true),
  /** 7: lật theo đường chéo từ góc trên phải. */
  TRANSVERSE(0, -1, -1, 0, true),
  /** 8: xoay 90° ngược chiều kim đồng hồ. */
  ROTATE_270(0, 1, -1, 0, true);

  static final int EXIF_TAG = 0x0112;

  private static final int TIFF_HEADER_BYTES = 8;
  private static final int TIFF_MAGIC = 42;
  private static final int MAGIC_OFFSET = 2;
  private static final int IFD_OFFSET = 4;
  private static final int ENTRY_BYTES = 12;
  private static final int TYPE_OFFSET = 2;
  private static final int COUNT_OFFSET = 4;
  private static final int VALUE_OFFSET = 8;
  private static final int TYPE_SHORT = 3;
  private static final int SHORT_MASK = 0xFFFF;
  private static final long INT_MASK = 0xFFFF_FFFFL;
  private static final short LITTLE_ENDIAN = 0x4949; // "II"
  private static final short BIG_ENDIAN = 0x4D4D; // "MM"

  // Ma trận đưa điểm (x, y) của ảnh giải mã tới (x', y') của ảnh đứng thẳng:
  // x' = xx * x + xy * y (+ dịch), y' = yx * x + yy * y (+ dịch).
  private final int xx;
  private final int xy;
  private final int yx;
  private final int yy;
  private final boolean swapsSides;

  Orientation(int xx, int xy, int yx, int yy, boolean swapsSides) {
    this.xx = xx;
    this.xy = xy;
    this.yx = yx;
    this.yy = yy;
    this.swapsSides = swapsSides;
  }

  /** {@code true} khi ảnh đứng thẳng có rộng và cao đổi chỗ cho nhau (5 tới 8). */
  boolean swapsSides() {
    return swapsSides;
  }

  /**
   * Phép biến đổi từ ảnh giải mã {@code width} x {@code height} sang ảnh đứng thẳng, cùng gốc ở góc
   * trên trái. Hệ số âm dời ảnh về lại vùng dương bằng cạnh tương ứng.
   */
  AffineTransform toUpright(int width, int height) {
    double dx = (xx < 0 ? width : 0) + (xy < 0 ? height : 0);
    double dy = (yx < 0 ? width : 0) + (yy < 0 ? height : 0);
    return new AffineTransform(xx, yx, xy, yy, dx, dy);
  }

  /** Giá trị 1 tới 8 của EXIF; mọi giá trị khác là {@link #NORMAL}. */
  static Orientation ofExifValue(int value) {
    Orientation[] all = values();
    return value >= 1 && value <= all.length ? all[value - 1] : NORMAL;
  }

  /**
   * @param tiff khối TIFF của EXIF, từ vị trí 0 tới {@code limit}
   * @return Orientation của IFD0, hay {@link #NORMAL} khi không có hay khối hỏng
   */
  static Orientation fromTiff(ByteBuffer tiff) {
    if (tiff.limit() < TIFF_HEADER_BYTES) {
      return NORMAL;
    }
    short byteOrder = tiff.order(ByteOrder.BIG_ENDIAN).getShort(0);
    if (byteOrder == LITTLE_ENDIAN) {
      tiff.order(ByteOrder.LITTLE_ENDIAN);
    } else if (byteOrder != BIG_ENDIAN) {
      return NORMAL;
    }
    if ((tiff.getShort(MAGIC_OFFSET) & SHORT_MASK) != TIFF_MAGIC) {
      return NORMAL;
    }
    long ifd = tiff.getInt(IFD_OFFSET) & INT_MASK;
    if (ifd < TIFF_HEADER_BYTES || ifd + Short.BYTES > tiff.limit()) {
      return NORMAL;
    }
    int entries = tiff.getShort((int) ifd) & SHORT_MASK;
    for (int i = 0; i < entries; i++) {
      long entry = ifd + Short.BYTES + (long) i * ENTRY_BYTES;
      if (entry + ENTRY_BYTES > tiff.limit()) {
        break;
      }
      int at = (int) entry;
      if ((tiff.getShort(at) & SHORT_MASK) == EXIF_TAG) {
        boolean oneShort =
            (tiff.getShort(at + TYPE_OFFSET) & SHORT_MASK) == TYPE_SHORT
                && tiff.getInt(at + COUNT_OFFSET) == 1;
        return oneShort ? ofExifValue(tiff.getShort(at + VALUE_OFFSET) & SHORT_MASK) : NORMAL;
      }
    }
    return NORMAL;
  }
}
