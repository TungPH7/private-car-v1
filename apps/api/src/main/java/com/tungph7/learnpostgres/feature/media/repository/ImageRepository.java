package com.tungph7.learnpostgres.feature.media.repository;

import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.Collection;
import java.util.HashSet;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

/**
 * Bảng {@code app.images} của V22: key của object trên nơi lưu, rộng, cao, kiểu và cỡ của bản chuẩn
 * hóa, không có byte ảnh (NFR15, NFR19 của PCAR-52). SQL thẳng, không qua entity.
 */
@Repository
public class ImageRepository {

  /** Số key mỗi truy vấn {@code IN} của {@link #findStorageKeysAmong}. */
  public static final int KEYS_PER_QUERY = 500;

  private final JdbcClient jdbc;

  public ImageRepository(JdbcClient jdbc) {
    this.jdbc = jdbc;
  }

  /**
   * Ghi một ảnh chưa gắn: {@code attached_at} và {@code retired_at} trống, nên việc dọn xóa nó sau
   * 24 giờ nếu không tuyến hay địa điểm nào gắn nó (NFR20). Id do DB sinh ({@code
   * app.gen_uuid_v7()}).
   *
   * @param storageKey key của object {@code images/<key>.jpg} đã đưa lên nơi lưu
   * @param contentType kiểu của file đã đưa lên
   * @param width chiều rộng, px
   * @param height chiều cao, px
   * @param byteSize cỡ của file đã đưa lên, byte
   * @param uploadedBy tài khoản tải lên, ghi vào {@code created_by} và {@code updated_by}
   * @return id của dòng mới
   */
  public UUID insertUnattached(
      String storageKey, String contentType, int width, int height, int byteSize, UUID uploadedBy) {
    return jdbc.sql(
            """
            INSERT INTO app.images
                (storage_key, content_type, width, height, byte_size, created_by, updated_by)
            VALUES
                (:storageKey, :contentType, :width, :height, :byteSize, :uploadedBy, :uploadedBy)
            RETURNING id
            """)
        .param("storageKey", storageKey)
        .param("contentType", contentType)
        .param("width", width)
        .param("height", height)
        .param("byteSize", byteSize)
        .param("uploadedBy", uploadedBy.toString())
        .query(UUID.class)
        .single();
  }

  // ---- gắn và thôi dùng (mục "Ảnh" của plan PCAR-52, phần Gắn và thôi dùng) ----

  /**
   * Gắn ảnh {@code id} khi nó còn chưa gắn, trong transaction đang chạy. Một câu lệnh vừa kiểm vừa
   * ghi: hai lần lưu cùng gắn một ảnh thì lần sau chờ khóa dòng của lần trước, rồi không khớp; việc
   * dọn chờ lần gắn commit, rồi không xóa ảnh đã gắn.
   *
   * @param attachedBy tài khoản đang lưu, ghi vào {@code updated_by}
   * @return {@code false} khi không có ảnh chưa gắn nào mang id đó: ảnh đã gắn ở đâu đó, đã thôi
   *     dùng, đã bị dọn, hay chưa từng có
   */
  public boolean attach(UUID id, UUID attachedBy) {
    return jdbc.sql(
                """
                UPDATE app.images
                SET attached_at = now(), updated_by = :attachedBy
                WHERE id = :id
                  AND attached_at IS NULL
                """)
            .param("id", id)
            .param("attachedBy", attachedBy.toString())
            .update()
        == 1;
  }

  /**
   * Cho ảnh {@code id} thôi dùng, trong transaction đang chạy: việc dọn xóa nó sau 30 ngày (NFR20).
   * Ảnh đã thôi dùng giữ {@code retired_at} cũ.
   *
   * @param retiredBy tài khoản đang lưu, ghi vào {@code updated_by}
   */
  public void retire(UUID id, UUID retiredBy) {
    jdbc.sql(
            """
            UPDATE app.images
            SET retired_at = now(), updated_by = :retiredBy
            WHERE id = :id
              AND retired_at IS NULL
            """)
        .param("id", id)
        .param("retiredBy", retiredBy.toString())
        .update();
  }

  // ---- dọn (NFR20; mục "Ảnh" của plan PCAR-52, phần Dọn) ----------------

