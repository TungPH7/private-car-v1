package com.tungph7.learnpostgres.feature.infopage.service;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.tungph7.learnpostgres.common.error.BadRequestException;
import com.tungph7.learnpostgres.common.error.ErrorCode;
import com.tungph7.learnpostgres.common.error.NotFoundException;
import com.tungph7.learnpostgres.feature.infopage.dto.FaqResponse;
import com.tungph7.learnpostgres.feature.infopage.dto.InfoPageResponse;
import com.tungph7.learnpostgres.feature.infopage.repository.PublicFaqRepository;
import com.tungph7.learnpostgres.feature.infopage.repository.PublicInfoPageRepository;

/**
 * Trang thông tin và FAQ công khai, không cần token (API Contract "Trang thông tin công khai" và
 * "FAQ công khai" của plan PCAR-152; NFR6).
 */
@Service
public class PublicInfoPageService {

  /** Tên tham số của request, {@code field} của lỗi kiểm dữ liệu. */
  static final String LOCALE_PARAMETER = "locale";

  private final PublicInfoPageRepository repository;
  private final PublicFaqRepository faqRepository;

  public PublicInfoPageService(
      PublicInfoPageRepository repository, PublicFaqRepository faqRepository) {
    this.repository = repository;
    this.faqRepository = faqRepository;
  }

  /**
   * Trang {@code page} ở ngôn ngữ {@code locale}; ngôn ngữ chưa có nội dung thì là bản tiếng Anh
   * (AC5).
   *
   * @param page mã trang, như {@code terms}
   * @param locale mã của {@code app.locales}, như {@code en}; có thể {@code null}
   * @throws BadRequestException {@code VALIDATION_FAILED} khi {@code locale} thiếu hay không có
   *     trong {@code app.locales}
   * @throws NotFoundException {@code RESOURCE_NOT_FOUND} khi không có trang đó
   */
  @Transactional(readOnly = true)
  public InfoPageResponse page(String page, String locale) {
    requireLocale(locale);
    return repository
        .page(page, locale)
        .orElseThrow(
            () ->
                new NotFoundException(
                    ErrorCode.RESOURCE_NOT_FOUND, "No information page with this code."));
  }

  /**
   * Các câu hỏi đang hiện ở ngôn ngữ {@code locale}; không câu nào thì là các câu tiếng Anh (AC9).
   *
   * @param locale mã của {@code app.locales}, như {@code en}; có thể {@code null}
   * @throws BadRequestException {@code VALIDATION_FAILED} khi {@code locale} thiếu hay không có
   *     trong {@code app.locales}
   */
  @Transactional(readOnly = true)
  public FaqResponse faq(String locale) {
    requireLocale(locale);
    return faqRepository.faq(locale);
  }

  private void requireLocale(String locale) {
    if (locale == null || !repository.localeExists(locale)) {
      throw unknownLocale(locale);
    }
  }

  /** Cùng hình {@code errors[]} với lỗi Bean Validation của GlobalExceptionHandler. */
  private static BadRequestException unknownLocale(String locale) {
    // LinkedHashMap nhận null.
    Map<String, Object> error = new LinkedHashMap<>();
    error.put("field", LOCALE_PARAMETER);
    error.put("rejectedValue", locale);
    error.put("message", "must be one of the languages of the site, such as en");
    var exception =
        new BadRequestException(ErrorCode.VALIDATION_FAILED, "Validation failed for 1 field(s).");
    exception.putProperty("errors", List.of(error));
    return exception;
  }
}
