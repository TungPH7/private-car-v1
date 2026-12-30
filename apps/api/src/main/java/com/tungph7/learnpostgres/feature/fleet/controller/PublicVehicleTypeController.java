package com.tungph7.learnpostgres.feature.fleet.controller;

import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.tungph7.learnpostgres.feature.fleet.dto.VehicleTypeListResponse;
import com.tungph7.learnpostgres.feature.fleet.service.PublicFleetService;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.tags.Tag;

/**
 * Loại xe công khai (API Contract "Loại xe công khai" của docs/specs/PCAR-154/plan.md), không cần
 * token: web đọc để dựng trang Đội xe (USR-FLT01). {@code SecurityConfig} mở {@code GET} của nó
 * (PCAR-178).
 */
@RestController
@RequestMapping(value = "/api/v1/vehicle-types", produces = MediaType.APPLICATION_JSON_VALUE)
@Tag(name = "Vehicle types", description = "The cars shown on the web")
public class PublicVehicleTypeController {

  private final PublicFleetService fleet;

  public PublicVehicleTypeController(PublicFleetService fleet) {
    this.fleet = fleet;
  }

  @GetMapping
  @Operation(
      summary = "The vehicle types in a language",
      description =
          "Public. Every vehicle type, in the order of the site. The model comes in English, with"
              + " locale en, when the language has none yet. What nobody has filled in on the admin"
              + " is null, and amenities is then empty; the amenities always come in one fixed"
              + " order. Cache-Control: no-cache: the web keeps its own cache.")
  @ApiResponse(responseCode = "200", description = "OK")
  @ApiResponse(
      responseCode = "400",
      description = "VALIDATION_FAILED: locale is missing or not a language of the site",
      content =
          @Content(
              mediaType = "application/problem+json",
              schema = @Schema(ref = "#/components/schemas/ProblemDetail")))
  public ResponseEntity<VehicleTypeListResponse> list(
      @Parameter(description = "A language of the site: en, vi, ko, zh, ja or fr", required = true)
          @RequestParam(required = false)
          String locale) {
    return ResponseEntity.ok()
        .cacheControl(CacheControl.noCache())
        .body(fleet.vehicleTypes(locale));
  }
}
