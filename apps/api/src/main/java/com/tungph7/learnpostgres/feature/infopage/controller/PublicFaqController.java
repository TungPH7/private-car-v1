package com.tungph7.learnpostgres.feature.infopage.controller;

import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.tungph7.learnpostgres.feature.infopage.dto.FaqResponse;
import com.tungph7.learnpostgres.feature.infopage.service.PublicInfoPageService;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.tags.Tag;

/**
 * FAQ công khai (API Contract "FAQ công khai" của docs/specs/PCAR-152/plan.md), không cần token:
 * web đọc để dựng trang FAQ (USR-INFO04) và sitemap. {@code SecurityConfig} mở {@code GET} của nó
 * (PCAR-156).
 */
@RestController
@RequestMapping(value = "/api/v1/faq", produces = MediaType.APPLICATION_JSON_VALUE)
@Tag(name = "Information pages", description = "The information pages shown on the web")
public class PublicFaqController {

  private final PublicInfoPageService pages;

  public PublicFaqController(PublicInfoPageService pages) {
    this.pages = pages;
  }

  @GetMapping
  @Operation(
      summary = "The frequently asked questions in a language",
      description =
          "Public. Only the questions that are on and translated in the language, by group"
              + " (booking, prices, airport, changes), then in the order of the admin. When the"
              + " language has none, the English ones come, with contentLocale en; items and"
              + " locales are empty when English has none either. The answers are the short"
              + " Markdown of the site, never HTML, and the texts keep {brand} as it is."
              + " Cache-Control: no-cache: the web keeps its own cache.")
  @ApiResponse(responseCode = "200", description = "OK")
  @ApiResponse(
      responseCode = "400",
      description = "VALIDATION_FAILED: locale is missing or not a language of the site",
      content =
          @Content(
              mediaType = "application/problem+json",
              schema = @Schema(ref = "#/components/schemas/ProblemDetail")))
  public ResponseEntity<FaqResponse> faq(
      @Parameter(description = "A language of the site: en, vi, ko, zh, ja or fr", required = true)
          @RequestParam(required = false)
          String locale) {
    return ResponseEntity.ok().cacheControl(CacheControl.noCache()).body(pages.faq(locale));
  }
}
