package com.tungph7.learnpostgres.feature.place.dto;

import java.time.Instant;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

/**
 * {@code AdminPlace} của API Contract "Địa điểm của admin" (docs/specs/PCAR-52/plan.md): một địa
 * điểm như form sửa đọc, và như {@code POST}, {@code PUT} trả sau khi lưu. {@code usedByTours} là
 * phần thêm của docs/specs/PCAR-104/plan.md.
 *
 * @param image {@code null} khi địa điểm không có ảnh
 * @param translations cả 6 ngôn ngữ, theo thứ tự của {@code app.locales}
 * @param usedByRoutes tuyến có nó là điểm đi, điểm đến hay điểm dừng, theo thứ tự trên web
 * @param usedByTours tour có nó là thành phố xuất phát hay một dòng lịch trình, kể cả tour Ẩn, theo
 *     thứ tự trên web
 * @param version gửi lại trong {@code PUT} (NFR10)
 * @param updatedAt lần lưu cuối, ISO 8601
 */
public record AdminPlace(
    UUID id,
    boolean isAirport,
    @Schema(nullable = true) PlaceImage image,
    Map<String, PlaceTranslationInput> translations,
    List<RouteRef> usedByRoutes,
    List<TourRef> usedByTours,
    @Schema(example = "3") long version,
    @Schema(example = "2026-12-17T03:42:00.123456Z") Instant updatedAt) {

  public AdminPlace {
    translations = Collections.unmodifiableMap(new LinkedHashMap<>(translations));
    usedByRoutes = List.copyOf(usedByRoutes);
    usedByTours = List.copyOf(usedByTours);
  }

  /**
   * {@code ImageRef & { id }} của hợp đồng: ảnh đang gắn của địa điểm.
   *
   * @param id gửi lại trong {@code imageId} để giữ ảnh này
   * @param key 32 chữ hex thường; ảnh ở {@code /api/v1/media/{key}.jpg}
   */
  public record PlaceImage(
      UUID id,
      @Schema(example = "0123456789abcdef0123456789abcdef") String key,
      @Schema(example = "2048") int width,
      @Schema(example = "1365") int height) {}
}
