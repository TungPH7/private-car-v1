package com.tungph7.learnpostgres.feature.route.dto;

import java.util.List;
import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

/**
 * {@code RouteListResponse} của API Contract "Tuyến công khai" (docs/specs/PCAR-52/plan.md): danh
 * sách tuyến hiện ở một ngôn ngữ, cho {@code GET /api/v1/routes?locale=}. Các record lồng bên trong
 * là kiểu của hợp đồng mà trang tuyến cũng dùng.
 *
 * @param locale ngôn ngữ của request
 * @param vndPerUsd số đồng cho 1 USD; {@code null} khi admin chưa đặt tỷ giá, web chỉ hiện VND
 *     (AC25)
 * @param localesWithRoutes ngôn ngữ có ít nhất một tuyến hiện, theo thứ tự của {@code app.locales}
 * @param routes tuyến hiện ở ngôn ngữ này, theo thứ tự của admin
 */
public record PublicRouteListResponse(
    @Schema(example = "en") String locale,
    @Schema(example = "26000", nullable = true) Integer vndPerUsd,
    @Schema(example = "[\"en\", \"vi\"]") List<String> localesWithRoutes,
    List<RouteSummary> routes) {

  public PublicRouteListResponse {
    localesWithRoutes = List.copyOf(localesWithRoutes);
    routes = List.copyOf(routes);
  }

  /**
   * Một tuyến hiện ở ngôn ngữ của request.
   *
   * @param slug slug đang dùng ở ngôn ngữ của request
   * @param name tên tuyến: H1 của trang tuyến, chữ của link chiều ngược lại
   * @param prices ít nhất một, theo {@code position} của loại xe
   * @param coverImage {@code null} khi tuyến chưa có ảnh bìa
   * @param alternates mọi bản Đã đăng, kể cả bản của request, theo thứ tự của ngôn ngữ
   */
  public record RouteSummary(
      UUID id,
      @Schema(example = "da-nang-airport-to-hoi-an") String slug,
      @Schema(example = "Da Nang Airport to Hoi An") String name,
      PlaceRef origin,
      PlaceRef destination,
      @Schema(example = "30") int distanceKm,
      @Schema(example = "45") int durationMinutes,
      List<RoutePrice> prices,
      @Schema(nullable = true) ImageRef coverImage,
      List<LocalizedSlug> alternates) {

    public RouteSummary {
      prices = List.copyOf(prices);
      alternates = List.copyOf(alternates);
    }
  }

  /**
   * Điểm đi hay điểm đến.
   *
   * @param name tên ở ngôn ngữ của request; tên tiếng Anh khi chưa có bản dịch đó
   * @param nameEn tên tiếng Anh, cho dòng tóm tắt của tin nhắn (AC2)
   */
  public record PlaceRef(
      UUID id,
      @Schema(example = "Da Nang Airport") String name,
      @Schema(example = "Da Nang Airport") String nameEn,
      boolean isAirport) {}

  /** Slug của tuyến ở một ngôn ngữ có bản Đã đăng. */
  public record LocalizedSlug(
      @Schema(example = "vi") String locale,
      @Schema(example = "san-bay-da-nang-den-hoi-an") String slug) {}

  /**
   * Giá trọn gói của một loại xe.
   *
   * @param vehicleType {@code seat-4} hay {@code seat-7}
   * @param vnd số đồng, số nguyên 1.000–100.000.000
   */
  public record RoutePrice(
      @Schema(example = "seat-4") String vehicleType, @Schema(example = "1200000") int vnd) {}

  /**
   * Ảnh đã chuẩn hóa; web đọc nó ở {@code /media/{key}.jpg}.
   *
   * @param key 32 chữ hex thường
   * @param width px, tối đa 2048
   * @param height px, tối đa 2048
   */
  public record ImageRef(
      @Schema(example = "0123456789abcdef0123456789abcdef") String key,
      @Schema(example = "2048") int width,
      @Schema(example = "1365") int height) {}
}
