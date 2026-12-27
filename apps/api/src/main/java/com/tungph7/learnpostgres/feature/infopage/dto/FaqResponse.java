package com.tungph7.learnpostgres.feature.infopage.dto;

import java.util.List;
import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

/**
 * Câu hỏi thường gặp ở một ngôn ngữ, theo API Contract "FAQ công khai" của
 * docs/specs/PCAR-152/plan.md. Chỉ có câu đang bật, và không có trường nào của admin (NFR6).
 *
 * @param locale ngôn ngữ được hỏi
 * @param contentLocale ngôn ngữ của các câu: {@code en} khi không câu nào hiện ở ngôn ngữ được hỏi
 * @param locales các ngôn ngữ có ít nhất một câu đang hiện, theo thứ tự ngôn ngữ của site: web dựng
 *     hreflang và sitemap từ đây
 * @param items theo thứ tự nhóm {@code booking}, {@code prices}, {@code airport}, {@code changes},
 *     rồi thứ tự của admin; trống khi không câu nào hiện, cả ở tiếng Anh
 */
public record FaqResponse(
    @Schema(example = "ja") String locale,
    @Schema(example = "en") String contentLocale,
    @Schema(example = "[\"en\", \"vi\", \"ko\", \"zh\", \"fr\"]") List<String> locales,
    List<Item> items) {

  /**
   * Một câu hỏi. {@code question} và {@code answer} còn nguyên {@code {brand}}: web thay bằng tên
   * thương hiệu lúc hiện.
   *
   * @param group nhóm của câu
   * @param question tối đa 200 ký tự, chữ thường
   * @param answer Markdown rút gọn, nguyên văn, tối đa 2.000 ký tự; không phải HTML
   */
  @Schema(name = "FaqItem")
  public record Item(
      UUID id,
      @Schema(
              example = "changes",
              allowableValues = {"booking", "prices", "airport", "changes"})
          String group,
      @Schema(example = "Can I cancel for free?") String question,
      @Schema(example = "Yes, you can cancel for free up to 24 hours before pickup.")
          String answer) {}
}
