package com.tungph7.learnpostgres.feature.place.dto;

import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

/**
 * Body của {@code GET /api/v1/admin/places} (API Contract "Địa điểm của admin" của
 * docs/specs/PCAR-52/plan.md): mọi địa điểm, không phân trang. Admin xếp A đến Z theo tên ở ngôn
 * ngữ giao diện.
 */
public record AdminPlaceListResponse(List<AdminPlaceListItem> places) {

  public AdminPlaceListResponse {
    places = List.copyOf(places);
  }

  /**
   * Một dòng của trang Địa điểm (ADM-ROUT03.6 đến .8).
   *
   * @param names tên ở cả 6 ngôn ngữ, theo thứ tự của {@code app.locales}; tên tiếng Anh ở ngôn ngữ
   *     chưa có bản dịch
   * @param routeCount số tuyến có nó là điểm đi, điểm đến hay điểm dừng
   * @param tourCount số tour có nó là thành phố xuất phát hay một dòng lịch trình, kể cả tour Ẩn
   */
  public record AdminPlaceListItem(
      UUID id,
      @Schema(example = "{\"en\": \"Da Nang Airport\", \"vi\": \"Sân bay Đà Nẵng\"}")
          Map<String, String> names,
      boolean isAirport,
      @Schema(example = "2") int routeCount,
      @Schema(example = "3") int tourCount) {

    public AdminPlaceListItem {
      names = Collections.unmodifiableMap(new LinkedHashMap<>(names));
    }
  }
}
