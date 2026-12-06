package com.tungph7.learnpostgres.feature.site.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.entry;
import static org.mockito.Mockito.when;

import java.time.Instant;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import com.tungph7.learnpostgres.feature.site.domain.SiteSettings;
import com.tungph7.learnpostgres.feature.site.dto.SiteSettingsResponse;
import com.tungph7.learnpostgres.feature.site.repository.SiteSettingsRepository;

@ExtendWith(MockitoExtension.class)
class SiteSettingsServiceTest {

  private static final Instant UPDATED_AT = Instant.parse("2026-12-05T03:42:00Z");

  @Mock SiteSettingsRepository repository;
  @InjectMocks SiteSettingsService service;

  @Test
  void current_givesTheBrandTheThemeAndTheUpdateTime() {
    when(repository.current())
        .thenReturn(
            new SiteSettings(
                "Lantern Drivers", "christmas", null, null, null, null, null, null, UPDATED_AT));

    SiteSettingsResponse response = service.current();

    assertThat(response.brandName()).isEqualTo("Lantern Drivers");
    assertThat(response.holidayTheme()).isEqualTo("christmas");
    assertThat(response.updatedAt()).isEqualTo(UPDATED_AT);
  }

  @Test
  void current_withNoChannel_givesNoContactChannel() {
    when(repository.current())
        .thenReturn(
            new SiteSettings(
                "Lantern Drivers", "default", null, null, null, null, null, null, UPDATED_AT));

    assertThat(service.current().contactChannels()).isEmpty();
  }

  @Test
  void current_withEveryChannel_namesThemInTheOrderOfTheContract() {
    when(repository.current())
        .thenReturn(
            new SiteSettings(
                "Lantern Drivers",
                "default",
                "15555550100",
                "15555550101",
                "15555550102",
                "lantern.messenger",
                "lantern.kakao",
                "lantern.line",
                UPDATED_AT));

    assertThat(service.current().contactChannels())
        .containsExactly(
            entry("whatsapp", "15555550100"),
            entry("zalo", "15555550101"),
            entry("messenger", "lantern.messenger"),
            entry("kakaotalk", "lantern.kakao"),
            entry("line", "lantern.line"),
            entry("phone", "15555550102"));
  }

  @Test
  void current_withSomeChannelsEmptyOrBlank_leavesThemOut() {
    when(repository.current())
        .thenReturn(
            new SiteSettings(
                "Lantern Drivers",
                "default",
                "15555550100",
                null,
                "",
                " ",
                null,
                "lantern.line",
                UPDATED_AT));

    assertThat(service.current().contactChannels())
        .containsOnlyKeys("whatsapp", "line")
        .containsEntry("whatsapp", "15555550100")
        .containsEntry("line", "lantern.line");
  }
}
