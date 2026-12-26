package com.tungph7.learnpostgres.feature.infopage.controller;

import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.tungph7.learnpostgres.feature.infopage.dto.InfoPageResponse;
import com.tungph7.learnpostgres.feature.infopage.service.PublicInfoPageService;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.tags.Tag;

/**
 * Trang thông tin công khai (API Contract "Trang thông tin công khai" của
 * docs/specs/PCAR-152/plan.md), không cần token: web đọc để dựng 5 trang nội dung và sitemap.
 * {@code SecurityConfig} mở {@code GET} của nó (PCAR-156).
 */
@RestController
@RequestMapping(value = "/api/v1/info-pages", produces = MediaType.APPLICATION_JSON_VALUE)
@Tag(name = "Information pages", description = "The information pages shown on the web")
public class PublicInfoPageController {

  private final PublicInfoPageService pages;

  public PublicInfoPageController(PublicInfoPageService pages) {
    this.pages = pages;
  }

  @GetMapping("/{page}")
  @Operation(
      summary = "An information page in a language",
      description =
          "Public. The body is the short Markdown of the site, never HTML, and the texts keep"
              + " {brand} as it is. A page without a translation in the language comes in English,"
              + " with contentLocale en; locales lists the languages that have one. Cache-Control:"
              + " no-cache: the web keeps its own cache.")
  @ApiResponse(responseCode = "200", description = "OK")
  @ApiResponse(
      responseCode = "400",
      description = "VALIDATION_FAILED: locale is missing or not a language of the site",
      content =
          @Content(
              mediaType = "application/problem+json",
              schema = @Schema(ref = "#/components/schemas/ProblemDetail")))
  @ApiResponse(
      responseCode = "404",
      description = "RESOURCE_NOT_FOUND: no information page has this code",
      content =
          @Content(
              mediaType = "application/problem+json",
              schema = @Schema(ref = "#/components/schemas/ProblemDetail")))
  public ResponseEntity<InfoPageResponse> page(
      @Parameter(
              description =
                  "about, how-booking-works, cancellation-policy, privacy-policy or terms")
          @PathVariable
          String page,
      @Parameter(description = "A language of the site: en, vi, ko, zh, ja or fr", required = true)
          @RequestParam(required = false)
          String locale) {
    return ResponseEntity.ok().cacheControl(CacheControl.noCache()).body(pages.page(page, locale));
  }
}
