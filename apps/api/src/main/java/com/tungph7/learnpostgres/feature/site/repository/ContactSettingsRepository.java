package com.tungph7.learnpostgres.feature.site.repository;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.LocalTime;
import java.time.OffsetDateTime;
import java.time.format.DateTimeFormatter;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcOperations;
import org.springframework.jdbc.core.namedparam.SqlParameterSource;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import com.tungph7.learnpostgres.feature.route.dto.AdminRoute.CoverImage;
import com.tungph7.learnpostgres.feature.site.domain.ContactSettingsContent;
import com.tungph7.learnpostgres.feature.site.dto.AdminContactSettings;
import com.tungph7.learnpostgres.feature.site.dto.ContactChannelSetting;
import com.tungph7.learnpostgres.feature.site.dto.SiteSettingsResponse.ReplyHours;

/**
 * Form kênh liên hệ của admin (V25, ADR-0010): đọc và ghi {@code app.contact_channels}, {@code
 * app.contact_opening_messages} và {@code app.contact_settings}, và chép kênh đang bật sang sáu cột
 * kênh cũ của {@code app.site_settings}. SQL thẳng, không qua entity, như {@link
 * SiteSettingsRepository} của web.
 */
@Repository
public class ContactSettingsRepository {

  private static final DateTimeFormatter TIME_OF_DAY = DateTimeFormatter.ofPattern("HH:mm");

  private final JdbcClient jdbc;
  private final NamedParameterJdbcOperations batch;

  public ContactSettingsRepository(JdbcClient jdbc, NamedParameterJdbcOperations batch) {
    this.jdbc = jdbc;
    this.batch = batch;
  }

  /**
   * Cái một lần lưu cần biết về form đang lưu.
   *
   * @param wechatQrImageId {@code null}: chưa có ảnh mã QR
   */
  public record LockedSettings(UUID wechatQrImageId, long version) {}

  /** Mã của {@code app.locales}, theo {@code position}. */
  public List<String> locales() {
    return jdbc.sql("SELECT code FROM app.locales ORDER BY position").query(String.class).list();
  }

  /**
   * Cả form, kể cả kênh đang tắt. Ba truy vấn, nên nơi gọi giữ chúng ở cùng một lần lưu: một
   * transaction {@code REPEATABLE_READ}, hay sau {@link #lock}.
   */
  public AdminContactSettings find() {
    Map<String, ContactChannelSetting> channels = channels();
    Map<String, String> openingMessages = openingMessages();
    return jdbc.sql(
            """
            SELECT c.address, c.map_embed_url, c.reply_from, c.reply_to, c.version, c.saved_at,
                   i.id AS image_id, i.storage_key, i.width, i.height
            FROM app.contact_settings c
            LEFT JOIN app.images i ON i.id = c.wechat_qr_image_id
            WHERE c.id = 1
            """)
        .query((rs, rowNum) -> settings(rs, channels, openingMessages))
        .single();
  }

  /**
   * Khóa form tới hết transaction, nên hai lần lưu cùng lúc chạy lần lượt, và lần sau thấy {@code
   * version} của lần trước. Theme dịp lễ và thương hiệu nằm ở dòng khác, nên không bị khóa ở đây.
   */
  public LockedSettings lock() {
    return jdbc.sql(
            "SELECT wechat_qr_image_id, version FROM app.contact_settings WHERE id = 1 FOR UPDATE")
        .query(
            (rs, rowNum) ->
                new LockedSettings(
                    rs.getObject("wechat_qr_image_id", UUID.class), rs.getLong("version")))
        .single();
  }

  /**
   * Thay cả form, tăng {@code version} và đặt {@code saved_at}, rồi chép kênh đang bật sang các cột
   * cũ. Gọi sau {@link #lock} trong cùng transaction.
   *
   * @param wechatQrImageId {@code null}: không có ảnh mã QR
   * @param savedBy tài khoản lưu
   */
  public void save(ContactSettingsContent content, UUID wechatQrImageId, String savedBy) {
    jdbc.sql(
            """
            UPDATE app.contact_settings
            SET address = :address, map_embed_url = :mapEmbedUrl, reply_from = :replyFrom::time,
                reply_to = :replyTo::time, wechat_qr_image_id = :wechatQrImageId::uuid,
                version = version + 1, saved_at = now(), updated_by = :savedBy
            WHERE id = 1
            """)
        .param("address", content.address())
        .param("mapEmbedUrl", content.mapEmbedUrl())
        .param("replyFrom", content.replyFrom())
        .param("replyTo", content.replyTo())
        .param("wechatQrImageId", wechatQrImageId)
        .param("savedBy", savedBy)
        .update();
    batch.batchUpdate(
        """
        UPDATE app.contact_channels
        SET value = :value, is_enabled = :isEnabled, updated_by = :savedBy
        WHERE channel = :channel
        """,
        content.channels().entrySet().stream()
            .map(
                one ->
                    new MapSqlParameterSource("channel", one.getKey())
                        .addValue("value", one.getValue().value())
                        .addValue("isEnabled", one.getValue().isEnabled())
                        .addValue("savedBy", savedBy))
            .toArray(SqlParameterSource[]::new));
    batch.batchUpdate(
        """
        INSERT INTO app.contact_opening_messages (locale, message)
        VALUES (:locale, :message)
        ON CONFLICT (locale) DO UPDATE SET message = EXCLUDED.message
        """,
        content.openingMessages().entrySet().stream()
            .map(
                one ->
                    new MapSqlParameterSource("locale", one.getKey())
                        .addValue("message", one.getValue()))
            .toArray(SqlParameterSource[]::new));
    copyTheEnabledChannelsToTheOldColumns(savedBy);
  }

