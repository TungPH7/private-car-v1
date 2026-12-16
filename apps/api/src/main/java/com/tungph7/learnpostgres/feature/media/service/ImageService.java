package com.tungph7.learnpostgres.feature.media.service;

import java.util.Objects;
import java.util.UUID;
import java.util.concurrent.TimeUnit;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionOperations;

import com.tungph7.learnpostgres.common.error.BadRequestException;
import com.tungph7.learnpostgres.common.error.ErrorCode;
import com.tungph7.learnpostgres.common.error.NotFoundException;
import com.tungph7.learnpostgres.common.error.ServiceUnavailableException;
import com.tungph7.learnpostgres.feature.media.dto.UploadedImageResponse;
import com.tungph7.learnpostgres.feature.media.repository.ImageRepository;
import com.tungph7.learnpostgres.infrastructure.media.MediaKeys;
import com.tungph7.learnpostgres.infrastructure.media.MediaStorage;
import com.tungph7.learnpostgres.infrastructure.media.MediaStorageException;

/**
 * Tải ảnh lên và đọc ảnh (API Contract "Ảnh" của docs/specs/PCAR-52/plan.md; NFR9, NFR13, NFR17).
 *
 * <p>Tải lên: chuẩn hóa ({@link ImageNormalizer}), đưa bản chuẩn hóa lên nơi lưu với một key mới,
 * rồi ghi một dòng {@code app.images} chưa gắn. Nơi lưu không nằm trong transaction của Postgres
 * (NFR17), nên thứ tự là nơi lưu trước, dòng sau, và chỉ bước ghi dòng chạy trong transaction: một
 * ảnh đang chuẩn hóa không giữ kết nối nào của pool. Nơi lưu lỗi thì không dòng nào được ghi. Ghi
 * dòng lỗi thì object đã lên là ảnh không được lưu, và việc dọn xóa nó (NFR20).
 *
 * <p>Đọc: kiểm key trước, rồi mới hỏi nơi lưu, nên key sai định dạng không bao giờ tới nơi lưu. Ảnh
 * chưa gắn hay đã thôi dùng vẫn đọc được: admin xem ảnh vừa tải lên qua cùng đường, và trang web
 * đang phục vụ không có ảnh vỡ trong 30 ngày giữ ảnh cũ.
 */
@Service
public class ImageService {

  private static final Logger log = LoggerFactory.getLogger(ImageService.class);

  private final ImageNormalizer normalizer;
  private final MediaStorage storage;
  private final ImageRepository repository;
  private final TransactionOperations transactions;

  public ImageService(
      ImageNormalizer normalizer,
      MediaStorage storage,
      ImageRepository repository,
      TransactionOperations transactions) {
    this.normalizer = normalizer;
    this.storage = storage;
    this.repository = repository;
    this.transactions = transactions;
  }

  /**
   * @param uploadedBy tài khoản của access token
   * @param file các byte của file tải lên, tối đa 10 MB (multipart)
   * @return ảnh đã lưu, chưa gắn vào đâu
   * @throws BadRequestException {@code IMAGE_TYPE_UNSUPPORTED}, {@code IMAGE_DIMENSIONS_TOO_LARGE}
   *     hay {@code IMAGE_UNREADABLE}, và không gì được lưu
   * @throws ServiceUnavailableException {@code IMAGE_STORAGE_UNAVAILABLE} khi nơi lưu lỗi, hay chờ
   *     quá lâu để tới lượt xử lý, và không dòng nào được ghi
   */
  public UploadedImageResponse upload(UUID uploadedBy, byte[] file) {
    long start = System.nanoTime();
    NormalizedImage image = normalizer.normalize(file);
    long normalized = System.nanoTime();
    String key = MediaKeys.newKey();
    put(key, image.bytes());
    long stored = System.nanoTime();
    UUID id =
        Objects.requireNonNull(
            transactions.execute(status -> repository.insertUnattached(key, image, uploadedBy)));
    // Không ghi key: ai biết key thì đọc được ảnh. Id đủ để tìm dòng. Hai thời gian cho biết phần
    // nào của NFR7 tốn giờ: chuẩn hóa, hay đưa lên nơi lưu.
    log.info(
        "Image {} uploaded by {}: {} x {} px, {} bytes; normalized in {} ms, stored in {} ms",
        id,
        uploadedBy,
        image.width(),
        image.height(),
        image.bytes().length,
        millis(normalized - start),
        millis(stored - normalized));
    return new UploadedImageResponse(id, key, image.width(), image.height());
  }

  private static long millis(long nanos) {
    return TimeUnit.NANOSECONDS.toMillis(nanos);
  }

  /**
   * @param key phần trước {@code .jpg} của đường dẫn, chưa kiểm
   * @return byte JPEG của ảnh
   * @throws NotFoundException {@code RESOURCE_NOT_FOUND} khi key sai định dạng, mà không hỏi nơi
   *     lưu, hay khi không có ảnh nào mang key đó
   * @throws ServiceUnavailableException {@code IMAGE_STORAGE_UNAVAILABLE} khi nơi lưu lỗi
   */
  public byte[] read(String key) {
    if (!MediaKeys.isValid(key)) {
      throw notFound();
    }
    try {
      return storage.get(key).orElseThrow(ImageService::notFound);
    } catch (MediaStorageException e) {
      throw new ServiceUnavailableException(
          ErrorCode.IMAGE_STORAGE_UNAVAILABLE, "The image storage could not be read.", e);
    }
  }

  private void put(String key, byte[] jpeg) {
    try {
      storage.put(key, jpeg);
    } catch (MediaStorageException e) {
      throw new ServiceUnavailableException(
          ErrorCode.IMAGE_STORAGE_UNAVAILABLE,
          "The image could not be stored; nothing was saved.",
          e);
    }
  }

  /** Không nhắc lại key nhận được: nó đến từ URL, và không nên vào log hay response nguyên văn. */
  private static NotFoundException notFound() {
    return new NotFoundException(ErrorCode.RESOURCE_NOT_FOUND, "No image has this key.");
  }
}
