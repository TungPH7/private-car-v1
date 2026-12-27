package com.tungph7.learnpostgres.feature.site.dto;

import java.time.Instant;

import io.swagger.v3.oas.annotations.media.Schema;

/**
 * Thương hiệu như form của admin đọc, và như {@code PUT} trả sau khi lưu (API Contract "Thương hiệu
 * của admin" của docs/specs/PCAR-152/plan.md).
 *
 * @param brandName tên thương hiệu, 1–60 ký tự
 * @param email email liên hệ; {@code null}: trang Liên hệ không hiện dòng email
 * @param version gửi lại trong {@code PUT} (NFR7)
 * @param savedAt lần lưu cuối của form này; {@code null} khi chưa ai lưu trên admin
 */
public record AdminBrand(
    @Schema(example = "Lantern Drivers") String brandName,
    @Schema(example = "hello@lanterndrivers.test", nullable = true) String email,
    @Schema(example = "3") long version,
    @Schema(example = "2026-12-26T09:00:00Z", nullable = true) Instant savedAt) {}
