package com.tungph7.learnpostgres.feature.hourlyhire.repository;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Types;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcOperations;
import org.springframework.jdbc.core.namedparam.SqlParameterSource;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import com.tungph7.learnpostgres.feature.hourlyhire.domain.HourlyPackageContent;
import com.tungph7.learnpostgres.feature.hourlyhire.domain.HourlyPackageContent.Price;

/**
 * Bảng gói thuê theo giờ của admin (V23): dòng duy nhất ({@code id = 1}) của {@code
 * app.hourly_package_set}, và việc thay mọi gói cùng giá của chúng. SQL thẳng, không qua entity
 * (mục "Code của api" của plan PCAR-104). Các gói đọc bằng {@link HourlyPackageQueryRepository}.
 */
@Repository
public class HourlyPackageRepository {

  private final JdbcClient jdbc;
  private final NamedParameterJdbcOperations batch;

  public HourlyPackageRepository(JdbcClient jdbc, NamedParameterJdbcOperations batch) {
    this.jdbc = jdbc;
    this.batch = batch;
  }

  /**
   * Bảng gói như một khối.
   *
   * @param updatedAt lúc lưu gần nhất; {@code null} khi chưa lưu lần nào
   */
  public record SetVersion(long version, Instant updatedAt) {}

  /** {@code version} đang lưu, và lúc lưu gần nhất. */
  public SetVersion version() {
    return jdbc.sql("SELECT version, updated_at FROM app.hourly_package_set WHERE id = 1")
        .query(HourlyPackageRepository::setVersion)
        .single();
  }

  /**
   * Tăng {@code version} khi nó còn đúng số mà form đã đọc. Khóa dòng đó tới hết transaction, nên
   * hai lần lưu cùng lúc chạy lần lượt, và lần sau thấy {@code version} của lần trước. {@code
   * updated_at} do trigger {@code app.set_updated_at()} đặt.
   *
   * @param version {@code version} mà form đã đọc
   * @param updatedBy tài khoản lưu
   * @return {@code version} mới; rỗng khi {@code version} đã đổi, và khi đó không gì được ghi
   */
  public Optional<SetVersion> bumpVersion(long version, String updatedBy) {
    return jdbc.sql(
            """
            UPDATE app.hourly_package_set
            SET version = version + 1, updated_by = :updatedBy
            WHERE id = 1 AND version = :version
            RETURNING version, updated_at
            """)
        .param("updatedBy", updatedBy)
        .param("version", version)
        .query(HourlyPackageRepository::setVersion)
        .optional();
  }

  /**
   * Xóa mọi gói, giá của chúng đi theo {@code ON DELETE CASCADE}, rồi thêm {@code packages} với
   * {@code position} từ 1. Gọi sau {@link #bumpVersion} trong cùng transaction.
   *
   * @param savedBy tài khoản lưu
   */
  public void replaceAll(List<HourlyPackageContent> packages, String savedBy) {
    jdbc.sql("DELETE FROM app.hourly_packages").update();
    List<SqlParameterSource> packageRows = new ArrayList<>();
    List<SqlParameterSource> priceRows = new ArrayList<>();
    for (int i = 0; i < packages.size(); i++) {
      HourlyPackageContent one = packages.get(i);
      int position = i + 1;
      packageRows.add(
          new MapSqlParameterSource("position", position)
              .addValue("hours", one.hours())
              .addValue("kmLimit", one.kmLimit())
              .addValue("savedBy", savedBy));
      for (Price price : one.prices()) {
        priceRows.add(
            new MapSqlParameterSource("position", position)
                .addValue("vehicleType", price.vehicleType())
                .addValue("vnd", price.vnd())
                .addValue("extraHourVnd", price.extraHourVnd(), Types.INTEGER)
                .addValue("extraKmVnd", price.extraKmVnd(), Types.INTEGER));
      }
    }
    batch.batchUpdate(
        """
        INSERT INTO app.hourly_packages (position, hours, km_limit, created_by, updated_by)
        VALUES (:position, :hours, :kmLimit, :savedBy, :savedBy)
        """,
        packageRows.toArray(SqlParameterSource[]::new));
    batch.batchUpdate(
        """
        INSERT INTO app.hourly_package_prices
            (package_id, vehicle_type, price_vnd, extra_hour_vnd, extra_km_vnd)
        SELECT id, :vehicleType, :vnd, :extraHourVnd, :extraKmVnd
        FROM app.hourly_packages
        WHERE position = :position
        """,
        priceRows.toArray(SqlParameterSource[]::new));
  }

  /** Mã của {@code app.vehicle_types}, theo {@code position}. */
  public List<String> vehicleTypes() {
    return jdbc.sql("SELECT code FROM app.vehicle_types ORDER BY position")
        .query(String.class)
        .list();
  }

  private static SetVersion setVersion(ResultSet rs, int rowNum) throws SQLException {
    OffsetDateTime updatedAt = rs.getObject("updated_at", OffsetDateTime.class);
    return new SetVersion(rs.getLong("version"), updatedAt == null ? null : updatedAt.toInstant());
  }
}
