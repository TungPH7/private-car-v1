package com.tungph7.learnpostgres.feature.site.controller;

import java.util.List;
import java.util.UUID;

import jakarta.validation.Valid;

import org.springframework.http.MediaType;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

import com.tungph7.learnpostgres.feature.site.dto.HolidayThemeResponse;
import com.tungph7.learnpostgres.feature.site.dto.HolidayThemeSelectionResponse;
import com.tungph7.learnpostgres.feature.site.dto.UpdateHolidayThemeRequest;
import com.tungph7.learnpostgres.feature.site.service.HolidayThemeService;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;

/**
 * Theme dịp lễ (API Contract "Theme dịp lễ" của docs/specs/PCAR-8/plan.md): danh mục công khai, và
 * đổi theme đang dùng với quyền {@code holiday-theme:update}. {@code SecurityConfig} giữ hai luật
 * đó.
 */
@RestController
@Tag(name = "Holiday themes", description = "The catalog of holiday themes and the one in use")
public class HolidayThemeController {

  private final HolidayThemeService holidayThemes;

  public HolidayThemeController(HolidayThemeService holidayThemes) {
    this.holidayThemes = holidayThemes;
  }

  @GetMapping(value = "/api/v1/holiday-themes", produces = MediaType.APPLICATION_JSON_VALUE)
  @Operation(
      summary = "Every holiday theme, by position",
      description = "Public. Exactly one theme is active: the one the web and the admin use.")
  @ApiResponse(responseCode = "200", description = "OK")
  public List<HolidayThemeResponse> list() {
    return holidayThemes.list();
  }

  @PutMapping(
      value = "/api/v1/site-settings/holiday-theme",
      consumes = MediaType.APPLICATION_JSON_VALUE,
      produces = MediaType.APPLICATION_JSON_VALUE)
  @Operation(
      summary = "Change the holiday theme in use",
      description =
          "Needs the permission holiday-theme:update. A new theme is saved with one line of"
              + " history, and the web is asked to revalidate after the commit. The theme in use"
              + " gives the time of its last change, with no history and no revalidation.")
  @SecurityRequirement(name = "bearerAuth")
  @SecurityRequirement(name = "accessToken")
  @ApiResponse(responseCode = "200", description = "Saved")
  @ApiResponse(
      responseCode = "400",
      description = "No code, a code over 32 characters, or one outside the catalog",
      content =
          @Content(
              mediaType = "application/problem+json",
              schema = @Schema(ref = "#/components/schemas/ProblemDetail")))
  @ApiResponse(
      responseCode = "401",
      description = "No access token, an invalid one, or an expired one",
      content =
          @Content(
              mediaType = "application/problem+json",
              schema = @Schema(ref = "#/components/schemas/ProblemDetail")))
  @ApiResponse(
      responseCode = "403",
      description = "The account lacks the permission holiday-theme:update",
      content =
          @Content(
              mediaType = "application/problem+json",
              schema = @Schema(ref = "#/components/schemas/ProblemDetail")))
  public HolidayThemeSelectionResponse select(
      @AuthenticationPrincipal Jwt jwt, @Valid @RequestBody UpdateHolidayThemeRequest req) {
    return holidayThemes.select(UUID.fromString(jwt.getSubject()), req.code());
  }
}
