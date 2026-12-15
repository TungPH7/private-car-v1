package com.tungph7.learnpostgres.feature.site;

import static org.assertj.core.api.Assertions.assertThat;

import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.SQLException;
import java.sql.Statement;
import java.util.List;
import java.util.Locale;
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
 * V21 chạy được trên DB trống và trên DB đang ở V20 có dữ liệu (NFR18), và seed kênh thử của
 * Development chỉ vào DB khi Flyway có location {@code classpath:db/seed/dev} (NFR19).
 *
 * <p>Mỗi test tạo một database riêng trong container dùng chung, chạy Flyway với cấu hình như
 * {@code application.yml}, rồi xóa database đó. DB mà các test Spring dùng không bị đụng tới.
 */
class SiteSchemaMigrationTest extends AbstractContainerBaseTest {

  private static final String MIGRATIONS = "classpath:db/migration";
  private static final String DEV_SEED = "classpath:db/seed/dev";

  /** Cột và ràng buộc của mọi bảng có trước V21, để so trước và sau khi V21 chạy. */
  private static final String EXISTING_SCHEMA =
      """
      SELECT 'column ' || table_name || '.' || column_name || ' ' || data_type || ' '
             || is_nullable || ' ' || coalesce(column_default, '')
      FROM information_schema.columns
      WHERE table_schema = 'app'
        AND table_name NOT IN ('holiday_themes', 'site_settings', 'holiday_theme_changes',
                               'flyway_schema_history')
      UNION ALL
      SELECT 'constraint ' || t.relname || ' ' || c.conname || ' ' || pg_get_constraintdef(c.oid)
      FROM pg_constraint c
      JOIN pg_class t ON t.oid = c.conrelid
      WHERE c.connamespace = 'app'::regnamespace
        AND t.relname NOT IN ('holiday_themes', 'site_settings', 'holiday_theme_changes',
                              'flyway_schema_history')
      ORDER BY 1
      """;

  private static Flyway flyway(String database, String target, String... locations) {
    var config =
        Flyway.configure()
            .configuration(Map.of("flyway.postgresql.transactional.lock", "false"))
            .dataSource(url(database), POSTGRES.getUsername(), POSTGRES.getPassword())
            .schemas("app")
            .defaultSchema("app")
            .table("flyway_schema_history")
            .validateMigrationNaming(true)
            .locations(locations);
    return (target == null ? config : config.target(target)).load();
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

  private static Map<String, Object> contactChannels(JdbcClient jdbc) {
    return jdbc.sql(
            """
            SELECT whatsapp_number, zalo_number, phone_number, messenger_id, kakaotalk_id, line_id
            FROM app.site_settings
            """)
        .query()
        .singleRow();
  }

  @Test
  @DisplayName("DB trống: mọi migration tới V21 chạy, seed đủ")
  void migratesAnEmptyDatabase() throws SQLException {
    withFreshDatabase(
        database -> {
          var result = flyway(database, "21", MIGRATIONS).migrate();

          assertThat(result.success).isTrue();
          assertThat(result.targetSchemaVersion).isEqualTo("21");
          JdbcClient jdbc = jdbc(database);
          assertThat(
                  jdbc.sql("SELECT brand_name, holiday_theme_code FROM app.site_settings")
                      .query()
                      .singleRow())
              .containsEntry("brand_name", "Lantern Drivers")
              .containsEntry("holiday_theme_code", "default");
          assertThat(contactChannels(jdbc).values()).containsOnlyNulls();
        });
  }

  @Test
  @DisplayName(
      "DB đang ở V20 có dữ liệu: V21 chạy, chỉ thêm bảng và dòng, cột và ràng buộc cũ giữ"
          + " nguyên, dữ liệu cũ còn")
  void migratesADatabaseAtV20WithoutTouchingWhatExists() throws SQLException {
    withFreshDatabase(
        database -> {
          assertThat(flyway(database, "20", MIGRATIONS).migrate().targetSchemaVersion)
              .isEqualTo("20");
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
          List<String> before = jdbc.sql(EXISTING_SCHEMA).query(String.class).list();

          var result = flyway(database, "21", MIGRATIONS).migrate();

          assertThat(result.success).isTrue();
          assertThat(result.migrationsExecuted).isOne();
          assertThat(result.targetSchemaVersion).isEqualTo("21");
          assertThat(jdbc.sql(EXISTING_SCHEMA).query(String.class).list()).isEqualTo(before);
          assertThat(
                  jdbc.sql("SELECT email FROM app.users WHERE id = ?")
                      .param(admin)
                      .query(String.class)
                      .single())
              .isEqualTo("admin@example.test");
          assertThat(
                  jdbc.sql(
                          "SELECT permission_code FROM app.role_permissions"
                              + " WHERE role_code = 'ADMIN' ORDER BY permission_code")
                      .query(String.class)
                      .list())
              .containsExactly(
                  "holiday-theme:update", "product:create", "product:delete", "product:update");
          jdbc.sql(
                  "INSERT INTO app.holiday_theme_changes (changed_by, from_code, to_code)"
                      + " VALUES (?, 'default', 'christmas')")
              .param(admin)
              .update();
        });
  }

  @Test
  @DisplayName(
      "Với location seed của dev: đủ 6 kênh thử hư cấu; không có location đó thì không kênh nào")
  void seedsTheFictitiousContactChannelsOnlyWithTheDevLocation() throws SQLException {
    withFreshDatabase(
        database -> {
          flyway(database, null, MIGRATIONS).migrate();
          JdbcClient jdbc = jdbc(database);
          assertThat(contactChannels(jdbc).values()).containsOnlyNulls();

          var result = flyway(database, null, MIGRATIONS, DEV_SEED).migrate();

          assertThat(
                  result.migrations.stream()
                      .map(migration -> migration.description.toLowerCase(Locale.ROOT))
                      .toList())
              .contains("seed dev contact channels");
          assertThat(contactChannels(jdbc))
              .containsEntry("whatsapp_number", "15555550100")
              .containsEntry("zalo_number", "15555550101")
              .containsEntry("phone_number", "15555550102")
              .containsEntry("messenger_id", "lanterndrivers.test")
              .containsEntry("kakaotalk_id", "lanterndrivers.test")
              .containsEntry("line_id", "lanterndrivers.test");
        });
  }
}
