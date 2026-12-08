package com.tungph7.learnpostgres.feature.site.domain;

import java.time.Instant;

/**
 * Theme đang dùng của {@code app.site_settings} và lúc nó được đổi lần cuối.
 *
 * @param code mã theme đang dùng
 * @param changedAt {@code holiday_theme_changed_at}
 */
public record HolidayThemeSelection(String code, Instant changedAt) {}
