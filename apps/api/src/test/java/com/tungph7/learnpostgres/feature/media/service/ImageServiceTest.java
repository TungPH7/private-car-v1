package com.tungph7.learnpostgres.feature.media.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import java.nio.charset.StandardCharsets;
import java.nio.file.Path;
import java.util.UUID;

import org.assertj.core.api.InstanceOfAssertFactories;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.api.io.TempDir;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.mockito.ArgumentCaptor;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.dao.DataAccessResourceFailureException;
import org.springframework.transaction.support.TransactionOperations;

import com.tungph7.learnpostgres.common.error.BusinessException;
import com.tungph7.learnpostgres.common.error.ErrorCode;
import com.tungph7.learnpostgres.feature.media.dto.UploadedImageResponse;
import com.tungph7.learnpostgres.feature.media.repository.ImageRepository;
import com.tungph7.learnpostgres.infrastructure.media.LocalMediaStorage;
import com.tungph7.learnpostgres.infrastructure.media.MediaKeys;
import com.tungph7.learnpostgres.infrastructure.media.MediaStorage;
import com.tungph7.learnpostgres.infrastructure.media.MediaStorageException;

/**
 * Tải ảnh lên và đọc ảnh (API Contract "Ảnh" của plan PCAR-52): chuẩn hóa thật, nơi lưu là thư mục
 * tạm của {@link LocalMediaStorage}, và bảng {@code app.images} là mock. Ghi dòng thật trên
 * Postgres có ở {@code ImageIntegrationTest}.
 */
@ExtendWith(OutputCaptureExtension.class)
class ImageServiceTest {

  private static final UUID ADMIN = UUID.fromString("0193d5b2-7c00-7000-8000-000000000001");
  private static final UUID IMAGE_ID = UUID.fromString("0193d5b2-7c00-7000-8000-0000000000aa");
  private static final String STORED_HEX = "0123456789abcdef0123456789abcdef";

  @TempDir Path folder;

  private final ImageRepository repository = mock(ImageRepository.class);

  private ImageService service(MediaStorage storage) {
    return new ImageService(
        new ImageNormalizer(), storage, repository, TransactionOperations.withoutTransaction());
  }

  private static byte[] jpeg(int width, int height) {
    return ImageFixtures.jpeg(ImageFixtures.rgb(width, height, (x, y) -> ImageFixtures.RED));
  }

  // ============================================================
  // upload
  // ============================================================

  @Test
  void upload_aJpeg_storesTheNormalizedJpegUnderANewKeyAndRecordsItUnattached() {
    LocalMediaStorage storage = new LocalMediaStorage(folder);
    when(repository.insertUnattached(anyString(), any(), eq(ADMIN))).thenReturn(IMAGE_ID);

    UploadedImageResponse uploaded = service(storage).upload(ADMIN, jpeg(300, 200));

    assertThat(uploaded.id()).isEqualTo(IMAGE_ID);
    assertThat(MediaKeys.isValid(uploaded.key())).isTrue();
    assertThat(uploaded.width()).isEqualTo(300);
    assertThat(uploaded.height()).isEqualTo(200);
    byte[] stored = storage.get(uploaded.key()).orElseThrow();
    assertThat(stored).startsWith(0xFF, 0xD8, 0xFF);
    ArgumentCaptor<NormalizedImage> recorded = ArgumentCaptor.forClass(NormalizedImage.class);
    verify(repository).insertUnattached(eq(uploaded.key()), recorded.capture(), eq(ADMIN));
    assertThat(recorded.getValue().bytes()).isEqualTo(stored);
    assertThat(recorded.getValue().width()).isEqualTo(300);
    assertThat(recorded.getValue().height()).isEqualTo(200);
    assertThat(recorded.getValue().contentType()).isEqualTo("image/jpeg");
  }

  /**
   * NFR7 đo cả request; log cho biết phần nào tốn giờ, như lần chuẩn hóa hay lần đưa lên S3 (QA
   * fail của PCAR-59). Không có key: ai biết key thì đọc được ảnh.
   */
  @Test
  void upload_aJpeg_logsHowLongNormalizingAndStoringTook(CapturedOutput output) {
    LocalMediaStorage storage = new LocalMediaStorage(folder);
    when(repository.insertUnattached(anyString(), any(), eq(ADMIN))).thenReturn(IMAGE_ID);

    UploadedImageResponse uploaded = service(storage).upload(ADMIN, jpeg(300, 200));

    assertThat(output.getOut())
        .containsPattern(
            "Image "
                + IMAGE_ID
                + " uploaded by "
                + ADMIN
                + ": 300 x 200 px, \\d+ bytes;"
                + " normalized in \\d+ ms, stored in \\d+ ms")
        .doesNotContain(uploaded.key());
  }

