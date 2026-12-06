package com.tungph7.learnpostgres.feature.site;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.jdbc.test.autoconfigure.AutoConfigureTestDatabase;
import org.springframework.boot.jdbc.test.autoconfigure.JdbcTest;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.simple.JdbcClient;

import com.tungph7.learnpostgres.AbstractContainerBaseTest;

/**
 * Lược đồ của V21 (PCAR-11, mục Database Changes của plan PCAR-8): seed, CHECK, khóa ngoại, index
 * và quyền {@code holiday-theme:update} của ADMIN, trên Postgres thật.
 *
 * <p>Mỗi test chạy trong transaction của {@code @JdbcTest} và rollback ở cuối; một lệnh sai làm
 * hỏng transaction, nên mỗi test (mỗi lượt của test tham số) chỉ có một lệnh bị từ chối.
 */
@JdbcTest
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
class SiteSchemaJdbcTest extends AbstractContainerBaseTest {

  @Autowired JdbcClient jdbc;

  private void insertTheme(String code, String group, int position) {
    jdbc.sql("INSERT INTO app.holiday_themes (code, theme_group, position) VALUES (?, ?, ?)")
        .params(code, group, position)
        .update();
  }

  private void setColumn(String column, String value) {
    jdbc.sql("UPDATE app.site_settings SET " + column + " = ? WHERE id = 1").param(value).update();
  }

  private UUID insertUser() {
    return jdbc.sql(
            """
INSERT INTO app.users (email, password_hash, name, role_code)
VALUES ('theme.admin@example.test', '$2a$10$abcdefghijklmnopqrstuv', 'Theme Admin', 'ADMIN')
RETURNING id
""")
        .query(UUID.class)
        .single();
  }

  // ---- seed -----------------------------------------------------------

  @Test
  @DisplayName("Seed hai theme: default (YEAR_ROUND, 1) và christmas (HOLIDAY, 2)")
  void seedsTheDefaultAndChristmasThemes() {
    List<Map<String, Object>> themes =
        jdbc.sql("SELECT code, theme_group, position FROM app.holiday_themes ORDER BY position")
            .query()
            .listOfRows();

    assertThat(themes)
        .containsExactly(
            Map.of("code", "default", "theme_group", "YEAR_ROUND", "position", 1),
            Map.of("code", "christmas", "theme_group", "HOLIDAY", "position", 2));
  }

  @Test
  @DisplayName("Seed một dòng cài đặt: Lantern Drivers, theme default, không kênh liên hệ nào")
  void seedsOneSiteSettingsRowWithoutContactChannels() {
    Map<String, Object> row = jdbc.sql("SELECT * FROM app.site_settings").query().singleRow();

    assertThat(row)
        .containsEntry("id", 1)
        .containsEntry("brand_name", "Lantern Drivers")
        .containsEntry("holiday_theme_code", "default")
        .containsEntry("whatsapp_number", null)
        .containsEntry("zalo_number", null)
        .containsEntry("phone_number", null)
        .containsEntry("messenger_id", null)
        .containsEntry("kakaotalk_id", null)
        .containsEntry("line_id", null)
        .containsEntry("version", 0L);
    assertThat(row.get("holiday_theme_changed_at")).isNotNull();
    assertThat(row.get("updated_at")).isNotNull();
    assertThat(row.get("updated_by")).isEqualTo("system");
  }

  @Test
  @DisplayName("ADMIN có quyền holiday-theme:update, PUT /api/v1/site-settings/holiday-theme")
  void grantsHolidayThemeUpdateToAdmin() {
    assertThat(
            jdbc.sql(
                    """
                    SELECT p.module, p.http_method, p.path, p.description
                    FROM app.role_permissions rp
                    JOIN app.permissions p ON p.code = rp.permission_code
                    WHERE rp.role_code = 'ADMIN' AND rp.permission_code = 'holiday-theme:update'
                    """)
                .query()
                .singleRow())
        .containsEntry("module", "holiday-theme")
        .containsEntry("http_method", "PUT")
        .containsEntry("path", "/api/v1/site-settings/holiday-theme")
        .containsEntry("description", "Đổi theme dịp lễ");
    assertThat(
            jdbc.sql("SELECT count(*) FROM app.role_permissions WHERE role_code = 'CUSTOMER'")
                .query(Long.class)
                .single())
        .isZero();
  }

  @Test
  @DisplayName("V21 ghi một dòng vào app._app_migration_log")
  void logsTheMigration() {
    assertThat(
            jdbc.sql(
                    "SELECT count(*) FROM app._app_migration_log"
                        + " WHERE migration_name = 'V21__create_site_settings_and_holiday_themes'")
                .query(Long.class)
                .single())
        .isOne();
  }

