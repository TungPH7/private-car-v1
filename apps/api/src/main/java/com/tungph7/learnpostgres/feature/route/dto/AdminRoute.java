package com.tungph7.learnpostgres.feature.route.dto;

import java.time.Instant;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import com.tungph7.learnpostgres.feature.route.dto.PublicRouteListResponse.RoutePrice;

import io.swagger.v3.oas.annotations.media.Schema;

/**
 * {@code AdminRoute} của API Contract "Tuyến của admin" (docs/specs/PCAR-52/plan.md): một tuyến như
 * form sửa đọc, và như {@code POST}, {@code PUT} trả sau khi lưu. Gồm tuyến Ẩn và bản Nháp (NFR9),
 * nên chỉ tài khoản có quyền {@code route:manage} đọc được.
 *
 * @param position thứ tự trên web; tuyến mới đứng cuối
 * @param prices theo thứ tự của {@code app.vehicle_types}; loại xe không có giá thì không có mục
 * @param isVisible {@code false}: tuyến Ẩn, không có trên web ở mọi ngôn ngữ
 * @param stopPlaceIds điểm dừng theo thứ tự đi
 * @param coverImage {@code null} khi tuyến không có ảnh bìa
 * @param translations cả 6 ngôn ngữ, theo thứ tự của {@code app.locales}; ngôn ngữ chưa có bản dịch
 *     là bản Nháp trống
 * @param version gửi lại trong {@code PUT} (NFR10)
 * @param updatedAt lần lưu cuối, ISO 8601
 */
public record AdminRoute(
    UUID id,
    @Schema(example = "4") int position,
    UUID originPlaceId,
    UUID destinationPlaceId,
    @Schema(example = "120") int distanceKm,
    @Schema(example = "180") int durationMinutes,
    List<RoutePrice> prices,
    boolean isVisible,
    List<UUID> stopPlaceIds,
    @Schema(nullable = true) CoverImage coverImage,
    Map<String, AdminRouteTranslation> translations,
    @Schema(example = "3") long version,
    @Schema(example = "2026-12-17T03:42:00.123456Z") Instant updatedAt) {

  public AdminRoute {
    prices = List.copyOf(prices);
    stopPlaceIds = List.copyOf(stopPlaceIds);
    translations = Collections.unmodifiableMap(new LinkedHashMap<>(translations));
  }

  /**
   * {@code ImageRef & { id }} của hợp đồng: ảnh bìa đang gắn của tuyến.
   *
   * @param id gửi lại trong {@code coverImageId} để giữ ảnh này
   * @param key 32 chữ hex thường; ảnh ở {@code /api/v1/media/{key}.jpg}
   */
  public record CoverImage(
      UUID id,
      @Schema(example = "0123456789abcdef0123456789abcdef") String key,
      @Schema(example = "2048") int width,
      @Schema(example = "1365") int height) {}

  /**
   * {@code RouteTranslationInput & { publishedAt }} của hợp đồng: bản dịch như form đọc.
   *
   * @param status {@code DRAFT} hay {@code PUBLISHED}
   * @param publishedAt lần đầu bản dịch được đăng, giữ nguyên khi về Nháp rồi đăng lại; {@code
   *     null}: chưa từng đăng
   */
  public record AdminRouteTranslation(
      @Schema(allowableValues = {"DRAFT", "PUBLISHED"}) String status,
      @Schema(nullable = true, example = "hue-to-hoi-an") String slug,
      @Schema(nullable = true, example = "Hue to Hoi An") String name,
      @Schema(nullable = true, example = "Hue to Hoi An by private car") String seoTitle,
      @Schema(nullable = true, example = "Private car from Hue to Hoi An over the Hai Van Pass.")
          String seoDescription,
      @Schema(nullable = true) String intro,
      @Schema(example = "[\"Fuel and driver\"]") List<String> included,
      @Schema(example = "[\"Entrance tickets\"]") List<String> excluded,
      @Schema(nullable = true, example = "2026-12-17T03:42:00.123456Z") Instant publishedAt) {

    public AdminRouteTranslation {
      included = List.copyOf(included);
      excluded = List.copyOf(excluded);
    }
  }
}
