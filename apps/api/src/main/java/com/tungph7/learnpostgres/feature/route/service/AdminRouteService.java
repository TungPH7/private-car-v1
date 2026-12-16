package com.tungph7.learnpostgres.feature.route.service;

import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

import com.tungph7.learnpostgres.common.error.BadRequestException;
import com.tungph7.learnpostgres.common.error.ConflictException;
import com.tungph7.learnpostgres.common.error.ErrorCode;
import com.tungph7.learnpostgres.feature.route.dto.AdminRouteListResponse;
import com.tungph7.learnpostgres.feature.route.repository.AdminRouteQueryRepository;

/**
 * Tuyến của admin (API Contract "Tuyến của admin" của plan PCAR-52; AC39): danh sách mọi tuyến và
 * thứ tự của chúng trên web. {@code SecurityConfig} đòi quyền {@code route:manage}.
 */
@Service
public class AdminRouteService {

  /** Tên trường của body, {@code field} của lỗi kiểm dữ liệu. */
  static final String ROUTE_IDS_FIELD = "routeIds";

  private final AdminRouteQueryRepository repository;
  private final ApplicationEventPublisher events;

  public AdminRouteService(AdminRouteQueryRepository repository, ApplicationEventPublisher events) {
    this.repository = repository;
    this.events = events;
  }

  /**
   * Mọi tuyến theo {@code position}, kể cả tuyến Ẩn. REPEATABLE READ: các truy vấn thấy cùng một
   * bản dữ liệu, nên giá và bản Đã đăng khớp với tuyến dù admin khác vừa lưu giữa hai truy vấn.
   */
  @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
  public AdminRouteListResponse list() {
    return new AdminRouteListResponse(repository.routesByPosition());
  }

  /**
   * Lưu thứ tự mới của mọi tuyến trong một transaction.
   *
   * <p>Khóa mọi dòng của {@code app.routes} trước khi so, nên hai lần lưu cùng lúc chạy lần lượt.
   * Tập tuyến của body phải đúng tập trong DB; khác, như khi một tuyến vừa được thêm ở tab khác,
   * thì không gì đổi. Thứ tự mới thì lưu và báo {@link RoutesChanged}; thứ tự đang dùng thì không
   * ghi gì và không nhờ web làm mới.
   *
   * @param changedBy tài khoản của access token
   * @param routeIds mọi tuyến, mỗi tuyến một lần, theo thứ tự mới
   * @throws BadRequestException {@link ErrorCode#VALIDATION_FAILED} khi một tuyến có mặt hai lần
   * @throws ConflictException {@link ErrorCode#ROUTE_ORDER_STALE} khi tập tuyến khác tập trong DB
   */
  @Transactional
  public void reorder(UUID changedBy, List<UUID> routeIds) {
    rejectRepeatedRoutes(routeIds);
    List<UUID> current = repository.lockRouteIds();
    if (!Set.copyOf(current).equals(Set.copyOf(routeIds))) {
      throw new ConflictException(
          ErrorCode.ROUTE_ORDER_STALE,
          "The routes of the order differ from the saved routes: reload the list and try again.");
    }
    if (current.equals(routeIds)) {
      return;
    }
    repository.reorder(routeIds, changedBy.toString());
    events.publishEvent(new RoutesChanged());
  }

  /** Cùng hình {@code errors[]} với lỗi Bean Validation của {@code GlobalExceptionHandler}. */
  private static void rejectRepeatedRoutes(List<UUID> routeIds) {
    Set<UUID> seen = new HashSet<>();
    for (UUID id : routeIds) {
      if (!seen.add(id)) {
        Map<String, Object> error = new LinkedHashMap<>();
        error.put("field", ROUTE_IDS_FIELD);
        error.put("rejectedValue", id.toString());
        error.put("message", "must list each route once");
        var exception =
            new BadRequestException(
                ErrorCode.VALIDATION_FAILED, "Validation failed for 1 field(s).");
        exception.putProperty("errors", List.of(error));
        throw exception;
      }
    }
  }
}
