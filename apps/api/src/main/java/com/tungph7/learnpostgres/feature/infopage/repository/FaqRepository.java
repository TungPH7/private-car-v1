package com.tungph7.learnpostgres.feature.infopage.repository;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

import org.springframework.jdbc.core.ResultSetExtractor;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcOperations;
import org.springframework.jdbc.core.namedparam.SqlParameterSource;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import com.tungph7.learnpostgres.feature.infopage.dto.AdminFaqItem;
import com.tungph7.learnpostgres.feature.infopage.dto.FaqTranslation;

/**
 * FAQ của admin (V25): đọc mọi câu với mọi ngôn ngữ, và ghi một câu cùng các bản dịch, hay thứ tự
 * và công tắc của nhiều câu. SQL thẳng, không qua entity, như {@link InfoPageRepository}.
 *
 * <p>Mọi hàm ghi được gọi sau {@link #lock} trong cùng transaction.
 */
@Repository
public class FaqRepository {

  private final JdbcClient jdbc;
  private final NamedParameterJdbcOperations batch;

  public FaqRepository(JdbcClient jdbc, NamedParameterJdbcOperations batch) {
    this.jdbc = jdbc;
    this.batch = batch;
  }

  /** Cái một lần ghi cần biết về một câu đang có. */
  public record LockedItem(UUID id, String group, int position, boolean isVisible, long version) {}

  /** Chỗ và công tắc mới của một câu. */
  public record Placement(UUID id, int position, boolean isVisible) {}

  /** Mã của {@code app.locales}, theo {@code position}. */
  public List<String> locales() {
    return jdbc.sql("SELECT code FROM app.locales ORDER BY position").query(String.class).list();
  }

  /**
   * Mọi câu, kể cả câu đang tắt, theo thứ tự nhóm của API Contract rồi {@code position}. Một câu
   * SQL, nên nội dung và {@code version} của một câu luôn là của cùng một lần lưu.
   */
  public List<AdminFaqItem> findAll() {
    return select(null);
  }

  /**
   * Câu {@code id}, như {@link #findAll}.
   *
   * @return trống khi không có câu đó
   */
  public Optional<AdminFaqItem> find(UUID id) {
    return select(id).stream().findFirst();
  }

  /**
   * Khóa cả FAQ tới hết transaction, rồi đọc mọi câu theo {@code position}. Mọi lần ghi FAQ gọi hàm
   * này trước, nên chúng chạy lần lượt: hai lần thêm cùng lúc không vượt giới hạn hay cùng chỗ, và
   * lần sau so {@code version} với cái lần trước đã commit.
   *
   * <p>Khóa advisory theo bảng, như thêm tuyến và tour, vì FAQ không có dòng nào chung cho cả danh
   * sách, và danh sách có thể trống. Câu đọc riêng thấy dữ liệu đã commit (READ COMMITTED).
   */
  public List<LockedItem> lock() {
    jdbc.sql("SELECT 1 FROM pg_advisory_xact_lock('app.faq_items'::regclass::oid::bigint)")
        .query(Integer.class)
        .single();
    return jdbc.sql(
            """
            SELECT id, group_code, position, is_visible, version
            FROM app.faq_items
            ORDER BY position
            """)
        .query(
            (rs, rowNum) ->
                new LockedItem(
                    rs.getObject("id", UUID.class),
                    rs.getString("group_code"),
                    rs.getInt("position"),
                    rs.getBoolean("is_visible"),
                    rs.getLong("version")))
        .list();
  }

  /**
   * Thêm một câu cùng các bản dịch. {@code version} là 1: 0 là câu chưa ai lưu trên admin (NFR13).
   *
   * @param translations các ngôn ngữ có nội dung
   * @param createdBy tài khoản lưu
   * @return id của câu mới
   */
  public UUID insert(
      String group,
      int position,
      boolean isVisible,
      Map<String, FaqTranslation> translations,
      String createdBy) {
    UUID id =
        jdbc.sql(
                """
                INSERT INTO app.faq_items
                    (group_code, position, is_visible, version, created_by, updated_by)
                VALUES (:group, :position, :isVisible, 1, :createdBy, :createdBy)
                RETURNING id
                """)
            .param("group", group)
            .param("position", position)
            .param("isVisible", isVisible)
            .param("createdBy", createdBy)
            .query(UUID.class)
            .single();
    insertTranslations(id, translations);
    return id;
  }

