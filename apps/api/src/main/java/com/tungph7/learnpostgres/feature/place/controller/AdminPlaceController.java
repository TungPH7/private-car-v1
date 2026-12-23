package com.tungph7.learnpostgres.feature.place.controller;

import java.net.URI;
import java.util.UUID;

import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.tungph7.learnpostgres.feature.place.dto.AdminPlace;
import com.tungph7.learnpostgres.feature.place.dto.AdminPlaceListResponse;
import com.tungph7.learnpostgres.feature.place.dto.PlaceInput;
import com.tungph7.learnpostgres.feature.place.dto.UpdatePlaceInput;
import com.tungph7.learnpostgres.feature.place.service.PlaceService;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;

/**
 * Địa điểm của admin (API Contract "Địa điểm của admin" của docs/specs/PCAR-52/plan.md; AC35, AC36,
 * AC37, AC44): danh sách, một địa điểm, thêm, sửa và xóa. {@code SecurityConfig} đòi quyền {@code
 * place:manage} cho mọi method của các path này, kể cả {@code GET}.
 *
 * <p>Body không có ràng buộc Bean Validation: {@code PlaceService} kiểm mọi ô trong một lần, để
 * {@code field} của lỗi là đường dẫn của request, như {@code translations.vi.name}.
 */
@RestController
@RequestMapping("/api/v1/admin/places")
@Tag(
    name = "Admin places",
    description = "The places of the admin, used by the routes and the tours")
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
    description = "The account lacks the permission place:manage",
    content =
        @Content(
            mediaType = "application/problem+json",
            schema = @Schema(ref = "#/components/schemas/ProblemDetail")))
public class AdminPlaceController {

  private static final String PROBLEM_JSON = "application/problem+json";

  private final PlaceService places;

  public AdminPlaceController(PlaceService places) {
    this.places = places;
  }

  @GetMapping(produces = MediaType.APPLICATION_JSON_VALUE)
  @Operation(
      summary = "Every place, with its names in the six languages",
      description =
          "Needs the permission place:manage. Each place has its names, whether it is an airport,"
              + " the number of routes it is the origin, the destination or a stop of, and the"
              + " number of tours it is the start place or an itinerary item of. Not paginated.")
  @ApiResponse(responseCode = "200", description = "OK")
  public AdminPlaceListResponse list() {
    return places.list();
  }

  @GetMapping(value = "/{placeId}", produces = MediaType.APPLICATION_JSON_VALUE)
  @Operation(
      summary = "One place, as the form reads it",
      description =
          "Needs the permission place:manage. The place has its six translations, its image, the"
              + " routes and the tours that use it, and the version to send back when saving it.")
  @ApiResponse(responseCode = "200", description = "OK")
  @ApiResponse(
      responseCode = "404",
      description = "RESOURCE_NOT_FOUND: no place has this id",
      content =
          @Content(
              mediaType = PROBLEM_JSON,
              schema = @Schema(ref = "#/components/schemas/ProblemDetail")))
  public AdminPlace get(@PathVariable UUID placeId) {
    return places.get(placeId);
  }

  @PostMapping(
      consumes = MediaType.APPLICATION_JSON_VALUE,
      produces = MediaType.APPLICATION_JSON_VALUE)
  @Operation(
      summary = "Add a place",
      description =
          "Needs the permission place:manage. The name is required in the six languages; the"
              + " airport pickup of a language has its three items or none, and is dropped when the"
              + " place is not an airport. imageId is an image just uploaded. The place, its"
              + " translations and its image are saved in one transaction.")
  @ApiResponse(responseCode = "201", description = "Saved; Location is the place")
  @ApiResponse(
      responseCode = "400",
      description =
          "VALIDATION_FAILED: errors[] names each wrong field, such as translations.vi.name or"
              + " imageId. Nothing is saved.",
      content =
          @Content(
              mediaType = PROBLEM_JSON,
              schema = @Schema(ref = "#/components/schemas/ProblemDetail")))
  public ResponseEntity<AdminPlace> create(
      @AuthenticationPrincipal Jwt jwt, @RequestBody PlaceInput input) {
    AdminPlace place = places.create(UUID.fromString(jwt.getSubject()), input);
    return ResponseEntity.created(URI.create("/api/v1/admin/places/" + place.id())).body(place);
  }

  @PutMapping(
      value = "/{placeId}",
      consumes = MediaType.APPLICATION_JSON_VALUE,
      produces = MediaType.APPLICATION_JSON_VALUE)
  @Operation(
      summary = "Save a place",
      description =
          "Needs the permission place:manage. Same rules as adding a place, with the version the"
              + " form read. imageId keeps the current image, replaces it with an image just"
              + " uploaded, or removes it; a replaced image is retired in the same transaction."
              + " After the commit, the web is asked to revalidate the routes.")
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
      description = "RESOURCE_NOT_FOUND: no place has this id",
      content =
          @Content(
              mediaType = PROBLEM_JSON,
              schema = @Schema(ref = "#/components/schemas/ProblemDetail")))
  @ApiResponse(
      responseCode = "409",
      description =
          "OPTIMISTIC_LOCK_CONFLICT: the place was saved somewhere else since the form read its"
              + " version. Nothing is saved.",
      content =
          @Content(
              mediaType = PROBLEM_JSON,
              schema = @Schema(ref = "#/components/schemas/ProblemDetail")))
  public AdminPlace update(
      @AuthenticationPrincipal Jwt jwt,
      @PathVariable UUID placeId,
      @RequestBody UpdatePlaceInput input) {
    return places.update(UUID.fromString(jwt.getSubject()), placeId, input);
  }

  @DeleteMapping("/{placeId}")
  @Operation(
      summary = "Delete a place no route or tour uses",
      description =
          "Needs the permission place:manage. A place that is the origin, the destination or a stop"
              + " of a route, or the start place or an itinerary item of a tour, is not deleted,"
              + " and the answer names those routes and tours. Otherwise the place and its"
              + " translations are deleted, and its image is retired, in one transaction. After the"
              + " commit, the web is asked to revalidate the routes.")
  @ApiResponse(responseCode = "204", description = "Deleted")
  @ApiResponse(
      responseCode = "404",
      description = "RESOURCE_NOT_FOUND: no place has this id",
      content =
          @Content(
              mediaType = PROBLEM_JSON,
              schema = @Schema(ref = "#/components/schemas/ProblemDetail")))
  @ApiResponse(
      responseCode = "409",
      description =
          "PLACE_IN_USE: routes[] are the routes that use the place, each with its id and the"
              + " names of its origin and destination in the six languages; tours[] are the tours"
              + " that use it, each with its id and its names in the six languages, null where it"
              + " has none. Nothing is deleted.",
      content =
          @Content(
              mediaType = PROBLEM_JSON,
              schema = @Schema(ref = "#/components/schemas/ProblemDetail")))
  public ResponseEntity<Void> delete(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID placeId) {
    places.delete(UUID.fromString(jwt.getSubject()), placeId);
    return ResponseEntity.noContent().build();
  }
}
