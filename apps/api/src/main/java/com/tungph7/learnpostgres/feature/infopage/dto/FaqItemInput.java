package com.tungph7.learnpostgres.feature.infopage.dto;

import java.util.Map;

import io.swagger.v3.oas.annotations.media.Schema;

/**
 * Body của {@code POST /api/v1/admin/faq-items}, {@code FaqItemInput} của API Contract "FAQ của
 * admin" (docs/specs/PCAR-152/plan.md). {@code FaqInputRules} kiểm mọi trường trong một lần (AC21,
 * NFR7), nên record này không có ràng buộc nào: {@code field} của lỗi là đường dẫn của request, như
 * {@code translations.vi.answer}.
 *
 * @param group nhóm của câu
 * @param isVisible hiện trên web
 * @param translations đủ mọi ngôn ngữ của site; {@code null} hay cả hai ô trống: ngôn ngữ đó không
 *     có nội dung. {@code en} phải có nội dung
 */
public record FaqItemInput(
    @Schema(
            requiredMode = Schema.RequiredMode.REQUIRED,
            example = "changes",
            allowableValues = {"booking", "prices", "airport", "changes"})
        String group,
    @Schema(requiredMode = Schema.RequiredMode.REQUIRED, example = "true") Boolean isVisible,
    @Schema(requiredMode = Schema.RequiredMode.REQUIRED)
        Map<String, FaqTranslation> translations) {}
