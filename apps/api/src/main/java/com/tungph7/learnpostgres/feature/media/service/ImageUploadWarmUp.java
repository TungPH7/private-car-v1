package com.tungph7.learnpostgres.feature.media.service;

import java.awt.Transparency;
import java.awt.color.ColorSpace;
import java.awt.color.ICC_ColorSpace;
import java.awt.color.ICC_Profile;
import java.awt.image.BufferedImage;
import java.awt.image.ComponentColorModel;
import java.awt.image.DataBuffer;
import java.awt.image.WritableRaster;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.util.List;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.TimeUnit;

import javax.imageio.ImageIO;
import javax.imageio.ImageWriter;
import javax.imageio.stream.MemoryCacheImageOutputStream;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.core.task.SimpleAsyncTaskExecutor;
import org.springframework.stereotype.Component;

import com.tungph7.learnpostgres.infrastructure.media.MediaStorage;

/**
 * Làm nóng đường tải ảnh lên lúc api sẵn sàng, ngoài request (NFR7 của PCAR-52; QA fail của
 * PCAR-59).
 *
 * <p>Trên Development, lần tải ảnh đầu tiên sau khi deploy mất 13,7 giây, các lần sau 3,3 đến 5
 * giây. Lần đầu nạp hàng trăm class và các thư viện native của ImageIO, TwelveMonkeys, Java2D và
 * LCMS, cùng các class PutObject của AWS SDK, từ ổ đĩa của VPS. Việc đó nay xảy ra một lần, trên
 * một thread riêng, ngay sau {@link ApplicationReadyEvent}:
 *
 * <ol>
 *   <li>Chuẩn hóa ba ảnh mẫu tự tạo {@value #SAMPLE_WIDTH} x {@value #SAMPLE_HEIGHT} px ({@link
 *       #samples()}): JPEG có profile ICC RGB khác sRGB, như Display P3 của ảnh iPhone, nên reader
 *       đổi màu qua LCMS; JPEG không profile; PNG trong suốt. Mỗi lần qua {@link
 *       ImageNormalizer#normalize}, nên cũng lấy và trả một chỗ của semaphore như một request.
 *   <li>{@link MediaStorage#warmUp()} của nơi lưu: không ghi và không xóa gì. Với S3, một lần đọc
 *       danh sách, request S3 đầu tiên của Staging và Production vì chúng không có seed ảnh, rồi
 *       một PutObject diễn tập trong bộ nhớ.
 * </ol>
 *
 * <p>Không bước nào chặn api khởi động hay nhận request. Bước nào lỗi thì log WARN, và api vẫn
 * chạy: chỉ lần tải đầu chậm hơn.
 */
@Component
public class ImageUploadWarmUp {

  static final int SAMPLE_WIDTH = 256;
  static final int SAMPLE_HEIGHT = 192;

  private static final Logger log = LoggerFactory.getLogger(ImageUploadWarmUp.class);

  private static final int BYTE_MASK = 0xFF;

  // Các band của một điểm ảnh mẫu: ảnh JPEG đọc ba band đầu, ảnh PNG cả bốn.
  private static final int RED = 0;
  private static final int GREEN = 1;
  private static final int BLUE = 2;
  private static final int ALPHA = 3;
  private static final int BANDS = 4;

  private final ImageNormalizer normalizer;
  private final MediaStorage storage;
  private final SimpleAsyncTaskExecutor executor;

  public ImageUploadWarmUp(ImageNormalizer normalizer, MediaStorage storage) {
    this.normalizer = normalizer;
    this.storage = storage;
    // Thread thường, không phải virtual thread: giải mã là code native, giữ chặt carrier của nó.
    this.executor = new SimpleAsyncTaskExecutor("image-warm-up-");
    executor.setDaemon(true);
  }

  @EventListener(ApplicationReadyEvent.class)
  public void onApplicationReady() {
    warmUpInBackground();
  }

