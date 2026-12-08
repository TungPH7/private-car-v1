package com.tungph7.learnpostgres.feature.site.dto;

import io.swagger.v3.oas.annotations.media.Schema;

/**
 * Một theme của danh mục, theo API Contract "Theme dịp lễ" của docs/specs/PCAR-8/plan.md.
 *
 * @param code mã theme, như {@code default} hay {@code christmas}
 * @param group nhóm "Quanh năm" ({@code YEAR_ROUND}) hay "Dịp lễ" ({@code HOLIDAY})
 * @param position thứ tự hiện
 * @param active đúng một theme của danh mục là {@code true}: theme đang dùng
 */
public record HolidayThemeResponse(
    @Schema(example = "christmas") String code,
    @Schema(
            allowableValues = {"YEAR_ROUND", "HOLIDAY"},
            example = "HOLIDAY")
        String group,
    @Schema(example = "2") int position,
    @Schema(example = "false") boolean active) {}
