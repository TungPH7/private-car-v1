package com.tungph7.learnpostgres.feature.site.dto;

import io.swagger.v3.oas.annotations.media.Schema;

/**
 * Một kênh của form kênh liên hệ (API Contract "Kênh liên hệ của admin",
 * docs/specs/PCAR-152/plan.md), như form đọc và gửi.
 *
 * @param value whatsapp, zalo, phone: mã nước rồi số, 7 tới 15 chữ số, không dấu {@code +}. Kênh
 *     khác: ID, chỉ {@code [A-Za-z0-9._-]}, tối đa 64. {@code null}: chưa có
 * @param isEnabled hiện trên web; kênh đang bật phải có {@code value}. Kênh tắt giữ {@code value}
 *     của nó để bật lại
 */
public record ContactChannelSetting(
    @Schema(
            requiredMode = Schema.RequiredMode.REQUIRED,
            nullable = true,
            example = "15555550100",
            maxLength = 64)
        String value,
    @Schema(requiredMode = Schema.RequiredMode.REQUIRED, example = "true") Boolean isEnabled) {}
