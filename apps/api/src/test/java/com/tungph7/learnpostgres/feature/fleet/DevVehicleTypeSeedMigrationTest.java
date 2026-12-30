package com.tungph7.learnpostgres.feature.fleet;

import static org.assertj.core.api.Assertions.assertThat;

import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.SQLException;
import java.sql.Statement;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.function.Consumer;

import javax.imageio.ImageIO;

import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.core.io.ClassPathResource;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.jdbc.datasource.DriverManagerDataSource;

import com.tungph7.learnpostgres.AbstractContainerBaseTest;
import com.tungph7.learnpostgres.feature.fleet.dto.TextInLocale;
import com.tungph7.learnpostgres.feature.fleet.dto.VehicleTypeListResponse.VehicleType;
import com.tungph7.learnpostgres.feature.fleet.repository.PublicVehicleTypeRepository;
import com.tungph7.learnpostgres.feature.route.dto.PublicRouteListResponse.ImageRef;

/**
 * Seed loại xe của Development, {@code R__seed_dev_vehicle_types.sql} (PCAR-185; AC21 và NFR14 của
 * PCAR-154). Mỗi test chạy trên database riêng, tạo trong cùng container của {@link
 * AbstractContainerBaseTest} rồi xóa.
 *
 * <p>Seed chỉ chạy ở profile dev là việc của {@code DevSeedLocationTest}, và ảnh thử chỉ lên nơi
 * lưu ở profile dev là việc của {@code DevSeedImagesTest}.
 */
class DevVehicleTypeSeedMigrationTest extends AbstractContainerBaseTest {

  private static final String MIGRATIONS = "classpath:db/migration";
  private static final String DEV_SEED = "classpath:db/seed/dev";
  private static final String SEED_SCRIPT = "R__seed_dev_vehicle_types.sql";

  private static final String CAR_IMAGE_4 = "5eed" + "0".repeat(26) + "21";
  private static final String CAR_IMAGE_7 = "5eed" + "0".repeat(26) + "22";

  private static final List<String> ALL_AMENITIES =
      List.of("air-conditioning", "bottled-water", "phone-charger", "wifi", "child-seat");

