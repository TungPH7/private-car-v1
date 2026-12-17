package com.tungph7.learnpostgres.feature.route.dto;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

/**
 * Body của {@code POST /api/v1/admin/routes}, {@code RouteInput} của API Contract "Tuyến của admin"
 * (docs/specs/PCAR-52/plan.md). {@code AdminRouteService} kiểm mọi trường trong một lần (AC41,
 * NFR10), nên record này không có ràng buộc nào: {@code field} của lỗi là đường dẫn của request,
 * như {@code translations.vi.slug} hay {@code prices[1].vnd}.
 *
 * <p>Số là {@link BigDecimal}, không {@code Integer}: Jackson cắt số lẻ như {@code 1200000.5} thành
 * {@code 1200000} khi đọc vào {@code Integer}, còn api phải báo nó ở ô đó (AC41).
 *
 * @param destinationPlaceId khác {@code originPlaceId}
 * @param distanceKm số nguyên 1–2.000
 * @param durationMinutes số nguyên 1–2.880
 * @param prices mỗi loại xe tối đa một lần; ít nhất một khi {@code isVisible}
 * @param isVisible tuyến Hiện; form của tuyến mới mặc định {@code false}
 * @param coverImageId ảnh vừa tải lên, hay ảnh bìa đang gắn của chính tuyến này; {@code null}:
 *     không ảnh bìa
 * @param stopPlaceIds tối đa 20, theo thứ tự đi
 * @param translations đủ 6 ngôn ngữ của {@code app.locales}
 */
public record RouteInput(
    @Schema(requiredMode = Schema.RequiredMode.REQUIRED) UUID originPlaceId,
    @Schema(requiredMode = Schema.RequiredMode.REQUIRED) UUID destinationPlaceId,
    @Schema(
            requiredMode = Schema.RequiredMode.REQUIRED,
            type = "integer",
            example = "120",
            minimum = "1",
            maximum = "2000")
        BigDecimal distanceKm,
    @Schema(
            requiredMode = Schema.RequiredMode.REQUIRED,
            type = "integer",
            example = "180",
            minimum = "1",
            maximum = "2880")
        BigDecimal durationMinutes,
    @Schema(requiredMode = Schema.RequiredMode.REQUIRED) List<RoutePriceInput> prices,
    @Schema(requiredMode = Schema.RequiredMode.REQUIRED, example = "false") Boolean isVisible,
    @Schema(nullable = true, example = "0193d5b2-7c00-7000-8000-0000000000aa") UUID coverImageId,
    @Schema(requiredMode = Schema.RequiredMode.REQUIRED) List<UUID> stopPlaceIds,
    @Schema(requiredMode = Schema.RequiredMode.REQUIRED)
        Map<String, RouteTranslationInput> translations) {

  /**
   * {@code RoutePrice} của hợp đồng, trong request: giá trọn gói của một loại xe.
   *
   * @param vehicleType mã của {@code app.vehicle_types}, như {@code seat-4}
   * @param vnd số nguyên 1.000–100.000.000
   */
  public record RoutePriceInput(
      @Schema(requiredMode = Schema.RequiredMode.REQUIRED, example = "seat-4") String vehicleType,
      @Schema(
              requiredMode = Schema.RequiredMode.REQUIRED,
              type = "integer",
              example = "1200000",
              minimum = "1000",
              maximum = "100000000")
          BigDecimal vnd) {}
}
