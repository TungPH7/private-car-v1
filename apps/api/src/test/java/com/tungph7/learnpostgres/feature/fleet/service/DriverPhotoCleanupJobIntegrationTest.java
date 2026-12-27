package com.tungph7.learnpostgres.feature.fleet.service;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Clock;
import java.time.Duration;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.jdbc.test.autoconfigure.AutoConfigureTestDatabase;
import org.springframework.boot.jdbc.test.autoconfigure.JdbcTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

import com.tungph7.learnpostgres.AbstractContainerBaseTest;
import com.tungph7.learnpostgres.feature.fleet.repository.DriverPhotoRepository;

/**
 * Việc dọn ảnh chân dung trên Postgres thật (NFR13 của PCAR-154): ảnh tải lên quá 24 giờ mà chưa
 * gắn thì mất, ảnh đang dùng thì không bao giờ. Mỗi ảnh được xóa trong transaction riêng, nên dòng
 * thử được commit thật và xóa ở cuối mỗi test.
 */
@JdbcTest
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@Transactional(propagation = Propagation.NOT_SUPPORTED)
@Import(DriverPhotoRepository.class)
class DriverPhotoCleanupJobIntegrationTest extends AbstractContainerBaseTest {

  @Autowired JdbcClient jdbc;
  @Autowired DriverPhotoRepository repository;
  @Autowired PlatformTransactionManager transactionManager;

  private TransactionTemplate transactions;
  private DriverPhotoCleanupJob job;

  @BeforeEach
  void createJob() {
    transactions = new TransactionTemplate(transactionManager);
    job = new DriverPhotoCleanupJob(repository, transactions, Clock.systemUTC());
  }

  @AfterEach
  void removeRows() {
    transactions.executeWithoutResult(
        status -> {
          jdbc.sql("DELETE FROM app.drivers").update();
          jdbc.sql("DELETE FROM app.driver_photos").update();
        });
  }

  private UUID photo(String hexPair, Duration age) {
    return transactions.execute(
        status -> {
          UUID id =
              repository.insert(hexPair.repeat(16), new byte[] {1}, new byte[] {2}, 840, 1050);
          jdbc.sql(
                  "UPDATE app.driver_photos SET created_at = now() - make_interval(secs => ?)"
                      + " WHERE id = ?")
              .params(age.toSeconds(), id)
              .update();
          return id;
        });
  }

  private void insertHiddenDriver(UUID photoId, int position) {
    jdbc.sql("INSERT INTO app.drivers (first_name, photo_id, position) VALUES ('Demo', ?, ?)")
        .params(photoId, position)
        .update();
  }

  private List<UUID> photos() {
    return jdbc.sql("SELECT id FROM app.driver_photos ORDER BY photo_key").query(UUID.class).list();
  }

  @Test
  @DisplayName("Chỉ xóa ảnh chưa gắn quá 24 giờ; ảnh mới hơn và ảnh của tài xế đang ẩn ở lại")
  void cleanUp_deletesOnlyOldPhotosOfNobody() {
    UUID used = photo("0a", Duration.ofDays(400));
    UUID recent = photo("0b", Duration.ofHours(23));
    photo("0c", Duration.ofHours(25));
    photo("0d", Duration.ofDays(30));
    transactions.executeWithoutResult(status -> insertHiddenDriver(used, 1));

    int deleted = job.cleanUp();

    assertThat(deleted).isEqualTo(2);
    assertThat(photos()).containsExactly(used, recent);
  }

  @Test
  @DisplayName("Không có gì để dọn: không xóa gì, và chạy lại được")
  void cleanUp_withNothingToDelete_deletesNothing() {
    UUID recent = photo("0a", Duration.ofMinutes(1));

    assertThat(job.cleanUp()).isZero();
    assertThat(job.cleanUp()).isZero();
    assertThat(photos()).containsExactly(recent);
  }

  /**
   * Một lần lưu đang gắn ảnh cũ mà chưa commit: câu tìm chưa thấy nó, và lệnh xóa phải chờ khóa
   * dòng của khóa ngoại. Khi lần lưu commit, {@code RESTRICT} giữ ảnh, và ảnh khác vẫn được dọn.
   */
  @Test
  @DisplayName("Ảnh được gắn đúng lúc dọn thì ở lại, và không chặn việc dọn ảnh khác")
  void cleanUp_whileASaveAttachesAPhoto_keepsItAndDeletesTheOthers() throws Exception {
    UUID attaching = photo("0a", Duration.ofHours(30));
    photo("0b", Duration.ofHours(25));
    CountDownLatch attached = new CountDownLatch(1);
    CountDownLatch commit = new CountDownLatch(1);

    try (ExecutorService executor = Executors.newFixedThreadPool(2)) {
      Future<?> save =
          executor.submit(
              () ->
                  transactions.executeWithoutResult(
                      status -> {
                        insertHiddenDriver(attaching, 1);
                        attached.countDown();
                        await(commit);
                      }));
      await(attached);
      Future<Integer> cleaning = executor.submit(job::cleanUp);
      awaitADeleteWaitingForALock();
      commit.countDown();

      save.get(30, TimeUnit.SECONDS);
      assertThat(cleaning.get(30, TimeUnit.SECONDS)).isEqualTo(1);
    }

    assertThat(photos()).containsExactly(attaching);
  }

  private static void await(CountDownLatch latch) {
    try {
      assertThat(latch.await(30, TimeUnit.SECONDS)).isTrue();
    } catch (InterruptedException e) {
      Thread.currentThread().interrupt();
      throw new IllegalStateException(e);
    }
  }

  private void awaitADeleteWaitingForALock() throws InterruptedException {
    for (int i = 0; i < 300; i++) {
      long waiting =
          jdbc.sql(
                  "SELECT count(*) FROM pg_stat_activity WHERE wait_event_type = 'Lock'"
                      + " AND query LIKE 'DELETE FROM app.driver\\_photos%'")
              .query(Long.class)
              .single();
      if (waiting > 0) {
        return;
      }
      Thread.sleep(100);
    }
    throw new AssertionError("The cleanup never waited for the lock of the photo");
  }
}
