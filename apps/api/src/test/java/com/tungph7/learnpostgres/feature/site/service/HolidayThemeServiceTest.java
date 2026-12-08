package com.tungph7.learnpostgres.feature.site.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.context.ApplicationEventPublisher;

import com.tungph7.learnpostgres.common.error.BusinessException;
import com.tungph7.learnpostgres.common.error.ErrorCode;
import com.tungph7.learnpostgres.feature.site.domain.HolidayTheme;
import com.tungph7.learnpostgres.feature.site.domain.HolidayThemeSelection;
import com.tungph7.learnpostgres.feature.site.dto.HolidayThemeResponse;
import com.tungph7.learnpostgres.feature.site.dto.HolidayThemeSelectionResponse;
import com.tungph7.learnpostgres.feature.site.repository.HolidayThemeRepository;
import com.tungph7.learnpostgres.feature.site.service.HolidayThemeService.HolidayThemeChanged;

@ExtendWith(MockitoExtension.class)
class HolidayThemeServiceTest {

  private static final UUID ADMIN = UUID.fromString("0190a8f0-0000-7000-8000-000000000001");
  private static final Instant PREVIOUS = Instant.parse("2026-12-01T08:30:00Z");
  private static final Instant NOW = Instant.parse("2026-12-08T07:00:00Z");

  @Mock HolidayThemeRepository repository;
  @Mock ApplicationEventPublisher events;
  @InjectMocks HolidayThemeService service;

  @Test
  void list_givesEveryThemeOfTheCatalogInTheOrderOfTheRepository() {
    when(repository.findAll())
        .thenReturn(
            List.of(
                new HolidayTheme("default", "YEAR_ROUND", 1, true),
                new HolidayTheme("christmas", "HOLIDAY", 2, false)));

    assertThat(service.list())
        .containsExactly(
            new HolidayThemeResponse("default", "YEAR_ROUND", 1, true),
            new HolidayThemeResponse("christmas", "HOLIDAY", 2, false));
  }

  @Test
  void select_aCodeOutsideTheCatalog_throwsHolidayThemeUnknownWithoutLocking() {
    when(repository.exists("halloween")).thenReturn(false);

    assertThatThrownBy(() -> service.select(ADMIN, "halloween"))
        .isInstanceOfSatisfying(
            BusinessException.class,
            e -> assertThat(e.getCode()).isEqualTo(ErrorCode.HOLIDAY_THEME_UNKNOWN));
    verify(repository, never()).lockSelection();
    verify(events, never()).publishEvent(any());
  }

  @Test
  void select_theThemeInUse_givesThePreviousChangeAndChangesNothing() {
    when(repository.exists("default")).thenReturn(true);
    when(repository.lockSelection()).thenReturn(new HolidayThemeSelection("default", PREVIOUS));

    HolidayThemeSelectionResponse response = service.select(ADMIN, "default");

    assertThat(response).isEqualTo(new HolidayThemeSelectionResponse("default", PREVIOUS));
    verify(repository, never()).changeSelection(anyString(), any());
    verify(repository, never()).recordChange(any(), anyString(), anyString(), any());
    verify(events, never()).publishEvent(any());
  }

  @Test
  void select_anotherTheme_savesItWritesHistoryAndAnnouncesTheChange() {
    when(repository.exists("christmas")).thenReturn(true);
    when(repository.lockSelection()).thenReturn(new HolidayThemeSelection("default", PREVIOUS));
    when(repository.changeSelection("christmas", ADMIN)).thenReturn(NOW);

    HolidayThemeSelectionResponse response = service.select(ADMIN, "christmas");

    assertThat(response).isEqualTo(new HolidayThemeSelectionResponse("christmas", NOW));
    verify(repository).recordChange(ADMIN, "default", "christmas", NOW);
    verify(events).publishEvent(new HolidayThemeChanged("default", "christmas"));
  }
}