  @Test
  void upload_aPngWiderThan2048_givesTheSizeOfTheNormalizedImage() {
    LocalMediaStorage storage = new LocalMediaStorage(folder);
    when(repository.insertUnattached(anyString(), any(), eq(ADMIN))).thenReturn(IMAGE_ID);
    byte[] png = ImageFixtures.png(ImageFixtures.rgb(3000, 1000, (x, y) -> ImageFixtures.BLUE));

    UploadedImageResponse uploaded = service(storage).upload(ADMIN, png);

    assertThat(uploaded.width()).isEqualTo(2048);
    assertThat(uploaded.height()).isEqualTo(683);
  }

  @Test
  void upload_theSameFileTwice_givesTwoKeysAndNeverOverwrites() {
    LocalMediaStorage storage = new LocalMediaStorage(folder);
    when(repository.insertUnattached(anyString(), any(), eq(ADMIN))).thenReturn(IMAGE_ID);
    byte[] file = jpeg(64, 64);

    String first = service(storage).upload(ADMIN, file).key();
    String second = service(storage).upload(ADMIN, file).key();

    assertThat(first).isNotEqualTo(second);
    assertThat(storage.list("")).hasSize(2);
  }

  @Test
  void upload_aFileThatIsNoImage_storesAndRecordsNothing() {
    LocalMediaStorage storage = new LocalMediaStorage(folder);
    byte[] text = "not an image at all".getBytes(StandardCharsets.US_ASCII);

    assertThatThrownBy(() -> service(storage).upload(ADMIN, text))
        .isInstanceOfSatisfying(
            BusinessException.class,
            e -> assertThat(e.getCode()).isEqualTo(ErrorCode.IMAGE_TYPE_UNSUPPORTED));
    assertThat(storage.list("")).isEmpty();
    verifyNoInteractions(repository);
  }

  @Test
  void upload_whenTheStorageFails_isUnavailableAndRecordsNothing() {
    MediaStorage storage = mock(MediaStorage.class);
    doThrow(new MediaStorageException("Cannot write the image", new RuntimeException("S3 down")))
        .when(storage)
        .put(anyString(), any());

    assertThatThrownBy(() -> service(storage).upload(ADMIN, jpeg(64, 64)))
        .isInstanceOfSatisfying(
            BusinessException.class,
            e -> {
              assertThat(e.getCode()).isEqualTo(ErrorCode.IMAGE_STORAGE_UNAVAILABLE);
              assertThat(e.getStatus().value()).isEqualTo(503);
            });
    verifyNoInteractions(repository);
  }

  /**
   * NFR17: nơi lưu không nằm trong transaction. Ghi dòng lỗi thì object vừa đưa lên là ảnh không
   * được lưu, và việc dọn (NFR20) xóa nó; api không xóa ngay, vì một lỗi sau khi commit đã xong thì
   * xóa object sẽ làm dòng đó trỏ vào ảnh không còn.
   */
  @Test
  void upload_whenTheRowCannotBeWritten_failsAndLeavesTheObjectToTheCleanup() {
    LocalMediaStorage storage = new LocalMediaStorage(folder);
    when(repository.insertUnattached(anyString(), any(), eq(ADMIN)))
        .thenThrow(new DataAccessResourceFailureException("database down"));

    assertThatThrownBy(() -> service(storage).upload(ADMIN, jpeg(64, 64)))
        .isInstanceOf(DataAccessResourceFailureException.class);
    assertThat(storage.list("")).hasSize(1);
  }

  // ============================================================
  // read
  // ============================================================

  @Test
  void read_aStoredKey_givesItsBytes() {
    LocalMediaStorage storage = new LocalMediaStorage(folder);
    byte[] bytes = jpeg(16, 16);
    storage.put(STORED_HEX, bytes);

    assertThat(service(storage).read(STORED_HEX)).isEqualTo(bytes);
  }

  @Test
  void read_aWellFormedKeyWithNoImage_isNotFound() {
    LocalMediaStorage storage = new LocalMediaStorage(folder);

    assertThatThrownBy(() -> service(storage).read(STORED_HEX))
        .isInstanceOfSatisfying(
            BusinessException.class,
            e -> {
              assertThat(e.getCode()).isEqualTo(ErrorCode.RESOURCE_NOT_FOUND);
              assertThat(e.getStatus().value()).isEqualTo(404);
            });
  }

