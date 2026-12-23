package com.tungph7.learnpostgres.feature.hourlyhire.repository;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.stream.Collectors;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import com.tungph7.learnpostgres.feature.hourlyhire.dto.HourlyPackagesResponse.HourlyPackage;
import com.tungph7.learnpostgres.feature.hourlyhire.dto.HourlyPackagesResponse.HourlyPackagePrice;

/**
 * Đọc công khai của gói thuê theo giờ (V23) bằng SQL, theo mẫu {@code PublicRouteQueryRepository}:
 * trả record DTO của API Contract "Gói thuê theo giờ công khai" của plan PCAR-104. Không đọc trường
 * nào của admin: {@code version}, cột audit.
 */
@Repository
public class HourlyPackageQueryRepository {

  private final JdbcClient jdbc;

  public HourlyPackageQueryRepository(JdbcClient jdbc) {
    this.jdbc = jdbc;
  }

  /** Số đồng cho 1 USD; trống khi admin chưa đặt tỷ giá. */
  public Optional<Integer> vndPerUsd() {
    return jdbc.sql(
            """
            SELECT vnd_per_usd
            FROM app.usd_exchange_rate
            WHERE id = 1 AND vnd_per_usd IS NOT NULL
            """)
        .query(Integer.class)
        .optional();
  }

  /**
   * Gói theo {@code position} của gói, giá của mỗi gói theo {@code position} của loại xe. Gói không
   * có giá nào thì không ra: DB không chặn nó, còn hợp đồng hứa mỗi gói có ít nhất một giá.
   *
   * <p>Gói và giá đọc bằng một câu: admin lưu là xóa mọi gói rồi thêm lại, nên hai câu có thể thấy
   * gói của lần lưu trước với giá của lần sau.
   */
  public List<HourlyPackage> packages() {
    Map<UUID, List<PriceRow>> rows =
        jdbc
            .sql(
                """
                SELECT k.id, k.hours, k.km_limit,
                       p.vehicle_type, p.price_vnd, p.extra_hour_vnd, p.extra_km_vnd
                FROM app.hourly_packages k
                JOIN app.hourly_package_prices p ON p.package_id = k.id
                JOIN app.vehicle_types v ON v.code = p.vehicle_type
                ORDER BY k.position, v.position
                """)
            .query(HourlyPackageQueryRepository::priceRow)
            .list()
            .stream()
            // LinkedHashMap giữ thứ tự của câu SQL.
            .collect(Collectors.groupingBy(PriceRow::id, LinkedHashMap::new, Collectors.toList()));
    return rows.values().stream().map(HourlyPackageQueryRepository::toPackage).toList();
  }

  private static HourlyPackage toPackage(List<PriceRow> rows) {
    PriceRow first = rows.getFirst();
    return new HourlyPackage(
        first.id(), first.hours(), first.kmLimit(), rows.stream().map(PriceRow::price).toList());
  }

  private static PriceRow priceRow(ResultSet rs, int rowNum) throws SQLException {
    return new PriceRow(
        rs.getObject("id", UUID.class),
        rs.getInt("hours"),
        rs.getInt("km_limit"),
        new HourlyPackagePrice(
            rs.getString("vehicle_type"),
            rs.getInt("price_vnd"),
            rs.getObject("extra_hour_vnd", Integer.class),
            rs.getObject("extra_km_vnd", Integer.class)));
  }

  /** Một dòng của truy vấn: một giá, cùng các cột của gói nó thuộc về. */
  private record PriceRow(UUID id, int hours, int kmLimit, HourlyPackagePrice price) {}
}
