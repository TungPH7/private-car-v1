package com.tungph7.learnpostgres.feature.fleet.repository;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.jdbc.test.autoconfigure.AutoConfigureTestDatabase;
import org.springframework.boot.jdbc.test.autoconfigure.JdbcTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.simple.JdbcClient;

import com.tungph7.learnpostgres.AbstractContainerBaseTest;
import com.tungph7.learnpostgres.feature.fleet.domain.DriverPhotoFile;
import com.tungph7.learnpostgres.feature.fleet.domain.DriverPhotoSize;

/**
 * Câu truy vấn của ảnh chân dung (NFR6, NFR9 của PCAR-154, ADR-0011): công khai chỉ khi tài xế đang
 * hiện VÀ còn đồng ý, ở cả hai cỡ. Chạy trong transaction của {@code @JdbcTest}, rollback ở cuối.
 */
@JdbcTest
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@Import(DriverPhotoRepository.class)
class DriverPhotoRepositoryJdbcTest extends AbstractContainerBaseTest {

  private static final String PHOTO_KEY = "0a".repeat(16);
  private static final byte[] LARGE = {1, 2, 3};
  private static final byte[] SMALL = {4, 5};

  @Autowired JdbcClient jdbc;
  @Autowired DriverPhotoRepository repository;

  private UUID photo;

  @BeforeEach
  void insertPhoto() {
    photo = repository.insert(PHOTO_KEY, LARGE, SMALL, 840, 1050);
  }

  private static DriverPhotoFile file(DriverPhotoSize size) {
    return new DriverPhotoFile(PHOTO_KEY, size);
  }

  private static byte[] bytesOf(DriverPhotoSize size) {
    return size == DriverPhotoSize.SMALL ? SMALL : LARGE;
  }

  private UUID insertVisibleDriver(UUID photoId) {
    return jdbc.sql(
            """
            INSERT INTO app.drivers (first_name, driving_since, home_place, languages, photo_id,
                                     consented_on, is_visible, position)
            VALUES ('Demo', 2012, 'hue', '{en}', ?, DATE '2026-12-01', true, 1)
            RETURNING id
            """)
        .param(photoId)
        .query(UUID.class)
        .single();
  }

  private void updateDrivers(String assignment) {
    jdbc.sql("UPDATE app.drivers SET " + assignment).update();
  }

  @ParameterizedTest
  @EnumSource
  @DisplayName("Tài xế đang hiện và còn đồng ý: ảnh công khai, đúng cỡ được hỏi")
  void findPublic_givesThePhotoOfAVisibleDriver(DriverPhotoSize size) {
    insertVisibleDriver(photo);

    assertThat(repository.findPublic(file(size))).contains(bytesOf(size));
  }

  @ParameterizedTest
  @EnumSource
  @DisplayName("Ảnh chưa gắn vào ai: không công khai, admin đọc được")
  void findPublic_ofAPhotoOfNobody_isEmpty(DriverPhotoSize size) {
    insertVisibleDriver(repository.insert("0b".repeat(16), LARGE, SMALL, 840, 1050));

    assertThat(repository.findPublic(file(size))).isEmpty();
    assertThat(repository.find(file(size))).contains(bytesOf(size));
  }

  @ParameterizedTest
  @EnumSource
  @DisplayName("Tài xế bị ẩn mà vẫn đồng ý: không công khai, admin đọc được; bật lại thì hiện lại")
  void findPublic_ofAHiddenDriver_isEmptyUntilShownAgain(DriverPhotoSize size) {
    insertVisibleDriver(photo);

    updateDrivers("is_visible = false");

    assertThat(repository.findPublic(file(size))).isEmpty();
    assertThat(repository.find(file(size))).contains(bytesOf(size));

    updateDrivers("is_visible = true");
    assertThat(repository.findPublic(file(size))).contains(bytesOf(size));
  }

  /**
   * CHECK của DB không cho dòng "đang hiện mà hết đồng ý", nên test bỏ CHECK đó trong transaction
   * của nó: câu truy vấn phải tự lọc đồng ý, không tin riêng công tắc (NFR6).
   */
  @ParameterizedTest
  @EnumSource
  @DisplayName("Công tắc còn bật mà hết đồng ý: không công khai, dù DB để lọt dòng như vậy")
  void findPublic_withoutConsent_isEmptyEvenWhenTheSwitchIsOn(DriverPhotoSize size) {
    insertVisibleDriver(photo);
    // Kiểm khóa ngoại và UNIQUE đang chờ lúc commit; còn việc chờ thì Postgres không cho ALTER
    // TABLE.
    jdbc.sql("SET CONSTRAINTS ALL IMMEDIATE").update();
    jdbc.sql("ALTER TABLE app.drivers DROP CONSTRAINT ck_drivers_visible_is_complete").update();

    updateDrivers("consented_on = NULL");

    assertThat(
            jdbc.sql("SELECT is_visible FROM app.drivers WHERE photo_id = ?")
                .param(photo)
                .query(Boolean.class)
                .single())
        .isTrue();
    assertThat(repository.findPublic(file(size))).isEmpty();
    assertThat(repository.find(file(size))).contains(bytesOf(size));
  }

  @ParameterizedTest
  @EnumSource
  @DisplayName("Ảnh đã bị thay: link cũ hết công khai, link mới công khai")
  void findPublic_ofAReplacedPhoto_isEmpty(DriverPhotoSize size) {
    insertVisibleDriver(photo);
    UUID next = repository.insert("0b".repeat(16), LARGE, SMALL, 840, 1050);

    jdbc.sql("UPDATE app.drivers SET photo_id = ?").param(next).update();

    assertThat(repository.findPublic(file(size))).isEmpty();
    assertThat(repository.findPublic(new DriverPhotoFile("0b".repeat(16), size)))
        .contains(bytesOf(size));
  }

  @Test
  @DisplayName("Key không có ảnh nào: cả hai đường đều rỗng")
  void find_anUnknownKey_isEmpty() {
    DriverPhotoFile unknown = new DriverPhotoFile("0c".repeat(16), DriverPhotoSize.LARGE);

    assertThat(repository.find(unknown)).isEmpty();
    assertThat(repository.findPublic(unknown)).isEmpty();
  }
}
