package com.tungph7.learnpostgres.feature.media.service;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.function.Supplier;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionOperations;

import com.tungph7.learnpostgres.feature.media.repository.ImageRepository;
import com.tungph7.learnpostgres.infrastructure.media.MediaStorage;
import com.tungph7.learnpostgres.infrastructure.media.MediaStorageException;
import com.tungph7.learnpostgres.infrastructure.media.StoredMedia;

/**
 * Dọn ảnh không còn dùng trên nơi lưu của môi trường, mỗi giờ (NFR17, NFR20; mục "Ảnh" của
 * docs/specs/PCAR-52/plan.md, phần Dọn).
 *
 * <ol>
 *   <li>Ảnh chưa gắn quá 24 giờ, như ảnh tải lên rồi đóng form: xóa dòng, rồi xóa object.
 *   <li>Ảnh thôi dùng quá 30 ngày: xóa dòng, rồi xóa object.
 *   <li>Chỉ với nơi lưu của riêng một database, tức bucket S3 của môi trường ({@link
 *       MediaStorage#isDedicatedToOneDatabase()}): object không có dòng nào và cũ hơn 24 giờ, như
 *       object còn lại khi lần xóa trước lỗi giữa chừng. Thư mục ở máy không quét bước này, vì các
 *       lane có thể dùng chung một thư mục.
 * </ol>
 *
 * <p>Không ảnh đang dùng nào bị xóa:
 *
 * <ul>
 *   <li>Mỗi dòng được xóa trong transaction riêng, và điều kiện được kiểm lại lúc xóa: ảnh được gắn
 *       sau lần tìm thì không còn khớp, và không bị xóa.
 *   <li>Khóa ngoại {@code ON DELETE RESTRICT} của {@code routes.cover_image_id} và {@code
 *       places.image_id} chặn xóa dòng của ảnh còn được trỏ tới, kể cả khi {@code retired_at} bị
 *       đặt nhầm. Dòng và object ở lại, log WARN ghi id, và việc dọn đi tiếp với ảnh khác.
 *   <li>Dòng trước, object sau: object chỉ bị xóa khi dòng đã xóa xong. Object không xóa được thì
 *       thành object không có dòng, và bước 3 xóa nó ở lần sau.
 *   <li>Bước 3 không xóa gì khi bảng {@code app.images} trống: api đọc nhầm một database trống thì
 *       mọi object đều trông như không có dòng.
 * </ul>
 *
 * <p>Trong lúc deployer chuyển bản, hai bản api có thể cùng chạy việc dọn. Mọi lệnh xóa idempotent:
 * bản xóa dòng trước nhận key và xóa object; bản sau xóa 0 dòng và bỏ qua ảnh đó. Xóa object không
 * có là không làm gì.
 *
 * <p>Log ghi số dòng và số object đã xóa, và id của ảnh bị giữ lại; không bao giờ key hay byte ảnh:
 * ai biết key thì đọc được ảnh. Lỗi của database thì dừng lần chạy: {@code ErrorHandler} của
 * scheduler log ERROR, và lần sau chạy lại theo lịch. {@code app.media.cleanup.enabled} bật hay tắt
 * việc này; profile test tắt nó, để không lần chạy nền nào xóa dòng mà test đang dùng.
 */
@Component
@ConditionalOnProperty(prefix = "app.media.cleanup", name = "enabled", havingValue = "true")
class ImageCleanupJob {

  /** Ảnh chưa gắn, hay object không có dòng, cũ hơn chừng này thì bị dọn (NFR20). */
  static final Duration UNATTACHED_FOR = Duration.ofHours(24);

  /** Ảnh thôi dùng lâu hơn chừng này thì bị dọn (NFR20). */
  static final Duration RETIRED_FOR = Duration.ofDays(30);

  /** Số dòng tối đa mỗi loại mỗi lần chạy; phần còn lại chờ lần sau. */
  static final int ROWS_PER_RUN = 500;

  private static final Logger log = LoggerFactory.getLogger(ImageCleanupJob.class);

  private final ImageRepository repository;
  private final MediaStorage storage;
  private final TransactionOperations transactions;
  private final Clock clock;

  ImageCleanupJob(
      ImageRepository repository,
      MediaStorage storage,
      TransactionOperations transactions,
      Clock clock) {
    this.repository = repository;
    this.storage = storage;
    this.transactions = transactions;
    this.clock = clock;
  }

  /**
   * Kết quả của một lần dọn.
   *
   * @param unattachedRows số dòng của ảnh chưa gắn đã xóa
   * @param retiredRows số dòng của ảnh thôi dùng đã xóa
   * @param keptInUse số dòng mà khóa ngoại giữ lại, vì tuyến hay địa điểm còn trỏ tới ảnh
   * @param objects số object của các dòng đã xóa mà việc dọn đã xóa
   * @param orphanObjects số object không có dòng đã xóa
   * @param failedObjects số object không xóa được
   */
  record Report(
      int unattachedRows,
      int retiredRows,
      int keptInUse,
      int objects,
      int orphanObjects,
      int failedObjects) {}

