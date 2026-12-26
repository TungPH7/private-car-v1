package com.tungph7.learnpostgres.feature.site;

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
import org.flywaydb.core.api.output.MigrateResult;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.core.io.ClassPathResource;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.jdbc.datasource.DriverManagerDataSource;

import com.tungph7.learnpostgres.AbstractContainerBaseTest;

/**
 * V25 (PCAR-156; NFR12, NFR13 của PCAR-152, ADR-0010) chạy được trên DB trống và trên DB đang ở V24
 * có kênh; chỉ thêm; truy vấn của bản api trước vẫn đúng. Seed kênh thử của Development ghi khi
 * chưa ai lưu trên admin, và không đè khi đã có lần lưu.
 *
 * <p>Mỗi test tạo một database riêng trong container dùng chung, chạy Flyway với cấu hình như
 * {@code application.yml}, rồi xóa database đó. DB mà các test Spring dùng không bị đụng tới.
 */
class ContactSettingsMigrationTest extends AbstractContainerBaseTest {

  private static final String MIGRATIONS = "classpath:db/migration";
  private static final String DEV_SEED = "classpath:db/seed/dev";

  /** Các bảng mà V25 tạo; mọi bảng khác giữ nguyên, trừ ba cột mới của site_settings. */
  private static final String NEW_TABLES =
      "'contact_channels', 'contact_settings', 'contact_opening_messages', 'info_pages',"
          + " 'info_page_translations', 'faq_items', 'faq_translations', 'flyway_schema_history'";

