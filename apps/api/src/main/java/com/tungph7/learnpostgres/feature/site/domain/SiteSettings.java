package com.tungph7.learnpostgres.feature.site.domain;

import java.time.Instant;
import java.time.LocalTime;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.Map;

/**
 * Cài đặt site công khai: dòng {@code app.site_settings} (V21) cùng kênh, tin nhắn mở đầu và cài
 * đặt liên hệ của V25 (ADR-0010). Kênh đang tắt, giá trị của nó và mã QR của WeChat đang tắt không
 * có ở đây (NFR6 của PCAR-152).
 *
 * @param enabledChannels giá trị của mỗi kênh đang bật, theo mã kênh. Số theo E.164 không dấu
 *     {@code +}; ID chỉ có {@code [A-Za-z0-9._-]}: CHECK của V25 giữ hai định dạng đó
 * @param wechatQr ảnh mã QR; {@code null} khi chưa có, hay khi kênh WeChat đang tắt
 * @param openingMessages tin nhắn mở đầu theo ngôn ngữ, theo thứ tự của {@code app.locales}, còn
 *     nguyên {@code {brand}}
 * @param address {@code null} khi chưa có, như mọi trường liên hệ dưới đây
 * @param replyFrom giờ treo tường ở Việt Nam; có cùng {@code replyTo} hay cùng {@code null}
 * @param updatedAt lần đổi gần nhất của theme hay của cấu hình
 */
public record SiteSettings(
    String brandName,
    String holidayThemeCode,
    Map<String, String> enabledChannels,
    QrImage wechatQr,
    Map<String, String> openingMessages,
    String address,
    String mapEmbedUrl,
    LocalTime replyFrom,
    LocalTime replyTo,
    String contactEmail,
    Instant updatedAt) {

  public SiteSettings {
    enabledChannels = Map.copyOf(enabledChannels);
    openingMessages = Collections.unmodifiableMap(new LinkedHashMap<>(openingMessages));
  }

  /** Ảnh mã QR trên nơi lưu: key 32 chữ hex, rộng và cao, px. */
  public record QrImage(String key, int width, int height) {}
}
