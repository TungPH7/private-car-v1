package com.tungph7.learnpostgres.feature.fleet;

import static org.assertj.core.api.Assertions.assertThat;

import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.SQLException;
import java.sql.Statement;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.function.Consumer;

import org.flywaydb.core.Flyway;
import org.flywaydb.core.api.output.MigrateResult;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.jdbc.datasource.DriverManagerDataSource;

import com.tungph7.learnpostgres.AbstractContainerBaseTest;

/**
 * V28 (PCAR-178; NFR11 của PCAR-154) chạy được trên DB trống và trên DB của bản trước đang có
 * tuyến; chỉ thêm; truy vấn loại xe của bản api trước trả đúng như trước.
 *
 * <p>Mỗi test tạo một database riêng trong container dùng chung, chạy Flyway với cấu hình như
 * {@code application.yml}, rồi xóa database đó. DB mà các test Spring dùng không bị đụng tới.
 */
class FleetSchemaMigrationTest extends AbstractContainerBaseTest {

  /** Bản ngay trước V28. Dấu ? của Flyway: V27 của PCAR-152 có thể chưa vào nhánh này. */
  private static final String BEFORE = "27?";

  private static final String FLEET = "28";

  /** Các bảng mà V28 tạo, và lịch sử của Flyway; mọi bảng khác chỉ được có thêm. */
  private static final String NEW_TABLES =
      "'vehicle_type_translations', 'driver_photos', 'drivers', 'driver_translations',"
          + " 'flyway_schema_history'";

  /** Cột, ràng buộc, index, trigger và hàm, trừ các bảng mới. */
  private static final String SCHEMA =
      """
      SELECT 'column ' || table_name || '.' || column_name || ' ' || data_type || ' '
             || is_nullable || ' ' || coalesce(column_default, '')
      FROM information_schema.columns
      WHERE table_schema = 'app' AND table_name NOT IN (%1$s)
      UNION ALL
      SELECT 'constraint ' || t.relname || ' ' || c.conname || ' ' || pg_get_constraintdef(c.oid)
      FROM pg_constraint c
      JOIN pg_class t ON t.oid = c.conrelid
      WHERE c.connamespace = 'app'::regnamespace AND t.relname NOT IN (%1$s)
      UNION ALL
      SELECT 'index ' || indexdef
      FROM pg_indexes
      WHERE schemaname = 'app' AND tablename NOT IN (%1$s)
      UNION ALL
      SELECT 'trigger ' || c.relname || ' ' || t.tgname
      FROM pg_trigger t
      JOIN pg_class c ON c.oid = t.tgrelid
      WHERE c.relnamespace = 'app'::regnamespace AND NOT t.tgisinternal
        AND c.relname NOT IN (%1$s)
      UNION ALL
      SELECT 'function ' || p.oid::regprocedure::text || ' ' || md5(pg_get_functiondef(p.oid))
      FROM pg_proc p
      WHERE p.pronamespace = 'app'::regnamespace AND p.prokind = 'f'
      ORDER BY 1
      """
          .formatted(NEW_TABLES);

  private static final String PERMISSIONS =
      """
      SELECT p.code || ' ' || p.module || ' ' || p.http_method || ' ' || p.path || ' '
             || coalesce(rp.role_code, '-')
      FROM app.permissions p
      LEFT JOIN app.role_permissions rp ON rp.permission_code = p.code
      ORDER BY 1
      """;

  /** Mọi dòng của tuyến, giá, ảnh và địa điểm: V28 không đổi dòng nào. */
  private static final String ROUTE_ROWS =
      """
      SELECT 'image ' || i::text FROM app.images i
      UNION ALL SELECT 'place ' || p::text FROM app.places p
      UNION ALL SELECT 'route ' || r::text FROM app.routes r
      UNION ALL SELECT 'price ' || p::text FROM app.route_prices p
      ORDER BY 1
      """;

  /** Truy vấn mã loại xe của bản trước, nguyên văn ({@code AdminRouteQueryRepository}). */
  private static final String VEHICLE_TYPES_OF_THE_PREVIOUS_RELEASE =
      "SELECT code FROM app.vehicle_types ORDER BY position";

  /** Truy vấn giá của trang tuyến ở bản trước ({@code PublicRouteQueryRepository}). */
  private static final String PRICES_OF_THE_PREVIOUS_RELEASE =
      """
      SELECT p.vehicle_type || ' ' || p.price_vnd || ' ' || v.seats
      FROM app.route_prices p
      JOIN app.vehicle_types v ON v.code = p.vehicle_type
      ORDER BY p.route_id, v.position
      """;

