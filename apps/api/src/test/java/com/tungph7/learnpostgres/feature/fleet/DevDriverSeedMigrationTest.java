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
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.jdbc.datasource.DriverManagerDataSource;

import com.tungph7.learnpostgres.AbstractContainerBaseTest;
import com.tungph7.learnpostgres.feature.fleet.repository.PublicDriverRepository;

/**
 * Seed ba tài xế mẫu của Development, {@code R__seed_dev_drivers.sql} (PCAR-187; AC21 và NFR14 của
 * PCAR-154). Mỗi test chạy trên database riêng, tạo trong cùng container của {@link
 * AbstractContainerBaseTest} rồi xóa.
 *
 * <p>Seed chỉ chạy ở profile dev là việc của {@code DevSeedLocationTest}; gắn ảnh và bật hiện là
 * việc của {@code DevSeedDriverPhotosTest}.
 */
class DevDriverSeedMigrationTest extends AbstractContainerBaseTest {

  private static final String MIGRATIONS = "classpath:db/migration";
  private static final String DEV_SEED = "classpath:db/seed/dev";
  private static final String SEED_SCRIPT = "R__seed_dev_drivers.sql";

  /** Mọi cột của ba tài xế và mọi chữ của họ. */
  private static final String STATE =
      """
      SELECT jsonb_agg(to_jsonb(d) || jsonb_build_object('texts',
                 (SELECT jsonb_agg(to_jsonb(t) ORDER BY t.locale)
                  FROM app.driver_translations t WHERE t.driver_id = d.id))
             ORDER BY d.position)::text
      FROM app.drivers d
      """;

  private static Flyway flyway(String database, String... locations) {
    return Flyway.configure()
        .configuration(Map.of("flyway.postgresql.transactional.lock", "false"))
        .dataSource(url(database), POSTGRES.getUsername(), POSTGRES.getPassword())
        .schemas("app")
        .defaultSchema("app")
        .table("flyway_schema_history")
        .validateMigrationNaming(true)
        .locations(locations)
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

  private static String state(JdbcClient jdbc) {
    return jdbc.sql(STATE).query(String.class).single();
  }

  /** Flyway chạy lại seed khi nội dung file đổi: đổi checksum đã ghi thay cho sửa file. */
  private static void rerunTheSeed(String database) {
    int changed =
        jdbc(database)
            .sql("UPDATE app.flyway_schema_history SET checksum = checksum + 1 WHERE script = ?")
            .param(SEED_SCRIPT)
            .update();
    assertThat(changed).isOne();
    assertThat(flyway(database, MIGRATIONS, DEV_SEED).migrate().migrationsExecuted).isOne();
  }

  @Test
  @DisplayName("AC21: Development có Demo An, Demo Bình, Demo Chi, đang ẩn và chưa có ảnh")
  void seed_addsThreeHiddenDriversWithoutAPhoto() throws SQLException {
    withFreshDatabase(
        database -> {
          flyway(database, MIGRATIONS, DEV_SEED).migrate();
          JdbcClient jdbc = jdbc(database);

          assertThat(
                  strings(
                      jdbc,
                      """
                      SELECT concat_ws(' ', first_name, driving_since, home_place, languages::text)
                      FROM app.drivers
                      WHERE NOT is_visible AND photo_id IS NULL AND version = 0
                      ORDER BY position
                      """))
              .containsExactly(
                  "Demo An 2012 hue {en,vi}",
                  "Demo Bình 2016 da-nang {en,vi,ko}",
                  "Demo Chi 2019 hoi-an {en,fr}");
          assertThat(new PublicDriverRepository(jdbc).visibleDrivers("en")).isEmpty();
        });
  }

  @Test
  @DisplayName("AC7: lời giới thiệu của Demo Chi chỉ có ở en, vi và fr; mọi chữ khác có đủ 6 bản")
  void seed_leavesTheIntroductionOfDemoChiInThreeLanguages() throws SQLException {
    withFreshDatabase(
        database -> {
          flyway(database, MIGRATIONS, DEV_SEED).migrate();

          assertThat(
                  strings(
                      jdbc(database),
                      """
                      SELECT d.first_name || ': ' || count(t.highlight) || ' highlights, '
                             || string_agg(t.locale, ' ' ORDER BY t.locale)
                                FILTER (WHERE t.introduction IS NOT NULL)
                      FROM app.drivers d
                      JOIN app.driver_translations t ON t.driver_id = d.id
                      GROUP BY d.id
                      ORDER BY d.position
                      """))
              .containsExactly(
                  "Demo An: 6 highlights, en fr ja ko vi zh",
                  "Demo Bình: 6 highlights, en fr ja ko vi zh",
                  "Demo Chi: 6 highlights, en fr vi");
        });
  }

  @Test
  @DisplayName("AC21: không có seed của dev, như Staging và Production: không tài xế hay ảnh nào")
  void withoutTheSeed_thereIsNoDriver() throws SQLException {
    withFreshDatabase(
        database -> {
          flyway(database, MIGRATIONS).migrate();

          assertThat(
                  strings(
                      jdbc(database),
                      "SELECT count(*) FROM app.drivers UNION ALL"
                          + " SELECT count(*) FROM app.driver_photos UNION ALL"
                          + " SELECT count(*) FROM app.driver_translations"))
              .containsOnly("0");
        });
  }

  @Test
  @DisplayName("NFR14: chạy lại seed không đè tài xế đã có, kể cả chữ đã xóa và công tắc")
  void rerun_leavesEveryExistingDriverAsItIs() throws SQLException {
    withFreshDatabase(
        database -> {
          flyway(database, MIGRATIONS, DEV_SEED).migrate();
          JdbcClient jdbc = jdbc(database);
          // Demo An đã được lưu trên admin; Demo Bình thì chưa, nhưng cũng đã có.
          jdbc.sql(
                  """
                  UPDATE app.drivers
                  SET first_name = 'Demo Khác', consented_on = NULL, version = 1
                  WHERE first_name = 'Demo An'
                  """)
              .update();
          jdbc.sql("UPDATE app.drivers SET home_place = 'hue' WHERE first_name = 'Demo Bình'")
              .update();
          jdbc.sql("DELETE FROM app.driver_translations WHERE locale = 'fr'").update();
          String saved = state(jdbc);

          rerunTheSeed(database);

          assertThat(state(jdbc)).isEqualTo(saved);
        });
  }

  @Test
  @DisplayName("Tài xế mẫu đứng sau tài xế bạn đã thêm trên Development")
  void seed_putsTheDriversAfterThoseAlreadyThere() throws SQLException {
    withFreshDatabase(
        database -> {
          flyway(database, MIGRATIONS).migrate();
          JdbcClient jdbc = jdbc(database);
          jdbc.sql("INSERT INTO app.drivers (first_name, position) VALUES ('Demo Cũ', 4)").update();

          flyway(database, MIGRATIONS, DEV_SEED).migrate();

          assertThat(
                  strings(
                      jdbc,
                      "SELECT position || ' ' || first_name FROM app.drivers ORDER BY position"))
              .containsExactly("4 Demo Cũ", "5 Demo An", "6 Demo Bình", "7 Demo Chi");
        });
  }
}
