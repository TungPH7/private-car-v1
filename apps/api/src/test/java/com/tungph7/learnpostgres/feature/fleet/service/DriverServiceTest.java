package com.tungph7.learnpostgres.feature.fleet.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.context.ApplicationEventPublisher;

import com.tungph7.learnpostgres.common.error.BadRequestException;
import com.tungph7.learnpostgres.feature.fleet.domain.DriverContent;
import com.tungph7.learnpostgres.feature.fleet.domain.DriverText;
import com.tungph7.learnpostgres.feature.fleet.dto.DriverInput;
import com.tungph7.learnpostgres.feature.fleet.repository.DriverPhotoRepository;
import com.tungph7.learnpostgres.feature.fleet.repository.DriverRepository;
import com.tungph7.learnpostgres.feature.fleet.repository.DriverRepository.StoredDriver;

/**
 * NFR7 của PCAR-154: ngày đồng ý và "năm nay" theo giờ Việt Nam. Phần còn lại của service chạy trên
 * Postgres thật, ở {@code AdminDriverIntegrationTest}.
 */
class DriverServiceTest {

  private static final UUID ACCOUNT = UUID.fromString("01970000-0000-7000-8000-0000000c2001");
  private static final UUID DRIVER = UUID.fromString("01970000-0000-7000-8000-0000000c2002");

  /** 17:00 giờ UTC là nửa đêm ở Việt Nam. */
  private static final Instant NEW_YEAR_IN_VIETNAM = Instant.parse("2026-12-31T17:00:00Z");

  private final DriverRepository repository = mock();

  @BeforeEach
  void oneLanguageAndASavedDriver() {
    when(repository.locales()).thenReturn(List.of("en"));
    when(repository.insert(any(), any())).thenReturn(DRIVER);
    when(repository.find(DRIVER))
        .thenReturn(
            Optional.of(
                new StoredDriver(
                    DRIVER,
                    new DriverContent(
                        "Demo An", null, null, null, List.of(), null, false, Map.of()),
                    null,
                    1,
                    NEW_YEAR_IN_VIETNAM)));
  }

  @Test
  @DisplayName("AC15, AC16: lúc nửa đêm giao thừa ở Việt Nam, ngày và năm đã là của năm mới")
  void create_atNewYearInVietnam_usesTheNewDateAndYear() {
    ArgumentCaptor<DriverContent> saved = ArgumentCaptor.forClass(DriverContent.class);

    serviceAt(NEW_YEAR_IN_VIETNAM).create(ACCOUNT, consentedAndDrivingSince(2026));

    verify(repository).insert(saved.capture(), eq(ACCOUNT.toString()));
    assertThat(saved.getValue().consentedOn()).isEqualTo(LocalDate.of(2027, 1, 1));
    assertThat(saved.getValue().drivingSince()).isEqualTo(2026);
  }

  @Test
  @DisplayName("AC16: một giây trước đó, năm 2026 vẫn là năm hiện tại")
  void create_aSecondBeforeNewYear_refusesTheCurrentYear() {
    DriverService service = serviceAt(NEW_YEAR_IN_VIETNAM.minusSeconds(1));
    DriverInput input = consentedAndDrivingSince(2026);

    assertThatThrownBy(() -> service.create(ACCOUNT, input))
        .isInstanceOf(BadRequestException.class);
    verify(repository, never()).insert(any(), any());
  }

  private DriverService serviceAt(Instant now) {
    return new DriverService(
        repository,
        mock(DriverPhotoRepository.class),
        mock(ApplicationEventPublisher.class),
        Clock.fixed(now, ZoneOffset.UTC));
  }

  private static DriverInput consentedAndDrivingSince(int year) {
    return new DriverInput(
        "Demo An",
        null,
        BigDecimal.valueOf(year),
        null,
        List.of(),
        true,
        false,
        Map.of("en", new DriverText(null, null)));
  }
}
