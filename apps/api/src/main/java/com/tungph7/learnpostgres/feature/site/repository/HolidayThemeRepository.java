package com.tungph7.learnpostgres.feature.site.repository;

import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.UUID;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import com.tungph7.learnpostgres.common.jdbc.RecordRowMapper;
import com.tungph7.learnpostgres.feature.site.domain.HolidayTheme;
import com.tungph7.learnpostgres.feature.site.domain.HolidayThemeSelection;

/**
 * Theme dịp lễ (V21): danh mục {@code app.holiday_themes}, theme đang dùng của dòng duy nhất {@code
 * app.site_settings} và lịch sử {@code app.holiday_theme_changes}. SQL thẳng, không qua entity.
 */
@Repository
public class HolidayThemeRepository {

  private final JdbcClient jdbc;

  public HolidayThemeRepository(JdbcClient jdbc) {
    this.jdbc = jdbc;
  }

  /** Mọi theme của danh mục theo {@code position}; theme đang dùng có {@code active}. */
  public List<HolidayTheme> findAll() {
    return jdbc.sql(
            """
            SELECT t.code, t.theme_group, t.position,
                   (t.code = s.holiday_theme_code) AS active
            FROM app.holiday_themes t
            CROSS JOIN app.site_settings s
            WHERE s.id = 1
            ORDER BY t.position
            """)
        .query(RecordRowMapper.of(HolidayTheme.class))
        .list();
  }

  /** {@code true} khi danh mục có theme mang mã này. */
  public boolean exists(String code) {
    return jdbc.sql("SELECT EXISTS (SELECT 1 FROM app.holiday_themes WHERE code = :code)")
        .param("code", code)
        .query(Boolean.class)
        .single();
  }

  /**
   * Theme đang dùng, và khóa dòng {@code app.site_settings} tới hết transaction ({@code FOR
   * UPDATE}): hai lần lưu cùng lúc chạy lần lượt, lần sau đọc theme mà lần trước đã lưu.
   */
  public HolidayThemeSelection lockSelection() {
    return jdbc.sql(
            """
            SELECT holiday_theme_code AS code, holiday_theme_changed_at AS changed_at
            FROM app.site_settings
            WHERE id = 1
            FOR UPDATE
            """)
        .query(RecordRowMapper.of(HolidayThemeSelection.class))
        .single();
  }

  /**
   * Đổi theme đang dùng.
   *
   * @param changedBy tài khoản đổi theme, ghi vào {@code updated_by}
   * @return lúc đổi: {@code now()} của transaction
   */
  public Instant changeSelection(String code, UUID changedBy) {
    return jdbc.sql(
            """
            UPDATE app.site_settings
            SET holiday_theme_code = :code,
                holiday_theme_changed_at = now(),
                updated_by = :changedBy,
                version = version + 1
            WHERE id = 1
            RETURNING holiday_theme_changed_at
            """)
        .param("code", code)
        .param("changedBy", changedBy.toString())
        .query((rs, rowNum) -> rs.getObject(1, OffsetDateTime.class).toInstant())
        .single();
  }

  /** Ghi một dòng lịch sử: ai đổi, lúc nào, từ theme nào sang theme nào. */
  public void recordChange(UUID changedBy, String fromCode, String toCode, Instant changedAt) {
    jdbc.sql(
            """
            INSERT INTO app.holiday_theme_changes (changed_by, changed_at, from_code, to_code)
            VALUES (:changedBy, :changedAt, :fromCode, :toCode)
            """)
        .param("changedBy", changedBy)
        .param("changedAt", OffsetDateTime.ofInstant(changedAt, ZoneOffset.UTC))
        .param("fromCode", fromCode)
        .param("toCode", toCode)
        .update();
  }
}
