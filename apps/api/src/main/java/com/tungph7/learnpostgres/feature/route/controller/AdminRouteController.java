package com.tungph7.learnpostgres.feature.route.controller;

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

import com.tungph7.learnpostgres.feature.route.dto.AdminRoute;
import com.tungph7.learnpostgres.feature.route.dto.AdminRouteListResponse;
import com.tungph7.learnpostgres.feature.route.dto.RouteInput;
import com.tungph7.learnpostgres.feature.route.dto.RouteOrderRequest;
import com.tungph7.learnpostgres.feature.route.dto.UpdateRouteInput;
import com.tungph7.learnpostgres.feature.route.service.AdminRouteService;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;

/**
 * Tuyến của admin (API Contract "Tuyến của admin" của docs/specs/PCAR-52/plan.md; AC39 tới AC44):
 * danh sách mọi tuyến, thứ tự của chúng trên web, một tuyến, thêm và sửa. {@code SecurityConfig}
 * đòi quyền {@code route:manage} cho mọi method của các path này, kể cả {@code GET}, vì chúng có
 * tuyến Ẩn và bản Nháp (NFR9). Admin không xóa tuyến: bạn Ẩn tuyến thay cho xóa.
 *
 * <p>Body của {@code POST} và {@code PUT} không có ràng buộc Bean Validation: {@code
 * AdminRouteService} kiểm mọi ô trong một lần, để {@code field} của lỗi là đường dẫn của request,
 * như {@code translations.vi.slug} hay {@code prices[1].vnd}.
 */
@RestController
@RequestMapping("/api/v1/admin")
@Tag(name = "Admin routes", description = "The routes of the admin and their order on the web")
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
    description = "The account lacks the permission route:manage",
    content =
        @Content(
            mediaType = "application/problem+json",
            schema = @Schema(ref = "#/components/schemas/ProblemDetail")))
public class AdminRouteController {

  private static final String PROBLEM_JSON = "application/problem+json";
  private static final String ROUTES = "/routes";

  private final AdminRouteService routes;

  public AdminRouteController(AdminRouteService routes) {
    this.routes = routes;
  }

  @GetMapping(value = ROUTES, produces = MediaType.APPLICATION_JSON_VALUE)
  @Operation(
      summary = "Every route, hidden ones too, in the order of the web",
      description =
          "Needs the permission route:manage. Each route has the names of its places in the six"
              + " languages, its prices, whether it is shown, and the languages it is published"
              + " in.")
  @ApiResponse(responseCode = "200", description = "OK")
  public AdminRouteListResponse list() {
    return routes.list();
  }

  @GetMapping(value = ROUTES + "/{routeId}", produces = MediaType.APPLICATION_JSON_VALUE)
  @Operation(
      summary = "One route, as the form reads it",
      description =
          "Needs the permission route:manage. The route has its prices, stops, cover image, its"
              + " six translations, drafts included, and the version to send back when saving"
              + " it. A language without translation is a blank draft.")
  @ApiResponse(responseCode = "200", description = "OK")
  @ApiResponse(
      responseCode = "404",
      description = "RESOURCE_NOT_FOUND: no route has this id",
      content =
          @Content(
              mediaType = PROBLEM_JSON,
              schema = @Schema(ref = "#/components/schemas/ProblemDetail")))
  public AdminRoute get(@PathVariable UUID routeId) {
    return routes.get(routeId);
  }

