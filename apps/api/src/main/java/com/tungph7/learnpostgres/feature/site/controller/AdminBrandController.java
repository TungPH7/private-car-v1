package com.tungph7.learnpostgres.feature.site.controller;

import java.util.UUID;

import org.springframework.http.MediaType;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.tungph7.learnpostgres.feature.site.dto.AdminBrand;
import com.tungph7.learnpostgres.feature.site.dto.UpdateBrandInput;
import com.tungph7.learnpostgres.feature.site.service.BrandService;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;

/**
 * Thương hiệu của admin (API Contract "Thương hiệu của admin" của docs/specs/PCAR-152/plan.md;
 * AC26, AC30): đọc và lưu tên cùng email liên hệ. {@code SecurityConfig} đòi quyền {@code
 * site-settings:manage} cho mọi method của path này.
 *
 * <p>Body của {@code PUT} không có ràng buộc Bean Validation: {@code BrandService} kiểm mọi ô trong
 * một lần.
 */
@RestController
@RequestMapping(value = "/api/v1/admin/brand", produces = MediaType.APPLICATION_JSON_VALUE)
@Tag(name = "Admin brand", description = "The brand name and the contact email")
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
    description = "The account lacks the permission site-settings:manage",
    content =
        @Content(
            mediaType = "application/problem+json",
            schema = @Schema(ref = "#/components/schemas/ProblemDetail")))
public class AdminBrandController {

  private final BrandService brands;

  public AdminBrandController(BrandService brands) {
    this.brands = brands;
  }

  @GetMapping
  @Operation(
      summary = "The brand name and the contact email",
      description =
          "Needs the permission site-settings:manage. email is null when there is none, savedAt"
              + " when nobody saved the brand yet; version is the one to send back when saving.")
  @ApiResponse(responseCode = "200", description = "OK")
  public AdminBrand get() {
    return brands.get();
  }

  @PutMapping(consumes = MediaType.APPLICATION_JSON_VALUE)
  @Operation(
      summary = "Save the brand name and the contact email",
      description =
          "Needs the permission site-settings:manage. The web is asked to revalidate after the"
              + " commit. The name is one line of 1 to 60 characters. The email is one address of"
              + " at most 254 characters, or null or blank for none. The version is the one of"
              + " this form only: the contact channels and the holiday theme keep theirs.")
  @ApiResponse(responseCode = "200", description = "Saved")
  @ApiResponse(
      responseCode = "400",
      description =
          "VALIDATION_FAILED: errors[] names each wrong field, brandName, email or version."
              + " Nothing is saved.",
      content =
          @Content(
              mediaType = "application/problem+json",
              schema = @Schema(ref = "#/components/schemas/ProblemDetail")))
  @ApiResponse(
      responseCode = "409",
      description =
          "OPTIMISTIC_LOCK_CONFLICT: the brand was saved somewhere else since the form read its"
              + " version. Nothing is saved.",
      content =
          @Content(
              mediaType = "application/problem+json",
              schema = @Schema(ref = "#/components/schemas/ProblemDetail")))
  public AdminBrand save(@AuthenticationPrincipal Jwt jwt, @RequestBody UpdateBrandInput input) {
    return brands.save(UUID.fromString(jwt.getSubject()), input);
  }
}