  /**
   * Thay nhóm, chỗ, công tắc và mọi bản dịch của câu {@code id}, và tăng {@code version}.
   *
   * @param translations các ngôn ngữ có nội dung; ngôn ngữ khác không còn nội dung
   * @param updatedBy tài khoản lưu
   */
  public void update(
      UUID id,
      String group,
      int position,
      boolean isVisible,
      Map<String, FaqTranslation> translations,
      String updatedBy) {
    jdbc.sql(
            """
            UPDATE app.faq_items
            SET group_code = :group, position = :position, is_visible = :isVisible,
                version = version + 1, updated_by = :updatedBy
            WHERE id = :id
            """)
        .param("group", group)
        .param("position", position)
        .param("isVisible", isVisible)
        .param("updatedBy", updatedBy)
        .param("id", id)
        .update();
    jdbc.sql("DELETE FROM app.faq_translations WHERE item_id = :id").param("id", id).update();
    insertTranslations(id, translations);
  }

  /** Xóa câu {@code id}; các bản dịch đi theo nó ({@code ON DELETE CASCADE}). */
  public void delete(UUID id) {
    jdbc.sql("DELETE FROM app.faq_items WHERE id = :id").param("id", id).update();
  }

  /**
   * Đặt chỗ và công tắc của các câu, và tăng {@code version} của chúng. UNIQUE {@code (group_code,
   * position)} là {@code DEFERRABLE INITIALLY DEFERRED}, nên hai câu đổi chỗ cho nhau không vướng
   * nhau giữa chừng.
   *
   * @param placements các câu có gì đổi, ít nhất một
   * @param updatedBy tài khoản lưu
   */
  public void place(List<Placement> placements, String updatedBy) {
    batch.batchUpdate(
        """
        UPDATE app.faq_items
        SET position = :position, is_visible = :isVisible, version = version + 1,
            updated_by = :updatedBy
        WHERE id = :id
        """,
        placements.stream()
            .map(
                one ->
                    new MapSqlParameterSource("id", one.id())
                        .addValue("position", one.position())
                        .addValue("isVisible", one.isVisible())
                        .addValue("updatedBy", updatedBy))
            .toArray(SqlParameterSource[]::new));
  }

  private void insertTranslations(UUID id, Map<String, FaqTranslation> translations) {
    batch.batchUpdate(
        """
        INSERT INTO app.faq_translations (item_id, locale, question, answer)
        VALUES (:id, :locale, :question, :answer)
        """,
        translations.entrySet().stream()
            .map(
                one ->
                    new MapSqlParameterSource("id", id)
                        .addValue("locale", one.getKey())
                        .addValue("question", one.getValue().question())
                        .addValue("answer", one.getValue().answer()))
            .toArray(SqlParameterSource[]::new));
  }

  /**
   * @param id {@code null}: mọi câu
   */
  private List<AdminFaqItem> select(UUID id) {
    return jdbc.sql(
            """
            SELECT i.id, i.group_code, i.is_visible, i.version,
                   l.code AS locale, t.question, t.answer
            FROM app.faq_items i
            CROSS JOIN app.locales l
            LEFT JOIN app.faq_translations t ON t.item_id = i.id AND t.locale = l.code
            WHERE i.id = coalesce(:id::uuid, i.id)
            ORDER BY array_position(ARRAY['booking', 'prices', 'airport', 'changes'],
                                    i.group_code::text),
                     i.position, l.position
            """)
        .param("id", id)
        .query((ResultSetExtractor<List<AdminFaqItem>>) FaqRepository::items);
  }

  /** Mỗi dòng một ngôn ngữ của một câu; các dòng của một câu liền nhau. */
  private static List<AdminFaqItem> items(ResultSet rs) throws SQLException {
    List<AdminFaqItem> items = new ArrayList<>();
    boolean hasRow = rs.next();
    while (hasRow) {
      UUID id = rs.getObject("id", UUID.class);
      String group = rs.getString("group_code");
      boolean isVisible = rs.getBoolean("is_visible");
      long version = rs.getLong("version");
      Map<String, FaqTranslation> translations = new LinkedHashMap<>();
      do {
        String question = rs.getString("question");
        translations.put(
            rs.getString("locale"),
            question == null ? null : new FaqTranslation(question, rs.getString("answer")));
        hasRow = rs.next();
      } while (hasRow && id.equals(rs.getObject("id", UUID.class)));
      items.add(new AdminFaqItem(id, group, isVisible, translations, version));
    }
    return items;
  }
}
