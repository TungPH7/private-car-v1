package com.tungph7.learnpostgres.feature.infopage.service;

import java.util.Map;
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
import com.tungph7.learnpostgres.feature.infopage.dto.AdminInfoPage;
import com.tungph7.learnpostgres.feature.infopage.dto.AdminInfoPageListResponse;
import com.tungph7.learnpostgres.feature.infopage.dto.InfoPageTranslation;
import com.tungph7.learnpostgres.feature.infopage.dto.UpdateInfoPageInput;
import com.tungph7.learnpostgres.feature.infopage.repository.InfoPageRepository;
import com.tungph7.learnpostgres.feature.infopage.repository.InfoPageRepository.LockedPage;
import com.tungph7.learnpostgres.feature.media.service.ImageService;

/**
 * Trang thông tin của admin (API Contract "Trang thông tin của admin" của plan PCAR-152; AC5, AC18,
 * AC19): danh sách, một trang, và lưu một trang. {@code SecurityConfig} đòi quyền {@code
 * info-page:manage}.
 *
 * <p>Một lần lưu là một transaction (NFR14): mọi ngôn ngữ của trang và ảnh của nó cùng đổi hay cùng
 * không. Log ghi tài khoản, hành động và mã trang, không ghi chữ nội dung (NFR10).
 */
@Service
public class InfoPageService {

  private static final Logger log = LoggerFactory.getLogger(InfoPageService.class);

  /** Tên của ô ảnh trong request, {@code field} của lỗi khi ảnh không gắn được. */
  private static final String IMAGE_ID_FIELD = "imageId";

  private final InfoPageRepository repository;
  private final ImageService images;
  private final ApplicationEventPublisher events;

  public InfoPageService(
      InfoPageRepository repository, ImageService images, ApplicationEventPublisher events) {
    this.repository = repository;
    this.images = images;
    this.events = events;
  }

  /** 5 trang, và số câu hỏi của FAQ cho tab bên cạnh (AC18). */
  @Transactional(readOnly = true)
  public AdminInfoPageListResponse list() {
    return new AdminInfoPageListResponse(repository.summaries(), repository.faqItemCount());
  }

  /**
   * Trang {@code page} như form sửa đọc.
   *
   * @throws NotFoundException {@code RESOURCE_NOT_FOUND} khi không có trang đó
   */
  @Transactional(readOnly = true)
  public AdminInfoPage get(String page) {
    return view(page);
  }

  /**
   * Thay nội dung mọi ngôn ngữ và ảnh của trang {@code page}, rồi nhờ web làm mới sau khi commit.
   * Mỗi lần lưu tăng {@code version} và đặt lại {@code contentUpdatedAt}, kể cả khi không chữ nào
   * đổi.
   *
   * @param savedBy tài khoản của access token
   * @throws NotFoundException {@code RESOURCE_NOT_FOUND} khi không có trang đó
   * @throws BadRequestException {@code VALIDATION_FAILED} khi một ô sai, hay ảnh không gắn được;
   *     không gì được lưu
   * @throws ConflictException {@code OPTIMISTIC_LOCK_CONFLICT} khi trang đã được lưu từ lúc form
   *     đọc {@code version}; không gì được lưu
   */
  @Transactional
  public AdminInfoPage save(UUID savedBy, String page, UpdateInfoPageInput input) {
    LockedPage current = repository.lock(page).orElseThrow(InfoPageService::notFound);
    Map<String, InfoPageTranslation> translations =
        InfoPageInputRules.check(page, input, repository.locales());
    if (current.version() != input.version()) {
      throw new ConflictException(
          ErrorCode.OPTIMISTIC_LOCK_CONFLICT,
          "This page was saved somewhere else since the form was opened: reload it and edit it"
              + " again.");
    }
    images.replace(current.imageId(), input.imageId(), IMAGE_ID_FIELD, savedBy);
    repository.save(page, input.imageId(), translations, savedBy.toString());
    events.publishEvent(new InfoPagesChanged());
    AdminInfoPage saved = view(page);
    log.info(
        "Information page {} saved by {} to version {}, {} language(s)",
        page,
        savedBy,
        saved.version(),
        translations.size());
    return saved;
  }

  /** Trang như {@code get} trả, đọc trong transaction đang chạy. */
  private AdminInfoPage view(String page) {
    return repository.find(page).orElseThrow(InfoPageService::notFound);
  }

  private static NotFoundException notFound() {
    return new NotFoundException(
        ErrorCode.RESOURCE_NOT_FOUND, "No information page with this code.");
  }
}
