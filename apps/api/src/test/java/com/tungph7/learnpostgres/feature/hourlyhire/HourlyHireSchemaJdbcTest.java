package com.tungph7.learnpostgres.feature.hourlyhire;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.jdbc.test.autoconfigure.AutoConfigureTestDatabase;
import org.springframework.boot.jdbc.test.autoconfigure.JdbcTest;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.simple.JdbcClient;

import com.tungph7.learnpostgres.AbstractContainerBaseTest;

/**
 * Lược đồ gói thuê theo giờ của V23 (PCAR-108; mục Database Changes của plan PCAR-104, ADR-0009):
 * dòng duy nhất của {@code app.hourly_package_set}, CHECK, khóa ngoại và quyền {@code
 * hourly-hire:manage}, trên Postgres thật. CHECK là lớp chặn thứ hai sau api (NFR9).
 *
 * <p>Mỗi test chạy trong transaction của {@code @JdbcTest} và rollback ở cuối; mỗi test chỉ có một
 * lệnh bị từ chối, và lần từ chối được so với tên ràng buộc.
 */
@JdbcTest
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
class HourlyHireSchemaJdbcTest extends AbstractContainerBaseTest {

  @Autowired JdbcClient jdbc;

  private UUID insertPackage(int position, int hours, int kmLimit) {
    return jdbc.sql(
            """
            INSERT INTO app.hourly_packages (position, hours, km_limit)
            VALUES (?, ?, ?)
            RETURNING id
            """)
        .params(position, hours, kmLimit)
        .query(UUID.class)
        .single();
  }

  private UUID insertPackage(int position) {
    return insertPackage(position, 4, 40);
  }

  private void insertPrice(UUID pkg, String vehicleType, Integer vnd, Integer hour, Integer km) {
    jdbc.sql(
            """
            INSERT INTO app.hourly_package_prices (package_id, vehicle_type, price_vnd,
                                                   extra_hour_vnd, extra_km_vnd)
            VALUES (?, ?, ?, ?, ?)
            """)
        .params(pkg, vehicleType, vnd, hour, km)
        .update();
  }

  private void assertRejectedBy(String constraint, Runnable statement) {
    assertThatThrownBy(statement::run)
        .isInstanceOf(DataIntegrityViolationException.class)
        .hasMessageContaining(constraint);
  }

  private long count(String sql, Object... params) {
    return jdbc.sql(sql).params(params).query(Long.class).single();
  }

  // ---- seed, quyền, cột ---------------------------------------------

  @Test
  @DisplayName("app.hourly_package_set có đúng một dòng: id 1, version 0, chưa lưu lần nào")
  void seedsOneEmptyPackageSet() {
    Map<String, Object> expected = new LinkedHashMap<>();
    expected.put("id", 1);
    expected.put("version", 0L);
    expected.put("updated_at", null);
    expected.put("updated_by", null);

    assertThat(
            jdbc.sql("SELECT id, version, updated_at, updated_by FROM app.hourly_package_set")
                .query()
                .listOfRows())
        .containsExactly(expected);
  }

  @Test
  @DisplayName("Dòng thứ hai của bảng gói, id khác 1, thì bị từ chối")
  void rejectsASecondPackageSetRow() {
    assertRejectedBy(
        "ck_hourly_package_set_single_row",
        () -> jdbc.sql("INSERT INTO app.hourly_package_set (id) VALUES (2)").update());
  }

  @Test
  @DisplayName("Lưu bảng gói: UPDATE theo version tăng version và đặt updated_at")
  void bumpsTheVersionOfThePackageSet() {
    int updated =
        jdbc.sql(
                "UPDATE app.hourly_package_set SET version = version + 1,"
                    + " updated_by = 'admin@example.test' WHERE id = 1 AND version = 0")
            .update();

    assertThat(updated).isOne();
    assertThat(
            count(
                "SELECT version FROM app.hourly_package_set"
                    + " WHERE updated_at IS NOT NULL AND updated_by = 'admin@example.test'"))
        .isOne();
    assertThat(
            jdbc.sql(
                    "UPDATE app.hourly_package_set SET version = version + 1"
                        + " WHERE id = 1 AND version = 0")
                .update())
        .isZero();
  }

