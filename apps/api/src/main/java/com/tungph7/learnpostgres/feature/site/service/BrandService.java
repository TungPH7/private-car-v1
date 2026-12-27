package com.tungph7.learnpostgres.feature.site.service;

import java.util.UUID;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.tungph7.learnpostgres.common.error.BadRequestException;
import com.tungph7.learnpostgres.common.error.ConflictException;
import com.tungph7.learnpostgres.common.error.ErrorCode;
import com.tungph7.learnpostgres.feature.site.dto.AdminBrand;
import com.tungph7.learnpostgres.feature.site.dto.UpdateBrandInput;
import com.tungph7.learnpostgres.feature.site.repository.BrandRepository;
import com.tungph7.learnpostgres.feature.site.service.BrandInputRules.Brand;

/**
 * Thương hiệu của admin (API Contract "Thương hiệu của admin" của plan PCAR-152; AC26): đọc và lưu
 * tên cùng email liên hệ. {@code SecurityConfig} đòi quyền {@code site-settings:manage}.
 *
 * <p>Form này có {@code version} riêng, nên lưu thương hiệu không làm form kênh hay trang Theme dịp
 * lễ nhận 409 (NFR7). Log ghi tài khoản, hành động và version, không ghi tên hay email (NFR10).
 */
@Service
public class BrandService {

  /**
   * Thương hiệu vừa đổi, trong transaction đang chạy. {@link BrandRevalidation} nhờ web làm mới sau
   * khi transaction commit, không khi nó rollback.
   */
  public record BrandChanged() {}

  private static final Logger log = LoggerFactory.getLogger(BrandService.class);

  private final BrandRepository repository;
  private final ApplicationEventPublisher events;

  public BrandService(BrandRepository repository, ApplicationEventPublisher events) {
    this.repository = repository;
    this.events = events;
  }

  /** Thương hiệu như form sửa đọc. */
  @Transactional(readOnly = true)
  public AdminBrand get() {
    return repository.find();
  }

  /**
   * Lưu tên và email, rồi nhờ web làm mới sau khi commit.
   *
   * @param savedBy tài khoản của access token
   * @throws BadRequestException {@code VALIDATION_FAILED} khi một ô sai; không gì được lưu
   * @throws ConflictException {@code OPTIMISTIC_LOCK_CONFLICT} khi thương hiệu đã được lưu từ lúc
   *     form đọc {@code version}; không gì được lưu
   */
  @Transactional
  public AdminBrand save(UUID savedBy, UpdateBrandInput input) {
    Brand brand = BrandInputRules.check(input);
    if (repository.lockVersion() != input.version()) {
      throw new ConflictException(
          ErrorCode.OPTIMISTIC_LOCK_CONFLICT,
          "The brand was saved somewhere else since the form was opened: reload it and edit it"
              + " again.");
    }
    AdminBrand saved = repository.save(brand.name(), brand.email(), savedBy);
    events.publishEvent(new BrandChanged());
    log.info("Brand saved by {} to version {}", savedBy, saved.version());
    return saved;
  }
}
