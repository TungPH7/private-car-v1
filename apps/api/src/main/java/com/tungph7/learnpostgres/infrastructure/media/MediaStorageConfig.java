package com.tungph7.learnpostgres.infrastructure.media;

import java.nio.file.Path;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.env.Environment;

/**
 * Chọn nơi lưu ảnh theo {@code app.media.storage} (ADR-0008, NFR19): {@code s3} là bucket của môi
 * trường, {@code local} là thư mục ở máy.
 *
 * <p>Kiểm cấu hình lúc khởi động: profile {@code staging} và {@code prod} không khởi động với nơi
 * lưu khác S3, hay thiếu biến S3 ({@link MediaStorageProperties#validate}). Spring đóng client S3
 * khi api tắt, vì {@link S3MediaStorage} là {@link AutoCloseable}.
 */
@Configuration(proxyBeanMethods = false)
public class MediaStorageConfig {

  private static final Logger log = LoggerFactory.getLogger(MediaStorageConfig.class);

  /** Profile của Staging và Production: chỉ nhận S3, không nhận endpoint của test. */
  static final String STRICT_PROFILES = "staging | prod";

  @Bean
  MediaStorage mediaStorage(MediaStorageProperties properties, Environment environment) {
    properties.validate(environment.matchesProfiles(STRICT_PROFILES));
    MediaStorage storage =
        switch (properties.storageOrDefault()) {
          case LOCAL -> new LocalMediaStorage(Path.of(properties.localDir()));
          case S3 -> new S3MediaStorage(properties.s3());
        };
    log.info("Images are stored in {}", storage);
    return storage;
  }
}
