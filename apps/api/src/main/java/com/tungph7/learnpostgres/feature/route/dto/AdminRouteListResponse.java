package com.tungph7.learnpostgres.feature.route.dto;

import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import com.tungph7.learnpostgres.feature.route.dto.PublicRouteListResponse.ImageRef;
import com.tungph7.learnpostgres.feature.route.dto.PublicRouteListResponse.RoutePrice;

import io.swagger.v3.oas.annotations.media.Schema;

/**
 * Body của {@code GET /api/v1/admin/routes} (API Contract "Tuyến của admin" của
 * docs/specs/PCAR-52/plan.md): mọi tuyến, kể cả tuyến Ẩn, theo {@code position}, tức thứ tự trên
 * web.
 */
public record AdminRouteListResponse(List<AdminRouteListItem> routes) {

  public AdminRouteListResponse {
    routes = List.copyOf(routes);
  }

  /**
   * Một dòng của trang Tuyến xe (ADM-ROUT01.6).
   *
   * @param position thứ tự trên web; số lớn hơn đứng sau
   * @param origin tên điểm đi ở cả 6 ngôn ngữ, theo thứ tự của {@code app.locales}; tên tiếng Anh ở
   *     ngôn ngữ chưa có bản dịch
   * @param destination tên điểm đến, như {@code origin}
   * @param distanceKm quãng đường, km, cho dòng "120 km · 3 giờ" dưới tên tuyến (ADM-ROUT01.8)
   * @param durationMinutes thời gian đi, phút, cho dòng đó
   * @param prices theo {@code position} của loại xe; trống khi tuyến chưa có giá
   * @param isVisible {@code false}: tuyến Ẩn, không có trên web ở mọi ngôn ngữ
   * @param publishedLocales ngôn ngữ có bản Đã đăng, theo thứ tự của {@code app.locales}
   * @param coverImage {@code null} khi tuyến chưa có ảnh bìa
   */
  public record AdminRouteListItem(
      UUID id,
      @Schema(example = "1") int position,
      @Schema(example = "{\"en\": \"Hue\", \"vi\": \"Huế\"}") Map<String, String> origin,
      @Schema(example = "{\"en\": \"Hoi An\", \"vi\": \"Hội An\"}") Map<String, String> destination,
      @Schema(example = "120") int distanceKm,
      @Schema(example = "180") int durationMinutes,
      List<RoutePrice> prices,
      boolean isVisible,
      @Schema(example = "[\"en\", \"vi\"]") List<String> publishedLocales,
      @Schema(nullable = true) ImageRef coverImage) {

    public AdminRouteListItem {
      origin = Collections.unmodifiableMap(new LinkedHashMap<>(origin));
      destination = Collections.unmodifiableMap(new LinkedHashMap<>(destination));
      prices = List.copyOf(prices);
      publishedLocales = List.copyOf(publishedLocales);
    }
  }
}
