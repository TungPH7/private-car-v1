package com.tungph7.learnpostgres.feature.tour.dto;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import com.tungph7.learnpostgres.feature.route.dto.RouteInput.RoutePriceInput;
import com.tungph7.learnpostgres.feature.route.dto.RouteTranslationInput;

import io.swagger.v3.oas.annotations.media.Schema;

/**
 * Body của {@code PUT /api/v1/admin/tours/{tourId}}, {@code UpdateTourInput} của API Contract "Tour
 * của admin" (docs/specs/PCAR-104/plan.md): {@link TourInput} cùng {@code version} mà form đã đọc
 * (NFR9).
 *
 * @param version {@code version} của {@link AdminTour} khi form mở; khác bản trong DB thì 409
 *     {@code OPTIMISTIC_LOCK_CONFLICT} và không gì được ghi
 */
public record UpdateTourInput(
    @Schema(requiredMode = Schema.RequiredMode.REQUIRED) UUID startPlaceId,
    @Schema(
            requiredMode = Schema.RequiredMode.REQUIRED,
            type = "integer",
            example = "480",
            minimum = "1",
            maximum = "1440")
        BigDecimal durationMinutes,
    @Schema(requiredMode = Schema.RequiredMode.REQUIRED) List<RoutePriceInput> prices,
    @Schema(requiredMode = Schema.RequiredMode.REQUIRED, example = "true") Boolean isVisible,
    @Schema(nullable = true, example = "0193d5b2-7c00-7000-8000-0000000000aa") UUID coverImageId,
    @Schema(requiredMode = Schema.RequiredMode.REQUIRED) List<ItineraryItemInput> itinerary,
    @Schema(requiredMode = Schema.RequiredMode.REQUIRED)
        Map<String, RouteTranslationInput> translations,
    @Schema(requiredMode = Schema.RequiredMode.REQUIRED, example = "3") Long version) {

  /** Phần chung với {@link TourInput}. */
  public TourInput tour() {
    return new TourInput(
        startPlaceId, durationMinutes, prices, isVisible, coverImageId, itinerary, translations);
  }
}