  /** Cột, ràng buộc, index, trigger và hàm có trước V25, để so trước và sau khi V25 chạy. */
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
      SELECT p.code || ' ' || p.http_method || ' ' || p.path || ' ' || coalesce(rp.role_code, '-')
      FROM app.permissions p
      LEFT JOIN app.role_permissions rp ON rp.permission_code = p.code
      ORDER BY 1
      """;

  /** Truy vấn của {@code SiteSettingsRepository} ở bản api trước V25, nguyên văn. */
  private static final String SETTINGS_QUERY_OF_THE_PREVIOUS_RELEASE =
      """
      SELECT brand_name, holiday_theme_code,
             whatsapp_number, zalo_number, phone_number,
             messenger_id, kakaotalk_id, line_id,
             GREATEST(updated_at, holiday_theme_changed_at) AS updated_at
      FROM app.site_settings
      WHERE id = 1
      """;

  private static final String CHANNELS =
      """
      SELECT channel || ' ' || CASE WHEN is_enabled THEN 'on' ELSE 'off' END
             || ' ' || coalesce(value, '-')
      FROM app.contact_channels
      ORDER BY channel
      """;

  private static final String[] NO_CHANNEL = {
    "kakaotalk off -",
    "line off -",
    "messenger off -",
    "phone off -",
    "wechat off -",
    "whatsapp off -",
    "zalo off -"
  };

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

  private static List<String> strings(JdbcClient jdbc, String sql) {
    return jdbc.sql(sql).query(String.class).list();
  }

  private static Map<String, Object> row(JdbcClient jdbc, String sql) {
    return jdbc.sql(sql).query().singleRow();
  }

  // ---- V25 --------------------------------------------------------------------

  @Test
  @DisplayName(
      "DB trống: V25 chạy; 7 kênh tắt, cài đặt liên hệ trống, 6 tin nhắn, chưa có trang hay FAQ")
  void migratesAnEmptyDatabase() throws SQLException {
    withFreshDatabase(
        database -> {
          MigrateResult result = flyway(database, "25", MIGRATIONS).migrate();

          assertThat(result.success).isTrue();
          assertThat(result.targetSchemaVersion).isEqualTo("25");
          JdbcClient jdbc = jdbc(database);
          assertThat(strings(jdbc, CHANNELS)).containsExactly(NO_CHANNEL);
          assertThat(
                  row(
                          jdbc,
                          "SELECT address, map_embed_url, reply_from, reply_to, wechat_qr_image_id,"
                              + " saved_at FROM app.contact_settings")
                      .values())
              .containsOnlyNulls();
          assertThat(strings(jdbc, "SELECT locale FROM app.contact_opening_messages")).hasSize(6);
          assertThat(strings(jdbc, "SELECT code FROM app.info_pages")).isEmpty();
          assertThat(strings(jdbc, "SELECT id::text FROM app.faq_items")).isEmpty();
          assertThat(
                  strings(
                      jdbc,
                      "SELECT migration_name FROM app._app_migration_log"
                          + " WHERE migration_name LIKE 'V25\\_\\_%'"))
              .containsExactly("V25__create_info_pages_and_contact_settings");
        });
  }

  @Test
  @DisplayName(
      "DB ở V24 có vài kênh: kênh có giá trị thành kênh bật, cột NULL thành kênh tắt không giá trị;"
          + " thương hiệu, theme, version và sáu cột cũ giữ nguyên; chỉ thêm cột, bảng và quyền")
  void copiesTheChannelsOfADatabaseAtV24AndOnlyAdds() throws SQLException {
    withFreshDatabase(
        database -> {
          assertThat(flyway(database, "24", MIGRATIONS).migrate().targetSchemaVersion)
              .isEqualTo("24");
          JdbcClient jdbc = jdbc(database);
          jdbc.sql(
                  """
                  UPDATE app.site_settings
                  SET brand_name = 'Night Lantern', holiday_theme_code = 'christmas', version = 4,
                      whatsapp_number = '15555550100', phone_number = '15555550102',
                      line_id = 'lantern.line'
                  WHERE id = 1
                  """)
              .update();
          Map<String, Object> settingsBefore = row(jdbc, "SELECT * FROM app.site_settings");
          List<String> schemaBefore = strings(jdbc, SCHEMA);
          List<String> permissionsBefore = strings(jdbc, PERMISSIONS);

          MigrateResult result = flyway(database, "25", MIGRATIONS).migrate();

          assertThat(result.success).isTrue();
          assertThat(result.migrationsExecuted).isOne();
          assertThat(strings(jdbc, CHANNELS))
              .containsExactly(
                  "kakaotalk off -",
                  "line on lantern.line",
                  "messenger off -",
                  "phone on 15555550102",
                  "wechat off -",
                  "whatsapp on 15555550100",
                  "zalo off -");
          assertThat(row(jdbc, "SELECT * FROM app.site_settings"))
              .containsAllEntriesOf(settingsBefore);
          assertThat(strings(jdbc, SCHEMA))
              .containsAll(schemaBefore)
              .filteredOn(line -> !schemaBefore.contains(line))
              .hasSize(4)
              .allMatch(line -> line.contains("site_settings"))
              .anyMatch(line -> line.startsWith("column site_settings.contact_email "))
              .anyMatch(line -> line.startsWith("column site_settings.brand_version bigint NO 0"))
              .anyMatch(line -> line.startsWith("column site_settings.brand_saved_at "))
              .anyMatch(line -> line.contains("ck_site_settings_contact_email_format"));
          assertThat(strings(jdbc, PERMISSIONS))
              .containsAll(permissionsBefore)
              .filteredOn(line -> !permissionsBefore.contains(line))
              .containsExactly(
                  "info-page:manage PUT /api/v1/admin/info-pages/{page} ADMIN",
                  "site-settings:manage PUT /api/v1/admin/contact-settings ADMIN");
        });
  }

  @Test
  @DisplayName("DB ở V24 có đủ sáu kênh, như Development: sáu kênh bật, mỗi giá trị vào đúng kênh")
  void copiesEachOfTheSixColumnsToItsOwnChannel() throws SQLException {
    withFreshDatabase(
        database -> {
          flyway(database, "24", MIGRATIONS).migrate();
          JdbcClient jdbc = jdbc(database);
          jdbc.sql(
                  """
                  UPDATE app.site_settings
                  SET whatsapp_number = '15555550100', zalo_number = '15555550101',
                      phone_number = '15555550102', messenger_id = 'lantern.messenger',
                      kakaotalk_id = 'lantern.kakao', line_id = 'lantern.line'
                  WHERE id = 1
                  """)
              .update();

          flyway(database, "25", MIGRATIONS).migrate();

          assertThat(strings(jdbc, CHANNELS))
              .containsExactly(
                  "kakaotalk on lantern.kakao",
                  "line on lantern.line",
                  "messenger on lantern.messenger",
                  "phone on 15555550102",
                  "wechat off -",
                  "whatsapp on 15555550100",
                  "zalo on 15555550101");
        });
  }

  @Test
  @DisplayName("Truy vấn của bản api trước đọc và đổi theme đúng trên lược đồ mới (NFR12)")
  void theQueriesOfThePreviousReleaseStillWork() throws SQLException {
    withFreshDatabase(
        database -> {
          flyway(database, "24", MIGRATIONS).migrate();
          JdbcClient jdbc = jdbc(database);
          jdbc.sql(
                  "UPDATE app.site_settings SET whatsapp_number = '15555550100',"
                      + " line_id = 'lantern.line' WHERE id = 1")
              .update();
          Map<String, Object> before = row(jdbc, SETTINGS_QUERY_OF_THE_PREVIOUS_RELEASE);

          flyway(database, null, MIGRATIONS).migrate();

          assertThat(row(jdbc, SETTINGS_QUERY_OF_THE_PREVIOUS_RELEASE)).isEqualTo(before);
          // HolidayThemeRepository.changeSelection của bản trước: chỉ ghi cột theme và version.
          jdbc.sql(
                  """
                  UPDATE app.site_settings
                  SET holiday_theme_code = 'christmas', holiday_theme_changed_at = now(),
                      updated_by = 'previous-release', version = version + 1
                  WHERE id = 1
                  RETURNING holiday_theme_changed_at
                  """)
              .query()
              .singleRow();
          assertThat(row(jdbc, SETTINGS_QUERY_OF_THE_PREVIOUS_RELEASE))
              .containsEntry("holiday_theme_code", "christmas")
              .containsEntry("whatsapp_number", "15555550100")
              .containsEntry("line_id", "lantern.line");
          assertThat(
                  row(
                      jdbc,
                      "SELECT s.version, s.brand_version, c.version AS contact_version"
                          + " FROM app.site_settings s CROSS JOIN app.contact_settings c"))
              .containsEntry("version", 1L)
              .containsEntry("brand_version", 0L)
              .containsEntry("contact_version", 0L);
        });
  }

  // ---- seed của Development --------------------------------------------------------

  @Test
  @DisplayName(
      "AC31: seed Development cho đủ 7 kênh bật, địa chỉ, bản đồ, giờ, email, mã QR đã gắn; không"
          + " tăng version nào; sáu cột cũ là bản chép")
  void seed_givesEveryChannelAndTheContactInfoWithoutASave() throws SQLException {
    withFreshDatabase(
        database -> {
          flyway(database, null, MIGRATIONS, DEV_SEED).migrate();
          JdbcClient jdbc = jdbc(database);

          assertThat(strings(jdbc, CHANNELS))
              .containsExactly(
                  "kakaotalk on lanterndrivers.test",
                  "line on lanterndrivers.test",
                  "messenger on lanterndrivers.test",
                  "phone on 15555550102",
                  "wechat on lanterndrivers.test",
                  "whatsapp on 15555550100",
                  "zalo on 15555550101");
          Map<String, Object> contact =
              row(
                  jdbc,
                  """
                  SELECT c.address, c.map_embed_url, c.reply_from::text AS reply_from,
                         c.reply_to::text AS reply_to, c.version, c.saved_at,
                         s.contact_email, s.brand_name, s.brand_version, s.brand_saved_at,
                         s.version AS theme_version,
                         i.attached_at IS NOT NULL AS attached, i.retired_at IS NULL AS in_use
                  FROM app.contact_settings c
                  CROSS JOIN app.site_settings s
                  JOIN app.images i ON i.id = c.wechat_qr_image_id
                  """);
          assertThat(contact)
              .containsEntry("reply_from", "06:00:00")
              .containsEntry("reply_to", "22:00:00")
              .containsEntry("version", 0L)
              .containsEntry("saved_at", null)
              .containsEntry("brand_name", "Lantern Drivers")
              .containsEntry("brand_version", 0L)
              .containsEntry("brand_saved_at", null)
              .containsEntry("theme_version", 0L)
              .containsEntry("attached", true)
              .containsEntry("in_use", true);
          assertThat((String) contact.get("address")).contains("Huế");
          assertThat((String) contact.get("map_embed_url"))
              .contains("!2d107.57")
              .contains("!3d16.4");
          assertThat((String) contact.get("contact_email")).endsWith(".test");
          assertThatTheOldColumnsMirrorTheEnabledChannels(jdbc);
        });
  }

  @Test
  @DisplayName("Ảnh mã QR thử là file JPEG dọc ≤ 50 KB, đúng cỡ, rộng, cao của dòng")
  void seed_givesAQrImageThatMatchesItsFile() throws SQLException {
    withFreshDatabase(
        database -> {
          flyway(database, null, MIGRATIONS, DEV_SEED).migrate();

          Map<String, Object> image =
              row(
                  jdbc(database),
                  """
                  SELECT i.storage_key, i.width, i.height, i.byte_size
                  FROM app.contact_settings c
                  JOIN app.images i ON i.id = c.wechat_qr_image_id
                  """);

          byte[] bytes = seedImage((String) image.get("storage_key"));
          BufferedImage decoded = decode(bytes);
          assertThat(bytes.length).isEqualTo(image.get("byte_size")).isLessThanOrEqualTo(50 * 1024);
          assertThat(decoded.getWidth()).isEqualTo(image.get("width"));
          assertThat(decoded.getHeight())
              .isEqualTo(image.get("height"))
              .isGreaterThan(decoded.getWidth());
        });
  }

  @Test
  @DisplayName("DB ở V24 đã có seed sáu kênh cũ, như Development hôm nay: lên V25 rồi có đủ 7 kênh")
  void seed_onADatabaseWithTheOldChannels_addsWhatIsNew() throws SQLException {
    withFreshDatabase(
        database -> {
          flyway(database, "24", MIGRATIONS).migrate();
          JdbcClient jdbc = jdbc(database);
          jdbc.sql(
                  """
                  UPDATE app.site_settings
                  SET whatsapp_number = '15555550100', zalo_number = '15555550101',
                      phone_number = '15555550102', messenger_id = 'lanterndrivers.test',
                      kakaotalk_id = 'lanterndrivers.test', line_id = 'lanterndrivers.test',
                      updated_by = 'seed-dev'
                  WHERE id = 1
                  """)
              .update();

          flyway(database, null, MIGRATIONS, DEV_SEED).migrate();

          assertThat(strings(jdbc, CHANNELS)).hasSize(7).allMatch(line -> line.contains(" on "));
          assertThatTheOldColumnsMirrorTheEnabledChannels(jdbc);
        });
  }

  @Test
  @DisplayName("Chạy lại seed khi chưa ai lưu: ghi lại giá trị thử, không dòng nào trùng")
  void rerun_whenNobodySaved_writesTheTestValuesAgain() throws SQLException {
    withFreshDatabase(
        database -> {
          flyway(database, null, MIGRATIONS, DEV_SEED).migrate();
          JdbcClient jdbc = jdbc(database);
          long images = jdbc.sql("SELECT count(*) FROM app.images").query(Long.class).single();
          jdbc.sql("UPDATE app.contact_settings SET address = NULL").update();

          MigrateResult result = rerunTheSeed(database);

          assertThat(result.migrationsExecuted).isOne();
          assertThat(row(jdbc, "SELECT address, version FROM app.contact_settings"))
              .containsEntry("version", 0L)
              .doesNotContainEntry("address", null);
          assertThat(jdbc.sql("SELECT count(*) FROM app.images").query(Long.class).single())
              .isEqualTo(images);
        });
  }

  @Test
  @DisplayName(
      "Chạy lại seed sau một lần lưu form kênh (version > 0): kênh đã tắt vẫn tắt, không gì đổi")
  void rerun_afterASaveOfTheContactForm_keepsWhatWasSaved() throws SQLException {
    withFreshDatabase(
        database -> {
          flyway(database, null, MIGRATIONS, DEV_SEED).migrate();
          JdbcClient jdbc = jdbc(database);
          // Như một lần lưu của Story 9: tắt Zalo và WeChat, đổi số WhatsApp, gỡ mã QR.
          jdbc.sql(
                  "UPDATE app.contact_channels SET is_enabled = false"
                      + " WHERE channel IN ('zalo', 'wechat')")
              .update();
          jdbc.sql(
                  "UPDATE app.contact_channels SET value = '15555550199' WHERE channel ="
                      + " 'whatsapp'")
              .update();
          jdbc.sql(
                  "UPDATE app.images SET retired_at = now()"
                      + " WHERE id = (SELECT wechat_qr_image_id FROM app.contact_settings)")
              .update();
          jdbc.sql(
                  "UPDATE app.contact_settings SET address = NULL, reply_from = NULL,"
                      + " reply_to = NULL, map_embed_url = NULL, wechat_qr_image_id = NULL,"
                      + " version = 1, saved_at = now()")
              .update();
          jdbc.sql(
                  "UPDATE app.site_settings SET zalo_number = NULL,"
                      + " whatsapp_number = '15555550199', updated_by = 'owner'")
              .update();
          List<String> before = contactState(jdbc);

          MigrateResult result = rerunTheSeed(database);

          assertThat(result.migrationsExecuted).isOne();
          assertThat(contactState(jdbc)).isEqualTo(before);
        });
  }

  @Test
  @DisplayName("Chạy lại seed khi ảnh mã QR thử đã bị dọn sau một lần lưu: không tạo lại ảnh")
  void rerun_afterASave_doesNotBringTheQrImageBack() throws SQLException {
    withFreshDatabase(
        database -> {
          flyway(database, null, MIGRATIONS, DEV_SEED).migrate();
          JdbcClient jdbc = jdbc(database);
          UUID image =
              jdbc.sql("SELECT wechat_qr_image_id FROM app.contact_settings")
                  .query(UUID.class)
                  .single();
          jdbc.sql("UPDATE app.contact_settings SET wechat_qr_image_id = NULL, version = 1")
              .update();
          jdbc.sql("DELETE FROM app.images WHERE id = ?").param(image).update();

          rerunTheSeed(database);

          assertThat(
                  jdbc.sql("SELECT count(*) FROM app.images WHERE id = ?")
                      .param(image)
                      .query(Long.class)
                      .single())
              .isZero();
        });
  }

  @Test
  @DisplayName("Email đã lưu ở form thương hiệu (brand_version > 0) không bị seed đè")
  void rerun_afterASaveOfTheBrandForm_keepsTheEmail() throws SQLException {
    withFreshDatabase(
        database -> {
          flyway(database, null, MIGRATIONS, DEV_SEED).migrate();
          JdbcClient jdbc = jdbc(database);
          jdbc.sql(
                  "UPDATE app.site_settings SET brand_name = 'Night Lantern', contact_email = NULL,"
                      + " brand_version = 1, brand_saved_at = now()")
              .update();

          rerunTheSeed(database);

          assertThat(
                  row(
                      jdbc,
                      "SELECT brand_name, contact_email, brand_version FROM app.site_settings"))
              .containsEntry("brand_name", "Night Lantern")
              .containsEntry("contact_email", null)
              .containsEntry("brand_version", 1L);
          assertThatTheOldColumnsMirrorTheEnabledChannels(jdbc);
        });
  }

  /** Flyway chạy lại seed khi nội dung file đổi: đổi checksum đã ghi thay cho sửa file. */
  private static MigrateResult rerunTheSeed(String database) {
    jdbc(database)
        .sql(
            "UPDATE app.flyway_schema_history SET checksum = checksum + 1"
                + " WHERE script = 'R__seed_dev_contact_channels.sql'")
        .update();
    return flyway(database, null, MIGRATIONS, DEV_SEED).migrate();
  }

  /** Mọi giá trị của cài đặt liên hệ và thương hiệu, trừ hai form kia. */
  private static List<String> contactState(JdbcClient jdbc) {
    return strings(
        jdbc,
        """
        SELECT 'channel ' || c::text FROM app.contact_channels c
        UNION ALL SELECT 'contact ' || c::text FROM app.contact_settings c
        UNION ALL SELECT 'message ' || m::text FROM app.contact_opening_messages m
        UNION ALL SELECT 'image ' || i::text FROM app.images i
        UNION ALL
        SELECT 'old columns ' || concat_ws(' ', whatsapp_number, zalo_number, phone_number,
                                           messenger_id, kakaotalk_id, line_id, updated_by)
        FROM app.site_settings
        ORDER BY 1
        """);
  }

  /** Sáu cột cũ: giá trị của kênh đang bật, NULL khi kênh tắt (ADR-0010). */
  private static void assertThatTheOldColumnsMirrorTheEnabledChannels(JdbcClient jdbc) {
    List<String> enabled =
        strings(
            jdbc,
            "SELECT channel || ' ' || value FROM app.contact_channels"
                + " WHERE is_enabled AND channel <> 'wechat' ORDER BY 1");

    assertThat(
            strings(
                jdbc,
                """
                SELECT old.channel || ' ' || old.value
                FROM app.site_settings s
                CROSS JOIN LATERAL (VALUES
                    ('whatsapp', s.whatsapp_number), ('zalo', s.zalo_number),
                    ('phone', s.phone_number), ('messenger', s.messenger_id),
                    ('kakaotalk', s.kakaotalk_id), ('line', s.line_id)) AS old (channel, value)
                WHERE old.value IS NOT NULL
                ORDER BY 1
                """))
        .isNotEmpty()
        .isEqualTo(enabled);
  }

  private static byte[] seedImage(String key) {
    try (var in = new ClassPathResource("db/seed/dev/images/" + key + ".jpg").getInputStream()) {
      return in.readAllBytes();
    } catch (IOException e) {
      throw new UncheckedIOException(e);
    }
  }

  private static BufferedImage decode(byte[] jpeg) {
    try {
      BufferedImage image = ImageIO.read(new ByteArrayInputStream(jpeg));
      assertThat(image).as("a JPEG ImageIO can read").isNotNull();
      return image;
    } catch (IOException e) {
      throw new UncheckedIOException(e);
    }
  }
}
