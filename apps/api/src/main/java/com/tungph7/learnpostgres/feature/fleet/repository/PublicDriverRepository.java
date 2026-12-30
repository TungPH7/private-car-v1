package com.tungph7.learnpostgres.feature.fleet.repository;

import java.sql.Array;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.List;
import java.util.UUID;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import com.tungph7.learnpostgres.feature.fleet.dto.DriverListResponse.Driver;
import com.tungph7.learnpostgres.feature.fleet.dto.TextInLocale;
import com.tungph7.learnpostgres.feature.route.dto.PublicRouteListResponse.ImageRef;

/**
 * Đọc công khai của tài xế (V28) bằng SQL, không nạp entity. Không đọc trường nào của admin: ngày
 * đồng ý, {@code version}, cột audit.
 */
@Repository
public class PublicDriverRepository {

  private final JdbcClient jdbc;

  public PublicDriverRepository(JdbcClient jdbc) {
    this.jdbc = jdbc;
  }

  /**
   * Tài xế đang hiện VÀ còn đồng ý, theo thứ tự của admin (NFR6): câu truy vấn tự lọc cả hai, không
   * tin riêng công tắc, như {@link DriverPhotoRepository#findPublic}.
   *
   * <p>Câu nổi bật và lời giới thiệu xét riêng nhau: chữ nào chưa có ở {@code locale} thì là bản
   * tiếng Anh. CHECK của DB không kiểm được bản tiếng Anh, nên tài xế thiếu một trong hai chữ tiếng
   * Anh cũng không được trả, thay vì trả một chữ {@code null} mà hợp đồng không có.
   *
   * @param locale một ngôn ngữ của {@code app.locales}
   */
  public List<Driver> visibleDrivers(String locale) {
    return jdbc.sql(
            """
            SELECT d.id, d.first_name, d.driving_since, d.home_place,
                   p.photo_key, p.width, p.height,
                   ARRAY(SELECT l.code
                         FROM unnest(d.languages) AS l (code)
                         ORDER BY array_position(ARRAY['en', 'vi', 'ko', 'zh', 'ja', 'fr'], l.code)
                        ) AS languages,
                   COALESCE(t.highlight, en.highlight) AS highlight,
                   CASE WHEN t.highlight IS NULL THEN en.locale ELSE t.locale END
                       AS highlight_locale,
                   COALESCE(t.introduction, en.introduction) AS introduction,
                   CASE WHEN t.introduction IS NULL THEN en.locale ELSE t.locale END
                       AS introduction_locale
            FROM app.drivers d
            JOIN app.driver_photos p ON p.id = d.photo_id
            JOIN app.driver_translations en
                ON en.driver_id = d.id
               AND en.locale = 'en'
               AND en.highlight IS NOT NULL
               AND en.introduction IS NOT NULL
            LEFT JOIN app.driver_translations t ON t.driver_id = d.id AND t.locale = :locale
            WHERE d.is_visible
              AND d.consented_on IS NOT NULL
            ORDER BY d.position
            """)
        .param("locale", locale)
        .query(PublicDriverRepository::driver)
        .list();
  }

  private static Driver driver(ResultSet rs, int rowNum) throws SQLException {
    return new Driver(
        rs.getObject("id", UUID.class),
        rs.getString("first_name"),
        new ImageRef(rs.getString("photo_key"), rs.getInt("width"), rs.getInt("height")),
        texts(rs.getArray("languages")),
        rs.getInt("driving_since"),
        rs.getString("home_place"),
        new TextInLocale(rs.getString("highlight"), rs.getString("highlight_locale")),
        new TextInLocale(rs.getString("introduction"), rs.getString("introduction_locale")));
  }

  private static List<String> texts(Array array) throws SQLException {
    try {
      return List.of((String[]) array.getArray());
    } finally {
      array.free();
    }
  }
}
