package com.tungph7.learnpostgres.feature.media.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyCollection;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.transaction.support.TransactionOperations;

import com.tungph7.learnpostgres.feature.media.repository.ImageRepository;
import com.tungph7.learnpostgres.infrastructure.media.MediaStorage;
import com.tungph7.learnpostgres.infrastructure.media.MediaStorageException;
import com.tungph7.learnpostgres.infrastructure.media.StoredMedia;

/**
 * Việc dọn ảnh với bảng {@code app.images} và nơi lưu là mock: các ca lỗi mà Postgres và S3Mock khó
 * tạo, như bản api khác xóa dòng trước, hay nơi lưu lỗi giữa chừng. Ca trên Postgres thật có ở
 * {@code ImageCleanupJobIntegrationTest}.
 */
@ExtendWith(OutputCaptureExtension.class)
class ImageCleanupJobTest {

  private static final Instant NOW = Instant.parse("2026-12-16T10:00:00Z");
  private static final UUID FIRST_ID = UUID.fromString("0193d5b2-7c00-7000-8000-0000000000a1");
  private static final UUID SECOND_ID = UUID.fromString("0193d5b2-7c00-7000-8000-0000000000a2");
  private static final String FIRST_HEX = "0123456789abcdef0123456789abcdef";
  private static final String SECOND_HEX = "fedcba9876543210fedcba9876543210";

  private final ImageRepository repository = mock(ImageRepository.class);
  private final MediaStorage storage = mock(MediaStorage.class);

  private ImageCleanupJob job() {
    return new ImageCleanupJob(
        repository,
        storage,
        TransactionOperations.withoutTransaction(),
        Clock.fixed(NOW, ZoneOffset.UTC));
  }

  private static Instant unattachedCutoff() {
    return NOW.minus(Duration.ofHours(24));
  }

  private static Instant retiredCutoff() {
    return NOW.minus(Duration.ofDays(30));
  }

  // ---- thời hạn --------------------------------------------------------

  @Test
  void cleanUp_looksForImagesUnattachedFor24HoursAndRetiredFor30Days() {
    job().cleanUp();

    verify(repository).findUnattachedCreatedBefore(eq(unattachedCutoff()), anyInt());
    verify(repository).findRetiredBefore(eq(retiredCutoff()), anyInt());
  }

  // ---- hai bản api cùng chạy -------------------------------------------

  @Test
  void cleanUp_whenAnotherApiDeletedTheRowFirst_leavesTheObjectToIt() {
    when(repository.findUnattachedCreatedBefore(any(), anyInt())).thenReturn(List.of(FIRST_ID));
    when(repository.deleteIfUnattachedCreatedBefore(FIRST_ID, unattachedCutoff()))
        .thenReturn(Optional.empty());

    ImageCleanupJob.Report report = job().cleanUp();

    verify(storage, never()).delete(anyString());
    assertThat(report).isEqualTo(new ImageCleanupJob.Report(0, 0, 0, 0, 0, 0));
  }

  @Test
  void cleanUp_whenAnotherApiDeletedARetiredRowFirst_leavesTheObjectToIt() {
    when(repository.findRetiredBefore(any(), anyInt())).thenReturn(List.of(FIRST_ID));
    when(repository.deleteIfRetiredBefore(FIRST_ID, retiredCutoff())).thenReturn(Optional.empty());

    ImageCleanupJob.Report report = job().cleanUp();

    verify(storage, never()).delete(anyString());
    assertThat(report.retiredRows()).isZero();
  }

  // ---- khóa ngoại chặn -------------------------------------------------

  @Test
  void cleanUp_whenAForeignKeyKeepsARow_keepsItsObjectAndGoesOnWithTheNextImage() {
    when(repository.findRetiredBefore(any(), anyInt())).thenReturn(List.of(FIRST_ID, SECOND_ID));
    when(repository.deleteIfRetiredBefore(FIRST_ID, retiredCutoff()))
        .thenThrow(new DataIntegrityViolationException("fk_routes_cover_image"));
    when(repository.deleteIfRetiredBefore(SECOND_ID, retiredCutoff()))
        .thenReturn(Optional.of(SECOND_HEX));

    ImageCleanupJob.Report report = job().cleanUp();

    verify(storage, never()).delete(FIRST_HEX);
    verify(storage).delete(SECOND_HEX);
    assertThat(report.keptInUse()).isEqualTo(1);
    assertThat(report.retiredRows()).isEqualTo(1);
  }

  // ---- nơi lưu lỗi -----------------------------------------------------

  @Test
  void cleanUp_whenAnObjectCannotBeDeleted_countsItAndGoesOnWithTheNextImage() {
    when(repository.findUnattachedCreatedBefore(any(), anyInt()))
        .thenReturn(List.of(FIRST_ID, SECOND_ID));
    when(repository.deleteIfUnattachedCreatedBefore(FIRST_ID, unattachedCutoff()))
        .thenReturn(Optional.of(FIRST_HEX));
    when(repository.deleteIfUnattachedCreatedBefore(SECOND_ID, unattachedCutoff()))
        .thenReturn(Optional.of(SECOND_HEX));
    doThrow(new MediaStorageException("Cannot delete the image " + FIRST_HEX, null))
        .when(storage)
        .delete(FIRST_HEX);

    ImageCleanupJob.Report report = job().cleanUp();

    verify(storage).delete(SECOND_HEX);
    assertThat(report.unattachedRows()).isEqualTo(2);
    assertThat(report.objects()).isEqualTo(1);
    assertThat(report.failedObjects()).isEqualTo(1);
  }

