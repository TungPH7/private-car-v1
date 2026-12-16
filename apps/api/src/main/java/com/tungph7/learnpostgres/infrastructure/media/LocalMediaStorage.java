package com.tungph7.learnpostgres.infrastructure.media;

import java.io.IOException;
import java.nio.file.FileAlreadyExistsException;
import java.nio.file.Files;
import java.nio.file.LinkOption;
import java.nio.file.NoSuchFileException;
import java.nio.file.Path;
import java.nio.file.StandardOpenOption;
import java.time.Instant;
import java.util.Comparator;
import java.util.List;
import java.util.Objects;
import java.util.Optional;
import java.util.stream.Stream;

/**
 * Ảnh trong một thư mục ở máy, cho lane, CI và E2E ({@code APP_MEDIA_STORAGE=local}, ADR-0008).
 *
 * <p>Object {@code images/<key>.jpg} là file {@code <thư mục>/images/<key>.jpg}. Thư mục mặc định
 * là {@code target/media}, tính từ thư mục chạy của api, nên mỗi lane một thư mục. Key được kiểm
 * trước mọi thao tác, nên không đường dẫn nào ra ngoài {@code images/}.
 */
public final class LocalMediaStorage implements MediaStorage {

  private final Path directory;
  private final Path images;

  public LocalMediaStorage(Path directory) {
    this.directory = directory.toAbsolutePath().normalize();
    this.images = this.directory.resolve("images");
  }

  /** Thư mục gốc, đường dẫn tuyệt đối. */
  public Path directory() {
    return directory;
  }

  @Override
  public void put(String key, byte[] jpeg) {
    Path file = file(key);
    Objects.requireNonNull(jpeg, "jpeg");
    try {
      Files.createDirectories(images);
    } catch (IOException e) {
      throw new MediaStorageException("Cannot create the folder of the images", e);
    }
    try {
      Files.write(file, jpeg, StandardOpenOption.CREATE_NEW, StandardOpenOption.WRITE);
    } catch (FileAlreadyExistsException e) {
      throw new MediaStorageException("The image " + key + " already exists", e);
    } catch (IOException e) {
      throw new MediaStorageException("Cannot write the image " + key, e);
    }
  }

  @Override
  public Optional<byte[]> get(String key) {
    Path file = file(key);
    try {
      return Optional.of(Files.readAllBytes(file));
    } catch (NoSuchFileException e) {
      return Optional.empty();
    } catch (IOException e) {
      throw new MediaStorageException("Cannot read the image " + key, e);
    }
  }

  @Override
  public void delete(String key) {
    Path file = file(key);
    try {
      Files.deleteIfExists(file);
    } catch (IOException e) {
      throw new MediaStorageException("Cannot delete the image " + key, e);
    }
  }

  @Override
  public List<StoredMedia> list(String keyPrefix) {
    MediaKeys.requireValidPrefix(keyPrefix);
    if (Files.notExists(images)) {
      return List.of();
    }
    try (Stream<Path> files = Files.list(images)) {
      return files
          .filter(path -> Files.isRegularFile(path, LinkOption.NOFOLLOW_LINKS))
          .flatMap(path -> storedMedia(path, keyPrefix).stream())
          .sorted(Comparator.comparing(StoredMedia::key))
          .toList();
    } catch (IOException e) {
      throw new MediaStorageException("Cannot list the images", e);
    }
  }

  /**
   * Các lane có thể dùng chung một thư mục ({@code APP_MEDIA_LOCAL_DIR}), mỗi lane một database:
   * object không có dòng ở database này có thể là ảnh của lane khác.
   */
  @Override
  public boolean isDedicatedToOneDatabase() {
    return false;
  }

  private Optional<StoredMedia> storedMedia(Path path, String keyPrefix) {
    String objectName = MediaKeys.OBJECT_PREFIX + path.getFileName();
    return MediaKeys.keyOfObjectName(objectName)
        .filter(key -> key.startsWith(keyPrefix))
        .map(key -> new StoredMedia(key, lastModified(path)));
  }

  private static Instant lastModified(Path path) {
    try {
      return Files.getLastModifiedTime(path, LinkOption.NOFOLLOW_LINKS).toInstant();
    } catch (IOException e) {
      throw new MediaStorageException("Cannot read the time of an image", e);
    }
  }

  /** Thư mục gốc, cho log lúc khởi động. */
  @Override
  public String toString() {
    return "LocalMediaStorage[directory=" + directory + "]";
  }

  /** File của key, sau khi kiểm key: 32 chữ hex không có dấu chấm hay gạch chéo nào. */
  private Path file(String key) {
    return images.resolve(MediaKeys.requireValid(key) + MediaKeys.EXTENSION);
  }
}
