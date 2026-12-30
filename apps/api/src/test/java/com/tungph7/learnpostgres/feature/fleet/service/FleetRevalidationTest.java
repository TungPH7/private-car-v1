package com.tungph7.learnpostgres.feature.fleet.service;

import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoMoreInteractions;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import com.tungph7.learnpostgres.infrastructure.web.RevalidationTag;
import com.tungph7.learnpostgres.infrastructure.web.WebRevalidationClient;

@ExtendWith(MockitoExtension.class)
class FleetRevalidationTest {

  @Mock WebRevalidationClient webRevalidation;
  @InjectMocks FleetRevalidation listener;

  /** Một request riêng: web bản cũ trả 400 cho cả request có tag lạ (NFR4 của PCAR-154). */
  @Test
  void onChanged_asksTheWebToRevalidateTheFleetInARequestOfItsOwn() {
    listener.onChanged(new FleetChanged());

    verify(webRevalidation).revalidate(RevalidationTag.FLEET);
    verifyNoMoreInteractions(webRevalidation);
  }
}
