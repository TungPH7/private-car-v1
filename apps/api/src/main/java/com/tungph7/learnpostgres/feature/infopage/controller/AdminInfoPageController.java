package com.tungph7.learnpostgres.feature.infopage.controller;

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

import com.tungph7.learnpostgres.feature.infopage.dto.AdminInfoPage;
import com.tungph7.learnpostgres.feature.infopage.dto.AdminInfoPageListResponse;
import com.tungph7.learnpostgres.feature.infopage.dto.UpdateInfoPageInput;
import com.tungph7.learnpostgres.feature.infopage.service.InfoPageService;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;

/**
 * Trang thông tin của admin (API Contract "Trang thông tin của admin" của
 * docs/specs/PCAR-152/plan.md; AC18, AC19, AC30): danh sách, đọc và lưu một trang. {@code
 * SecurityConfig} đòi quyền {@code info-page:manage} cho mọi method của các path này.
 *
 * <p>Body của {@code PUT} không có ràng buộc Bean Validation: {@code InfoPageService} kiểm mọi ô
 * trong một lần, để {@code field} của lỗi là đường dẫn của request, như {@code
 * translations.vi.title}.
 */
@RestController
@RequestMapping(value = "/api/v1/admin/info-pages", produces = MediaType.APPLICATION_JSON_VALUE)
@Tag(name = "Admin information pages", description = "The content of the information pages")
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
    description = "The account lacks the permission info-page:manage",
    content =
        @Content(
            mediaType = "application/problem+json",
            schema = @Schema(ref = "#/components/schemas/ProblemDetail")))
public class AdminInfoPageController {

  private static final String PAGE_CODES =
      "about, how-booking-works, cancellation-policy, privacy-policy or terms";

  private final InfoPageService pages;

  public AdminInfoPageController(InfoPageService pages) {
    this.pages = pages;
  }

  @GetMapping
  @Operation(
      summary = "The five information pages",
      description =
          "Needs the permission info-page:manage. locales lists the languages that have content;"
              + " faqItemCount counts every question of the FAQ, hidden ones too.")
  @ApiResponse(responseCode = "200", description = "OK")
  public AdminInfoPageListResponse list() {
    return pages.list();
  }

  @GetMapping("/{page}")
  @Operation(
      summary = "An information page with every language",
      description =
          "Needs the permission info-page:manage. translations has the six languages, null for one"
              + " without content; version is the one to send back when saving.")
  @ApiResponse(responseCode = "200", description = "OK")
  @ApiResponse(
      responseCode = "404",
      description = "RESOURCE_NOT_FOUND: no information page has this code",
      content =
          @Content(
              mediaType = "application/problem+json",
              schema = @Schema(ref = "#/components/schemas/ProblemDetail")))
  public AdminInfoPage get(@Parameter(description = PAGE_CODES) @PathVariable String page) {
    return pages.get(page);
  }

  @PutMapping(value = "/{page}", consumes = MediaType.APPLICATION_JSON_VALUE)
  @Operation(
      summary = "Save an information page",
      description =
          "Needs the permission info-page:manage. Replaces the content of the six languages and the"
              + " image in one transaction, and asks the web to revalidate after the commit."
              + " English needs its three fields; another language has all three, or none (null)."
              + " The links of a body go to a path of the web, https:// or mailto: with one"
              + " address. Only the page about takes an imageId. Every save sets contentUpdatedAt"
              + " and moves the version; send the one of the response with the next save.")
  @ApiResponse(responseCode = "200", description = "Saved")
  @ApiResponse(
      responseCode = "400",
      description =
          "VALIDATION_FAILED: errors[] names each wrong field, such as translations.vi.title or"
              + " imageId. Nothing is saved.",
      content =
          @Content(
              mediaType = "application/problem+json",
              schema = @Schema(ref = "#/components/schemas/ProblemDetail")))
  @ApiResponse(
      responseCode = "404",
      description = "RESOURCE_NOT_FOUND: no information page has this code",
      content =
          @Content(
              mediaType = "application/problem+json",
              schema = @Schema(ref = "#/components/schemas/ProblemDetail")))
  @ApiResponse(
      responseCode = "409",
      description =
          "OPTIMISTIC_LOCK_CONFLICT: the page was saved somewhere else since the form read its"
              + " version. Nothing is saved.",
      content =
          @Content(
              mediaType = "application/problem+json",
              schema = @Schema(ref = "#/components/schemas/ProblemDetail")))
  public AdminInfoPage save(
      @AuthenticationPrincipal Jwt jwt,
      @Parameter(description = PAGE_CODES) @PathVariable String page,
      @RequestBody UpdateInfoPageInput input) {
    return pages.save(UUID.fromString(jwt.getSubject()), page, input);
  }
}