  @Test
  @DisplayName("ADMIN có quyền hourly-hire:manage (module hourly-hire, PUT .../hourly-packages)")
  void grantsHourlyHireManageToAdmin() {
    assertThat(
            jdbc.sql(
                    """
                    SELECT p.code, p.module, p.http_method, p.path
                    FROM app.role_permissions rp
                    JOIN app.permissions p ON p.code = rp.permission_code
                    WHERE rp.role_code = 'ADMIN' AND p.code = 'hourly-hire:manage'
                    """)
                .query()
                .listOfRows())
        .containsExactly(
            Map.of(
                "code", "hourly-hire:manage",
                "module", "hourly-hire",
                "http_method", "PUT",
                "path", "/api/v1/admin/hourly-packages"));
  }

  @Test
  @DisplayName("Không gói hay giá nào nằm trong migration")
  void seedsNoPackage() {
    assertThat(count("SELECT count(*) FROM app.hourly_packages")).isZero();
    assertThat(count("SELECT count(*) FROM app.hourly_package_prices")).isZero();
  }

  @Test
  @DisplayName("hourly_packages có cột audit và trigger updated_at; id UUIDv7")
  void packagesHaveTheAuditColumns() {
    UUID pkg = insertPackage(1);

    assertThat(pkg.version()).isEqualTo(7);
    assertThat(
            jdbc.sql(
                    """
                    SELECT column_name || ' ' || data_type || ' ' || is_nullable
                    FROM information_schema.columns
                    WHERE table_schema = 'app' AND table_name = 'hourly_packages'
                      AND column_name IN ('created_at', 'created_by', 'updated_at', 'updated_by')
                    ORDER BY column_name
                    """)
                .query(String.class)
                .list())
        .containsExactly(
            "created_at timestamp with time zone NO",
            "created_by character varying NO",
            "updated_at timestamp with time zone NO",
            "updated_by character varying NO");
    assertThat(
            count(
                "SELECT count(*) FROM pg_trigger WHERE tgrelid = 'app.hourly_packages'::regclass"
                    + " AND tgname = 'trg_hourly_packages_set_updated_at'"))
        .isOne();
  }

  // ---- gói -----------------------------------------------------------

  @Test
  @DisplayName("Gói ở biên: vị trí 1 và 30, 1 và 24 giờ, 1 và 1.000 km ghi được")
  void acceptsTheBoundsOfAPackage() {
    insertPackage(1, 1, 1);
    insertPackage(30, 24, 1000);

    assertThat(count("SELECT count(*) FROM app.hourly_packages")).isEqualTo(2);
  }

  @ParameterizedTest
  @CsvSource({
    "0,  4,  40,   ck_hourly_packages_position_range",
    "31, 4,  40,   ck_hourly_packages_position_range",
    "1,  0,  40,   ck_hourly_packages_hours_range",
    "1,  25, 40,   ck_hourly_packages_hours_range",
    "1,  4,  0,    ck_hourly_packages_km_limit_range",
    "1,  4,  1001, ck_hourly_packages_km_limit_range",
  })
  @DisplayName("Vị trí ngoài 1–30, giờ ngoài 1–24 hay km ngoài 1–1.000 thì bị từ chối")
  void rejectsAPackageOutOfRange(int position, int hours, int kmLimit, String constraint) {
    assertRejectedBy(constraint, () -> insertPackage(position, hours, kmLimit));
  }

  @Test
  @DisplayName("Hai gói cùng vị trí thì bị từ chối")
  void rejectsTwoPackagesAtTheSamePosition() {
    insertPackage(1);

    assertRejectedBy("hourly_packages_position_unique", () -> insertPackage(1));
  }

