package com.tungph7.learnpostgres.feature.fleet.service;

import java.awt.Graphics2D;
import java.awt.RenderingHints;
import java.awt.image.BufferedImage;

import org.springframework.stereotype.Component;

import com.tungph7.learnpostgres.feature.media.service.JpegEncoder;

/**
 * Cắt giữa và nén ảnh chân dung thành hai cỡ (mục "Ảnh chân dung" của plan PCAR-154; NFR3).
 *
 * <ul>
 *   <li>{@code large}: rộng tối đa {@value #LARGE_WIDTH} px, tỉ lệ từ 4:5 tới vuông, tối đa {@value
 *       #LARGE_BYTES} byte. Ảnh ngang thành vuông, ảnh đứng hẹp hơn 4:5 thành 4:5, ảnh ở giữa hai
 *       tỉ lệ thì giữ nguyên.
 *   <li>{@code small}: vuông, cạnh tối đa {@value #SMALL_SIDE} px, tối đa {@value #SMALL_BYTES}
 *       byte.
 * </ul>
 *
 * <p>Chất lượng JPEG bắt đầu ở 0,82 và xuống 0,5 cho tới khi vừa mức; vẫn quá thì giảm kích thước.
 * Ảnh nhỏ không bị phóng to. Ảnh ra không có metadata nào.
 */
@Component
class DriverPhotoRenderer {

  static final int LARGE_WIDTH = 840;
  static final int SMALL_SIDE = 216;

  /** 120 KB và 15 KB của plan, 1 KB là 1.000 byte; CHECK của V28 giữ cùng hai số. */
  static final int LARGE_BYTES = 120_000;

  static final int SMALL_BYTES = 15_000;

  /** Tỉ lệ hẹp nhất của bản large: rộng 4, cao 5. */
  private static final int RATIO_WIDTH = 4;

  private static final int RATIO_HEIGHT = 5;

  // Chất lượng theo phần trăm: 82, 74, 66, 58, 50.
  private static final int TOP_QUALITY = 82;
  private static final int LOWEST_QUALITY = 50;
  private static final int QUALITY_STEP = 8;
  private static final float PERCENT = 100f;

  /** Mỗi lần giảm kích thước còn 9/10 chiều rộng, tức khoảng 4/5 số điểm. */
  private static final double SHRINK = 0.9;

  /**
   * Hai cỡ của một ảnh, đều là JPEG.
   *
   * @param width chiều rộng của bản large, px
   * @param height chiều cao của bản large, px
   */
  record Rendered(byte[] large, byte[] small, int width, int height) {}

  private record Encoded(byte[] jpeg, int width, int height) {}

  /**
   * @param image ảnh đứng thẳng, sRGB, không trong suốt, của {@code ImageNormalizer}
   */
  Rendered render(BufferedImage image) {
    int width = Math.min(image.getWidth(), image.getHeight());
    int height = Math.min(image.getHeight(), tallest(width));
    Encoded large = fit(centered(image, width, height), LARGE_WIDTH, LARGE_BYTES);
    Encoded small = fit(centered(image, width, width), SMALL_SIDE, SMALL_BYTES);
    return new Rendered(large.jpeg(), small.jpeg(), large.width(), large.height());
  }

  /** Chiều cao lớn nhất của một ảnh rộng {@code width}: tỉ lệ 4:5. */
  private static int tallest(int width) {
    return width * RATIO_HEIGHT / RATIO_WIDTH;
  }

  private static BufferedImage centered(BufferedImage image, int width, int height) {
    return image.getSubimage(
        (image.getWidth() - width) / 2, (image.getHeight() - height) / 2, width, height);
  }

  /** Nén {@code crop}, rộng tối đa {@code maxWidth} px, tới khi không quá {@code maxBytes}. */
  private static Encoded fit(BufferedImage crop, int maxWidth, int maxBytes) {
    int width = Math.min(crop.getWidth(), maxWidth);
    while (true) {
      BufferedImage scaled = scale(crop, width, heightFor(crop, width));
      for (int quality = TOP_QUALITY; quality >= LOWEST_QUALITY; quality -= QUALITY_STEP) {
        byte[] jpeg = JpegEncoder.encode(scaled, quality / PERCENT);
        if (jpeg.length <= maxBytes) {
          return new Encoded(jpeg, scaled.getWidth(), scaled.getHeight());
        }
      }
      width = Math.max(1, (int) (width * SHRINK));
    }
  }

  /** Chiều cao theo tỉ lệ của {@code crop}, làm tròn mà không ra ngoài 4:5 tới vuông. */
  private static int heightFor(BufferedImage crop, int width) {
    long height = Math.round((double) width * crop.getHeight() / crop.getWidth());
    return Math.clamp(height, width, tallest(width));
  }

  /** Thu nhỏ từng nửa rồi mới tới cỡ đích, để ảnh nhỏ hơn 1/2 không bị răng cưa. */
  private static BufferedImage scale(BufferedImage source, int width, int height) {
    BufferedImage current = source;
    while (current.getWidth() >= 2 * width && current.getHeight() >= 2 * height) {
      current =
          draw(
              current,
              Math.ceilDiv(current.getWidth(), 2),
              Math.ceilDiv(current.getHeight(), 2));
    }
    return draw(current, width, height);
  }

  private static BufferedImage draw(BufferedImage source, int width, int height) {
    BufferedImage out = new BufferedImage(width, height, BufferedImage.TYPE_INT_RGB);
    Graphics2D graphics = out.createGraphics();
    try {
      graphics.setRenderingHint(
          RenderingHints.KEY_INTERPOLATION, RenderingHints.VALUE_INTERPOLATION_BILINEAR);
      graphics.setRenderingHint(RenderingHints.KEY_RENDERING, RenderingHints.VALUE_RENDER_QUALITY);
      graphics.drawImage(source, 0, 0, width, height, null);
    } finally {
      graphics.dispose();
    }
    return out;
  }
}
