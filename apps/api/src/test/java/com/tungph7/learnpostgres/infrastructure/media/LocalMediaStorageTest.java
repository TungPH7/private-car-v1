package com.tungph7.learnpostgres.infrastructure.media;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.attribute.FileTime;
import java.time.Instant;
import java.util.stream.Stream;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

/** Thư mục ở máy của lane, CI và E2E (ADR-0008, mục "Ảnh" của plan PCAR-52, phần Nơi lưu). */
class LocalMediaStorageTest {

  private static final String KEY = "0123456789abcdef0123456789abcdef";
  private static final String OTHER_KEY = "fedcba9876543210fedcba9876543210";
  private static final byte[] JPEG = {(byte) 0xFF, (byte) 0xD8, (byte) 0xFF, 1, 2, 3};

  @TempDir Path dir;

  private LocalMediaStorage storage() {
    return new LocalMediaStorage(dir);
  }

  @Test
  void put_writesTheBytesToImagesSlashKeyDotJpgUnderTheDirectory() throws IOException {
    storage().put(KEY, JPEG);

    assertThat(dir.resolve("images").resolve(KEY + ".jpg")).hasBinaryContent(JPEG);
  }

  @Test
  void get_afterPut_returnsTheSameBytes() {
    LocalMediaStorage storage = storage();
    storage.put(KEY, JPEG);

    assertThat(storage.get(KEY)).hasValueSatisfying(bytes -> assertThat(bytes).isEqualTo(JPEG));
  }

  @Test
  void get_whenNoObject_isEmpty() {
    assertThat(storage().get(KEY)).isEmpty();
  }

  @Test
  void put_withAKeyThatHasAnObject_throwsAndKeepsTheObject() {
    LocalMediaStorage storage = storage();
    storage.put(KEY, JPEG);

    assertThatThrownBy(() -> storage.put(KEY, new byte[] {9}))
        .isInstanceOf(MediaStorageException.class)
        .hasMessageContaining("already exists");
    assertThat(storage.get(KEY)).hasValueSatisfying(bytes -> assertThat(bytes).isEqualTo(JPEG));
  }

  @Test
  void delete_removesTheObject() {
    LocalMediaStorage storage = storage();
    storage.put(KEY, JPEG);

    storage.delete(KEY);

    assertThat(storage.get(KEY)).isEmpty();
    assertThat(dir.resolve("images").resolve(KEY + ".jpg")).doesNotExist();
  }

  @Test
  void delete_whenNoObject_doesNothing() {
    LocalMediaStorage storage = storage();

    storage.delete(KEY);

    assertThat(storage.get(KEY)).isEmpty();
  }

  @Test
  void list_withEmptyPrefix_returnsEveryObjectSortedByKeyWithItsLastModifiedTime()
      throws IOException {
    LocalMediaStorage storage = storage();
    storage.put(OTHER_KEY, JPEG);
    storage.put(KEY, JPEG);
    Instant modified = Instant.parse("2026-12-01T00:00:00Z");
    Files.setLastModifiedTime(dir.resolve("images").resolve(KEY + ".jpg"), FileTime.from(modified));

    assertThat(storage.list("")).extracting(StoredMedia::key).containsExactly(KEY, OTHER_KEY);
    assertThat(storage.list("").getFirst().lastModified()).isEqualTo(modified);
  }

  @Test
  void list_withPrefix_returnsOnlyTheKeysThatStartWithIt() {
    LocalMediaStorage storage = storage();
    storage.put(KEY, JPEG);
    storage.put(OTHER_KEY, JPEG);

    assertThat(storage.list("fed")).extracting(StoredMedia::key).containsExactly(OTHER_KEY);
    assertThat(storage.list("01")).extracting(StoredMedia::key).containsExactly(KEY);
    assertThat(storage.list("9")).isEmpty();
  }

  @Test
  void list_skipsFilesAndFoldersThatAreNotAnObjectOfAValidKey() throws IOException {
    LocalMediaStorage storage = storage();
    storage.put(KEY, JPEG);
    Path images = dir.resolve("images");
    Files.write(images.resolve("notes.txt"), JPEG);
    Files.write(images.resolve(OTHER_KEY.toUpperCase() + ".jpg"), JPEG);
    Files.write(images.resolve(OTHER_KEY + ".png"), JPEG);
    Files.createDirectories(images.resolve("abcdef0123456789abcdef0123456789.jpg"));

    assertThat(storage.list("")).extracting(StoredMedia::key).containsExactly(KEY);
  }

  @Test
  void list_whenNothingWasEverPut_isEmpty() {
    assertThat(storage().list("")).isEmpty();
  }

  @ParameterizedTest
  @ValueSource(
      strings = {
        "../x",
        "../0123456789abcdef0123456789abcd",
        "0123456789ABCDEF0123456789ABCDEF",
        "0123456789abcdef0123456789abcde"
      })
  void everyOperation_withAMalformedKey_throwsAndTouchesNoFile(String key) throws IOException {
    Path images = Files.createDirectories(dir.resolve("data").resolve("images"));
    Files.write(dir.resolve("data").resolve("x.jpg"), JPEG);
    LocalMediaStorage storage = new LocalMediaStorage(dir.resolve("data"));

    assertThatThrownBy(() -> storage.put(key, JPEG)).isInstanceOf(IllegalArgumentException.class);
    assertThatThrownBy(() -> storage.get(key)).isInstanceOf(IllegalArgumentException.class);
    assertThatThrownBy(() -> storage.delete(key)).isInstanceOf(IllegalArgumentException.class);
    assertThat(images).isEmptyDirectory();
    assertThat(dir.resolve("data").resolve("x.jpg")).hasBinaryContent(JPEG);
    try (Stream<Path> files = Files.list(dir.resolve("data"))) {
      assertThat(files).hasSize(2);
    }
  }

  @Test
  void list_withAMalformedPrefix_throws() {
    assertThatThrownBy(() -> storage().list("../")).isInstanceOf(IllegalArgumentException.class);
  }

  @Test
  void put_whenTheDirectoryCannotBeCreated_throwsMediaStorageException() throws IOException {
    Path file = Files.writeString(dir.resolve("not-a-directory"), "x");
    LocalMediaStorage storage = new LocalMediaStorage(file);

    assertThatThrownBy(() -> storage.put(KEY, JPEG))
        .isInstanceOf(MediaStorageException.class)
        .hasCauseInstanceOf(IOException.class);
  }

  @Test
  void get_whenTheObjectCannotBeRead_throwsMediaStorageException() throws IOException {
    Files.createDirectories(dir.resolve("images").resolve(KEY + ".jpg"));

    assertThatThrownBy(() -> storage().get(KEY))
        .isInstanceOf(MediaStorageException.class)
        .hasCauseInstanceOf(IOException.class);
  }

  @Test
  void list_whenImagesIsAFile_throwsMediaStorageException() throws IOException {
    Files.writeString(dir.resolve("images"), "x");

    assertThatThrownBy(() -> storage().list(""))
        .isInstanceOf(MediaStorageException.class)
        .hasCauseInstanceOf(IOException.class);
  }

  @Test
  void constructor_withRelativeDirectory_resolvesItFromTheWorkingDirectory() {
    LocalMediaStorage storage = new LocalMediaStorage(Path.of("target", "media"));

    assertThat(storage.directory())
        .isAbsolute()
        .isEqualTo(Path.of("target", "media").toAbsolutePath().normalize());
  }

  @Test
  void toString_namesTheAbsoluteDirectory() {
    assertThat(storage())
        .hasToString("LocalMediaStorage[directory=" + dir.toAbsolutePath().normalize() + "]");
  }
}