  /**
   * @return xong khi đã làm nóng xong, với {@code true} khi mọi bước đều qua; không bao giờ xong
   *     bằng exception
   */
  CompletableFuture<Boolean> warmUpInBackground() {
    return executor.submitCompletable(this::warmUp);
  }

  /**
   * Làm nóng ngay trên thread này.
   *
   * @return {@code true} khi mọi bước đều qua; bước lỗi đã được log
   */
  boolean warmUp() {
    long start = System.nanoTime();
    boolean images = warmUpImages();
    boolean stored = warmUpStorage();
    log.info(
        "Image upload warmed up in {} ms: images {}, storage {}",
        TimeUnit.NANOSECONDS.toMillis(System.nanoTime() - start),
        images ? "ready" : "failed",
        stored ? "ready" : "failed");
    return images && stored;
  }

  private boolean warmUpImages() {
    try {
      for (byte[] sample : samples()) {
        normalizer.normalize(sample);
      }
      return true;
    } catch (RuntimeException e) {
      log.warn("Warming up the image normalizer failed; the first upload may be slower", e);
      return false;
    }
  }

  private boolean warmUpStorage() {
    try {
      storage.warmUp();
      return true;
    } catch (RuntimeException e) {
      log.warn("Warming up the image storage failed; the first upload may be slower", e);
      return false;
    }
  }

  /**
   * Ba ảnh mẫu tự tạo, mỗi lần gọi tạo mới: JPEG có profile linear RGB của JDK, JPEG không profile,
   * PNG trong suốt. Writer JPEG của JDK ghi profile vào APP2, vì nó không phải sRGB.
   */
  static List<byte[]> samples() {
    ICC_Profile linearRgb =
        ICC_Profile.getInstance(ICC_Profile.getInstance(ColorSpace.CS_LINEAR_RGB).getData());
    ComponentColorModel model =
        new ComponentColorModel(
            new ICC_ColorSpace(linearRgb), false, false, Transparency.OPAQUE, DataBuffer.TYPE_BYTE);
    WritableRaster withProfile = model.createCompatibleWritableRaster(SAMPLE_WIDTH, SAMPLE_HEIGHT);
    BufferedImage opaque =
        new BufferedImage(SAMPLE_WIDTH, SAMPLE_HEIGHT, BufferedImage.TYPE_INT_RGB);
    BufferedImage transparent =
        new BufferedImage(SAMPLE_WIDTH, SAMPLE_HEIGHT, BufferedImage.TYPE_INT_ARGB);

    int[] pixel = new int[BANDS];
    for (int y = 0; y < SAMPLE_HEIGHT; y++) {
      for (int x = 0; x < SAMPLE_WIDTH; x++) {
        pixel[RED] = x & BYTE_MASK;
        pixel[GREEN] = y & BYTE_MASK;
        pixel[BLUE] = (x ^ y) & BYTE_MASK;
        pixel[ALPHA] = (x + y) & BYTE_MASK;
        withProfile.setPixel(x, y, pixel);
        opaque.getRaster().setPixel(x, y, pixel);
        transparent.getRaster().setPixel(x, y, pixel);
      }
    }
    return List.of(
        write(new BufferedImage(model, withProfile, false, null), "jpeg"),
        write(opaque, "jpeg"),
        write(transparent, "png"));
  }

  /** Như {@code ImageIO.write}, nhưng đệm trong bộ nhớ, không ghi file tạm. */
  private static byte[] write(BufferedImage image, String format) {
    ImageWriter writer = ImageIO.getImageWritersByFormatName(format).next();
    ByteArrayOutputStream out = new ByteArrayOutputStream();
    try (MemoryCacheImageOutputStream output = new MemoryCacheImageOutputStream(out)) {
      writer.setOutput(output);
      writer.write(image);
    } catch (IOException e) {
      throw new UncheckedIOException(e);
    } finally {
      writer.dispose();
    }
    return out.toByteArray();
  }
}
