package com.tungph7.learnpostgres.feature.tour.controller;

import java.util.UUID;

import jakarta.validation.Valid;

import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.tungph7.learnpostgres.feature.tour.dto.AdminTourListResponse;
import com.tungph7.learnpostgres.feature.tour.dto.TourOrderRequest;
import com.tungph7.learnpostgres.feature.tour.service.AdminTourService;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;

/**
 * Tour của admin (API Contract "Tour của admin" của docs/specs/PCAR-104/plan.md; AC14, AC18): danh
 * sách mọi tour và thứ tự của chúng trên web. {@code SecurityConfig} đòi quyền {@code tour:manage}
 * cho mọi method của các path này, kể cả {@code GET}, vì chúng có tour Ẩn và bản Nháp (NFR9). Admin
 * không xóa tour: bạn Ẩn tour thay cho xóa.
 */
@RestController
@RequestMapping("/api/v1/admin")
@Tag(name = "Admin tours", description = "The day trips of the admin and their order on the web")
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
    description = "The account lacks the permission tour:manage",
    content =
        @Content(
            mediaType = "application/problem+json",
            schema = @Schema(ref = "#/components/schemas/ProblemDetail")))
public class AdminTourController {

  private static final String PROBLEM_JSON = "application/problem+json";

  private final AdminTourService tours;

  public AdminTourController(AdminTourService tours) {
    this.tours = tours;
  }

  @GetMapping(value = "/tours", produces = MediaType.APPLICATION_JSON_VALUE)
  @Operation(
      summary = "Every tour, hidden ones too, in the order of the web",
      description =
          "Needs the permission tour:manage. Each tour has its names in the six languages, drafts"
              + " included and null where there is none, its start place, its prices, whether it"
              + " is shown, and the languages it is published in.")
  @ApiResponse(responseCode = "200", description = "OK")
  public AdminTourListResponse list() {
    return tours.list();
  }

  @PutMapping(value = "/tour-order", consumes = MediaType.APPLICATION_JSON_VALUE)
  @ResponseStatus(HttpStatus.NO_CONTENT)
  @Operation(
      summary = "Save the order of the tours on the web",
      description =
          "Needs the permission tour:manage. tourIds lists every tour once, in the new order. The"
              + " order is saved in one transaction, and the web is asked to revalidate after the"
              + " commit. The order in use is saved as is, without revalidation.")
  @ApiResponse(responseCode = "204", description = "Saved")
  @ApiResponse(
      responseCode = "400",
      description = "No tourIds, a null or malformed id, or a tour listed twice",
      content =
          @Content(
              mediaType = PROBLEM_JSON,
              schema = @Schema(ref = "#/components/schemas/ProblemDetail")))
  @ApiResponse(
      responseCode = "409",
      description =
          "TOUR_ORDER_STALE: the tours differ from the saved ones, as when a tour was just added"
              + " in another tab. Nothing is saved.",
      content =
          @Content(
              mediaType = PROBLEM_JSON,
              schema = @Schema(ref = "#/components/schemas/ProblemDetail")))
  public void reorder(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody TourOrderRequest req) {
    tours.reorder(UUID.fromString(jwt.getSubject()), req.tourIds());
  }
}
