package com.tungph7.learnpostgres.feature.media.service;

import static org.assertj.core.api.Assertions.assertThat;

import java.nio.file.Path;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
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
import com.tungph7.learnpostgres.feature.media.repository.ImageRepository;
import com.tungph7.learnpostgres.infrastructure.media.LocalMediaStorage;
import com.tungph7.learnpostgres.infrastructure.media.MediaKeys;
import com.tungph7.learnpostgres.infrastructure.media.MediaStorage;
import com.tungph7.learnpostgres.infrastructure.media.S3MediaStorage;
import com.tungph7.learnpostgres.infrastructure.media.S3Mock;
import com.tungph7.learnpostgres.infrastructure.media.StoredMedia;

/**
 * Việc dọn ảnh trên Postgres thật, với nơi lưu S3 là S3Mock (mỗi test một bucket) và thư mục tạm
 * (NFR17, NFR20; mục "Ảnh" của plan PCAR-52, phần Dọn).
 *
 * <p>Không chạy trong transaction của {@code @JdbcTest}: việc dọn xóa mỗi ảnh trong transaction
 * riêng, và một lần khóa ngoại chặn phải không làm hỏng lần xóa ảnh khác, nên dòng thử được commit
 * thật và xóa ở cuối mỗi test. Thời điểm của dòng tính từ {@code now()} của Postgres, như {@code
 * '25 hours'} trước. Object trên S3Mock luôn vừa ghi, nên test của bước quét cho {@link Clock} của
 * api chạy trước giờ thật.
 */
@JdbcTest
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@Transactional(propagation = Propagation.NOT_SUPPORTED)
@Import(ImageRepository.class)
class ImageCleanupJobIntegrationTest extends AbstractContainerBaseTest {

  /** {@code created_by} của mọi dòng test này ghi, để xóa chúng ở cuối mỗi test. */
  private static final String TEST_USER = "image-cleanup-test";

  private static final byte[] JPEG = {(byte) 0xFF, (byte) 0xD8, (byte) 0xFF, 1, 2, 3};

  /** Vị trí của tuyến thử: UNIQUE trên cả bảng, nên ở xa vị trí của test khác. */
  private static final int FIRST_ROUTE_POSITION = 900_000;

  @Autowired JdbcClient jdbc;
  @Autowired ImageRepository repository;
  @Autowired PlatformTransactionManager transactionManager;

  @TempDir Path folder;

  private TransactionTemplate transactions;
  private LocalMediaStorage local;
  private S3MediaStorage s3;
  private int nextRoutePosition = FIRST_ROUTE_POSITION;

  @BeforeEach
  void createStorages() {
    transactions = new TransactionTemplate(transactionManager);
    local = new LocalMediaStorage(folder);
    s3 = new S3MediaStorage(S3Mock.properties(S3Mock.newBucket()));
  }

  @AfterEach
  void removeRowsAndCloseS3() {
    transactions.executeWithoutResult(
        status -> {
          jdbc.sql("DELETE FROM app.routes WHERE created_by = :by").param("by", TEST_USER).update();
          jdbc.sql("DELETE FROM app.places WHERE created_by = :by").param("by", TEST_USER).update();
          jdbc.sql("DELETE FROM app.images WHERE created_by = :by").param("by", TEST_USER).update();
        });
    s3.close();
  }

  // ---- dữ liệu thử -----------------------------------------------------

  private record Image(UUID id, String key) {}

  private ImageCleanupJob job(MediaStorage storage) {
    return job(storage, Clock.systemUTC());
  }

  private ImageCleanupJob job(MediaStorage storage, Clock clock) {
    return new ImageCleanupJob(repository, storage, transactions, clock);
  }

  /** Clock của api chạy trước giờ thật {@code ahead}: object vừa ghi lên nơi lưu cũ ngần ấy. */
  private static Clock ahead(Duration ahead) {
    return Clock.offset(Clock.systemUTC(), ahead);
  }

  /**
   * Một ảnh có object trên {@code storage} và một dòng {@code app.images}. Mỗi thời điểm là khoảng
   * trước {@code now()} của Postgres, như {@code "25 hours"}, hay {@code null} cho cột trống.
   */
  private Image image(
      MediaStorage storage, String createdAgo, String attachedAgo, String retiredAgo) {
    String key = MediaKeys.newKey();
    storage.put(key, JPEG);
    UUID id =
        transactions.execute(
            status ->
                jdbc.sql(
                        """
                        INSERT INTO app.images
                            (storage_key, content_type, width, height, byte_size,
                             created_at, attached_at, retired_at, created_by, updated_by)
                        VALUES
                            (:key, 'image/jpeg', 640, 480, 6,
                             now() - CAST(:createdAgo AS interval),
                             now() - CAST(:attachedAgo AS interval),
                             now() - CAST(:retiredAgo AS interval),
                             :by, :by)
                        RETURNING id
                        """)
                    .param("key", key)
                    .param("createdAgo", createdAgo)
                    .param("attachedAgo", attachedAgo)
                    .param("retiredAgo", retiredAgo)
                    .param("by", TEST_USER)
                    .query(UUID.class)
                    .single());
    return new Image(id, key);
  }

