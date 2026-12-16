package com.tungph7.learnpostgres.feature.media.seed;

import java.io.IOException;
import java.io.InputStream;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.annotation.Profile;
import org.springframework.context.event.EventListener;
import org.springframework.core.io.Resource;
import org.springframework.core.io.support.PathMatchingResourcePatternResolver;
import org.springframework.stereotype.Component;

import com.tungph7.learnpostgres.infrastructure.media.MediaKeys;
import com.tungph7.learnpostgres.infrastructure.media.MediaStorage;
import com.tungph7.learnpostgres.infrastructure.media.MediaStorageException;

/**
 * Đưa ảnh thử của seed Development lên nơi lưu (PCAR-61; NFR21 của PCAR-52).
 *
 * <p>Byte của ảnh thử nằm ở {@code db/seed/dev/images/<key>.jpg}, cạnh {@code
 * R__seed_dev_routes.sql}, nơi có dòng {@code app.images} cùng key. Lúc api sẵn sàng, ảnh nào chưa
 * có ở nơi lưu (bucket của Development, hay thư mục ở máy) được đưa lên với key đó; ảnh đã có thì
 * để nguyên, nên khởi động lại không ghi gì.
 *
 * <p>Chỉ có ở profile {@code dev}, như location {@code db/seed/dev} của Flyway: Staging và
 * Production không có ảnh thử. Nơi lưu lỗi với một ảnh thì log và làm tiếp ảnh khác, không chặn api
 * khởi động: thiếu ảnh thử chỉ làm web hiện ảnh vỡ trên Development.
 */
@Component
@Profile("dev")
public class DevSeedImages {

  private static final Logger log = LoggerFactory.getLogger(DevSeedImages.class);

  /** Ảnh thử trong resource của api. */
  static final String LOCATION = "classpath*:db/seed/dev/images/*" + MediaKeys.EXTENSION;

  private final MediaStorage storage;

  public DevSeedImages(MediaStorage storage) {
    this.storage = storage;
  }

  @EventListener(ApplicationReadyEvent.class)
  public void onApplicationReady() {
    upload();
  }

  /**
   * Đưa lên nơi lưu mọi ảnh thử chưa có ở đó.
   *
   * @return số ảnh đã đưa lên
   */
  int upload() {
    int uploaded = 0;
    for (Resource file : seedFiles()) {
      String key = keyOf(file.getFilename());
      if (key == null) {
        log.warn("Dev seed image skipped, its name is not <key>.jpg: {}", file.getFilename());
      } else if (uploadIfMissing(key, file)) {
        uploaded++;
      }
    }
    log.info("Dev seed images: {} uploaded to {}", uploaded, storage);
    return uploaded;
  }

  private boolean uploadIfMissing(String key, Resource file) {
    try {
      if (!storage.list(key).isEmpty()) {
        return false;
      }
      storage.put(key, bytesOf(file));
      return true;
    } catch (MediaStorageException e) {
      log.warn("Dev seed image {} was not uploaded", key, e);
      return false;
    }
  }

  private static Resource[] seedFiles() {
    try {
      return new PathMatchingResourcePatternResolver(DevSeedImages.class.getClassLoader())
          .getResources(LOCATION);
    } catch (IOException e) {
      throw new IllegalStateException("Cannot list the dev seed images", e);
    }
  }

  /** Key của file {@code <key>.jpg}; {@code null} với tên khác. */
  static String keyOf(String name) {
    if (name == null || !name.endsWith(MediaKeys.EXTENSION)) {
      return null;
    }
    String key = name.substring(0, name.length() - MediaKeys.EXTENSION.length());
    return MediaKeys.isValid(key) ? key : null;
  }

  private static byte[] bytesOf(Resource file) {
    try (InputStream in = file.getInputStream()) {
      return in.readAllBytes();
    } catch (IOException e) {
      throw new IllegalStateException("Cannot read the dev seed image " + file.getFilename(), e);
    }
  }
}
