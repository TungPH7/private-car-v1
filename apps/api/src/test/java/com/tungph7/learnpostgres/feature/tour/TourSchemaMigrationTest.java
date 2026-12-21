package com.tungph7.learnpostgres.feature.tour;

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
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.jdbc.datasource.DriverManagerDataSource;

import com.tungph7.learnpostgres.AbstractContainerBaseTest;

/**
 * V23 (PCAR-108; NFR13, NFR14 của PCAR-104, ADR-0009) chạy được trên DB trống và trên DB đang ở V22
 * có dữ liệu, và chỉ tạo bảng, thêm dòng: cột, ràng buộc, index, quyền và dòng có sẵn giữ nguyên.
 *
 * <p>Mỗi test tạo một database riêng trong container dùng chung, chạy Flyway với cấu hình như
 * {@code application.yml}, rồi xóa database đó. DB mà các test Spring dùng không bị đụng tới.
 */
class TourSchemaMigrationTest extends AbstractContainerBaseTest {

  private static final String MIGRATIONS = "classpath:db/migration";

  /** Các bảng mà V23 tạo; mọi bảng khác phải giữ nguyên khi V23 chạy. */
  private static final String NEW_TABLES =
      "'tours', 'tour_prices', 'tour_translations', 'tour_slug_redirects',"
          + " 'tour_itinerary_items', 'tour_itinerary_texts', 'hourly_packages',"
          + " 'hourly_package_prices', 'hourly_package_set', 'flyway_schema_history'";

  /** Cột, ràng buộc và index của mọi bảng có trước V23, để so trước và sau khi V23 chạy. */
  private static final String EXISTING_SCHEMA =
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

  private static final String EXISTING_PERMISSIONS =
      """
      SELECT p.code || ' ' || p.module || ' ' || p.http_method || ' ' || p.path
             || ' ' || coalesce(rp.role_code, '-')
      FROM app.permissions p
      LEFT JOIN app.role_permissions rp ON rp.permission_code = p.code
      WHERE p.code NOT IN ('tour:manage', 'hourly-hire:manage')
      ORDER BY 1
      """;

  /** Dòng có sẵn của các bảng mà Epic dùng lại, để chắc V23 không đổi dòng nào. */
  private static final String EXISTING_ROWS =
      """
      SELECT 'locale ' || code || ' ' || language_tag || ' ' || position FROM app.locales
      UNION ALL
      SELECT 'vehicle ' || code || ' ' || seats || ' ' || position FROM app.vehicle_types
      UNION ALL
      SELECT 'rate ' || id || ' ' || coalesce(vnd_per_usd::text, '-') || ' ' || version
      FROM app.usd_exchange_rate
      UNION ALL
      SELECT 'image ' || id || ' ' || storage_key || ' ' || version FROM app.images
      UNION ALL
      SELECT 'place ' || id || ' ' || is_airport || ' ' || version FROM app.places
      UNION ALL
      SELECT 'route ' || id || ' ' || origin_place_id || ' ' || destination_place_id || ' '
             || is_visible || ' ' || position || ' ' || version
      FROM app.routes
      UNION ALL
      SELECT 'price ' || route_id || ' ' || vehicle_type || ' ' || price_vnd FROM app.route_prices
      UNION ALL
      SELECT 'translation ' || route_id || ' ' || locale || ' ' || status || ' '
             || coalesce(slug, '-')
      FROM app.route_translations
      ORDER BY 1
      """;