  /** Tải lên {@code ago} trước, chưa gắn vào đâu. */
  private Image unattached(MediaStorage storage, String ago) {
    return image(storage, ago, null, null);
  }

  /** Tải lên và gắn {@code ago} trước, chưa thôi dùng. */
  private Image attached(MediaStorage storage, String ago) {
    return image(storage, ago, ago, null);
  }

  /** Gắn từ lâu, thôi dùng {@code ago} trước. */
  private Image retired(MediaStorage storage, String ago) {
    return image(storage, "400 days", "400 days", ago);
  }

  /** Một object không có dòng nào, như object còn lại khi lần xóa trước lỗi giữa chừng. */
  private String objectWithoutRow(MediaStorage storage) {
    String key = MediaKeys.newKey();
    storage.put(key, JPEG);
    return key;
  }

  /** Một địa điểm có ảnh {@code imageId}, hay không ảnh với {@code null}. */
  private UUID placeWithImage(UUID imageId) {
    return transactions.execute(
        status ->
            jdbc.sql(
                    """
                    INSERT INTO app.places (image_id, created_by, updated_by)
                    VALUES (:image, :by, :by)
                    RETURNING id
                    """)
                .param("image", imageId)
                .param("by", TEST_USER)
                .query(UUID.class)
                .single());
  }

  /** Một tuyến có ảnh bìa {@code imageId}, giữa hai địa điểm không ảnh. */
  private void routeWithCover(UUID imageId) {
    UUID origin = placeWithImage(null);
    UUID destination = placeWithImage(null);
    int position = nextRoutePosition++;
    transactions.executeWithoutResult(
        status ->
            jdbc.sql(
                    """
                    INSERT INTO app.routes
                        (origin_place_id, destination_place_id, distance_km, duration_minutes,
                         position, cover_image_id, created_by, updated_by)
                    VALUES (:origin, :destination, 120, 180, :position, :cover, :by, :by)
                    """)
                .param("origin", origin)
                .param("destination", destination)
                .param("position", position)
                .param("cover", imageId)
                .param("by", TEST_USER)
                .update());
  }

  private boolean rowExists(Image image) {
    return jdbc.sql("SELECT count(*) FROM app.images WHERE id = :id")
            .param("id", image.id())
            .query(Long.class)
            .single()
        == 1;
  }

  private long imageRows() {
    return jdbc.sql("SELECT count(*) FROM app.images").query(Long.class).single();
  }

  // ---- ảnh chưa gắn: dọn sau 24 giờ ------------------------------------

  @Test
  void cleanUp_anImageUnattachedFor25Hours_deletesItsRowThenItsObject() {
    Image image = unattached(local, "25 hours");

    ImageCleanupJob.Report report = job(local).cleanUp();

    assertThat(rowExists(image)).isFalse();
    assertThat(local.get(image.key())).isEmpty();
    assertThat(report.unattachedRows()).isEqualTo(1);
    assertThat(report.objects()).isEqualTo(1);
  }

  @Test
  void cleanUp_anImageUnattachedFor23Hours_keepsItsRowAndItsObject() {
    Image image = unattached(local, "23 hours");

    ImageCleanupJob.Report report = job(local).cleanUp();

    assertThat(rowExists(image)).isTrue();
    assertThat(local.get(image.key())).isPresent();
    assertThat(report.unattachedRows()).isZero();
  }

  @Test
  void cleanUp_anUnattachedImageWhoseObjectIsAlreadyGone_deletesItsRowWithoutAFailure() {
    Image image = unattached(s3, "25 hours");
    s3.delete(image.key());

    ImageCleanupJob.Report report = job(s3).cleanUp();

    assertThat(rowExists(image)).isFalse();
    assertThat(report.unattachedRows()).isEqualTo(1);
    assertThat(report.failedObjects()).isZero();
  }

  // ---- ảnh thôi dùng: dọn sau 30 ngày ----------------------------------

  @Test
  void cleanUp_anImageRetiredFor31Days_deletesItsRowThenItsObject() {
    Image image = retired(s3, "31 days");

    ImageCleanupJob.Report report = job(s3).cleanUp();

    assertThat(rowExists(image)).isFalse();
    assertThat(s3.get(image.key())).isEmpty();
    assertThat(report.retiredRows()).isEqualTo(1);
    assertThat(report.objects()).isEqualTo(1);
  }

