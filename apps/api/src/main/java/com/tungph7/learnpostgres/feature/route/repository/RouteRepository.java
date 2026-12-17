package com.tungph7.learnpostgres.feature.route.repository;

import java.util.Optional;
import java.util.UUID;

import jakarta.persistence.LockModeType;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import com.tungph7.learnpostgres.feature.route.domain.Route;

/**
 * Ghi tuyến bằng JPA (mục "Code của api" của plan PCAR-52); đọc ở {@link
 * AdminRouteQueryRepository}.
 */
@Repository
public interface RouteRepository extends JpaRepository<Route, UUID> {

  /**
   * Tuyến {@code id}, khóa dòng tới hết transaction ({@code SELECT … FOR UPDATE}): hai lần lưu cùng
   * một tuyến chạy lần lượt, nên lần sau so {@code version} với bản mà lần trước đã lưu, và không
   * cùng gắn hay cho thôi dùng ảnh bìa của nó.
   */
  @Lock(LockModeType.PESSIMISTIC_WRITE)
  @Query("SELECT r FROM Route r WHERE r.id = :id")
  Optional<Route> findForUpdate(@Param("id") UUID id);
}
