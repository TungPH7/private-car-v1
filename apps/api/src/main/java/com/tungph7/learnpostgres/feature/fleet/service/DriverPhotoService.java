package com.tungph7.learnpostgres.feature.fleet.service;

import java.util.Objects;
import java.util.Optional;
import java.util.UUID;
import java.util.function.Function;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionOperations;

import com.tungph7.learnpostgres.common.error.BadRequestException;
import com.tungph7.learnpostgres.common.error.ErrorCode;
import com.tungph7.learnpostgres.common.error.NotFoundException;
import com.tungph7.learnpostgres.common.error.ServiceUnavailableException;
import com.tungph7.learnpostgres.feature.fleet.domain.DriverPhotoFile;
import com.tungph7.learnpostgres.feature.fleet.dto.UploadedDriverPhotoResponse;
import com.tungph7.learnpostgres.feature.fleet.repository.DriverPhotoRepository;
import com.tungph7.learnpostgres.feature.media.service.ImageNormalizer;
import com.tungph7.learnpostgres.infrastructure.media.MediaKeys;

/**
 * Tải lên và đọc ảnh chân dung của tài xế (ADR-0011; mục "Ảnh chân dung" của plan PCAR-154).
 *
 * <p>Tải lên: cùng luật và cùng mã lỗi như ảnh của tuyến ({@link ImageNormalizer}), rồi cắt và nén
 * hai cỡ trong chính lượt xử lý đó. Chỉ bước ghi dòng chạy trong transaction: một ảnh đang xử lý
 * không giữ kết nối nào của pool.
 */
@Service
public class DriverPhotoService {

  private static final Logger log = LoggerFactory.getLogger(DriverPhotoService.class);

  private final ImageNormalizer normalizer;
  private final DriverPhotoRenderer renderer;
  private final DriverPhotoRepository repository;
  private final TransactionOperations transactions;

  DriverPhotoService(
      ImageNormalizer normalizer,
      DriverPhotoRenderer renderer,
      DriverPhotoRepository repository,
      TransactionOperations transactions) {
    this.normalizer = normalizer;
    this.renderer = renderer;
    this.repository = repository;
    this.transactions = transactions;
  }

  /**
   * @param uploadedBy tài khoản của access token
   * @param file các byte của file tải lên, tối đa 10 MB (multipart)
   * @return ảnh đã lưu, chưa thuộc về tài xế nào
   * @throws BadRequestException {@code IMAGE_TYPE_UNSUPPORTED}, {@code IMAGE_DIMENSIONS_TOO_LARGE}
   *     hay {@code IMAGE_UNREADABLE}, và không gì được lưu
   * @throws ServiceUnavailableException {@code IMAGE_STORAGE_UNAVAILABLE} khi chờ quá lâu để tới
   *     lượt xử lý, và không gì được lưu
   */
  public UploadedDriverPhotoResponse upload(UUID uploadedBy, byte[] file) {
    DriverPhotoRenderer.Rendered photo = normalizer.normalize(file, renderer::render);
    String key = MediaKeys.newKey();
    UUID id =
        Objects.requireNonNull(
            transactions.execute(
                status ->
                    repository.insert(
                        key, photo.large(), photo.small(), photo.width(), photo.height())));
    // Không ghi key: key là một phần của link. Id đủ để tìm dòng.
    log.info(
        "Driver photo {} uploaded by {}: {} x {} px, {} and {} bytes",
        id,
        uploadedBy,
        photo.width(),
        photo.height(),
        photo.large().length,
        photo.small().length);
    return new UploadedDriverPhotoResponse(id, key, photo.width(), photo.height());
  }

  /**
   * Ảnh cho mọi người đọc: chỉ của tài xế đang hiện và còn đồng ý (NFR9).
   *
   * @param file tên file trong đường dẫn, chưa kiểm
   * @throws NotFoundException {@code RESOURCE_NOT_FOUND} ở mọi trường hợp khác, cùng một câu
   */
  @Transactional(readOnly = true)
  public byte[] readPublic(String file) {
    return read(file, repository::findPublic);
  }

  /**
   * Ảnh cho admin: cả ảnh của tài xế đang ẩn và ảnh chưa gắn.
   *
   * @param file tên file trong đường dẫn, chưa kiểm
   * @throws NotFoundException {@code RESOURCE_NOT_FOUND} khi tên sai dạng hay không có ảnh đó
   */
  @Transactional(readOnly = true)
  public byte[] readAny(String file) {
    return read(file, repository::find);
  }

  /** Không nhắc lại tên nhận được, và không nói vì sao không có ảnh. */
  private static byte[] read(String file, Function<DriverPhotoFile, Optional<byte[]>> query) {
    return DriverPhotoFile.parse(file)
        .flatMap(query)
        .orElseThrow(
            () ->
                new NotFoundException(
                    ErrorCode.RESOURCE_NOT_FOUND, "No driver photo has this name."));
  }
}
