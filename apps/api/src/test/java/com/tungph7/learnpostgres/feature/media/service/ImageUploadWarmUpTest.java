package com.tungph7.learnpostgres.feature.media.service;

import static org.assertj.core.api.Assertions.assertThat;

import java.nio.charset.StandardCharsets;
import java.nio.file.Path;
import java.time.Duration;
import java.util.List;
import java.util.Optional;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicReference;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;

import com.tungph7.learnpostgres.common.error.BadRequestException;
import com.tungph7.learnpostgres.common.error.ErrorCode;
import com.tungph7.learnpostgres.infrastructure.media.LocalMediaStorage;
import com.tungph7.learnpostgres.infrastructure.media.MediaStorage;
import com.tungph7.learnpostgres.infrastructure.media.MediaStorageException;
import com.tungph7.learnpostgres.infrastructure.media.StoredMedia;

/**
 * Làm nóng đường tải ảnh lên lúc api sẵn sàng (QA fail của PCAR-59). Việc nó làm cho lần tải đầu có
 * ở {@link ImageUploadWarmUpColdStartTest}; ở đây là cách nó chạy: ảnh mẫu, thread riêng, không ghi
 * gì, và lỗi không làm api dừng.
 */
@ExtendWith(OutputCaptureExtension.class)
class ImageUploadWarmUpTest {

  private static final Duration WAIT = Duration.ofSeconds(30);

  @TempDir Path folder;

  // ============================================================
  // Ảnh mẫu
  // ============================================================

  @Test
  void samples_areAJpegWithAProfileOtherThanSrgbAJpegWithoutProfileAndATransparentPng() {
    List<byte[]> samples = ImageUploadWarmUp.samples();

    assertThat(samples).hasSize(3);
    assertThat(ImageFormat.detect(samples.get(0))).contains(ImageFormat.JPEG);
    assertThat(contains(samples.get(0), "ICC_PROFILE")).isTrue();
    assertThat(ImageFormat.detect(samples.get(1))).contains(ImageFormat.JPEG);
    assertThat(contains(samples.get(1), "ICC_PROFILE")).isFalse();
    assertThat(ImageFormat.detect(samples.get(2))).contains(ImageFormat.PNG);
    assertThat(pngColorType(samples.get(2))).as("RGBA").isEqualTo(6);
  }

  @Test
  void samples_eachNormalizeToAnImageOfTheirSize() {
    ImageNormalizer normalizer = new ImageNormalizer();

    assertThat(ImageUploadWarmUp.samples())
        .allSatisfy(
            sample -> {
              NormalizedImage image = normalizer.normalize(sample);
              assertThat(image.width()).isEqualTo(ImageUploadWarmUp.SAMPLE_WIDTH);
              assertThat(image.height()).isEqualTo(ImageUploadWarmUp.SAMPLE_HEIGHT);
            });
  }

  // ============================================================
  // warmUp
  // ============================================================

  @Test
  void warmUp_withAWorkingNormalizerAndStorage_returnsTrueAndStoresNothing(CapturedOutput output) {
    MediaStorage storage = new LocalMediaStorage(folder);

    boolean warmed = new ImageUploadWarmUp(new ImageNormalizer(), storage).warmUp();

    assertThat(warmed).isTrue();
    assertThat(folder).isEmptyDirectory();
    assertThat(output)
        .contains("Image upload warmed up in")
        .contains("images ready, storage ready");
  }

  @Test
  void warmUp_whenTheStorageFails_logsAWarningAndReturnsFalse(CapturedOutput output) {
    boolean warmed = new ImageUploadWarmUp(new ImageNormalizer(), new FailingStorage()).warmUp();

    assertThat(warmed).isFalse();
    assertThat(output)
        .contains("Warming up the image storage failed")
        .contains("images ready, storage failed");
  }

