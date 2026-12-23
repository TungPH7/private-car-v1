package com.tungph7.learnpostgres.feature.tour.service;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

import com.tungph7.learnpostgres.feature.tour.dto.AdminTourListResponse;
import com.tungph7.learnpostgres.feature.tour.repository.AdminTourQueryRepository;

/**
 * Tour của admin (API Contract "Tour của admin" của plan PCAR-104; AC14, AC18, NFR9): danh sách.
 * {@code SecurityConfig} đòi quyền {@code tour:manage}.
 */
@Service
public class AdminTourService {

  private final AdminTourQueryRepository repository;

  public AdminTourService(AdminTourQueryRepository repository) {
    this.repository = repository;
  }

  /**
   * Mọi tour theo {@code position}, kể cả tour Ẩn. REPEATABLE READ: các truy vấn thấy cùng một bản
   * dữ liệu, nên giá và bản Đã đăng khớp với tour dù admin khác vừa lưu giữa hai truy vấn.
   */
  @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
  public AdminTourListResponse list() {
    return new AdminTourListResponse(repository.toursByPosition());
  }
}
