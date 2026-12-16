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

  private static final String IMAGE_HEX = "0123456789abcdef0123456789abcdef";
  private static final String OTHER_IMAGE_HEX = "fedcba9876543210fedcba9876543210";
  private static final byte[] JPEG = {(byte) 0xFF, (byte) 0xD8, (byte) 0xFF, 1, 2, 3};

  @TempDir Path dir;

  private LocalMediaStorage storage() {
    return new LocalMediaStorage(dir);
  }

  @Test
  void warmUp_writesNothing() {
    storage().warmUp();

    assertThat(dir).isEmptyDirectory();
  }

  @Test
  void put_writesTheBytesToImagesSlashKeyDotJpgUnderTheDirectory() throws IOException {
    storage().put(IMAGE_HEX, JPEG);

    assertThat(dir.resolve("images").resolve(IMAGE_HEX + ".jpg")).hasBinaryContent(JPEG);
  }

  @Test
  void get_afterPut_returnsTheSameBytes() {
    LocalMediaStorage storage = storage();
    storage.put(IMAGE_HEX, JPEG);

    assertThat(storage.get(IMAGE_HEX))
        .hasValueSatisfying(bytes -> assertThat(bytes).isEqualTo(JPEG));
  }

  @Test
  void get_whenNoObject_isEmpty() {
    assertThat(storage().get(IMAGE_HEX)).isEmpty();
  }

  @Test
  void put_withAKeyThatHasAnObject_throwsAndKeepsTheObject() {
    LocalMediaStorage storage = storage();
    storage.put(IMAGE_HEX, JPEG);

    assertThatThrownBy(() -> storage.put(IMAGE_HEX, new byte[] {9}))
        .isInstanceOf(MediaStorageException.class)
        .hasMessageContaining("already exists");
    assertThat(storage.get(IMAGE_HEX))
        .hasValueSatisfying(bytes -> assertThat(bytes).isEqualTo(JPEG));
  }

  @Test
  void delete_removesTheObject() {
    LocalMediaStorage storage = storage();
    storage.put(IMAGE_HEX, JPEG);

    storage.delete(IMAGE_HEX);

    assertThat(storage.get(IMAGE_HEX)).isEmpty();
    assertThat(dir.resolve("images").resolve(IMAGE_HEX + ".jpg")).doesNotExist();
  }

  @Test
  void delete_whenNoObject_doesNothing() {
    LocalMediaStorage storage = storage();

    storage.delete(IMAGE_HEX);

    assertThat(storage.get(IMAGE_HEX)).isEmpty();
  }

  @Test
  void list_withEmptyPrefix_returnsEveryObjectSortedByKeyWithItsLastModifiedTime()
      throws IOException {
    LocalMediaStorage storage = storage();
    storage.put(OTHER_IMAGE_HEX, JPEG);
    storage.put(IMAGE_HEX, JPEG);
    Instant modified = Instant.parse("2026-12-01T00:00:00Z");
    Files.setLastModifiedTime(
        dir.resolve("images").resolve(IMAGE_HEX + ".jpg"), FileTime.from(modified));

    assertThat(storage.list(""))
        .extracting(StoredMedia::key)
        .containsExactly(IMAGE_HEX, OTHER_IMAGE_HEX);
    assertThat(storage.list("").getFirst().lastModified()).isEqualTo(modified);
  }

  @Test
  void list_withPrefix_returnsOnlyTheKeysThatStartWithIt() {
    LocalMediaStorage storage = storage();
    storage.put(IMAGE_HEX, JPEG);
    storage.put(OTHER_IMAGE_HEX, JPEG);

    assertThat(storage.list("fed")).extracting(StoredMedia::key).containsExactly(OTHER_IMAGE_HEX);
    assertThat(storage.list("01")).extracting(StoredMedia::key).containsExactly(IMAGE_HEX);
    assertThat(storage.list("9")).isEmpty();
  }

  @Test
  void list_skipsFilesAndFoldersThatAreNotAnObjectOfAValidKey() throws IOException {
    LocalMediaStorage storage = storage();
    storage.put(IMAGE_HEX, JPEG);
    Path images = dir.resolve("images");
    Files.write(images.resolve("notes.txt"), JPEG);
    Files.write(images.resolve(OTHER_IMAGE_HEX.toUpperCase() + ".jpg"), JPEG);
    Files.write(images.resolve(OTHER_IMAGE_HEX + ".png"), JPEG);
    Files.createDirectories(images.resolve("abcdef0123456789abcdef0123456789.jpg"));

    assertThat(storage.list("")).extracting(StoredMedia::key).containsExactly(IMAGE_HEX);
  }

  @Test
  void list_whenNothingWasEverPut_isEmpty() {
    assertThat(storage().list("")).isEmpty();
  }

  @Test
  void isDedicatedToOneDatabase_isFalse_becauseLanesMayShareTheFolder() {
    assertThat(storage().isDedicatedToOneDatabase()).isFalse();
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

    assertThatThrownBy(() -> storage.put(IMAGE_HEX, JPEG))
        .isInstanceOf(MediaStorageException.class)
        .hasCauseInstanceOf(IOException.class);
  }

  @Test
  void get_whenTheObjectCannotBeRead_throwsMediaStorageException() throws IOException {
    Files.createDirectories(dir.resolve("images").resolve(IMAGE_HEX + ".jpg"));

    assertThatThrownBy(() -> storage().get(IMAGE_HEX))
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
