package com.tungph7.learnpostgres.feature.media.service;

import java.awt.image.BufferedImage;
import java.time.Duration;

import javax.imageio.ImageReader;
import javax.imageio.event.IIOReadProgressListener;
import javax.imageio.event.IIOReadUpdateListener;

/**
 * Hạn giờ của một lần giải mã (mục "Ảnh", phần Chuẩn hóa của plan PCAR-52, bước 4): lớp chặn thứ
 * hai, sau giới hạn số scan của {@link JpegStructure}.
 *
 * <p>Khi đã quá hạn, lần gọi lại kế tiếp của reader gọi {@link ImageReader#abort()} trên chính
 * thread giải mã. Reader JPEG của JDK, mà TwelveMonkeys dùng, ném {@code IllegalStateException} khi
 * {@code abort()} đến từ một thread khác trong lúc nó đang đọc, nên không dùng thread hẹn giờ.
 * Reader JPEG và PNG gọi lại mỗi hàng ảnh và dừng khi được abort. Một reader không dừng được thì
 * hạn giờ chỉ bảo ảnh dở dang không được dùng: vì vậy api không nhận WebP, mà reader của
 * TwelveMonkeys không dừng giữa chừng.
 */
final class DecodeDeadline implements IIOReadProgressListener, IIOReadUpdateListener {

  private final ImageReader reader;
  private final long start;
  private final long limit;
  private boolean expired;

  private DecodeDeadline(ImageReader reader, Duration limit) {
    this.reader = reader;
    this.start = System.nanoTime();
    this.limit = limit.toNanos();
  }

  /** Bắt đầu đếm từ bây giờ, và nghe các lần gọi lại của {@code reader}. */
  static DecodeDeadline watch(ImageReader reader, Duration limit) {
    DecodeDeadline deadline = new DecodeDeadline(reader, limit);
    reader.addIIOReadProgressListener(deadline);
    reader.addIIOReadUpdateListener(deadline);
    return deadline;
  }

  /**
   * @return {@code true} khi reader đã được abort vì quá hạn: ảnh nó trả về là ảnh dở dang
   */
  boolean expired() {
    return expired;
  }

  Duration elapsed() {
    return Duration.ofNanos(System.nanoTime() - start);
  }

  private void check() {
    if (!expired && System.nanoTime() - start >= limit) {
      expired = true;
      reader.abort();
    }
  }

  @Override
  public void sequenceStarted(ImageReader source, int minIndex) {
    check();
  }

  @Override
  public void sequenceComplete(ImageReader source) {
    check();
  }

  @Override
  public void imageStarted(ImageReader source, int imageIndex) {
    check();
  }

  @Override
  public void imageProgress(ImageReader source, float percentageDone) {
    check();
  }

  @Override
  public void imageComplete(ImageReader source) {
    check();
  }

  @Override
  public void thumbnailStarted(ImageReader source, int imageIndex, int thumbnailIndex) {
    check();
  }

  @Override
  public void thumbnailProgress(ImageReader source, float percentageDone) {
    check();
  }

  @Override
  public void thumbnailComplete(ImageReader source) {
    check();
  }

  @Override
  public void readAborted(ImageReader source) {
    check();
  }

  @Override
  public void passStarted(
      ImageReader source,
      BufferedImage theImage,
      int pass,
      int minPass,
      int maxPass,
      int minX,
      int minY,
      int periodX,
      int periodY,
      int[] bands) {
    check();
  }

  @Override
  public void imageUpdate(
      ImageReader source,
      BufferedImage theImage,
      int minX,
      int minY,
      int width,
      int height,
      int periodX,
      int periodY,
      int[] bands) {
    check();
  }

  @Override
  public void passComplete(ImageReader source, BufferedImage theImage) {
    check();
  }

  @Override
  public void thumbnailPassStarted(
      ImageReader source,
      BufferedImage theThumbnail,
      int pass,
      int minPass,
      int maxPass,
      int minX,
      int minY,
      int periodX,
      int periodY,
      int[] bands) {
    check();
  }

  @Override
  public void thumbnailUpdate(
      ImageReader source,
      BufferedImage theThumbnail,
      int minX,
      int minY,
      int width,
      int height,
      int periodX,
      int periodY,
      int[] bands) {
    check();
  }

  @Override
  public void thumbnailPassComplete(ImageReader source, BufferedImage theThumbnail) {
    check();
  }
}