  @Test
  @DisplayName("Lịch sử đổi theme có index (changed_at DESC)")
  void indexesTheChangeHistoryByChangedAtDescending() {
    assertThat(
            jdbc.sql(
                    """
                    SELECT indexdef FROM pg_indexes
                    WHERE schemaname = 'app' AND tablename = 'holiday_theme_changes'
                      AND indexdef LIKE '%(changed_at DESC)%'
                    """)
                .query(String.class)
                .list())
        .hasSize(1);
  }

  @Test
  @DisplayName("Một lần đổi theme ghi được: id UUIDv7 và changed_at tự sinh")
  void recordsAThemeChange() {
    UUID admin = insertUser();

    Map<String, Object> change =
        jdbc.sql(
                """
                INSERT INTO app.holiday_theme_changes (changed_by, from_code, to_code)
                VALUES (?, 'default', 'christmas')
                RETURNING id, changed_at
                """)
            .param(admin)
            .query()
            .singleRow();

    assertThat(((UUID) change.get("id")).version()).isEqualTo(7);
    assertThat(change.get("changed_at")).isNotNull();
  }

  @Test
  @DisplayName("Sửa dòng cài đặt thì trigger đặt lại updated_at")
  void updatingSettingsRefreshesUpdatedAt() {
    jdbc.sql("UPDATE app.site_settings SET updated_at = now() - interval '1 day' WHERE id = 1")
        .update();

    setColumn("brand_name", "Lantern Drivers");

    assertThat(
            jdbc.sql("SELECT updated_at > now() - interval '1 hour' FROM app.site_settings")
                .query(Boolean.class)
                .single())
        .isTrue();
  }

  @Test
  @DisplayName("Kênh liên hệ đúng định dạng được nhận")
  void acceptsWellFormedContactChannels() {
    jdbc.sql(
            """
            UPDATE app.site_settings
            SET whatsapp_number = '15555550100', zalo_number = '8412345678901',
                phone_number = '1234567', messenger_id = 'lantern.drivers_01',
                kakaotalk_id = 'Lantern-Drivers', line_id = 'lanterndrivers.test'
            WHERE id = 1
            """)
        .update();

    assertThat(jdbc.sql("SELECT phone_number FROM app.site_settings").query(String.class).single())
        .isEqualTo("1234567");
  }

  // ---- CHECK và khóa ngoại ---------------------------------------------

  @ParameterizedTest
  @ValueSource(strings = {"Christmas", "1default", "-x", "new year", "tết", "a_b", ""})
  @DisplayName("Mã theme ngoài mẫu ^[a-z][a-z0-9-]*$ bị từ chối")
  void rejectsAThemeCodeOutsideThePattern(String code) {
    assertThatThrownBy(() -> insertTheme(code, "HOLIDAY", 9))
        .isInstanceOf(DataIntegrityViolationException.class)
        .hasMessageContaining("ck_holiday_themes_code_format");
  }

  @Test
  @DisplayName("Mã theme đúng mẫu, có số và gạch nối, được nhận")
  void acceptsAThemeCodeWithDigitsAndHyphens() {
    insertTheme("lunar-new-year-2027", "HOLIDAY", 9);

    assertThat(jdbc.sql("SELECT count(*) FROM app.holiday_themes").query(Long.class).single())
        .isEqualTo(3L);
  }

  @ParameterizedTest
  @ValueSource(strings = {"SEASONAL", "holiday", ""})
  @DisplayName("Nhóm theme lạ bị từ chối")
  void rejectsAnUnknownThemeGroup(String group) {
    assertThatThrownBy(() -> insertTheme("spring", group, 9))
        .isInstanceOf(DataIntegrityViolationException.class)
        .hasMessageContaining("ck_holiday_themes_group");
  }

  @Test
  @DisplayName("Hai theme không cùng position")
  void rejectsADuplicateThemePosition() {
    assertThatThrownBy(() -> insertTheme("spring", "HOLIDAY", 2))
        .isInstanceOf(DataIntegrityViolationException.class);
  }

  @Test
  @DisplayName("Dòng cài đặt thứ hai (id khác 1) bị từ chối")
  void rejectsASecondSettingsRow() {
    assertThatThrownBy(
            () ->
                jdbc.sql(
                        "INSERT INTO app.site_settings (id, brand_name, holiday_theme_code)"
                            + " VALUES (2, 'Other', 'default')")
                    .update())
        .isInstanceOf(DataIntegrityViolationException.class)
        .hasMessageContaining("ck_site_settings_single_row");
  }

