package com.tungph7.learnpostgres.feature.media.service;

import java.awt.Color;
import java.awt.Graphics2D;
import java.awt.RenderingHints;
import java.awt.color.CMMException;
import java.awt.color.ColorSpace;
import java.awt.color.ICC_ColorSpace;
import java.awt.color.ICC_Profile;
import java.awt.color.ProfileDataException;
import java.awt.geom.AffineTransform;
import java.awt.image.BufferedImage;
import java.awt.image.ColorConvertOp;
import java.awt.image.DataBuffer;
import java.awt.image.DirectColorModel;
import java.awt.image.SampleModel;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.time.Duration;
import java.util.Iterator;
import java.util.Optional;
import java.util.concurrent.Semaphore;
import java.util.concurrent.TimeUnit;

import javax.imageio.IIOImage;
import javax.imageio.ImageIO;
import javax.imageio.ImageReadParam;
import javax.imageio.ImageReader;
import javax.imageio.ImageTypeSpecifier;
import javax.imageio.ImageWriteParam;
import javax.imageio.ImageWriter;
import javax.imageio.plugins.jpeg.JPEGImageWriteParam;
import javax.imageio.stream.ImageInputStream;
import javax.imageio.stream.MemoryCacheImageOutputStream;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

import com.tungph7.learnpostgres.common.error.BadRequestException;
import com.tungph7.learnpostgres.common.error.BusinessException;
import com.tungph7.learnpostgres.common.error.ErrorCode;
import com.tungph7.learnpostgres.common.error.ServiceUnavailableException;

/**
 * Chuẩn hóa một ảnh tải lên thành JPEG an toàn để lưu và hiện trên web (NFR7, NFR13 của PCAR-52;
 * mục "Ảnh", phần Chuẩn hóa của plan).
 *
 * <ol>
 *   <li>Nhận ra JPEG và PNG theo các byte đầu ({@link ImageFormat}); mọi loại khác, kể cả WebP, bị
 *       từ chối.
 *   <li>Đọc cấu trúc của file, chưa giải mã gì, trước khi lấy chỗ xử lý. JPEG: loại SOF, số scan,
 *       số marker segment và bộ đệm hệ số ({@link JpegStructure}). PNG: số chunk trước IDAT đầu
 *       tiên ({@link PngStructure}).
 *   <li>Đọc rộng và cao từ header: tối đa {@value #MAX_PIXELS} điểm và cạnh dài {@value
 *       #MAX_LONG_SIDE} px.
 *   <li>Giải mã với source subsampling: ít nhất {@code floor(cạnh dài / 2048)}, và đủ để ảnh giải
 *       mã không quá 64 MB. Giải mã quá {@link #DECODE_DEADLINE} thì dừng. Reader PNG bỏ qua
 *       metadata, và chỉ nhận phần file tới hết dãy IDAT đầu tiên, rồi một IEND ({@link
 *       PngStructure#readerInput}).
 *   <li>Xoay theo Orientation của EXIF, đổi về sRGB theo ICC (kể cả JPEG CMYK), phủ nền trắng dưới
 *       phần trong suốt. Profile ICC hỏng của PNG, hay có multiProcessElements ({@link
 *       IccProfiles}), thì giữ màu; JPEG có profile như vậy đã bị bước 2 từ chối.
 *   <li>Thu nhỏ để cạnh dài ≤ {@value #TARGET_LONG_SIDE} px, rồi ghi JPEG chất lượng 0,82. Ảnh ra
 *       là ảnh mới: không EXIF, GPS, XMP, ICC hay comment nào của file vào đi theo.
 * </ol>
 *
 * <p>Tối đa {@value #MAX_CONCURRENT} ảnh xử lý cùng lúc, để api không hết bộ nhớ (container 768
 * MB). Request khác chờ tối đa 30 giây rồi nhận 503 {@code IMAGE_STORAGE_UNAVAILABLE}. Reader chỉ
 * được lấy sau khi có chỗ, nên file bị bước 1 và 2 từ chối không tới reader nào.
 */
