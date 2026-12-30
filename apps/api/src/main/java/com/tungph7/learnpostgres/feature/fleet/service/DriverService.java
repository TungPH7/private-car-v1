package com.tungph7.learnpostgres.feature.fleet.service;

import java.time.Clock;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.UUID;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.tungph7.learnpostgres.common.error.BadRequestException;
import com.tungph7.learnpostgres.common.error.ConflictException;
import com.tungph7.learnpostgres.common.error.ErrorCode;
import com.tungph7.learnpostgres.common.error.NotFoundException;
import com.tungph7.learnpostgres.feature.fleet.domain.DriverContent;
import com.tungph7.learnpostgres.feature.fleet.dto.AdminDriver;
import com.tungph7.learnpostgres.feature.fleet.dto.AdminDriverListResponse;
import com.tungph7.learnpostgres.feature.fleet.dto.DriverInput;
import com.tungph7.learnpostgres.feature.fleet.dto.UpdateDriverInput;
import com.tungph7.learnpostgres.feature.fleet.repository.DriverPhotoRepository;
import com.tungph7.learnpostgres.feature.fleet.repository.DriverRepository;
import com.tungph7.learnpostgres.feature.fleet.repository.DriverRepository.LockedDriver;
import com.tungph7.learnpostgres.feature.fleet.repository.DriverRepository.StoredDriver;
import com.tungph7.learnpostgres.feature.route.service.RouteInputRules.Errors;

/**
 * Tài xế của admin (API Contract "Tài xế của admin" của plan PCAR-154; AC14 tới AC17, AC22): danh
 * sách, một tài xế, thêm và lưu. {@code SecurityConfig} đòi quyền {@code fleet:manage}. Không có
 * xóa: tài xế rút đồng ý thì bạn ẩn người đó, rồi gỡ ảnh và chữ.
 *
 * <p>Một lần lưu là một transaction (NFR12): ảnh, ngày đồng ý và chữ của 6 ngôn ngữ cùng đổi hay
 * cùng không. Ảnh bị thay hay gỡ bị xóa khỏi DB trong chính lần lưu đó (NFR13). Log và {@code
 * detail} của lỗi chỉ có tài khoản, hành động và id, không có chữ nào về một người (NFR10).
 */
@Service
public class DriverService {

  private static final Logger log = LoggerFactory.getLogger(DriverService.class);

  /** Ngày đồng ý và "năm nay" theo giờ của chủ nhà xe, không theo giờ của server (NFR7). */
  private static final ZoneId VIETNAM = ZoneId.of("Asia/Ho_Chi_Minh");

  private static final String PHOTO_ID_FIELD = "photoId";

  private final DriverRepository repository;
  private final DriverPhotoRepository photos;
  private final ApplicationEventPublisher events;
  private final Clock clock;

  public DriverService(
      DriverRepository repository,
      DriverPhotoRepository photos,
      ApplicationEventPublisher events,
      Clock clock) {
    this.repository = repository;
    this.photos = photos;
    this.events = events;
    this.clock = clock;
  }

  /** Mọi tài xế, kể cả người đang ẩn, theo thứ tự trên web. */
  @Transactional(readOnly = true)
  public AdminDriverListResponse list() {
    return new AdminDriverListResponse(
        repository.findAll().stream().map(DriverService::view).toList());
  }

  /**
   * Tài xế {@code id} như form sửa đọc.
   *
   * @throws NotFoundException {@code RESOURCE_NOT_FOUND} khi không có tài xế đó
   */
  @Transactional(readOnly = true)
  public AdminDriver get(UUID id) {
    return read(id);
  }

