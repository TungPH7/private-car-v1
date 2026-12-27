package com.tungph7.learnpostgres.feature.fleet.service;

import static org.assertj.core.api.Assertions.assertThat;

import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.util.Random;
import java.util.function.IntBinaryOperator;

import javax.imageio.ImageIO;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

import com.tungph7.learnpostgres.feature.media.service.ImageFixtures;
import com.tungph7.learnpostgres.feature.media.service.ImageNormalizer;
import com.tungph7.learnpostgres.feature.media.service.JpegEncoder;

/**
 * Hai cỡ của ảnh chân dung (mục "Ảnh chân dung" của plan PCAR-154; NFR3, NFR13): cắt giữa, kích
 * thước, mức KB và không metadata. Mọi ảnh là hình tự vẽ: dải màu hay nhiễu, không giống người nào.
 */
class DriverPhotoRendererTest {

  private static final int LARGE_BYTES = 120_000;
  private static final int SMALL_BYTES = 15_000;

  private static final int GREEN = 0x00FF00;
  private static final int GRAY = 0x808080;

  private final DriverPhotoRenderer renderer = new DriverPhotoRenderer();

  private static BufferedImage decode(byte[] jpeg) {
    try {
      return ImageIO.read(new ByteArrayInputStream(jpeg));
    } catch (IOException e) {
      throw new UncheckedIOException(e);
    }
  }

  /** Nhiễu từng điểm ảnh: ảnh nhiều chi tiết nhất mà JPEG có thể gặp. */
  private static BufferedImage noise(int width, int height) {
    Random random = new Random(178);
    return ImageFixtures.rgb(width, height, (x, y) -> random.nextInt(0x1000000));
  }

  private static BufferedImage plain(int width, int height) {
    return ImageFixtures.rgb(width, height, (x, y) -> GRAY);
  }

  @ParameterizedTest(name = "{0}: {1} x {2} px gives {3} x {4} px and a square of {5} px")
  @CsvSource({
    "landscape,                 2048, 1365, 840,  840, 216",
    "square,                    2048, 2048, 840,  840, 216",
    "portrait 4:5,              1638, 2048, 840, 1050, 216",
    "portrait between,          1800, 2000, 840,  933, 216",
    "portrait taller than 4:5,  1365, 2048, 840, 1050, 216",
    "panorama,                  2048,  400, 400,  400, 216",
    "narrow strip,               300, 2048, 300,  375, 216",
    "exactly 840 x 1050,         840, 1050, 840, 1050, 216",
    "smaller than large,         400,  450, 400,  450, 216",
    "smaller than 216,           120,  150, 120,  150, 120",
    "small landscape,            200,  100, 100,  100, 100",
    "one pixel,                    1,    1,   1,    1,   1",
    "one column,                   1,   50,   1,    1,   1"
  })
  @DisplayName("Cắt giữa về tỉ lệ từ 4:5 tới vuông, rộng tối đa 840 px; ảnh nhỏ không bị phóng to")
  void render_cropsAndScalesDownOnly(
      String kind, int width, int height, int largeWidth, int largeHeight, int side) {
    DriverPhotoRenderer.Rendered photo = renderer.render(plain(width, height));

    BufferedImage large = decode(photo.large());
    BufferedImage small = decode(photo.small());
    assertThat(large.getWidth()).isEqualTo(largeWidth).isEqualTo(photo.width());
    assertThat(large.getHeight()).isEqualTo(largeHeight).isEqualTo(photo.height());
    assertThat(small.getWidth()).isEqualTo(side);
    assertThat(small.getHeight()).isEqualTo(side);
  }

  /** Ô xanh ở chính giữa, màu xám ở ngoài. */
  private static IntBinaryOperator centeredGreen(int width, int height, int half) {
    return (x, y) ->
        Math.abs(x - width / 2) < half && Math.abs(y - height / 2) < half ? GREEN : GRAY;
  }

  private static void assertGreenInTheMiddle(BufferedImage image) {
    int center = image.getRGB(image.getWidth() / 2, image.getHeight() / 2);
    assertThat(center >> 8 & 0xFF).as("green in the middle").isGreaterThan(200);
    assertThat(center >> 16 & 0xFF).as("red in the middle").isLessThan(60);
    // Bốn góc đối xứng: phần cắt đi hai bên bằng nhau.
    for (int x : new int[] {2, image.getWidth() - 3}) {
      for (int y : new int[] {2, image.getHeight() - 3}) {
        assertThat(image.getRGB(x, y) >> 16 & 0xFF).as("corner %d, %d", x, y).isBetween(110, 146);
      }
    }
  }

