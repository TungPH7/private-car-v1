package com.tungph7.learnpostgres.feature.infopage.dto;

import java.time.Instant;
import java.util.List;

import com.tungph7.learnpostgres.feature.route.dto.PublicRouteListResponse.ImageRef;

import io.swagger.v3.oas.annotations.media.Schema;

/**
 * Một trang thông tin ở một ngôn ngữ, theo API Contract "Trang thông tin công khai" của
 * docs/specs/PCAR-152/plan.md. {@code title}, {@code seoDescription} và {@code body} còn nguyên
 * {@code {brand}}: web thay bằng tên thương hiệu lúc hiện.
 *
 * @param page mã trang, cũng là đường dẫn của trang trên web
 * @param locale ngôn ngữ được hỏi
 * @param contentLocale ngôn ngữ của nội dung: {@code en} khi ngôn ngữ được hỏi chưa có nội dung
 * @param locales các ngôn ngữ đã có nội dung, theo thứ tự ngôn ngữ của site: web dựng hreflang và
 *     sitemap từ đây
 * @param title H1 của trang, tối đa 120 ký tự
 * @param seoDescription meta description, tối đa 160 ký tự
 * @param body Markdown rút gọn, nguyên văn, tối đa 20.000 ký tự; không phải HTML
 * @param contentUpdatedAt ngày "Last updated", ISO-8601 UTC
 * @param image ảnh của trang {@code about}; {@code null} khi chưa có, và ở trang khác
 */
public record InfoPageResponse(
    @Schema(
            example = "terms",
            allowableValues = {
              "about",
              "how-booking-works",
              "cancellation-policy",
              "privacy-policy",
              "terms"
            })
        String page,
    @Schema(example = "ja") String locale,
    @Schema(example = "en") String contentLocale,
    @Schema(example = "[\"en\", \"vi\", \"ko\", \"zh\", \"fr\"]") List<String> locales,
    @Schema(example = "Terms of service") String title,
    @Schema(example = "Terms of service for booking a private car with driver.")
        String seoDescription,
    @Schema(example = "These are the terms of service of {brand}.\n\n## Booking a car") String body,
    @Schema(example = "2026-12-26T09:00:00Z") Instant contentUpdatedAt,
    @Schema(nullable = true) ImageRef image) {}
