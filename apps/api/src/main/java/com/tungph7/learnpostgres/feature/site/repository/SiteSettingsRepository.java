package com.tungph7.learnpostgres.feature.site.repository;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import com.tungph7.learnpostgres.common.jdbc.RecordRowMapper;
import com.tungph7.learnpostgres.feature.site.domain.SiteSettings;

/**
 * Cài đặt site: dòng duy nhất của {@code app.site_settings} (V21), đọc bằng SQL, không qua entity.
 */
@Repository
public class SiteSettingsRepository {

  private final JdbcClient jdbc;

  public SiteSettingsRepository(JdbcClient jdbc) {
    this.jdbc = jdbc;
  }

  /**
   * Cài đặt đang dùng. {@code updatedAt} là lần đổi gần nhất của theme hay của cấu hình.
   *
   * @throws org.springframework.dao.EmptyResultDataAccessException không có dòng {@code id = 1}:
   *     V21 seed dòng đó, nên đây là lỗi của DB
   */
  public SiteSettings current() {
    return jdbc.sql(
            """
            SELECT brand_name, holiday_theme_code,
                   whatsapp_number, zalo_number, phone_number,
                   messenger_id, kakaotalk_id, line_id,
                   GREATEST(updated_at, holiday_theme_changed_at) AS updated_at
            FROM app.site_settings
            WHERE id = 1
            """)
        .query(RecordRowMapper.of(SiteSettings.class))
        .single();
  }
}
