package com.tungph7.learnpostgres.feature.site.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import io.swagger.v3.oas.annotations.media.Schema;

/**
 * Body của {@code PUT /api/v1/site-settings/holiday-theme}.
 *
 * @param code mã một theme của danh mục; mã không có trong danh mục là 400 {@code
 *     HOLIDAY_THEME_UNKNOWN}
 */
public record UpdateHolidayThemeRequest(
    @Schema(example = "christmas") @NotBlank @Size(max = 32) String code) {}
