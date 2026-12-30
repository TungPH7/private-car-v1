package com.tungph7.learnpostgres.feature.fleet.service;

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
import com.tungph7.learnpostgres.feature.fleet.dto.AdminVehicleType;
import com.tungph7.learnpostgres.feature.fleet.dto.AdminVehicleTypeListResponse;
import com.tungph7.learnpostgres.feature.fleet.dto.UpdateVehicleTypeInput;
import com.tungph7.learnpostgres.feature.fleet.repository.VehicleTypeRepository;
import com.tungph7.learnpostgres.feature.fleet.repository.VehicleTypeRepository.LockedVehicleType;
import com.tungph7.learnpostgres.feature.fleet.service.VehicleTypeInputRules.Content;
import com.tungph7.learnpostgres.feature.media.service.ImageService;
import com.tungph7.learnpostgres.feature.route.service.RouteInputRules.Errors;

/**
 * Loại xe của admin (API Contract "Loại xe của admin" của plan PCAR-154; AC12, AC13): danh sách,
 * một loại xe, và lưu một loại xe. {@code SecurityConfig} đòi quyền {@code fleet:manage}.
 *
 * <p>Một lần lưu là một transaction (NFR12): ảnh, hành lý, tiện nghi và mẫu xe của 6 ngôn ngữ cùng
 * đổi hay cùng không. Log chỉ ghi tài khoản, hành động và mã loại xe (NFR10).
 */
@Service
public class VehicleTypeService {

  private static final Logger log = LoggerFactory.getLogger(VehicleTypeService.class);

  /** Tên của ô ảnh trong request, {@code field} của lỗi khi ảnh không gắn được. */
  private static final String IMAGE_ID_FIELD = "imageId";

  private final VehicleTypeRepository repository;
  private final ImageService images;
  private final ApplicationEventPublisher events;

  public VehicleTypeService(
      VehicleTypeRepository repository, ImageService images, ApplicationEventPublisher events) {
    this.repository = repository;
    this.images = images;
    this.events = events;
  }

  /** Mọi loại xe, theo thứ tự của site. */
  @Transactional(readOnly = true)
  public AdminVehicleTypeListResponse list() {
    return new AdminVehicleTypeListResponse(repository.findAll());
  }

  /**
   * Loại xe {@code code} như form sửa đọc.
   *
   * @throws NotFoundException {@code RESOURCE_NOT_FOUND} khi không có loại xe đó
   */
  @Transactional(readOnly = true)
  public AdminVehicleType get(String code) {
    return view(code);
  }

  /**
   * Thay ảnh, mẫu xe, hành lý và tiện nghi của loại xe {@code code}, rồi nhờ web làm mới sau khi
   * commit.
   *
   * @param savedBy tài khoản của access token
   * @throws NotFoundException {@code RESOURCE_NOT_FOUND} khi không có loại xe đó
   * @throws BadRequestException {@code VALIDATION_FAILED} với mọi ô sai, kể cả ảnh không gắn được;
   *     không gì được lưu
   * @throws ConflictException {@code OPTIMISTIC_LOCK_CONFLICT} khi loại xe đã được lưu từ lúc form
   *     đọc {@code version}; không gì được lưu
   */
  @Transactional
  public AdminVehicleType save(UUID savedBy, String code, UpdateVehicleTypeInput input) {
    LockedVehicleType current = repository.lock(code).orElseThrow(VehicleTypeService::notFound);
    Errors errors = new Errors();
    Content content = VehicleTypeInputRules.check(input, repository.locales(), errors);
    if (input.version() == null || current.version() != input.version()) {
      errors.throwIfAny();
      throw conflict();
    }
    // Sau version: ở form mở từ trước lần lưu khác, ảnh cũ có thể đã thôi dùng, và đó là 409.
    replaceImage(current.imageId(), input.imageId(), savedBy, errors);
    errors.throwIfAny();
    repository.save(
        code,
        input.imageId(),
        content.models(),
        content.largeSuitcases(),
        content.smallBags(),
        content.amenities(),
        savedBy.toString());
    events.publishEvent(new FleetChanged());
    AdminVehicleType saved = view(code);
    log.info("Vehicle type {} saved by {}", code, savedBy);
    return saved;
  }

  /**
   * {@code ImageService.replace}, với lỗi của ô ảnh ghi vào {@code errors} để trả cùng các ô khác.
   * Lỗi đó đã đánh dấu rollback cho transaction, nên nơi gọi phải ném {@code errors} ngay sau.
   */
  private void replaceImage(UUID current, UUID chosen, UUID savedBy, Errors errors) {
    try {
      images.replace(current, chosen, IMAGE_ID_FIELD, savedBy);
    } catch (BadRequestException e) {
      errors.add(IMAGE_ID_FIELD, chosen, ImageService.NOT_ATTACHABLE);
    }
  }

  /** Loại xe như {@code get} trả, đọc trong transaction đang chạy. */
  private AdminVehicleType view(String code) {
    return repository.find(code).orElseThrow(VehicleTypeService::notFound);
  }

  private static NotFoundException notFound() {
    return new NotFoundException(ErrorCode.RESOURCE_NOT_FOUND, "No vehicle type with this code.");
  }

  private static ConflictException conflict() {
    return new ConflictException(
        ErrorCode.OPTIMISTIC_LOCK_CONFLICT,
        "This vehicle type was saved somewhere else since the form was opened: reload it and edit"
            + " it again.");
  }
}
