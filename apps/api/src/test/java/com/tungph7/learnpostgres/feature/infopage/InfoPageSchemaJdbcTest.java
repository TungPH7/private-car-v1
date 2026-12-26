package com.tungph7.learnpostgres.feature.infopage;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.jdbc.test.autoconfigure.AutoConfigureTestDatabase;
import org.springframework.boot.jdbc.test.autoconfigure.JdbcTest;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.simple.JdbcClient;

import com.tungph7.learnpostgres.AbstractContainerBaseTest;

/**
 * Phần trang thông tin và FAQ của V25 (PCAR-156, mục Database Changes của plan PCAR-152, ADR-0010):
 * bảng, CHECK, khóa ngoại và quyền {@code info-page:manage}, trên Postgres thật.
 *
 * <p>Test tự thêm dòng trong transaction của {@code @JdbcTest}, rollback ở cuối, và xóa trước dòng
 * mà migration sau V25 có thể nạp, nên vẫn đúng khi V26 và V27 nạp bản nháp.
 */
@JdbcTest
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
class InfoPageSchemaJdbcTest extends AbstractContainerBaseTest {

  @Autowired JdbcClient jdbc;

  private void insertPage(String code) {
    jdbc.sql("DELETE FROM app.info_pages WHERE code = ?").param(code).update();
    jdbc.sql("INSERT INTO app.info_pages (code) VALUES (?)").param(code).update();
  }

  private void insertPageText(String locale, String title, String description, String body) {
    jdbc.sql(
            "INSERT INTO app.info_page_translations"
                + " (page_code, locale, title, seo_description, body) VALUES ('terms', ?, ?, ?, ?)")
        .params(locale, title, description, body)
        .update();
  }

  private UUID insertItem(String group, int position) {
    jdbc.sql("DELETE FROM app.faq_items WHERE group_code = ? AND position = ?")
        .params(group, position)
        .update();
    return jdbc.sql("INSERT INTO app.faq_items (group_code, position) VALUES (?, ?) RETURNING id")
        .params(group, position)
        .query(UUID.class)
        .single();
  }

  private void insertItemText(UUID item, String locale, String question, String answer) {
    jdbc.sql(
            "INSERT INTO app.faq_translations (item_id, locale, question, answer)"
                + " VALUES (?, ?, ?, ?)")
        .params(item, locale, question, answer)
        .update();
  }

  private UUID insertImage() {
    return jdbc.sql(
            """
            INSERT INTO app.images (storage_key, content_type, width, height, byte_size)
            VALUES (?, 'image/jpeg', 1200, 800, 1000)
            RETURNING id
            """)
        .param("cd".repeat(16))
        .query(UUID.class)
        .single();
  }

  // ---- quyền ---------------------------------------------------------------

  @Test
  @DisplayName("ADMIN có quyền info-page:manage, module info-page; CUSTOMER không có")
  void grantsInfoPageManageToAdminOnly() {
    assertThat(
            jdbc.sql(
                    """
                    SELECT rp.role_code, p.module, p.http_method, p.path
                    FROM app.role_permissions rp
                    JOIN app.permissions p ON p.code = rp.permission_code
                    WHERE p.code = 'info-page:manage'
                    """)
                .query()
                .listOfRows())
        .containsExactly(
            Map.of(
                "role_code", "ADMIN",
                "module", "info-page",
                "http_method", "PUT",
                "path", "/api/v1/admin/info-pages/{page}"));
  }

  // ---- trang -----------------------------------------------------------------

  @ParameterizedTest
  @ValueSource(
      strings = {"about", "how-booking-works", "cancellation-policy", "privacy-policy", "terms"})
  @DisplayName("5 trang của hợp đồng được nhận: version 0, có ngày nội dung")
  void acceptsThePagesOfTheContract(String code) {
    insertPage(code);

    Map<String, Object> page =
        jdbc.sql("SELECT * FROM app.info_pages WHERE code = ?").param(code).query().singleRow();
    assertThat(page).containsEntry("version", 0L).containsEntry("image_id", null);
    assertThat(page.get("content_updated_at")).isNotNull();
  }

  @Test
  @DisplayName("Trang ngoài 5 trang bị từ chối")
  void rejectsAnUnknownPage() {
    assertThatThrownBy(() -> insertPage("contact"))
        .isInstanceOf(DataIntegrityViolationException.class)
        .hasMessageContaining("ck_info_pages_code");
  }

