package com.tungph7.learnpostgres.feature.site.domain;

/**
 * Một theme của danh mục {@code app.holiday_themes} (V21), kèm cờ theme đang dùng.
 *
 * @param code mã theme, cũng là giá trị {@code data-holiday} của web và admin
 * @param themeGroup {@code YEAR_ROUND} hay {@code HOLIDAY}
 * @param position thứ tự hiện, duy nhất trong danh mục
 * @param active {@code true} khi {@code app.site_settings} đang dùng theme này
 */
public record HolidayTheme(String code, String themeGroup, int position, boolean active) {}