  @Test
  void cleanUp_anImageRetiredFor29Days_keepsItsRowAndItsObject() {
    Image image = retired(s3, "29 days");

    ImageCleanupJob.Report report = job(s3).cleanUp();

    assertThat(rowExists(image)).isTrue();
    assertThat(s3.get(image.key())).isPresent();
    assertThat(report.retiredRows()).isZero();
  }

  // ---- ảnh đang dùng: không bao giờ bị xóa ------------------------------

  @Test
  void cleanUp_anImageAttachedLongAgoAndNotRetired_keepsIt() {
    Image image = attached(s3, "400 days");

    job(s3, ahead(Duration.ofDays(400))).cleanUp();

    assertThat(rowExists(image)).isTrue();
    assertThat(s3.get(image.key())).isPresent();
  }

  @Test
  void cleanUp_imagesWronglyRetiredWhileARouteOrAPlaceUsesThem_areKeptAndTheNextOneIsDeleted() {
    Image cover = retired(s3, "31 days");
    routeWithCover(cover.id());
    Image placeImage = retired(s3, "31 days");
    placeWithImage(placeImage.id());
    Image unused = retired(s3, "31 days");

    ImageCleanupJob.Report report = job(s3).cleanUp();

    assertThat(rowExists(cover)).isTrue();
    assertThat(s3.get(cover.key())).isPresent();
    assertThat(rowExists(placeImage)).isTrue();
    assertThat(s3.get(placeImage.key())).isPresent();
    assertThat(rowExists(unused)).isFalse();
    assertThat(s3.get(unused.key())).isEmpty();
    assertThat(report.keptInUse()).isEqualTo(2);
    assertThat(report.retiredRows()).isEqualTo(1);
    assertThat(report.objects()).isEqualTo(1);
  }

  @Test
  void cleanUp_anImageWithoutAttachedAtThatAPlaceUses_isKeptByTheForeignKey() {
    Image image = unattached(local, "25 hours");
    placeWithImage(image.id());

    ImageCleanupJob.Report report = job(local).cleanUp();

    assertThat(rowExists(image)).isTrue();
    assertThat(local.get(image.key())).isPresent();
    assertThat(report.keptInUse()).isEqualTo(1);
    assertThat(report.unattachedRows()).isZero();
  }

  // ---- object không có dòng: chỉ với S3 --------------------------------

  @Test
  void cleanUp_withS3_deletesAnObjectWithoutARowOlderThan24Hours() {
    Image used = attached(s3, "1 hour");
    String orphan = objectWithoutRow(s3);

    ImageCleanupJob.Report report = job(s3, ahead(Duration.ofHours(25))).cleanUp();

    assertThat(s3.get(orphan)).isEmpty();
    assertThat(report.orphanObjects()).isEqualTo(1);
    assertThat(rowExists(used)).isTrue();
    assertThat(s3.get(used.key())).isPresent();
  }

  @Test
  void cleanUp_withS3_keepsAnObjectWithoutARowYoungerThan24Hours() {
    attached(s3, "1 hour");
    String orphan = objectWithoutRow(s3);

    ImageCleanupJob.Report report = job(s3, ahead(Duration.ofHours(23))).cleanUp();

    assertThat(s3.get(orphan)).isPresent();
    assertThat(report.orphanObjects()).isZero();
  }

  @Test
  void cleanUp_withALocalFolder_keepsAnObjectWithoutARowOlderThan24Hours() {
    Image used = attached(local, "1 hour");
    String orphan = objectWithoutRow(local);

    ImageCleanupJob.Report report = job(local, ahead(Duration.ofHours(25))).cleanUp();

    assertThat(local.get(orphan)).isPresent();
    assertThat(report.orphanObjects()).isZero();
    assertThat(local.get(used.key())).isPresent();
  }

  @Test
  void cleanUp_withS3WhenTheTableHasNoImageAtAll_deletesNoObject() {
    assertThat(imageRows()).as("app.images is empty before this test").isZero();
    String orphan = objectWithoutRow(s3);

    ImageCleanupJob.Report report = job(s3, ahead(Duration.ofHours(25))).cleanUp();

    assertThat(s3.get(orphan)).isPresent();
    assertThat(report.orphanObjects()).isZero();
  }

  // ---- điều kiện được kiểm lại lúc xóa ----------------------------------