  @Test
  @DisplayName("Xóa gói xóa luôn giá của nó")
  void deletingAPackageDeletesItsPrices() {
    UUID pkg = insertPackage(1);
    insertPrice(pkg, "seat-4", 900_000, 150_000, 10_000);
    insertPrice(pkg, "seat-7", 1_100_000, null, null);

    jdbc.sql("DELETE FROM app.hourly_packages WHERE id = ?").param(pkg).update();

    assertThat(count("SELECT count(*) FROM app.hourly_package_prices WHERE package_id = ?", pkg))
        .isZero();
  }

  // ---- giá -----------------------------------------------------------

  @Test
  @DisplayName("Giá trọn gói không có giá vượt ghi được; ba giá ở biên 1.000 và 100.000.000")
  void acceptsPricesWithAndWithoutExtras() {
    UUID pkg = insertPackage(1);

    insertPrice(pkg, "seat-4", 1_000, 1_000, 1_000);
    insertPrice(pkg, "seat-7", 100_000_000, null, null);

    assertThat(count("SELECT count(*) FROM app.hourly_package_prices WHERE package_id = ?", pkg))
        .isEqualTo(2);
  }

  @Test
  @DisplayName("Giá vượt mà không có giá trọn gói thì bị từ chối (price_vnd NOT NULL)")
  void rejectsExtrasWithoutAPackagePrice() {
    UUID pkg = insertPackage(1);

    assertThatThrownBy(() -> insertPrice(pkg, "seat-4", null, 150_000, 10_000))
        .isInstanceOf(DataIntegrityViolationException.class)
        .hasMessageContaining("\"price_vnd\"");
  }

  @ParameterizedTest
  @CsvSource({
    "price_vnd,      999",
    "price_vnd,      100000001",
    "extra_hour_vnd, 999",
    "extra_hour_vnd, 100000001",
    "extra_km_vnd,   0",
    "extra_km_vnd,   100000001",
  })
  @DisplayName("Giá trọn gói, giá mỗi giờ vượt hay mỗi km vượt ngoài 1.000–100.000.000 ₫: từ chối")
  void rejectsAPriceOutOfRange(String column, int value) {
    UUID pkg = insertPackage(1);
    Integer vnd = column.equals("price_vnd") ? value : 900_000;
    Integer hour = column.equals("extra_hour_vnd") ? value : null;
    Integer km = column.equals("extra_km_vnd") ? value : null;

    assertRejectedBy(
        "ck_hourly_package_prices_" + column + "_range",
        () -> insertPrice(pkg, "seat-4", vnd, hour, km));
  }

  @Test
  @DisplayName("Hai giá cùng loại xe của một gói thì bị từ chối")
  void rejectsTwoPricesOfOneVehicleType() {
    UUID pkg = insertPackage(1);
    insertPrice(pkg, "seat-4", 900_000, null, null);

    assertRejectedBy(
        "hourly_package_prices_pkey", () -> insertPrice(pkg, "seat-4", 950_000, null, null));
  }

  @ParameterizedTest
  @ValueSource(strings = {"seat-16", "bus"})
  @DisplayName("Giá của loại xe không có trong app.vehicle_types thì bị từ chối")
  void rejectsAPriceOfAnUnknownVehicleType(String vehicleType) {
    UUID pkg = insertPackage(1);

    assertRejectedBy(
        "fk_hourly_package_prices_vehicle_type",
        () -> insertPrice(pkg, vehicleType, 900_000, null, null));
  }

  @Test
  @DisplayName("Giá của gói không có thì bị từ chối")
  void rejectsAPriceOfAnUnknownPackage() {
    assertRejectedBy(
        "fk_hourly_package_prices_package",
        () -> insertPrice(UUID.randomUUID(), "seat-4", 900_000, null, null));
  }
}
