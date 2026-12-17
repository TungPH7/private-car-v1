package com.tungph7.learnpostgres.feature.exchangerate.service;

import java.util.UUID;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.tungph7.learnpostgres.common.error.ConflictException;
import com.tungph7.learnpostgres.common.error.ErrorCode;
import com.tungph7.learnpostgres.feature.exchangerate.dto.ExchangeRateResponse;
import com.tungph7.learnpostgres.feature.exchangerate.repository.ExchangeRateRepository;
import com.tungph7.learnpostgres.feature.route.service.RoutesChanged;

/**
 * Tỷ giá USD của admin (API Contract "Tỷ giá" của plan PCAR-52; AC45, NFR10). Web tính giá USD từ
 * giá VND theo tỷ giá này. {@code SecurityConfig} đòi quyền {@code exchange-rate:manage}.
 */
@Service
public class ExchangeRateService {

  private static final Logger log = LoggerFactory.getLogger(ExchangeRateService.class);

  private final ExchangeRateRepository repository;
  private final ApplicationEventPublisher events;

  public ExchangeRateService(ExchangeRateRepository repository, ApplicationEventPublisher events) {
    this.repository = repository;
    this.events = events;
  }

  /** Tỷ giá đang lưu. */
  @Transactional(readOnly = true)
  public ExchangeRateResponse get() {
    return repository.find();
  }

  /**
   * Lưu tỷ giá và báo {@link RoutesChanged}, để web làm mới giá USD sau khi transaction commit
   * (NFR2). Mỗi lần lưu tăng {@code version}, kể cả khi tỷ giá không đổi.
   *
   * <p>Log ghi tài khoản, hành động và id của dòng, không ghi tỷ giá (NFR22 của PCAR-8).
   *
   * @param changedBy tài khoản của access token
   * @param vndPerUsd số nguyên 10.000–100.000 đã qua kiểm ở body, hay {@code null} để xóa
   * @param version {@code version} mà form đã đọc
   * @throws ConflictException {@link ErrorCode#OPTIMISTIC_LOCK_CONFLICT} khi tỷ giá đã được lưu sau
   *     lần form đọc; khi đó không gì được ghi
   */
  @Transactional
  public ExchangeRateResponse update(UUID changedBy, Integer vndPerUsd, long version) {
    ExchangeRateResponse saved =
        repository
            .update(vndPerUsd, version, changedBy.toString())
            .orElseThrow(
                () ->
                    new ConflictException(
                        ErrorCode.OPTIMISTIC_LOCK_CONFLICT,
                        "The exchange rate was saved since you read it: reload it and try again."));
    events.publishEvent(new RoutesChanged());
    log.info("Exchange rate 1 updated by account {}", changedBy);
    return saved;
  }
}
