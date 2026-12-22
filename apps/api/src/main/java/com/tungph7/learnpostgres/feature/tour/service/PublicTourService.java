package com.tungph7.learnpostgres.feature.tour.service;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

import com.tungph7.learnpostgres.common.error.BadRequestException;
import com.tungph7.learnpostgres.common.error.ErrorCode;
import com.tungph7.learnpostgres.feature.tour.dto.PublicTourListResponse;
import com.tungph7.learnpostgres.feature.tour.repository.PublicTourQueryRepository;

/** Tour công khai, không cần token (API Contract "Tour công khai" của plan PCAR-104; NFR8). */
@Service
public class PublicTourService {

  /** Tên tham số của request, {@code field} của lỗi kiểm dữ liệu. */
  static final String LOCALE_PARAMETER = "locale";

  private final PublicTourQueryRepository repository;

  public PublicTourService(PublicTourQueryRepository repository) {
    this.repository = repository;
  }

  /**
   * Danh sách tour hiện ở ngôn ngữ {@code locale}. REPEATABLE READ: các truy vấn thấy cùng một bản
   * dữ liệu, nên không tour nào ra mà thiếu giá vì admin vừa lưu giữa hai truy vấn.
   *
   * @param locale mã của {@code app.locales}, như {@code en}; có thể {@code null}
   * @throws BadRequestException {@code VALIDATION_FAILED} khi {@code locale} thiếu hay không có
   *     trong {@code app.locales}
   */
  @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
  public PublicTourListResponse list(String locale) {
    if (locale == null || !repository.localeExists(locale)) {
      throw unknownLocale(locale);
    }
    return new PublicTourListResponse(
        locale,
        repository.vndPerUsd().orElse(null),
        repository.localesWithTours(),
        repository.visibleTours(locale));
  }

  /** 400 {@code VALIDATION_FAILED} với một mục {@code errors[]} cho {@code locale}. */
  private static BadRequestException unknownLocale(String locale) {
    // Cùng hình với lỗi Bean Validation của GlobalExceptionHandler; LinkedHashMap nhận null.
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
