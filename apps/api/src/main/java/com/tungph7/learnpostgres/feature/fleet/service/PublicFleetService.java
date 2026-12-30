package com.tungph7.learnpostgres.feature.fleet.service;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.tungph7.learnpostgres.common.error.BadRequestException;
import com.tungph7.learnpostgres.common.error.ErrorCode;
import com.tungph7.learnpostgres.feature.fleet.dto.DriverListResponse;
import com.tungph7.learnpostgres.feature.fleet.dto.VehicleTypeListResponse;
import com.tungph7.learnpostgres.feature.fleet.repository.PublicDriverRepository;
import com.tungph7.learnpostgres.feature.fleet.repository.PublicVehicleTypeRepository;

/**
 * Loại xe và tài xế công khai, không cần token (API Contract "Loại xe công khai" và "Tài xế công
 * khai" của plan PCAR-154).
 */
@Service
public class PublicFleetService {

  /** Tên tham số của request, {@code field} của lỗi kiểm dữ liệu. */
  static final String LOCALE_PARAMETER = "locale";

  private final PublicVehicleTypeRepository vehicleTypes;
  private final PublicDriverRepository drivers;

  public PublicFleetService(
      PublicVehicleTypeRepository vehicleTypes, PublicDriverRepository drivers) {
    this.vehicleTypes = vehicleTypes;
    this.drivers = drivers;
  }

  /**
   * Các loại xe ở ngôn ngữ {@code locale}; loại xe chưa có mẫu xe ở đó thì là bản tiếng Anh.
   *
   * @param locale mã của {@code app.locales}, như {@code en}; có thể {@code null}
   * @throws BadRequestException {@code VALIDATION_FAILED} khi {@code locale} thiếu hay không có
   *     trong {@code app.locales}
   */
  @Transactional(readOnly = true)
  public VehicleTypeListResponse vehicleTypes(String locale) {
    requireKnownLocale(locale);
    return new VehicleTypeListResponse(locale, vehicleTypes.vehicleTypes(locale));
  }

  /**
   * Các tài xế đang hiện và còn đồng ý ở ngôn ngữ {@code locale}; chữ nào chưa có ở đó thì là bản
   * tiếng Anh. Danh sách trống khi không ai hiện (AC8).
   *
   * @param locale mã của {@code app.locales}, như {@code en}; có thể {@code null}
   * @throws BadRequestException {@code VALIDATION_FAILED} khi {@code locale} thiếu hay không có
   *     trong {@code app.locales}
   */
  @Transactional(readOnly = true)
  public DriverListResponse drivers(String locale) {
    requireKnownLocale(locale);
    return new DriverListResponse(locale, drivers.visibleDrivers(locale));
  }

  private void requireKnownLocale(String locale) {
    if (locale == null || !vehicleTypes.localeExists(locale)) {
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
