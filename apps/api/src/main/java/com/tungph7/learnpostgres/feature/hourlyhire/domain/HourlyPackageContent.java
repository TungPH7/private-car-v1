package com.tungph7.learnpostgres.feature.hourlyhire.domain;

import java.util.List;

/**
 * Một gói thuê theo giờ đã qua {@code HourlyPackageInputRules}, sẵn sàng để ghi.
 *
 * @param hours số giờ, 1–24
 * @param kmLimit số km tối đa, 1–1.000
 * @param prices ít nhất một, mỗi loại xe một lần
 */
public record HourlyPackageContent(int hours, int kmLimit, List<Price> prices) {

  public HourlyPackageContent {
    prices = List.copyOf(prices);
  }

  /**
   * Giá của một loại xe, đồng. Giá trọn gói luôn có, nên không có giá vượt nào thiếu nó.
   *
   * @param extraHourVnd giá mỗi giờ vượt, hay {@code null}
   * @param extraKmVnd giá mỗi km vượt, hay {@code null}
   */
  public record Price(String vehicleType, int vnd, Integer extraHourVnd, Integer extraKmVnd) {}
}
