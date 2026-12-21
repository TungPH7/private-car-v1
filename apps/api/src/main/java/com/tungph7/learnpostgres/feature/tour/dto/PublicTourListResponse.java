package com.tungph7.learnpostgres.feature.tour.dto;

import java.util.List;
import java.util.UUID;

import com.tungph7.learnpostgres.feature.route.dto.PublicRouteListResponse.ImageRef;
import com.tungph7.learnpostgres.feature.route.dto.PublicRouteListResponse.LocalizedSlug;
import com.tungph7.learnpostgres.feature.route.dto.PublicRouteListResponse.RoutePrice;

import io.swagger.v3.oas.annotations.media.Schema;

/**
 * {@code TourListResponse} của API Contract "Tour công khai" (docs/specs/PCAR-104/plan.md): danh
 * sách tour hiện ở một ngôn ngữ, cho {@code GET /api/v1/tours?locale=}. {@code RoutePrice}, {@code
 * ImageRef} và {@code LocalizedSlug} là kiểu có sẵn của PCAR-52, hợp đồng dùng lại.
 *
 * @param locale ngôn ngữ của request
 * @param vndPerUsd số đồng cho 1 USD; {@code null} khi admin chưa đặt tỷ giá, web chỉ hiện VND
 * @param localesWithTours ngôn ngữ có ít nhất một tour hiện, theo thứ tự của {@code app.locales}:
 *     hreflang của danh sách tour (AC2) và sitemap (AC9)
 * @param tours tour hiện ở ngôn ngữ này, theo thứ tự của admin
 */
public record PublicTourListResponse(
    @Schema(example = "en") String locale,
    @Schema(example = "26000", nullable = true) Integer vndPerUsd,
    @Schema(example = "[\"en\", \"vi\"]") List<String> localesWithTours,
    List<TourSummary> tours) {

  public PublicTourListResponse {
    localesWithTours = List.copyOf(localesWithTours);
    tours = List.copyOf(tours);
  }

  /**
   * Một tour hiện ở ngôn ngữ của request.
   *
   * @param slug slug đang dùng ở ngôn ngữ của request
   * @param name tên tour: H1 của trang tour, chữ link của footer và của thẻ
   * @param startPlace thành phố xuất phát
   * @param durationMinutes thời lượng, phút, 1–1.440
   * @param prices ít nhất một, theo {@code position} của loại xe
   * @param coverImage {@code null} khi tour chưa có ảnh bìa
   * @param alternates mọi bản Đã đăng, kể cả bản của request, theo thứ tự của ngôn ngữ
   */
  public record TourSummary(
      UUID id,
      @Schema(example = "hue-city-tour-3-sites") String slug,
      @Schema(example = "Hue City Tour – 3 Sites") String name,
      PlaceName startPlace,
      @Schema(example = "480") int durationMinutes,
      List<RoutePrice> prices,
      @Schema(nullable = true) ImageRef coverImage,
      List<LocalizedSlug> alternates) {

    public TourSummary {
      prices = List.copyOf(prices);
      alternates = List.copyOf(alternates);
    }
  }

  /**
   * Một địa điểm, chỉ với tên.
   *
   * @param name tên ở ngôn ngữ của request; tên tiếng Anh khi chưa có bản dịch đó
   */
  public record PlaceName(UUID id, @Schema(example = "Hue") String name) {}
}
