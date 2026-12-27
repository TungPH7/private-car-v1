package com.tungph7.learnpostgres.feature.fleet.service;

import java.time.Clock;
import java.time.Duration;
import java.util.List;
import java.util.UUID;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionOperations;

import com.tungph7.learnpostgres.feature.fleet.repository.DriverPhotoRepository;

/**
 * Mỗi giờ xóa ảnh chân dung tải lên quá 24 giờ mà chưa thuộc về tài xế nào, như khi đóng form mà
 * không lưu (NFR13 của PCAR-154). Ảnh bị thay hay gỡ không chờ việc này: lần lưu tự xóa nó.
 *
 * <p>Mỗi ảnh được xóa trong transaction riêng, và điều kiện được kiểm lại lúc xóa. Một lần lưu gắn
 * ảnh đúng lúc đó thì khóa ngoại {@code ON DELETE RESTRICT} giữ ảnh, và việc dọn đi tiếp. Hai bản
 * api cùng chạy lúc deployer chuyển bản thì bản sau xóa 0 dòng.
 *
 * <p>Lịch và công tắc là của việc dọn ảnh chung, {@code app.media.cleanup}; profile test tắt nó.
 */
@Component
@ConditionalOnProperty(prefix = "app.media.cleanup", name = "enabled", havingValue = "true")
class DriverPhotoCleanupJob {

  /** Ảnh chưa gắn cũ hơn chừng này thì bị xóa. */
  static final Duration UNATTACHED_FOR = Duration.ofHours(24);

  /** Số ảnh tối đa mỗi lần chạy; phần còn lại chờ lần sau. */
  static final int PHOTOS_PER_RUN = 500;

  private static final Logger log = LoggerFactory.getLogger(DriverPhotoCleanupJob.class);

  private final DriverPhotoRepository repository;
  private final TransactionOperations transactions;
  private final Clock clock;

  DriverPhotoCleanupJob(
      DriverPhotoRepository repository, TransactionOperations transactions, Clock clock) {
    this.repository = repository;
    this.transactions = transactions;
    this.clock = clock;
  }

  /** Lần chạy theo lịch: {@code app.media.cleanup.cron}, mỗi giờ. */
  @Scheduled(cron = "${app.media.cleanup.cron}")
  public void run() {
    cleanUp();
  }

  /**
   * @return số ảnh đã xóa
   */
  int cleanUp() {
    List<UUID> ids =
        transactions.execute(
            status ->
                repository.findUnattachedCreatedBefore(
                    clock.instant().minus(UNATTACHED_FOR), PHOTOS_PER_RUN));
    int deleted = 0;
    for (UUID id : ids) {
      if (delete(id)) {
        deleted++;
      }
    }
    log.info("Driver photo cleanup: deleted {} photos that no driver uses", deleted);
    return deleted;
  }

  private boolean delete(UUID id) {
    try {
      return Boolean.TRUE.equals(transactions.execute(status -> repository.deleteIfUnattached(id)));
    } catch (DataIntegrityViolationException e) {
      log.info("Driver photo {} was kept: a driver was just saved with it", id);
      return false;
    }
  }
}
