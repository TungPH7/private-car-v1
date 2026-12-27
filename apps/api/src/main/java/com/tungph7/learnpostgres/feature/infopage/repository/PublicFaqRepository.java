package com.tungph7.learnpostgres.feature.infopage.repository;

import java.sql.Array;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

import org.springframework.jdbc.core.ResultSetExtractor;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import com.tungph7.learnpostgres.feature.infopage.dto.FaqResponse;

/**
 * Đọc công khai của FAQ (V25) bằng SQL, không nạp entity. Không đọc câu đang tắt, {@code version}
 * hay cột audit (NFR6 của PCAR-152).
 */
@Repository
public class PublicFaqRepository {

  /** Ngôn ngữ thay cho ngôn ngữ không có câu nào hiện (AC9). */
  private static final String ENGLISH = "en";

  private final JdbcClient jdbc;

  public PublicFaqRepository(JdbcClient jdbc) {
    this.jdbc = jdbc;
  }

  /**
   * Các câu đang hiện ở ngôn ngữ {@code locale}, hay các câu tiếng Anh khi ngôn ngữ đó không có câu
   * nào. Bản dịch luôn có đủ câu hỏi và câu trả lời (CHECK của V25), nên có dòng là hiện được. Một
   * câu SQL, nên {@code items}, {@code contentLocale} và {@code locales} luôn khớp nhau.
   *
   * @param locale một ngôn ngữ của {@code app.locales}
   */
  public FaqResponse faq(String locale) {
    return jdbc.sql(
            """
            WITH shown AS (
                SELECT i.id, i.group_code, i.position, t.locale, t.question, t.answer
                FROM app.faq_items i
                JOIN app.faq_translations t ON t.item_id = i.id
                WHERE i.is_visible
            )
            SELECT s.id, s.group_code, s.question, s.answer, s.locale AS content_locale,
                   ARRAY(SELECT l.code
                         FROM app.locales l
                         WHERE l.code IN (SELECT o.locale FROM shown o)
                         ORDER BY l.position) AS locales
            FROM shown s
            WHERE s.locale = CASE WHEN EXISTS (SELECT 1 FROM shown o WHERE o.locale = :locale)
                                  THEN :locale ELSE :english END
            ORDER BY array_position(ARRAY['booking', 'prices', 'airport', 'changes'],
                                    s.group_code::text),
                     s.position
            """)
        .param("locale", locale)
        .param("english", ENGLISH)
        .query((ResultSetExtractor<FaqResponse>) rs -> response(locale, rs));
  }

  /** Mọi dòng có cùng {@code content_locale} và {@code locales}: đọc ở dòng đầu. */
  private static FaqResponse response(String locale, ResultSet rs) throws SQLException {
    String contentLocale = ENGLISH;
    List<String> locales = List.of();
    List<FaqResponse.Item> items = new ArrayList<>();
    while (rs.next()) {
      if (items.isEmpty()) {
        contentLocale = rs.getString("content_locale");
        locales = texts(rs.getArray("locales"));
      }
      items.add(
          new FaqResponse.Item(
              rs.getObject("id", UUID.class),
              rs.getString("group_code"),
              rs.getString("question"),
              rs.getString("answer")));
    }
    return new FaqResponse(locale, contentLocale, locales, List.copyOf(items));
  }

  private static List<String> texts(Array array) throws SQLException {
    try {
      return List.of((String[]) array.getArray());
    } finally {
      array.free();
    }
  }
}
