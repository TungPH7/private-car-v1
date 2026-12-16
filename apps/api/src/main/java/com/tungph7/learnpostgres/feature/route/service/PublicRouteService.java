package com.tungph7.learnpostgres.feature.route.service;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

import com.tungph7.learnpostgres.common.error.BadRequestException;
import com.tungph7.learnpostgres.common.error.ErrorCode;
import com.tungph7.learnpostgres.feature.route.dto.PublicRouteListResponse;
import com.tungph7.learnpostgres.feature.route.repository.PublicRouteQueryRepository;

/** Tuyến công khai, không cần token (API Contract "Tuyến công khai" của plan PCAR-52; NFR9). */
@Service
public class PublicRouteService {

  /** Tên tham số của request, {@code field} của lỗi kiểm dữ liệu. */
  static final String LOCALE_PARAMETER = "locale";

  private final PublicRouteQueryRepository repository;

  public PublicRouteService(PublicRouteQueryRepository repository) {
    this.repository = repository;
  }

  /**
   * Danh sách tuyến hiện ở ngôn ngữ {@code locale}. REPEATABLE READ: các truy vấn thấy cùng một bản
   * dữ liệu, nên không tuyến nào ra mà thiếu giá vì admin vừa lưu giữa hai truy vấn.
   *
   * @param locale mã của {@code app.locales}, như {@code en}; có thể {@code null}
   * @throws BadRequestException {@code VALIDATION_FAILED} khi {@code locale} thiếu hay không có
   *     trong {@code app.locales}
   */
  @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
  public PublicRouteListResponse list(String locale) {
    if (locale == null || !repository.localeExists(locale)) {
      throw unknownLocale(locale);
    }
    return new PublicRouteListResponse(
        locale,
        repository.vndPerUsd().orElse(null),
        repository.localesWithRoutes(),
        repository.visibleRoutes(locale));
  }

  /** Cùng hình {@code errors[]} với lỗi Bean Validation của {@code GlobalExceptionHandler}. */
  private static BadRequestException unknownLocale(String locale) {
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