  private static Flyway flyway(String database, String target) {
    return Flyway.configure()
        .configuration(Map.of("flyway.postgresql.transactional.lock", "false"))
        .dataSource(url(database), POSTGRES.getUsername(), POSTGRES.getPassword())
        .schemas("app")
        .defaultSchema("app")
        .table("flyway_schema_history")
        .validateMigrationNaming(true)
        .locations("classpath:db/migration")
        .target(target)
        .load();
  }

  private static String url(String database) {
    return "jdbc:postgresql://%s:%d/%s?stringtype=unspecified"
        .formatted(POSTGRES.getHost(), POSTGRES.getMappedPort(5432), database);
  }

  private static void admin(String sql) throws SQLException {
    try (Connection c =
            DriverManager.getConnection(
                POSTGRES.getJdbcUrl(), POSTGRES.getUsername(), POSTGRES.getPassword());
        Statement s = c.createStatement()) {
      s.execute(sql);
    }
  }

  /** Tạo database mới, có extension và schema như {@code db/init/test-init.sql}, chạy rồi xóa. */
  private static void withFreshDatabase(Consumer<String> body) throws SQLException {
    String database = "migration_" + UUID.randomUUID().toString().replace("-", "");
    admin("CREATE DATABASE " + database);
    try {
      try (Connection c =
              DriverManager.getConnection(
                  url(database), POSTGRES.getUsername(), POSTGRES.getPassword());
          Statement s = c.createStatement()) {
        for (String extension : List.of("uuid-ossp", "pgcrypto", "citext", "pg_trgm")) {
          s.execute("CREATE EXTENSION IF NOT EXISTS \"" + extension + "\"");
        }
        s.execute("CREATE SCHEMA IF NOT EXISTS app");
      }
      body.accept(database);
    } finally {
      admin("DROP DATABASE IF EXISTS " + database + " WITH (FORCE)");
    }
  }

  private static JdbcClient jdbc(String database) {
    return JdbcClient.create(
        new DriverManagerDataSource(url(database), POSTGRES.getUsername(), POSTGRES.getPassword()));
  }

  private static List<String> strings(JdbcClient jdbc, String sql) {
    return jdbc.sql(sql).query(String.class).list();
  }

  /** Một tuyến có ảnh bìa và giá của hai loại xe, như trên Development. */
  private static void insertARouteWithPrices(JdbcClient jdbc) {
    UUID image =
        jdbc.sql(
                """
                INSERT INTO app.images (storage_key, content_type, width, height, byte_size,
                                        attached_at)
                VALUES (?, 'image/jpeg', 2048, 1365, 1000, now())
                RETURNING id
                """)
            .param("ab".repeat(16))
            .query(UUID.class)
            .single();
    String insertPlace = "INSERT INTO app.places (is_airport) VALUES (false) RETURNING id";
    UUID origin = jdbc.sql(insertPlace).query(UUID.class).single();
    UUID destination = jdbc.sql(insertPlace).query(UUID.class).single();
    UUID route =
        jdbc.sql(
                """
                INSERT INTO app.routes (origin_place_id, destination_place_id, distance_km,
                                        duration_minutes, is_visible, position, cover_image_id)
                VALUES (?, ?, 100, 150, true, 1, ?)
                RETURNING id
                """)
            .params(origin, destination, image)
            .query(UUID.class)
            .single();
    jdbc.sql(
            "INSERT INTO app.route_prices (route_id, vehicle_type, price_vnd)"
                + " VALUES (:route, 'seat-7', 1500000), (:route, 'seat-4', 1200000)")
        .param("route", route)
        .update();
  }

