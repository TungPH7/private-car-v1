package com.tungph7.learnpostgres.feature.route.controller;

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

import com.tungph7.learnpostgres.feature.route.dto.AdminRouteListResponse;
import com.tungph7.learnpostgres.feature.route.dto.RouteOrderRequest;
import com.tungph7.learnpostgres.feature.route.service.AdminRouteService;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;

/**
 * Tuyến của admin (API Contract "Tuyến của admin" của docs/specs/PCAR-52/plan.md; AC39, AC44): danh
 * sách mọi tuyến và thứ tự của chúng trên web. {@code SecurityConfig} đòi quyền {@code
 * route:manage} cho mọi method của các path này, kể cả {@code GET}, vì danh sách có tuyến Ẩn
 * (NFR9).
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

  private final AdminRouteService routes;

  public AdminRouteController(AdminRouteService routes) {
    this.routes = routes;
  }

  @GetMapping(value = "/routes", produces = MediaType.APPLICATION_JSON_VALUE)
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
              mediaType = "application/problem+json",
              schema = @Schema(ref = "#/components/schemas/ProblemDetail")))
  @ApiResponse(
      responseCode = "409",
      description =
          "ROUTE_ORDER_STALE: the routes differ from the saved ones, as when a route was just"
              + " added in another tab. Nothing is saved.",
      content =
          @Content(
              mediaType = "application/problem+json",
              schema = @Schema(ref = "#/components/schemas/ProblemDetail")))
  public void reorder(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody RouteOrderRequest req) {
    routes.reorder(UUID.fromString(jwt.getSubject()), req.routeIds());
  }
}
