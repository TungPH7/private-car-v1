package com.tungph7.learnpostgres.feature.tour;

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
import org.springframework.core.io.support.PathMatchingResourcePatternResolver;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.jdbc.datasource.DriverManagerDataSource;

import com.tungph7.learnpostgres.AbstractContainerBaseTest;
import com.tungph7.learnpostgres.feature.route.dto.PublicRouteListResponse.RoutePrice;
import com.tungph7.learnpostgres.feature.tour.dto.PublicTourListResponse.TourSummary;
import com.tungph7.learnpostgres.feature.tour.repository.PublicTourQueryRepository;

/**
 * Dữ liệu thử của Development cho tour và gói thuê theo giờ (AC20 của PCAR-104; PCAR-110): {@code
 * db/seed/dev/R__seed_dev_tours.sql} chỉ vào DB khi Flyway có location {@code
 * classpath:db/seed/dev}, mà chỉ profile {@code dev} có ({@code DevSeedLocationTest}).
 *
 * <p>Mỗi test tạo một database riêng trong container dùng chung, chạy Flyway với cấu hình như
 * {@code application.yml}, rồi xóa database đó. DB mà các test Spring dùng không bị đụng tới.
 */
class DevTourSeedMigrationTest extends AbstractContainerBaseTest {

  private static final String MIGRATIONS = "classpath:db/migration";
  private static final String DEV_SEED = "classpath:db/seed/dev";
  private static final String SEED_SCRIPT = "R__seed_dev_tours.sql";
  private static final String DEV_SEED_IMAGES = "classpath:db/seed/dev/images/";

  private static final UUID CITY_TOUR_3 = UUID.fromString("01970000-0000-7000-8000-000000000501");
  private static final UUID BA_NA_HILLS = UUID.fromString("01970000-0000-7000-8000-000000000507");
  private static final UUID IMPERIAL_CITY = UUID.fromString("01970000-0000-7000-8000-000000000401");

