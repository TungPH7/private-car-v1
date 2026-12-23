package com.tungph7.learnpostgres.feature.place.dto;

import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

/**
 * {@code TourRef} của API Contract "Địa điểm của admin, phần thêm" (docs/specs/PCAR-104/plan.md):
 * một tour dùng địa điểm, để admin nêu tên nó (ADM-ROUT04.18).
 *
 * @param names tên tour ở cả 6 ngôn ngữ, kể cả của bản Nháp, theo thứ tự của {@code app.locales};
 *     {@code null} ở ngôn ngữ chưa có tên, để admin chọn tên hiện (ADM-TRIP01.8)
 */
public record TourRef(
    UUID id,
    @Schema(example = "{\"en\": \"Hue City Tour\", \"vi\": null}") Map<String, String> names) {

  public TourRef {
    // Không dùng Map.copyOf: names có giá trị null, và thứ tự ngôn ngữ phải giữ.
    names = Collections.unmodifiableMap(new LinkedHashMap<>(names));
  }
}