  /** Mọi cột mà seed hay admin ghi, và mọi mẫu xe của loại xe, thành một dòng. */
  private static final String STATE =
      """
      SELECT to_jsonb(v) - 'updated_at'
             || jsonb_build_object('models',
                  (SELECT jsonb_object_agg(t.locale, t.model)
                   FROM app.vehicle_type_translations t WHERE t.vehicle_type = v.code))
      FROM app.vehicle_types v
      WHERE v.code = ?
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

  private static String state(JdbcClient jdbc, String code) {
    return jdbc.sql(STATE).param(code).query(String.class).single();
  }

  private static long count(JdbcClient jdbc, String sql) {
    return jdbc.sql(sql).query(Long.class).single();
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
  @DisplayName("AC21: Development có hai loại xe đủ ảnh, mẫu xe, hành lý và tiện nghi của bản vẽ")
  void seed_fillsInBothVehicleTypesAsInTheDesign() throws SQLException {
    withFreshDatabase(
        database -> {
          flyway(database, MIGRATIONS, DEV_SEED).migrate();

          assertThat(new PublicVehicleTypeRepository(jdbc(database)).vehicleTypes("en"))
              .containsExactly(
                  new VehicleType(
                      "seat-4",
                      4,
                      3,
                      new ImageRef(CAR_IMAGE_4, 1280, 720),
                      new TextInLocale("Toyota Vios, Hyundai Accent or similar", "en"),
                      2,
                      2,
                      ALL_AMENITIES),
                  new VehicleType(
                      "seat-7",
                      7,
                      6,
                      new ImageRef(CAR_IMAGE_7, 1280, 720),
                      new TextInLocale("Toyota Innova, Mitsubishi Xpander or similar", "en"),
                      3,
                      3,
                      ALL_AMENITIES));
        });
  }

  @Test
  @DisplayName("AC21: mẫu xe có ở cả 6 ngôn ngữ")
  void seed_givesTheModelsInEveryLanguage() throws SQLException {
    withFreshDatabase(
        database -> {
          flyway(database, MIGRATIONS, DEV_SEED).migrate();
          var repository = new PublicVehicleTypeRepository(jdbc(database));

          for (String locale : List.of("en", "vi", "ko", "zh", "ja", "fr")) {
            assertThat(repository.vehicleTypes(locale))
                .hasSize(2)
                .allSatisfy(type -> assertThat(type.model().locale()).isEqualTo(locale));
          }
        });
  }

  @Test
  @DisplayName("Seed không tăng version và không ghi lần lưu: trên admin vẫn là chưa ai lưu")
  void seed_leavesTheVersionAtZero() throws SQLException {
    withFreshDatabase(
        database -> {
          flyway(database, MIGRATIONS, DEV_SEED).migrate();

          assertThat(
                  count(
                      jdbc(database),
                      "SELECT count(*) FROM app.vehicle_types"
                          + " WHERE version = 0 AND saved_at IS NULL"))
              .isEqualTo(2);
        });
  }

  @Test
  @DisplayName("NFR14: hai ảnh thử đã gắn, là file JPEG ≤ 50 KB, đúng cỡ, rộng, cao của dòng")
  void seed_givesAttachedImagesThatMatchTheirFiles() throws SQLException {
    withFreshDatabase(
        database -> {
          flyway(database, MIGRATIONS, DEV_SEED).migrate();

          List<Map<String, Object>> images =
              jdbc(database)
                  .sql(
                      """
                      SELECT i.storage_key, i.width, i.height, i.byte_size,
                             i.attached_at IS NOT NULL AS attached, i.retired_at IS NULL AS in_use
                      FROM app.vehicle_types v
                      JOIN app.images i ON i.id = v.image_id
                      """)
                  .query()
                  .listOfRows();

          assertThat(images).hasSize(2);
          for (Map<String, Object> image : images) {
            byte[] bytes = seedImage((String) image.get("storage_key"));
            BufferedImage decoded = decode(bytes);
            assertThat(image).containsEntry("attached", true).containsEntry("in_use", true);
            assertThat(bytes.length)
                .isEqualTo(image.get("byte_size"))
                .isLessThanOrEqualTo(50 * 1024);
            assertThat(decoded.getWidth()).isEqualTo(image.get("width"));
            assertThat(decoded.getHeight()).isEqualTo(image.get("height"));
          }
        });
  }

  private static byte[] seedImage(String key) {
    try (var in = new ClassPathResource("db/seed/dev/images/" + key + ".jpg").getInputStream()) {
      return in.readAllBytes();
    } catch (IOException e) {
      throw new UncheckedIOException(e);
    }
  }

  private static BufferedImage decode(byte[] bytes) {
    try {
      return ImageIO.read(new ByteArrayInputStream(bytes));
    } catch (IOException e) {
      throw new UncheckedIOException(e);
    }
  }

  @Test
  @DisplayName("AC21: không có seed của dev, như Staging và Production: không thông số hay ảnh nào")
  void withoutTheSeed_theVehicleTypesAreEmpty() throws SQLException {
    withFreshDatabase(
        database -> {
          flyway(database, MIGRATIONS).migrate();
          JdbcClient jdbc = jdbc(database);

          assertThat(new PublicVehicleTypeRepository(jdbc).vehicleTypes("en"))
              .containsExactly(
                  new VehicleType("seat-4", 4, 3, null, null, null, null, List.of()),
                  new VehicleType("seat-7", 7, 6, null, null, null, null, List.of()));
          assertThat(count(jdbc, "SELECT count(*) FROM app.images")).isZero();
        });
  }

  @Test
  @DisplayName("NFR14: chạy lại seed không đè loại xe đã lưu trên admin, và không đưa ảnh cũ về")
  void rerun_afterASaveOnTheAdmin_keepsWhatWasSaved() throws SQLException {
    withFreshDatabase(
        database -> {
          flyway(database, MIGRATIONS, DEV_SEED).migrate();
          JdbcClient jdbc = jdbc(database);
          // Một lần lưu: gỡ ảnh, bớt tiện nghi, đổi mẫu xe và bỏ một ngôn ngữ; ảnh cũ đã bị dọn.
          jdbc.sql(
                  """
                  UPDATE app.vehicle_types
                  SET image_id = NULL, large_suitcases = 1, small_bags = 0, amenities = '{wifi}',
                      version = 1, saved_at = now(), updated_by = 'demo-admin'
                  WHERE code = 'seat-4'
                  """)
              .update();
          jdbc.sql(
                  "UPDATE app.vehicle_type_translations SET model = 'Demo Sedan'"
                      + " WHERE vehicle_type = 'seat-4'")
              .update();
          jdbc.sql(
                  "DELETE FROM app.vehicle_type_translations"
                      + " WHERE vehicle_type = 'seat-4' AND locale = 'fr'")
              .update();
          jdbc.sql("DELETE FROM app.images WHERE storage_key = ?").param(CAR_IMAGE_4).update();
          String saved = state(jdbc, "seat-4");

          rerunTheSeed(database);

          assertThat(state(jdbc, "seat-4")).isEqualTo(saved);
          assertThat(
                  jdbc.sql("SELECT count(*) FROM app.images WHERE storage_key = ?")
                      .param(CAR_IMAGE_4)
                      .query(Long.class)
                      .single())
              .isZero();
        });
  }

  @Test
  @DisplayName("Chạy lại seed khi chưa ai lưu: ghi lại giá trị thử, không dòng nào trùng")
  void rerun_whenNobodySaved_writesTheTestValuesAgain() throws SQLException {
    withFreshDatabase(
        database -> {
          flyway(database, MIGRATIONS, DEV_SEED).migrate();
          JdbcClient jdbc = jdbc(database);
          String seeded = state(jdbc, "seat-7");
          long images = count(jdbc, "SELECT count(*) FROM app.images");
          jdbc.sql(
                  "UPDATE app.vehicle_types SET large_suitcases = 9, amenities = '{}'"
                      + " WHERE code = 'seat-7'")
              .update();
          jdbc.sql(
                  "UPDATE app.vehicle_type_translations SET model = 'Old text'"
                      + " WHERE vehicle_type = 'seat-7' AND locale = 'en'")
              .update();

          rerunTheSeed(database);

          assertThat(state(jdbc, "seat-7")).isEqualTo(seeded);
          assertThat(count(jdbc, "SELECT count(*) FROM app.images")).isEqualTo(images);
        });
  }
}
