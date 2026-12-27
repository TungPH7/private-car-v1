package com.tungph7.learnpostgres.feature.site.service;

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
import com.tungph7.learnpostgres.feature.media.service.ImageService;
import com.tungph7.learnpostgres.feature.site.domain.ContactSettingsContent;
import com.tungph7.learnpostgres.feature.site.dto.AdminContactSettings;
import com.tungph7.learnpostgres.feature.site.dto.ContactSettingsInput;
import com.tungph7.learnpostgres.feature.site.repository.ContactSettingsRepository;
import com.tungph7.learnpostgres.feature.site.repository.ContactSettingsRepository.LockedSettings;

/**
 * Kênh liên hệ của admin (API Contract "Kênh liên hệ của admin" của plan PCAR-152; AC22, AC23,
 * AC24, AC25, AC32): đọc và lưu cả form. {@code SecurityConfig} đòi quyền {@code
 * site-settings:manage}.
 *
 * <p>Một lần lưu là một transaction (NFR14): 7 kênh, bản chép của chúng cho bản api trước, 6 tin
 * nhắn, địa chỉ, bản đồ, giờ và ảnh mã QR cùng đổi hay cùng không. Form có {@code version} riêng,
 * nên theme dịp lễ và thương hiệu không làm nó xung đột (NFR7). Log ghi tài khoản, hành động và
 * version, không ghi giá trị nào của form (NFR10).
 */
@Service
public class ContactSettingsService {

  /**
   * Form kênh liên hệ vừa được lưu, trong transaction đang chạy. {@link
   * ContactSettingsRevalidation} nhờ web làm mới sau khi transaction commit, không khi nó rollback.
   */
  public record ContactSettingsChanged() {}

  private static final Logger log = LoggerFactory.getLogger(ContactSettingsService.class);

  /** Tên của ô ảnh trong request, {@code field} của lỗi khi ảnh không gắn được. */
  private static final String IMAGE_ID_FIELD = "wechatQrImageId";

  private final ContactSettingsRepository repository;
  private final ImageService images;
  private final ApplicationEventPublisher events;

  public ContactSettingsService(
      ContactSettingsRepository repository, ImageService images, ApplicationEventPublisher events) {
    this.repository = repository;
    this.images = images;
    this.events = events;
  }

  /** Form như admin đọc. Mọi phần từ cùng một snapshot, nên {@code version} là của chính chúng. */
  @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
  public AdminContactSettings current() {
    return repository.find();
  }

  /**
   * Thay cả form, rồi nhờ web làm mới sau khi commit. Mỗi lần lưu tăng {@code version}, kể cả khi
   * không giá trị nào đổi.
   *
   * @param savedBy tài khoản của access token
   * @throws BadRequestException {@code VALIDATION_FAILED} khi một ô sai, hay ảnh không gắn được;
   *     không gì được lưu
   * @throws ConflictException {@code OPTIMISTIC_LOCK_CONFLICT} khi form đã được lưu từ lúc admin
   *     đọc {@code version}; không gì được lưu
   */
  @Transactional
  public AdminContactSettings save(UUID savedBy, ContactSettingsInput input) {
    LockedSettings current = repository.lock();
    ContactSettingsContent content = ContactSettingsInputRules.check(input, repository.locales());
    if (current.version() != input.version()) {
      throw new ConflictException(
          ErrorCode.OPTIMISTIC_LOCK_CONFLICT,
          "The contact settings were saved somewhere else since the form was opened: reload it and"
              + " edit it again.");
    }
    images.replace(current.wechatQrImageId(), input.wechatQrImageId(), IMAGE_ID_FIELD, savedBy);
    repository.save(content, input.wechatQrImageId(), savedBy.toString());
    events.publishEvent(new ContactSettingsChanged());
    AdminContactSettings saved = repository.find();
    log.info("Contact settings saved by {} to version {}", savedBy, saved.version());
    return saved;
  }
}
