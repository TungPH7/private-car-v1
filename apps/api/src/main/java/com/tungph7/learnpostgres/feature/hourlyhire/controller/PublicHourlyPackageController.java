package com.tungph7.learnpostgres.feature.hourlyhire.controller;

import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.tungph7.learnpostgres.feature.hourlyhire.dto.HourlyPackagesResponse;
import com.tungph7.learnpostgres.feature.hourlyhire.repository.HourlyPackageQueryRepository;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.tags.Tag;

/**
 * Gói thuê theo giờ công khai (API Contract "Gói thuê theo giờ công khai" của
 * docs/specs/PCAR-104/plan.md), không cần token (NFR8): web đọc để dựng trang thuê xe theo giờ,
 * link tới trang đó và sitemap. {@code SecurityConfig} mở {@code GET} của nó (PCAR-108).
 */
@RestController
@RequestMapping(value = "/api/v1/hourly-packages", produces = MediaType.APPLICATION_JSON_VALUE)
@Tag(name = "Hourly car hire", description = "The hourly packages and prices shown on the web")
public class PublicHourlyPackageController {

  private final HourlyPackageQueryRepository repository;

  public PublicHourlyPackageController(HourlyPackageQueryRepository repository) {
    this.repository = repository;
  }

  @GetMapping
  @Operation(
      summary = "The hourly packages, in the order of the admin",
      description =
          "Public, and the same in every language. Each package carries a price for the vehicle"
              + " types that have one; extraHourVnd and extraKmVnd are null when not set."
              + " vndPerUsd is null when no exchange rate is set. The id of a package changes each"
              + " time the admin saves. Cache-Control: no-cache: the web keeps its own cache.")
  @ApiResponse(responseCode = "200", description = "OK; packages is empty when there is none")
  public ResponseEntity<HourlyPackagesResponse> list() {
    return ResponseEntity.ok()
        .cacheControl(CacheControl.noCache())
        .body(
            new HourlyPackagesResponse(repository.vndPerUsd().orElse(null), repository.packages()));
  }
}