  @ParameterizedTest
  @CsvSource({"1600, 800", "800, 1600", "1000, 1000", "180, 90"})
  @DisplayName("Hai cỡ giữ phần giữa của ảnh")
  void render_keepsTheMiddle(int width, int height) {
    int half = Math.min(width, height) / 4;
    BufferedImage image = ImageFixtures.rgb(width, height, centeredGreen(width, height, half));

    DriverPhotoRenderer.Rendered photo = renderer.render(image);

    assertGreenInTheMiddle(decode(photo.large()));
    assertGreenInTheMiddle(decode(photo.small()));
  }

  @ParameterizedTest
  @CsvSource({"2048, 1365", "1638, 2048", "840, 1050", "216, 216"})
  @DisplayName("Ảnh toàn nhiễu vẫn trong 120 KB và 15 KB, và giữ tỉ lệ từ 4:5 tới vuông")
  void render_keepsAPhotoFullOfDetailUnderTheLimits(int width, int height) {
    DriverPhotoRenderer.Rendered photo = renderer.render(noise(width, height));

    assertThat(photo.large().length).isBetween(1, LARGE_BYTES);
    assertThat(photo.small().length).isBetween(1, SMALL_BYTES);
    assertThat(photo.height()).isBetween(photo.width(), photo.width() * 5 / 4);
    BufferedImage large = decode(photo.large());
    assertThat(large.getWidth()).isEqualTo(photo.width());
    assertThat(large.getHeight()).isEqualTo(photo.height());
    BufferedImage small = decode(photo.small());
    assertThat(small.getWidth()).isEqualTo(small.getHeight());
  }

  /** Chi tiết vừa phải: vượt 120 KB ở chất lượng 0,82, và vừa trước khi chất lượng xuống 0,5. */
  @Test
  @DisplayName("Hạ chất lượng trước, chỉ giảm kích thước khi chất lượng thấp nhất vẫn quá nặng")
  void render_lowersTheQualityBeforeTheSize() {
    Random random = new Random(178);
    BufferedImage blurry =
        ImageFixtures.rgb(
            840,
            1050,
            (x, y) -> {
              int base = (int) (128 + 60 * Math.sin(x / 23.0) + 40 * Math.cos(y / 31.0));
              int value = Math.clamp(base + random.nextInt(-14, 15), 0, 255);
              return value << 16 | value << 8 | value;
            });

    assertThat(JpegEncoder.encode(blurry, 0.82f).length).isGreaterThan(LARGE_BYTES);
    DriverPhotoRenderer.Rendered photo = renderer.render(blurry);

    assertThat(photo.large().length).isLessThanOrEqualTo(LARGE_BYTES);
    assertThat(photo.width()).isEqualTo(840);
    assertThat(photo.height()).isEqualTo(1050);
  }

  @Test
  @DisplayName("Qua lượt xử lý ảnh chung, hai cỡ không còn EXIF hay GPS, và đứng thẳng theo EXIF")
  void render_afterTheNormalizer_hasNoMetadataAndIsUpright() {
    // Orientation 6: ảnh nằm 400 x 300 là ảnh đứng 300 x 400.
    byte[] source = ImageFixtures.withJpegExif(ImageFixtures.jpeg(plain(400, 300)), 6);
    assertThat(new String(source, StandardCharsets.ISO_8859_1)).contains("Exif", "TEST-CAMERA");

    DriverPhotoRenderer.Rendered photo =
        new ImageNormalizer().normalize(source, renderer::render);

    assertThat(photo.width()).isEqualTo(300);
    assertThat(photo.height()).isEqualTo(375);
    for (byte[] jpeg : new byte[][] {photo.large(), photo.small()}) {
      assertThat(new String(jpeg, StandardCharsets.ISO_8859_1))
          .doesNotContain("Exif", "TEST-CAMERA", "GPS", "ICC_PROFILE", "http://ns.adobe.com");
    }
  }
}
