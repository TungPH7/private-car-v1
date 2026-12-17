package com.tungph7.learnpostgres.feature.place.dto;

import io.swagger.v3.oas.annotations.media.Schema;

/**
 * {@code AirportPickupInput} của API Contract "Địa điểm của admin" (docs/specs/PCAR-52/plan.md):
 * đoạn "Đón sân bay" của một sân bay ở một ngôn ngữ, 3 bước của khối trên trang tuyến (AC23, AC36).
 * Đủ 3 mục, mỗi mục 1–1.000 ký tự; khi cả 3 trống, api lưu {@code null}.
 *
 * @param whereDriverWaits bước 1: tài xế đợi ở đâu
 * @param howLongWeWait bước 2: chờ bao lâu
 * @param ifFlightIsLate bước 3: chuyến bay trễ thì sao
 */
public record AirportPickupInput(
    @Schema(example = "Your driver waits at the arrivals exit, holding a sign with your name.")
        String whereDriverWaits,
    @Schema(example = "We wait free of charge for up to 60 minutes after landing.")
        String howLongWeWait,
    @Schema(example = "We follow your flight number, so we wait at no extra cost.")
        String ifFlightIsLate) {}