@Service
public class ImageNormalizer {

  static final long MAX_PIXELS = 50_000_000L;

  private static final long PIXELS_PER_MEGAPIXEL = 1_000_000L;

  static final int MAX_LONG_SIDE = 10_000;
  static final int TARGET_LONG_SIDE = 2048;

  /** Ảnh giải mã tối đa 64 MB, 64 × 2²⁰ byte (bước 4 của plan, Medium 2 của reviewer). */
  static final long MAX_DECODED_BYTES = 64L * 1024 * 1024;

  /** Số byte mỗi điểm khi reader không nói kiểu ảnh của nó: như PNG RGBA 16 bit. */
  static final int UNKNOWN_BYTES_PER_PIXEL = 8;

  static final float JPEG_QUALITY = 0.82f;
  static final int MAX_CONCURRENT = 2;
  static final Duration MAX_WAIT = Duration.ofSeconds(30);

  /**
   * Giải mã quá hạn này thì dừng, và ảnh là {@code IMAGE_UNREADABLE}: gấp đôi 5 giây của NFR7, nên
   * một ảnh thường trên VPS chậm vẫn qua, và một ảnh xấu giữ chỗ của nó không quá khoảng 10 giây.
   */
  static final Duration DECODE_DEADLINE = Duration.ofSeconds(10);

  private static final Logger log = LoggerFactory.getLogger(ImageNormalizer.class);

  private static final int RGB_MASK_RED = 0xFF0000;
  private static final int RGB_MASK_GREEN = 0x00FF00;
  private static final int RGB_MASK_BLUE = 0x0000FF;
  private static final int RGB_BITS = 24;

  private final Semaphore slots;
  private final Duration maxWait;
  private final Duration decodeDeadline;

  /** Bản của Spring: {@value #MAX_CONCURRENT} chỗ, chờ tối đa 30 giây, giải mã tối đa 10 giây. */
  public ImageNormalizer() {
    this(new Semaphore(MAX_CONCURRENT, true), MAX_WAIT, DECODE_DEADLINE);
  }

  ImageNormalizer(Semaphore slots, Duration maxWait, Duration decodeDeadline) {
    // Jar của Spring Boot nạp plugin bằng class loader riêng, nên ImageIO không tự thấy các reader
    // của TwelveMonkeys: quét lại một lần lúc khởi động, với class loader của app.
    ImageIO.scanForPlugins();
    this.slots = slots;
    this.maxWait = maxWait;
    this.decodeDeadline = decodeDeadline;
  }

  /**
   * @param bytes các byte của file tải lên, tối đa 10 MB (multipart của API tải lên)
   * @return bản JPEG chuẩn hóa
   * @throws BadRequestException {@code IMAGE_TYPE_UNSUPPORTED}, {@code IMAGE_DIMENSIONS_TOO_LARGE}
   *     hay {@code IMAGE_UNREADABLE}
   * @throws ServiceUnavailableException {@code IMAGE_STORAGE_UNAVAILABLE} khi chờ quá lâu để tới
   *     lượt xử lý
   */
  public NormalizedImage normalize(byte[] bytes) {
    ImageFormat format =
        ImageFormat.detect(bytes)
            .orElseThrow(
                () ->
                    new BadRequestException(
                        ErrorCode.IMAGE_TYPE_UNSUPPORTED, "The file is not a JPEG or PNG image."));
    // Bước 2 của plan: chưa giải mã gì, nên file bị từ chối không phải chờ tới lượt.
    if (format == ImageFormat.JPEG) {
      JpegStructure.check(bytes);
    } else {
      PngStructure.check(bytes);
    }
    acquireSlot();
    try {
      return normalizeChecked(format, bytes);
    } finally {
      slots.release();
    }
  }