  /** Lần chạy theo lịch: {@code app.media.cleanup.cron}, mỗi giờ. */
  @Scheduled(cron = "${app.media.cleanup.cron}")
  public void run() {
    cleanUp();
  }

  /** Một lần dọn đủ ba bước, rồi log kết quả. */
  Report cleanUp() {
    Instant now = clock.instant();
    Instant unattachedCutoff = now.minus(UNATTACHED_FOR);
    Instant retiredCutoff = now.minus(RETIRED_FOR);
    Counts counts = new Counts();

    counts.unattachedRows =
        deleteRowsThenObjects(
            inTransaction(
                () -> repository.findUnattachedCreatedBefore(unattachedCutoff, ROWS_PER_RUN)),
            id -> repository.deleteIfUnattachedCreatedBefore(id, unattachedCutoff),
            counts);
    counts.retiredRows =
        deleteRowsThenObjects(
            inTransaction(() -> repository.findRetiredBefore(retiredCutoff, ROWS_PER_RUN)),
            id -> repository.deleteIfRetiredBefore(id, retiredCutoff),
            counts);
    if (storage.isDedicatedToOneDatabase()) {
      deleteObjectsWithoutRow(unattachedCutoff, counts);
    }

    Report report = counts.report();
    log.info(
        "Image cleanup: deleted {} unattached and {} retired rows, kept {} still in use;"
            + " deleted {} of their objects and {} objects without a row, {} could not be deleted",
        report.unattachedRows(),
        report.retiredRows(),
        report.keptInUse(),
        report.objects(),
        report.orphanObjects(),
        report.failedObjects());
    return report;
  }

  /**
   * Xóa từng dòng trong transaction riêng, rồi object của nó.
   *
   * @param ids các ảnh tìm được
   * @param deleteRow xóa dòng khi nó vẫn khớp điều kiện; trả key của dòng đã xóa
   * @return số dòng đã xóa
   */
  private int deleteRowsThenObjects(
      List<UUID> ids, Function<UUID, Optional<String>> deleteRow, Counts counts) {
    int deletedRows = 0;
    for (UUID id : ids) {
      Optional<String> key;
      try {
        key = inTransaction(() -> deleteRow.apply(id));
      } catch (DataIntegrityViolationException e) {
        counts.keptInUse++;
        log.warn(
            "Image {} was kept: a route or a place still uses it, so its attached_at or"
                + " retired_at is wrong ({})",
            id,
            e.getMostSpecificCause().getMessage());
        continue;
      }
      // Rỗng: bản api khác vừa xóa dòng và lo object của nó, hay ảnh vừa được gắn.
      if (key.isPresent()) {
        deletedRows++;
        deleteObjectOfDeletedRow(id, key.get(), counts);
      }
    }
    return deletedRows;
  }

  private void deleteObjectOfDeletedRow(UUID id, String key, Counts counts) {
    try {
      storage.delete(key);
      counts.objects++;
    } catch (MediaStorageException e) {
      counts.failedObjects++;
      // Nguyên nhân, không phải e: thông điệp của e có key.
      log.warn(
          "Image {}: its row was deleted but its object could not be; with S3 a later run deletes"
              + " it as an object without a row",
          id,
          e.getCause());
    }
  }

  /** Bước 3: object cũ hơn {@code cutoff} mà không dòng nào có key của nó. */
  private void deleteObjectsWithoutRow(Instant cutoff, Counts counts) {
    List<String> oldKeys;
    try {
      oldKeys =
          storage.list("").stream()
              .filter(object -> object.lastModified().isBefore(cutoff))
              .map(StoredMedia::key)
              .toList();
    } catch (MediaStorageException e) {
      log.warn(
          "Image cleanup: the objects could not be listed, so no object without a row was deleted",
          e.getCause());
      return;
    }
    if (oldKeys.isEmpty()) {
      return;
    }
    Set<String> withRow = inTransaction(() -> repository.findStorageKeysAmong(oldKeys));
    List<String> withoutRow = oldKeys.stream().filter(key -> !withRow.contains(key)).toList();
    if (withoutRow.isEmpty()) {
      return;
    }
    if (!inTransaction(repository::existsAny)) {
      log.warn(
          "Image cleanup: {} objects older than 24 hours have no row, but app.images is empty, so"
              + " none was deleted: check that the api reads the database of its environment",
          withoutRow.size());
      return;
    }
    for (String key : withoutRow) {
      try {
        storage.delete(key);
        counts.orphanObjects++;
      } catch (MediaStorageException e) {
        counts.failedObjects++;
        log.warn("Image cleanup: an object without a row could not be deleted", e.getCause());
      }
    }
  }

  private <T> T inTransaction(Supplier<T> work) {
    return Objects.requireNonNull(transactions.execute(status -> work.get()));
  }

  /** Số đếm của một lần chạy, trước khi thành {@link Report}. */
  private static final class Counts {
    private int unattachedRows;
    private int retiredRows;
    private int keptInUse;
    private int objects;
    private int orphanObjects;
    private int failedObjects;

    Report report() {
      return new Report(
          unattachedRows, retiredRows, keptInUse, objects, orphanObjects, failedObjects);
    }
  }
}