  /**
   * Id của tối đa {@code limit} ảnh chưa gắn, tải lên trước {@code cutoff}, cũ nhất trước. Đọc theo
   * index {@code images (attached_at, created_at)}.
   */
  public List<UUID> findUnattachedCreatedBefore(Instant cutoff, int limit) {
    return jdbc.sql(
            """
            SELECT id
            FROM app.images
            WHERE attached_at IS NULL
              AND created_at < :cutoff
            ORDER BY created_at
            LIMIT :limit
            """)
        .param("cutoff", utc(cutoff))
        .param("limit", limit)
        .query(UUID.class)
        .list();
  }

  /**
   * Id của tối đa {@code limit} ảnh thôi dùng trước {@code cutoff}, cũ nhất trước. Bảng nhỏ (mỗi
   * tuyến và địa điểm một ảnh, cộng ảnh cũ của 30 ngày), nên không cần index trên {@code
   * retired_at}.
   */
  public List<UUID> findRetiredBefore(Instant cutoff, int limit) {
    return jdbc.sql(
            """
            SELECT id
            FROM app.images
            WHERE retired_at < :cutoff
            ORDER BY retired_at
            LIMIT :limit
            """)
        .param("cutoff", utc(cutoff))
        .param("limit", limit)
        .query(UUID.class)
        .list();
  }

  /**
   * Xóa dòng của ảnh {@code id} khi nó vẫn chưa gắn và tải lên trước {@code cutoff}: điều kiện được
   * kiểm lại lúc xóa, nên ảnh vừa được gắn sau lần tìm không bị xóa.
   *
   * @return key của ảnh đã xóa; rỗng khi không còn dòng nào khớp, như khi bản api khác vừa xóa nó
   * @throws org.springframework.dao.DataIntegrityViolationException khi tuyến hay địa điểm còn trỏ
   *     tới ảnh: khóa ngoại {@code ON DELETE RESTRICT} chặn, và transaction phải rollback
   */
  public Optional<String> deleteIfUnattachedCreatedBefore(UUID id, Instant cutoff) {
    return jdbc.sql(
            """
            DELETE FROM app.images
            WHERE id = :id
              AND attached_at IS NULL
              AND created_at < :cutoff
            RETURNING storage_key
            """)
        .param("id", id)
        .param("cutoff", utc(cutoff))
        .query(String.class)
        .optional();
  }

  /**
   * Xóa dòng của ảnh {@code id} khi nó vẫn thôi dùng từ trước {@code cutoff}, kiểm lại lúc xóa.
   *
   * @return key của ảnh đã xóa; rỗng khi không còn dòng nào khớp
   * @throws org.springframework.dao.DataIntegrityViolationException khi tuyến hay địa điểm còn trỏ
   *     tới ảnh, dù {@code retired_at} có giá trị
   */
  public Optional<String> deleteIfRetiredBefore(UUID id, Instant cutoff) {
    return jdbc.sql(
            """
            DELETE FROM app.images
            WHERE id = :id
              AND retired_at < :cutoff
            RETURNING storage_key
            """)
        .param("id", id)
        .param("cutoff", utc(cutoff))
        .query(String.class)
        .optional();
  }

  /** Các key trong {@code storageKeys} có dòng {@code app.images}. Hỏi theo từng lô. */
  public Set<String> findStorageKeysAmong(Collection<String> storageKeys) {
    List<String> keys = List.copyOf(storageKeys);
    Set<String> found = new HashSet<>();
    for (int from = 0; from < keys.size(); from += KEYS_PER_QUERY) {
      List<String> batch = keys.subList(from, Math.min(from + KEYS_PER_QUERY, keys.size()));
      found.addAll(
          jdbc.sql("SELECT storage_key FROM app.images WHERE storage_key IN (:keys)")
              .param("keys", batch)
              .query(String.class)
              .list());
    }
    return found;
  }

  /** {@code true} khi bảng có ít nhất một ảnh, ở bất kỳ trạng thái nào. */
  public boolean existsAny() {
    return jdbc.sql("SELECT EXISTS (SELECT 1 FROM app.images)").query(Boolean.class).single();
  }

  private static OffsetDateTime utc(Instant instant) {
    return OffsetDateTime.ofInstant(instant, ZoneOffset.UTC);
  }
}
