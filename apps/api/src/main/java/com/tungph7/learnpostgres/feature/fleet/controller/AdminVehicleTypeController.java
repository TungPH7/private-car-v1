package com.tungph7.learnpostgres.feature.fleet.controller;

import java.util.UUID;

import org.springframework.http.MediaType;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.tungph7.learnpostgres.feature.fleet.dto.AdminVehicleType;
import com.tungph7.learnpostgres.feature.fleet.dto.AdminVehicleTypeListResponse;
import com.tungph7.learnpostgres.feature.fleet.dto.UpdateVehicleTypeInput;
import com.tungph7.learnpostgres.feature.fleet.service.VehicleTypeService;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;

/**
 * Loại xe của admin (API Contract "Loại xe của admin" của docs/specs/PCAR-154/plan.md; AC12, AC13,
 * AC20): danh sách, đọc và lưu một loại xe; không có thêm hay xóa. {@code SecurityConfig} đòi quyền
 * {@code fleet:manage} cho mọi method của các path này.
 *
 * <p>Body của {@code PUT} không có ràng buộc Bean Validation: {@code VehicleTypeService} kiểm mọi ô
 * trong một lần, để {@code field} của lỗi là đường dẫn của request, như {@code models.en}.
 */
@RestController
@RequestMapping(value = "/api/v1/admin/vehicle-types", produces = MediaType.APPLICATION_JSON_VALUE)
@Tag(name = "Admin vehicle types", description = "What the web shows of each vehicle type")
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
    description = "The account lacks the permission fleet:manage",
    content =
        @Content(
            mediaType = "application/problem+json",
            schema = @Schema(ref = "#/components/schemas/ProblemDetail")))
public class AdminVehicleTypeController {

  private static final String CODES = "The code of a vehicle type: seat-4 or seat-7";

  private final VehicleTypeService vehicleTypes;

  public AdminVehicleTypeController(VehicleTypeService vehicleTypes) {
    this.vehicleTypes = vehicleTypes;
  }

  @GetMapping
  @Operation(
      summary = "The vehicle types",
      description =
          "Needs the permission fleet:manage. Every vehicle type, in the order of the site, with"
              + " the model in the six languages, null for one without a model. The numbers of"
              + " bags and savedAt are null when nobody saved the vehicle type yet.")
  @ApiResponse(responseCode = "200", description = "OK")
  public AdminVehicleTypeListResponse list() {
    return vehicleTypes.list();
  }

  @GetMapping("/{code}")
  @Operation(
      summary = "A vehicle type",
      description =
          "Needs the permission fleet:manage. The same as in the list; version is the one to send"
              + " back when saving.")
  @ApiResponse(responseCode = "200", description = "OK")
  @ApiResponse(
      responseCode = "404",
      description = "RESOURCE_NOT_FOUND: no vehicle type has this code",
      content =
          @Content(
              mediaType = "application/problem+json",
              schema = @Schema(ref = "#/components/schemas/ProblemDetail")))
  public AdminVehicleType get(@Parameter(description = CODES) @PathVariable String code) {
    return vehicleTypes.get(code);
  }

  @PutMapping(value = "/{code}", consumes = MediaType.APPLICATION_JSON_VALUE)
  @Operation(
      summary = "Save a vehicle type",
      description =
          "Needs the permission fleet:manage. Replaces the image, the model in the six languages,"
              + " the numbers of bags and the amenities in one transaction, and asks the web to"
              + " revalidate after the commit. The model is one line of plain text of at most 120"
              + " characters; English needs one, another language may be null. The numbers of bags"
              + " are whole, from 0 to 9. The code, the seats and the passengers do not change:"
              + " they are ignored when sent. Every save moves the version; send the one of the"
              + " response with the next save.")
  @ApiResponse(responseCode = "200", description = "Saved")
  @ApiResponse(
      responseCode = "400",
      description =
          "VALIDATION_FAILED: errors[] names every wrong field at once, such as models.en,"
              + " largeSuitcases, smallBags, amenities or imageId. Nothing is saved.",
      content =
          @Content(
              mediaType = "application/problem+json",
              schema = @Schema(ref = "#/components/schemas/ProblemDetail")))
  @ApiResponse(
      responseCode = "404",
      description = "RESOURCE_NOT_FOUND: no vehicle type has this code",
      content =
          @Content(
              mediaType = "application/problem+json",
              schema = @Schema(ref = "#/components/schemas/ProblemDetail")))
  @ApiResponse(
      responseCode = "409",
      description =
          "OPTIMISTIC_LOCK_CONFLICT: the vehicle type was saved somewhere else since the form read"
              + " its version. Nothing is saved.",
      content =
          @Content(
              mediaType = "application/problem+json",
              schema = @Schema(ref = "#/components/schemas/ProblemDetail")))
  public AdminVehicleType save(
      @AuthenticationPrincipal Jwt jwt,
      @Parameter(description = CODES) @PathVariable String code,
      @RequestBody UpdateVehicleTypeInput input) {
    return vehicleTypes.save(UUID.fromString(jwt.getSubject()), code, input);
  }
}
