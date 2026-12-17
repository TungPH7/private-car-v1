package com.tungph7.learnpostgres.feature.exchangerate.dto;

import java.math.BigDecimal;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;

import com.fasterxml.jackson.annotation.JsonProperty;

import io.swagger.v3.oas.annotations.media.Schema;

/**
 * Body của {@code PUT /api/v1/admin/exchange-rate} (API Contract "Tỷ giá" của plan PCAR-52; AC45).
 *
 * <p>{@code vndPerUsd} là {@link BigDecimal}, không {@code Integer}: Jackson cắt số lẻ như {@code
 * 26000.5} thành {@code 26000} khi đọc vào {@code Integer}, còn {@code @Digits} chặn nó ở đây. Ô
 * phải có mặt trong body: thiếu ô là 400, không phải xóa tỷ giá.
 *
 * @param vndPerUsd số nguyên 10.000–100.000, hay {@code null} để xóa tỷ giá
 * @param version {@code version} mà form đã đọc; lệch thì 409 {@code OPTIMISTIC_LOCK_CONFLICT}
 */
public record UpdateExchangeRateRequest(
    @Schema(
            example = "26000",
            nullable = true,
            requiredMode = Schema.RequiredMode.REQUIRED,
            type = "integer",
            minimum = "10000",
            maximum = "100000")
        @JsonProperty(required = true)
        @Digits(integer = 6, fraction = 0)
        @DecimalMin("10000")
        @DecimalMax("100000")
        BigDecimal vndPerUsd,
    @Schema(example = "3") @NotNull @PositiveOrZero Long version) {

  /** Tỷ giá đã qua kiểm, dạng số nguyên; {@code null} khi xóa. */
  public Integer vndPerUsdValue() {
    return vndPerUsd == null ? null : vndPerUsd.intValueExact();
  }
}
