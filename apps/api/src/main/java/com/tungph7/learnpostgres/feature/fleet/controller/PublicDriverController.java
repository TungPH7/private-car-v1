package com.tungph7.learnpostgres.feature.fleet.controller;

import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.tungph7.learnpostgres.feature.fleet.dto.DriverListResponse;
import com.tungph7.learnpostgres.feature.fleet.service.PublicFleetService;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.tags.Tag;

/**
 * Tài xế công khai (API Contract "Tài xế công khai" của docs/specs/PCAR-154/plan.md), không cần
 * token: web đọc để dựng trang Tài xế (USR-FLT02) và dải "Meet the drivers" (USR-FLT01.9). {@code
 * SecurityConfig} mở {@code GET} của nó (PCAR-178).
 */
@RestController
@RequestMapping(value = "/api/v1/drivers", produces = MediaType.APPLICATION_JSON_VALUE)
@Tag(name = "Drivers", description = "The drivers shown on the web")
public class PublicDriverController {

  private final PublicFleetService fleet;

  public PublicDriverController(PublicFleetService fleet) {
    this.fleet = fleet;
  }

  @GetMapping
  @Operation(
      summary = "The drivers in a language",
      description =
          "Public. Only the drivers who are shown on the web and still agree to it, in the order of"
              + " the admin; the list is empty when there is none. The highlight and the"
              + " introduction each come in English, with locale en, when the language has none"
              + " yet. The spoken languages always come in one fixed order. Cache-Control:"
              + " no-cache: the web keeps its own cache.")
  @ApiResponse(responseCode = "200", description = "OK")
  @ApiResponse(
      responseCode = "400",
      description = "VALIDATION_FAILED: locale is missing or not a language of the site",
      content =
          @Content(
              mediaType = "application/problem+json",
              schema = @Schema(ref = "#/components/schemas/ProblemDetail")))
  public ResponseEntity<DriverListResponse> list(
      @Parameter(description = "A language of the site: en, vi, ko, zh, ja or fr", required = true)
          @RequestParam(required = false)
          String locale) {
    return ResponseEntity.ok().cacheControl(CacheControl.noCache()).body(fleet.drivers(locale));
  }
}
