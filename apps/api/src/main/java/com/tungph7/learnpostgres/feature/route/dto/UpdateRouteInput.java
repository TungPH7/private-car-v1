package com.tungph7.learnpostgres.feature.route.dto;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import com.tungph7.learnpostgres.feature.route.dto.RouteInput.RoutePriceInput;

import io.swagger.v3.oas.annotations.media.Schema;

/**
 * Body của {@code PUT /api/v1/admin/routes/{routeId}}, {@code UpdateRouteInput} của API Contract
 * "Tuyến của admin" (docs/specs/PCAR-52/plan.md): {@link RouteInput} cùng {@code version} mà form
 * đã đọc (NFR10).
 *
 * @param version {@code version} của {@link AdminRoute} khi form mở; khác bản trong DB thì 409
 *     {@code OPTIMISTIC_LOCK_CONFLICT} và không gì được ghi
 */
public record UpdateRouteInput(
    @Schema(requiredMode = Schema.RequiredMode.REQUIRED) UUID originPlaceId,
    @Schema(requiredMode = Schema.RequiredMode.REQUIRED) UUID destinationPlaceId,
    @Schema(
            requiredMode = Schema.RequiredMode.REQUIRED,
            type = "integer",
            example = "120",
            minimum = "1",
            maximum = "2000")
        BigDecimal distanceKm,
    @Schema(
            requiredMode = Schema.RequiredMode.REQUIRED,
            type = "integer",
            example = "180",
            minimum = "1",
            maximum = "2880")
        BigDecimal durationMinutes,
    @Schema(requiredMode = Schema.RequiredMode.REQUIRED) List<RoutePriceInput> prices,
    @Schema(requiredMode = Schema.RequiredMode.REQUIRED, example = "true") Boolean isVisible,
    @Schema(nullable = true, example = "0193d5b2-7c00-7000-8000-0000000000aa") UUID coverImageId,
    @Schema(requiredMode = Schema.RequiredMode.REQUIRED) List<UUID> stopPlaceIds,
    @Schema(requiredMode = Schema.RequiredMode.REQUIRED)
        Map<String, RouteTranslationInput> translations,
    @Schema(requiredMode = Schema.RequiredMode.REQUIRED, example = "3") Long version) {

  /** Phần chung với {@link RouteInput}. */
  public RouteInput route() {
    return new RouteInput(
        originPlaceId,
        destinationPlaceId,
        distanceKm,
        durationMinutes,
        prices,
        isVisible,
        coverImageId,
        stopPlaceIds,
        translations);
  }
}
