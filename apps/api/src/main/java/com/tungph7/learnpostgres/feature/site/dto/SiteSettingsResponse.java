package com.tungph7.learnpostgres.feature.site.dto;

import java.time.Instant;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.Map;

import io.swagger.v3.oas.annotations.media.Schema;

/**
 * Cài đặt site công khai, theo API Contract "Cài đặt site" của docs/specs/PCAR-8/plan.md.
 *
 * @param brandName tên thương hiệu, 1–60 ký tự
 * @param holidayTheme mã theme đang dùng, như {@code default} hay {@code christmas}
 * @param contactChannels chỉ kênh có giá trị, theo thứ tự whatsapp, zalo, messenger, kakaotalk,
 *     line, phone. Số (whatsapp, zalo, phone): chữ số E.164 không dấu {@code +}; ID (messenger,
 *     kakaotalk, line): {@code [A-Za-z0-9._-]{1,64}}
 * @param updatedAt lần đổi gần nhất của theme hay cấu hình, ISO-8601 UTC
 */
public record SiteSettingsResponse(
    @Schema(example = "Lantern Drivers") String brandName,
    @Schema(example = "default") String holidayTheme,
    @Schema(example = "{\"whatsapp\": \"15555550100\", \"line\": \"lanterndrivers.test\"}")
        Map<String, String> contactChannels,
    @Schema(example = "2026-12-05T03:42:00Z") Instant updatedAt) {

  /** Giữ thứ tự kênh của service; không ai sửa được map sau đó. */
  public SiteSettingsResponse {
    contactChannels = Collections.unmodifiableMap(new LinkedHashMap<>(contactChannels));
  }
}
