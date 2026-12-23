package com.tungph7.learnpostgres.feature.tour.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.List;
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
import com.tungph7.learnpostgres.feature.route.service.RoutesChanged;
import com.tungph7.learnpostgres.feature.tour.repository.AdminTourQueryRepository;

@ExtendWith(MockitoExtension.class)
class AdminTourServiceTest {

  private static final UUID ADMIN = UUID.fromString("01970000-0000-7000-8000-0000000000aa");
  private static final UUID FIRST = UUID.fromString("01970000-0000-7000-8000-000000000001");
  private static final UUID SECOND = UUID.fromString("01970000-0000-7000-8000-000000000002");
  private static final UUID THIRD = UUID.fromString("01970000-0000-7000-8000-000000000003");

  @Mock AdminTourQueryRepository repository;
  @Mock ApplicationEventPublisher events;
  @InjectMocks AdminTourService service;

  @Test
  void reorder_aNewOrder_savesItAndAnnouncesTheChange() {
    when(repository.lockTourIds()).thenReturn(List.of(FIRST, SECOND, THIRD));

    service.reorder(ADMIN, List.of(SECOND, FIRST, THIRD));

    verify(repository).reorder(List.of(SECOND, FIRST, THIRD), ADMIN.toString());
    verify(events).publishEvent(new RoutesChanged());
  }

  @Test
  void reorder_theSameOrder_savesNothingAndAnnouncesNothing() {
    when(repository.lockTourIds()).thenReturn(List.of(FIRST, SECOND));

    service.reorder(ADMIN, List.of(FIRST, SECOND));

    expectNothingSaved();
  }

  @Test
  void reorder_noToursAndAnEmptyOrder_savesNothing() {
    when(repository.lockTourIds()).thenReturn(List.of());

    service.reorder(ADMIN, List.of());

    expectNothingSaved();
  }

  @Test
  void reorder_withoutATourOfTheDatabase_givesTourOrderStale() {
    when(repository.lockTourIds()).thenReturn(List.of(FIRST, SECOND, THIRD));

    expectTourOrderStale(List.of(SECOND, FIRST));
  }

  @Test
  void reorder_withATourThatIsNotInTheDatabase_givesTourOrderStale() {
    when(repository.lockTourIds()).thenReturn(List.of(FIRST, SECOND));

    expectTourOrderStale(List.of(SECOND, FIRST, THIRD));
  }

  @Test
  void reorder_withATourTwice_givesValidationFailedOnTourIds_beforeLocking() {
    assertThatThrownBy(() -> service.reorder(ADMIN, List.of(FIRST, SECOND, FIRST)))
        .isInstanceOf(BadRequestException.class)
        .satisfies(
            e -> {
              var problem = (BusinessException) e;
              assertThat(problem.getCode()).isEqualTo(ErrorCode.VALIDATION_FAILED);
              assertThat(problem.getProperties().get("errors").toString())
                  .contains("tourIds")
                  .contains(FIRST.toString());
            });
    verify(repository, never()).lockTourIds();
    expectNothingSaved();
  }

  private void expectTourOrderStale(List<UUID> tourIds) {
    assertThatThrownBy(() -> service.reorder(ADMIN, tourIds))
        .isInstanceOf(ConflictException.class)
        .extracting(e -> ((BusinessException) e).getCode())
        .isEqualTo(ErrorCode.TOUR_ORDER_STALE);
    expectNothingSaved();
  }

  private void expectNothingSaved() {
    verify(repository, never()).reorder(anyList(), anyString());
    verify(events, never()).publishEvent(any());
  }
}