  @Test
  @DisplayName(
      "DB trống: V28 chạy; hai loại xe có số khách và chưa ai lưu, chưa có tài xế hay ảnh nào")
  void migratesAnEmptyDatabase() throws SQLException {
    withFreshDatabase(
        database -> {
          MigrateResult result = flyway(database, FLEET).migrate();

          assertThat(result.success).isTrue();
          assertThat(result.targetSchemaVersion).isEqualTo(FLEET);
          JdbcClient jdbc = jdbc(database);
          assertThat(
                  strings(
                      jdbc,
                      """
                      SELECT code || ' ' || seats || ' ' || passengers || ' ' || version
                      FROM app.vehicle_types
                      WHERE image_id IS NULL AND large_suitcases IS NULL AND small_bags IS NULL
                        AND amenities = '{}' AND saved_at IS NULL
                      ORDER BY position
                      """))
              .containsExactly("seat-4 4 3 0", "seat-7 7 6 0");
          assertThat(
                  jdbc.sql(
                          """
                          SELECT count(*) FROM app.vehicle_type_translations
                          UNION ALL SELECT count(*) FROM app.driver_photos
                          UNION ALL SELECT count(*) FROM app.drivers
                          UNION ALL SELECT count(*) FROM app.driver_translations
                          """)
                      .query(Long.class)
                      .list())
              .hasSize(4)
              .containsOnly(0L);
          assertThat(
                  strings(
                      jdbc,
                      "SELECT migration_name FROM app._app_migration_log"
                          + " WHERE migration_name LIKE 'V28\\_\\_%'"))
              .containsExactly("V28__create_fleet");
        });
  }

  @Test
  @DisplayName(
      "DB của bản trước có tuyến và giá: V28 chỉ thêm; dòng cũ giữ nguyên, và truy vấn loại xe của"
          + " bản api trước trả như trước")
  void migratesADatabaseWithRoutesWithoutTouchingWhatExists() throws SQLException {
    withFreshDatabase(
        database -> {
          assertThat(flyway(database, BEFORE).migrate().success).isTrue();
          JdbcClient jdbc = jdbc(database);
          insertARouteWithPrices(jdbc);
          List<String> schemaBefore = strings(jdbc, SCHEMA);
          List<String> permissionsBefore = strings(jdbc, PERMISSIONS);
          List<String> rowsBefore = strings(jdbc, ROUTE_ROWS);
          List<String> typesBefore = strings(jdbc, VEHICLE_TYPES_OF_THE_PREVIOUS_RELEASE);
          List<String> pricesBefore = strings(jdbc, PRICES_OF_THE_PREVIOUS_RELEASE);

          MigrateResult result = flyway(database, FLEET).migrate();

          assertThat(result.success).isTrue();
          assertThat(result.migrationsExecuted).isOne();
          assertThat(strings(jdbc, ROUTE_ROWS)).isEqualTo(rowsBefore).hasSize(6);
          assertThat(strings(jdbc, VEHICLE_TYPES_OF_THE_PREVIOUS_RELEASE))
              .isEqualTo(typesBefore)
              .containsExactly("seat-4", "seat-7");
          assertThat(strings(jdbc, PRICES_OF_THE_PREVIOUS_RELEASE))
              .isEqualTo(pricesBefore)
              .containsExactly("seat-4 1200000 4", "seat-7 1500000 7");

          List<String> schemaAfter = strings(jdbc, SCHEMA);
          assertThat(schemaAfter).containsAll(schemaBefore);
          assertThat(schemaAfter.stream().filter(line -> !schemaBefore.contains(line)))
              .as("what V28 adds outside its own tables")
              .allMatch(
                  line ->
                      line.startsWith("column vehicle_types.")
                          || line.startsWith("constraint vehicle_types ")
                          || line.equals("trigger vehicle_types trg_vehicle_types_set_updated_at")
                          || line.contains("has_distinct_items(text[]) "));

          List<String> permissionsAfter = strings(jdbc, PERMISSIONS);
          assertThat(permissionsAfter).containsAll(permissionsBefore);
          assertThat(permissionsAfter.stream().filter(line -> !permissionsBefore.contains(line)))
              .containsExactly("fleet:manage fleet PUT /api/v1/admin/drivers/{driverId} ADMIN");
        });
  }

  @Test
  @DisplayName("Bản api trước chạy trên lược đồ mới vẫn thêm được loại xe mà không biết cột mới")
  void thePreviousReleaseCanStillWriteAVehicleType() throws SQLException {
    withFreshDatabase(
        database -> {
          flyway(database, FLEET).migrate();
          JdbcClient jdbc = jdbc(database);

          jdbc.sql(
                  "INSERT INTO app.vehicle_types (code, seats, position)"
                      + " VALUES ('seat-16', 16, 3)")
              .update();

          assertThat(strings(jdbc, VEHICLE_TYPES_OF_THE_PREVIOUS_RELEASE))
              .containsExactly("seat-4", "seat-7", "seat-16");
        });
  }
}
