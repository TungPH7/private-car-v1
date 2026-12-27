package com.tungph7.learnpostgres.feature.infopage.dto;

import io.swagger.v3.oas.annotations.media.Schema;

/**
 * {@code InfoPageTranslation} của API Contract "Trang thông tin của admin"
 * (docs/specs/PCAR-152/plan.md): nội dung của một trang ở một ngôn ngữ, như form đọc và gửi. Cả ba
 * còn nguyên {@code {brand}}.
 *
 * @param title H1 của trang, tối đa 120 ký tự
 * @param seoDescription meta description, tối đa 160 ký tự
 * @param body Markdown rút gọn, tối đa 20.000 ký tự; không phải HTML
 */
public record InfoPageTranslation(
    @Schema(
            requiredMode = Schema.RequiredMode.REQUIRED,
            example = "Cancellation policy for private car rides",
            maxLength = 120)
        String title,
    @Schema(
            requiredMode = Schema.RequiredMode.REQUIRED,
            example = "Change or cancel free up to 24 hours before pickup.",
            maxLength = 160)
        String seoDescription,
    @Schema(
            requiredMode = Schema.RequiredMode.REQUIRED,
            example = "Ask us on the [contact page](/contact).",
            maxLength = 20_000)
        String body) {}
