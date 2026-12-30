package com.tungph7.learnpostgres.feature.media.service;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import java.util.concurrent.TimeUnit;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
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

  /** Lỗi ở ô ảnh khi ảnh được chọn không gắn được: admin báo chọn lại ảnh. */
  public static final String NOT_ATTACHABLE =
      "must be an image just uploaded, or the current image; choose the image again";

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
            transactions.execute(
                status ->
                    repository.insertUnattached(
                        key,
                        image.contentType(),
                        image.width(),
                        image.height(),
                        image.bytes().length,
                        uploadedBy)));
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

  /**
   * Đổi ảnh của một tuyến hay địa điểm, trong transaction lưu của nó (NFR17; mục "Ảnh" của plan,
   * phần Gắn và thôi dùng): gắn ảnh được chọn, rồi cho ảnh cũ thôi dùng. Transaction rollback thì
   * cả hai không còn: ảnh mới lại là ảnh chưa gắn, ảnh cũ vẫn đang dùng. Object của ảnh cũ chỉ bị
   * xóa bởi việc dọn, sau khi transaction đã commit, nên không lần lưu lỗi nào làm mất ảnh đang
   * hiện.
   *
   * <p>Chỉ nhận ảnh chưa gắn, hay ảnh đang là {@code current}: ảnh đã gắn ở chỗ khác, đã thôi dùng
   * hay đã bị dọn bị từ chối, và việc dọn không bao giờ xóa một ảnh đang hiện.
   *
   * @param current ảnh đang gắn; {@code null}: chưa có ảnh
   * @param chosen ảnh của lần lưu; {@code null}: bỏ ảnh
   * @param field tên của ô ảnh trong request, như {@code imageId} hay {@code coverImageId}
   * @param savedBy tài khoản đang lưu
   * @throws BadRequestException {@code VALIDATION_FAILED} ở {@code field} khi không gắn được {@code
   *     chosen}; không ảnh nào đổi
   */
  @Transactional(propagation = Propagation.MANDATORY)
  public void replace(UUID current, UUID chosen, String field, UUID savedBy) {
    if (Objects.equals(current, chosen)) {
      return;
    }
    if (chosen != null) {
      if (!repository.attach(chosen, savedBy)) {
        throw notAttachable(field, chosen);
      }
      log.info("Image {} attached by {}", chosen, savedBy);
    }
    if (current != null) {
      repository.retire(current, savedBy);
      log.info("Image {} retired by {}", current, savedBy);
    }
  }

  /** Cùng hình {@code errors[]} với lỗi Bean Validation của {@code GlobalExceptionHandler}. */
  private static BadRequestException notAttachable(String field, UUID chosen) {
    Map<String, Object> error = new LinkedHashMap<>();
    error.put("field", field);
    error.put("rejectedValue", chosen.toString());
    error.put("message", NOT_ATTACHABLE);
    var exception =
        new BadRequestException(ErrorCode.VALIDATION_FAILED, "Validation failed for 1 field(s).");
    exception.putProperty("errors", List.of(error));
    return exception;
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
