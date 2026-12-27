package com.tungph7.learnpostgres.feature.infopage.dto;

import io.swagger.v3.oas.annotations.media.Schema;

/**
 * Một câu hỏi thường gặp ở một ngôn ngữ, như admin đọc và gửi (API Contract "FAQ của admin" của
 * docs/specs/PCAR-152/plan.md). Cả hai còn nguyên {@code {brand}}.
 *
 * @param question chữ thường, tối đa 200 ký tự
 * @param answer Markdown rút gọn, tối đa 2.000 ký tự; không phải HTML
 */
public record FaqTranslation(
    @Schema(
            requiredMode = Schema.RequiredMode.REQUIRED,
            example = "Can I cancel for free?",
            maxLength = 200)
        String question,
    @Schema(
            requiredMode = Schema.RequiredMode.REQUIRED,
            example = "Yes. See our [cancellation policy](/cancellation-policy).",
            maxLength = 2_000)
        String answer) {}