  /** Một dòng mỗi tour, theo thứ tự: tên en, hiện, bản Đã đăng, giá, xuất phát, phút, bìa. */
  private static final String TOURS =
      """
      SELECT n.name
             || ' | ' || CASE WHEN r.is_visible THEN 'visible' ELSE 'hidden' END
             || ' | ' || coalesce((SELECT string_agg(t.locale, ',' ORDER BY t.locale)
                                   FROM app.tour_translations t
                                   WHERE t.tour_id = r.id AND t.status = 'PUBLISHED'), '-')
             || ' | ' || coalesce((SELECT string_agg(p.vehicle_type || '=' || p.price_vnd, ','
                                                     ORDER BY p.vehicle_type)
                                   FROM app.tour_prices p WHERE p.tour_id = r.id), '-')
             || ' | ' || s.name || ' | ' || r.duration_minutes || ' min'
             || ' | ' || CASE WHEN r.cover_image_id IS NULL THEN 'no cover' ELSE 'cover' END
      FROM app.tours r
      JOIN app.tour_translations n ON n.tour_id = r.id AND n.locale = 'en'
      JOIN app.place_translations s ON s.place_id = r.start_place_id AND s.locale = 'en'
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

  private static long count(JdbcClient jdbc, String sql) {
    return jdbc.sql(sql).query(Long.class).single();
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
  @DisplayName("AC20: không có location seed của dev, Staging và Production không có tour hay gói")
  void migrate_withoutTheDevLocation_seedsNoTourOrPackage() throws SQLException {
    withFreshDatabase(
        database -> {
          flyway(database, MIGRATIONS).migrate();

          JdbcClient jdbc = jdbc(database);
          assertThat(
                  jdbc.sql(
                          "SELECT count(*) FROM app.tours"
                              + " UNION ALL SELECT count(*) FROM app.tour_itinerary_items"
                              + " UNION ALL SELECT count(*) FROM app.hourly_packages"
                              + " UNION ALL SELECT count(*) FROM app.places")
                      .query(Long.class)
                      .list())
              .containsOnly(0L);
          assertThat(count(jdbc, "SELECT version FROM app.hourly_package_set WHERE id = 1"))
              .isZero();
        });
  }

  @Test
  @DisplayName(
      "AC20: 8 tour theo thứ tự của bảng Dữ liệu thử; Mỹ Sơn không có vi Đã đăng, Bà Nà Hills"
          + " Ẩn, Ngũ Hành Sơn chỉ giá 4 chỗ")
  void seed_givesTheToursOfTheTestDataTable() throws SQLException {
    withSeededDatabase(
        jdbc ->
            assertThat(lines(jdbc, TOURS))
                .containsExactly(
                    "Hue City Tour – 3 Sites | visible | en,fr,ja,ko,vi,zh"
                        + " | seat-4=700000,seat-7=800000 | Hue | 480 min | cover",
                    "Hue City Tour – 4 Sites | visible | en,fr,ja,ko,vi,zh"
                        + " | seat-4=850000,seat-7=950000 | Hue | 540 min | cover",
                    "Hue City Tour – 5 Sites | visible | en,fr,ja,ko,vi,zh"
                        + " | seat-4=1000000,seat-7=1100000 | Hue | 600 min | no cover",
                    "DMZ Tour from Hue | visible | en,fr,ja,ko,vi,zh"
                        + " | seat-4=1750000,seat-7=1950000 | Hue | 600 min | cover",
                    "Khe Sanh Combat Base Tour from Hue | visible | en,fr,ja,ko,vi,zh"
                        + " | seat-4=2150000,seat-7=2350000 | Hue | 720 min | no cover",
                    "My Son Sanctuary Tour from Hoi An | visible | en,fr,ja,ko,zh"
                        + " | seat-4=1000000,seat-7=1200000 | Hoi An | 300 min | cover",
                    "Ba Na Hills Tour from Da Nang | hidden | en,fr,ja,ko,vi,zh"
                        + " | seat-4=1000000,seat-7=1200000 | Da Nang | 540 min | cover",
                    "Marble Mountains Tour from Da Nang | visible | en,fr,ja,ko,vi,zh"
                        + " | seat-4=600000 | Da Nang | 240 min | no cover"));
  }

  @Test
  @DisplayName("Mỹ Sơn: bản vi là Nháp, chưa từng đăng; mọi bản khác Đã đăng, có ngày đăng")
  void seed_givesMySonADraftInVietnamese() throws SQLException {
    withSeededDatabase(
        jdbc -> {
          assertThat(
                  lines(
                      jdbc,
                      """
                      SELECT t.locale || ' ' || t.status || ' '
                             || CASE WHEN t.published_at IS NULL THEN 'unpublished'
                                     ELSE 'published' END
                      FROM app.tour_translations t
                      WHERE t.tour_id = '01970000-0000-7000-8000-000000000506'
                        AND t.locale = 'vi'
                      """))
              .containsExactly("vi DRAFT unpublished");
          assertThat(
                  count(
                      jdbc,
                      """
                      SELECT count(*) FROM app.tour_translations
                      WHERE (status = 'PUBLISHED') <> (published_at IS NOT NULL)
                      """))
              .isZero();
          assertThat(count(jdbc, "SELECT count(*) FROM app.tour_translations")).isEqualTo(48L);
        });
  }

  @Test
  @DisplayName("Slug theo quy tắc của mục SEO: slug tiếng Anh ở mọi ngôn ngữ, vi viết diem")
  void seed_givesTheSlugsOfTheSeoRule() throws SQLException {
    withSeededDatabase(
        jdbc ->
            assertThat(
                    lines(
                        jdbc,
                        """
                        SELECT string_agg(t.locale || '=' || t.slug, ' ' ORDER BY l.position)
                        FROM app.tours r
                        JOIN app.tour_translations t ON t.tour_id = r.id
                        JOIN app.locales l ON l.code = t.locale
                        GROUP BY r.position
                        ORDER BY r.position
                        """))
                .containsExactly(
                    "en=hue-city-tour-3-sites vi=hue-city-tour-3-diem ko=hue-city-tour-3-sites"
                        + " zh=hue-city-tour-3-sites ja=hue-city-tour-3-sites"
                        + " fr=hue-city-tour-3-sites",
                    "en=hue-city-tour-4-sites vi=hue-city-tour-4-diem ko=hue-city-tour-4-sites"
                        + " zh=hue-city-tour-4-sites ja=hue-city-tour-4-sites"
                        + " fr=hue-city-tour-4-sites",
                    "en=hue-city-tour-5-sites vi=hue-city-tour-5-diem ko=hue-city-tour-5-sites"
                        + " zh=hue-city-tour-5-sites ja=hue-city-tour-5-sites"
                        + " fr=hue-city-tour-5-sites",
                    "en=hue-dmz-tour vi=hue-dmz-tour ko=hue-dmz-tour zh=hue-dmz-tour"
                        + " ja=hue-dmz-tour fr=hue-dmz-tour",
                    "en=hue-khe-sanh-tour vi=hue-khe-sanh-tour ko=hue-khe-sanh-tour"
                        + " zh=hue-khe-sanh-tour ja=hue-khe-sanh-tour fr=hue-khe-sanh-tour",
                    "en=hoi-an-my-son-tour vi=hoi-an-my-son-tour ko=hoi-an-my-son-tour"
                        + " zh=hoi-an-my-son-tour ja=hoi-an-my-son-tour fr=hoi-an-my-son-tour",
                    "en=da-nang-ba-na-hills-tour vi=da-nang-ba-na-hills-tour"
                        + " ko=da-nang-ba-na-hills-tour zh=da-nang-ba-na-hills-tour"
                        + " ja=da-nang-ba-na-hills-tour fr=da-nang-ba-na-hills-tour",
                    "en=da-nang-marble-mountains-tour vi=da-nang-marble-mountains-tour"
                        + " ko=da-nang-marble-mountains-tour zh=da-nang-marble-mountains-tour"
                        + " ja=da-nang-marble-mountains-tour fr=da-nang-marble-mountains-tour"));
  }

  @Test
  @DisplayName(
      "AC20: tên tour, title và meta description của en theo bảng Ví dụ của USR-TRIP02,"
          + " nguyên văn")
  void seed_givesTheEnglishTextOfTheSeoExamples() throws SQLException {
    withSeededDatabase(
        jdbc ->
            assertThat(lines(jdbc, textOf("en")))
                .containsExactly(
                    "Hue City Tour – 3 Sites | Hue City Tour, 3 Sites by Private Car"
                        + " | Hue City Tour by private car and driver: Imperial City, Thien Mu"
                        + " Pagoda and Khai Dinh Tomb. Fixed price per car, 4- or 7-seat. Message"
                        + " us to book your day trip.",
                    "Hue City Tour – 4 Sites | Hue City Tour with Tu Duc Tomb, 4 Sites"
                        + " | Hue City Tour, 4 sites, by private car: Imperial City, Thien Mu"
                        + " Pagoda, Khai Dinh and Tu Duc tombs. Fixed price per car, 4- or 7-seat."
                        + " Message us to book.",
                    "Hue City Tour – 5 Sites | Hue City Tour with Minh Mang Tomb, 5 Sites"
                        + " | Hue City Tour, 5 sites, by private car: Imperial City, Thien Mu"
                        + " Pagoda and tombs of Khai Dinh, Tu Duc and Minh Mang. Fixed price per"
                        + " car. Message us to book.",
                    "DMZ Tour from Hue | DMZ Tour from Hue by Private Car"
                        + " | DMZ tour from Hue by private car: Hien Luong Bridge and Vinh Moc"
                        + " Tunnels, with hotel pickup. Fixed price per car, 4- or 7-seat. Message"
                        + " us to book your trip.",
                    "Khe Sanh Combat Base Tour from Hue | Khe Sanh Tour from Hue by Private Car"
                        + " | Khe Sanh tour from Hue by private car: Hien Luong Bridge, Vinh Moc"
                        + " Tunnels and Khe Sanh Combat Base. Fixed price per car, 4- or 7-seat."
                        + " Message us to book.",
                    "My Son Sanctuary Tour from Hoi An | My Son Tour from Hoi An by Private Car"
                        + " | My Son tour from Hoi An by private car: the Cham ruins of My Son"
                        + " Sanctuary, with hotel pickup. Fixed price per car, 4- or 7-seat."
                        + " Message us to book your trip.",
                    "Ba Na Hills Tour from Da Nang | Ba Na Hills Tour from Da Nang by Car"
                        + " | Ba Na Hills tour from Da Nang by private car, with hotel pickup."
                        + " Fixed price per car in a 4- or 7-seat car. Tickets not included."
                        + " Message us to book your trip.",
                    "Marble Mountains Tour from Da Nang | Marble Mountains Tour from Da Nang by"
                        + " Car | Marble Mountains tour from Da Nang by private car: explore the"
                        + " caves and pagodas with hotel pickup. Fixed price per car. Message us"
                        + " to book your day trip."));
  }

  @Test
  @DisplayName(
      "AC20: tên tour, title và meta description của vi theo bảng Ví dụ của USR-TRIP02,"
          + " nguyên văn")
  void seed_givesTheVietnameseTextOfTheSeoExamples() throws SQLException {
    withSeededDatabase(
        jdbc ->
            assertThat(lines(jdbc, textOf("vi")))
                .containsExactly(
                    "Huế City Tour – 3 Điểm | City tour Huế 3 điểm bằng xe riêng"
                        + " | Tour Huế 1 ngày bằng xe riêng có tài xế: Đại Nội, chùa Thiên Mụ và"
                        + " lăng Khải Định. Giá cố định theo xe 4 chỗ hoặc 7 chỗ. Nhắn tin cho"
                        + " chúng tôi để đặt tour.",
                    "Huế City Tour – 4 Điểm | City tour Huế 4 điểm, có lăng Tự Đức"
                        + " | City tour Huế 4 điểm bằng xe riêng: Đại Nội, chùa Thiên Mụ, lăng"
                        + " Khải Định và lăng Tự Đức. Giá cố định theo xe 4 chỗ hoặc 7 chỗ. Nhắn"
                        + " tin để đặt tour.",
                    "Huế City Tour – 5 Điểm | City tour Huế 5 điểm, có lăng Minh Mạng"
                        + " | City tour Huế 5 điểm bằng xe riêng: Đại Nội, chùa Thiên Mụ và lăng"
                        + " Khải Định, Tự Đức, Minh Mạng. Giá cố định theo xe 4 chỗ hoặc 7 chỗ."
                        + " Nhắn tin để đặt tour.",
                    "Tour DMZ từ Huế | Tour DMZ từ Huế bằng xe riêng"
                        + " | Tour DMZ từ Huế bằng xe riêng: cầu Hiền Lương và địa đạo Vịnh Mốc,"
                        + " có đón tại khách sạn. Giá cố định theo xe 4 chỗ hoặc 7 chỗ. Nhắn tin"
                        + " để đặt tour.",
                    "Tour căn cứ Khe Sanh từ Huế | Tour Khe Sanh từ Huế bằng xe riêng"
                        + " | Tour Khe Sanh từ Huế bằng xe riêng: cầu Hiền Lương, địa đạo Vịnh Mốc"
                        + " và căn cứ Khe Sanh. Giá cố định theo xe 4 chỗ hoặc 7 chỗ. Nhắn tin để"
                        + " đặt tour.",
                    "Tour Thánh địa Mỹ Sơn từ Hội An | Tour Mỹ Sơn từ Hội An bằng xe riêng"
                        + " | Tour Mỹ Sơn từ Hội An bằng xe riêng: tham quan thánh địa Mỹ Sơn, có"
                        + " đón tại khách sạn. Giá cố định theo xe 4 chỗ hoặc 7 chỗ. Nhắn tin để"
                        + " đặt tour hôm nay.",
                    "Tour Bà Nà Hills từ Đà Nẵng | Tour Bà Nà Hills từ Đà Nẵng bằng xe riêng"
                        + " | Tour Bà Nà Hills từ Đà Nẵng bằng xe riêng, có đón tại khách sạn. Giá"
                        + " cố định theo xe 4 chỗ hoặc 7 chỗ, chưa gồm vé vào cổng. Nhắn tin để"
                        + " đặt tour hôm nay.",
                    "Tour Ngũ Hành Sơn từ Đà Nẵng | Tour Ngũ Hành Sơn từ Đà Nẵng, xe riêng"
                        + " | Tour Ngũ Hành Sơn từ Đà Nẵng bằng xe riêng: tham quan hang động và"
                        + " chùa trên núi, có đón tại khách sạn. Giá cố định theo xe. Nhắn tin để"
                        + " đặt tour hôm nay."));
  }

  /** Tên, title và meta description của mọi tour ở ngôn ngữ {@code locale}, theo thứ tự. */
  private static String textOf(String locale) {
    return """
           SELECT t.name || ' | ' || t.seo_title || ' | ' || t.seo_description
           FROM app.tours r
           JOIN app.tour_translations t ON t.tour_id = r.id AND t.locale = '%s'
           ORDER BY r.position
           """
        .formatted(locale);
  }

  @Test
  @DisplayName("Chữ tiếng Việt ở dạng Unicode NFC")
  void seed_keepsTheVietnameseTextInNfc() throws SQLException {
    withSeededDatabase(
        jdbc ->
            assertThat(
                    count(
                        jdbc,
                        """
                        SELECT count(*) FROM app.tour_translations
                        WHERE locale = 'vi'
                          AND (name <> normalize(name, NFC)
                               OR seo_description <> normalize(seo_description, NFC))
                        """))
                .isZero());
  }

  @Test
  @DisplayName(
      "AC20: lịch trình có dòng Địa điểm có ảnh, Địa điểm chưa có ảnh và chữ tự do, theo giờ")
  void seed_givesTheItineraries() throws SQLException {
    withSeededDatabase(
        jdbc ->
            assertThat(
                    lines(
                        jdbc,
                        """
SELECT n.slug || ': ' || i.position || ' ' || to_char(i.time_of_day, 'HH24:MI')
       || ' ' || i.kind || ' '
       || coalesce(pn.name, tx.text)
       || CASE WHEN p.image_id IS NOT NULL THEN ' (image)' ELSE '' END
FROM app.tour_itinerary_items i
JOIN app.tours r ON r.id = i.tour_id
JOIN app.tour_translations n ON n.tour_id = r.id AND n.locale = 'en'
LEFT JOIN app.places p ON p.id = i.place_id
LEFT JOIN app.place_translations pn
  ON pn.place_id = i.place_id AND pn.locale = 'en'
LEFT JOIN app.tour_itinerary_texts tx
  ON tx.item_id = i.id AND tx.locale = 'en'
ORDER BY r.position, i.position
"""))
                .containsExactly(
                    "hue-city-tour-3-sites: 1 08:00 TEXT Hotel pickup",
                    "hue-city-tour-3-sites: 2 08:30 PLACE Imperial City (image)",
                    "hue-city-tour-3-sites: 3 10:30 PLACE Thien Mu Pagoda (image)",
                    "hue-city-tour-3-sites: 4 12:00 TEXT Lunch",
                    "hue-city-tour-3-sites: 5 13:30 PLACE Khai Dinh Tomb",
                    "hue-city-tour-3-sites: 6 16:00 TEXT Back at your hotel",
                    "hue-city-tour-4-sites: 1 08:00 TEXT Hotel pickup",
                    "hue-city-tour-4-sites: 2 08:30 PLACE Imperial City (image)",
                    "hue-city-tour-4-sites: 3 10:30 PLACE Thien Mu Pagoda (image)",
                    "hue-city-tour-4-sites: 4 12:00 TEXT Lunch",
                    "hue-city-tour-4-sites: 5 13:30 PLACE Khai Dinh Tomb",
                    "hue-city-tour-4-sites: 6 15:00 PLACE Tu Duc Tomb (image)",
                    "hue-city-tour-4-sites: 7 17:00 TEXT Back at your hotel",
                    "hue-city-tour-5-sites: 1 07:30 TEXT Hotel pickup",
                    "hue-city-tour-5-sites: 2 08:00 PLACE Imperial City (image)",
                    "hue-city-tour-5-sites: 3 10:00 PLACE Thien Mu Pagoda (image)",
                    "hue-city-tour-5-sites: 4 11:30 TEXT Lunch",
                    "hue-city-tour-5-sites: 5 13:00 PLACE Khai Dinh Tomb",
                    "hue-city-tour-5-sites: 6 14:15 PLACE Tu Duc Tomb (image)",
                    "hue-city-tour-5-sites: 7 15:30 PLACE Minh Mang Tomb",
                    "hue-city-tour-5-sites: 8 17:30 TEXT Back at your hotel",
                    "hue-dmz-tour: 1 07:00 TEXT Hotel pickup",
                    "hue-dmz-tour: 2 09:00 PLACE Hien Luong Bridge (image)",
                    "hue-dmz-tour: 3 10:30 PLACE Vinh Moc Tunnels",
                    "hue-dmz-tour: 4 12:30 TEXT Lunch",
                    "hue-dmz-tour: 5 17:00 TEXT Back at your hotel",
                    "hue-khe-sanh-tour: 1 07:00 TEXT Hotel pickup",
                    "hue-khe-sanh-tour: 2 09:00 PLACE Hien Luong Bridge (image)",
                    "hue-khe-sanh-tour: 3 10:30 PLACE Vinh Moc Tunnels",
                    "hue-khe-sanh-tour: 4 12:30 TEXT Lunch",
                    "hue-khe-sanh-tour: 5 14:30 PLACE Khe Sanh Combat Base",
                    "hue-khe-sanh-tour: 6 19:00 TEXT Back at your hotel",
                    "hoi-an-my-son-tour: 1 07:30 TEXT Hotel pickup",
                    "hoi-an-my-son-tour: 2 08:30 PLACE My Son Sanctuary (image)",
                    "hoi-an-my-son-tour: 3 12:30 TEXT Back at your hotel",
                    "da-nang-ba-na-hills-tour: 1 08:00 TEXT Hotel pickup",
                    "da-nang-ba-na-hills-tour: 2 09:00 PLACE Ba Na Hills",
                    "da-nang-ba-na-hills-tour: 3 12:00 TEXT Lunch",
                    "da-nang-ba-na-hills-tour: 4 17:00 TEXT Back at your hotel",
                    "da-nang-marble-mountains-tour: 1 08:00 TEXT Hotel pickup",
                    "da-nang-marble-mountains-tour: 2 08:30 PLACE Marble Mountains",
                    "da-nang-marble-mountains-tour: 3 12:00 TEXT Back at your hotel"));
  }

  @Test
  @DisplayName("Mọi dòng chữ tự do có chữ ở mọi ngôn ngữ mà tour có bản Đã đăng (AC16)")
  void seed_givesEveryTextItemATextInEveryPublishedLanguage() throws SQLException {
    withSeededDatabase(
        jdbc -> {
          assertThat(
                  count(
                      jdbc,
                      """
                      SELECT count(*)
                      FROM app.tour_itinerary_items i
                      JOIN app.tour_translations t
                        ON t.tour_id = i.tour_id AND t.status = 'PUBLISHED'
                      WHERE i.kind = 'TEXT'
                        AND NOT EXISTS (SELECT 1 FROM app.tour_itinerary_texts x
                                        WHERE x.item_id = i.id AND x.locale = t.locale)
                      """))
              .isZero();
          assertThat(
                  lines(
                      jdbc,
                      """
                      SELECT string_agg(x.locale || '=' || x.text, ' ' ORDER BY l.position)
                      FROM app.tour_itinerary_texts x
                      JOIN app.locales l ON l.code = x.locale
                      WHERE x.item_id = '01970000-0000-7000-8000-000000000701'
                      """))
              .containsExactly(
                  "en=Hotel pickup vi=Đón tại khách sạn ko=호텔 픽업 zh=酒店接客 ja=ホテルでお迎え"
                      + " fr=Prise en charge à l'hôtel");
        });
  }

  @Test
  @DisplayName(
      "Địa điểm mới của lịch trình có tên ở 6 ngôn ngữ; địa điểm có ảnh có mô tả, địa điểm khác"
          + " không; tour dùng lại địa điểm của seed tuyến")
  void seed_givesThePlacesOfTheItineraries() throws SQLException {
    withSeededDatabase(
        jdbc -> {
          assertThat(
                  lines(
                      jdbc,
                      """
                      SELECT t.name || ' | ' || v.name
                             || ' | ' || (SELECT count(*) FROM app.place_translations a
                                          WHERE a.place_id = p.id)
                             || ' | ' || CASE WHEN p.image_id IS NULL THEN 'no image'
                                              ELSE 'image' END
                             || ' | ' || (SELECT count(*) FROM app.place_translations a
                                          WHERE a.place_id = p.id AND a.description IS NOT NULL)
                      FROM app.places p
                      JOIN app.place_translations t ON t.place_id = p.id AND t.locale = 'en'
                      JOIN app.place_translations v ON v.place_id = p.id AND v.locale = 'vi'
                      WHERE p.id::text LIKE '01970000-0000-7000-8000-0000000004%'
                      ORDER BY p.id
                      """))
              .containsExactly(
                  "Imperial City | Đại Nội | 6 | image | 6",
                  "Thien Mu Pagoda | chùa Thiên Mụ | 6 | image | 6",
                  "Khai Dinh Tomb | lăng Khải Định | 6 | no image | 0",
                  "Tu Duc Tomb | lăng Tự Đức | 6 | image | 6",
                  "Minh Mang Tomb | lăng Minh Mạng | 6 | no image | 0",
                  "Hien Luong Bridge | cầu Hiền Lương | 6 | image | 6",
                  "Vinh Moc Tunnels | địa đạo Vịnh Mốc | 6 | no image | 0",
                  "Khe Sanh Combat Base | căn cứ Khe Sanh | 6 | no image | 0",
                  "My Son Sanctuary | thánh địa Mỹ Sơn | 6 | image | 6",
                  "Ba Na Hills | Bà Nà Hills | 6 | no image | 0");
          assertThat(count(jdbc, "SELECT count(*) FROM app.places")).isEqualTo(17L);
        });
  }

  @Test
  @DisplayName("AC20: 2 gói thuê theo giờ theo bảng Dữ liệu thử; bảng gói chưa ai lưu")
  void seed_givesTheHourlyPackages() throws SQLException {
    withSeededDatabase(
        jdbc -> {
          assertThat(
                  lines(
                      jdbc,
                      """
                      SELECT k.position || ' ' || k.hours || 'h ' || k.km_limit || 'km '
                             || p.vehicle_type || ' ' || p.price_vnd || ' '
                             || coalesce(p.extra_hour_vnd::text, '-') || ' '
                             || coalesce(p.extra_km_vnd::text, '-')
                      FROM app.hourly_packages k
                      JOIN app.hourly_package_prices p ON p.package_id = k.id
                      ORDER BY k.position, p.vehicle_type
                      """))
              .containsExactly(
                  "1 4h 50km seat-4 800000 150000 8000",
                  "1 4h 50km seat-7 1000000 200000 10000",
                  "2 8h 100km seat-4 1300000 - -");
          assertThat(
                  lines(
                      jdbc,
                      "SELECT version || ' ' || coalesce(updated_by, '-')"
                          + " FROM app.hourly_package_set"))
              .containsExactly("0 -");
        });
  }

  @Test
  @DisplayName(
      "Ảnh thử của tour: 10 dòng đã gắn với key cố định; mỗi dòng có file JPEG ≤ 50 KB đúng cỡ,"
          + " rộng, cao")
  void seed_givesAttachedImagesThatMatchTheirFiles() throws SQLException {
    withSeededDatabase(
        jdbc -> {
          List<Map<String, Object>> images =
              jdbc.sql(
                      """
                      SELECT storage_key, width, height, byte_size,
                             attached_at IS NOT NULL AS attached, retired_at IS NULL AS in_use
                      FROM app.images
                      WHERE id::text LIKE '01970000-0000-7000-8000-0000000006%'
                      ORDER BY storage_key
                      """)
                  .query()
                  .listOfRows();

          assertThat(images).hasSize(10);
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
          assertThat(
                  count(
                      jdbc,
                      """
                      SELECT count(*) FROM app.tours r
                      JOIN app.images i ON i.id = r.cover_image_id
                      WHERE i.width = 1280
                      """))
              .isEqualTo(5L);
        });
  }

  @Test
  @DisplayName(
      "AC20: GET /api/v1/tours trên Development: en có 7 tour, không Bà Nà Hills; vi không có Mỹ"
          + " Sơn; Ngũ Hành Sơn chỉ giá 4 chỗ; cả 6 ngôn ngữ có tour")
  void seed_givesThePublicListOfTheEpic() throws SQLException {
    withSeededDatabase(
        jdbc -> {
          PublicTourQueryRepository repository = new PublicTourQueryRepository(jdbc);

          List<TourSummary> english = repository.visibleTours("en");
          List<TourSummary> vietnamese = repository.visibleTours("vi");

          assertThat(english)
              .extracting(TourSummary::name)
              .containsExactly(
                  "Hue City Tour – 3 Sites",
                  "Hue City Tour – 4 Sites",
                  "Hue City Tour – 5 Sites",
                  "DMZ Tour from Hue",
                  "Khe Sanh Combat Base Tour from Hue",
                  "My Son Sanctuary Tour from Hoi An",
                  "Marble Mountains Tour from Da Nang");
          assertThat(vietnamese)
              .extracting(TourSummary::name)
              .containsExactly(
                  "Huế City Tour – 3 Điểm",
                  "Huế City Tour – 4 Điểm",
                  "Huế City Tour – 5 Điểm",
                  "Tour DMZ từ Huế",
                  "Tour căn cứ Khe Sanh từ Huế",
                  "Tour Ngũ Hành Sơn từ Đà Nẵng");
          assertThat(english.get(6).prices()).containsExactly(new RoutePrice("seat-4", 600_000));
          assertThat(english.get(0).startPlace().name()).isEqualTo("Hue");
          assertThat(vietnamese.get(0).startPlace().name()).isEqualTo("Huế");
          assertThat(repository.localesWithTours())
              .containsExactly("en", "vi", "ko", "zh", "ja", "fr");
        });
  }

  @Test
  @DisplayName("Chạy lại seed không đổi gì: không dòng nào trùng")
  void rerun_withNothingChanged_addsNoRow() throws SQLException {
    withFreshDatabase(
        database -> {
          flyway(database, MIGRATIONS, DEV_SEED).migrate();
          JdbcClient jdbc = jdbc(database);
          List<Long> before = rowCounts(jdbc);
          changeTheChecksumOfTheSeed(jdbc);

          var result = flyway(database, MIGRATIONS, DEV_SEED).migrate();

          assertThat(result.success).isTrue();
          assertThat(result.migrationsExecuted).isOne();
          assertThat(rowCounts(jdbc)).isEqualTo(before);
        });
  }

  private static List<Long> rowCounts(JdbcClient jdbc) {
    return jdbc.sql(
            """
            SELECT count(*) FROM app.tours
            UNION ALL SELECT count(*) FROM app.tour_prices
            UNION ALL SELECT count(*) FROM app.tour_translations
            UNION ALL SELECT count(*) FROM app.tour_itinerary_items
            UNION ALL SELECT count(*) FROM app.tour_itinerary_texts
            UNION ALL SELECT count(*) FROM app.places
            UNION ALL SELECT count(*) FROM app.place_translations
            UNION ALL SELECT count(*) FROM app.images
            UNION ALL SELECT count(*) FROM app.hourly_packages
            UNION ALL SELECT count(*) FROM app.hourly_package_prices
            """)
        .query(Long.class)
        .list();
  }

  @Test
  @DisplayName(
      "Chạy lại seed: tour, địa điểm và bảng gói QA đã sửa giữ nguyên; tour QA đã xóa được tạo"
          + " lại, sau tour QA đã thêm")
  void rerun_keepsWhatQaChangedAndRecreatesWhatIsMissing() throws SQLException {
    withFreshDatabase(
        database -> {
          flyway(database, MIGRATIONS, DEV_SEED).migrate();
          JdbcClient jdbc = jdbc(database);
          // QA sửa một tour: thời lượng, tên en, bỏ giá 7 chỗ, bỏ một dòng lịch trình.
          jdbc.sql("UPDATE app.tours SET duration_minutes = 500, version = 1 WHERE id = ?")
              .param(CITY_TOUR_3)
              .update();
          jdbc.sql(
                  "UPDATE app.tour_translations SET name = 'QA tour'"
                      + " WHERE tour_id = ? AND locale = 'en'")
              .param(CITY_TOUR_3)
              .update();
          jdbc.sql("DELETE FROM app.tour_prices WHERE tour_id = ? AND vehicle_type = 'seat-7'")
              .param(CITY_TOUR_3)
              .update();
          jdbc.sql("DELETE FROM app.tour_itinerary_items WHERE tour_id = ? AND position = 6")
              .param(CITY_TOUR_3)
              .update();
          // QA sửa một địa điểm, lưu bảng gói chỉ còn một gói, xóa một tour rồi thêm tour của mình
          // vào chỗ của nó.
          jdbc.sql(
                  "UPDATE app.place_translations SET name = 'QA place'"
                      + " WHERE place_id = ? AND locale = 'en'")
              .param(IMPERIAL_CITY)
              .update();
          jdbc.sql("DELETE FROM app.hourly_packages WHERE position = 2").update();
          jdbc.sql("UPDATE app.hourly_package_set SET version = 1, updated_by = 'qa'").update();
          int hiddenPosition =
              jdbc.sql("SELECT position FROM app.tours WHERE id = ?")
                  .param(BA_NA_HILLS)
                  .query(Integer.class)
                  .single();
          jdbc.sql("DELETE FROM app.tours WHERE id = ?").param(BA_NA_HILLS).update();
          jdbc.sql(
                  """
                  INSERT INTO app.tours (start_place_id, duration_minutes, position)
                  VALUES ('01970000-0000-7000-8000-000000000101', 60, ?)
                  """)
              .param(hiddenPosition)
              .update();
          int lastPosition =
              jdbc.sql("SELECT max(position) FROM app.tours").query(Integer.class).single();
          changeTheChecksumOfTheSeed(jdbc);

          var result = flyway(database, MIGRATIONS, DEV_SEED).migrate();

          assertThat(result.success).isTrue();
          assertThat(result.migrationsExecuted).isOne();
          assertThat(
                  jdbc.sql(
                          """
                          SELECT r.duration_minutes || ' ' || t.name || ' '
                                 || (SELECT string_agg(vehicle_type, ',') FROM app.tour_prices
                                     WHERE tour_id = r.id)
                                 || ' ' || (SELECT count(*) FROM app.tour_itinerary_items
                                            WHERE tour_id = r.id)
                          FROM app.tours r
                          JOIN app.tour_translations t ON t.tour_id = r.id AND t.locale = 'en'
                          WHERE r.id = ?
                          """)
                      .param(CITY_TOUR_3)
                      .query(String.class)
                      .single())
              .isEqualTo("500 QA tour seat-4 5");
          assertThat(
                  jdbc.sql(
                          "SELECT name FROM app.place_translations"
                              + " WHERE place_id = ? AND locale = 'en'")
                      .param(IMPERIAL_CITY)
                      .query(String.class)
                      .single())
              .isEqualTo("QA place");
          assertThat(count(jdbc, "SELECT count(*) FROM app.hourly_packages")).isOne();
          assertThat(
                  jdbc.sql(
                          """
                          SELECT r.position || ' ' || r.is_visible || ' '
                                 || (SELECT count(*) FROM app.tour_translations t
                                     WHERE t.tour_id = r.id)
                                 || ' ' || (SELECT count(*) FROM app.tour_prices p
                                            WHERE p.tour_id = r.id)
                                 || ' ' || (SELECT count(*) FROM app.tour_itinerary_items i
                                            WHERE i.tour_id = r.id)
                          FROM app.tours r WHERE r.id = ?
                          """)
                      .param(BA_NA_HILLS)
                      .query(String.class)
                      .single())
              .isEqualTo((lastPosition + 1) + " false 6 2 4");
        });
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
}
