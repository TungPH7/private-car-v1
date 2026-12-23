package com.tungph7.learnpostgres.feature.tour.repository;

import java.util.Optional;
import java.util.UUID;

import jakarta.persistence.LockModeType;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import com.tungph7.learnpostgres.feature.tour.domain.Tour;

/**
 * Ghi tour bằng JPA (mục "Code của api" của plan PCAR-104); đọc ở {@link AdminTourQueryRepository}.
 */
@Repository
public interface TourRepository extends JpaRepository<Tour, UUID> {

  /**
   * Tour {@code id}, khóa dòng tới hết transaction ({@code SELECT … FOR UPDATE}): hai lần lưu cùng
   * một tour chạy lần lượt, nên lần sau so {@code version} với bản mà lần trước đã lưu.
   */
  @Lock(LockModeType.PESSIMISTIC_WRITE)
  @Query("SELECT t FROM Tour t WHERE t.id = :id")
  Optional<Tour> findForUpdate(@Param("id") UUID id);
}
