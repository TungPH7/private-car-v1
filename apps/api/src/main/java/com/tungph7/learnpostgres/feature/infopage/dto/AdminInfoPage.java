package com.tungph7.learnpostgres.feature.infopage.dto;

import java.time.Instant;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.Map;

import com.tungph7.learnpostgres.feature.route.dto.AdminRoute.CoverImage;

import io.swagger.v3.oas.annotations.media.Schema;

/**
 * {@code AdminInfoPage} của API Contract "Trang thông tin của admin" (docs/specs/PCAR-152/plan.md):
 * một trang như form sửa đọc, và như {@code PUT} trả sau khi lưu.
 *
 * @param page mã trang, cũng là đường dẫn của trang trên web
 * @param image ảnh của trang {@code about}; {@code null} khi chưa có, và ở trang khác
 * @param translations cả 6 ngôn ngữ, theo thứ tự của {@code app.locales}; {@code null}: ngôn ngữ đó
 *     chưa có nội dung
 * @param contentUpdatedAt ngày "Last updated": lần Lưu cuối, hay ngày nạp bản nháp khi chưa ai lưu
 * @param version gửi lại trong {@code PUT} (NFR7)
 */
public record AdminInfoPage(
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
    @Schema(nullable = true) CoverImage image,
    Map<String, InfoPageTranslation> translations,
    @Schema(example = "2026-12-26T09:00:00Z") Instant contentUpdatedAt,
    @Schema(example = "3") long version) {

  public AdminInfoPage {
    translations = Collections.unmodifiableMap(new LinkedHashMap<>(translations));
  }
}
