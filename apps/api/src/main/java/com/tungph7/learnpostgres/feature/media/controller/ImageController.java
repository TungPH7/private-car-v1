package com.tungph7.learnpostgres.feature.media.controller;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.net.URI;
import java.util.UUID;

import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import com.tungph7.learnpostgres.feature.media.dto.UploadedImageResponse;
import com.tungph7.learnpostgres.feature.media.service.ImageService;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;

/**
 * Ảnh (API Contract "Ảnh" của docs/specs/PCAR-52/plan.md): tải lên với quyền {@code image:upload},
 * và đọc công khai theo key. {@code SecurityConfig} giữ hai luật đó.
 *
 * <p>Admin tải ảnh lên ngay khi chọn file; lưu tuyến hay địa điểm chỉ gửi {@code id} của ảnh. Web
 * đọc ảnh qua {@code /media/{key}.jpg} của chính nó, gọi tới {@code GET /api/v1/media/{key}.jpg}.
 */
@RestController
@Tag(name = "Images", description = "Upload an image, and read a stored image by its key")
public class ImageController {

  static final String UPLOAD_PATH = "/api/v1/admin/images";

  /** Thư mục đọc ảnh; {@code SecurityConfig} mở {@code GET} của nó. */
  static final String MEDIA_PATH = "/api/v1/media/";

  /**
   * Key đổi khi ảnh đổi, nên trình duyệt và web giữ ảnh một năm mà không hỏi lại (NFR5). Viết đúng
   * chuỗi của API Contract.
   */
  static final String CACHE_FOR_A_YEAR = "public, max-age=31536000, immutable";

  private final ImageService images;

  public ImageController(ImageService images) {
    this.images = images;
  }

  @PostMapping(
      value = UPLOAD_PATH,
      consumes = MediaType.MULTIPART_FORM_DATA_VALUE,
      produces = MediaType.APPLICATION_JSON_VALUE)
  @Operation(
      summary = "Upload an image",
      description =
          "Needs the permission image:upload. One part, file: a JPEG or PNG of up to 10 MB,"
              + " recognized by its first bytes, not by its name or Content-Type. The image is"
              + " turned upright, converted to sRGB, scaled to 2048 px on the long side and saved"
              + " as a JPEG without metadata. It stays unattached until a route or place is saved"
              + " with its id, and an unattached image is deleted after 24 hours.")
  @SecurityRequirement(name = "bearerAuth")
  @SecurityRequirement(name = "accessToken")
  @ApiResponse(responseCode = "201", description = "Stored; Location is where to read it")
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
      description = "The account lacks the permission image:upload",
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
          "IMAGE_STORAGE_UNAVAILABLE: the storage failed, or no turn to process the image came"
              + " within 30 seconds; nothing was saved",
      content =
          @Content(
              mediaType = "application/problem+json",
              schema = @Schema(ref = "#/components/schemas/ProblemDetail")))
  public ResponseEntity<UploadedImageResponse> upload(
      @AuthenticationPrincipal Jwt jwt, @RequestPart("file") MultipartFile file) {
    UploadedImageResponse uploaded =
        images.upload(UUID.fromString(jwt.getSubject()), bytesOf(file));
    return ResponseEntity.created(URI.create(MEDIA_PATH + uploaded.key() + ".jpg")).body(uploaded);
  }

  @GetMapping(MEDIA_PATH + "{key}.jpg")
  @Operation(
      summary = "Read a stored image",
      description =
          "Public. The key is 32 lowercase hex characters. An unattached or retired image is"
              + " readable too: the admin previews an image it has just uploaded, and a page in"
              + " a cache keeps its images while the old ones are kept.")
  @ApiResponse(
      responseCode = "200",
      description = "The JPEG, cached for a year",
      content = @Content(mediaType = MediaType.IMAGE_JPEG_VALUE))
  @ApiResponse(
      responseCode = "404",
      description = "A key that is not 32 lowercase hex characters, or no image with this key",
      content =
          @Content(
              mediaType = "application/problem+json",
              schema = @Schema(ref = "#/components/schemas/ProblemDetail")))
  @ApiResponse(
      responseCode = "503",
      description = "IMAGE_STORAGE_UNAVAILABLE: the storage failed",
      content =
          @Content(
              mediaType = "application/problem+json",
              schema = @Schema(ref = "#/components/schemas/ProblemDetail")))
  public ResponseEntity<byte[]> read(@PathVariable String key) {
    byte[] jpeg = images.read(key);
    return ResponseEntity.ok()
        .contentType(MediaType.IMAGE_JPEG)
        .contentLength(jpeg.length)
        .header(HttpHeaders.CACHE_CONTROL, CACHE_FOR_A_YEAR)
        .header("X-Content-Type-Options", "nosniff")
        .body(jpeg);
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
