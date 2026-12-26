package com.tungph7.learnpostgres.feature.infopage;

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
 * Seed FAQ của Development, {@code R__seed_dev_faq.sql} (PCAR-167; AC31 của PCAR-152): một câu đang
 * tắt và một câu chỉ có tiếng Anh, để kiểm AC9. Mỗi test chạy trên database riêng, tạo trong cùng
 * container của {@link AbstractContainerBaseTest} rồi xóa.
 *
 * <p>Seed chỉ chạy ở profile dev là việc của {@code DevSeedLocationTest}.
 */
class DevFaqSeedMigrationTest extends AbstractContainerBaseTest {

  private static final String MIGRATIONS = "classpath:db/migration";
  private static final String DEV_SEED = "classpath:db/seed/dev";

  private static final String OFF = "01970000-0000-7000-8000-000000001101";
  private static final String ENGLISH_ONLY = "01970000-0000-7000-8000-000000001102";

  /** Mỗi câu một dòng: id, nhóm, vị trí, bật hay tắt, version, các ngôn ngữ. */
  private static final String SEEDED =
      """
      SELECT concat_ws(' ', i.id, i.group_code, i.position,
                       CASE WHEN i.is_visible THEN 'on' ELSE 'off' END, i.version,
                       (SELECT string_agg(t.locale, ',' ORDER BY l.position)
                        FROM app.faq_translations t
                        JOIN app.locales l ON l.code = t.locale
                        WHERE t.item_id = i.id))
      FROM app.faq_items i
      WHERE i.created_by = 'seed-dev'
      ORDER BY i.id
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

  /** Flyway chạy lại seed khi nội dung file đổi: đổi checksum đã ghi thay cho sửa file. */
  private static void rerunTheSeed(String database) {
    int changed =
        jdbc(database)
            .sql(
                "UPDATE app.flyway_schema_history SET checksum = checksum + 1"
                    + " WHERE script = 'R__seed_dev_faq.sql'")
            .update();
    assertThat(changed).isOne();
    assertThat(flyway(database, MIGRATIONS, DEV_SEED).migrate().migrationsExecuted).isOne();
  }

  @Test
  @DisplayName(
      "AC31: seed thêm một câu tắt đủ 6 ngôn ngữ và một câu bật chỉ có tiếng Anh, cuối nhóm")
  void seed_addsAQuestionThatIsOffAndOneOnlyInEnglish() throws SQLException {
    withFreshDatabase(
        database -> {
          flyway(database, MIGRATIONS, DEV_SEED).migrate();
          JdbcClient jdbc = jdbc(database);

          assertThat(strings(jdbc, SEEDED))
              .containsExactly(
                  OFF + " prices 4 off 0 en,vi,ko,zh,ja,fr", ENGLISH_ONLY + " changes 2 on 0 en");
          assertThat(strings(jdbc, "SELECT id::text FROM app.faq_items")).hasSize(11);
        });
  }

  @Test
  @DisplayName("Không có seed của dev, như Staging và Production: chỉ có 9 câu bản nháp")
  void withoutTheSeed_onlyTheDraftsAreThere() throws SQLException {
    withFreshDatabase(
        database -> {
          flyway(database, MIGRATIONS).migrate();
          JdbcClient jdbc = jdbc(database);

          assertThat(strings(jdbc, SEEDED)).isEmpty();
          assertThat(strings(jdbc, "SELECT id::text FROM app.faq_items")).hasSize(9);
        });
  }

  @Test
  @DisplayName("Seed chạy lại giữ nguyên chỗ, chữ, bản dịch đã xóa và trạng thái mà QA đã sửa")
  void seed_runAgain_keepsWhatWasChanged() throws SQLException {
    withFreshDatabase(
        database -> {
          flyway(database, MIGRATIONS, DEV_SEED).migrate();
          JdbcClient jdbc = jdbc(database);
          jdbc.sql(
                  "UPDATE app.faq_items SET is_visible = true, group_code = 'booking',"
                      + " position = 9, version = 3 WHERE id = ?")
              .param(UUID.fromString(OFF))
              .update();
          jdbc.sql("DELETE FROM app.faq_translations WHERE item_id = ? AND locale = 'fr'")
              .param(UUID.fromString(OFF))
              .update();
          jdbc.sql("UPDATE app.faq_translations SET question = 'Edited?' WHERE item_id = ?")
              .param(UUID.fromString(ENGLISH_ONLY))
              .update();

          rerunTheSeed(database);

          assertThat(strings(jdbc, SEEDED))
              .containsExactly(
                  OFF + " booking 9 on 3 en,vi,ko,zh,ja", ENGLISH_ONLY + " changes 2 on 0 en");
          assertThat(
                  strings(
                      jdbc, "SELECT question FROM app.faq_translations WHERE question = 'Edited?'"))
              .hasSize(1);
        });
  }

  @Test
  @DisplayName("Câu bị xóa thì lần chạy lại tạo lại nó sau mọi câu của nhóm")
  void seed_runAgain_putsADeletedQuestionBackAtTheEndOfItsGroup() throws SQLException {
    withFreshDatabase(
        database -> {
          flyway(database, MIGRATIONS, DEV_SEED).migrate();
          JdbcClient jdbc = jdbc(database);
          jdbc.sql("DELETE FROM app.faq_items WHERE id = ?")
              .param(UUID.fromString(ENGLISH_ONLY))
              .update();
          jdbc.sql("INSERT INTO app.faq_items (group_code, position) VALUES ('changes', 5)")
              .update();

          rerunTheSeed(database);

          assertThat(strings(jdbc, SEEDED)).contains(ENGLISH_ONLY + " changes 6 on 0 en");
        });
  }
}
