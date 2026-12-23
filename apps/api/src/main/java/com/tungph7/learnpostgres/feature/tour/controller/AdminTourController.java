package com.tungph7.learnpostgres.feature.tour.controller;

import java.net.URI;
import java.util.UUID;

import jakarta.validation.Valid;

import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.tungph7.learnpostgres.feature.tour.dto.AdminTour;
import com.tungph7.learnpostgres.feature.tour.dto.AdminTourListResponse;
import com.tungph7.learnpostgres.feature.tour.dto.TourInput;
import com.tungph7.learnpostgres.feature.tour.dto.TourOrderRequest;
import com.tungph7.learnpostgres.feature.tour.dto.UpdateTourInput;
import com.tungph7.learnpostgres.feature.tour.service.AdminTourService;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;

/**
 * Tour của admin (API Contract "Tour của admin" của docs/specs/PCAR-104/plan.md; AC14 tới AC16,
 * AC18): danh sách mọi tour, thứ tự của chúng trên web, một tour, thêm và sửa. {@code
 * SecurityConfig} đòi quyền {@code tour:manage} cho mọi method của các path này, kể cả {@code GET},
 * vì chúng có tour Ẩn và bản Nháp (NFR9). Admin không xóa tour: bạn Ẩn tour thay cho xóa.
 *
 * <p>Body của {@code POST} và {@code PUT} không có ràng buộc Bean Validation: {@code
 * AdminTourService} kiểm mọi ô trong một lần, để {@code field} của lỗi là đường dẫn của request,
 * như {@code itinerary[1].texts.vi}.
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
  private static final String TOURS = "/tours";

  private final AdminTourService tours;

  public AdminTourController(AdminTourService tours) {
    this.tours = tours;
  }

  @GetMapping(value = TOURS, produces = MediaType.APPLICATION_JSON_VALUE)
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

  @GetMapping(value = TOURS + "/{tourId}", produces = MediaType.APPLICATION_JSON_VALUE)
  @Operation(
      summary = "One tour, as the form reads it",
      description =
          "Needs the permission tour:manage. The tour has its prices, cover image, itinerary, its"
              + " six translations, drafts included, and the version to send back when saving it."
              + " A language without translation is a blank draft.")
  @ApiResponse(responseCode = "200", description = "OK")
  @ApiResponse(
      responseCode = "404",
      description = "RESOURCE_NOT_FOUND: no tour has this id",
      content =
          @Content(
              mediaType = PROBLEM_JSON,
              schema = @Schema(ref = "#/components/schemas/ProblemDetail")))
  public AdminTour get(@PathVariable UUID tourId) {
    return tours.get(tourId);
  }

  @PostMapping(
      value = TOURS,
      consumes = MediaType.APPLICATION_JSON_VALUE,
      produces = MediaType.APPLICATION_JSON_VALUE)
  @Operation(
      summary = "Add a tour",
      description =
          "Needs the permission tour:manage. The start place and the duration are required; a"
              + " published translation needs its slug, name, title, meta description and the text"
              + " of every free line of the itinerary; a visible tour needs a price. coverImageId"
              + " is an image just uploaded. The tour goes last on the web. Everything is saved in"
              + " one transaction, and the web is asked to revalidate after the commit. A slug of"
              + " the new tour stops being the old slug of another tour: the slug in use wins.")
  @ApiResponse(responseCode = "201", description = "Saved; Location is the tour")
  @ApiResponse(
      responseCode = "400",
      description =
          "VALIDATION_FAILED: errors[] names each wrong field, such as translations.vi.slug,"
              + " itinerary[1].texts.vi or coverImageId. Nothing is saved.",
      content =
          @Content(
              mediaType = PROBLEM_JSON,
              schema = @Schema(ref = "#/components/schemas/ProblemDetail")))
  @ApiResponse(
      responseCode = "409",
      description =
          "TOUR_SLUG_TAKEN: another tour uses a slug in the same language; locale and slug name"
              + " it. Nothing is saved.",
      content =
          @Content(
              mediaType = PROBLEM_JSON,
              schema = @Schema(ref = "#/components/schemas/ProblemDetail")))
  public ResponseEntity<AdminTour> create(
      @AuthenticationPrincipal Jwt jwt, @RequestBody TourInput input) {
    AdminTour tour = tours.create(UUID.fromString(jwt.getSubject()), input);
    return ResponseEntity.created(URI.create("/api/v1/admin/tours/" + tour.id())).body(tour);
  }

  @PutMapping(
      value = TOURS + "/{tourId}",
      consumes = MediaType.APPLICATION_JSON_VALUE,
      produces = MediaType.APPLICATION_JSON_VALUE)
  @Operation(
      summary = "Save a tour",
      description =
          "Needs the permission tour:manage. Same rules as adding a tour, with the version the"
              + " form read. Every field is sent, the six translations too. The itinerary sent"
              + " replaces the whole saved one, so a line may change its kind. coverImageId keeps"
              + " the current cover, replaces it with an image just uploaded, or removes it. The"
              + " order on the web stays. A new slug of a translation published once keeps its old"
              + " slug as a redirect to the tour. Every save moves the version; send the one of the"
              + " response with the next save. After the commit, the web is asked to revalidate.")
  @ApiResponse(responseCode = "200", description = "Saved")
  @ApiResponse(
      responseCode = "400",
      description = "VALIDATION_FAILED: errors[] names each wrong field. Nothing is saved.",
      content =
          @Content(
              mediaType = PROBLEM_JSON,
              schema = @Schema(ref = "#/components/schemas/ProblemDetail")))
  @ApiResponse(
      responseCode = "404",
      description = "RESOURCE_NOT_FOUND: no tour has this id",
      content =
          @Content(
              mediaType = PROBLEM_JSON,
              schema = @Schema(ref = "#/components/schemas/ProblemDetail")))
  @ApiResponse(
      responseCode = "409",
      description =
          "OPTIMISTIC_LOCK_CONFLICT: the tour was saved somewhere else since the form read its"
              + " version; TOUR_SLUG_TAKEN: another tour uses a slug in the same language. Nothing"
              + " is saved.",
      content =
          @Content(
              mediaType = PROBLEM_JSON,
              schema = @Schema(ref = "#/components/schemas/ProblemDetail")))
  public AdminTour update(
      @AuthenticationPrincipal Jwt jwt,
      @PathVariable UUID tourId,
      @RequestBody UpdateTourInput input) {
    return tours.update(UUID.fromString(jwt.getSubject()), tourId, input);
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
