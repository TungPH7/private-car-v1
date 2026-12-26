package com.tungph7.learnpostgres.feature.site.service;

import java.time.format.DateTimeFormatter;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

import com.tungph7.learnpostgres.feature.route.dto.PublicRouteListResponse.ImageRef;
import com.tungph7.learnpostgres.feature.site.domain.SiteSettings;
import com.tungph7.learnpostgres.feature.site.domain.SiteSettings.QrImage;
import com.tungph7.learnpostgres.feature.site.dto.SiteSettingsResponse;
import com.tungph7.learnpostgres.feature.site.dto.SiteSettingsResponse.ContactInfo;
import com.tungph7.learnpostgres.feature.site.dto.SiteSettingsResponse.ReplyHours;
import com.tungph7.learnpostgres.feature.site.repository.SiteSettingsRepository;

/**
 * Cài đặt site công khai: thương hiệu, theme dịp lễ đang dùng, kênh liên hệ đang bật, tin nhắn mở
 * đầu và phần liên hệ (NFR10, NFR11 của PCAR-8; NFR6 của PCAR-152).
 */
@Service
public class SiteSettingsService {

  /** Thứ tự kênh của API Contract. */
  private static final List<String> CHANNEL_ORDER =
      List.of("whatsapp", "zalo", "messenger", "kakaotalk", "line", "wechat", "phone");

  private static final DateTimeFormatter TIME_OF_DAY = DateTimeFormatter.ofPattern("HH:mm");

  private final SiteSettingsRepository repository;

  public SiteSettingsService(SiteSettingsRepository repository) {
    this.repository = repository;
  }

  /**
   * Cài đặt đang dùng. Kênh đang tắt không có trong {@code contactChannels} (AC31 của PCAR-8). Mọi
   * phần đọc từ cùng một snapshot: một lần lưu xen giữa không cho ra mã QR của kênh vừa tắt.
   */
  @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
  public SiteSettingsResponse current() {
    SiteSettings settings = repository.current();
    return new SiteSettingsResponse(
        settings.brandName(),
        settings.holidayThemeCode(),
        inContractOrder(settings.enabledChannels()),
        imageRef(settings.wechatQr()),
        settings.openingMessages(),
        new ContactInfo(
            settings.address(),
            settings.mapEmbedUrl(),
            replyHours(settings),
            settings.contactEmail()),
        settings.updatedAt());
  }

  private static Map<String, String> inContractOrder(Map<String, String> enabledChannels) {
    Map<String, String> channels = new LinkedHashMap<>();
    for (String channel : CHANNEL_ORDER) {
      String value = enabledChannels.get(channel);
      if (value != null) {
        channels.put(channel, value);
      }
    }
    return channels;
  }

  private static ImageRef imageRef(QrImage image) {
    return image == null ? null : new ImageRef(image.key(), image.width(), image.height());
  }

  private static ReplyHours replyHours(SiteSettings settings) {
    return settings.replyFrom() == null
        ? null
        : new ReplyHours(
            TIME_OF_DAY.format(settings.replyFrom()), TIME_OF_DAY.format(settings.replyTo()));
  }
}