  @Test
  @DisplayName("Trang khác Giới thiệu không có ảnh")
  void rejectsAnImageOnAnotherPage() {
    insertPage("terms");
    UUID image = insertImage();

    assertThatThrownBy(
            () ->
                jdbc.sql("UPDATE app.info_pages SET image_id = ? WHERE code = 'terms'")
                    .param(image)
                    .update())
        .isInstanceOf(DataIntegrityViolationException.class)
        .hasMessageContaining("ck_info_pages_image_only_about");
  }

  @Test
  @DisplayName("Ảnh đang dùng của trang Giới thiệu không xóa được (RESTRICT)")
  void rejectsDeletingTheAboutImageInUse() {
    insertPage("about");
    UUID image = insertImage();
    jdbc.sql("UPDATE app.info_pages SET image_id = ? WHERE code = 'about'").param(image).update();

    assertThatThrownBy(() -> jdbc.sql("DELETE FROM app.images WHERE id = ?").param(image).update())
        .isInstanceOf(DataIntegrityViolationException.class)
        .hasMessageContaining("fk_info_pages_image");
  }

  @Test
  @DisplayName("Sửa trang hay câu hỏi thì trigger đặt lại updated_at, không đổi ngày nội dung")
  void updatingRefreshesUpdatedAtOnly() {
    insertPage("terms");
    insertItem("booking", 1);
    jdbc.sql(
            "UPDATE app.info_pages SET updated_at = now() - interval '1 day',"
                + " content_updated_at = '2026-01-02T00:00:00Z' WHERE code = 'terms'")
        .update();
    jdbc.sql("UPDATE app.faq_items SET updated_at = now() - interval '1 day'").update();

    assertThat(
            jdbc.sql(
                    "SELECT updated_at = now() AND content_updated_at = '2026-01-02T00:00:00Z'"
                        + " FROM app.info_pages WHERE code = 'terms'")
                .query(Boolean.class)
                .single())
        .isTrue();
    assertThat(
            jdbc.sql("SELECT bool_and(updated_at = now()) FROM app.faq_items")
                .query(Boolean.class)
                .single())
        .isTrue();
  }

  @Test
  @DisplayName("Bản dịch đúng giới hạn 120, 160 và 20.000 ký tự được nhận")
  void acceptsAPageTextAtItsLimits() {
    insertPage("terms");

    insertPageText("ko", "차".repeat(120), "차".repeat(160), "차".repeat(20_000));

    assertThat(
            jdbc.sql(
                    "SELECT length(title) + length(seo_description) + length(body)"
                        + " FROM app.info_page_translations"
                        + " WHERE page_code = 'terms' AND locale = 'ko'")
                .query(Integer.class)
                .single())
        .isEqualTo(20_280);
  }

  @ParameterizedTest
  @CsvSource({"121,1,1", "1,161,1", "1,1,20001"})
  @DisplayName("Bản dịch dài quá giới hạn bị từ chối")
  void rejectsAPageTextOverItsLimits(int title, int description, int body) {
    insertPage("terms");

    assertThatThrownBy(
            () ->
                insertPageText("en", "a".repeat(title), "a".repeat(description), "a".repeat(body)))
        .isInstanceOf(DataIntegrityViolationException.class);
  }

  @ParameterizedTest
  @CsvSource({"' ',d,b", "t,' ',b", "t,d,' '"})
  @DisplayName("Bản dịch có một phần chỉ là khoảng trắng bị từ chối")
  void rejectsABlankPartOfAPageText(String title, String description, String body) {
    insertPage("terms");

    assertThatThrownBy(() -> insertPageText("en", title, description, body))
        .isInstanceOf(DataIntegrityViolationException.class)
        .hasMessageContaining("ck_info_page_translations_text_non_blank");
  }

  @ParameterizedTest
  @CsvSource({",d,b", "t,,b", "t,d,"})
  @DisplayName("Bản dịch thiếu một phần bị từ chối: ngôn ngữ chưa có nội dung thì không có dòng")
  void rejectsAMissingPartOfAPageText(String title, String description, String body) {
    insertPage("terms");

    assertThatThrownBy(() -> insertPageText("en", title, description, body))
        .isInstanceOf(DataIntegrityViolationException.class);
  }

  @Test
  @DisplayName("Bản dịch của trang chỉ có ở ngôn ngữ của web")
  void rejectsAPageTextInAnUnknownLocale() {
    insertPage("terms");

    assertThatThrownBy(() -> insertPageText("de", "t", "d", "b"))
        .isInstanceOf(DataIntegrityViolationException.class)
        .hasMessageContaining("fk_info_page_translations_locale");
  }

