package com.tungph7.learnpostgres.feature.infopage.controller;

import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.tungph7.learnpostgres.feature.infopage.dto.AdminFaqItem;
import com.tungph7.learnpostgres.feature.infopage.dto.AdminFaqListResponse;
import com.tungph7.learnpostgres.feature.infopage.dto.FaqItemInput;
import com.tungph7.learnpostgres.feature.infopage.dto.FaqListInput;
import com.tungph7.learnpostgres.feature.infopage.dto.UpdateFaqItemInput;
import com.tungph7.learnpostgres.feature.infopage.service.FaqService;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;

/**
 * FAQ của admin (API Contract "FAQ của admin" của docs/specs/PCAR-152/plan.md, cùng mục "Sửa sau
 * review của PR #132" của PCAR-162; AC20, AC21, AC30): mọi câu hỏi, thêm, sửa, xóa một câu, và lưu
 * thứ tự cùng công tắc của cả danh sách. {@code SecurityConfig} đòi quyền {@code info-page:manage}
 * cho mọi method của các path này, kể cả {@code GET}, vì nó có câu đang tắt.
 *
 * <p>Các body không có ràng buộc Bean Validation: {@code FaqService} kiểm mọi ô trong một lần, để
 * {@code field} của lỗi là đường dẫn của request, như {@code translations.vi.answer}.
 */
@RestController
@RequestMapping("/api/v1/admin")
@Tag(name = "Admin FAQ", description = "The questions of the FAQ and their order on the web")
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
public class AdminFaqController {

  private static final String ITEMS = "/faq-items";
  private static final String ITEM = ITEMS + "/{itemId}";
  private static final String PROBLEM_JSON = "application/problem+json";

  private final FaqService faq;

  public AdminFaqController(FaqService faq) {
    this.faq = faq;
  }

  @GetMapping(value = ITEMS, produces = MediaType.APPLICATION_JSON_VALUE)
  @Operation(
      summary = "Every question of the FAQ, hidden ones too",
      description =
          "Needs the permission info-page:manage. The questions come by group (booking, prices,"
              + " airport, changes) and then in the order of the group. translations has the six"
              + " languages, null for one without content; version is the one to send back when"
              + " saving the question or the list.")
  @ApiResponse(responseCode = "200", description = "OK")
  public AdminFaqListResponse list() {
    return faq.list();
  }

  @PostMapping(
      value = ITEMS,
      consumes = MediaType.APPLICATION_JSON_VALUE,
      produces = MediaType.APPLICATION_JSON_VALUE)
  @ResponseStatus(HttpStatus.CREATED)
  @Operation(
      summary = "Add a question",
      description =
          "Needs the permission info-page:manage. The question goes last in its group. English"
              + " needs its question and its answer; another language has both, or none (null). The"
              + " links of an answer go to a path of the web, https:// or mailto: with one address."
              + " Everything is saved in one transaction, and the web is asked to revalidate after"
              + " the commit.")
  @ApiResponse(responseCode = "201", description = "Saved")
  @ApiResponse(
      responseCode = "400",
      description =
          "VALIDATION_FAILED: errors[] names each wrong field, such as group or"
              + " translations.vi.answer. Nothing is saved.",
      content =
          @Content(
              mediaType = PROBLEM_JSON,
              schema = @Schema(ref = "#/components/schemas/ProblemDetail")))
  @ApiResponse(
      responseCode = "409",
      description =
          "FAQ_LIMIT_REACHED: the FAQ already has 60 questions, hidden ones too. Nothing is saved.",
      content =
          @Content(
              mediaType = PROBLEM_JSON,
              schema = @Schema(ref = "#/components/schemas/ProblemDetail")))
  public AdminFaqItem create(@AuthenticationPrincipal Jwt jwt, @RequestBody FaqItemInput input) {
    return faq.create(UUID.fromString(jwt.getSubject()), input);
  }

  @PutMapping(
      value = ITEM,
      consumes = MediaType.APPLICATION_JSON_VALUE,
      produces = MediaType.APPLICATION_JSON_VALUE)
  @Operation(
      summary = "Save a question",
      description =
          "Needs the permission info-page:manage. Same rules as adding a question, with the version"
              + " the form read. The question keeps its place, or goes last in its new group. Every"
              + " save moves its version; send the one of the response with the next save of the"
              + " question or of the list.")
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
      description = "RESOURCE_NOT_FOUND: no question has this id",
      content =
          @Content(
              mediaType = PROBLEM_JSON,
              schema = @Schema(ref = "#/components/schemas/ProblemDetail")))
  @ApiResponse(
      responseCode = "409",
      description =
          "OPTIMISTIC_LOCK_CONFLICT: the question was saved somewhere else since the form read its"
              + " version. Nothing is saved.",
      content =
          @Content(
              mediaType = PROBLEM_JSON,
              schema = @Schema(ref = "#/components/schemas/ProblemDetail")))
  public AdminFaqItem update(
      @AuthenticationPrincipal Jwt jwt,
      @PathVariable UUID itemId,
      @RequestBody UpdateFaqItemInput input) {
    return faq.update(UUID.fromString(jwt.getSubject()), itemId, input);
  }

  @DeleteMapping(ITEM)
  @ResponseStatus(HttpStatus.NO_CONTENT)
  @Operation(
      summary = "Delete a question",
      description =
          "Needs the permission info-page:manage. Deletes the question in every language; the other"
              + " questions keep their order and their version. The web is asked to revalidate"
              + " after the commit.")
  @ApiResponse(responseCode = "204", description = "Deleted")
  @ApiResponse(
      responseCode = "404",
      description = "RESOURCE_NOT_FOUND: no question has this id",
      content =
          @Content(
              mediaType = PROBLEM_JSON,
              schema = @Schema(ref = "#/components/schemas/ProblemDetail")))
  public void delete(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID itemId) {
    faq.delete(UUID.fromString(jwt.getSubject()), itemId);
  }

  @PutMapping(value = "/faq-list", consumes = MediaType.APPLICATION_JSON_VALUE)
  @ResponseStatus(HttpStatus.NO_CONTENT)
  @Operation(
      summary = "Save the order and the switches of the list",
      description =
          "Needs the permission info-page:manage. items has every question once, with the version"
              + " the list read; the order of the questions of a group is its new order. Only a"
              + " question with a new place or a new isVisible moves its version, so read the list"
              + " again after a save. A list without any change is accepted without revalidation.")
  @ApiResponse(responseCode = "204", description = "Saved")
  @ApiResponse(
      responseCode = "400",
      description =
          "VALIDATION_FAILED: errors[] names each missing part, such as items[0].version, or a"
              + " question listed twice. Nothing is saved.",
      content =
          @Content(
              mediaType = PROBLEM_JSON,
              schema = @Schema(ref = "#/components/schemas/ProblemDetail")))
  @ApiResponse(
      responseCode = "409",
      description =
          "FAQ_LIST_STALE: the FAQ changed since the list was loaded, as when another tab added,"
              + " deleted, moved, switched or edited a question. Nothing is saved.",
      content =
          @Content(
              mediaType = PROBLEM_JSON,
              schema = @Schema(ref = "#/components/schemas/ProblemDetail")))
  public void saveList(@AuthenticationPrincipal Jwt jwt, @RequestBody FaqListInput input) {
    faq.saveList(UUID.fromString(jwt.getSubject()), input);
  }
}