  /**
   * Bước 3 tới 6, cho một file đã qua bước 1 và 2, khi đã có chỗ xử lý. {@code
   * ImageNormalizerMemoryTest} gọi thẳng hàm này để thử lớp chặn sau bước 2, như {@code
   * ignoreMetadata} của reader PNG, với file mà bước 2 từ chối.
   */
  NormalizedImage normalizeChecked(ImageFormat format, byte[] bytes) {
    BufferedImage image = uprightSrgb(format, bytes, decodeDeadline);
    return new NormalizedImage(
        encode(image), image.getWidth(), image.getHeight(), NormalizedImage.JPEG);
  }

  /** Ảnh đứng thẳng, sRGB, nền trắng, đã thu nhỏ. Ảnh giải mã chỉ sống trong hàm này. */
  private static BufferedImage uprightSrgb(ImageFormat format, byte[] bytes, Duration deadline) {
    BufferedImage decoded = decode(format, bytes, deadline);
    Orientation orientation =
        ImageChunks.exif(format, bytes).map(Orientation::fromTiff).orElse(Orientation.NORMAL);
    BufferedImage upright = render(decoded, orientation);
    if (format != ImageFormat.PNG) {
      return upright;
    }
    // Profile có multiProcessElements, hay có bảng tag không đọc được, thì giữ màu như không có
    // profile: LCMS không dừng được giữa chừng, và toSrgb chạy ngoài hạn giờ giải mã (PCAR-97).
    return ImageChunks.pngIccProfile(bytes)
        .filter(p -> IccProfiles.tagTable(p) == IccProfiles.TagTable.ORDINARY)
        .map(p -> toSrgb(upright, p))
        .orElse(upright);
  }

  /**
   * Bước lấy mẫu của source subsampling: nhỏ nhất, không nhỏ hơn {@code floor(cạnh dài / 2048)} và
   * 1, mà ảnh giải mã không quá {@link #MAX_DECODED_BYTES}. Ảnh 8 bit tới 4 band giữ {@code
   * floor(cạnh dài / 2048)}; PNG 16 bit được lấy mẫu thêm khi cần. Không ảnh nào bị từ chối ở đây.
   */
  static int subsampling(int width, int height, int bytesPerPixel) {
    int step = Math.max(1, Math.max(width, height) / TARGET_LONG_SIDE);
    while ((long) Math.ceilDiv(width, step) * Math.ceilDiv(height, step) * bytesPerPixel
        > MAX_DECODED_BYTES) {
      step++;
    }
    return step;
  }

  /**
   * @return số band nhân số byte của kiểu dữ liệu của {@code rawType}, hay {@value
   *     #UNKNOWN_BYTES_PER_PIXEL} khi reader không nói kiểu ảnh
   */
  static int bytesPerPixel(ImageTypeSpecifier rawType) {
    if (rawType == null) {
      return UNKNOWN_BYTES_PER_PIXEL;
    }
    SampleModel model = rawType.getSampleModel();
    return model.getNumBands() * DataBuffer.getDataTypeSize(model.getDataType()) / Byte.SIZE;
  }

  private void acquireSlot() {
    boolean acquired;
    try {
      acquired = slots.tryAcquire(maxWait.toMillis(), TimeUnit.MILLISECONDS);
    } catch (InterruptedException e) {
      Thread.currentThread().interrupt();
      throw new ServiceUnavailableException(
          ErrorCode.IMAGE_STORAGE_UNAVAILABLE,
          "Interrupted while waiting to process the image.",
          e);
    }
    if (!acquired) {
      throw new ServiceUnavailableException(
          ErrorCode.IMAGE_STORAGE_UNAVAILABLE, "Too many images are being processed; retry later.");
    }
  }

