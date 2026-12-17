package com.tungph7.learnpostgres.feature.place.repository;

import java.util.Optional;
import java.util.UUID;

import jakarta.persistence.LockModeType;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import com.tungph7.learnpostgres.feature.place.domain.Place;

/**
 * Ghi địa điểm bằng JPA (mục "Code của api" của plan PCAR-52); đọc ở {@link PlaceQueryRepository}.
 */
@Repository
public interface PlaceRepository extends JpaRepository<Place, UUID> {

  /**
   * Địa điểm {@code id}, khóa dòng tới hết transaction ({@code SELECT … FOR UPDATE}): hai lần lưu
   * cùng một địa điểm chạy lần lượt, nên lần sau so {@code version} với bản mà lần trước đã lưu, và
   * không cùng gắn hay cho thôi dùng ảnh của nó.
   */
  @Lock(LockModeType.PESSIMISTIC_WRITE)
  @Query("SELECT p FROM Place p WHERE p.id = :id")
  Optional<Place> findForUpdate(@Param("id") UUID id);
}