  @ParameterizedTest
  @ValueSource(
      strings = {
        "",
        "../x",
        "..",
        "0123456789ABCDEF0123456789ABCDEF",
        "0123456789abcdef0123456789abcde",
        "0123456789abcdef0123456789abcdef0",
        "0123456789abcdef0123456789abcdeg",
        "images/0123456789abcdef0123456789abcdef",
        "0123456789abcdef0123456789abcdef.jpg",
        "0123456789abcdef0123456789abcdef\n"
      })
  void read_aMalformedKey_isNotFoundWithoutAskingTheStorage(String key) {
    MediaStorage storage = mock(MediaStorage.class);

    assertThatThrownBy(() -> service(storage).read(key))
        .isInstanceOfSatisfying(
            BusinessException.class,
            e -> assertThat(e.getCode()).isEqualTo(ErrorCode.RESOURCE_NOT_FOUND));
    verifyNoInteractions(storage);
  }

  @Test
  void read_whenTheStorageFails_isUnavailable() {
    MediaStorage storage = mock(MediaStorage.class);
    when(storage.get(STORED_HEX))
        .thenThrow(new MediaStorageException("Cannot read the image", new RuntimeException()));

    assertThatThrownBy(() -> service(storage).read(STORED_HEX))
        .isInstanceOfSatisfying(
            BusinessException.class,
            e -> assertThat(e.getCode()).isEqualTo(ErrorCode.IMAGE_STORAGE_UNAVAILABLE));
  }

  // ============================================================
  // replace: gắn và thôi dùng (mục "Ảnh" của plan, phần Gắn và thôi dùng; NFR17)
  // ============================================================

  private static final UUID CURRENT = UUID.fromString("0193d5b2-7c00-7000-8000-0000000000c1");
  private static final UUID CHOSEN = UUID.fromString("0193d5b2-7c00-7000-8000-0000000000c2");

  @Test
  void replace_keepingTheCurrentImage_changesNoImage() {
    service(mock(MediaStorage.class)).replace(CURRENT, CURRENT, "imageId", ADMIN);

    verifyNoInteractions(repository);
  }

  @Test
  void replace_withoutAnImageBeforeOrAfter_changesNoImage() {
    service(mock(MediaStorage.class)).replace(null, null, "imageId", ADMIN);

    verifyNoInteractions(repository);
  }

  @Test
  void replace_anUnattachedImageOnAPlaceWithoutImage_attachesIt() {
    when(repository.attach(CHOSEN, ADMIN)).thenReturn(true);

    service(mock(MediaStorage.class)).replace(null, CHOSEN, "imageId", ADMIN);

    verify(repository).attach(CHOSEN, ADMIN);
    verify(repository, never()).retire(any(), any());
  }

  @Test
  void replace_theCurrentImageWithANewOne_attachesTheNewOneAndRetiresTheCurrentOne() {
    when(repository.attach(CHOSEN, ADMIN)).thenReturn(true);

    service(mock(MediaStorage.class)).replace(CURRENT, CHOSEN, "coverImageId", ADMIN);

    verify(repository).attach(CHOSEN, ADMIN);
    verify(repository).retire(CURRENT, ADMIN);
  }

  @Test
  void replace_theCurrentImageWithNone_retiresTheCurrentOne() {
    service(mock(MediaStorage.class)).replace(CURRENT, null, "imageId", ADMIN);

    verify(repository).retire(CURRENT, ADMIN);
    verify(repository, never()).attach(any(), any());
  }

  @Test
  void replace_withAnImageThatCannotBeAttached_isRejectedAtTheFieldAndRetiresNothing() {
    when(repository.attach(CHOSEN, ADMIN)).thenReturn(false);

    assertThatThrownBy(
            () -> service(mock(MediaStorage.class)).replace(CURRENT, CHOSEN, "imageId", ADMIN))
        .isInstanceOfSatisfying(
            BusinessException.class,
            e -> {
              assertThat(e.getCode()).isEqualTo(ErrorCode.VALIDATION_FAILED);
              assertThat(e.getStatus().value()).isEqualTo(400);
              assertThat(e.getProperties().get("errors"))
                  .asInstanceOf(InstanceOfAssertFactories.LIST)
                  .singleElement()
                  .asInstanceOf(InstanceOfAssertFactories.MAP)
                  .containsEntry("field", "imageId")
                  .containsEntry("rejectedValue", CHOSEN.toString())
                  .containsEntry("message", ImageService.NOT_ATTACHABLE);
            });
    verify(repository, never()).retire(any(), any());
  }
}
