package com.tungph7.learnpostgres.feature.route;

import static org.assertj.core.api.Assertions.assertThat;

import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.SQLException;
import java.sql.Statement;
import java.util.Arrays;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import java.util.function.Consumer;

import javax.imageio.ImageIO;

import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.core.io.Resource;
import org.springframework.core.io.support.PathMatchingResourcePatternResolver;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.jdbc.datasource.DriverManagerDataSource;

import com.tungph7.learnpostgres.AbstractContainerBaseTest;

/**
 * Dữ liệu thử của Development (PCAR-61; AC46, NFR21 của PCAR-52): {@code
 * db/seed/dev/R__seed_dev_routes.sql} chỉ vào DB khi Flyway có location {@code
 * classpath:db/seed/dev}, mà chỉ profile {@code dev} có ({@code DevSeedLocationTest}).
 *
 * <p>Mỗi test tạo một database riêng trong container dùng chung, chạy Flyway với cấu hình như
 * {@code application.yml}, rồi xóa database đó. DB mà các test Spring dùng không bị đụng tới.
 */
class DevRouteSeedMigrationTest extends AbstractContainerBaseTest {

  private static final String MIGRATIONS = "classpath:db/migration";
  private static final String DEV_SEED = "classpath:db/seed/dev";
  private static final String SEED_SCRIPT = "R__seed_dev_routes.sql";

  /**
   * Đầu chung của id cố định của seed; chữ số tiếp theo là loại dòng: 1 địa điểm, 2 tuyến, 3 ảnh.
   * Seed tour dùng 4 tới 8, nên các test ở đây chỉ đếm dòng của seed tuyến.
   */
  private static final String ROUTE_SEED_IDS = "01970000-0000-7000-8000-000000000";

  private static final UUID DA_NANG = UUID.fromString("01970000-0000-7000-8000-000000000101");
  private static final UUID DA_NANG_TO_HOI_AN =
      UUID.fromString("01970000-0000-7000-8000-000000000201");
  private static final UUID HUE_TO_DA_NANG =
      UUID.fromString("01970000-0000-7000-8000-000000000207");

