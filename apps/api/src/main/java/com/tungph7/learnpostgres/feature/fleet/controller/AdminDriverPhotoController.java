package com.tungph7.learnpostgres.feature.fleet.controller;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.net.URI;
import java.util.UUID;

import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import com.tungph7.learnpostgres.feature.fleet.domain.DriverPhotoFile;
import com.tungph7.learnpostgres.feature.fleet.domain.DriverPhotoSize;
import com.tungph7.learnpostgres.feature.fleet.dto.UploadedDriverPhotoResponse;
import com.tungph7.learnpostgres.feature.fleet.service.DriverPhotoService;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;

/**
 * Ảnh chân dung của admin (API Contract "Ảnh chân dung" của docs/specs/PCAR-154/plan.md): tải lên,
 * và đọc cả ảnh của tài xế đang ẩn lẫn ảnh chưa gắn. {@code SecurityConfig} đòi {@code
 * fleet:manage} cho cả hai.
 */
@RestController
@RequestMapping(AdminDriverPhotoController.PATH)
@Tag(name = "Driver photos", description = "Portraits of the drivers, in two sizes")
@SecurityRequirement(name = "bearerAuth")
@SecurityRequirement(name = "accessToken")
public class AdminDriverPhotoController {

  static final String PATH = "/api/v1/admin/driver-photos";

  private final DriverPhotoService photos;

  public AdminDriverPhotoController(DriverPhotoService photos) {
    this.photos = photos;
  }

  @PostMapping(
      consumes = MediaType.MULTIPART_FORM_DATA_VALUE,
      produces = MediaType.APPLICATION_JSON_VALUE)
  @Operation(
      summary = "Upload the photo of a driver",
      description =
          "Needs the permission fleet:manage. One part, file: a JPEG or PNG of up to 10 MB, checked"
              + " like POST /api/v1/admin/images. The middle of the image is kept, between 4:5 and"
              + " square, and saved in two sizes without metadata: large, up to 840 px wide and"
              + " 120 KB, and small, a square of up to 216 px and 15 KB. The photo is not public"
              + " until a driver is saved with its id and shown, and an unused one is deleted after"
              + " 24 hours.")
  @ApiResponse(responseCode = "201", description = "Stored; Location is the large size")
  @ApiResponse(
      responseCode = "400",
      description =
          "IMAGE_TYPE_UNSUPPORTED, IMAGE_DIMENSIONS_TOO_LARGE or IMAGE_UNREADABLE; or no part"
              + " named file (VALIDATION_FAILED)",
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
      description = "The account lacks the permission fleet:manage",
      content =
          @Content(
              mediaType = "application/problem+json",
              schema = @Schema(ref = "#/components/schemas/ProblemDetail")))
  @ApiResponse(
      responseCode = "413",
      description = "IMAGE_TOO_LARGE: the file is over 10 MB",
      content =
          @Content(
              mediaType = "application/problem+json",
              schema = @Schema(ref = "#/components/schemas/ProblemDetail")))
  @ApiResponse(
      responseCode = "503",
      description =
          "IMAGE_STORAGE_UNAVAILABLE: no turn to process the image came within 30 seconds; nothing"
              + " was saved",
      content =
          @Content(
              mediaType = "application/problem+json",
              schema = @Schema(ref = "#/components/schemas/ProblemDetail")))
  public ResponseEntity<UploadedDriverPhotoResponse> upload(
      @AuthenticationPrincipal Jwt jwt, @RequestPart("file") MultipartFile file) {
    UploadedDriverPhotoResponse uploaded =
        photos.upload(UUID.fromString(jwt.getSubject()), bytesOf(file));
    String large = new DriverPhotoFile(uploaded.key(), DriverPhotoSize.LARGE).name();
    return ResponseEntity.created(URI.create(PATH + "/" + large)).body(uploaded);
  }

  @GetMapping("/{file}")
  @Operation(
      summary = "Read any photo of a driver",
      description =
          "Needs the permission fleet:manage. The file is {key}-small.jpg or {key}-large.jpg. Also"
              + " gives the photo of a hidden driver, and one no driver uses yet. Never cached.")
  @ApiResponse(
      responseCode = "200",
      description = "The JPEG, no-store",
      content = @Content(mediaType = MediaType.IMAGE_JPEG_VALUE))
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
  @ApiResponse(
      responseCode = "404",
      description = "No such photo",
      content =
          @Content(
              mediaType = "application/problem+json",
              schema = @Schema(ref = "#/components/schemas/ProblemDetail")))
  public ResponseEntity<byte[]> read(@PathVariable String file) {
    return PublicDriverPhotoController.jpeg(photos.readAny(file), "no-store");
  }

  /** Spring đã giữ file trong bộ nhớ hay ở thư mục tạm; đọc lỗi là lỗi của server. */
  private static byte[] bytesOf(MultipartFile file) {
    try {
      return file.getBytes();
    } catch (IOException e) {
      throw new UncheckedIOException("Cannot read the uploaded file", e);
    }
  }
}
