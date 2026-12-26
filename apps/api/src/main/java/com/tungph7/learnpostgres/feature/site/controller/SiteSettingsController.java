package com.tungph7.learnpostgres.feature.site.controller;

import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.tungph7.learnpostgres.feature.site.dto.SiteSettingsResponse;
import com.tungph7.learnpostgres.feature.site.service.SiteSettingsService;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.tags.Tag;

/** Cài đặt site công khai, không cần token (NFR10): web và admin đọc để dựng thương hiệu. */
@RestController
@RequestMapping(value = "/api/v1/site-settings", produces = MediaType.APPLICATION_JSON_VALUE)
@Tag(name = "Site settings", description = "Brand, holiday theme and contact channels")
public class SiteSettingsController {

  private final SiteSettingsService siteSettings;

  public SiteSettingsController(SiteSettingsService siteSettings) {
    this.siteSettings = siteSettings;
  }

  @GetMapping
  @Operation(
      summary =
          "The brand name, the holiday theme in use, the contact channels and the contact info",
      description =
          "Public. contactChannels lists only the enabled channels, and wechatQr is null when"
              + " WeChat is not one of them. Cache-Control: no-cache: the web and the admin keep"
              + " their own cache.")
  @ApiResponse(responseCode = "200", description = "OK")
  public ResponseEntity<SiteSettingsResponse> current() {
    return ResponseEntity.ok().cacheControl(CacheControl.noCache()).body(siteSettings.current());
  }
}
