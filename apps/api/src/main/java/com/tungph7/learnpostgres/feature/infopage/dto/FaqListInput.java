package com.tungph7.learnpostgres.feature.infopage.dto;

import java.util.List;
import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

/**
 * Body của {@code PUT /api/v1/admin/faq-list} (API Contract "FAQ của admin" của
 * docs/specs/PCAR-152/plan.md, cùng mục "Sửa sau review của PR #132" của PCAR-162): thứ tự và công
 * tắc của cả danh sách.
 *
 * @param items mọi câu, mỗi câu một lần; thứ tự của các câu cùng nhóm là thứ tự mới của nhóm
 */
public record FaqListInput(@Schema(requiredMode = Schema.RequiredMode.REQUIRED) List<Entry> items) {

  /**
   * Một câu của danh sách.
   *
   * @param isVisible hiện trên web
   * @param version {@code version} của {@link AdminFaqItem} khi danh sách được tải; một câu khác
   *     bản trong DB thì 409 {@code FAQ_LIST_STALE} và không gì được ghi
   */
  @Schema(name = "FaqListEntry")
  public record Entry(
      @Schema(requiredMode = Schema.RequiredMode.REQUIRED) UUID id,
      @Schema(requiredMode = Schema.RequiredMode.REQUIRED, example = "true") Boolean isVisible,
      @Schema(requiredMode = Schema.RequiredMode.REQUIRED, example = "3") Long version) {}
}
