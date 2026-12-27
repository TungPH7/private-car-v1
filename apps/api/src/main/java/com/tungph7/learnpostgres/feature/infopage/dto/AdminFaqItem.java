package com.tungph7.learnpostgres.feature.infopage.dto;

import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

/**
 * {@code AdminFaqItem} của API Contract "FAQ của admin" (docs/specs/PCAR-152/plan.md): một câu hỏi
 * như admin đọc, và như {@code POST}, {@code PUT} trả sau khi lưu.
 *
 * @param isVisible hiện trên web
 * @param translations cả 6 ngôn ngữ, theo thứ tự của {@code app.locales}; {@code null}: ngôn ngữ đó
 *     chưa có nội dung
 * @param version gửi lại trong {@code PUT} của câu này và của danh sách (NFR7)
 */
public record AdminFaqItem(
    UUID id,
    @Schema(
            example = "changes",
            allowableValues = {"booking", "prices", "airport", "changes"})
        String group,
    @Schema(example = "true") boolean isVisible,
    Map<String, FaqTranslation> translations,
    @Schema(example = "3") long version) {

  public AdminFaqItem {
    translations = Collections.unmodifiableMap(new LinkedHashMap<>(translations));
  }
}
