package com.tungph7.learnpostgres.feature.fleet.dto;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import com.tungph7.learnpostgres.feature.fleet.domain.DriverText;

import io.swagger.v3.oas.annotations.media.Schema;

/**
 * Body của {@code PUT /api/v1/admin/drivers/{driverId}}: {@link DriverInput} cùng {@code version}
 * mà form đã đọc (NFR7).
 *
 * @param version {@code version} của {@link AdminDriver} khi form mở; khác bản trong DB thì 409
 *     {@code OPTIMISTIC_LOCK_CONFLICT} và không gì được ghi
 */
public record UpdateDriverInput(
    @Schema(requiredMode = Schema.RequiredMode.REQUIRED, example = "Demo An", maxLength = 40)
        String firstName,
    @Schema(nullable = true, example = "0193d5b2-7c00-7000-8000-0000000000aa") UUID photoId,
    @Schema(nullable = true, type = "integer", example = "2012", minimum = "1960")
        BigDecimal drivingSince,
    @Schema(
            nullable = true,
            example = "hue",
            allowableValues = {"da-nang", "hoi-an", "hue", "quang-tri", "quang-binh"})
        String homePlace,
    @Schema(requiredMode = Schema.RequiredMode.REQUIRED, example = "[\"en\", \"vi\"]")
        List<String> languages,
    @Schema(requiredMode = Schema.RequiredMode.REQUIRED, example = "true") Boolean hasConsent,
    @Schema(requiredMode = Schema.RequiredMode.REQUIRED, example = "false") Boolean isVisible,
    @Schema(requiredMode = Schema.RequiredMode.REQUIRED) Map<String, DriverText> translations,
    @Schema(requiredMode = Schema.RequiredMode.REQUIRED, example = "3") Long version) {

  /** Phần chung với {@link DriverInput}. */
  public DriverInput driver() {
    return new DriverInput(
        firstName,
        photoId,
        drivingSince,
        homePlace,
        languages,
        hasConsent,
        isVisible,
        translations);
  }
}
