package com.tungph7.learnpostgres.feature.site;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.SQLException;
import java.sql.Statement;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import java.util.UUID;
import java.util.function.Consumer;

import javax.sql.DataSource;

import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.core.io.ClassPathResource;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.jdbc.datasource.DataSourceTransactionManager;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.springframework.transaction.support.TransactionTemplate;

import com.tungph7.learnpostgres.AbstractContainerBaseTest;

/**
 * V24 (PCAR-153) xóa bảng, view, hàm và quyền của các module mẫu, trên DB trống và trên DB đang ở
 * V23 có dữ liệu, và không đụng tới bảng, hàm, quyền hay dòng nào của Lantern Drivers.
 *
 * <p>Mỗi test tạo một database riêng trong container dùng chung, chạy Flyway với cấu hình như
 * {@code application.yml}, rồi xóa database đó. DB mà các test Spring dùng không bị đụng tới.
 */
class SampleTablesRemovalMigrationTest extends AbstractContainerBaseTest {

  /** Mọi bảng, view, sequence của schema {@code app}, trừ sequence của cột tự tăng. */
  private static final String RELATIONS =
      """
      SELECT c.relname FROM pg_class c
      WHERE c.relnamespace = 'app'::regnamespace AND c.relkind IN ('r', 'v', 'm', 'S')
        AND NOT EXISTS (SELECT 1 FROM pg_depend d WHERE d.objid = c.oid AND d.deptype = 'a')
      ORDER BY 1
      """;

  private static final String FUNCTIONS =
      "SELECT proname FROM pg_proc WHERE pronamespace = 'app'::regnamespace ORDER BY 1";

  private static final String[] KEPT_TABLES = {
    "_app_migration_log",
    "flyway_schema_history",
    "holiday_theme_changes",
    "holiday_themes",
    "hourly_package_prices",
    "hourly_package_set",
    "hourly_packages",
    "images",
    "locales",
    "permissions",
    "place_translations",
    "places",
    "refresh_tokens",
    "role_permissions",
    "roles",
    "route_prices",
    "route_slug_redirects",
    "route_stops",
    "route_translations",
    "routes",
    "site_settings",
    "tour_itinerary_items",
    "tour_itinerary_texts",
    "tour_prices",
    "tour_slug_redirects",
    "tour_translations",
    "tours",
    "usd_exchange_rate",
    "users",
    "vehicle_types"
  };

  /** Cột, ràng buộc, index và trigger của các bảng còn lại, để so trước và sau khi V24 chạy. */
  private static final String KEPT_SCHEMA =
      """
      SELECT 'column ' || table_name || '.' || column_name || ' ' || data_type || ' '
             || is_nullable || ' ' || coalesce(column_default, '')
      FROM information_schema.columns
      WHERE table_schema = 'app' AND table_name = ANY (string_to_array(:kept, ','))
      UNION ALL
      SELECT 'constraint ' || t.relname || ' ' || c.conname || ' ' || pg_get_constraintdef(c.oid)
      FROM pg_constraint c
      JOIN pg_class t ON t.oid = c.conrelid
      WHERE c.connamespace = 'app'::regnamespace AND t.relname = ANY (string_to_array(:kept, ','))
      UNION ALL
      SELECT 'index ' || indexdef
      FROM pg_indexes
      WHERE schemaname = 'app' AND tablename = ANY (string_to_array(:kept, ','))
      UNION ALL
      SELECT 'trigger ' || c.relname || ' ' || t.tgname
      FROM pg_trigger t
      JOIN pg_class c ON c.oid = t.tgrelid
      WHERE c.relnamespace = 'app'::regnamespace AND NOT t.tgisinternal
        AND c.relname = ANY (string_to_array(:kept, ','))
      ORDER BY 1
      """;

