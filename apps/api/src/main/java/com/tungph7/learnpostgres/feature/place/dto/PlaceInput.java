package com.tungph7.learnpostgres.feature.place.dto;

import java.util.Map;
import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

/**
 * Body của {@code POST /api/v1/admin/places}, {@code PlaceInput} của API Contract "Địa điểm của
 * admin" (docs/specs/PCAR-52/plan.md). {@code PlaceService} kiểm mọi trường, bỏ khoảng trắng đầu và
 * cuối, và đổi ô trống thành {@code null} (NFR10, NFR11), nên record này không có ràng buộc nào.
 *
 * @param isAirport sân bay: tuyến đi từ nó có đoạn "Đón sân bay"
 * @param imageId ảnh vừa tải lên, hay ảnh đang gắn của chính địa điểm này; {@code null}: không ảnh
 * @param translations một mục cho mỗi ngôn ngữ của {@code app.locales}
 */
public record PlaceInput(
    @Schema(requiredMode = Schema.RequiredMode.REQUIRED) Boolean isAirport,
    @Schema(nullable = true, example = "0193d5b2-7c00-7000-8000-0000000000aa") UUID imageId,
    @Schema(requiredMode = Schema.RequiredMode.REQUIRED)
        Map<String, PlaceTranslationInput> translations) {}
