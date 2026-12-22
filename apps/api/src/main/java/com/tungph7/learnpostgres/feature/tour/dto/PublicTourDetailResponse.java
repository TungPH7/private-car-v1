package com.tungph7.learnpostgres.feature.tour.dto;

import java.util.List;
import java.util.UUID;

import com.fasterxml.jackson.annotation.JsonSubTypes;
import com.fasterxml.jackson.annotation.JsonTypeInfo;
import com.tungph7.learnpostgres.feature.route.dto.PublicRouteListResponse.ImageRef;
import com.tungph7.learnpostgres.feature.route.dto.PublicRouteListResponse.LocalizedSlug;
import com.tungph7.learnpostgres.feature.route.dto.PublicRouteListResponse.RoutePrice;
import com.tungph7.learnpostgres.feature.tour.dto.PublicTourListResponse.PlaceName;

import io.swagger.v3.oas.annotations.media.DiscriminatorMapping;
import io.swagger.v3.oas.annotations.media.Schema;

/**
 * {@code TourDetailResponse} của API Contract "Tour công khai" (docs/specs/PCAR-104/plan.md): một
 * tour hiện ở một ngôn ngữ, cho {@code GET /api/v1/tours/{slug}?locale=}.
 *
 * @param locale ngôn ngữ của request
 * @param vndPerUsd số đồng cho 1 USD; {@code null} khi admin chưa đặt tỷ giá, web chỉ hiện VND
 * @param tour tour; {@code tour.slug} khác slug của URL khi URL dùng slug cũ, web trả 308 (AC9)
 */
public record PublicTourDetailResponse(
    @Schema(example = "en") String locale,
    @Schema(example = "26000", nullable = true) Integer vndPerUsd,
    TourDetail tour) {

  /**
   * {@code TourDetail}: mọi trường của {@code TourSummary}, cộng chữ của trang tour. Record Java
   * không kế thừa được, nên các trường của {@code TourSummary} lặp lại ở đây, cùng tên và thứ tự.
   *
   * @param slug slug đang dùng ở ngôn ngữ của request
   * @param name tên tour: H1 của trang tour
   * @param startPlace thành phố xuất phát
   * @param durationMinutes thời lượng, phút, 1–1.440
   * @param prices ít nhất một, theo {@code position} của loại xe
   * @param coverImage {@code null} khi tour chưa có ảnh bìa
   * @param alternates mọi bản Đã đăng, kể cả bản của request, theo thứ tự của ngôn ngữ
   * @param nameEn tên của bản {@code en} Đã đăng; {@code null} khi không có bản đó, kể cả khi nó là
   *     Nháp (NFR8)
   * @param seoTitle title của trang
   * @param seoDescription meta description của trang
   * @param intro chữ thuần, dòng trống tách đoạn; {@code null} khi trống
   * @param included giá gồm, theo thứ tự bạn nhập; trống khi không có
   * @param excluded giá không gồm, như {@code included}
   * @param itinerary lịch trình theo thứ tự của admin, tối đa 20 dòng; trống khi không có
   */
  public record TourDetail(
      UUID id,
      @Schema(example = "hue-city-tour-3-sites") String slug,
      @Schema(example = "Hue City Tour – 3 Sites") String name,
      PlaceName startPlace,
      @Schema(example = "480") int durationMinutes,
      List<RoutePrice> prices,
      @Schema(nullable = true) ImageRef coverImage,
      List<LocalizedSlug> alternates,
      @Schema(example = "Hue City Tour – 3 Sites", nullable = true) String nameEn,
      @Schema(example = "Hue City Tour by Private Car | Lantern Drivers") String seoTitle,
      @Schema(example = "Hue city tour by private car, fixed price per car.") String seoDescription,
      @Schema(nullable = true) String intro,
      @Schema(example = "[\"Fuel\", \"Tolls\"]") List<String> included,
      @Schema(example = "[\"Tickets\"]") List<String> excluded,
      List<ItineraryItem> itinerary) {

    public TourDetail {
      prices = List.copyOf(prices);
      alternates = List.copyOf(alternates);
      included = List.copyOf(included);
      excluded = List.copyOf(excluded);
      itinerary = List.copyOf(itinerary);
    }
  }

  /**
   * Một dòng lịch trình: một Địa điểm ({@code kind = PLACE}) hay chữ tự do ({@code kind = TEXT}).
   * JSON có {@code kind} và chỉ các trường của loại đó.
   */
  @JsonTypeInfo(use = JsonTypeInfo.Id.NAME, property = "kind")
  @JsonSubTypes({
    @JsonSubTypes.Type(value = PlaceItem.class, name = "PLACE"),
    @JsonSubTypes.Type(value = TextItem.class, name = "TEXT")
  })
  @Schema(
      oneOf = {PlaceItem.class, TextItem.class},
      discriminatorProperty = "kind",
      discriminatorMapping = {
        @DiscriminatorMapping(value = "PLACE", schema = PlaceItem.class),
        @DiscriminatorMapping(value = "TEXT", schema = TextItem.class)
      })
  public sealed interface ItineraryItem permits PlaceItem, TextItem {

    /** Giờ treo tường ở Việt Nam, {@code HH:mm} (NFR13); {@code null} khi dòng không có giờ. */
    String time();
  }

  /** Dòng lịch trình là một Địa điểm. */
  public record PlaceItem(
      @Schema(example = "08:00", nullable = true) String time, ItineraryPlace place)
      implements ItineraryItem {}

  /**
   * Dòng lịch trình là chữ tự do.
   *
   * @param text chữ thuần ở ngôn ngữ của request, của bản Đã đăng; 1–120 ký tự
   */
  public record TextItem(
      @Schema(example = "12:00", nullable = true) String time,
      @Schema(example = "Lunch in the city") String text)
      implements ItineraryItem {}

  /**
   * Địa điểm của một dòng lịch trình.
   *
   * @param id id của địa điểm
   * @param name tên ở ngôn ngữ của request; tên tiếng Anh khi chưa có bản dịch đó
   * @param description mô tả ngắn ở ngôn ngữ của request; {@code null} khi trống
   * @param image {@code null} khi địa điểm chưa có ảnh
   */
  public record ItineraryPlace(
      UUID id,
      @Schema(example = "Imperial Citadel") String name,
      @Schema(nullable = true) String description,
      @Schema(nullable = true) ImageRef image) {}
}