  @PostMapping(
      value = ROUTES,
      consumes = MediaType.APPLICATION_JSON_VALUE,
      produces = MediaType.APPLICATION_JSON_VALUE)
  @Operation(
      summary = "Add a route",
      description =
          "Needs the permission route:manage. The origin, the destination, the distance and the"
              + " duration are required; a published translation needs its slug, name, title"
              + " and meta description; a visible route needs a price. coverImageId is an image"
              + " just uploaded. The route goes last on the web. The route, its prices, stops,"
              + " translations and cover image are saved in one transaction, and the web is"
              + " asked to revalidate the routes after the commit. A slug of the new route stops"
              + " being the old slug of another route: the slug in use wins.")
  @ApiResponse(responseCode = "201", description = "Saved; Location is the route")
  @ApiResponse(
      responseCode = "400",
      description =
          "VALIDATION_FAILED: errors[] names each wrong field, such as translations.vi.slug,"
              + " prices[1].vnd or coverImageId. Nothing is saved.",
      content =
          @Content(
              mediaType = PROBLEM_JSON,
              schema = @Schema(ref = "#/components/schemas/ProblemDetail")))
  @ApiResponse(
      responseCode = "409",
      description =
          "ROUTE_SLUG_TAKEN: another route uses a slug in the same language; locale and slug"
              + " name it. Nothing is saved.",
      content =
          @Content(
              mediaType = PROBLEM_JSON,
              schema = @Schema(ref = "#/components/schemas/ProblemDetail")))
  public ResponseEntity<AdminRoute> create(
      @AuthenticationPrincipal Jwt jwt, @RequestBody RouteInput input) {
    AdminRoute route = routes.create(UUID.fromString(jwt.getSubject()), input);
    return ResponseEntity.created(URI.create("/api/v1/admin/routes/" + route.id())).body(route);
  }

  @PutMapping(
      value = ROUTES + "/{routeId}",
      consumes = MediaType.APPLICATION_JSON_VALUE,
      produces = MediaType.APPLICATION_JSON_VALUE)
  @Operation(
      summary = "Save a route",
      description =
          "Needs the permission route:manage. Same rules as adding a route, with the version the"
              + " form read. Every field is sent, the six translations too: a language left out"
              + " is an error, not an empty translation. coverImageId keeps the current cover,"
              + " replaces it with an image just uploaded, or removes it; a replaced cover is"
              + " retired in the same transaction. The order on the web stays. A new slug of a"
              + " translation published once keeps its old slug as a redirect to the route, which"
              + " the web answers with a 308 to the slug in use; a slug the route now uses stops"
              + " being the old slug of any route. After the commit, the web is asked to"
              + " revalidate the routes.")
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
      description = "RESOURCE_NOT_FOUND: no route has this id",
      content =
          @Content(
              mediaType = PROBLEM_JSON,
              schema = @Schema(ref = "#/components/schemas/ProblemDetail")))
  @ApiResponse(
      responseCode = "409",
      description =
          "OPTIMISTIC_LOCK_CONFLICT: the route was saved somewhere else since the form read its"
              + " version; ROUTE_SLUG_TAKEN: another route uses a slug in the same language."
              + " Nothing is saved.",
      content =
          @Content(
              mediaType = PROBLEM_JSON,
              schema = @Schema(ref = "#/components/schemas/ProblemDetail")))
  public AdminRoute update(
      @AuthenticationPrincipal Jwt jwt,
      @PathVariable UUID routeId,
      @RequestBody UpdateRouteInput input) {
    return routes.update(UUID.fromString(jwt.getSubject()), routeId, input);
  }

  @PutMapping(value = "/route-order", consumes = MediaType.APPLICATION_JSON_VALUE)
  @ResponseStatus(HttpStatus.NO_CONTENT)
  @Operation(
      summary = "Save the order of the routes on the web",
      description =
          "Needs the permission route:manage. routeIds lists every route once, in the new order."
              + " The order is saved in one transaction, and the web is asked to revalidate after"
              + " the commit. The order in use is saved as is, without revalidation.")
  @ApiResponse(responseCode = "204", description = "Saved")
  @ApiResponse(
      responseCode = "400",
      description = "No routeIds, a null or malformed id, or a route listed twice",
      content =
          @Content(
              mediaType = PROBLEM_JSON,
              schema = @Schema(ref = "#/components/schemas/ProblemDetail")))
  @ApiResponse(
      responseCode = "409",
      description =
          "ROUTE_ORDER_STALE: the routes differ from the saved ones, as when a route was just"
              + " added in another tab. Nothing is saved.",
      content =
          @Content(
              mediaType = PROBLEM_JSON,
              schema = @Schema(ref = "#/components/schemas/ProblemDetail")))
  public void reorder(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody RouteOrderRequest req) {
    routes.reorder(UUID.fromString(jwt.getSubject()), req.routeIds());
  }
}