  /**
   * Thêm một tài xế ở cuối danh sách, rồi nhờ web làm mới sau khi commit.
   *
   * @param createdBy tài khoản của access token
   * @throws BadRequestException {@code VALIDATION_FAILED} với mọi ô sai, kể cả điều kiện để hiện
   *     còn thiếu và ảnh không gắn được; không gì được lưu
   */
  @Transactional
  public AdminDriver create(UUID createdBy, DriverInput input) {
    Errors errors = new Errors();
    DriverContent content = check(input, null, errors);
    checkPhoto(null, content.photoId(), errors);
    errors.throwIfAny();
    UUID id = repository.insert(content, createdBy.toString());
    events.publishEvent(new FleetChanged());
    AdminDriver created = read(id);
    log.info("Driver {} added by {}", id, createdBy);
    return created;
  }

  /**
   * Thay mọi thứ của tài xế {@code id} trừ thứ tự, xóa ảnh cũ khi ảnh bị thay hay gỡ, rồi nhờ web
   * làm mới sau khi commit.
   *
   * @param savedBy tài khoản của access token
   * @throws NotFoundException {@code RESOURCE_NOT_FOUND} khi không có tài xế đó
   * @throws BadRequestException như {@link #create}
   * @throws ConflictException {@code OPTIMISTIC_LOCK_CONFLICT} khi tài xế đã được lưu từ lúc form
   *     đọc {@code version}; không gì được lưu
   */
  @Transactional
  public AdminDriver save(UUID savedBy, UUID id, UpdateDriverInput input) {
    LockedDriver current = repository.lock(id).orElseThrow(DriverService::notFound);
    Errors errors = new Errors();
    DriverContent content = check(input.driver(), current.consentedOn(), errors);
    if (input.version() == null) {
      errors.add("version", null, "must not be null");
    } else if (current.version() != input.version()) {
      errors.throwIfAny();
      throw conflict();
    }
    // Sau version: ở form mở từ trước lần lưu khác, ảnh cũ có thể đã bị xóa, và đó là 409.
    checkPhoto(current.photoId(), content.photoId(), errors);
    errors.throwIfAny();
    repository.save(id, content, savedBy.toString());
    if (current.photoId() != null && !current.photoId().equals(content.photoId())) {
      photos.deleteIfUnattached(current.photoId());
    }
    events.publishEvent(new FleetChanged());
    AdminDriver saved = read(id);
    log.info("Driver {} saved by {}", id, savedBy);
    return saved;
  }

  private DriverContent check(DriverInput input, LocalDate consentedOn, Errors errors) {
    LocalDate today = LocalDate.now(clock.withZone(VIETNAM));
    return DriverInputRules.check(input, consentedOn, today, repository.locales(), errors);
  }

  /** Ảnh mới phải là ảnh đã tải lên mà chưa tài xế nào dùng. */
  private void checkPhoto(UUID current, UUID chosen, Errors errors) {
    if (chosen != null && !chosen.equals(current) && !photos.lockUnattached(chosen)) {
      errors.add(PHOTO_ID_FIELD, chosen, "must be a photo just uploaded, or the current one");
    }
  }

  /** Tài xế như {@code get} trả, đọc trong transaction đang chạy. */
  private AdminDriver read(UUID id) {
    return repository.find(id).map(DriverService::view).orElseThrow(DriverService::notFound);
  }

  private static AdminDriver view(StoredDriver driver) {
    DriverContent content = driver.content();
    return new AdminDriver(
        driver.id(),
        content.firstName(),
        driver.photo(),
        content.drivingSince(),
        content.homePlace(),
        content.languages(),
        content.consentedOn(),
        content.isVisible(),
        content.translations(),
        DriverInputRules.missingToShow(content),
        driver.version(),
        driver.savedAt());
  }

  private static NotFoundException notFound() {
    return new NotFoundException(ErrorCode.RESOURCE_NOT_FOUND, "No driver with this id.");
  }

  private static ConflictException conflict() {
    return new ConflictException(
        ErrorCode.OPTIMISTIC_LOCK_CONFLICT,
        "This driver was saved somewhere else since the form was opened: reload it and edit it"
            + " again.");
  }
}
