package com.tungph7.learnpostgres.feature.hourlyhire.service;

import java.util.List;
import java.util.UUID;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

import com.tungph7.learnpostgres.common.error.BadRequestException;
import com.tungph7.learnpostgres.common.error.ConflictException;
import com.tungph7.learnpostgres.common.error.ErrorCode;
import com.tungph7.learnpostgres.feature.hourlyhire.domain.HourlyPackageContent;
import com.tungph7.learnpostgres.feature.hourlyhire.dto.HourlyPackageSet;
import com.tungph7.learnpostgres.feature.hourlyhire.dto.HourlyPackageSetInput;
import com.tungph7.learnpostgres.feature.hourlyhire.repository.HourlyPackageQueryRepository;
import com.tungph7.learnpostgres.feature.hourlyhire.repository.HourlyPackageRepository;
import com.tungph7.learnpostgres.feature.hourlyhire.repository.HourlyPackageRepository.SetVersion;
import com.tungph7.learnpostgres.feature.route.service.RoutesChanged;

/**
 * Bảng gói thuê theo giờ của admin (API Contract "Gói thuê theo giờ của admin" của plan PCAR-104;
 * AC18, AC19, NFR9): đọc, và lưu cả bảng một lần. {@code SecurityConfig} đòi quyền {@code
 * hourly-hire:manage}.
 *
 * <p>Một lần lưu là một transaction (NFR15): gói thêm, gói sửa, gói xóa và thứ tự mới cùng có hay
 * cùng không. Log ghi tài khoản, hành động và id, không ghi giá.
 */
@Service
public class HourlyPackageService {

  private static final Logger log = LoggerFactory.getLogger(HourlyPackageService.class);

  private final HourlyPackageRepository repository;
  private final HourlyPackageQueryRepository queries;
  private final ApplicationEventPublisher events;

  public HourlyPackageService(
      HourlyPackageRepository repository,
      HourlyPackageQueryRepository queries,
      ApplicationEventPublisher events) {
    this.repository = repository;
    this.queries = queries;
    this.events = events;
  }

  /**
   * Bảng gói đang lưu. REPEATABLE READ: các gói và {@code version} thuộc cùng một lần lưu, nên form
   * không thể mang {@code version} mới với gói cũ rồi ghi đè lần lưu của tab khác.
   */
  @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
  public HourlyPackageSet get() {
    return view(repository.version());
  }

  /**
   * Thay cả bảng bằng {@code input}, tăng {@code version}, rồi nhờ web làm mới sau khi commit
   * (NFR2). Mỗi lần lưu tăng {@code version}, kể cả khi không gói nào đổi.
   *
   * @param savedBy tài khoản của access token
   * @throws BadRequestException {@code VALIDATION_FAILED} khi một ô sai; không gì được lưu
   * @throws ConflictException {@code OPTIMISTIC_LOCK_CONFLICT} khi bảng đã được lưu từ lúc form đọc
   *     {@code version}; không gói nào đổi
   */
  @Transactional
  public HourlyPackageSet save(UUID savedBy, HourlyPackageSetInput input) {
    List<HourlyPackageContent> packages =
        HourlyPackageInputRules.check(input, repository.vehicleTypes());
    SetVersion saved =
        repository
            .bumpVersion(input.version(), savedBy.toString())
            .orElseThrow(
                () ->
                    new ConflictException(
                        ErrorCode.OPTIMISTIC_LOCK_CONFLICT,
                        "The hourly packages were saved somewhere else since you read them: reload"
                            + " them and edit them again."));
    repository.replaceAll(packages, savedBy.toString());
    events.publishEvent(new RoutesChanged());
    log.info(
        "Hourly package set 1 saved by {} to version {}, {} package(s)",
        savedBy,
        saved.version(),
        packages.size());
    return view(saved);
  }

  /** Các gói đang lưu, đọc trong transaction đang chạy, cùng {@code version} của chúng. */
  private HourlyPackageSet view(SetVersion set) {
    return new HourlyPackageSet(queries.packages(), set.version(), set.updatedAt());
  }
}