  private static Flyway flyway(String database, String target, String... locations) {
    return Flyway.configure()
        .configuration(Map.of("flyway.postgresql.transactional.lock", "false"))
        .dataSource(url(database), POSTGRES.getUsername(), POSTGRES.getPassword())
        .schemas("app")
        .defaultSchema("app")
        .table("flyway_schema_history")
        .validateMigrationNaming(true)
        .locations(locations)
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

  /** Chạy file seed của Development, mỗi file trong một transaction, như Flyway. */
  private static void runSeedScripts(String database, String... scripts) {
    DataSource dataSource =
        new DriverManagerDataSource(url(database), POSTGRES.getUsername(), POSTGRES.getPassword());
    var transaction = new TransactionTemplate(new DataSourceTransactionManager(dataSource));
    JdbcTemplate jdbc = new JdbcTemplate(dataSource);
    for (String script : scripts) {
      String sql = readUtf8("db/seed/dev/" + script);
      transaction.executeWithoutResult(status -> jdbc.execute(sql));
    }
  }

  private static String readUtf8(String location) {
    try {
      return new ClassPathResource(location).getContentAsString(StandardCharsets.UTF_8);
    } catch (IOException e) {
      throw new UncheckedIOException(e);
    }
  }

  private static List<String> strings(JdbcClient jdbc, String sql) {
    return jdbc.sql(sql).query(String.class).list();
  }

  private static List<String> keptSchema(JdbcClient jdbc) {
    return jdbc.sql(KEPT_SCHEMA)
        .param("kept", String.join(",", KEPT_TABLES))
        .query(String.class)
        .list();
  }

  /**
   * Nội dung của mọi bảng còn lại, trừ hai bảng ghi lịch sử migration, và trừ quyền {@code
   * product:*}: phần V24 phải giữ nguyên.
   */
  private static Map<String, List<String>> keptRows(JdbcClient jdbc) {
    Map<String, List<String>> rows = new TreeMap<>();
    for (String table : KEPT_TABLES) {
      if (!table.endsWith("_log") && !table.startsWith("flyway")) {
        rows.put(
            table,
            strings(jdbc, "SELECT t::text FROM app." + table + " t ORDER BY 1").stream()
                .filter(row -> !row.contains("product:"))
                .toList());
      }
    }
    return rows;
  }

  @Test
  @DisplayName("Empty database: every migration runs, and only our tables and functions are left")
  void migratesAnEmptyDatabase() throws SQLException {
    withFreshDatabase(
        database -> {
          var result = flyway(database, "24", "classpath:db/migration").migrate();

          assertThat(result.success).isTrue();
          assertThat(result.targetSchemaVersion).isEqualTo("24");
          JdbcClient jdbc = jdbc(database);
          assertThat(strings(jdbc, RELATIONS)).containsExactlyInAnyOrder(KEPT_TABLES);
          assertThat(strings(jdbc, FUNCTIONS))
              .containsExactly("gen_uuid_v7", "has_text", "set_updated_at", "text_items_valid");
        });
  }

  @Test
  @DisplayName(
      "Database at V23 with sample rows and the routes and tours of Development: the sample tables"
          + " go, every row and rule of ours stays")
  void migratesADatabaseAtV23WithoutTouchingOurs() throws SQLException {
    withFreshDatabase(
        database -> {
          // Như Development: migration tới V23, cùng dữ liệu thử của tuyến và tour. Không dùng
          // location db/seed/dev: seed kênh liên hệ của nó cần V25.
          flyway(database, "23", "classpath:db/migration").migrate();
          runSeedScripts(database, "R__seed_dev_routes.sql", "R__seed_dev_tours.sql");
          JdbcClient jdbc = jdbc(database);
          insertSampleRows(jdbc);
          jdbc.sql(
                  """
                  INSERT INTO app.users (email, password_hash, name, role_code)
                  VALUES ('admin@example.test', '$2a$10$abcdefghijklmnopqrstuv', 'Admin', 'ADMIN')
                  """)
              .update();
          List<String> schemaBefore = keptSchema(jdbc);
          Map<String, List<String>> rowsBefore = keptRows(jdbc);
          assertThat(rowsBefore.get("routes")).isNotEmpty();
          assertThat(rowsBefore.get("tours")).isNotEmpty();

          var result = flyway(database, "24", "classpath:db/migration").migrate();

          assertThat(result.success).isTrue();
          assertThat(result.migrationsExecuted).isOne();
          assertThat(strings(jdbc, RELATIONS)).containsExactlyInAnyOrder(KEPT_TABLES);
          assertThat(keptSchema(jdbc)).isEqualTo(schemaBefore);
          assertThat(keptRows(jdbc)).isEqualTo(rowsBefore);
          assertThat(
                  strings(
                      jdbc,
                      "SELECT permission_code FROM app.role_permissions"
                          + " UNION SELECT code FROM app.permissions ORDER BY 1"))
              .containsExactly(
                  "exchange-rate:manage",
                  "holiday-theme:update",
                  "hourly-hire:manage",
                  "image:upload",
                  "place:manage",
                  "route:manage",
                  "tour:manage");
        });
  }

  /** Một đơn đã thu tiền, có mã giảm giá: dòng ở mọi bảng mẫu có khóa ngoại tới nhau. */
  private static void insertSampleRows(JdbcClient jdbc) {
    UUID category = insert(jdbc, "categories (name, slug) VALUES ('Phones', 'phones')");
    UUID product =
        insert(
            jdbc,
            "products (name, slug, price, category_id) VALUES ('Phone', 'phone', 100, ?)",
            category);
    jdbc.sql("INSERT INTO app.product_inventory (product_id, on_hand) VALUES (?, 5)")
        .param(product)
        .update();
    insert(
        jdbc,
        "inventory_movements (product_id, movement_type, on_hand_after, reserved_after, actor)"
            + " VALUES (?, 'STOCK_IN', 5, 0, 'system')",
        product);
    UUID customer =
        insert(
            jdbc,
            "customers (email, first_name, last_name)"
                + " VALUES ('buyer@example.test', 'Sample', 'Buyer')");
    UUID address =
        insert(
            jdbc,
            "addresses (customer_id, type, full_name, phone, line1, city, country_code)"
                + " VALUES (?, 'SHIPPING', 'Sample Buyer', '+15555550100', '1 Test', 'Hue', 'VN')",
            customer);
    UUID order =
        insert(
            jdbc,
            "orders (order_number, customer_id, shipping_address_id, shipping_recipient,"
                + " shipping_phone, shipping_address_line1, shipping_city, shipping_country,"
                + " subtotal, total) VALUES ('ORD-202612-000001', ?, ?, 'Sample Buyer',"
                + " '+15555550100', '1 Test', 'Hue', 'VN', 100, 100)",
            customer,
            address);
    insert(
        jdbc,
        "order_items (order_id, product_id, product_name, quantity, unit_price)"
            + " VALUES (?, ?, 'Phone', 1, 100)",
        order,
        product);
    insert(
        jdbc,
        "payments (order_id, idempotency_key, amount, gateway) VALUES (?, 'sample', 100, 'COD')",
        order);
    jdbc.sql("REFRESH MATERIALIZED VIEW app.mv_daily_revenue").update();
  }

  private static UUID insert(JdbcClient jdbc, String intoAndValues, Object... params) {
    return jdbc.sql("INSERT INTO app." + intoAndValues + " RETURNING id")
        .params(params)
        .query(UUID.class)
        .single();
  }
}
