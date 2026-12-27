package com.tungph7.learnpostgres.feature.site.service;

import static org.mockito.Mockito.verify;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import com.tungph7.learnpostgres.feature.site.service.ContactSettingsService.ContactSettingsChanged;
import com.tungph7.learnpostgres.infrastructure.web.RevalidationTag;
import com.tungph7.learnpostgres.infrastructure.web.WebRevalidationClient;

@ExtendWith(MockitoExtension.class)
class ContactSettingsRevalidationTest {

  @Mock WebRevalidationClient webRevalidation;
  @InjectMocks ContactSettingsRevalidation listener;

  @Test
  void onChanged_asksTheWebToRevalidateTheBrand() {
    listener.onChanged(new ContactSettingsChanged());

    verify(webRevalidation).revalidate(RevalidationTag.BRAND);
  }
}
