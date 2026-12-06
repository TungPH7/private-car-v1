package com.tungph7.learnpostgres.feature.site.domain;

import java.time.Instant;

/**
 * Dòng {@code app.site_settings} của V21, đúng một dòng ({@code id = 1}).
 *
 * <p>Kênh liên hệ {@code null} là kênh không có giá trị. Số theo E.164 không dấu {@code +}; ID chỉ
 * có {@code [A-Za-z0-9._-]}: CHECK của V21 giữ hai định dạng đó.
 *
 * @param updatedAt lần đổi gần nhất của theme hay của cấu hình
 */
public record SiteSettings(
    String brandName,
    String holidayThemeCode,
    String whatsappNumber,
    String zaloNumber,
    String phoneNumber,
    String messengerId,
    String kakaotalkId,
    String lineId,
    Instant updatedAt) {}
