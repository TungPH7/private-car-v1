package com.tungph7.learnpostgres.infrastructure.media;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import java.util.Optional;

import org.junit.jupiter.api.Test;

/** Giá trị mặc định của {@link MediaStorage}. */
class MediaStorageTest {

  /** Một nơi lưu không nói gì thêm về mình. */
  private static final class SilentStorage implements MediaStorage {
    @Override
    public void put(String key, byte[] jpeg) {}

    @Override
    public Optional<byte[]> get(String key) {
      return Optional.empty();
    }

    @Override
    public void delete(String key) {}

    @Override
    public List<StoredMedia> list(String keyPrefix) {
      return List.of();
    }
  }

  @Test
  void isDedicatedToOneDatabase_byDefault_isFalse_soTheCleanupKeepsObjectsWithoutARow() {
    assertThat(new SilentStorage().isDedicatedToOneDatabase()).isFalse();
  }
}
