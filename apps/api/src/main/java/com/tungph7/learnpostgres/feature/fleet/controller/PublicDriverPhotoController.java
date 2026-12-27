package com.tungph7.learnpostgres.feature.fleet.controller;

import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;

import com.tungph7.learnpostgres.feature.fleet.service.DriverPhotoService;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.tags.Tag;

/**
 * Ảnh chân dung của tài xế đang hiện, đọc công khai (API Contract "Ảnh chân dung" của
 * docs/specs/PCAR-154/plan.md; NFR9). Web đọc nó qua {@code /driver-photos/{file}} của chính nó.
 *
 * <p>{@code X-Robots-Tag: noindex, nofollow} của mọi response, và {@code no-store} của response
 * lỗi, do {@code SecurityConfig} đặt.
 */
@RestController
@Tag(name = "Driver photos", description = "Portraits of the drivers, in two sizes")
public class PublicDriverPhotoController {

  /** Trình duyệt giữ tối đa một giờ, và không cache chung nào giữ (NFR9). */
  static final String CACHE_FOR_AN_HOUR = "private, max-age=3600";

  private final DriverPhotoService photos;

  public PublicDriverPhotoController(DriverPhotoService photos) {
    this.photos = photos;
  }

  @GetMapping("/api/v1/driver-photos/{file}")
  @Operation(
      summary = "Read the photo of a driver the web shows",
      description =
          "Public. The file is {key}-small.jpg or {key}-large.jpg. The photo is readable only while"
              + " its driver is shown on the web and still agrees to it; the check runs on every"
              + " read, so an old link stops working as soon as the driver is hidden or the photo"
              + " is replaced.")
  @ApiResponse(
      responseCode = "200",
      description = "The JPEG, kept by the browser for up to an hour",
      content = @Content(mediaType = MediaType.IMAGE_JPEG_VALUE))
  @ApiResponse(
      responseCode = "404",
      description =
          "No such photo, or one that is not public now; the response does not say which. no-store",
      content =
          @Content(
              mediaType = "application/problem+json",
              schema = @Schema(ref = "#/components/schemas/ProblemDetail")))
  public ResponseEntity<byte[]> read(@PathVariable String file) {
    return jpeg(photos.readPublic(file), CACHE_FOR_AN_HOUR);
  }

  static ResponseEntity<byte[]> jpeg(byte[] bytes, String cacheControl) {
    return ResponseEntity.ok()
        .contentType(MediaType.IMAGE_JPEG)
        .contentLength(bytes.length)
        .header(HttpHeaders.CACHE_CONTROL, cacheControl)
        .header("X-Content-Type-Options", "nosniff")
        .body(bytes);
  }
}