  @Test
  void deleteIfUnattachedCreatedBefore_anImageAttachedSinceItWasFound_keepsItsRow() {
    Image image = unattached(local, "25 hours");
    Instant cutoff = Instant.now().minus(Duration.ofHours(24));
    assertThat(repository.findUnattachedCreatedBefore(cutoff, 10)).contains(image.id());
    transactions.executeWithoutResult(
        status ->
            jdbc.sql("UPDATE app.images SET attached_at = now() WHERE id = :id")
                .param("id", image.id())
                .update());

    Optional<String> deleted =
        transactions.execute(
            status -> repository.deleteIfUnattachedCreatedBefore(image.id(), cutoff));

    assertThat(deleted).isEmpty();
    assertThat(rowExists(image)).isTrue();
  }

  @Test
  void deleteIfRetiredBefore_anImageInUseAgainSinceItWasFound_keepsItsRow() {
    Image image = retired(local, "31 days");
    Instant cutoff = Instant.now().minus(Duration.ofDays(30));
    assertThat(repository.findRetiredBefore(cutoff, 10)).contains(image.id());
    transactions.executeWithoutResult(
        status ->
            jdbc.sql("UPDATE app.images SET retired_at = NULL WHERE id = :id")
                .param("id", image.id())
                .update());

    Optional<String> deleted =
        transactions.execute(status -> repository.deleteIfRetiredBefore(image.id(), cutoff));

    assertThat(deleted).isEmpty();
    assertThat(rowExists(image)).isTrue();
  }

  @Test
  void deleteIfUnattachedCreatedBefore_aRowStillMatching_givesItsKey() {
    Image image = unattached(local, "25 hours");

    Optional<String> deleted =
        transactions.execute(
            status ->
                repository.deleteIfUnattachedCreatedBefore(
                    image.id(), Instant.now().minus(Duration.ofHours(24))));

    assertThat(deleted).contains(image.key());
    assertThat(rowExists(image)).isFalse();
  }

  @Test
  void findStorageKeysAmong_moreKeysThanOneQueryTakes_findsTheKeysOfEveryBatch() {
    Image first = attached(local, "1 hour");
    Image last = attached(local, "1 hour");
    List<String> keys = new ArrayList<>();
    keys.add(first.key());
    for (int i = 0; i < 2 * ImageRepository.KEYS_PER_QUERY; i++) {
      keys.add(MediaKeys.newKey());
    }
    keys.add(last.key());

    assertThat(repository.findStorageKeysAmong(keys))
        .containsExactlyInAnyOrder(first.key(), last.key());
  }

  // ---- idempotent ------------------------------------------------------

  @Test
  void cleanUp_twiceInARow_deletesNothingTheSecondTime() {
    Image used = attached(s3, "1 hour");
    unattached(s3, "1 hour");
    retired(s3, "31 days");
    objectWithoutRow(s3);
    ImageCleanupJob job = job(s3, ahead(Duration.ofHours(25)));

    ImageCleanupJob.Report first = job.cleanUp();
    ImageCleanupJob.Report second = job.cleanUp();

    assertThat(first)
        .extracting(
            ImageCleanupJob.Report::unattachedRows,
            ImageCleanupJob.Report::retiredRows,
            ImageCleanupJob.Report::objects,
            ImageCleanupJob.Report::orphanObjects)
        .containsExactly(1, 1, 2, 1);
    assertThat(second).isEqualTo(new ImageCleanupJob.Report(0, 0, 0, 0, 0, 0));
    assertThat(s3.list("")).extracting(StoredMedia::key).containsExactly(used.key());
  }

  @Test
  void cleanUp_byTwoApisAtOnce_deletesEachImageOnceWithoutError() throws Exception {
    List<Image> images = new ArrayList<>();
    for (int i = 0; i < 20; i++) {
      images.add(unattached(local, "25 hours"));
    }
    ImageCleanupJob oldApi = job(local);
    ImageCleanupJob newApi = job(local);
    ExecutorService threads = Executors.newFixedThreadPool(2);
    try {
      CountDownLatch start = new CountDownLatch(1);
      Future<ImageCleanupJob.Report> first =
          threads.submit(
              () -> {
                start.await();
                return oldApi.cleanUp();
              });
      Future<ImageCleanupJob.Report> second =
          threads.submit(
              () -> {
                start.await();
                return newApi.cleanUp();
              });
      start.countDown();

      ImageCleanupJob.Report a = first.get(60, TimeUnit.SECONDS);
      ImageCleanupJob.Report b = second.get(60, TimeUnit.SECONDS);

      assertThat(a.unattachedRows() + b.unattachedRows()).isEqualTo(images.size());
      assertThat(a.objects() + b.objects()).isEqualTo(images.size());
      assertThat(a.failedObjects() + b.failedObjects()).isZero();
      assertThat(images).noneMatch(this::rowExists);
      assertThat(local.list("")).isEmpty();
    } finally {
      threads.shutdownNow();
    }
  }
}