  // ---- FAQ --------------------------------------------------------------------

  @Test
  @DisplayName("Câu hỏi của 4 nhóm được nhận: id UUIDv7, version 0, mới thêm thì đang tắt")
  void acceptsAnItemOfEveryGroup() {
    for (String group : List.of("booking", "prices", "airport", "changes")) {
      UUID id = insertItem(group, 1);

      assertThat(id.version()).isEqualTo(7);
      assertThat(
              jdbc.sql("SELECT is_visible, version FROM app.faq_items WHERE id = ?")
                  .param(id)
                  .query()
                  .singleRow())
          .containsEntry("is_visible", false)
          .containsEntry("version", 0L);
    }
  }

  @Test
  @DisplayName("Nhóm câu hỏi lạ bị từ chối")
  void rejectsAnUnknownGroup() {
    assertThatThrownBy(() -> insertItem("other", 1))
        .isInstanceOf(DataIntegrityViolationException.class)
        .hasMessageContaining("ck_faq_items_group_code");
  }

  @Test
  @DisplayName("Vị trí nhỏ hơn 1 bị từ chối")
  void rejectsAPositionBelowOne() {
    assertThatThrownBy(() -> insertItem("booking", 0))
        .isInstanceOf(DataIntegrityViolationException.class)
        .hasMessageContaining("ck_faq_items_position_positive");
  }

  @Test
  @DisplayName("Hai câu của một nhóm không cùng vị trí; ràng buộc kiểm lúc commit")
  void rejectsTwoItemsOfAGroupAtOnePosition() {
    UUID first = insertItem("booking", 1);
    insertItem("booking", 2);
    // Đổi chỗ trong một transaction: hai dòng trùng vị trí ở giữa chừng.
    jdbc.sql("UPDATE app.faq_items SET position = 2 WHERE id = ?").param(first).update();

    assertThatThrownBy(() -> jdbc.sql("SET CONSTRAINTS ALL IMMEDIATE").update())
        .isInstanceOf(DataIntegrityViolationException.class)
        .hasMessageContaining("faq_items_group_position_unique");
  }

  @Test
  @DisplayName("Xóa câu hỏi thì bản dịch của nó bị xóa theo")
  void deletingAnItemDeletesItsTexts() {
    UUID item = insertItem("prices", 1);
    insertItemText(item, "en", "q".repeat(200), "차".repeat(2000));

    jdbc.sql("DELETE FROM app.faq_items WHERE id = ?").param(item).update();

    assertThat(
            jdbc.sql("SELECT count(*) FROM app.faq_translations WHERE item_id = ?")
                .param(item)
                .query(Long.class)
                .single())
        .isZero();
  }

  @ParameterizedTest
  @CsvSource({"201,1", "1,2001"})
  @DisplayName("Câu hỏi quá 200 hay câu trả lời quá 2.000 ký tự bị từ chối")
  void rejectsAnItemTextOverItsLimits(int question, int answer) {
    UUID item = insertItem("prices", 1);

    assertThatThrownBy(() -> insertItemText(item, "en", "a".repeat(question), "a".repeat(answer)))
        .isInstanceOf(DataIntegrityViolationException.class);
  }

  @ParameterizedTest
  @CsvSource({"' ',a", "q,' '"})
  @DisplayName("Câu hỏi hay câu trả lời chỉ là khoảng trắng bị từ chối")
  void rejectsABlankItemText(String question, String answer) {
    UUID item = insertItem("prices", 1);

    assertThatThrownBy(() -> insertItemText(item, "en", question, answer))
        .isInstanceOf(DataIntegrityViolationException.class)
        .hasMessageContaining("ck_faq_translations_text_non_blank");
  }

  @ParameterizedTest
  @CsvSource({",a", "q,"})
  @DisplayName("Bản dịch chỉ có câu hỏi hay chỉ có câu trả lời bị từ chối")
  void rejectsHalfAnItemText(String question, String answer) {
    UUID item = insertItem("prices", 1);

    assertThatThrownBy(() -> insertItemText(item, "en", question, answer))
        .isInstanceOf(DataIntegrityViolationException.class);
  }

  @Test
  @DisplayName("Bản dịch của câu hỏi chỉ có ở ngôn ngữ của web")
  void rejectsAnItemTextInAnUnknownLocale() {
    UUID item = insertItem("prices", 1);

    assertThatThrownBy(() -> insertItemText(item, "de", "q", "a"))
        .isInstanceOf(DataIntegrityViolationException.class)
        .hasMessageContaining("fk_faq_translations_locale");
  }
}
