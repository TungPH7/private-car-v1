package com.tungph7.learnpostgres.feature.tour.dto;

import java.time.Instant;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import com.tungph7.learnpostgres.feature.route.dto.AdminRoute.AdminRouteTranslation;
import com.tungph7.learnpostgres.feature.route.dto.AdminRoute.CoverImage;
import com.tungph7.learnpostgres.feature.route.dto.PublicRouteListResponse.RoutePrice;

import io.swagger.v3.oas.annotations.media.Schema;

/**
 * {@code AdminTour} của API Contract "Tour của admin" (docs/specs/PCAR-104/plan.md): một tour như
 * form sửa đọc, và như {@code POST}, {@code PUT} trả sau khi lưu. Gồm tour Ẩn và bản Nháp, nên chỉ
 * tài khoản có quyền {@code tour:manage} đọc được. Giá, ảnh bìa và bản dịch cùng hình với của
 * tuyến.
 *
 * @param position thứ tự trên web; tour mới đứng cuối
 * @param prices theo thứ tự của {@code app.vehicle_types}; loại xe không có giá thì không có mục
 * @param isVisible {@code false}: tour Ẩn, không có trên web ở mọi ngôn ngữ
 * @param coverImage {@code null} khi tour không có ảnh bìa
 * @param itinerary các dòng lịch trình theo thứ tự trong ngày
 * @param translations cả 6 ngôn ngữ, theo thứ tự của {@code app.locales}; ngôn ngữ chưa có bản dịch
 *     là bản Nháp trống
 * @param version gửi lại trong {@code PUT} (NFR9); tăng ở mọi lần lưu, có thể hơn một
 * @param updatedAt lần lưu cuối, ISO 8601
 */
public record AdminTour(
    UUID id,
    @Schema(example = "4") int position,
    UUID startPlaceId,
    @Schema(example = "480") int durationMinutes,
    List<RoutePrice> prices,
    boolean isVisible,
    @Schema(nullable = true) CoverImage coverImage,
    List<ItineraryItemInput> itinerary,
    Map<String, AdminRouteTranslation> translations,
    @Schema(example = "3") long version,
    @Schema(example = "2026-12-23T03:42:00.123456Z") Instant updatedAt) {

  public AdminTour {
    prices = List.copyOf(prices);
    itinerary = List.copyOf(itinerary);
    translations = Collections.unmodifiableMap(new LinkedHashMap<>(translations));
  }
}