  /**
   * Đọc kích thước từ header, kiểm giới hạn, rồi mới giải mã các điểm ảnh, thu nhỏ khi đọc, trong
   * hạn {@code deadline}.
   */
  private static BufferedImage decode(ImageFormat format, byte[] bytes, Duration deadline) {
    ImageReader reader = readerOf(format);
    try (ImageInputStream input = readerInput(format, bytes)) {
      // ignoreMetadata: reader PNG bỏ qua zTXt và iTXt, mà không có cờ này nó giải nén mỗi chunk
      // tới 256 KiB và giữ trong metadata, trước lần gọi lại đầu tiên (High của security vòng 3
      // trên PR #63). Lớp thứ hai, sau giới hạn chunk của PngStructure. Reader JPEG không đổi kết
      // quả: TwelveMonkeys tự đọc segment của nó.
      reader.setInput(input, false, true);
      int width = reader.getWidth(0);
      int height = reader.getHeight(0);
      requireAcceptableSize(width, height);
      ImageReadParam param = reader.getDefaultReadParam();
      int step = subsampling(width, height, bytesPerPixel(reader.getRawImageType(0)));
      param.setSourceSubsampling(step, step, 0, 0);
      DecodeDeadline watch = DecodeDeadline.watch(reader, deadline);
      try {
        BufferedImage image = reader.read(0, param);
        if (!watch.expired()) {
          return image;
        }
      } catch (IOException | RuntimeException e) {
        if (!watch.expired()) {
          throw e;
        }
      }
      // Ảnh dở dang của reader đã bị abort không được dùng. Log không có byte nào của ảnh.
      log.warn(
          "Stopped decoding a {} image of {} x {} px after {} ms: over the {} s deadline",
          format,
          width,
          height,
          watch.elapsed().toMillis(),
          deadline.toSeconds());
      throw new BadRequestException(
          ErrorCode.IMAGE_UNREADABLE, "Decoding the image took longer than the deadline.");
    } catch (BusinessException e) {
      throw e;
    } catch (IOException | RuntimeException e) {
      // Decoder của file hỏng ném đủ loại lỗi (IIOException, IndexOutOfBounds, IllegalArgument,
      // CMMException...): mọi lỗi đó là file không đọc được, không phải lỗi của api.
      throw new BadRequestException(
          ErrorCode.IMAGE_UNREADABLE, "The image could not be decoded.", e);
    } finally {
      reader.dispose();
    }
  }

  /**
   * Reader PNG chỉ nhận phần file tới hết dãy IDAT đầu tiên, rồi một IEND ({@link
   * PngStructure#readerInput}): chunk sau đó không tới reader nào, nên PNG bảng màu không giữ chúng
   * trên heap (PCAR-97). EXIF và {@code iCCP} vẫn đọc từ cả file ({@link ImageChunks}).
   */
  private static ImageInputStream readerInput(ImageFormat format, byte[] bytes) {
    return format == ImageFormat.PNG
        ? PngStructure.readerInput(bytes)
        : new ByteArrayImageInputStream(bytes);
  }

  private static ImageReader readerOf(ImageFormat format) {
    Iterator<ImageReader> readers = ImageIO.getImageReadersByFormatName(format.imageIoName());
    if (!readers.hasNext()) {
      throw new IllegalStateException("No ImageIO reader for " + format);
    }
    return readers.next();
  }

  private static void requireAcceptableSize(int width, int height) {
    if (width < 1 || height < 1) {
      throw new BadRequestException(
          ErrorCode.IMAGE_UNREADABLE, "The image header gives no width or height.");
    }
    if (Math.max(width, height) > MAX_LONG_SIDE || (long) width * height > MAX_PIXELS) {
      throw new BadRequestException(
          ErrorCode.IMAGE_DIMENSIONS_TOO_LARGE,
          "The image is "
              + width
              + " x "
              + height
              + " px: the most is "
              + MAX_PIXELS / PIXELS_PER_MEGAPIXEL
              + " megapixels and "
              + MAX_LONG_SIDE
              + " px on the long side.");
    }
  }

