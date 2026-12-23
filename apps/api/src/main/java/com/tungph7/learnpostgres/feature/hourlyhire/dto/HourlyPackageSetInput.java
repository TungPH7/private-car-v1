package com.tungph7.learnpostgres.feature.hourlyhire.dto;

import java.math.BigDecimal;
import java.util.List;

import io.swagger.v3.oas.annotations.media.Schema;

/**
 * Body của {@code PUT /api/v1/admin/hourly-packages} (API Contract "Gói thuê theo giờ của admin"
 * của docs/specs/PCAR-104/plan.md): cả bảng gói, theo thứ tự trên web. {@code
 * HourlyPackageInputRules} kiểm mọi trường trong một lần (AC19, NFR9), nên record này không có ràng
 * buộc nào: {@code field} của lỗi là đường dẫn của request, như {@code
 * packages[0].prices[1].extraKmVnd}.
 *
 * <p>Số là {@link BigDecimal}, không {@code Integer}, như {@code TourInput}: Jackson cắt số lẻ khi
 * đọc vào {@code Integer}, còn api phải báo nó ở ô đó.
 *
 * @param packages tối đa 30 gói; trống thì web không còn gói nào
 * @param version {@code version} của {@link HourlyPackageSet} mà form đã đọc; khác bản trong DB thì
 *     409 {@code OPTIMISTIC_LOCK_CONFLICT} và không gói nào đổi
 */
public record HourlyPackageSetInput(
    @Schema(requiredMode = Schema.RequiredMode.REQUIRED) List<HourlyPackageInput> packages,
    @Schema(requiredMode = Schema.RequiredMode.REQUIRED, example = "3") Long version) {

  /**
   * Một gói của request.
   *
   * @param hours số nguyên 1–24
   * @param kmLimit số nguyên 1–1.000
   * @param prices mỗi loại xe tối đa một lần; ít nhất một giá trọn gói
   */
  public record HourlyPackageInput(
      @Schema(
              requiredMode = Schema.RequiredMode.REQUIRED,
              type = "integer",
              example = "4",
              minimum = "1",
              maximum = "24")
          BigDecimal hours,
      @Schema(
              requiredMode = Schema.RequiredMode.REQUIRED,
              type = "integer",
              example = "50",
              minimum = "1",
              maximum = "1000")
          BigDecimal kmLimit,
      @Schema(requiredMode = Schema.RequiredMode.REQUIRED) List<HourlyPackagePriceInput> prices) {}

  /**
   * Giá của một loại xe trong gói, mỗi giá là số nguyên 1.000–100.000.000. Loại xe mà cả ba giá
   * trống thì như không có trong danh sách.
   *
   * @param vehicleType mã của {@code app.vehicle_types}, như {@code seat-4}
   * @param vnd giá trọn gói; {@code null} mà có giá vượt thì lỗi ở ô này
   * @param extraHourVnd giá mỗi giờ vượt, hay {@code null}
   * @param extraKmVnd giá mỗi km vượt, hay {@code null}
   */
  public record HourlyPackagePriceInput(
      @Schema(requiredMode = Schema.RequiredMode.REQUIRED, example = "seat-4") String vehicleType,
      @Schema(
              nullable = true,
              type = "integer",
              example = "800000",
              minimum = "1000",
              maximum = "100000000")
          BigDecimal vnd,
      @Schema(
              nullable = true,
              type = "integer",
              example = "150000",
              minimum = "1000",
              maximum = "100000000")
          BigDecimal extraHourVnd,
      @Schema(
              nullable = true,
              type = "integer",
              example = "8000",
              minimum = "1000",
              maximum = "100000000")
          BigDecimal extraKmVnd) {}
}