  @Test
  void warmUp_whenTheNormalizerFails_logsAWarningAndStillWarmsTheStorage(CapturedOutput output) {
    RecordingStorage storage = new RecordingStorage();

    boolean warmed = new ImageUploadWarmUp(new FailingNormalizer(), storage).warmUp();

    assertThat(warmed).isFalse();
    assertThat(storage.listedOn.get()).isNotNull();
    assertThat(output)
        .contains("Warming up the image normalizer failed")
        .contains("images failed, storage ready");
  }

  // ============================================================
  // onApplicationReady, warmUpInBackground
  // ============================================================

  @Test
  void warmUpInBackground_runsOnItsOwnThreadAndCompletesWithTrue() throws Exception {
    RecordingStorage storage = new RecordingStorage();

    boolean warmed =
        new ImageUploadWarmUp(new ImageNormalizer(), storage)
            .warmUpInBackground()
            .get(WAIT.toSeconds(), TimeUnit.SECONDS);

    assertThat(warmed).isTrue();
    assertThat(storage.listedOn.get()).startsWith("image-warm-up-");
  }

  @Test
  void warmUpInBackground_whenAStepFails_completesWithFalseNotAnException() throws Exception {
    boolean warmed =
        new ImageUploadWarmUp(new ImageNormalizer(), new FailingStorage())
            .warmUpInBackground()
            .get(WAIT.toSeconds(), TimeUnit.SECONDS);

    assertThat(warmed).isFalse();
  }

  @Test
  void onApplicationReady_returnsBeforeTheWarmUpEnds() throws Exception {
    BlockingStorage storage = new BlockingStorage();
    ImageUploadWarmUp warmUp = new ImageUploadWarmUp(new ImageNormalizer(), storage);

    warmUp.onApplicationReady();

    assertThat(storage.finished.getCount()).as("the warm-up has not finished yet").isOne();
    assertThat(storage.entered.await(WAIT.toSeconds(), TimeUnit.SECONDS)).isTrue();
    storage.release.countDown();
    assertThat(storage.finished.await(WAIT.toSeconds(), TimeUnit.SECONDS)).isTrue();
  }

  // ============================================================
  // Helpers
  // ============================================================

  private static boolean contains(byte[] bytes, String text) {
    return new String(bytes, StandardCharsets.ISO_8859_1).contains(text);
  }

  /** Color type của IHDR: byte thứ 26 của file PNG. */
  private static int pngColorType(byte[] png) {
    return png[25];
  }

  /** Nơi lưu nhớ thread đã gọi {@code list}; không có ảnh nào. */
  private static class RecordingStorage implements MediaStorage {

    final AtomicReference<String> listedOn = new AtomicReference<>();

    @Override
    public void put(String key, byte[] jpeg) {
      throw new AssertionError("the warm-up stores nothing");
    }

    @Override
    public Optional<byte[]> get(String key) {
      return Optional.empty();
    }

    @Override
    public void delete(String key) {
      throw new AssertionError("the warm-up deletes nothing");
    }

    @Override
    public List<StoredMedia> list(String keyPrefix) {
      listedOn.set(Thread.currentThread().getName());
      return List.of();
    }
  }

  private static final class FailingStorage extends RecordingStorage {
    @Override
    public List<StoredMedia> list(String keyPrefix) {
      throw new MediaStorageException("test: the storage is down", null);
    }
  }

  /** {@code list} chờ tới khi test cho đi tiếp. */
  private static final class BlockingStorage extends RecordingStorage {

    final CountDownLatch entered = new CountDownLatch(1);
    final CountDownLatch release = new CountDownLatch(1);
    final CountDownLatch finished = new CountDownLatch(1);

    @Override
    public List<StoredMedia> list(String keyPrefix) {
      entered.countDown();
      try {
        release.await(WAIT.toSeconds(), TimeUnit.SECONDS);
      } catch (InterruptedException e) {
        Thread.currentThread().interrupt();
      } finally {
        finished.countDown();
      }
      return List.of();
    }
  }

  private static final class FailingNormalizer extends ImageNormalizer {
    @Override
    public NormalizedImage normalize(byte[] bytes) {
      throw new BadRequestException(ErrorCode.IMAGE_UNREADABLE, "test: cannot decode");
    }
  }
}
