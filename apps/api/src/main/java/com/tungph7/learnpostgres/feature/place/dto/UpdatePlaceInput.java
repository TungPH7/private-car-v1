package com.tungph7.learnpostgres.feature.place.dto;

import java.util.Map;
import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

/**
 * Body của {@code PUT /api/v1/admin/places/{placeId}}, {@code UpdatePlaceInput} của API Contract
 * "Địa điểm của admin" (docs/specs/PCAR-52/plan.md): {@link PlaceInput} cùng {@code version} mà
 * form đã đọc (NFR10).
 *
 * @param version {@code version} của {@link AdminPlace} khi form mở; khác bản trong DB thì 409
 *     {@code OPTIMISTIC_LOCK_CONFLICT} và không gì được ghi
 */
public record UpdatePlaceInput(
    @Schema(requiredMode = Schema.RequiredMode.REQUIRED) Boolean isAirport,
    @Schema(nullable = true, example = "0193d5b2-7c00-7000-8000-0000000000aa") UUID imageId,
    @Schema(requiredMode = Schema.RequiredMode.REQUIRED)
        Map<String, PlaceTranslationInput> translations,
    @Schema(requiredMode = Schema.RequiredMode.REQUIRED, example = "3") Long version) {

  /** Phần chung với {@link PlaceInput}. */
  public PlaceInput place() {
    return new PlaceInput(isAirport, imageId, translations);
  }
}
