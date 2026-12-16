package com.tungph7.learnpostgres.feature.media.repository;

import java.util.UUID;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import com.tungph7.learnpostgres.feature.media.service.NormalizedImage;

/**
 * Bảng {@code app.images} của V22: key của object trên nơi lưu, rộng, cao, kiểu và cỡ của bản chuẩn
 * hóa, không có byte ảnh (NFR15, NFR19 của PCAR-52). SQL thẳng, không qua entity.
 */
@Repository
public class ImageRepository {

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
   * @param image bản chuẩn hóa đã đưa lên
   * @param uploadedBy tài khoản tải lên, ghi vào {@code created_by} và {@code updated_by}
   * @return id của dòng mới
   */
  public UUID insertUnattached(String storageKey, NormalizedImage image, UUID uploadedBy) {
    return jdbc.sql(
            """
            INSERT INTO app.images
                (storage_key, content_type, width, height, byte_size, created_by, updated_by)
            VALUES
                (:storageKey, :contentType, :width, :height, :byteSize, :uploadedBy, :uploadedBy)
            RETURNING id
            """)
        .param("storageKey", storageKey)
        .param("contentType", image.contentType())
        .param("width", image.width())
        .param("height", image.height())
        .param("byteSize", image.bytes().length)
        .param("uploadedBy", uploadedBy.toString())
        .query(UUID.class)
        .single();
  }
}