  private static Flyway flyway(String database, String target) {
    return Flyway.configure()
        .configuration(Map.of("flyway.postgresql.transactional.lock", "false"))
        .dataSource(url(database), POSTGRES.getUsername(), POSTGRES.getPassword())
        .schemas("app")
        .defaultSchema("app")
        .table("flyway_schema_history")
        .validateMigrationNaming(true)
        .locations(MIGRATIONS)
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

  private static List<String> adminPermissions(JdbcClient jdbc) {
    return jdbc.sql(
            "SELECT permission_code FROM app.role_permissions"
                + " WHERE role_code = 'ADMIN' ORDER BY permission_code")
        .query(String.class)
        .list();
  }

  private static List<Long> countsOfTheNewTables(JdbcClient jdbc) {
    return jdbc.sql(
            """
            SELECT count(*) FROM app.tours
            UNION ALL SELECT count(*) FROM app.tour_prices
            UNION ALL SELECT count(*) FROM app.tour_translations
            UNION ALL SELECT count(*) FROM app.tour_slug_redirects
            UNION ALL SELECT count(*) FROM app.tour_itinerary_items
            UNION ALL SELECT count(*) FROM app.tour_itinerary_texts
            UNION ALL SELECT count(*) FROM app.hourly_packages
            UNION ALL SELECT count(*) FROM app.hourly_package_prices
            """)
        .query(Long.class)
        .list();
  }

  @Test
  @DisplayName(
      "DB trống: mọi migration tới V23 chạy; một dòng bảng gói, 2 quyền mới, không tour hay gói")
  void migratesAnEmptyDatabase() throws SQLException {
    withFreshDatabase(
        database -> {
          var result = flyway(database, "23").migrate();

          assertThat(result.success).isTrue();
          assertThat(result.targetSchemaVersion).isEqualTo("23");
          JdbcClient jdbc = jdbc(database);
          assertThat(
                  jdbc.sql("SELECT id, version FROM app.hourly_package_set").query().listOfRows())
              .containsExactly(Map.of("id", 1, "version", 0L));
          assertThat(adminPermissions(jdbc)).contains("tour:manage", "hourly-hire:manage");
          assertThat(countsOfTheNewTables(jdbc)).hasSize(8).containsOnly(0L);
        });
  }

  @Test
  @DisplayName(
      "DB đang ở V22 có dữ liệu: V23 chạy, chỉ thêm bảng và dòng; cột, ràng buộc, index, hàm,"
          + " quyền và dữ liệu cũ giữ nguyên")
  void migratesADatabaseAtV22WithoutTouchingWhatExists() throws SQLException {
    withFreshDatabase(
        database -> {
          assertThat(flyway(database, "22").migrate().targetSchemaVersion).isEqualTo("22");
          JdbcClient jdbc = jdbc(database);
          jdbc.sql(
                  """
INSERT INTO app.users (email, password_hash, name, role_code)
VALUES ('admin@example.test', '$2a$10$abcdefghijklmnopqrstuv', 'Admin', 'ADMIN')
""")
              .update();
          jdbc.sql("UPDATE app.usd_exchange_rate SET vnd_per_usd = 26000 WHERE id = 1").update();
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
          UUID hue =
              jdbc.sql("INSERT INTO app.places (is_airport) VALUES (false) RETURNING id")
                  .query(UUID.class)
                  .single();
          UUID daNang =
              jdbc.sql(
                      "INSERT INTO app.places (is_airport, image_id) VALUES (true, ?) RETURNING id")
                  .param(image)
                  .query(UUID.class)
                  .single();
          UUID route =
              jdbc.sql(
                      """
                      INSERT INTO app.routes (origin_place_id, destination_place_id, distance_km,
                                              duration_minutes, is_visible, position)
                      VALUES (?, ?, 100, 150, true, 1)
                      RETURNING id
                      """)
                  .params(daNang, hue)
                  .query(UUID.class)
                  .single();
          jdbc.sql(
                  "INSERT INTO app.route_prices (route_id, vehicle_type, price_vnd)"
                      + " VALUES (?, 'seat-4', 1200000)")
              .param(route)
              .update();
          jdbc.sql(
                  "INSERT INTO app.route_translations (route_id, locale, status, slug)"
                      + " VALUES (?, 'en', 'DRAFT', 'da-nang-to-hue')")
              .param(route)
              .update();
          List<String> schemaBefore = jdbc.sql(EXISTING_SCHEMA).query(String.class).list();
          List<String> permissionsBefore =
              jdbc.sql(EXISTING_PERMISSIONS).query(String.class).list();
          List<String> rowsBefore = jdbc.sql(EXISTING_ROWS).query(String.class).list();

          var result = flyway(database, "23").migrate();

          assertThat(result.success).isTrue();
          assertThat(result.migrationsExecuted).isOne();
          assertThat(result.targetSchemaVersion).isEqualTo("23");
          assertThat(jdbc.sql(EXISTING_SCHEMA).query(String.class).list()).isEqualTo(schemaBefore);
          assertThat(jdbc.sql(EXISTING_PERMISSIONS).query(String.class).list())
              .isEqualTo(permissionsBefore);
          assertThat(jdbc.sql(EXISTING_ROWS).query(String.class).list()).isEqualTo(rowsBefore);
          assertThat(rowsBefore).hasSizeGreaterThan(10);
          assertThat(adminPermissions(jdbc))
              .containsExactly(
                  "exchange-rate:manage",
                  "holiday-theme:update",
                  "hourly-hire:manage",
                  "image:upload",
                  "place:manage",
                  "product:create",
                  "product:delete",
                  "product:update",
                  "route:manage",
                  "tour:manage");
          assertThat(
                  jdbc.sql("SELECT count(*) FROM app.users WHERE email = 'admin@example.test'")
                      .query(Long.class)
                      .single())
              .isOne();
          assertThat(countsOfTheNewTables(jdbc)).containsOnly(0L);
        });
  }
}