  /** Một dòng mỗi tuyến, theo thứ tự: đi → đến (tên en), hiện, bản Đã đăng, loại xe có giá, bìa. */
  private static final String ROUTES =
      """
      SELECT o.name || ' → ' || d.name
             || ' | ' || CASE WHEN r.is_visible THEN 'visible' ELSE 'hidden' END
             || ' | ' || coalesce((SELECT string_agg(t.locale, ',' ORDER BY t.locale)
                                   FROM app.route_translations t
                                   WHERE t.route_id = r.id AND t.status = 'PUBLISHED'), '-')
             || ' | ' || coalesce((SELECT string_agg(p.vehicle_type || '=' || p.price_vnd, ','
                                                     ORDER BY p.vehicle_type)
                                   FROM app.route_prices p WHERE p.route_id = r.id), '-')
             || ' | ' || r.distance_km || ' km ' || r.duration_minutes || ' min'
             || ' | ' || CASE WHEN r.cover_image_id IS NULL THEN 'no cover' ELSE 'cover' END
      FROM app.routes r
      JOIN app.place_translations o ON o.place_id = r.origin_place_id AND o.locale = 'en'
      JOIN app.place_translations d ON d.place_id = r.destination_place_id AND d.locale = 'en'
      ORDER BY r.position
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

  /** DB mới, đã chạy mọi migration và seed của dev. */
  private static void withSeededDatabase(Consumer<JdbcClient> body) throws SQLException {
    withFreshDatabase(
        database -> {
          flyway(database, MIGRATIONS, DEV_SEED).migrate();
          body.accept(jdbc(database));
        });
  }

  private static JdbcClient jdbc(String database) {
    return JdbcClient.create(
        new DriverManagerDataSource(url(database), POSTGRES.getUsername(), POSTGRES.getPassword()));
  }

  private static List<String> lines(JdbcClient jdbc, String sql) {
    return jdbc.sql(sql).query(String.class).list();
  }

  /** Lần chạy sau: Flyway chạy lại một migration repeatable khi checksum của file đổi. */
  private static void changeTheChecksumOfTheSeed(JdbcClient jdbc) {
    assertThat(
            jdbc.sql(
                    "UPDATE app.flyway_schema_history SET checksum = checksum + 1 WHERE script = ?")
                .param(SEED_SCRIPT)
                .update())
        .isOne();
  }

  @Test
  @DisplayName("Không có location seed của dev: không địa điểm, tuyến, ảnh nào; tỷ giá trống")
  void migrate_withoutTheDevLocation_seedsNoPlaceRouteImageOrRate() throws SQLException {
    withFreshDatabase(
        database -> {
          flyway(database, MIGRATIONS).migrate();

          JdbcClient jdbc = jdbc(database);
          assertThat(
                  jdbc.sql(
                          "SELECT count(*) FROM app.places"
                              + " UNION ALL SELECT count(*) FROM app.routes"
                              + " UNION ALL SELECT count(*) FROM app.images"
                              + " UNION ALL SELECT count(*) FROM app.route_slug_redirects")
                      .query(Long.class)
                      .list())
              .containsOnly(0L);
          assertThat(
                  jdbc.sql("SELECT vnd_per_usd FROM app.usd_exchange_rate")
                      .query(Integer.class)
                      .optional())
              .isEmpty();
        });
  }

  @Test
  @DisplayName(
      "Với location seed của dev: seed tuyến chạy, sau kênh liên hệ và FAQ, trước seed tour")
  void migrate_withTheDevLocation_runsTheRouteSeed() throws SQLException {
    withFreshDatabase(
        database -> {
          flyway(database, MIGRATIONS).migrate();

          var result = flyway(database, MIGRATIONS, DEV_SEED).migrate();

          assertThat(result.success).isTrue();
          assertThat(
                  result.migrations.stream()
                      .map(migration -> migration.description.toLowerCase(Locale.ROOT))
                      .toList())
              .containsExactly(
                  "seed dev contact channels",
                  "seed dev drivers",
                  "seed dev faq",
                  "seed dev routes",
                  "seed dev tours",
                  "seed dev vehicle types");
        });
  }

  @Test
  @DisplayName(
      "AC46: 7 địa điểm có tên ở 6 ngôn ngữ; Sân bay Đà Nẵng có dấu sân bay và đoạn Đón sân bay"
          + " ở 6 ngôn ngữ")
  void seed_givesThePlacesOfAc46() throws SQLException {
    withSeededDatabase(
        jdbc -> {
          assertThat(
                  lines(
                      jdbc,
                      """
                      SELECT t.name || ' | ' || CASE WHEN p.is_airport THEN 'airport' ELSE '-' END
                             || ' | ' || (SELECT count(*) FROM app.place_translations a
                                          WHERE a.place_id = p.id)
                             || ' | ' || (SELECT count(*) FROM app.place_translations a
                                          WHERE a.place_id = p.id AND a.pickup_where IS NOT NULL)
                             || ' | ' || CASE WHEN p.image_id IS NULL THEN 'no image'
                                              ELSE 'image' END
                             || ' | ' || (SELECT count(*) FROM app.place_translations a
                                          WHERE a.place_id = p.id AND a.description IS NOT NULL)
                      FROM app.places p
                      JOIN app.place_translations t ON t.place_id = p.id AND t.locale = 'en'
                      WHERE p.id::text LIKE '01970000-0000-7000-8000-0000000001%'
                      ORDER BY p.id
                      """))
              .containsExactly(
                  "Da Nang | - | 6 | 0 | no image | 0",
                  "Hoi An | - | 6 | 0 | no image | 0",
                  "Hue | - | 6 | 0 | no image | 0",
                  "Da Nang Airport | airport | 6 | 6 | no image | 0",
                  "Lang Co | - | 6 | 0 | image | 6",
                  "Hai Van Pass | - | 6 | 0 | image | 6",
                  "Marble Mountains | - | 6 | 0 | no image | 0");
          assertThat(
                  lines(
                      jdbc,
                      "SELECT name FROM app.place_translations WHERE locale = 'vi'"
                          + " AND place_id::text LIKE '"
                          + ROUTE_SEED_IDS
                          + "1%' ORDER BY place_id"))
              .containsExactly(
                  "Đà Nẵng",
                  "Hội An",
                  "Huế",
                  "Sân bay Đà Nẵng",
                  "Lăng Cô",
                  "Đèo Hải Vân",
                  "Ngũ Hành Sơn");
        });
  }

  @Test
  @DisplayName(
      "AC46: các tuyến theo thứ tự, tuyến Ẩn, tuyến không có vi, Đà Nẵng → Huế chỉ giá 4 chỗ và"
          + " không bìa, giá tròn")
  void seed_givesTheRoutesOfAc46() throws SQLException {
    withSeededDatabase(
        jdbc ->
            assertThat(lines(jdbc, ROUTES))
                .containsExactly(
                    "Da Nang → Hoi An | visible | en,fr,ja,ko,vi,zh"
                        + " | seat-4=400000,seat-7=500000 | 30 km 60 min | cover",
                    "Da Nang Airport → Hoi An | visible | en,fr,ja,ko,vi,zh"
                        + " | seat-4=500000,seat-7=600000 | 35 km 50 min | cover",
                    "Hue → Hoi An | visible | en,fr,ja,ko,vi,zh"
                        + " | seat-4=1200000,seat-7=1500000 | 120 km 180 min | cover",
                    "Hoi An → Da Nang | visible | en,fr,ja,ko,vi,zh"
                        + " | seat-4=400000,seat-7=500000 | 30 km 60 min | cover",
                    "Da Nang Airport → Da Nang | visible | en,fr,ja,ko,vi,zh"
                        + " | seat-4=300000,seat-7=400000 | 5 km 20 min | cover",
                    "Da Nang → Hue | visible | en,fr,ja,ko,vi,zh"
                        + " | seat-4=1200000 | 100 km 150 min | no cover",
                    "Hoi An → Hue | visible | en,fr,ko"
                        + " | seat-4=1300000,seat-7=1600000 | 125 km 180 min | cover",
                    "Hue → Da Nang | hidden | en,fr,ja,ko,vi,zh"
                        + " | seat-4=1200000,seat-7=1500000 | 100 km 150 min | cover"));
  }

  @Test
  @DisplayName("Hội An → Huế: không có bản vi; bản zh là Nháp, không có trong danh sách Đã đăng")
  void seed_givesARouteWithoutVietnameseAndADraft() throws SQLException {
    withSeededDatabase(
        jdbc ->
            assertThat(
                    lines(
                        jdbc,
                        """
                        SELECT t.locale || ' ' || t.status || ' ' || coalesce(t.slug, '-')
                               || ' ' || CASE WHEN t.published_at IS NULL THEN 'unpublished'
                                              ELSE 'published' END
                        FROM app.route_translations t
                        WHERE t.route_id = '01970000-0000-7000-8000-000000000208'
                        ORDER BY t.locale
                        """))
                .containsExactly(
                    "en PUBLISHED hoi-an-to-hue published",
                    "fr PUBLISHED hoi-an-a-hue published",
                    "ko PUBLISHED hoi-an-to-hue published",
                    "zh DRAFT hoi-an-to-hue unpublished"));
  }

  @Test
  @DisplayName(
      "Slug theo quy tắc của mục SEO: en, ko, zh, ja dùng slug tiếng Anh, vi và fr có slug riêng")
  void seed_givesTheSlugsOfTheSeoRule() throws SQLException {
    withSeededDatabase(
        jdbc ->
            assertThat(
                    lines(
                        jdbc,
                        """
                        SELECT string_agg(t.locale || '=' || t.slug, ' ' ORDER BY l.position)
                        FROM app.routes r
                        JOIN app.route_translations t ON t.route_id = r.id
                        JOIN app.locales l ON l.code = t.locale
                        WHERE t.status = 'PUBLISHED'
                        GROUP BY r.position
                        ORDER BY r.position
                        """))
                .containsExactly(
                    "en=da-nang-to-hoi-an vi=da-nang-di-hoi-an ko=da-nang-to-hoi-an"
                        + " zh=da-nang-to-hoi-an ja=da-nang-to-hoi-an fr=da-nang-a-hoi-an",
                    "en=da-nang-airport-to-hoi-an vi=san-bay-da-nang-di-hoi-an"
                        + " ko=da-nang-airport-to-hoi-an zh=da-nang-airport-to-hoi-an"
                        + " ja=da-nang-airport-to-hoi-an fr=aeroport-da-nang-a-hoi-an",
                    "en=hue-to-hoi-an vi=hue-di-hoi-an ko=hue-to-hoi-an zh=hue-to-hoi-an"
                        + " ja=hue-to-hoi-an fr=hue-a-hoi-an",
                    "en=hoi-an-to-da-nang vi=hoi-an-di-da-nang ko=hoi-an-to-da-nang"
                        + " zh=hoi-an-to-da-nang ja=hoi-an-to-da-nang fr=hoi-an-a-da-nang",
                    "en=da-nang-airport-to-da-nang vi=san-bay-da-nang-di-da-nang"
                        + " ko=da-nang-airport-to-da-nang zh=da-nang-airport-to-da-nang"
                        + " ja=da-nang-airport-to-da-nang fr=aeroport-da-nang-a-da-nang",
                    "en=da-nang-to-hue vi=da-nang-di-hue ko=da-nang-to-hue zh=da-nang-to-hue"
                        + " ja=da-nang-to-hue fr=da-nang-a-hue",
                    "en=hoi-an-to-hue ko=hoi-an-to-hue fr=hoi-an-a-hue",
                    "en=hue-to-da-nang vi=hue-di-da-nang ko=hue-to-da-nang zh=hue-to-da-nang"
                        + " ja=hue-to-da-nang fr=hue-a-da-nang"));
  }

  @Test
  @DisplayName("Tên tuyến, title và meta description của en và vi theo bảng Ví dụ của USR-ROUT02")
  void seed_givesTheEnglishAndVietnameseTextOfTheSeoExamples() throws SQLException {
    withSeededDatabase(
        jdbc ->
            assertThat(
                    lines(
                        jdbc,
                        """
                        SELECT t.slug || ' | ' || t.name || ' | ' || t.seo_title
                               || ' | ' || t.seo_description
                        FROM app.route_translations t
                        WHERE t.locale IN ('en', 'vi')
                          AND t.slug IN ('da-nang-to-hoi-an', 'da-nang-di-hoi-an',
                                         'hue-to-hoi-an', 'hue-di-hoi-an',
                                         'da-nang-airport-to-hoi-an', 'san-bay-da-nang-di-hoi-an',
                                         'da-nang-airport-to-da-nang',
                                         'san-bay-da-nang-di-da-nang')
                        ORDER BY t.route_id, t.locale
                        """))
                .containsExactly(
                    "da-nang-to-hoi-an | Da Nang to Hoi An private car"
                        + " | Da Nang to Hoi An Private Car with Driver"
                        + " | Da Nang to Hoi An by private car: about 1 hour, 30 km. Fixed price"
                        + " per car in a 4- or 7-seat car, with a local driver. Message us to"
                        + " book your ride today.",
                    "da-nang-di-hoi-an | Xe riêng Đà Nẵng đi Hội An"
                        + " | Xe riêng Đà Nẵng đi Hội An có tài xế"
                        + " | Xe riêng Đà Nẵng đi Hội An: khoảng 1 giờ, 30 km. Giá cố định theo"
                        + " xe, chọn xe 4 chỗ hoặc 7 chỗ, tài xế địa phương. Nhắn tin cho chúng"
                        + " tôi để đặt xe hôm nay.",
                    "hue-to-hoi-an | Hue to Hoi An private car"
                        + " | Hue to Hoi An Private Car with Driver"
                        + " | Hue to Hoi An by private car over the Hai Van Pass: about 3 hours,"
                        + " 120 km. Fixed price per car, 4- or 7-seat, with stops. Message us to"
                        + " book your ride today.",
                    "hue-di-hoi-an | Xe riêng Huế đi Hội An"
                        + " | Xe riêng Huế đi Hội An qua đèo Hải Vân"
                        + " | Xe riêng Huế đi Hội An qua đèo Hải Vân: khoảng 3 giờ, 120 km. Giá"
                        + " cố định theo xe 4 chỗ hoặc 7 chỗ, có điểm dừng ngắm cảnh. Nhắn tin"
                        + " để đặt xe hôm nay.",
                    "da-nang-airport-to-hoi-an | Da Nang Airport to Hoi An private transfer"
                        + " | Da Nang Airport to Hoi An Private Transfer"
                        + " | Da Nang Airport to Hoi An private transfer, with pickup after you"
                        + " land. Fixed price per car, 4- or 7-seat, local driver. Message us to"
                        + " book your ride today.",
                    "san-bay-da-nang-di-hoi-an | Xe đưa đón sân bay Đà Nẵng đi Hội An"
                        + " | Xe sân bay Đà Nẵng đi Hội An có tài xế"
                        + " | Xe đưa đón từ sân bay Đà Nẵng đi Hội An, tài xế đón bạn sau khi hạ"
                        + " cánh. Giá cố định theo xe 4 chỗ hoặc 7 chỗ. Nhắn tin cho chúng tôi"
                        + " để đặt xe hôm nay.",
                    "da-nang-airport-to-da-nang | Da Nang airport transfer"
                        + " | Da Nang Airport Transfer, Private Car"
                        + " | Da Nang airport transfer by private car: about 20 minutes to the"
                        + " city, fixed price per car in a 4- or 7-seat car. Message us to book"
                        + " your pickup today.",
                    "san-bay-da-nang-di-da-nang | Xe đưa đón sân bay Đà Nẵng"
                        + " | Xe đưa đón sân bay Đà Nẵng, xe riêng"
                        + " | Xe đưa đón sân bay Đà Nẵng về trung tâm thành phố bằng xe riêng:"
                        + " khoảng 20 phút, giá cố định theo xe 4 chỗ hoặc 7 chỗ. Nhắn tin để"
                        + " đặt xe đón bạn hôm nay."));
  }

  @Test
  @DisplayName("Tên tuyến và title của ko và fr theo bảng Ví dụ của USR-ROUT02")
  void seed_givesTheKoreanAndFrenchNamesAndTitlesOfTheSeoExamples() throws SQLException {
    withSeededDatabase(
        jdbc ->
            assertThat(
                    lines(
                        jdbc,
                        """
                        SELECT t.locale || ' | ' || t.name || ' | ' || t.seo_title
                        FROM app.route_translations t
                        WHERE t.locale IN ('ko', 'fr')
                          AND t.route_id IN ('01970000-0000-7000-8000-000000000201',
                                             '01970000-0000-7000-8000-000000000203',
                                             '01970000-0000-7000-8000-000000000204',
                                             '01970000-0000-7000-8000-000000000205')
                        ORDER BY t.route_id, t.locale
                        """))
                .containsExactly(
                    "fr | Voiture privée de Da Nang à Hoi An | Transfert privé de Da Nang à Hoi"
                        + " An",
                    "ko | 다낭에서 호이안까지 단독 차량 | 다낭 호이안 단독 차량, 기사 포함",
                    "fr | Voiture privée de Hué à Hoi An | Transfert privé de Hué à Hoi An",
                    "ko | 후에에서 호이안까지 단독 차량 | 후에 호이안 단독 차량, 기사 포함",
                    "fr | Transfert privé de l'aéroport de Da Nang à Hoi An"
                        + " | Transfert aéroport Da Nang à Hoi An",
                    "ko | 다낭공항에서 호이안까지 픽업 차량 | 다낭공항 호이안 픽업 차량",
                    "fr | Transfert privé depuis l'aéroport de Da Nang"
                        + " | Transfert aéroport de Da Nang",
                    "ko | 다낭공항 픽업 샌딩 | 다낭공항 픽업 샌딩 단독 차량"));
  }

  @Test
  @DisplayName(
      "Huế → Hội An dừng ở Lăng Cô, đèo Hải Vân, Ngũ Hành Sơn theo thứ tự; tuyến khác không dừng")
  void seed_givesTheStopsOfHueToHoiAn() throws SQLException {
    withSeededDatabase(
        jdbc ->
            assertThat(
                    lines(
                        jdbc,
                        """
SELECT o.name || ' → ' || d.name || ': ' || s.position || ' ' || p.name
FROM app.route_stops s
JOIN app.routes r ON r.id = s.route_id
JOIN app.place_translations o
  ON o.place_id = r.origin_place_id AND o.locale = 'en'
JOIN app.place_translations d
  ON d.place_id = r.destination_place_id AND d.locale = 'en'
JOIN app.place_translations p ON p.place_id = s.place_id AND p.locale = 'en'
ORDER BY r.position, s.position
"""))
                .containsExactly(
                    "Hue → Hoi An: 1 Lang Co",
                    "Hue → Hoi An: 2 Hai Van Pass",
                    "Hue → Hoi An: 3 Marble Mountains"));
  }

  @Test
  @DisplayName(
      "Đà Nẵng → Huế không có đoạn giới thiệu và không có Giá không gồm; tuyến khác có cả hai")
  void seed_givesARouteWithoutIntroOrExcludedList() throws SQLException {
    withSeededDatabase(
        jdbc -> {
          assertThat(
                  lines(
                      jdbc,
                      """
                      SELECT t.locale || ' ' || coalesce(t.intro, '-') || ' '
                             || cardinality(t.included) || ' ' || cardinality(t.excluded)
                      FROM app.route_translations t
                      WHERE t.route_id = '01970000-0000-7000-8000-000000000206'
                      ORDER BY t.locale
                      """))
              .containsExactly(
                  "en - 3 0", "fr - 3 0", "ja - 3 0", "ko - 3 0", "vi - 3 0", "zh - 3 0");
          assertThat(
                  jdbc.sql(
                          """
                          SELECT count(*) FROM app.route_translations
                          WHERE route_id <> '01970000-0000-7000-8000-000000000206'
                            AND status = 'PUBLISHED'
                            AND (intro IS NULL OR cardinality(included) = 0
                                 OR cardinality(excluded) = 0)
                          """)
                      .query(Long.class)
                      .single())
              .isZero();
        });
  }

  @Test
  @DisplayName("Slug en cũ danang-to-hoi-an chuyển tới tuyến Đà Nẵng → Hội An; tỷ giá 26.000")
  void seed_givesTheOldSlugAndTheExchangeRate() throws SQLException {
    withSeededDatabase(
        jdbc -> {
          assertThat(
                  jdbc.sql("SELECT locale, slug, route_id FROM app.route_slug_redirects")
                      .query()
                      .listOfRows())
              .containsExactly(
                  Map.of(
                      "locale", "en", "slug", "danang-to-hoi-an", "route_id", DA_NANG_TO_HOI_AN));
          assertThat(
                  jdbc.sql("SELECT vnd_per_usd FROM app.usd_exchange_rate WHERE id = 1")
                      .query(Integer.class)
                      .single())
              .isEqualTo(26_000);
        });
  }

  @Test
  @DisplayName(
      "Ảnh thử: 9 dòng của tuyến đã gắn với key cố định; mỗi dòng có file JPEG ≤ 50 KB đúng cỡ,"
          + " rộng, cao; không file nào thừa, kể cả ảnh của seed khác")
  void seed_givesAttachedImagesThatMatchTheirFiles() throws SQLException {
    withSeededDatabase(
        jdbc -> {
          List<Map<String, Object>> images =
              jdbc.sql(
                      """
                      SELECT storage_key, width, height, byte_size,
                             attached_at IS NOT NULL AS attached, retired_at IS NULL AS in_use
                      FROM app.images
                      WHERE id::text LIKE '01970000-0000-7000-8000-0000000003%'
                      ORDER BY storage_key
                      """)
                  .query()
                  .listOfRows();
          Resource[] files = seedImageFiles();

          assertThat(images).hasSize(9);
          assertThat(Arrays.stream(files).map(Resource::getFilename).sorted().toList())
              .isEqualTo(
                  lines(jdbc, "SELECT storage_key || '.jpg' FROM app.images ORDER BY storage_key"));
          for (Map<String, Object> image : images) {
            byte[] bytes = bytesOf(DEV_SEED_IMAGES + image.get("storage_key") + ".jpg");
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

  private static final String DEV_SEED_IMAGES = "classpath:db/seed/dev/images/";

  private static Resource[] seedImageFiles() {
    try {
      return new PathMatchingResourcePatternResolver().getResources(DEV_SEED_IMAGES + "*.jpg");
    } catch (IOException e) {
      throw new UncheckedIOException(e);
    }
  }

  private static byte[] bytesOf(String location) {
    try (var in =
        new PathMatchingResourcePatternResolver().getResource(location).getInputStream()) {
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

  @Test
  @DisplayName(
      "Chạy lại seed: tuyến, địa điểm và tỷ giá QA đã sửa giữ nguyên; tuyến QA đã xóa được tạo"
          + " lại, sau tuyến QA đã thêm")
  void rerun_keepsWhatQaChangedAndRecreatesWhatIsMissing() throws SQLException {
    withFreshDatabase(
        database -> {
          flyway(database, MIGRATIONS, DEV_SEED).migrate();
          JdbcClient jdbc = jdbc(database);
          // QA sửa một tuyến: quãng đường, tên en, bỏ giá 7 chỗ.
          jdbc.sql("UPDATE app.routes SET distance_km = 31, version = 1 WHERE id = ?")
              .param(DA_NANG_TO_HOI_AN)
              .update();
          jdbc.sql(
                  "UPDATE app.route_translations SET name = 'QA route'"
                      + " WHERE route_id = ? AND locale = 'en'")
              .param(DA_NANG_TO_HOI_AN)
              .update();
          jdbc.sql("DELETE FROM app.route_prices WHERE route_id = ? AND vehicle_type = 'seat-7'")
              .param(DA_NANG_TO_HOI_AN)
              .update();
          // QA sửa một địa điểm, xóa tỷ giá, xóa một tuyến rồi thêm tuyến của mình vào chỗ của nó.
          jdbc.sql(
                  "UPDATE app.place_translations SET name = 'QA place'"
                      + " WHERE place_id = ? AND locale = 'en'")
              .param(DA_NANG)
              .update();
          jdbc.sql("UPDATE app.usd_exchange_rate SET vnd_per_usd = NULL, version = 1").update();
          int hiddenPosition =
              jdbc.sql("SELECT position FROM app.routes WHERE id = ?")
                  .param(HUE_TO_DA_NANG)
                  .query(Integer.class)
                  .single();
          jdbc.sql("DELETE FROM app.routes WHERE id = ?").param(HUE_TO_DA_NANG).update();
          jdbc.sql(
                  """
                  INSERT INTO app.routes (origin_place_id, destination_place_id, distance_km,
                                          duration_minutes, position)
                  VALUES ('01970000-0000-7000-8000-000000000102',
                          '01970000-0000-7000-8000-000000000101', 30, 60, ?)
                  """)
              .param(hiddenPosition)
              .update();
          changeTheChecksumOfTheSeed(jdbc);

          var result = flyway(database, MIGRATIONS, DEV_SEED).migrate();

          assertThat(result.success).isTrue();
          assertThat(result.migrationsExecuted).isOne();
          assertThat(
                  jdbc.sql(
                          """
                          SELECT r.distance_km || ' ' || t.name || ' '
                                 || (SELECT string_agg(vehicle_type, ',') FROM app.route_prices
                                     WHERE route_id = r.id)
                          FROM app.routes r
                          JOIN app.route_translations t ON t.route_id = r.id AND t.locale = 'en'
                          WHERE r.id = ?
                          """)
                      .param(DA_NANG_TO_HOI_AN)
                      .query(String.class)
                      .single())
              .isEqualTo("31 QA route seat-4");
          assertThat(
                  jdbc.sql(
                          "SELECT name FROM app.place_translations"
                              + " WHERE place_id = ? AND locale = 'en'")
                      .param(DA_NANG)
                      .query(String.class)
                      .single())
              .isEqualTo("QA place");
          assertThat(
                  jdbc.sql("SELECT vnd_per_usd FROM app.usd_exchange_rate")
                      .query(Integer.class)
                      .optional())
              .isEmpty();
          assertThat(
                  jdbc.sql(
                          """
                          SELECT r.position || ' ' || r.is_visible || ' '
                                 || (SELECT count(*) FROM app.route_translations t
                                     WHERE t.route_id = r.id)
                                 || ' ' || (SELECT count(*) FROM app.route_prices p
                                            WHERE p.route_id = r.id)
                          FROM app.routes r WHERE r.id = ?
                          """)
                      .param(HUE_TO_DA_NANG)
                      .query(String.class)
                      .single())
              .isEqualTo((hiddenPosition + 1) + " false 6 2");
          assertThat(
                  jdbc.sql("SELECT count(*) FROM app.images WHERE id::text LIKE ?")
                      .param(ROUTE_SEED_IDS + "3%")
                      .query(Long.class)
                      .single())
              .isEqualTo(9L);
        });
  }
}
