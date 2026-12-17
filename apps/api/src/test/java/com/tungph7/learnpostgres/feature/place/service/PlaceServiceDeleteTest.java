package com.tungph7.learnpostgres.feature.place.service;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.sql.SQLException;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.junit.jupiter.api.Test;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.transaction.support.TransactionOperations;

import com.tungph7.learnpostgres.feature.media.service.ImageService;
import com.tungph7.learnpostgres.feature.place.domain.Place;
import com.tungph7.learnpostgres.feature.place.repository.PlaceQueryRepository;
import com.tungph7.learnpostgres.feature.place.repository.PlaceRepository;
import com.tungph7.learnpostgres.feature.route.service.RoutesChanged;

/**
 * Xóa địa điểm khi lệnh xóa vấp một ràng buộc không phải của tuyến: lỗi đó không được đổi thành
 * {@code PLACE_IN_USE}. Các trường hợp còn lại chạy trên Postgres thật ở {@code
 * AdminPlaceIntegrationTest}.
 */
class PlaceServiceDeleteTest {

  private static final UUID ADMIN = UUID.fromString("0193d5b2-7c00-7000-8000-000000000001");
  private static final UUID PLACE = UUID.fromString("0193d5b2-7c00-7000-8000-0000000000b1");

  private final PlaceRepository places = mock(PlaceRepository.class);
  private final PlaceQueryRepository queries = mock(PlaceQueryRepository.class);
  private final ApplicationEventPublisher events = mock(ApplicationEventPublisher.class);

  private final PlaceService service =
      new PlaceService(
          places,
          queries,
          mock(ImageService.class),
          events,
          TransactionOperations.withoutTransaction());

  @Test
  void delete_failingOnAnotherConstraint_rethrowsItAsItIs() {
    when(places.findForUpdate(PLACE)).thenReturn(Optional.of(mock(Place.class)));
    when(queries.usedByRoutes(PLACE)).thenReturn(List.of());
    DataIntegrityViolationException other =
        new DataIntegrityViolationException(
            "could not execute statement",
            new SQLException(
                "ERROR: update or delete on table \"places\" violates foreign key constraint"
                    + " \"fk_bookings_place\" on table \"bookings\"",
                "23503"));
    doThrow(other).when(places).flush();

    assertThatThrownBy(() -> service.delete(ADMIN, PLACE)).isSameAs(other);
    verify(events, never()).publishEvent(new RoutesChanged());
  }
}
