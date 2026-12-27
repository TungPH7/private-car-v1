package com.tungph7.learnpostgres.feature.site.service;

import static org.mockito.Mockito.verify;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import com.tungph7.learnpostgres.feature.site.service.BrandService.BrandChanged;
import com.tungph7.learnpostgres.infrastructure.web.RevalidationTag;
import com.tungph7.learnpostgres.infrastructure.web.WebRevalidationClient;

@ExtendWith(MockitoExtension.class)
class BrandRevalidationTest {

  @Mock WebRevalidationClient webRevalidation;
  @InjectMocks BrandRevalidation listener;

  @Test
  void onChanged_asksTheWebToRevalidateTheBrand() {
    listener.onChanged(new BrandChanged());

    verify(webRevalidation).revalidate(RevalidationTag.BRAND);
  }
}
