package com.tungph7.learnpostgres.feature.place.dto;

import io.swagger.v3.oas.annotations.media.Schema;

/**
 * {@code PlaceTranslationInput} của API Contract "Địa điểm của admin" (docs/specs/PCAR-52/plan.md):
 * nội dung của một địa điểm ở một ngôn ngữ. Cùng hình trong request và trong {@link AdminPlace}.
 *
 * @param name 1–100 ký tự, bắt buộc ở cả 6 ngôn ngữ (AC35)
 * @param description mô tả ngắn, tối đa 300 ký tự; {@code null} khi trống
 * @param airportPickup đủ 3 mục hay {@code null}; api lưu {@code null} khi địa điểm không phải sân
 *     bay (ADM-ROUT04.7)
 */
public record PlaceTranslationInput(
    @Schema(example = "Da Nang Airport") String name,
    @Schema(example = "The international airport of Da Nang.", nullable = true) String description,
    @Schema(nullable = true) AirportPickupInput airportPickup) {}
