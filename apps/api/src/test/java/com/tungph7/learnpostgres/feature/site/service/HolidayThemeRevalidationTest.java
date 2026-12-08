package com.tungph7.learnpostgres.feature.site.service;

import static org.mockito.Mockito.verify;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import com.tungph7.learnpostgres.feature.site.service.HolidayThemeService.HolidayThemeChanged;
import com.tungph7.learnpostgres.infrastructure.web.RevalidationTag;
import com.tungph7.learnpostgres.infrastructure.web.WebRevalidationClient;

@ExtendWith(MockitoExtension.class)
class HolidayThemeRevalidationTest {

  @Mock WebRevalidationClient webRevalidation;
  @InjectMocks HolidayThemeRevalidation listener;

  @Test
  void onChanged_asksTheWebToRevalidateTheHolidayTheme() {
    listener.onChanged(new HolidayThemeChanged("default", "christmas"));

    verify(webRevalidation).revalidate(RevalidationTag.HOLIDAY_THEME);
  }
}
