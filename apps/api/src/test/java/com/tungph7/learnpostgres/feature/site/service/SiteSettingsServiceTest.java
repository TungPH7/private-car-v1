package com.tungph7.learnpostgres.feature.site.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.entry;
import static org.mockito.Mockito.when;

import java.time.Instant;
import java.time.LocalTime;
import java.util.Map;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import com.tungph7.learnpostgres.feature.route.dto.PublicRouteListResponse.ImageRef;
import com.tungph7.learnpostgres.feature.site.domain.SiteSettings;
import com.tungph7.learnpostgres.feature.site.domain.SiteSettings.QrImage;
import com.tungph7.learnpostgres.feature.site.dto.SiteSettingsResponse;
import com.tungph7.learnpostgres.feature.site.dto.SiteSettingsResponse.ContactInfo;
import com.tungph7.learnpostgres.feature.site.dto.SiteSettingsResponse.ReplyHours;
import com.tungph7.learnpostgres.feature.site.repository.SiteSettingsRepository;

@ExtendWith(MockitoExtension.class)
class SiteSettingsServiceTest {

  private static final Instant UPDATED_AT = Instant.parse("2026-12-05T03:42:00Z");

  @Mock SiteSettingsRepository repository;
  @InjectMocks SiteSettingsService service;

  private static SiteSettings settings(
      Map<String, String> enabledChannels, QrImage wechatQr, LocalTime from, LocalTime to) {
    return new SiteSettings(
        "Lantern Drivers",
        "christmas",
        enabledChannels,
        wechatQr,
        Map.of("en", "Hello {brand}"),
        "Huế, Việt Nam",
        "https://www.google.com/maps/embed?pb=!1m14",
        from,
        to,
        "hello@lanterndrivers.test",
        UPDATED_AT);
  }

  @Test
  void current_givesTheBrandTheThemeAndTheUpdateTime() {
    when(repository.current()).thenReturn(settings(Map.of(), null, null, null));

    SiteSettingsResponse response = service.current();

    assertThat(response.brandName()).isEqualTo("Lantern Drivers");
    assertThat(response.holidayTheme()).isEqualTo("christmas");
    assertThat(response.openingMessages()).containsExactly(entry("en", "Hello {brand}"));
    assertThat(response.updatedAt()).isEqualTo(UPDATED_AT);
  }

  @Test
  void current_withNoEnabledChannel_givesNoContactChannel() {
    when(repository.current()).thenReturn(settings(Map.of(), null, null, null));

    SiteSettingsResponse response = service.current();

    assertThat(response.contactChannels()).isEmpty();
    assertThat(response.wechatQr()).isNull();
  }

  @Test
  void current_withEveryChannel_namesThemInTheOrderOfTheContract() {
    when(repository.current())
        .thenReturn(
            settings(
                Map.of(
                    "phone", "15555550102",
                    "wechat", "lantern.wechat",
                    "line", "lantern.line",
                    "kakaotalk", "lantern.kakao",
                    "messenger", "lantern.messenger",
                    "zalo", "15555550101",
                    "whatsapp", "15555550100"),
                new QrImage("ab".repeat(16), 828, 1124),
                null,
                null));

    SiteSettingsResponse response = service.current();

    assertThat(response.contactChannels())
        .containsExactly(
            entry("whatsapp", "15555550100"),
            entry("zalo", "15555550101"),
            entry("messenger", "lantern.messenger"),
            entry("kakaotalk", "lantern.kakao"),
            entry("line", "lantern.line"),
            entry("wechat", "lantern.wechat"),
            entry("phone", "15555550102"));
    assertThat(response.wechatQr()).isEqualTo(new ImageRef("ab".repeat(16), 828, 1124));
  }

  @Test
  void current_givesTheContactInfoWithTheHoursAsHoursAndMinutes() {
    when(repository.current())
        .thenReturn(settings(Map.of(), null, LocalTime.of(6, 0), LocalTime.of(22, 30)));

    assertThat(service.current().contactInfo())
        .isEqualTo(
            new ContactInfo(
                "Huế, Việt Nam",
                "https://www.google.com/maps/embed?pb=!1m14",
                new ReplyHours("06:00", "22:30"),
                "hello@lanterndrivers.test"));
  }

  @Test
  void current_withoutReplyHours_givesNone() {
    when(repository.current()).thenReturn(settings(Map.of(), null, null, null));

    assertThat(service.current().contactInfo().replyHours()).isNull();
  }
}
