package com.tungph7.learnpostgres.feature.tour.controller;

import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.tungph7.learnpostgres.feature.tour.dto.PublicTourDetailResponse;
import com.tungph7.learnpostgres.feature.tour.dto.PublicTourListResponse;
import com.tungph7.learnpostgres.feature.tour.service.PublicTourService;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.tags.Tag;

/**
 * Tour công khai (API Contract "Tour công khai" của docs/specs/PCAR-104/plan.md), không cần token
 * (NFR8): web đọc để dựng danh sách tour, trang tour, footer và sitemap. {@code SecurityConfig} mở
 * {@code GET} của nó (PCAR-108).
 */
@RestController
@RequestMapping(value = "/api/v1/tours", produces = MediaType.APPLICATION_JSON_VALUE)
@Tag(name = "Day trips", description = "The day trips and prices shown on the web")
public class PublicTourController {

  private final PublicTourService tours;

  public PublicTourController(PublicTourService tours) {
    this.tours = tours;
  }

  @GetMapping
  @Operation(
      summary = "The visible day trips in a language, in the order of the admin",
      description =
          "Public. A day trip is visible in a language when it is shown, its translation in that"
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
  public ResponseEntity<PublicTourListResponse> list(
      @Parameter(description = "A language of the site: en, vi, ko, zh, ja or fr", required = true)
          @RequestParam(required = false)
          String locale) {
    return ResponseEntity.ok().cacheControl(CacheControl.noCache()).body(tours.list(locale));
  }

  @GetMapping("/{slug}")
  @Operation(
      summary = "A visible day trip in a language, by its current or an old slug",
      description =
          "Public. slug is the current slug of the day trip in that language, or an old one: the"
              + " response always carries the current slug, and the web answers 308 when it"
              + " differs. Visible means as in the list. vndPerUsd is null when no exchange rate is"
              + " set. Cache-Control: no-cache: the web keeps its own cache.")
  @ApiResponse(responseCode = "200", description = "OK")
  @ApiResponse(
      responseCode = "400",
      description =
          "VALIDATION_FAILED: locale is missing or not a language of the site, or slug is not"
              + " lowercase letters and digits joined by single hyphens, or longer than 100",
      content =
          @Content(
              mediaType = "application/problem+json",
              schema = @Schema(ref = "#/components/schemas/ProblemDetail")))
  @ApiResponse(
      responseCode = "404",
      description =
          "RESOURCE_NOT_FOUND: no day trip has this slug in this language, or it is hidden, its"
              + " translation is a draft, or it has no price",
      content =
          @Content(
              mediaType = "application/problem+json",
              schema = @Schema(ref = "#/components/schemas/ProblemDetail")))
  public ResponseEntity<PublicTourDetailResponse> detail(
      @Parameter(description = "The current or an old slug of the day trip in that language")
          @PathVariable
          String slug,
      @Parameter(description = "A language of the site: en, vi, ko, zh, ja or fr", required = true)
          @RequestParam(required = false)
          String locale) {
    return ResponseEntity.ok()
        .cacheControl(CacheControl.noCache())
        .body(tours.detail(locale, slug));
  }
}
