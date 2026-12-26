package com.tungph7.learnpostgres.feature.infopage.repository;

import java.sql.Array;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcOperations;
import org.springframework.jdbc.core.namedparam.SqlParameterSource;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import com.tungph7.learnpostgres.feature.infopage.dto.AdminInfoPage;
import com.tungph7.learnpostgres.feature.infopage.dto.AdminInfoPageListResponse.InfoPageSummary;
import com.tungph7.learnpostgres.feature.infopage.dto.InfoPageTranslation;
import com.tungph7.learnpostgres.feature.route.dto.AdminRoute.CoverImage;

/**
 * Trang thông tin của admin (V25): đọc danh sách và một trang, và ghi một trang cùng mọi bản dịch.
 * SQL thẳng, không qua entity, như {@link PublicInfoPageRepository} của web.
 */
@Repository
public class InfoPageRepository {

  private final JdbcClient jdbc;
  private final NamedParameterJdbcOperations batch;

  public InfoPageRepository(JdbcClient jdbc, NamedParameterJdbcOperations batch) {
    this.jdbc = jdbc;
    this.batch = batch;
  }

  /**
   * Cái một lần lưu cần biết về trang đang lưu.
   *
   * @param imageId {@code null}: chưa có ảnh
   */
  public record LockedPage(UUID imageId, long version) {}

  /** Mã của {@code app.locales}, theo {@code position}. */
  public List<String> locales() {
    return jdbc.sql("SELECT code FROM app.locales ORDER BY position").query(String.class).list();
  }

  /** Các trang theo thứ tự của {@code InfoPageCode} trong API Contract. */
  public List<InfoPageSummary> summaries() {
    return jdbc.sql(
            """
            SELECT p.code, p.content_updated_at,
                   ARRAY(SELECT l.code
                         FROM app.info_page_translations t
                         JOIN app.locales l ON l.code = t.locale
                         WHERE t.page_code = p.code
                         ORDER BY l.position) AS locales
            FROM app.info_pages p
            ORDER BY array_position(
                ARRAY['about', 'how-booking-works', 'cancellation-policy', 'privacy-policy',
                      'terms'],
                p.code::text)
            """)
        .query(
            (rs, rowNum) ->
                new InfoPageSummary(
                    rs.getString("code"),
                    texts(rs.getArray("locales")),
                    instant(rs, "content_updated_at")))
        .list();
  }

  /** Số câu hỏi của FAQ, kể cả câu đang tắt. */
  public int faqItemCount() {
    return jdbc.sql("SELECT count(*) FROM app.faq_items").query(Integer.class).single();
  }

  /**
   * Trang {@code page} với mọi ngôn ngữ của site. Một câu SQL, nên nội dung và {@code version} luôn
   * là của cùng một lần lưu.
   *
   * @return trống khi không có trang đó
   */
  public Optional<AdminInfoPage> find(String page) {
    return jdbc.sql(
            """
            SELECT p.code, p.content_updated_at, p.version,
                   i.id AS image_id, i.storage_key, i.width, i.height,
                   l.code AS locale, t.title, t.seo_description, t.body
            FROM app.info_pages p
            CROSS JOIN app.locales l
            LEFT JOIN app.info_page_translations t ON t.page_code = p.code AND t.locale = l.code
            LEFT JOIN app.images i ON i.id = p.image_id
            WHERE p.code = :page
            ORDER BY l.position
            """)
        .param("page", page)
        .query(InfoPageRepository::page);
  }

  /**
   * Khóa trang {@code page} tới hết transaction, nên hai lần lưu cùng lúc chạy lần lượt, và lần sau
   * thấy {@code version} của lần trước.
   *
   * @return trống khi không có trang đó
   */
  public Optional<LockedPage> lock(String page) {
    return jdbc.sql("SELECT image_id, version FROM app.info_pages WHERE code = :page FOR UPDATE")
        .param("page", page)
        .query(
            (rs, rowNum) ->
                new LockedPage(rs.getObject("image_id", UUID.class), rs.getLong("version")))
        .optional();
  }

  /**
   * Thay ảnh và mọi bản dịch của trang, tăng {@code version} và đặt lại {@code content_updated_at}.
   * Gọi sau {@link #lock} trong cùng transaction.
   *
   * @param imageId {@code null}: trang không có ảnh
   * @param translations các ngôn ngữ có nội dung; ngôn ngữ khác không còn nội dung
   * @param savedBy tài khoản lưu
   */
  public void save(
      String page, UUID imageId, Map<String, InfoPageTranslation> translations, String savedBy) {
    jdbc.sql(
            """
            UPDATE app.info_pages
            SET image_id = :imageId::uuid, content_updated_at = now(), version = version + 1,
                updated_by = :savedBy
            WHERE code = :page
            """)
        .param("imageId", imageId)
        .param("savedBy", savedBy)
        .param("page", page)
        .update();
    jdbc.sql("DELETE FROM app.info_page_translations WHERE page_code = :page")
        .param("page", page)
        .update();
    batch.batchUpdate(
        """
        INSERT INTO app.info_page_translations (page_code, locale, title, seo_description, body)
        VALUES (:page, :locale, :title, :seoDescription, :body)
        """,
        translations.entrySet().stream()
            .map(
                one ->
                    new MapSqlParameterSource("page", page)
                        .addValue("locale", one.getKey())
                        .addValue("title", one.getValue().title())
                        .addValue("seoDescription", one.getValue().seoDescription())
                        .addValue("body", one.getValue().body()))
            .toArray(SqlParameterSource[]::new));
  }

  /** Mỗi dòng một ngôn ngữ của cùng một trang. */
  private static Optional<AdminInfoPage> page(ResultSet rs) throws SQLException {
    if (!rs.next()) {
      return Optional.empty();
    }
    String code = rs.getString("code");
    UUID imageId = rs.getObject("image_id", UUID.class);
    CoverImage image =
        imageId == null
            ? null
            : new CoverImage(
                imageId, rs.getString("storage_key"), rs.getInt("width"), rs.getInt("height"));
    Instant contentUpdatedAt = instant(rs, "content_updated_at");
    long version = rs.getLong("version");
    Map<String, InfoPageTranslation> translations = new LinkedHashMap<>();
    do {
      String title = rs.getString("title");
      translations.put(
          rs.getString("locale"),
          title == null
              ? null
              : new InfoPageTranslation(
                  title, rs.getString("seo_description"), rs.getString("body")));
    } while (rs.next());
    return Optional.of(new AdminInfoPage(code, image, translations, contentUpdatedAt, version));
  }

  private static Instant instant(ResultSet rs, String column) throws SQLException {
    return rs.getObject(column, OffsetDateTime.class).toInstant();
  }

  private static List<String> texts(Array array) throws SQLException {
    try {
      return List.of((String[]) array.getArray());
    } finally {
      array.free();
    }
  }
}
