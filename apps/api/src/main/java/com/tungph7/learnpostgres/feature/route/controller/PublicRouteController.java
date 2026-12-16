package com.tungph7.learnpostgres.feature.route.controller;

import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.tungph7.learnpostgres.feature.route.dto.PublicRouteListResponse;
import com.tungph7.learnpostgres.feature.route.service.PublicRouteService;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.tags.Tag;

/**
 * Tuyến công khai (API Contract "Tuyến công khai" của docs/specs/PCAR-52/plan.md), không cần token
 * (NFR9): web đọc để dựng danh sách tuyến, trang chủ, footer và sitemap. {@code SecurityConfig} mở
 * {@code GET} của nó.
 */
@RestController
@RequestMapping(value = "/api/v1/routes", produces = MediaType.APPLICATION_JSON_VALUE)
@Tag(name = "Routes", description = "The routes and prices shown on the web")
public class PublicRouteController {

  private final PublicRouteService routes;

  public PublicRouteController(PublicRouteService routes) {
    this.routes = routes;
  }

  @GetMapping
  @Operation(
      summary = "The visible routes in a language, in the order of the admin",
      description =
          "Public. A route is visible in a language when it is shown, its translation in that"
              + " language is published, and it has at least one price. vndPerUsd is null when no"
              + " exchange rate is set. Cache-Control: no-cache: the web keeps its own cache.")
  @ApiResponse(responseCode = "200", description = "OK")
  @ApiResponse(
      responseCode = "400",
      description = "VALIDATION_FAILED: locale is missing or not a language of the site",
      content =
          @Content(
              mediaType = "application/problem+json",
              schema = @Schema(ref = "#/components/schemas/ProblemDetail")))
  public ResponseEntity<PublicRouteListResponse> list(
      @Parameter(description = "A language of the site: en, vi, ko, zh, ja or fr", required = true)
          @RequestParam(required = false)
          String locale) {
    return ResponseEntity.ok().cacheControl(CacheControl.noCache()).body(routes.list(locale));
  }
}
