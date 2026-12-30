package com.tungph7.learnpostgres.feature.fleet.dto;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import com.tungph7.learnpostgres.feature.fleet.domain.DriverText;
import com.tungph7.learnpostgres.feature.fleet.domain.MissingToShow;
import com.tungph7.learnpostgres.feature.route.dto.AdminRoute.CoverImage;

import io.swagger.v3.oas.annotations.media.Schema;

/**
 * {@code AdminDriver} của API Contract "Tài xế của admin" (docs/specs/PCAR-154/plan.md): một tài xế
 * như danh sách và form sửa đọc, và như {@code POST} và {@code PUT} trả sau khi lưu.
 *
 * @param photo admin đọc nó ở {@code /api/v1/admin/driver-photos/{key}-{small|large}.jpg}; rộng và
 *     cao là của bản large; {@code null}: chưa có ảnh
 * @param consentedOn ngày đồng ý, theo giờ Việt Nam, api tự ghi; {@code null}: chưa hay hết đồng ý
 * @param translations cả 6 ngôn ngữ, theo thứ tự của {@code app.locales}
 * @param missingToShow các điều kiện còn thiếu để hiện trên web; trống khi đã đủ
 * @param version gửi lại trong {@code PUT} (NFR7)
 * @param savedAt lần lưu cuối của người này trên admin
 */
public record AdminDriver(
    UUID id,
    @Schema(example = "Demo An") String firstName,
    @Schema(nullable = true) CoverImage photo,
    @Schema(example = "2012", nullable = true) Integer drivingSince,
    @Schema(
            example = "hue",
            nullable = true,
            allowableValues = {"da-nang", "hoi-an", "hue", "quang-tri", "quang-binh"})
        String homePlace,
    @Schema(example = "[\"en\", \"vi\"]") List<String> languages,
    @Schema(example = "2026-12-30", nullable = true) LocalDate consentedOn,
    @Schema(example = "true") boolean isVisible,
    Map<String, DriverText> translations,
    @Schema(example = "[]") List<MissingToShow> missingToShow,
    @Schema(example = "3") long version,
    @Schema(example = "2026-12-30T03:42:00Z") Instant savedAt) {}