  @Test
  void cleanUp_whenTheObjectsCannotBeListed_stillDeletesTheRowsAndDoesNotThrow() {
    when(storage.isDedicatedToOneDatabase()).thenReturn(true);
    when(repository.findUnattachedCreatedBefore(any(), anyInt())).thenReturn(List.of(FIRST_ID));
    when(repository.deleteIfUnattachedCreatedBefore(FIRST_ID, unattachedCutoff()))
        .thenReturn(Optional.of(FIRST_HEX));
    when(storage.list("")).thenThrow(new MediaStorageException("Cannot list the images", null));

    ImageCleanupJob.Report report = job().cleanUp();

    assertThat(report.unattachedRows()).isEqualTo(1);
    assertThat(report.orphanObjects()).isZero();
  }

  @Test
  void cleanUp_whenAnObjectWithoutARowCannotBeDeleted_countsItAndGoesOnWithTheNext() {
    Instant old = NOW.minus(Duration.ofHours(25));
    when(storage.isDedicatedToOneDatabase()).thenReturn(true);
    when(storage.list(""))
        .thenReturn(List.of(new StoredMedia(FIRST_HEX, old), new StoredMedia(SECOND_HEX, old)));
    when(repository.findStorageKeysAmong(anyCollection())).thenReturn(Set.of());
    when(repository.existsAny()).thenReturn(true);
    doThrow(new MediaStorageException("Cannot delete the image " + FIRST_HEX, null))
        .when(storage)
        .delete(FIRST_HEX);

    ImageCleanupJob.Report report = job().cleanUp();

    verify(storage).delete(SECOND_HEX);
    assertThat(report.orphanObjects()).isEqualTo(1);
    assertThat(report.failedObjects()).isEqualTo(1);
  }

  // ---- object không có dòng --------------------------------------------

  @Test
  void cleanUp_withAStorageOtherDatabasesShare_neverListsItsObjects() {
    when(storage.isDedicatedToOneDatabase()).thenReturn(false);

    job().cleanUp();

    verify(storage, never()).list(anyString());
  }

  @Test
  void cleanUp_withObjectsThatHaveARow_deletesNone() {
    Instant old = NOW.minus(Duration.ofDays(400));
    when(storage.isDedicatedToOneDatabase()).thenReturn(true);
    when(storage.list(""))
        .thenReturn(List.of(new StoredMedia(FIRST_HEX, old), new StoredMedia(SECOND_HEX, old)));
    when(repository.findStorageKeysAmong(anyCollection()))
        .thenReturn(Set.of(FIRST_HEX, SECOND_HEX));

    ImageCleanupJob.Report report = job().cleanUp();

    verify(storage, never()).delete(anyString());
    assertThat(report.orphanObjects()).isZero();
  }

  @Test
  void cleanUp_withAnObjectExactly24HoursOld_keepsIt() {
    when(storage.isDedicatedToOneDatabase()).thenReturn(true);
    when(storage.list("")).thenReturn(List.of(new StoredMedia(FIRST_HEX, unattachedCutoff())));

    job().cleanUp();

    verify(repository, never()).findStorageKeysAmong(anyCollection());
    verify(storage, never()).delete(anyString());
  }

  // ---- log ---------------------------------------------------------------

  @Test
  void cleanUp_logsTheCountsButNoKey(CapturedOutput output) {
    when(repository.findUnattachedCreatedBefore(any(), anyInt())).thenReturn(List.of(FIRST_ID));
    when(repository.deleteIfUnattachedCreatedBefore(FIRST_ID, unattachedCutoff()))
        .thenReturn(Optional.of(FIRST_HEX));
    doThrow(new MediaStorageException("Cannot delete the image " + FIRST_HEX, null))
        .when(storage)
        .delete(FIRST_HEX);

    job().cleanUp();

    assertThat(output)
        .contains("Image cleanup: deleted 1 unattached and 0 retired rows")
        .contains("1 could not be deleted")
        .contains(FIRST_ID.toString())
        .doesNotContain(FIRST_HEX);
  }

  // ---- lịch chạy ---------------------------------------------------------

  @Test
  void run_cleansUp() {
    job().run();

    verify(repository).findUnattachedCreatedBefore(eq(unattachedCutoff()), anyInt());
  }

  private final ApplicationContextRunner runner =
      new ApplicationContextRunner()
          .withBean(ImageRepository.class, () -> repository)
          .withBean(MediaStorage.class, () -> storage)
          .withBean(TransactionOperations.class, TransactionOperations::withoutTransaction)
          .withBean(Clock.class, Clock::systemUTC)
          .withUserConfiguration(ImageCleanupJob.class);

  @Test
  void bean_whenEnabled_exists() {
    runner
        .withPropertyValues("app.media.cleanup.enabled=true")
        .run(context -> assertThat(context).hasSingleBean(ImageCleanupJob.class));
  }

  @Test
  void bean_whenDisabled_doesNotExist() {
    runner
        .withPropertyValues("app.media.cleanup.enabled=false")
        .run(context -> assertThat(context).doesNotHaveBean(ImageCleanupJob.class));
  }

  @Test
  void bean_whenNotConfigured_doesNotExist() {
    runner.run(context -> assertThat(context).doesNotHaveBean(ImageCleanupJob.class));
  }
}
