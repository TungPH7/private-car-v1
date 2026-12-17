package com.tungph7.learnpostgres.feature.route.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.context.ApplicationEventPublisher;

import com.tungph7.learnpostgres.common.error.BadRequestException;
import com.tungph7.learnpostgres.common.error.BusinessException;
import com.tungph7.learnpostgres.common.error.ConflictException;
import com.tungph7.learnpostgres.common.error.ErrorCode;
import com.tungph7.learnpostgres.feature.route.dto.AdminRouteListResponse;
import com.tungph7.learnpostgres.feature.route.dto.AdminRouteListResponse.AdminRouteListItem;
import com.tungph7.learnpostgres.feature.route.repository.AdminRouteQueryRepository;

@ExtendWith(MockitoExtension.class)
class AdminRouteServiceTest {

  private static final UUID ADMIN = UUID.fromString("01970000-0000-7000-8000-0000000000aa");
  private static final UUID FIRST = UUID.fromString("01970000-0000-7000-8000-000000000001");
  private static final UUID SECOND = UUID.fromString("01970000-0000-7000-8000-000000000002");
  private static final UUID THIRD = UUID.fromString("01970000-0000-7000-8000-000000000003");

  @Mock AdminRouteQueryRepository repository;
  @Mock ApplicationEventPublisher events;
  @InjectMocks AdminRouteService service;

  @Test
  void list_givesTheRoutesOfTheRepository() {
    var item =
        new AdminRouteListItem(
            FIRST,
            1,
            Map.of("en", "Hue"),
            Map.of("en", "Hoi An"),
            30,
            45,
            List.of(),
            false,
            List.of(),
            null);
    when(repository.routesByPosition()).thenReturn(List.of(item));

    AdminRouteListResponse response = service.list();

    assertThat(response.routes()).containsExactly(item);
  }

  @Test
  void reorder_aNewOrder_savesItAndAnnouncesTheChange() {
    when(repository.lockRouteIds()).thenReturn(List.of(FIRST, SECOND, THIRD));

    service.reorder(ADMIN, List.of(SECOND, FIRST, THIRD));

    verify(repository).reorder(List.of(SECOND, FIRST, THIRD), ADMIN.toString());
    verify(events).publishEvent(new RoutesChanged());
  }

  @Test
  void reorder_theSameOrder_savesNothingAndAnnouncesNothing() {
    when(repository.lockRouteIds()).thenReturn(List.of(FIRST, SECOND));

    service.reorder(ADMIN, List.of(FIRST, SECOND));

    verify(repository, never()).reorder(anyList(), anyString());
    verify(events, never()).publishEvent(any());
  }

  @Test
  void reorder_withoutARouteOfTheDatabase_givesRouteOrderStale() {
    when(repository.lockRouteIds()).thenReturn(List.of(FIRST, SECOND, THIRD));

    assertThatThrownBy(() -> service.reorder(ADMIN, List.of(SECOND, FIRST)))
        .isInstanceOf(ConflictException.class)
        .extracting(e -> ((BusinessException) e).getCode())
        .isEqualTo(ErrorCode.ROUTE_ORDER_STALE);
    verify(repository, never()).reorder(anyList(), anyString());
    verify(events, never()).publishEvent(any());
  }

  @Test
  void reorder_withARouteThatIsNotInTheDatabase_givesRouteOrderStale() {
    when(repository.lockRouteIds()).thenReturn(List.of(FIRST, SECOND));

    assertThatThrownBy(() -> service.reorder(ADMIN, List.of(SECOND, FIRST, THIRD)))
        .isInstanceOf(ConflictException.class)
        .extracting(e -> ((BusinessException) e).getCode())
        .isEqualTo(ErrorCode.ROUTE_ORDER_STALE);
    verify(repository, never()).reorder(anyList(), anyString());
  }

  @Test
  void reorder_withARouteTwice_givesValidationFailedOnRouteIds_beforeLocking() {
    assertThatThrownBy(() -> service.reorder(ADMIN, List.of(FIRST, SECOND, FIRST)))
        .isInstanceOf(BadRequestException.class)
        .satisfies(
            e -> {
              var problem = (BusinessException) e;
              assertThat(problem.getCode()).isEqualTo(ErrorCode.VALIDATION_FAILED);
              assertThat(problem.getProperties()).containsKey("errors");
              assertThat(problem.getProperties().get("errors").toString())
                  .contains("routeIds")
                  .contains(FIRST.toString());
            });
    verify(repository, never()).lockRouteIds();
    verify(events, never()).publishEvent(any());
  }

  @Test
  void reorder_noRoutesAndAnEmptyOrder_savesNothing() {
    when(repository.lockRouteIds()).thenReturn(List.of());

    service.reorder(ADMIN, List.of());

    verify(repository, never()).reorder(anyList(), anyString());
    verify(events, never()).publishEvent(any());
  }
}
