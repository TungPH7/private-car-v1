package com.tungph7.learnpostgres.feature.site.service;

import java.util.LinkedHashMap;
import java.util.Map;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.tungph7.learnpostgres.feature.site.domain.SiteSettings;
import com.tungph7.learnpostgres.feature.site.dto.SiteSettingsResponse;
import com.tungph7.learnpostgres.feature.site.repository.SiteSettingsRepository;

/** Cài đặt site công khai: thương hiệu, theme dịp lễ đang dùng và kênh liên hệ (NFR10, NFR11). */
@Service
public class SiteSettingsService {

  private final SiteSettingsRepository repository;

  public SiteSettingsService(SiteSettingsRepository repository) {
    this.repository = repository;
  }

  /** Cài đặt đang dùng. Kênh không có giá trị không có trong {@code contactChannels} (AC31). */
  @Transactional(readOnly = true)
  public SiteSettingsResponse current() {
    SiteSettings settings = repository.current();
    Map<String, String> channels = new LinkedHashMap<>();
    putIfPresent(channels, "whatsapp", settings.whatsappNumber());
    putIfPresent(channels, "zalo", settings.zaloNumber());
    putIfPresent(channels, "messenger", settings.messengerId());
    putIfPresent(channels, "kakaotalk", settings.kakaotalkId());
    putIfPresent(channels, "line", settings.lineId());
    putIfPresent(channels, "phone", settings.phoneNumber());
    return new SiteSettingsResponse(
        settings.brandName(), settings.holidayThemeCode(), channels, settings.updatedAt());
  }

  private static void putIfPresent(Map<String, String> channels, String channel, String value) {
    if (value != null && !value.isBlank()) {
      channels.put(channel, value);
    }
  }
}
