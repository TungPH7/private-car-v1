package com.tungph7.learnpostgres.feature.site.controller;

import java.util.UUID;

import org.springframework.http.MediaType;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.tungph7.learnpostgres.feature.site.dto.AdminContactSettings;
import com.tungph7.learnpostgres.feature.site.dto.ContactSettingsInput;
import com.tungph7.learnpostgres.feature.site.service.ContactSettingsService;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;

/**
 * Kênh liên hệ của admin (API Contract "Kênh liên hệ của admin" của docs/specs/PCAR-152/plan.md;
 * AC22, AC23, AC30, AC32): đọc và lưu cả form. {@code SecurityConfig} đòi quyền {@code
 * site-settings:manage} cho mọi method của path này, kể cả {@code GET}: nó trả cả kênh đang tắt.
 *
 * <p>Body của {@code PUT} không có ràng buộc Bean Validation: {@code ContactSettingsInputRules}
 * kiểm mọi ô trong một lần, để {@code field} của lỗi là đường dẫn của request, như {@code
 * channels.whatsapp.value}.
 */
@RestController
@RequestMapping(
    value = "/api/v1/admin/contact-settings",
    produces = MediaType.APPLICATION_JSON_VALUE)
@Tag(
    name = "Admin contact settings",
    description = "The contact channels, the opening messages, the address and the reply hours")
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
    description = "The account lacks the permission site-settings:manage",
    content =
        @Content(
            mediaType = "application/problem+json",
            schema = @Schema(ref = "#/components/schemas/ProblemDetail")))
public class AdminContactSettingsController {

  private final ContactSettingsService contactSettings;

  public AdminContactSettingsController(ContactSettingsService contactSettings) {
    this.contactSettings = contactSettings;
  }

  @GetMapping
  @Operation(
      summary = "The contact settings, with the channels that are off",
      description =
          "Needs the permission site-settings:manage. channels has the seven channels; one that is"
              + " off keeps its value. wechatQr comes even while WeChat is off. version is the one"
              + " to send back when saving; savedAt is null until the first save.")
  @ApiResponse(responseCode = "200", description = "OK")
  public AdminContactSettings get() {
    return contactSettings.current();
  }

  @PutMapping(consumes = MediaType.APPLICATION_JSON_VALUE)
  @Operation(
      summary = "Save the contact settings",
      description =
          "Needs the permission site-settings:manage. Replaces the whole form in one transaction,"
              + " and asks the web to revalidate after the commit. channels has the seven channels:"
              + " whatsapp, zalo and phone take the country code then the number, 7 to 15 digits"
              + " without +; the others an ID of letters, digits, dots, underscores and hyphens. A"
              + " channel that is on needs a value, and the value of one that is off must be right"
              + " too; send null for no value, not an empty text. openingMessages has the six"
              + " languages, 1 to 300 characters each. mapEmbedUrl is only the URL of a Google Maps"
              + " embed, https://www.google.com/maps/embed?pb=…, not the HTML around it. replyHours"
              + " are on the half hour, to after from. The holiday theme and the brand have"
              + " versions of their own and give no conflict here.")
  @ApiResponse(responseCode = "200", description = "Saved")
  @ApiResponse(
      responseCode = "400",
      description =
          "VALIDATION_FAILED: errors[] names each wrong field, such as channels.whatsapp.value,"
              + " openingMessages.vi, mapEmbedUrl, replyHours.to or wechatQrImageId. Nothing is"
              + " saved.",
      content =
          @Content(
              mediaType = "application/problem+json",
              schema = @Schema(ref = "#/components/schemas/ProblemDetail")))
  @ApiResponse(
      responseCode = "409",
      description =
          "OPTIMISTIC_LOCK_CONFLICT: the form was saved somewhere else since it read its version."
              + " Nothing is saved.",
      content =
          @Content(
              mediaType = "application/problem+json",
              schema = @Schema(ref = "#/components/schemas/ProblemDetail")))
  public AdminContactSettings save(
      @AuthenticationPrincipal Jwt jwt, @RequestBody ContactSettingsInput input) {
    return contactSettings.save(UUID.fromString(jwt.getSubject()), input);
  }
}
