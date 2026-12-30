package com.tungph7.learnpostgres.feature.fleet.controller;

import java.net.URI;
import java.util.UUID;

import jakarta.servlet.http.HttpServletRequest;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.tungph7.learnpostgres.common.error.ErrorCode;
import com.tungph7.learnpostgres.common.error.ProblemDetailFactory;
import com.tungph7.learnpostgres.feature.fleet.dto.AdminDriver;
import com.tungph7.learnpostgres.feature.fleet.dto.AdminDriverListResponse;
import com.tungph7.learnpostgres.feature.fleet.dto.DriverInput;
import com.tungph7.learnpostgres.feature.fleet.dto.UpdateDriverInput;
import com.tungph7.learnpostgres.feature.fleet.service.DriverService;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;

/**
 * Tài xế của admin (API Contract "Tài xế của admin" của docs/specs/PCAR-154/plan.md; AC14 tới AC17,
 * AC20, AC22): danh sách, đọc, thêm và lưu một tài xế; không có xóa. {@code SecurityConfig} đòi
 * quyền {@code fleet:manage} cho mọi method của các path này, kể cả {@code GET}, vì chúng có người
 * đang ẩn.
 *
 * <p>Body của {@code POST} và {@code PUT} không có ràng buộc Bean Validation: {@code DriverService}
 * kiểm mọi ô trong một lần, để {@code field} của lỗi là đường dẫn của request, như {@code
 * translations.en.highlight}.
 */
@RestController
@RequestMapping(AdminDriverController.PATH)
@Tag(name = "Admin drivers", description = "The drivers, their consent and what the web shows")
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
public class AdminDriverController {

  static final String PATH = "/api/v1/admin/drivers";

  private static final Logger log = LoggerFactory.getLogger(AdminDriverController.class);
  private static final String PROBLEM_JSON = "application/problem+json";

  private final DriverService drivers;
  private final ProblemDetailFactory problems;

  public AdminDriverController(DriverService drivers, ProblemDetailFactory problems) {
    this.drivers = drivers;
    this.problems = problems;
  }

  @GetMapping(produces = MediaType.APPLICATION_JSON_VALUE)
  @Operation(
      summary = "The drivers",
      description =
          "Needs the permission fleet:manage. Every driver, the hidden ones too, in the order of"
              + " the web. missingToShow names what a driver still needs before the web may show"
              + " them; it is empty when nothing is missing.")
  @ApiResponse(responseCode = "200", description = "OK")
  public AdminDriverListResponse list() {
    return drivers.list();
  }

  @GetMapping(value = "/{driverId}", produces = MediaType.APPLICATION_JSON_VALUE)
  @Operation(
      summary = "A driver",
      description =
          "Needs the permission fleet:manage. The same as in the list; version is the one to send"
              + " back when saving.")
  @ApiResponse(responseCode = "200", description = "OK")
  @ApiResponse(
      responseCode = "404",
      description = "RESOURCE_NOT_FOUND: no driver has this id",
      content =
          @Content(
              mediaType = PROBLEM_JSON,
              schema = @Schema(ref = "#/components/schemas/ProblemDetail")))
  public AdminDriver get(@PathVariable UUID driverId) {
    return drivers.get(driverId);
  }

  @PostMapping(
      consumes = MediaType.APPLICATION_JSON_VALUE,
      produces = MediaType.APPLICATION_JSON_VALUE)
  @Operation(
      summary = "Add a driver",
      description =
          "Needs the permission fleet:manage. The driver goes last on the web. A hidden driver"
              + " needs only a first name; a visible one also needs the consent, a photo, the year"
              + " they started driving, where they live, a language and both English texts. photoId"
              + " is a photo just uploaded. The api writes the date of the consent itself."
              + " Everything is saved in one transaction, and the web is asked to revalidate after"
              + " the commit.")
  @ApiResponse(responseCode = "201", description = "Saved; Location is the driver")
  @ApiResponse(
      responseCode = "400",
      description =
          "VALIDATION_FAILED: errors[] names every wrong or missing field at once, such as"
              + " firstName, hasConsent, photoId or translations.en.highlight. rejectedValue is"
              + " null for the name and the texts. Nothing is saved.",
      content =
          @Content(
              mediaType = PROBLEM_JSON,
              schema = @Schema(ref = "#/components/schemas/ProblemDetail")))
  public ResponseEntity<AdminDriver> create(
      @AuthenticationPrincipal Jwt jwt, @RequestBody DriverInput input) {
    AdminDriver driver = drivers.create(UUID.fromString(jwt.getSubject()), input);
    return ResponseEntity.created(URI.create(PATH + "/" + driver.id())).body(driver);
  }

  @PutMapping(
      value = "/{driverId}",
      consumes = MediaType.APPLICATION_JSON_VALUE,
      produces = MediaType.APPLICATION_JSON_VALUE)
  @Operation(
      summary = "Save a driver",
      description =
          "Needs the permission fleet:manage. Same rules as adding a driver, with the version the"
              + " form read. Every field is sent, the six translations too. photoId keeps the"
              + " current photo, replaces it with one just uploaded, or removes it; a replaced or"
              + " removed photo is deleted with this save. hasConsent keeps the date already"
              + " there; false removes it. The order on the web stays. Every save moves the"
              + " version; send the one of the response with the next save. After the commit, the"
              + " web is asked to revalidate.")
  @ApiResponse(responseCode = "200", description = "Saved")
  @ApiResponse(
      responseCode = "400",
      description =
          "VALIDATION_FAILED: errors[] names every wrong or missing field at once. Nothing is"
              + " saved.",
      content =
          @Content(
              mediaType = PROBLEM_JSON,
              schema = @Schema(ref = "#/components/schemas/ProblemDetail")))
  @ApiResponse(
      responseCode = "404",
      description = "RESOURCE_NOT_FOUND: no driver has this id",
      content =
          @Content(
              mediaType = PROBLEM_JSON,
              schema = @Schema(ref = "#/components/schemas/ProblemDetail")))
  @ApiResponse(
      responseCode = "409",
      description =
          "OPTIMISTIC_LOCK_CONFLICT: the driver was saved somewhere else since the form read its"
              + " version. Nothing is saved.",
      content =
          @Content(
              mediaType = PROBLEM_JSON,
              schema = @Schema(ref = "#/components/schemas/ProblemDetail")))
  public AdminDriver save(
      @AuthenticationPrincipal Jwt jwt,
      @PathVariable UUID driverId,
      @RequestBody UpdateDriverInput input) {
    return drivers.save(UUID.fromString(jwt.getSubject()), driverId, input);
  }

  /**
   * Body không đọc được: cùng câu trả lời như {@code GlobalExceptionHandler}, nhưng log không chép
   * message của Jackson, vì nó trích chữ trong body, có thể là tên hay lời giới thiệu (NFR10).
   */
  @ExceptionHandler(HttpMessageNotReadableException.class)
  ResponseEntity<ProblemDetail> handleNotReadable(
      HttpMessageNotReadableException ex, HttpServletRequest request) {
    log.warn(
        "Malformed request body at {}: {}",
        request.getRequestURI(),
        ex.getMostSpecificCause().getClass().getSimpleName());
    return ResponseEntity.badRequest()
        .body(
            problems.from(
                ErrorCode.MALFORMED_REQUEST,
                HttpStatus.BAD_REQUEST,
                "Request body could not be read. Check JSON syntax and field types.",
                request));
  }
}
