package com.tungph7.learnpostgres.feature.place.dto;

import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

/**
 * {@code RouteRef} của API Contract "Địa điểm của admin" (docs/specs/PCAR-52/plan.md): một tuyến
 * dùng địa điểm, để admin nêu tên nó (ADM-ROUT04.18).
 *
 * @param origin tên điểm đi ở cả 6 ngôn ngữ, theo thứ tự của {@code app.locales}; tên tiếng Anh ở
 *     ngôn ngữ chưa có bản dịch
 * @param destination tên điểm đến, như {@code origin}
 */
public record RouteRef(
    UUID id,
    @Schema(example = "{\"en\": \"Hue\", \"vi\": \"Huế\"}") Map<String, String> origin,
    @Schema(example = "{\"en\": \"Hoi An\", \"vi\": \"Hội An\"}") Map<String, String> destination) {

  public RouteRef {
    origin = Collections.unmodifiableMap(new LinkedHashMap<>(origin));
    destination = Collections.unmodifiableMap(new LinkedHashMap<>(destination));
  }
}
