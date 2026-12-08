package com.tungph7.learnpostgres.feature.site.service;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.tungph7.learnpostgres.common.error.BadRequestException;
import com.tungph7.learnpostgres.common.error.ErrorCode;
import com.tungph7.learnpostgres.feature.site.domain.HolidayThemeSelection;
import com.tungph7.learnpostgres.feature.site.dto.HolidayThemeResponse;
import com.tungph7.learnpostgres.feature.site.dto.HolidayThemeSelectionResponse;
import com.tungph7.learnpostgres.feature.site.repository.HolidayThemeRepository;

/**
 * Theme dịp lễ (NFR9; API Contract "Theme dịp lễ" của docs/specs/PCAR-8/plan.md): danh mục theme
 * và đổi theme đang dùng của web và admin.
 */
@Service
public class HolidayThemeService {

  /**
   * Theme đang dùng vừa đổi, trong transaction đang chạy. {@link HolidayThemeRevalidation} nhờ web
   * làm mới sau khi transaction commit, không khi nó rollback.
   */
  public record HolidayThemeChanged(String fromCode, String toCode) {}

  private final HolidayThemeRepository repository;
  private final ApplicationEventPublisher events;

  public HolidayThemeService(HolidayThemeRepository repository, ApplicationEventPublisher events) {
    this.repository = repository;
    this.events = events;
  }

  /** Mọi theme của danh mục theo {@code position}; đúng một theme {@code active}. */
  @Transactional(readOnly = true)
  public List<HolidayThemeResponse> list() {
    return repository.findAll().stream()
        .map(t -> new HolidayThemeResponse(t.code(), t.themeGroup(), t.position(), t.active()))
        .toList();
  }

  /**
   * Đổi theme đang dùng sang {@code code}.
   *
   * <p>Khóa dòng {@code app.site_settings} trước khi đọc theme đang dùng, nên hai lần lưu cùng lúc
   * chạy lần lượt và lịch sử ghi đủ. Theme mới thì lưu, ghi một dòng lịch sử và báo {@link
   * HolidayThemeChanged}. Theme đang dùng thì không đổi gì: trả lần đổi trước, không lịch sử, không
   * nhờ web làm mới.
   *
   * @param changedBy tài khoản của access token
   * @throws BadRequestException {@link ErrorCode#HOLIDAY_THEME_UNKNOWN} khi danh mục không có mã
   *     này
   */
  @Transactional
  public HolidayThemeSelectionResponse select(UUID changedBy, String code) {
    if (!repository.exists(code)) {
      throw new BadRequestException(
          ErrorCode.HOLIDAY_THEME_UNKNOWN, "Holiday theme '" + code + "' is not in the catalog.");
    }
    HolidayThemeSelection current = repository.lockSelection();
    if (current.code().equals(code)) {
      return new HolidayThemeSelectionResponse(current.code(), current.changedAt());
    }
    Instant changedAt = repository.changeSelection(code, changedBy);
    repository.recordChange(changedBy, current.code(), code, changedAt);
    events.publishEvent(new HolidayThemeChanged(current.code(), code));
    return new HolidayThemeSelectionResponse(code, changedAt);
  }
}