  @ParameterizedTest
  @ValueSource(strings = {"", " ", "   "})
  @DisplayName("Tên thương hiệu trống bị từ chối")
  void rejectsABlankBrandName(String name) {
    assertThatThrownBy(() -> setColumn("brand_name", name))
        .isInstanceOf(DataIntegrityViolationException.class)
        .hasMessageContaining("ck_site_settings_brand_name_non_blank");
  }

  @Test
  @DisplayName("Tên thương hiệu dài hơn 60 ký tự bị từ chối; đúng 60 được nhận")
  void rejectsABrandNameLongerThanSixtyCharacters() {
    setColumn("brand_name", "a".repeat(60));

    assertThatThrownBy(() -> setColumn("brand_name", "a".repeat(61)))
        .isInstanceOf(DataIntegrityViolationException.class);
  }

  @Test
  @DisplayName("Theme đang dùng phải có trong danh mục theme")
  void rejectsAnUnknownCurrentTheme() {
    assertThatThrownBy(() -> setColumn("holiday_theme_code", "halloween"))
        .isInstanceOf(DataIntegrityViolationException.class);
  }

  @ParameterizedTest
  @ValueSource(
      strings = {
        "whatsapp_number:0123456789",
        "whatsapp_number:123456",
        "whatsapp_number:+15555550100",
        "zalo_number:84 912 345 678",
        "zalo_number:abc5550101",
        "phone_number:0",
        "phone_number:1555-555-0102",
        "phone_number:tel:155555501"
      })
  @DisplayName("Số liên hệ ngoài mẫu ^[1-9][0-9]{6,14}$ bị từ chối")
  void rejectsAContactNumberOutsideThePattern(String columnAndValue) {
    String[] parts = columnAndValue.split(":", 2);

    assertThatThrownBy(() -> setColumn(parts[0], parts[1]))
        .isInstanceOf(DataIntegrityViolationException.class)
        .hasMessageContaining("ck_site_settings_" + parts[0] + "_format");
  }

  @Test
  @DisplayName("Số liên hệ dài hơn 15 chữ số bị từ chối; đúng 15 được nhận")
  void rejectsAContactNumberLongerThanFifteenDigits() {
    setColumn("whatsapp_number", "123456789012345");

    assertThatThrownBy(() -> setColumn("whatsapp_number", "1234567890123456"))
        .isInstanceOf(DataIntegrityViolationException.class);
  }

  @ParameterizedTest
  @ValueSource(
      strings = {
        "messenger_id:lantern drivers",
        "messenger_id:",
        "kakaotalk_id:lantern/drivers",
        "kakaotalk_id:@lantern",
        "line_id:lantern?x=1",
        "line_id:javascript:alert(1)",
        "line_id:lantérn"
      })
  @DisplayName("ID liên hệ có ký tự ngoài [A-Za-z0-9._-] bị từ chối")
  void rejectsAContactIdOutsideThePattern(String columnAndValue) {
    String[] parts = columnAndValue.split(":", 2);

    assertThatThrownBy(() -> setColumn(parts[0], parts[1]))
        .isInstanceOf(DataIntegrityViolationException.class)
        .hasMessageContaining("ck_site_settings_" + parts[0] + "_format");
  }

  @Test
  @DisplayName("ID liên hệ dài hơn 64 ký tự bị từ chối")
  void rejectsAContactIdLongerThanSixtyFourCharacters() {
    assertThatThrownBy(() -> setColumn("line_id", "a".repeat(65)))
        .isInstanceOf(DataIntegrityViolationException.class);
  }

  @Test
  @DisplayName("Lịch sử đổi theme cần người đổi có thật")
  void rejectsAChangeByAnUnknownUser() {
    assertThatThrownBy(
            () ->
                jdbc.sql(
                        "INSERT INTO app.holiday_theme_changes (changed_by, from_code, to_code)"
                            + " VALUES (?, 'default', 'christmas')")
                    .param(UUID.randomUUID())
                    .update())
        .isInstanceOf(DataIntegrityViolationException.class);
  }

  @ParameterizedTest
  @ValueSource(strings = {"from_code", "to_code"})
  @DisplayName("Lịch sử đổi theme chỉ nhận theme có trong danh mục")
  void rejectsAChangeToOrFromAnUnknownTheme(String column) {
    UUID admin = insertUser();
    String from = "from_code".equals(column) ? "halloween" : "default";
    String to = "to_code".equals(column) ? "halloween" : "christmas";

    assertThatThrownBy(
            () ->
                jdbc.sql(
                        "INSERT INTO app.holiday_theme_changes (changed_by, from_code, to_code)"
                            + " VALUES (?, ?, ?)")
                    .params(admin, from, to)
                    .update())
        .isInstanceOf(DataIntegrityViolationException.class);
  }
}
