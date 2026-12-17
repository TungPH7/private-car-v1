package com.tungph7.learnpostgres.feature.exchangerate.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.context.ApplicationEventPublisher;

import com.tungph7.learnpostgres.common.error.BusinessException;
import com.tungph7.learnpostgres.common.error.ConflictException;
import com.tungph7.learnpostgres.common.error.ErrorCode;
import com.tungph7.learnpostgres.feature.exchangerate.dto.ExchangeRateResponse;
import com.tungph7.learnpostgres.feature.exchangerate.repository.ExchangeRateRepository;
import com.tungph7.learnpostgres.feature.route.service.RoutesChanged;

@ExtendWith({MockitoExtension.class, OutputCaptureExtension.class})
class ExchangeRateServiceTest {

  private static final UUID ADMIN = UUID.fromString("01970000-0000-7000-8000-0000000000aa");
  private static final Instant SAVED_AT = Instant.parse("2026-12-17T04:30:00Z");

  @Mock ExchangeRateRepository repository;
  @Mock ApplicationEventPublisher events;
  @InjectMocks ExchangeRateService service;

  @Test
  void get_givesTheRateOfTheRepository() {
    var rate = new ExchangeRateResponse(26_000, 3, SAVED_AT);
    when(repository.find()).thenReturn(rate);

    assertThat(service.get()).isEqualTo(rate);
  }

  @Test
  void update_savesTheRateByTheAdminAndAnnouncesThatTheRoutesChanged() {
    var saved = new ExchangeRateResponse(27_000, 4, SAVED_AT);
    when(repository.update(27_000, 3, ADMIN.toString())).thenReturn(Optional.of(saved));

    assertThat(service.update(ADMIN, 27_000, 3)).isEqualTo(saved);
    verify(events).publishEvent(new RoutesChanged());
  }

  @Test
  void update_withAStaleVersion_givesOptimisticLockConflictAndAnnouncesNothing() {
    when(repository.update(27_000, 2, ADMIN.toString())).thenReturn(Optional.empty());

    assertThatThrownBy(() -> service.update(ADMIN, 27_000, 2))
        .isInstanceOf(ConflictException.class)
        .extracting(e -> ((BusinessException) e).getCode())
        .isEqualTo(ErrorCode.OPTIMISTIC_LOCK_CONFLICT);
    verify(events, never()).publishEvent(any(Object.class));
  }

  @Test
  void update_logsTheAccountAndTheRow_butNotTheRate(CapturedOutput output) {
    when(repository.update(27_123, 3, ADMIN.toString()))
        .thenReturn(Optional.of(new ExchangeRateResponse(27_123, 4, SAVED_AT)));

    service.update(ADMIN, 27_123, 3);

    assertThat(output.getOut()).contains("Exchange rate 1 updated by account " + ADMIN);
    assertThat(output.getOut()).doesNotContain("27123").doesNotContain("27,123");
  }
}
