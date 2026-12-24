package com.tungph7.learnpostgres.feature.hourlyhire.dto;

import java.time.Instant;
import java.util.List;

import com.tungph7.learnpostgres.feature.hourlyhire.dto.HourlyPackagesResponse.HourlyPackage;

import io.swagger.v3.oas.annotations.media.Schema;

/**
 * Bảng gói thuê theo giờ của admin, {@code HourlyPackageSet} của API Contract "Gói thuê theo giờ
 * của admin" (docs/specs/PCAR-104/plan.md): response của {@code GET} và {@code PUT
 * /api/v1/admin/hourly-packages}.
 *
 * @param packages mọi gói theo thứ tự trên web; {@code id} đổi sau mỗi lần lưu
 * @param version phiên bản của cả bảng; {@code PUT} gửi lại số này (NFR9)
 * @param updatedAt lúc lưu gần nhất, ISO-8601 UTC; {@code null} khi chưa lưu lần nào
 */
public record HourlyPackageSet(
    List<HourlyPackage> packages,
    @Schema(example = "3") long version,
    @Schema(example = "2026-12-24T04:30:00Z", nullable = true) Instant updatedAt) {

  public HourlyPackageSet {
    packages = List.copyOf(packages);
  }
}
