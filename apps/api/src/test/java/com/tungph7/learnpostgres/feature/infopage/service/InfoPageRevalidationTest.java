package com.tungph7.learnpostgres.feature.infopage.service;

import static org.mockito.Mockito.verify;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import com.tungph7.learnpostgres.infrastructure.web.RevalidationTag;
import com.tungph7.learnpostgres.infrastructure.web.WebRevalidationClient;

@ExtendWith(MockitoExtension.class)
class InfoPageRevalidationTest {

  @Mock WebRevalidationClient webRevalidation;
  @InjectMocks InfoPageRevalidation listener;

  @Test
  void onChanged_asksTheWebToRevalidateTheInformationPages() {
    listener.onChanged(new InfoPagesChanged());

    verify(webRevalidation).revalidate(RevalidationTag.INFO_PAGES);
  }
}
