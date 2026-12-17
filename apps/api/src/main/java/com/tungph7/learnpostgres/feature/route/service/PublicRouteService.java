package com.tungph7.learnpostgres.feature.route.service;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.regex.Pattern;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

import com.tungph7.learnpostgres.common.error.BadRequestException;
import com.tungph7.learnpostgres.common.error.ErrorCode;
import com.tungph7.learnpostgres.common.error.NotFoundException;
import com.tungph7.learnpostgres.feature.route.dto.PublicRouteDetailResponse;
import com.tungph7.learnpostgres.feature.route.dto.PublicRouteListResponse;
import com.tungph7.learnpostgres.feature.route.repository.PublicRouteQueryRepository;

/** Tuyến công khai, không cần token (API Contract "Tuyến công khai" của plan PCAR-52; NFR9). */
@Service
public class PublicRouteService {

  /** Tên tham số của request, {@code field} của lỗi kiểm dữ liệu. */
  static final String LOCALE_PARAMETER = "locale";

  /** Tên biến đường dẫn của trang tuyến, {@code field} của lỗi kiểm dữ liệu. */
  static final String SLUG_PARAMETER = "slug";

  /** Định dạng slug của V22 ({@code ck_route_translations_slug_format}). */
  private static final Pattern SLUG_FORMAT = Pattern.compile("^[a-z0-9]+(-[a-z0-9]+)*$");

  /** Độ dài tối đa của slug, như cột {@code slug VARCHAR(100)} của V22. */
  static final int SLUG_MAX_LENGTH = 100;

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
    if (!knownLocale(locale)) {
      throw validationFailed(List.of(unknownLocale(locale)));
    }
    return new PublicRouteListResponse(
        locale,
        repository.vndPerUsd().orElse(null),
        repository.localesWithRoutes(),
        repository.visibleRoutes(locale));
  }

  /**
   * Tuyến mà {@code slug} chỉ tới ở ngôn ngữ {@code locale}, khi nó hiện ở ngôn ngữ đó. {@code
   * slug} là slug đang dùng hay một slug cũ (NFR18); response luôn mang slug đang dùng. Slug được
   * kiểm định dạng trước khi truy vấn tuyến (NFR9). REPEATABLE READ, như {@link #list}.
   *
   * @param locale mã của {@code app.locales}, như {@code en}; có thể {@code null}
   * @param slug đoạn cuối của {@code /{locale}/routes/{slug}}
   * @throws BadRequestException {@code VALIDATION_FAILED} khi slug sai định dạng hay quá {@value
   *     #SLUG_MAX_LENGTH} ký tự, hay {@code locale} thiếu hay không có trong {@code app.locales};
   *     {@code errors} có một mục cho mỗi tham số sai
   * @throws NotFoundException {@code RESOURCE_NOT_FOUND} khi không có slug đó ở ngôn ngữ này, tuyến
   *     Ẩn, bản dịch chưa Đã đăng, hay tuyến không có giá nào
   */
  @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
  public PublicRouteDetailResponse detail(String locale, String slug) {
    List<Map<String, Object>> errors = new ArrayList<>();
    if (!validSlug(slug)) {
      errors.add(
          error(
              SLUG_PARAMETER,
              slug,
              "must be lowercase letters and digits joined by"
                  + " single hyphens, at most "
                  + SLUG_MAX_LENGTH
                  + " characters"));
    }
    if (!knownLocale(locale)) {
      errors.add(unknownLocale(locale));
    }
    if (!errors.isEmpty()) {
      throw validationFailed(errors);
    }
    return repository
        .routeIdBySlug(locale, slug)
        .flatMap(id -> repository.visibleRoute(locale, id))
        .map(
            route ->
                new PublicRouteDetailResponse(locale, repository.vndPerUsd().orElse(null), route))
        .orElseThrow(
            () ->
                new NotFoundException(
                    ErrorCode.RESOURCE_NOT_FOUND, "No route with this slug in this language."));
  }

  private static boolean validSlug(String slug) {
    return slug.length() <= SLUG_MAX_LENGTH && SLUG_FORMAT.matcher(slug).matches();
  }

  private boolean knownLocale(String locale) {
    return locale != null && repository.localeExists(locale);
  }

  private static Map<String, Object> unknownLocale(String locale) {
    return error(LOCALE_PARAMETER, locale, "must be one of the languages of the site, such as en");
  }

  /** Một mục của {@code errors[]}, cùng hình với lỗi Bean Validation của GlobalExceptionHandler. */
  private static Map<String, Object> error(String field, Object rejectedValue, String message) {
    Map<String, Object> error = new LinkedHashMap<>();
    error.put("field", field);
    error.put("rejectedValue", rejectedValue);
    error.put("message", message);
    return error;
  }

  private static BadRequestException validationFailed(List<Map<String, Object>> errors) {
    var exception =
        new BadRequestException(
            ErrorCode.VALIDATION_FAILED, "Validation failed for " + errors.size() + " field(s).");
    exception.putProperty("errors", List.copyOf(errors));
    return exception;
  }
}
