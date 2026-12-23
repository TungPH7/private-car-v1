package com.tungph7.learnpostgres.feature.hourlyhire.dto;

import java.util.List;
import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

/**
 * {@code HourlyPackagesResponse} của API Contract "Gói thuê theo giờ công khai"
 * (docs/specs/PCAR-104/plan.md), cho {@code GET /api/v1/hourly-packages}. Không theo ngôn ngữ: gói
 * chỉ có số, chữ của trang nằm ở web.
 *
 * @param vndPerUsd số đồng cho 1 USD; {@code null} khi admin chưa đặt tỷ giá, web chỉ hiện VND
 * @param packages gói theo thứ tự của admin; trống khi chưa có gói
 */
public record HourlyPackagesResponse(
    @Schema(example = "26000", nullable = true) Integer vndPerUsd, List<HourlyPackage> packages) {

  public HourlyPackagesResponse {
    packages = List.copyOf(packages);
  }

  /**
   * Một gói thuê theo giờ.
   *
   * @param id đổi sau mỗi lần admin lưu bảng gói: client chỉ dùng trong một lần render
   * @param hours số giờ, 1–24
   * @param kmLimit số km tối đa, 1–1.000
   * @param prices ít nhất một, theo {@code position} của loại xe; loại xe không có giá thì không có
   *     trong danh sách
   */
  public record HourlyPackage(
      UUID id,
      @Schema(example = "4") int hours,
      @Schema(example = "50") int kmLimit,
      List<HourlyPackagePrice> prices) {

    public HourlyPackage {
      prices = List.copyOf(prices);
    }
  }

  /**
   * Giá của một loại xe trong gói. Mỗi giá là số đồng, số nguyên 1.000–100.000.000.
   *
   * @param vehicleType {@code seat-4} hay {@code seat-7}
   * @param vnd giá trọn gói
   * @param extraHourVnd giá mỗi giờ vượt; {@code null}: web không hiện dòng đó
   * @param extraKmVnd giá mỗi km vượt; {@code null}: web không hiện dòng đó
   */
  public record HourlyPackagePrice(
      @Schema(example = "seat-4") String vehicleType,
      @Schema(example = "800000") int vnd,
      @Schema(example = "150000", nullable = true) Integer extraHourVnd,
      @Schema(example = "8000", nullable = true) Integer extraKmVnd) {}
}
