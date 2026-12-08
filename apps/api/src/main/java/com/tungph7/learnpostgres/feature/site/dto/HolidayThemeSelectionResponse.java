package com.tungph7.learnpostgres.feature.site.dto;

import java.time.Instant;

import io.swagger.v3.oas.annotations.media.Schema;

/**
 * Theme đang dùng sau một lần lưu, theo API Contract "Theme dịp lễ" của docs/specs/PCAR-8/plan.md.
 *
 * @param code mã theme đang dùng
 * @param changedAt lúc theme được đổi, ISO-8601 UTC; lưu lại theme đang dùng thì là lần đổi trước
 */
public record HolidayThemeSelectionResponse(
    @Schema(example = "christmas") String code,
    @Schema(example = "2026-12-08T07:00:00Z") Instant changedAt) {}
