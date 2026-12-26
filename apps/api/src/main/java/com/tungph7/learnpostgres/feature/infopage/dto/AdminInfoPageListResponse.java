package com.tungph7.learnpostgres.feature.infopage.dto;

import java.time.Instant;
import java.util.List;

import io.swagger.v3.oas.annotations.media.Schema;

/**
 * Body của {@code GET /api/v1/admin/info-pages} (API Contract "Trang thông tin của admin" của
 * docs/specs/PCAR-152/plan.md; AC18).
 *
 * @param pages 5 trang, theo thứ tự của admin
 * @param faqItemCount số câu hỏi của FAQ, kể cả câu đang tắt: số ở tab "Câu hỏi thường gặp"
 */
public record AdminInfoPageListResponse(
    List<InfoPageSummary> pages, @Schema(example = "9") int faqItemCount) {

  public AdminInfoPageListResponse {
    pages = List.copyOf(pages);
  }

  /**
   * Một trang của danh sách.
   *
   * @param page mã trang, cũng là đường dẫn của trang trên web
   * @param locales các ngôn ngữ đã có nội dung, theo thứ tự ngôn ngữ của site
   * @param contentUpdatedAt lần Lưu cuối, hay ngày nạp bản nháp khi chưa ai lưu
   */
  public record InfoPageSummary(
      @Schema(
              example = "cancellation-policy",
              allowableValues = {
                "about",
                "how-booking-works",
                "cancellation-policy",
                "privacy-policy",
                "terms"
              })
          String page,
      @Schema(example = "[\"en\", \"vi\", \"ko\", \"zh\", \"fr\"]") List<String> locales,
      @Schema(example = "2026-12-26T09:00:00Z") Instant contentUpdatedAt) {

    public InfoPageSummary {
      locales = List.copyOf(locales);
    }
  }
}
