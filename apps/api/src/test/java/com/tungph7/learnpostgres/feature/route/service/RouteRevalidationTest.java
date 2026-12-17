package com.tungph7.learnpostgres.feature.route.service;

import static org.mockito.Mockito.verify;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import com.tungph7.learnpostgres.infrastructure.web.RevalidationTag;
import com.tungph7.learnpostgres.infrastructure.web.WebRevalidationClient;

@ExtendWith(MockitoExtension.class)
class RouteRevalidationTest {

  @Mock WebRevalidationClient webRevalidation;
  @InjectMocks RouteRevalidation listener;

  @Test
  void onChanged_asksTheWebToRevalidateTheRoutes() {
    listener.onChanged(new RoutesChanged());

    verify(webRevalidation).revalidate(RevalidationTag.ROUTES);
  }
}
