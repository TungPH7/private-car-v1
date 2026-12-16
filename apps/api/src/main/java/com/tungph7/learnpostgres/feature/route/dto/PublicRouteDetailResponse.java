package com.tungph7.learnpostgres.feature.route.dto;

import java.util.List;
import java.util.UUID;

import com.tungph7.learnpostgres.feature.route.dto.PublicRouteListResponse.ImageRef;
import com.tungph7.learnpostgres.feature.route.dto.PublicRouteListResponse.LocalizedSlug;
import com.tungph7.learnpostgres.feature.route.dto.PublicRouteListResponse.PlaceRef;
import com.tungph7.learnpostgres.feature.route.dto.PublicRouteListResponse.RoutePrice;

import io.swagger.v3.oas.annotations.media.Schema;

/**
 * {@code RouteDetailResponse} của API Contract "Tuyến công khai" (docs/specs/PCAR-52/plan.md): một
 * tuyến hiện ở một ngôn ngữ, cho {@code GET /api/v1/routes/{slug}?locale=}.
 *
 * @param locale ngôn ngữ của request
 * @param vndPerUsd số đồng cho 1 USD; {@code null} khi admin chưa đặt tỷ giá, web chỉ hiện VND
 *     (AC25)
 * @param route tuyến; {@code route.slug} khác slug của URL khi URL dùng slug cũ, web trả 308
 */
public record PublicRouteDetailResponse(
    @Schema(example = "en") String locale,
    @Schema(example = "26000", nullable = true) Integer vndPerUsd,
    RouteDetail route) {

  /**
   * {@code RouteDetail}: mọi trường của {@code RouteSummary}, cộng chữ của trang tuyến. Record Java
   * không kế thừa được, nên các trường của {@code RouteSummary} lặp lại ở đây, cùng tên và thứ tự.
   *
   * @param slug slug đang dùng ở ngôn ngữ của request
   * @param name tên tuyến: H1 của trang tuyến
   * @param prices ít nhất một, theo {@code position} của loại xe
   * @param coverImage {@code null} khi tuyến chưa có ảnh bìa
   * @param alternates mọi bản Đã đăng, kể cả bản của request, theo thứ tự của ngôn ngữ
   * @param seoTitle title của trang
   * @param seoDescription meta description của trang
   * @param intro chữ thuần, dòng trống tách đoạn; {@code null} khi trống
   * @param included giá gồm, theo thứ tự bạn nhập; trống khi không có
   * @param excluded giá không gồm, như {@code included}
   * @param stops điểm dừng theo thứ tự đi; trống khi không có
   * @param airportPickup đoạn "Đón sân bay" của điểm đi ở ngôn ngữ này; {@code null} khi điểm đi
   *     không phải sân bay hay sân bay chưa có đủ 3 mục ở ngôn ngữ này
   */
  public record RouteDetail(
      UUID id,
      @Schema(example = "da-nang-airport-to-hoi-an") String slug,
      @Schema(example = "Da Nang Airport to Hoi An") String name,
      PlaceRef origin,
      PlaceRef destination,
      @Schema(example = "30") int distanceKm,
      @Schema(example = "45") int durationMinutes,
      List<RoutePrice> prices,
      @Schema(nullable = true) ImageRef coverImage,
      List<LocalizedSlug> alternates,
      @Schema(example = "Da Nang Airport to Hoi An private car | Lantern Drivers") String seoTitle,
      @Schema(example = "Private car from Da Nang Airport to Hoi An, fixed price per car.")
          String seoDescription,
      @Schema(nullable = true) String intro,
      @Schema(example = "[\"Fuel\", \"Tolls\"]") List<String> included,
      @Schema(example = "[\"Tips\"]") List<String> excluded,
      List<RouteStop> stops,
      @Schema(nullable = true) AirportPickup airportPickup) {

    public RouteDetail {
      prices = List.copyOf(prices);
      alternates = List.copyOf(alternates);
      included = List.copyOf(included);
      excluded = List.copyOf(excluded);
      stops = List.copyOf(stops);
    }
  }

  /**
   * Một điểm dừng của tuyến.
   *
   * @param id id của địa điểm
   * @param name tên ở ngôn ngữ của request; tên tiếng Anh khi chưa có bản dịch đó
   * @param description mô tả ngắn ở ngôn ngữ của request; {@code null} khi trống
   * @param image {@code null} khi địa điểm chưa có ảnh
   */
  public record RouteStop(
      UUID id,
      @Schema(example = "Hai Van Pass") String name,
      @Schema(nullable = true) String description,
      @Schema(nullable = true) ImageRef image) {}

  /** Ba bước của đoạn "Đón sân bay", chữ của admin ở ngôn ngữ của request (AC23). */
  public record AirportPickup(
      String whereDriverWaits, String howLongWeWait, String ifFlightIsLate) {}
}
