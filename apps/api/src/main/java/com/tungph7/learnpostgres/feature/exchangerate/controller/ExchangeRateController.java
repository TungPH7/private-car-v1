package com.tungph7.learnpostgres.feature.exchangerate.controller;

import java.util.UUID;

import jakarta.validation.Valid;

import org.springframework.http.MediaType;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.tungph7.learnpostgres.feature.exchangerate.dto.ExchangeRateResponse;
import com.tungph7.learnpostgres.feature.exchangerate.dto.UpdateExchangeRateRequest;
import com.tungph7.learnpostgres.feature.exchangerate.service.ExchangeRateService;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;

/**
 * Tỷ giá USD của admin (API Contract "Tỷ giá" của docs/specs/PCAR-52/plan.md; AC44, AC45). {@code
 * SecurityConfig} đòi quyền {@code exchange-rate:manage} cho mọi method của path này, kể cả {@code
 * GET}. Web đọc tỷ giá qua {@code vndPerUsd} của API tuyến công khai, không qua đây.
 */
@RestController
@RequestMapping("/api/v1/admin/exchange-rate")
@Tag(name = "Admin exchange rate", description = "The USD exchange rate the web prices use")
@SecurityRequirement(name = "bearerAuth")
@SecurityRequirement(name = "accessToken")
@ApiResponse(
    responseCode = "401",
    description = "No access token, an invalid one, or an expired one",
    content =
        @Content(
            mediaType = "application/problem+json",
            schema = @Schema(ref = "#/components/schemas/ProblemDetail")))
@ApiResponse(
    responseCode = "403",
    description = "The account lacks the permission exchange-rate:manage",
    content =
        @Content(
            mediaType = "application/problem+json",
            schema = @Schema(ref = "#/components/schemas/ProblemDetail")))
public class ExchangeRateController {

  private final ExchangeRateService exchangeRates;

  public ExchangeRateController(ExchangeRateService exchangeRates) {
    this.exchangeRates = exchangeRates;
  }

  @GetMapping(produces = MediaType.APPLICATION_JSON_VALUE)
  @Operation(
      summary = "The USD exchange rate, with its version",
      description = "Needs the permission exchange-rate:manage. vndPerUsd is null when unset.")
  @ApiResponse(responseCode = "200", description = "OK")
  public ExchangeRateResponse get() {
    return exchangeRates.get();
  }

  @PutMapping(
      consumes = MediaType.APPLICATION_JSON_VALUE,
      produces = MediaType.APPLICATION_JSON_VALUE)
  @Operation(
      summary = "Save the USD exchange rate",
      description =
          "Needs the permission exchange-rate:manage. vndPerUsd is a whole number from 10000 to"
              + " 100000, or null to show prices in VND only. version is the one the form read."
              + " The web is asked to revalidate the routes after the commit.")
  @ApiResponse(responseCode = "200", description = "Saved")
  @ApiResponse(
      responseCode = "400",
      description =
          "VALIDATION_FAILED: vndPerUsd is not a whole number from 10000 to 100000, or version is"
              + " missing. A body without vndPerUsd is refused too. Nothing is saved.",
      content =
          @Content(
              mediaType = "application/problem+json",
              schema = @Schema(ref = "#/components/schemas/ProblemDetail")))
  @ApiResponse(
      responseCode = "409",
      description =
          "OPTIMISTIC_LOCK_CONFLICT: the rate was saved since the form read it. Nothing is saved.",
      content =
          @Content(
              mediaType = "application/problem+json",
              schema = @Schema(ref = "#/components/schemas/ProblemDetail")))
  public ExchangeRateResponse update(
      @AuthenticationPrincipal Jwt jwt, @Valid @RequestBody UpdateExchangeRateRequest req) {
    return exchangeRates.update(
        UUID.fromString(jwt.getSubject()), req.vndPerUsdValue(), req.version());
  }
}
