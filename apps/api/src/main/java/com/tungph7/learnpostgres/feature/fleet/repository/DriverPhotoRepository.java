package com.tungph7.learnpostgres.feature.fleet.repository;

import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import com.tungph7.learnpostgres.feature.fleet.domain.DriverPhotoFile;
import com.tungph7.learnpostgres.feature.fleet.domain.DriverPhotoSize;

/**
 * Bảng {@code app.driver_photos} của V28: ảnh chân dung nằm trong Postgres (ADR-0011). SQL thẳng,
 * không qua entity, nên byte ảnh không vào persistence context.
 */
@Repository
public class DriverPhotoRepository {

  private final JdbcClient jdbc;

  public DriverPhotoRepository(JdbcClient jdbc) {
    this.jdbc = jdbc;
  }

  /**
   * Ghi một ảnh chưa gắn vào tài xế nào: việc dọn xóa nó sau 24 giờ nếu không lần lưu nào gắn nó.
   *
   * @param width chiều rộng của {@code large}, px
   * @param height chiều cao của {@code large}, px
   * @return id của dòng mới, do DB sinh
   */
  public UUID insert(String photoKey, byte[] large, byte[] small, int width, int height) {
    return jdbc.sql(
            """
            INSERT INTO app.driver_photos (photo_key, large, small, width, height)
            VALUES (:photoKey, :large, :small, :width, :height)
            RETURNING id
            """)
        .param("photoKey", photoKey)
        .param("large", large)
        .param("small", small)
        .param("width", width)
        .param("height", height)
        .query(UUID.class)
        .single();
  }

  /**
   * Ảnh cho mọi người đọc: chỉ khi tài xế của nó đang hiện VÀ còn đồng ý (NFR6, NFR9). Điều kiện
   * đọc lại từ DB ở mỗi lần hỏi, nên ẩn, rút đồng ý, gỡ hay đổi ảnh thì link cũ mất ngay.
   *
   * @return byte JPEG của cỡ được hỏi; rỗng ở mọi trường hợp khác, không nói vì sao
   */
  public Optional<byte[]> findPublic(DriverPhotoFile file) {
    return jdbc.sql(
            """
            SELECT CASE WHEN :small THEN p.small ELSE p.large END
            FROM app.driver_photos p
            JOIN app.drivers d ON d.photo_id = p.id
            WHERE p.photo_key = :photoKey
              AND d.is_visible
              AND d.consented_on IS NOT NULL
            """)
        .param("small", file.size() == DriverPhotoSize.SMALL)
        .param("photoKey", file.key())
        .query(byte[].class)
        .optional();
  }

  /** Ảnh cho admin: mọi ảnh còn trong bảng, kể cả của tài xế đang ẩn và ảnh chưa gắn. */
  public Optional<byte[]> find(DriverPhotoFile file) {
    return jdbc.sql(
            """
            SELECT CASE WHEN :small THEN p.small ELSE p.large END
            FROM app.driver_photos p
            WHERE p.photo_key = :photoKey
            """)
        .param("small", file.size() == DriverPhotoSize.SMALL)
        .param("photoKey", file.key())
        .query(byte[].class)
        .optional();
  }

  // ---- gắn vào tài xế ----------------------------------------------------------------

  /**
   * Khóa ảnh {@code id} tới hết transaction, để một lần lưu gắn nó vào một tài xế. Việc dọn, hay
   * lần lưu khác chọn cùng ảnh, phải chờ.
   *
   * <p>Hai câu lệnh: câu thứ hai đọc sau khi đã có khóa, nên nó thấy tài xế mà một lần lưu khác vừa
   * gắn ảnh trong lúc câu đầu chờ.
   *
   * @return {@code false} khi không có ảnh đó, hay một tài xế đang dùng nó
   */
  public boolean lockUnattached(UUID id) {
    boolean exists =
        jdbc.sql("SELECT id FROM app.driver_photos WHERE id = :id FOR UPDATE")
            .param("id", id)
            .query(UUID.class)
            .optional()
            .isPresent();
    return exists
        && jdbc.sql("SELECT NOT EXISTS (SELECT 1 FROM app.drivers WHERE photo_id = :id)")
            .param("id", id)
            .query(Boolean.class)
            .single();
  }

  // ---- dọn (NFR13) -----------------------------------------------------------------

  /** Id của tối đa {@code limit} ảnh tải lên trước {@code cutoff} mà không tài xế nào dùng. */
  public List<UUID> findUnattachedCreatedBefore(Instant cutoff, int limit) {
    return jdbc.sql(
            """
            SELECT p.id
            FROM app.driver_photos p
            WHERE p.created_at < :cutoff
              AND NOT EXISTS (SELECT 1 FROM app.drivers d WHERE d.photo_id = p.id)
            ORDER BY p.created_at
            LIMIT :limit
            """)
        .param("cutoff", OffsetDateTime.ofInstant(cutoff, ZoneOffset.UTC))
        .param("limit", limit)
        .query(UUID.class)
        .list();
  }

  /**
   * Xóa ảnh {@code id} khi vẫn chưa tài xế nào dùng nó, kiểm lại lúc xóa.
   *
   * @return {@code false} khi ảnh vừa được gắn, hay bản api khác vừa xóa nó
   * @throws org.springframework.dao.DataIntegrityViolationException khi một lần lưu gắn ảnh đúng
   *     lúc này: khóa ngoại {@code ON DELETE RESTRICT} giữ ảnh, và transaction phải rollback
   */
  public boolean deleteIfUnattached(UUID id) {
    return jdbc.sql(
                """
                DELETE FROM app.driver_photos p
                WHERE p.id = :id
                  AND NOT EXISTS (SELECT 1 FROM app.drivers d WHERE d.photo_id = p.id)
                """)
            .param("id", id)
            .update()
        == 1;
  }
}
