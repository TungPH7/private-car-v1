package com.tungph7.learnpostgres.feature.site.dto;

import java.time.Instant;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.Map;

import com.tungph7.learnpostgres.feature.route.dto.PublicRouteListResponse.ImageRef;

import io.swagger.v3.oas.annotations.media.Schema;

/**
 * Cài đặt site công khai, theo API Contract "Cài đặt site" của docs/specs/PCAR-8/plan.md và phần
 * thêm "Cài đặt site công khai" của docs/specs/PCAR-152/plan.md.
 *
 * @param brandName tên thương hiệu, 1–60 ký tự
 * @param holidayTheme mã theme đang dùng, như {@code default} hay {@code christmas}
 * @param contactChannels chỉ kênh đang bật, theo thứ tự whatsapp, zalo, messenger, kakaotalk, line,
 *     wechat, phone. Số (whatsapp, zalo, phone): chữ số E.164 không dấu {@code +}; ID (messenger,
 *     kakaotalk, line, wechat): {@code [A-Za-z0-9._-]{1,64}}
 * @param wechatQr ảnh mã QR WeChat; {@code null} khi chưa có, hay khi kênh WeChat đang tắt
 * @param openingMessages tin nhắn mở đầu ở cả 6 ngôn ngữ, còn nguyên {@code {brand}}
 * @param contactInfo địa chỉ, bản đồ, giờ trả lời và email
 * @param updatedAt lần đổi gần nhất của theme hay cấu hình, ISO-8601 UTC
 */
public record SiteSettingsResponse(
    @Schema(example = "Lantern Drivers") String brandName,
    @Schema(example = "default") String holidayTheme,
    @Schema(example = "{\"whatsapp\": \"15555550100\", \"line\": \"lanterndrivers.test\"}")
        Map<String, String> contactChannels,
    @Schema(nullable = true) ImageRef wechatQr,
    @Schema(example = "{\"en\": \"Hello {brand}, I'd like to book a private car.\"}")
        Map<String, String> openingMessages,
    ContactInfo contactInfo,
    @Schema(example = "2026-12-05T03:42:00Z") Instant updatedAt) {

  /** Giữ thứ tự kênh và ngôn ngữ của service; không ai sửa được map sau đó. */
  public SiteSettingsResponse {
    contactChannels = Collections.unmodifiableMap(new LinkedHashMap<>(contactChannels));
    openingMessages = Collections.unmodifiableMap(new LinkedHashMap<>(openingMessages));
  }

  /**
   * Phần liên hệ ngoài các kênh; phần chưa có là {@code null}.
   *
   * @param address nguyên văn ở mọi ngôn ngữ, tối đa 200 ký tự
   * @param mapEmbedUrl {@code https://www.google.com/maps/embed?pb=…}, tối đa 2.000 ký tự
   */
  public record ContactInfo(
      @Schema(example = "Hoàng thành Huế, Huế, Việt Nam", nullable = true) String address,
      @Schema(example = "https://www.google.com/maps/embed?pb=!1m14", nullable = true)
          String mapEmbedUrl,
      @Schema(nullable = true) ReplyHours replyHours,
      @Schema(example = "hello@lanterndrivers.test", nullable = true) String email) {}

  /** Giờ trả lời tin, {@code HH:mm}, giờ Việt Nam; {@code to} sau {@code from}. */
  public record ReplyHours(
      @Schema(example = "06:00") String from, @Schema(example = "22:00") String to) {}
}
