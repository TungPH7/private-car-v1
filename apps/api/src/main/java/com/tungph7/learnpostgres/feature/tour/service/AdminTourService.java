package com.tungph7.learnpostgres.feature.tour.service;

import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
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
import com.tungph7.learnpostgres.feature.route.service.RoutesChanged;
import com.tungph7.learnpostgres.feature.tour.dto.AdminTourListResponse;
import com.tungph7.learnpostgres.feature.tour.repository.AdminTourQueryRepository;

/**
 * Tour của admin (API Contract "Tour của admin" của plan PCAR-104; AC14, AC18, NFR9): danh sách và
 * thứ tự trên web. {@code SecurityConfig} đòi quyền {@code tour:manage}.
 *
 * <p>Log ghi tài khoản, hành động và id, không ghi chữ.
 */
@Service
public class AdminTourService {

  private static final Logger log = LoggerFactory.getLogger(AdminTourService.class);

  /** Tên trường của body, {@code field} của lỗi kiểm dữ liệu. */
  private static final String TOUR_IDS_FIELD = "tourIds";

  private final AdminTourQueryRepository repository;
  private final ApplicationEventPublisher events;

  public AdminTourService(AdminTourQueryRepository repository, ApplicationEventPublisher events) {
    this.repository = repository;
    this.events = events;
  }

  /**
   * Mọi tour theo {@code position}, kể cả tour Ẩn. REPEATABLE READ: các truy vấn thấy cùng một bản
   * dữ liệu, nên giá và bản Đã đăng khớp với tour dù admin khác vừa lưu giữa hai truy vấn.
   */
  @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
  public AdminTourListResponse list() {
    return new AdminTourListResponse(repository.toursByPosition());
  }

  /**
   * Lưu thứ tự mới của mọi tour trong một transaction, rồi báo {@link RoutesChanged}: web làm mới
   * tag {@code routes} sau khi commit (NFR2).
   *
   * <p>Khóa mọi dòng của {@code app.tours} trước khi so, nên hai lần lưu cùng lúc chạy lần lượt.
   * Tập tour của body phải đúng tập trong DB; khác, như khi một tour vừa được thêm ở tab khác, thì
   * không gì đổi. Thứ tự đang dùng thì không ghi gì và không nhờ web làm mới.
   *
   * @param changedBy tài khoản của access token
   * @param tourIds mọi tour, mỗi tour một lần, theo thứ tự mới
   * @throws BadRequestException {@link ErrorCode#VALIDATION_FAILED} khi một tour có mặt hai lần
   * @throws ConflictException {@link ErrorCode#TOUR_ORDER_STALE} khi tập tour khác tập trong DB
   */
  @Transactional
  public void reorder(UUID changedBy, List<UUID> tourIds) {
    rejectRepeatedTours(tourIds);
    List<UUID> current = repository.lockTourIds();
    if (!Set.copyOf(current).equals(Set.copyOf(tourIds))) {
      throw new ConflictException(
          ErrorCode.TOUR_ORDER_STALE,
          "The tours of the order differ from the saved tours: reload the list and try again.");
    }
    if (current.equals(tourIds)) {
      return;
    }
    repository.reorder(tourIds, changedBy.toString());
    events.publishEvent(new RoutesChanged());
    log.info("Tour order changed by {}: {}", changedBy, tourIds);
  }

  /** Cùng hình {@code errors[]} với lỗi Bean Validation của {@code GlobalExceptionHandler}. */
  private static void rejectRepeatedTours(List<UUID> tourIds) {
    Set<UUID> seen = new HashSet<>();
    for (UUID id : tourIds) {
      if (!seen.add(id)) {
        Map<String, Object> error = new LinkedHashMap<>();
        error.put("field", TOUR_IDS_FIELD);
        error.put("rejectedValue", id.toString());
        error.put("message", "must list each tour once");
        var exception =
            new BadRequestException(
                ErrorCode.VALIDATION_FAILED, "Validation failed for 1 field(s).");
        exception.putProperty("errors", List.of(error));
        throw exception;
      }
    }
  }
}
