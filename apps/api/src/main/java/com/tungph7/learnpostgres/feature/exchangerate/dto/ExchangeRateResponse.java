package com.tungph7.learnpostgres.feature.exchangerate.dto;

import java.time.Instant;

import io.swagger.v3.oas.annotations.media.Schema;

/**
 * Tỷ giá USD của admin, {@code ExchangeRate} của API Contract "Tỷ giá" của
 * docs/specs/PCAR-52/plan.md.
 *
 * @param vndPerUsd số đồng cho 1 USD, số nguyên 10.000–100.000; {@code null} khi chưa đặt, web chỉ
 *     hiện VND
 * @param version phiên bản của dòng tỷ giá; {@code PUT} gửi lại số này (NFR10)
 * @param updatedAt lúc lưu gần nhất, ISO-8601 UTC
 */
public record ExchangeRateResponse(
    @Schema(example = "26000", nullable = true) Integer vndPerUsd,
    @Schema(example = "4") long version,
    @Schema(example = "2026-12-17T04:30:00Z") Instant updatedAt) {}
