package com.tungph7.learnpostgres.feature.site.repository;

import java.time.Instant;
import java.time.LocalTime;
import java.util.LinkedHashMap;
import java.util.Map;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import com.tungph7.learnpostgres.common.jdbc.RecordRowMapper;
import com.tungph7.learnpostgres.feature.site.domain.SiteSettings;
import com.tungph7.learnpostgres.feature.site.domain.SiteSettings.QrImage;

/**
 * Cài đặt site công khai: dòng duy nhất của {@code app.site_settings} (V21) và các bảng liên hệ của
 * V25, đọc bằng SQL, không qua entity.
 *
 * <p>Sáu cột kênh cũ của {@code app.site_settings} chỉ còn là bản chép cho bản api trước, nên không
 * đọc ở đây (ADR-0010). Kênh đang tắt bị lọc ngay trong SQL: giá trị của nó không rời DB.
 */
@Repository
public class SiteSettingsRepository {

  private final JdbcClient jdbc;

  public SiteSettingsRepository(JdbcClient jdbc) {
    this.jdbc = jdbc;
  }

  /**
   * Cài đặt đang dùng. {@code updatedAt} là lần đổi gần nhất của theme hay của cấu hình. Ba truy
   * vấn, nên nơi gọi mở một transaction {@code REPEATABLE_READ} để chúng thấy cùng một lần lưu.
   *
   * @throws org.springframework.dao.EmptyResultDataAccessException không có dòng {@code id = 1}:
   *     V21 và V25 seed dòng đó, nên đây là lỗi của DB
   */
  public SiteSettings current() {
    SettingsRow row =
        jdbc.sql(
                """
                SELECT s.brand_name, s.holiday_theme_code, s.contact_email,
                       c.address, c.map_embed_url, c.reply_from, c.reply_to,
                       qr.storage_key AS qr_key, qr.width AS qr_width, qr.height AS qr_height,
                       GREATEST(s.updated_at, s.holiday_theme_changed_at, c.saved_at) AS updated_at
                FROM app.site_settings s
                JOIN app.contact_settings c ON c.id = s.id
                LEFT JOIN app.contact_channels wechat
                       ON wechat.channel = 'wechat' AND wechat.is_enabled
                LEFT JOIN app.images qr
                       ON qr.id = c.wechat_qr_image_id AND wechat.channel IS NOT NULL
                WHERE s.id = 1
                """)
            .query(RecordRowMapper.of(SettingsRow.class))
            .single();
    Map<String, String> enabledChannels =
        textsByCode("SELECT channel, value FROM app.contact_channels WHERE is_enabled");
    Map<String, String> openingMessages =
        textsByCode(
            """
            SELECT m.locale, m.message
            FROM app.contact_opening_messages m
            JOIN app.locales l ON l.code = m.locale
            ORDER BY l.position
            """);
    return new SiteSettings(
        row.brandName(),
        row.holidayThemeCode(),
        enabledChannels,
        row.qrKey() == null ? null : new QrImage(row.qrKey(), row.qrWidth(), row.qrHeight()),
        openingMessages,
        row.address(),
        row.mapEmbedUrl(),
        row.replyFrom(),
        row.replyTo(),
        row.contactEmail(),
        row.updatedAt());
  }

  /** Hai cột chữ của {@code sql} thành map, giữ thứ tự dòng. */
  private Map<String, String> textsByCode(String sql) {
    Map<String, String> texts = new LinkedHashMap<>();
    jdbc.sql(sql)
        .query(
            rs -> {
              texts.put(rs.getString(1), rs.getString(2));
            });
    return texts;
  }

  private record SettingsRow(
      String brandName,
      String holidayThemeCode,
      String contactEmail,
      String address,
      String mapEmbedUrl,
      LocalTime replyFrom,
      LocalTime replyTo,
      String qrKey,
      Integer qrWidth,
      Integer qrHeight,
      Instant updatedAt) {}
}