  /**
   * Sáu cột kênh cũ của {@code app.site_settings}, mà bản api trước Epic PCAR-152 còn đọc: giá trị
   * của kênh đang bật, NULL khi kênh tắt. Nhờ vậy một lần rollback không làm hiện lại kênh đã tắt
   * (NFR12). Không đụng {@code version}, là số của theme dịp lễ. Bỏ cùng sáu cột, sớm nhất ở bản
   * release thứ hai có code của Epic đó.
   */
  private void copyTheEnabledChannelsToTheOldColumns(String savedBy) {
    jdbc.sql(
            """
            UPDATE app.site_settings
            SET whatsapp_number = enabled.whatsapp,
                zalo_number     = enabled.zalo,
                phone_number    = enabled.phone,
                messenger_id    = enabled.messenger,
                kakaotalk_id    = enabled.kakaotalk,
                line_id         = enabled.line,
                updated_by      = :savedBy
            FROM (SELECT max(value) FILTER (WHERE channel = 'whatsapp')  AS whatsapp,
                         max(value) FILTER (WHERE channel = 'zalo')      AS zalo,
                         max(value) FILTER (WHERE channel = 'phone')     AS phone,
                         max(value) FILTER (WHERE channel = 'messenger') AS messenger,
                         max(value) FILTER (WHERE channel = 'kakaotalk') AS kakaotalk,
                         max(value) FILTER (WHERE channel = 'line')      AS line
                  FROM app.contact_channels
                  WHERE is_enabled) AS enabled
            WHERE id = 1
            """)
        .param("savedBy", savedBy)
        .update();
  }

  /** 7 kênh theo thứ tự của {@code ContactChannel} trong API Contract. */
  private Map<String, ContactChannelSetting> channels() {
    Map<String, ContactChannelSetting> channels = new LinkedHashMap<>();
    jdbc.sql(
            """
            SELECT channel, value, is_enabled
            FROM app.contact_channels
            ORDER BY array_position(
                ARRAY['whatsapp', 'zalo', 'messenger', 'kakaotalk', 'line', 'wechat', 'phone'],
                channel::text)
            """)
        .query(
            rs -> {
              channels.put(
                  rs.getString("channel"),
                  new ContactChannelSetting(rs.getString("value"), rs.getBoolean("is_enabled")));
            });
    return channels;
  }

  private Map<String, String> openingMessages() {
    Map<String, String> messages = new LinkedHashMap<>();
    jdbc.sql(
            """
            SELECT m.locale, m.message
            FROM app.contact_opening_messages m
            JOIN app.locales l ON l.code = m.locale
            ORDER BY l.position
            """)
        .query(
            rs -> {
              messages.put(rs.getString("locale"), rs.getString("message"));
            });
    return messages;
  }

  private static AdminContactSettings settings(
      ResultSet rs, Map<String, ContactChannelSetting> channels, Map<String, String> messages)
      throws SQLException {
    UUID imageId = rs.getObject("image_id", UUID.class);
    LocalTime replyFrom = rs.getObject("reply_from", LocalTime.class);
    LocalTime replyTo = rs.getObject("reply_to", LocalTime.class);
    OffsetDateTime savedAt = rs.getObject("saved_at", OffsetDateTime.class);
    return new AdminContactSettings(
        channels,
        imageId == null
            ? null
            : new CoverImage(
                imageId, rs.getString("storage_key"), rs.getInt("width"), rs.getInt("height")),
        messages,
        rs.getString("address"),
        rs.getString("map_embed_url"),
        replyFrom == null
            ? null
            : new ReplyHours(TIME_OF_DAY.format(replyFrom), TIME_OF_DAY.format(replyTo)),
        rs.getLong("version"),
        savedAt == null ? null : savedAt.toInstant());
  }
}
