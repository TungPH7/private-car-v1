package com.tungph7.learnpostgres.feature.site.dto;

import java.time.Instant;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.Map;

import com.tungph7.learnpostgres.feature.route.dto.AdminRoute.CoverImage;
import com.tungph7.learnpostgres.feature.site.dto.SiteSettingsResponse.ReplyHours;

import io.swagger.v3.oas.annotations.media.Schema;

/**
 * {@code AdminContactSettings} của API Contract "Kênh liên hệ của admin"
 * (docs/specs/PCAR-152/plan.md): cả form kênh liên hệ như {@code GET} đọc, và như {@code PUT} trả
 * sau khi lưu. Khác {@link SiteSettingsResponse} của web, nó có cả kênh đang tắt.
 *
 * @param channels đủ 7 kênh, theo thứ tự whatsapp, zalo, messenger, kakaotalk, line, wechat, phone
 * @param wechatQr ảnh mã QR đang gắn, kể cả khi kênh WeChat đang tắt; {@code null}: chưa có
 * @param openingMessages cả 6 ngôn ngữ, theo thứ tự của {@code app.locales}
 * @param version gửi lại trong {@code PUT} (NFR7)
 * @param savedAt lần lưu cuối trên admin; {@code null} khi chưa ai lưu
 */
public record AdminContactSettings(
    Map<String, ContactChannelSetting> channels,
    @Schema(nullable = true) CoverImage wechatQr,
    @Schema(example = "{\"en\": \"Hello {brand}, I'd like to book a private car.\"}")
        Map<String, String> openingMessages,
    @Schema(nullable = true, example = "Hoàng thành Huế, Huế, Việt Nam") String address,
    @Schema(nullable = true, example = "https://www.google.com/maps/embed?pb=!1m14")
        String mapEmbedUrl,
    @Schema(nullable = true) ReplyHours replyHours,
    @Schema(example = "3") long version,
    @Schema(nullable = true, example = "2026-12-27T09:00:00Z") Instant savedAt) {

  /** Giữ thứ tự kênh và ngôn ngữ của repository; không ai sửa được map sau đó. */
  public AdminContactSettings {
    channels = Collections.unmodifiableMap(new LinkedHashMap<>(channels));
    openingMessages = Collections.unmodifiableMap(new LinkedHashMap<>(openingMessages));
  }
}