  /**
   * Vẽ ảnh giải mã lên nền trắng, đứng thẳng, cạnh dài tối đa {@value #TARGET_LONG_SIDE} px: một
   * lần vẽ làm cả ba việc, nên chỉ cấp thêm đúng ảnh ra.
   */
  private static BufferedImage render(BufferedImage decoded, Orientation orientation) {
    int width = orientation.swapsSides() ? decoded.getHeight() : decoded.getWidth();
    int height = orientation.swapsSides() ? decoded.getWidth() : decoded.getHeight();
    double scale = Math.min(1.0, (double) TARGET_LONG_SIDE / Math.max(width, height));
    int outWidth = Math.max(1, (int) Math.round(width * scale));
    int outHeight = Math.max(1, (int) Math.round(height * scale));

    BufferedImage out = new BufferedImage(outWidth, outHeight, BufferedImage.TYPE_INT_RGB);
    Graphics2D graphics = out.createGraphics();
    try {
      graphics.setColor(Color.WHITE);
      graphics.fillRect(0, 0, outWidth, outHeight);
      graphics.setRenderingHint(
          RenderingHints.KEY_INTERPOLATION, RenderingHints.VALUE_INTERPOLATION_BILINEAR);
      graphics.setRenderingHint(RenderingHints.KEY_RENDERING, RenderingHints.VALUE_RENDER_QUALITY);
      AffineTransform transform =
          AffineTransform.getScaleInstance((double) outWidth / width, (double) outHeight / height);
      transform.concatenate(orientation.toUpright(decoded.getWidth(), decoded.getHeight()));
      graphics.drawImage(decoded, transform, null);
    } finally {
      graphics.dispose();
    }
    return out;
  }

  /**
   * Đổi ảnh từ không gian của profile ICC của PNG sang sRGB. Reader JPEG của TwelveMonkeys đã đổi
   * khi giải mã; reader PNG của JDK bỏ qua chunk {@code iCCP}.
   *
   * @return ảnh sRGB, hay chính {@code image} khi profile không phải RGB, không đọc được, hay LCMS
   *     không đổi được theo nó (như profile không có tag nào, hay lớp DeviceLink): profile hỏng thì
   *     giữ màu, không thành lỗi 500
   */
  private static BufferedImage toSrgb(BufferedImage image, byte[] profileData) {
    Optional<ICC_Profile> profile = iccProfile(profileData);
    try {
      if (profile.isEmpty() || profile.get().getColorSpaceType() != ColorSpace.TYPE_RGB) {
        return image;
      }
      DirectColorModel model =
          new DirectColorModel(
              new ICC_ColorSpace(profile.get()),
              RGB_BITS,
              RGB_MASK_RED,
              RGB_MASK_GREEN,
              RGB_MASK_BLUE,
              0,
              false,
              image.getRaster().getTransferType());
      BufferedImage tagged = new BufferedImage(model, image.getRaster(), false, null);
      BufferedImage srgb =
          new BufferedImage(image.getWidth(), image.getHeight(), BufferedImage.TYPE_INT_RGB);
      new ColorConvertOp(null).filter(tagged, srgb);
      return srgb;
    } catch (CMMException | ProfileDataException | IllegalArgumentException e) {
      return image;
    }
  }

  private static Optional<ICC_Profile> iccProfile(byte[] data) {
    try {
      return Optional.of(ICC_Profile.getInstance(data));
    } catch (IllegalArgumentException e) {
      // Java chỉ kiểm một profile bằng cách đọc nó: profile hỏng thì giữ màu như sRGB.
      return Optional.empty();
    }
  }

  private static byte[] encode(BufferedImage image) {
    ImageWriter writer = ImageIO.getImageWritersByFormatName("jpeg").next();
    ByteArrayOutputStream out = new ByteArrayOutputStream();
    try (MemoryCacheImageOutputStream output = new MemoryCacheImageOutputStream(out)) {
      writer.setOutput(output);
      ImageWriteParam param = writer.getDefaultWriteParam();
      param.setCompressionMode(ImageWriteParam.MODE_EXPLICIT);
      param.setCompressionQuality(JPEG_QUALITY);
      if (param instanceof JPEGImageWriteParam jpeg) {
        jpeg.setOptimizeHuffmanTables(true);
      }
      // Không metadata: writer chỉ ghi APP0 của JFIF, bảng lượng tử và Huffman.
      writer.write(null, new IIOImage(image, null, null), param);
    } catch (IOException e) {
      throw new IllegalStateException("Could not write the normalized JPEG", e);
    } finally {
      writer.dispose();
    }
    return out.toByteArray();
  }
}
