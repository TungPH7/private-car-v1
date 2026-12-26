package com.tungph7.learnpostgres.feature.infopage.repository;

import java.sql.Array;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Optional;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import com.tungph7.learnpostgres.feature.infopage.dto.InfoPageResponse;
import com.tungph7.learnpostgres.feature.route.dto.PublicRouteListResponse.ImageRef;

/**
 * Đọc công khai của trang thông tin (V25) bằng SQL, không nạp entity. Không đọc trường nào của
 * admin: {@code version}, cột audit (NFR6 của PCAR-152).
 */
@Repository
public class PublicInfoPageRepository {

  /** Ngôn ngữ luôn có nội dung, thay cho ngôn ngữ chưa có (AC5). */
  private static final String ENGLISH = "en";

  private final JdbcClient jdbc;

  public PublicInfoPageRepository(JdbcClient jdbc) {
    this.jdbc = jdbc;
  }

  /** {@code code} có trong {@code app.locales}, đúng chữ thường như ở đó. */
  public boolean localeExists(String code) {
    return jdbc.sql("SELECT EXISTS (SELECT 1 FROM app.locales WHERE code = :code)")
        .param("code", code)
        .query(Boolean.class)
        .single();
  }

  /**
   * Trang {@code page} ở ngôn ngữ {@code locale}, hay bản tiếng Anh khi ngôn ngữ đó chưa có nội
   * dung. Một câu SQL, nên nội dung và {@code locales} luôn là của cùng một lần lưu.
   *
   * @param locale một ngôn ngữ của {@code app.locales}
   * @return trống khi không có trang đó
   */
  public Optional<InfoPageResponse> page(String page, String locale) {
    return jdbc.sql(
            """
            SELECT p.code, :locale AS locale, t.locale AS content_locale,
                   t.title, t.seo_description, t.body, p.content_updated_at,
                   i.storage_key, i.width, i.height,
                   ARRAY(SELECT l.code
                         FROM app.info_page_translations o
                         JOIN app.locales l ON l.code = o.locale
                         WHERE o.page_code = p.code
                         ORDER BY l.position) AS locales
            FROM app.info_pages p
            JOIN app.info_page_translations t
              ON t.page_code = p.code AND t.locale IN (:locale, :english)
            LEFT JOIN app.images i ON i.id = p.image_id
            WHERE p.code = :page
            ORDER BY t.locale = :locale DESC
            LIMIT 1
            """)
        .param("page", page)
        .param("locale", locale)
        .param("english", ENGLISH)
        .query(PublicInfoPageRepository::response)
        .optional();
  }

  private static InfoPageResponse response(ResultSet rs, int rowNum) throws SQLException {
    String storageKey = rs.getString("storage_key");
    return new InfoPageResponse(
        rs.getString("code"),
        rs.getString("locale"),
        rs.getString("content_locale"),
        texts(rs.getArray("locales")),
        rs.getString("title"),
        rs.getString("seo_description"),
        rs.getString("body"),
        rs.getObject("content_updated_at", OffsetDateTime.class).toInstant(),
        storageKey == null
            ? null
            : new ImageRef(storageKey, rs.getInt("width"), rs.getInt("height")));
  }

  private static List<String> texts(Array array) throws SQLException {
    try {
      return List.of((String[]) array.getArray());
    } finally {
      array.free();
    }
  }
}
