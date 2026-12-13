package com.tungph7.learnpostgres.feature.route;

import static org.assertj.core.api.Assertions.assertThat;

import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.SQLException;
import java.sql.Statement;
import java.util.LinkedHashMap;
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
 * V22 (PCAR-55; NFR15, NFR16 của PCAR-52) chạy được trên DB trống và trên DB đang ở V21 có dữ liệu,
 * và chỉ tạo bảng, thêm dòng: cột, ràng buộc và dòng có sẵn giữ nguyên.
 *
 * <p>Mỗi test tạo một database riêng trong container dùng chung, chạy Flyway với cấu hình như
 * {@code application.yml}, rồi xóa database đó. DB mà các test Spring dùng không bị đụng tới.
 */
class RouteSchemaMigrationTest extends AbstractContainerBaseTest {

  private static final String MIGRATIONS = "classpath:db/migration";

  /** Các bảng mà V22 tạo; mọi bảng khác phải giữ nguyên khi V22 chạy. */
  private static final String NEW_TABLES =
      "'locales', 'vehicle_types', 'images', 'places', 'place_translations', 'routes',"
          + " 'route_prices', 'route_translations', 'route_stops', 'route_slug_redirects',"
          + " 'usd_exchange_rate', 'flyway_schema_history'";

  /** Cột và ràng buộc của mọi bảng có trước V22, để so trước và sau khi V22 chạy. */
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
      ORDER BY 1
      """
          .formatted(NEW_TABLES);

  private static final String EXISTING_PERMISSIONS =
      """
      SELECT p.code || ' ' || p.module || ' ' || p.http_method || ' ' || p.path
             || ' ' || coalesce(rp.role_code, '-')
      FROM app.permissions p
      LEFT JOIN app.role_permissions rp ON rp.permission_code = p.code
      WHERE p.code NOT IN ('route:manage', 'place:manage', 'image:upload', 'exchange-rate:manage')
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

  @Test
  @DisplayName("DB trống: mọi migration tới V22 chạy; 6 ngôn ngữ, tỷ giá trống, 4 quyền mới")
  void migratesAnEmptyDatabase() throws SQLException {
    withFreshDatabase(
        database -> {
          var result = flyway(database, "22").migrate();

          assertThat(result.success).isTrue();
          assertThat(result.targetSchemaVersion).isEqualTo("22");
          JdbcClient jdbc = jdbc(database);
          assertThat(
                  jdbc.sql("SELECT code FROM app.locales ORDER BY position")
                      .query(String.class)
                      .list())
              .containsExactly("en", "vi", "ko", "zh", "ja", "fr");
          assertThat(
                  jdbc.sql("SELECT id, vnd_per_usd FROM app.usd_exchange_rate")
                      .query()
                      .listOfRows())
              .containsExactly(oneRateRowWithoutValue());
          assertThat(adminPermissions(jdbc))
              .contains("route:manage", "place:manage", "image:upload", "exchange-rate:manage");
          assertThat(
                  jdbc.sql(
                          "SELECT count(*) FROM app.routes"
                              + " UNION ALL SELECT count(*) FROM app.places"
                              + " UNION ALL SELECT count(*) FROM app.images"
                              + " UNION ALL SELECT count(*) FROM app.route_prices")
                      .query(Long.class)
                      .list())
              .containsOnly(0L);
        });
  }

  @Test
  @DisplayName(
      "DB đang ở V21 có dữ liệu: V22 chạy, chỉ thêm bảng và dòng; cột, ràng buộc, index, quyền"
          + " và dữ liệu cũ giữ nguyên")
  void migratesADatabaseAtV21WithoutTouchingWhatExists() throws SQLException {
    withFreshDatabase(
        database -> {
          assertThat(flyway(database, "21").migrate().targetSchemaVersion).isEqualTo("21");
          JdbcClient jdbc = jdbc(database);
          UUID admin =
              jdbc.sql(
                      """
INSERT INTO app.users (email, password_hash, name, role_code)
VALUES ('admin@example.test', '$2a$10$abcdefghijklmnopqrstuv', 'Admin', 'ADMIN')
RETURNING id
""")
                  .query(UUID.class)
                  .single();
          jdbc.sql(
                  "UPDATE app.site_settings SET whatsapp_number = '15555550100',"
                      + " holiday_theme_code = 'christmas' WHERE id = 1")
              .update();
          List<String> schemaBefore = jdbc.sql(EXISTING_SCHEMA).query(String.class).list();
          List<String> permissionsBefore =
              jdbc.sql(EXISTING_PERMISSIONS).query(String.class).list();

          var result = flyway(database, "22").migrate();

          assertThat(result.success).isTrue();
          assertThat(result.migrationsExecuted).isOne();
          assertThat(result.targetSchemaVersion).isEqualTo("22");
          assertThat(jdbc.sql(EXISTING_SCHEMA).query(String.class).list()).isEqualTo(schemaBefore);
          assertThat(jdbc.sql(EXISTING_PERMISSIONS).query(String.class).list())
              .isEqualTo(permissionsBefore);
          assertThat(adminPermissions(jdbc))
              .containsExactly(
                  "exchange-rate:manage",
                  "holiday-theme:update",
                  "image:upload",
                  "place:manage",
                  "product:create",
                  "product:delete",
                  "product:update",
                  "route:manage");
          assertThat(
                  jdbc.sql("SELECT email FROM app.users WHERE id = ?")
                      .param(admin)
                      .query(String.class)
                      .single())
              .isEqualTo("admin@example.test");
          assertThat(
                  jdbc.sql("SELECT whatsapp_number, holiday_theme_code FROM app.site_settings")
                      .query()
                      .singleRow())
              .containsEntry("whatsapp_number", "15555550100")
              .containsEntry("holiday_theme_code", "christmas");
        });
  }

  /** Dòng tỷ giá mà V22 thêm: {@code id = 1}, {@code vnd_per_usd} NULL (Map.of không nhận null). */
  private static Map<String, Object> oneRateRowWithoutValue() {
    var row = new LinkedHashMap<String, Object>();
    row.put("id", 1);
    row.put("vnd_per_usd", null);
    return row;
  }
}
