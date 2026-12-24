package com.tungph7.learnpostgres.feature.hourlyhire.controller;

import java.util.UUID;

import org.springframework.http.MediaType;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.tungph7.learnpostgres.feature.hourlyhire.dto.HourlyPackageSet;
import com.tungph7.learnpostgres.feature.hourlyhire.dto.HourlyPackageSetInput;
import com.tungph7.learnpostgres.feature.hourlyhire.service.HourlyPackageService;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;

/**
 * Gói thuê theo giờ của admin (API Contract "Gói thuê theo giờ của admin" của
 * docs/specs/PCAR-104/plan.md; AC18, AC19): đọc và lưu cả bảng gói. {@code SecurityConfig} đòi
 * quyền {@code hourly-hire:manage} cho mọi method của path này (NFR9).
 *
 * <p>Body của {@code PUT} không có ràng buộc Bean Validation: {@code HourlyPackageService} kiểm mọi
 * ô trong một lần, để {@code field} của lỗi là đường dẫn của request, như {@code
 * packages[0].prices[1].extraKmVnd}.
 */
@RestController
@RequestMapping(
    value = "/api/v1/admin/hourly-packages",
    produces = MediaType.APPLICATION_JSON_VALUE)
@Tag(name = "Admin hourly packages", description = "The hourly packages and prices of the admin")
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
    description = "The account lacks the permission hourly-hire:manage",
    content =
        @Content(
            mediaType = "application/problem+json",
            schema = @Schema(ref = "#/components/schemas/ProblemDetail")))
public class AdminHourlyPackageController {

  private final HourlyPackageService packages;

  public AdminHourlyPackageController(HourlyPackageService packages) {
    this.packages = packages;
  }

  @GetMapping
  @Operation(
      summary = "Every hourly package, in the order of the web",
      description =
          "Needs the permission hourly-hire:manage. version is the one to send back when saving;"
              + " updatedAt is null when the packages were never saved.")
  @ApiResponse(responseCode = "200", description = "OK; packages is empty when there is none")
  public HourlyPackageSet get() {
    return packages.get();
  }

  @PutMapping(consumes = MediaType.APPLICATION_JSON_VALUE)
  @Operation(
      summary = "Save every hourly package",
      description =
          "Needs the permission hourly-hire:manage. packages is the whole list, at most 30, in the"
              + " order of the web: it replaces the saved one, so a package left out is removed,"
              + " and every package gets a new id. Each package needs at least one package price;"
              + " an extra price needs the package price of its vehicle type. Everything is saved"
              + " in one transaction, and the web is asked to revalidate after the commit. Every"
              + " save moves the version; send the one of the response with the next save.")
  @ApiResponse(responseCode = "200", description = "Saved")
  @ApiResponse(
      responseCode = "400",
      description =
          "VALIDATION_FAILED: errors[] names each wrong field, such as packages[0].hours or"
              + " packages[0].prices[1].extraKmVnd. Nothing is saved.",
      content =
          @Content(
              mediaType = "application/problem+json",
              schema = @Schema(ref = "#/components/schemas/ProblemDetail")))
  @ApiResponse(
      responseCode = "409",
      description =
          "OPTIMISTIC_LOCK_CONFLICT: the packages were saved somewhere else since the form read"
              + " their version. Nothing is saved.",
      content =
          @Content(
              mediaType = "application/problem+json",
              schema = @Schema(ref = "#/components/schemas/ProblemDetail")))
  public HourlyPackageSet save(
      @AuthenticationPrincipal Jwt jwt, @RequestBody HourlyPackageSetInput input) {
    return packages.save(UUID.fromString(jwt.getSubject()), input);
  }
}
