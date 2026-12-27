package com.tungph7.learnpostgres.feature.infopage.dto;

import java.util.Map;

import io.swagger.v3.oas.annotations.media.Schema;

/**
 * Body của {@code PUT /api/v1/admin/faq-items/{itemId}} (API Contract "FAQ của admin" của
 * docs/specs/PCAR-152/plan.md): {@link FaqItemInput} cùng {@code version} mà hộp thoại đã đọc.
 *
 * @param version {@code version} của {@link AdminFaqItem} khi hộp thoại mở; khác bản trong DB thì
 *     409 {@code OPTIMISTIC_LOCK_CONFLICT} và không gì được ghi
 */
public record UpdateFaqItemInput(
    @Schema(
            requiredMode = Schema.RequiredMode.REQUIRED,
            example = "changes",
            allowableValues = {"booking", "prices", "airport", "changes"})
        String group,
    @Schema(requiredMode = Schema.RequiredMode.REQUIRED, example = "true") Boolean isVisible,
    @Schema(requiredMode = Schema.RequiredMode.REQUIRED) Map<String, FaqTranslation> translations,
    @Schema(requiredMode = Schema.RequiredMode.REQUIRED, example = "3") Long version) {

  /** Phần chung với {@link FaqItemInput}. */
  public FaqItemInput item() {
    return new FaqItemInput(group, isVisible, translations);
  }
}
