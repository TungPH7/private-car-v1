package com.tungph7.learnpostgres.feature.media.seed;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.file.Path;
import java.util.List;
import java.util.Optional;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;
import org.springframework.core.io.support.PathMatchingResourcePatternResolver;

import com.tungph7.learnpostgres.infrastructure.media.LocalMediaStorage;
import com.tungph7.learnpostgres.infrastructure.media.MediaStorage;
import com.tungph7.learnpostgres.infrastructure.media.MediaStorageException;
import com.tungph7.learnpostgres.infrastructure.media.StoredMedia;

/** Ảnh thử của seed Development lên nơi lưu (PCAR-61; NFR21 của PCAR-52). */
class DevSeedImagesTest {

  private static final String FIRST_KEY = "5eed0000000000000000000000000001";
  private static final String SECOND_KEY = "5eed0000000000000000000000000002";

  /**
   * 9 ảnh của seed tuyến (PCAR-61), 10 của seed tour (PCAR-110), mã QR thử (PCAR-156) và 2 ảnh xe
   * (PCAR-185).
   */
  private static final int SEED_IMAGES = 22;

  @TempDir Path dir;

  private static byte[] seedFile(String key) {
    try (var in =
        new PathMatchingResourcePatternResolver()
            .getResource("classpath:db/seed/dev/images/" + key + ".jpg")
            .getInputStream()) {
      return in.readAllBytes();
    } catch (IOException e) {
      throw new UncheckedIOException(e);
    }
  }

  @Test
  void upload_toAnEmptyStorage_putsEverySeedImageUnderItsKey() {
    LocalMediaStorage storage = new LocalMediaStorage(dir);

    int uploaded = new DevSeedImages(storage).upload();

    assertThat(uploaded).isEqualTo(SEED_IMAGES);
    assertThat(storage.list("")).hasSize(SEED_IMAGES);
    assertThat(storage.get(FIRST_KEY))
        .hasValueSatisfying(bytes -> assertThat(bytes).isEqualTo(seedFile(FIRST_KEY)));
  }

  @Test
  void upload_whenAnImageIsAlreadyStored_keepsItAndPutsOnlyTheOthers() {
    LocalMediaStorage storage = new LocalMediaStorage(dir);
    byte[] stored = {(byte) 0xFF, (byte) 0xD8, (byte) 0xFF, 7};
    storage.put(FIRST_KEY, stored);

    int uploaded = new DevSeedImages(storage).upload();

    assertThat(uploaded).isEqualTo(SEED_IMAGES - 1);
    assertThat(storage.get(FIRST_KEY))
        .hasValueSatisfying(bytes -> assertThat(bytes).isEqualTo(stored));
    assertThat(storage.list("")).hasSize(SEED_IMAGES);
  }

  @Test
  void upload_twice_putsNothingTheSecondTime() {
    LocalMediaStorage storage = new LocalMediaStorage(dir);
    new DevSeedImages(storage).upload();

    assertThat(new DevSeedImages(storage).upload()).isZero();
  }

  @Test
  void upload_whenTheStorageFailsForOneImage_putsTheOthersAndDoesNotThrow() {
    LocalMediaStorage local = new LocalMediaStorage(dir);
    MediaStorage failingOnSecond =
        new MediaStorage() {
          @Override
          public void put(String key, byte[] jpeg) {
            if (key.equals(SECOND_KEY)) {
              throw new MediaStorageException("Bucket unavailable", null);
            }
            local.put(key, jpeg);
          }

          @Override
          public Optional<byte[]> get(String key) {
            return local.get(key);
          }

          @Override
          public void delete(String key) {
            local.delete(key);
          }

          @Override
          public List<StoredMedia> list(String keyPrefix) {
            return local.list(keyPrefix);
          }
        };

    int uploaded = new DevSeedImages(failingOnSecond).upload();

    assertThat(uploaded).isEqualTo(SEED_IMAGES - 1);
    assertThat(local.get(SECOND_KEY)).isEmpty();
    assertThat(local.get(FIRST_KEY)).isPresent();
  }

  @Test
  void onApplicationReady_uploadsTheSeedImages() {
    LocalMediaStorage storage = new LocalMediaStorage(dir);

    new DevSeedImages(storage).onApplicationReady();

    assertThat(storage.list("")).hasSize(SEED_IMAGES);
  }

  @Test
  void keyOf_aKeyDotJpg_isTheKey() {
    assertThat(DevSeedImages.keyOf(FIRST_KEY + ".jpg")).isEqualTo(FIRST_KEY);
  }

  @ParameterizedTest
  @ValueSource(
      strings = {
        "5eed0000000000000000000000000001.png",
        "5EED0000000000000000000000000001.jpg",
        "5eed000000000000000000000000001.jpg",
        "../5eed0000000000000000000000000001.jpg",
        "cover.jpg"
      })
  void keyOf_anotherName_isNull(String name) {
    assertThat(DevSeedImages.keyOf(name)).isNull();
  }

  @Test
  void keyOf_noName_isNull() {
    assertThat(DevSeedImages.keyOf(null)).isNull();
  }

  private ApplicationContextRunner contextWithProfile(String profile) {
    return new ApplicationContextRunner()
        .withInitializer(context -> context.getEnvironment().setActiveProfiles(profile))
        .withBean(MediaStorage.class, () -> new LocalMediaStorage(dir))
        .withUserConfiguration(DevSeedImages.class);
  }

  @Test
  void bean_withTheDevProfile_exists() {
    contextWithProfile("dev")
        .run(context -> assertThat(context).hasSingleBean(DevSeedImages.class));
  }

  @ParameterizedTest
  @ValueSource(strings = {"staging", "prod", "test"})
  void bean_withAnotherProfile_doesNotExist(String profile) {
    contextWithProfile(profile)
        .run(context -> assertThat(context).doesNotHaveBean(DevSeedImages.class));
  }
}
