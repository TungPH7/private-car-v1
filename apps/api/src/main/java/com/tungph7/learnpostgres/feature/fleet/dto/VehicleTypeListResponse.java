package com.tungph7.learnpostgres.feature.fleet.dto;

import java.util.List;

import com.tungph7.learnpostgres.feature.route.dto.PublicRouteListResponse.ImageRef;

import io.swagger.v3.oas.annotations.media.Schema;

/**
 * Các loại xe ở một ngôn ngữ, theo API Contract "Loại xe công khai" của
 * docs/specs/PCAR-154/plan.md. Không có {@code version} hay người sửa.
 *
 * @param locale ngôn ngữ được hỏi
 * @param vehicleTypes theo {@code position} của {@code app.vehicle_types}
 */
public record VehicleTypeListResponse(
    @Schema(example = "ja") String locale, List<VehicleType> vehicleTypes) {

  /**
   * Một loại xe. Phần chưa ai nhập trên admin là {@code null}, và {@code amenities} là danh sách
   * trống (AC3).
   *
   * @param seats số chỗ, kể cả tài xế
   * @param passengers số khách tối đa, không kể tài xế
   * @param image web đọc nó ở {@code /media/{key}.jpg}
   * @param model mẫu xe
   * @param largeSuitcases 0–9
   * @param smallBags 0–9
   * @param amenities các tiện nghi đang bật, theo một thứ tự cố định
   */
  @Schema(name = "PublicVehicleType")
  public record VehicleType(
      @Schema(
              example = "seat-4",
              allowableValues = {"seat-4", "seat-7"})
          String code,
      @Schema(example = "4") int seats,
      @Schema(example = "3") int passengers,
      @Schema(nullable = true) ImageRef image,
      @Schema(nullable = true) TextInLocale model,
      @Schema(example = "2", nullable = true) Integer largeSuitcases,
      @Schema(example = "2", nullable = true) Integer smallBags,
      @Schema(
              example =
                  "[\"air-conditioning\", \"bottled-water\", \"phone-charger\", \"wifi\","
                      + " \"child-seat\"]")
          List<String> amenities) {}
}
