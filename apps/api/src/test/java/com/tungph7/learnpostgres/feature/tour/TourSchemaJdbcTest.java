package com.tungph7.learnpostgres.feature.tour;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.sql.Timestamp;
import java.time.Instant;
import java.time.LocalTime;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.jdbc.test.autoconfigure.AutoConfigureTestDatabase;
import org.springframework.boot.jdbc.test.autoconfigure.JdbcTest;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.simple.JdbcClient;

import com.tungph7.learnpostgres.AbstractContainerBaseTest;

/**
 * Lược đồ tour của V23 (PCAR-108; mục Database Changes của plan PCAR-104, ADR-0009): CHECK, khóa
 * ngoại, index và quyền {@code tour:manage}, trên Postgres thật. CHECK và khóa ngoại là lớp chặn
 * thứ hai sau api (NFR9, NFR13): api kiểm trước, DB chặn nếu api để lọt.
 *
 * <p>Mỗi test chạy trong transaction của {@code @JdbcTest} và rollback ở cuối; một lệnh sai làm
 * hỏng transaction, nên mỗi test (mỗi lượt của test tham số) chỉ có một lệnh bị từ chối. Mỗi lần từ
 * chối được so với tên ràng buộc, để chắc đúng ràng buộc đó chặn.
 */
@JdbcTest
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
class TourSchemaJdbcTest extends AbstractContainerBaseTest {

  @Autowired JdbcClient jdbc;

  // ---- dữ liệu thử -----------------------------------------------------

  /** Một storage_key hợp lệ: 32 chữ hex thường, dựng từ một số. */
  private static String storageKey(int n) {
    return "%032x".formatted(n);
  }

  private UUID insertImage(int n) {
    return jdbc.sql(
            """
            INSERT INTO app.images (storage_key, content_type, width, height, byte_size)
            VALUES (?, 'image/jpeg', 2048, 1365, 412345)
            RETURNING id
            """)
        .param(storageKey(n))
        .query(UUID.class)
        .single();
  }

  private UUID insertPlace() {
    return jdbc.sql("INSERT INTO app.places (is_airport) VALUES (false) RETURNING id")
        .query(UUID.class)
        .single();
  }

  private UUID insertTour(UUID startPlace, int position, UUID coverImageId) {
    return jdbc.sql(
            """
            INSERT INTO app.tours (start_place_id, duration_minutes, position, cover_image_id)
            VALUES (?, 480, ?, ?)
            RETURNING id
            """)
        .params(startPlace, position, coverImageId)
        .query(UUID.class)
        .single();
  }

  private UUID insertTour(int position) {
    return insertTour(insertPlace(), position, null);
  }

  private UUID insertPlaceItem(UUID tour, int position, UUID place) {
    return jdbc.sql(
            """
            INSERT INTO app.tour_itinerary_items (tour_id, position, kind, place_id)
            VALUES (?, ?, 'PLACE', ?)
            RETURNING id
            """)
        .params(tour, position, place)
        .query(UUID.class)
        .single();
  }

  private UUID insertTextItem(UUID tour, int position) {
    return jdbc.sql(
            """
            INSERT INTO app.tour_itinerary_items (tour_id, position, kind)
            VALUES (?, ?, 'TEXT')
            RETURNING id
            """)
        .params(tour, position)
        .query(UUID.class)
        .single();
  }

  private void insertItemText(UUID item, String locale, String text) {
    jdbc.sql("INSERT INTO app.tour_itinerary_texts (item_id, locale, text) VALUES (?, ?, ?)")
        .params(item, locale, text)
        .update();
  }

  private void insertDraftTranslation(UUID tour, String locale, String slug) {
    jdbc.sql(
            "INSERT INTO app.tour_translations (tour_id, locale, status, slug)"
                + " VALUES (?, ?, 'DRAFT', ?)")
        .params(tour, locale, slug)
        .update();
  }

  /** Bản PUBLISHED đủ trường, với một cột bị đặt lại theo {@code override}. */
  private void insertPublishedTranslation(UUID tour, Map<String, Object> override) {
    Map<String, Object> row = new LinkedHashMap<>();
    row.put("tour_id", tour);
    row.put("locale", "en");
    row.put("status", "PUBLISHED");
    row.put("published_at", Timestamp.from(Instant.now()));
    row.put("slug", "hue-city-tour-3-sites");
    row.put("name", "Hue City Tour: 3 Sites");
    row.put("seo_title", "Hue City Tour by private car");
    row.put("seo_description", "Private car with driver around Hue, fixed price.");
    row.put("intro", null);
    row.putAll(override);
    jdbc.sql(
            """
            INSERT INTO app.tour_translations (tour_id, locale, status, published_at, slug, name,
                                               seo_title, seo_description, intro)
            VALUES (:tour_id, :locale, :status, :published_at, :slug, :name, :seo_title,
                    :seo_description, :intro)
            """)
        .params(row)
        .update();
  }

  private void assertRejectedBy(String constraint, Runnable statement) {
    assertThatThrownBy(statement::run)
        .isInstanceOf(DataIntegrityViolationException.class)
        .hasMessageContaining(constraint);
  }

  private long count(String sql, Object... params) {
    return jdbc.sql(sql).params(params).query(Long.class).single();
  }

  // ---- quyền, log, cột audit, index ----------------------------------

  @Test
  @DisplayName("ADMIN có quyền tour:manage (module tour, PUT /api/v1/admin/tours/{tourId})")
  void grantsTourManageToAdmin() {
    assertThat(
            jdbc.sql(
                    """
                    SELECT p.code, p.module, p.http_method, p.path
                    FROM app.role_permissions rp
                    JOIN app.permissions p ON p.code = rp.permission_code
                    WHERE rp.role_code = 'ADMIN' AND p.code = 'tour:manage'
                    """)
                .query()
                .listOfRows())
        .containsExactly(
            Map.of(
                "code", "tour:manage",
                "module", "tour",
                "http_method", "PUT",
                "path", "/api/v1/admin/tours/{tourId}"));
    assertThat(count("SELECT count(*) FROM app.role_permissions WHERE role_code = 'CUSTOMER'"))
        .isZero();
  }

  @Test
  @DisplayName("V23 ghi một dòng vào app._app_migration_log")
  void logsTheMigration() {
    assertThat(
            count(
                "SELECT count(*) FROM app._app_migration_log WHERE migration_name ="
                    + " 'V23__create_tours_and_hourly_packages'"))
        .isOne();
  }

  @Test
  @DisplayName("Không tour, giá, bản dịch hay dòng lịch trình nào nằm trong migration")
  void seedsNoTour() {
    assertThat(
            jdbc.sql(
                    """
                    SELECT count(*) FROM app.tours
                    UNION ALL SELECT count(*) FROM app.tour_prices
                    UNION ALL SELECT count(*) FROM app.tour_translations
                    UNION ALL SELECT count(*) FROM app.tour_itinerary_items
                    """)
                .query(Long.class)
                .list())
        .containsOnly(0L);
  }

  @Test
  @DisplayName("tours có cột audit và version như BaseEntity, và trigger updated_at")
  void toursHaveTheAuditColumnsOfBaseEntity() {
    assertThat(
            jdbc.sql(
                    """
                    SELECT column_name || ' ' || data_type || ' ' || is_nullable
                    FROM information_schema.columns
                    WHERE table_schema = 'app' AND table_name = 'tours'
                      AND column_name IN ('created_at', 'created_by', 'updated_at', 'updated_by',
                                          'version')
                    ORDER BY column_name
                    """)
                .query(String.class)
                .list())
        .containsExactly(
            "created_at timestamp with time zone NO",
            "created_by character varying NO",
            "updated_at timestamp with time zone NO",
            "updated_by character varying NO",
            "version bigint NO");
    assertThat(
            count(
                "SELECT count(*) FROM pg_trigger WHERE tgrelid = 'app.tours'::regclass"
                    + " AND tgname = 'trg_tours_set_updated_at'"))
        .isOne();
  }

  @ParameterizedTest
  @CsvSource({
    "tour_translations, '(locale, status)'",
    "tours, '(start_place_id)'",
    "tour_itinerary_items, '(place_id)'",
  })
  @DisplayName("Index của plan có mặt")
  void createsTheIndexesOfThePlan(String table, String columns) {
    assertThat(
            count(
                "SELECT count(*) FROM pg_indexes WHERE schemaname = 'app' AND tablename = ?"
                    + " AND indexdef LIKE ?",
                table,
                "%USING btree " + columns))
        .isOne();
  }

  @Test
  @DisplayName("Giờ của dòng lịch trình là TIME(0) không múi giờ")
  void storesTheTimeOfDayWithoutATimeZone() {
    assertThat(
            jdbc.sql(
                    """
                    SELECT data_type || ' ' || datetime_precision
                    FROM information_schema.columns
                    WHERE table_schema = 'app' AND table_name = 'tour_itinerary_items'
                      AND column_name = 'time_of_day'
                    """)
                .query(String.class)
                .single())
        .isEqualTo("time without time zone 0");
  }

  // ---- tour ----------------------------------------------------------

  @Test
  @DisplayName("Tour hợp lệ ghi được: Ẩn mặc định, id UUIDv7, version 0")
  void storesAValidHiddenTour() {
    UUID tour = insertTour(1);

    Map<String, Object> row =
        jdbc.sql("SELECT is_visible, version FROM app.tours WHERE id = ?")
            .param(tour)
            .query()
            .singleRow();
    assertThat(tour.version()).isEqualTo(7);
    assertThat(row).containsEntry("is_visible", false).containsEntry("version", 0L);
  }

  @ParameterizedTest
  @ValueSource(ints = {0, -1, 1441})
  @DisplayName("Thời lượng ngoài 1–1.440 phút thì bị từ chối")
  void rejectsADurationOutOfRange(int duration) {
    UUID place = insertPlace();

    assertRejectedBy(
        "ck_tours_duration_minutes_range",
        () ->
            jdbc.sql(
                    "INSERT INTO app.tours (start_place_id, duration_minutes, position)"
                        + " VALUES (?, ?, 1)")
                .params(place, duration)
                .update());
  }

  @Test
  @DisplayName("Thời lượng 1 và 1.440 phút ghi được")
  void acceptsTheBoundsOfTheDuration() {
    UUID place = insertPlace();

    jdbc.sql(
            "INSERT INTO app.tours (start_place_id, duration_minutes, position)"
                + " VALUES (?, 1, 1), (?, 1440, 2)")
        .params(place, place)
        .update();

    assertThat(count("SELECT count(*) FROM app.tours WHERE start_place_id = ?", place))
        .isEqualTo(2);
  }

  @Test
  @DisplayName(
      "position UNIQUE DEFERRABLE INITIALLY DEFERRED: đổi chỗ hai tour trong một transaction được")
  void swapsTwoPositionsInOneTransaction() {
    UUID first = insertTour(1);
    UUID second = insertTour(2);

    jdbc.sql("UPDATE app.tours SET position = 2 WHERE id = ?").param(first).update();
    jdbc.sql("UPDATE app.tours SET position = 1 WHERE id = ?").param(second).update();
    jdbc.sql("SET CONSTRAINTS ALL IMMEDIATE").update();

    assertThat(jdbc.sql("SELECT id FROM app.tours ORDER BY position").query(UUID.class).list())
        .containsExactly(second, first);
  }

  @Test
  @DisplayName("Hai tour cùng position thì bị từ chối khi transaction kiểm ràng buộc")
  void rejectsTwoToursAtTheSamePosition() {
    insertTour(1);
    insertTour(1);

    assertRejectedBy(
        "tours_position_unique", () -> jdbc.sql("SET CONSTRAINTS ALL IMMEDIATE").update());
  }

  @Test
  @DisplayName("Tour có thành phố xuất phát không có trong app.places thì bị từ chối")
  void rejectsAnUnknownStartPlace() {
    assertRejectedBy("fk_tours_start_place", () -> insertTour(UUID.randomUUID(), 1, null));
  }

  @Test
  @DisplayName("Thành phố xuất phát của một tour không xóa được (RESTRICT, AC17)")
  void restrictsDeletingTheStartPlaceOfATour() {
    UUID hue = insertPlace();
    insertTour(hue, 1, null);

    assertRejectedBy(
        "fk_tours_start_place",
        () -> jdbc.sql("DELETE FROM app.places WHERE id = ?").param(hue).update());
  }

  @Test
  @DisplayName("Địa điểm của một dòng lịch trình không xóa được (RESTRICT, AC17)")
  void restrictsDeletingThePlaceOfAnItineraryItem() {
    UUID tour = insertTour(1);
    UUID citadel = insertPlace();
    insertPlaceItem(tour, 1, citadel);

    assertRejectedBy(
        "fk_tour_itinerary_items_place",
        () -> jdbc.sql("DELETE FROM app.places WHERE id = ?").param(citadel).update());
  }

  @Test
  @DisplayName("Ảnh bìa đang gắn vào một tour không xóa được (RESTRICT)")
  void restrictsDeletingTheCoverImageOfATour() {
    UUID cover = insertImage(1);
    insertTour(insertPlace(), 1, cover);

    assertRejectedBy(
        "fk_tours_cover_image",
        () -> jdbc.sql("DELETE FROM app.images WHERE id = ?").param(cover).update());
  }

  @Test
  @DisplayName("Địa điểm và ảnh mà không tour nào dùng thì xóa được")
  void deletesAPlaceAndAnImageNoTourUses() {
    insertTour(1);
    UUID unusedPlace = insertPlace();
    UUID unusedImage = insertImage(2);

    assertThat(jdbc.sql("DELETE FROM app.places WHERE id = ?").param(unusedPlace).update()).isOne();
    assertThat(jdbc.sql("DELETE FROM app.images WHERE id = ?").param(unusedImage).update()).isOne();
  }

  @Test
  @DisplayName("Xóa tour xóa luôn giá, bản dịch, chuyển hướng slug, dòng lịch trình và chữ của nó")
  void deletingATourDeletesWhatBelongsToIt() {
    UUID tour = insertTour(1);
    jdbc.sql(
            "INSERT INTO app.tour_prices (tour_id, vehicle_type, price_vnd)"
                + " VALUES (?, 'seat-4', 900000)")
        .param(tour)
        .update();
    insertPublishedTranslation(tour, Map.of());
    jdbc.sql(
            "INSERT INTO app.tour_slug_redirects (locale, slug, tour_id)"
                + " VALUES ('en', 'old-hue-tour', ?)")
        .param(tour)
        .update();
    insertPlaceItem(tour, 1, insertPlace());
    UUID lunch = insertTextItem(tour, 2);
    insertItemText(lunch, "en", "Lunch at a local restaurant");

    jdbc.sql("DELETE FROM app.tours WHERE id = ?").param(tour).update();

    assertThat(
            jdbc.sql(
                    """
                    SELECT count(*) FROM app.tour_prices WHERE tour_id = :id
                    UNION ALL SELECT count(*) FROM app.tour_translations WHERE tour_id = :id
                    UNION ALL SELECT count(*) FROM app.tour_slug_redirects WHERE tour_id = :id
                    UNION ALL SELECT count(*) FROM app.tour_itinerary_items WHERE tour_id = :id
                    UNION ALL SELECT count(*) FROM app.tour_itinerary_texts WHERE item_id = :lunch
                    """)
                .param("id", tour)
                .param("lunch", lunch)
                .query(Long.class)
                .list())
        .containsOnly(0L);
  }

  // ---- giá -----------------------------------------------------------

  @ParameterizedTest
  @ValueSource(ints = {999, 100_000_001, 0, -1_000})
  @DisplayName("Giá ngoài 1.000–100.000.000 ₫ thì bị từ chối")
  void rejectsAPriceOutOfRange(int price) {
    UUID tour = insertTour(1);

    assertRejectedBy(
        "ck_tour_prices_price_vnd_range",
        () ->
            jdbc.sql(
                    "INSERT INTO app.tour_prices (tour_id, vehicle_type, price_vnd)"
                        + " VALUES (?, 'seat-4', ?)")
                .params(tour, price)
                .update());
  }

  @Test
  @DisplayName("Giá 1.000 và 100.000.000 ₫ ghi được, mỗi loại xe một giá")
  void acceptsTheBoundsOfThePrice() {
    UUID tour = insertTour(1);

    jdbc.sql(
            "INSERT INTO app.tour_prices (tour_id, vehicle_type, price_vnd)"
                + " VALUES (?, 'seat-4', 1000), (?, 'seat-7', 100000000)")
        .params(tour, tour)
        .update();

    assertThat(count("SELECT count(*) FROM app.tour_prices WHERE tour_id = ?", tour)).isEqualTo(2);
  }

  @Test
  @DisplayName("Giá của loại xe không có trong app.vehicle_types thì bị từ chối")
  void rejectsAPriceOfAnUnknownVehicleType() {
    UUID tour = insertTour(1);

    assertRejectedBy(
        "fk_tour_prices_vehicle_type",
        () ->
            jdbc.sql(
                    "INSERT INTO app.tour_prices (tour_id, vehicle_type, price_vnd)"
                        + " VALUES (?, 'seat-16', 900000)")
                .param(tour)
                .update());
  }

  @Test
  @DisplayName("Hai giá cùng loại xe của một tour thì bị từ chối")
  void rejectsTwoPricesOfOneVehicleType() {
    UUID tour = insertTour(1);
    jdbc.sql(
            "INSERT INTO app.tour_prices (tour_id, vehicle_type, price_vnd)"
                + " VALUES (?, 'seat-4', 900000)")
        .param(tour)
        .update();

    assertRejectedBy(
        "tour_prices_pkey",
        () ->
            jdbc.sql(
                    "INSERT INTO app.tour_prices (tour_id, vehicle_type, price_vnd)"
                        + " VALUES (?, 'seat-4', 950000)")
                .param(tour)
                .update());
  }

  // ---- bản dịch -------------------------------------------------------

  @Test
  @DisplayName("Bản PUBLISHED đủ trường ghi được, mảng giá gồm và không gồm mặc định trống")
  void storesAPublishedTranslation() {
    UUID tour = insertTour(1);

    insertPublishedTranslation(tour, Map.of());

    assertThat(
            count(
                "SELECT count(*) FROM app.tour_translations WHERE tour_id = ?"
                    + " AND included = '{}' AND excluded = '{}'",
                tour))
        .isOne();
  }

  @Test
  @DisplayName("Bản DRAFT không slug, tên, title hay meta description ghi được")
  void storesAnEmptyDraft() {
    UUID tour = insertTour(1);

    insertDraftTranslation(tour, "vi", null);

    assertThat(count("SELECT count(*) FROM app.tour_translations WHERE tour_id = ?", tour)).isOne();
  }

  @ParameterizedTest
  @ValueSource(
      strings = {"Hue-Tour", "hue--tour", "-hue-tour", "hue-tour-", "huế-tour", "hue tour", ""})
  @DisplayName("Slug sai mẫu ^[a-z0-9]+(-[a-z0-9]+)*$ thì bị từ chối")
  void rejectsASlugOutsideThePattern(String slug) {
    UUID tour = insertTour(1);

    assertRejectedBy(
        "ck_tour_translations_slug_format", () -> insertDraftTranslation(tour, "en", slug));
  }

  @Test
  @DisplayName("Slug trùng ở cùng ngôn ngữ thì bị từ chối; cùng slug ở ngôn ngữ khác ghi được")
  void rejectsADuplicateSlugInOneLocaleOnly() {
    UUID first = insertTour(1);
    UUID second = insertTour(2);
    insertDraftTranslation(first, "en", "dmz-tour-from-hue");
    insertDraftTranslation(second, "vi", "dmz-tour-from-hue");

    assertRejectedBy(
        "tour_translations_locale_slug_unique",
        () -> insertDraftTranslation(second, "en", "dmz-tour-from-hue"));
  }

  @Test
  @DisplayName("Tour và tuyến cùng slug ở cùng ngôn ngữ ghi được (NFR13)")
  void acceptsATourAndARouteWithTheSameSlug() {
    UUID tour = insertTour(1);
    UUID route =
        jdbc.sql(
                """
                INSERT INTO app.routes (origin_place_id, destination_place_id, distance_km,
                                        duration_minutes, position)
                VALUES (?, ?, 100, 150, 1)
                RETURNING id
                """)
            .params(insertPlace(), insertPlace())
            .query(UUID.class)
            .single();
    jdbc.sql(
            "INSERT INTO app.route_translations (route_id, locale, status, slug)"
                + " VALUES (?, 'en', 'DRAFT', 'hue-to-hoi-an')")
        .param(route)
        .update();

    insertDraftTranslation(tour, "en", "hue-to-hoi-an");

    assertThat(count("SELECT count(*) FROM app.tour_translations WHERE tour_id = ?", tour)).isOne();
  }

  @ParameterizedTest
  @ValueSource(strings = {"slug", "name", "seo_title", "seo_description"})
  @DisplayName("Bản PUBLISHED thiếu slug, tên, title hay meta description thì bị từ chối")
  void rejectsAPublishedTranslationWithoutARequiredField(String column) {
    UUID tour = insertTour(1);
    Map<String, Object> missing = new LinkedHashMap<>();
    missing.put(column, null);

    assertRejectedBy(
        "ck_tour_translations_published_complete", () -> insertPublishedTranslation(tour, missing));
  }

  @Test
  @DisplayName("Bản PUBLISHED không có published_at thì bị từ chối")
  void rejectsAPublishedTranslationWithoutPublishedAt() {
    UUID tour = insertTour(1);
    Map<String, Object> missing = new LinkedHashMap<>();
    missing.put("published_at", null);

    assertRejectedBy(
        "ck_tour_translations_published_at", () -> insertPublishedTranslation(tour, missing));
  }

  @Test
  @DisplayName("Trạng thái khác DRAFT và PUBLISHED thì bị từ chối")
  void rejectsAnUnknownStatus() {
    UUID tour = insertTour(1);

    assertRejectedBy(
        "ck_tour_translations_status",
        () ->
            jdbc.sql(
                    "INSERT INTO app.tour_translations (tour_id, locale, status)"
                        + " VALUES (?, 'en', 'ARCHIVED')")
                .param(tour)
                .update());
  }

  @Test
  @DisplayName("Bản dịch ở ngôn ngữ không có trong app.locales thì bị từ chối")
  void rejectsATranslationInAnUnknownLocale() {
    UUID tour = insertTour(1);

    assertRejectedBy("fk_tour_translations_locale", () -> insertDraftTranslation(tour, "de", null));
  }

  @ParameterizedTest
  @ValueSource(strings = {"name", "seo_title", "seo_description", "intro"})
  @DisplayName("Chữ chỉ có khoảng trắng (cả U+3000) thì bị từ chối")
  void rejectsBlankText(String column) {
    UUID tour = insertTour(1);
    Map<String, Object> blank = new LinkedHashMap<>();
    blank.put(column, " \t\u3000 ");

    assertRejectedBy(
        "ck_tour_translations_text_non_blank", () -> insertPublishedTranslation(tour, blank));
  }

  /** Chuỗi {@code length} ký tự: slug là chữ ASCII; cột khác là chữ có dấu, nhiều byte UTF-8. */
  private static String textOfLength(String column, int length) {
    return (column.equals("slug") ? "a" : "ồ").repeat(length);
  }

  @ParameterizedTest
  @CsvSource({
    "slug,            100",
    "name,            120",
    "seo_title,       120",
    "seo_description, 320",
    "intro,           5000",
  })
  @DisplayName("Chữ dài đúng giới hạn cứng của NFR9 ghi được")
  void acceptsTextOfTheMaximumLength(String column, int max) {
    Map<String, Object> override = new LinkedHashMap<>();
    override.put(column, textOfLength(column, max));

    insertPublishedTranslation(insertTour(1), override);

    assertThat(
            count(
                "SELECT count(*) FROM app.tour_translations WHERE char_length(" + column + ") = ?",
                max))
        .isOne();
  }

  @ParameterizedTest
  @CsvSource({
    "slug,            100",
    "name,            120",
    "seo_title,       120",
    "seo_description, 320",
    "intro,           5000",
  })
  @DisplayName("Chữ dài hơn giới hạn cứng của NFR9 một ký tự thì bị từ chối")
  void rejectsTextOneCharacterOverTheMaximumLength(String column, int max) {
    UUID tour = insertTour(1);
    Map<String, Object> override = new LinkedHashMap<>();
    override.put(column, textOfLength(column, max + 1));

    assertThatThrownBy(() -> insertPublishedTranslation(tour, override))
        .isInstanceOf(DataIntegrityViolationException.class)
        .hasMessageContaining("character varying(" + max + ")");
  }

  @ParameterizedTest
  @ValueSource(strings = {"included", "excluded"})
  @DisplayName("Giá gồm và không gồm: 30 dòng, mỗi dòng 200 ký tự ghi được")
  void acceptsThirtyItemsOfTwoHundredCharacters(String column) {
    UUID tour = insertTour(1);
    insertPublishedTranslation(tour, Map.of());
    String[] items = new String[30];
    java.util.Arrays.fill(items, "ồ".repeat(200));

    jdbc.sql("UPDATE app.tour_translations SET " + column + " = ? WHERE tour_id = ?")
        .params(items, tour)
        .update();

    assertThat(
            count(
                "SELECT cardinality(" + column + ") FROM app.tour_translations WHERE tour_id = ?",
                tour))
        .isEqualTo(30);
  }

  @ParameterizedTest
  @CsvSource({
    "included, 31 items",
    "included, 201 characters",
    "included, blank item",
    "excluded, 31 items",
    "excluded, 201 characters",
    "excluded, blank item",
  })
  @DisplayName("Giá gồm hay không gồm: trên 30 dòng, dòng trên 200 ký tự, dòng trống: từ chối")
  void rejectsItemsOutsideTheLimits(String column, String problem) {
    UUID tour = insertTour(1);
    insertPublishedTranslation(tour, Map.of());
    String[] items =
        switch (problem) {
          case "31 items" -> {
            String[] many = new String[31];
            java.util.Arrays.fill(many, "Tolls");
            yield many;
          }
          case "201 characters" -> new String[] {"ồ".repeat(201)};
          default -> new String[] {"Tolls", "\u3000"};
        };

    assertRejectedBy(
        "ck_tour_translations_" + column + "_items",
        () ->
            jdbc.sql("UPDATE app.tour_translations SET " + column + " = ? WHERE tour_id = ?")
                .params(items, tour)
                .update());
  }

  // ---- chuyển hướng slug -----------------------------------------------

  @Test
  @DisplayName("Chuyển hướng slug ghi được, created_at tự sinh")
  void storesASlugRedirect() {
    UUID tour = insertTour(1);

    jdbc.sql(
            "INSERT INTO app.tour_slug_redirects (locale, slug, tour_id)"
                + " VALUES ('en', 'hue-city-tour', ?)")
        .param(tour)
        .update();

    assertThat(
            count(
                "SELECT count(*) FROM app.tour_slug_redirects WHERE tour_id = ?"
                    + " AND created_at IS NOT NULL",
                tour))
        .isOne();
  }

  @ParameterizedTest
  @ValueSource(strings = {"Hue-Tour", "hue--tour", "hue_tour", ""})
  @DisplayName("Slug cũ sai mẫu thì bị từ chối")
  void rejectsARedirectSlugOutsideThePattern(String slug) {
    UUID tour = insertTour(1);

    assertRejectedBy(
        "ck_tour_slug_redirects_slug_format",
        () ->
            jdbc.sql(
                    "INSERT INTO app.tour_slug_redirects (locale, slug, tour_id)"
                        + " VALUES ('en', ?, ?)")
                .params(slug, tour)
                .update());
  }

  @Test
  @DisplayName("Một slug cũ chỉ trỏ một tour trong một ngôn ngữ")
  void rejectsADuplicateRedirectInOneLocale() {
    UUID first = insertTour(1);
    UUID second = insertTour(2);
    jdbc.sql(
            "INSERT INTO app.tour_slug_redirects (locale, slug, tour_id)"
                + " VALUES ('en', 'hue-tour', ?), ('vi', 'hue-tour', ?)")
        .params(first, second)
        .update();

    assertRejectedBy(
        "tour_slug_redirects_pkey",
        () ->
            jdbc.sql(
                    "INSERT INTO app.tour_slug_redirects (locale, slug, tour_id)"
                        + " VALUES ('en', 'hue-tour', ?)")
                .param(second)
                .update());
  }

  // ---- dòng lịch trình -------------------------------------------------

  @Test
  @DisplayName("Dòng Địa điểm và dòng chữ tự do có giờ HH:mm ghi được, theo thứ tự")
  void storesPlaceAndTextItemsWithATime() {
    UUID tour = insertTour(1);
    UUID citadel = insertPlaceItem(tour, 1, insertPlace());
    UUID lunch = insertTextItem(tour, 2);
    jdbc.sql("UPDATE app.tour_itinerary_items SET time_of_day = '08:30' WHERE id = ?")
        .param(citadel)
        .update();
    insertItemText(lunch, "en", "Lunch at a local restaurant");
    insertItemText(lunch, "vi", "Ăn trưa ở quán địa phương");

    assertThat(
            jdbc.sql(
                    "SELECT kind FROM app.tour_itinerary_items WHERE tour_id = ? ORDER BY position")
                .param(tour)
                .query(String.class)
                .list())
        .containsExactly("PLACE", "TEXT");
    assertThat(
            jdbc.sql("SELECT time_of_day FROM app.tour_itinerary_items WHERE id = ?")
                .param(citadel)
                .query(LocalTime.class)
                .single())
        .isEqualTo(LocalTime.of(8, 30));
    assertThat(count("SELECT count(*) FROM app.tour_itinerary_texts WHERE item_id = ?", lunch))
        .isEqualTo(2);
  }

  @Test
  @DisplayName("TIME(0) không giữ phần lẻ của giây")
  void dropsFractionsOfASecond() {
    UUID item = insertTextItem(insertTour(1), 1);

    jdbc.sql("UPDATE app.tour_itinerary_items SET time_of_day = '08:30:00.4' WHERE id = ?")
        .param(item)
        .update();

    assertThat(
            jdbc.sql("SELECT time_of_day::text FROM app.tour_itinerary_items WHERE id = ?")
                .param(item)
                .query(String.class)
                .single())
        .isEqualTo("08:30:00");
  }

  @ParameterizedTest
  @ValueSource(ints = {0, -1, 21})
  @DisplayName("Dòng lịch trình ở vị trí ngoài 1–20 thì bị từ chối")
  void rejectsAnItemPositionOutOfRange(int position) {
    UUID tour = insertTour(1);

    assertRejectedBy(
        "ck_tour_itinerary_items_position_range", () -> insertTextItem(tour, position));
  }

  @Test
  @DisplayName("Vị trí 1 và 20 ghi được")
  void acceptsTheBoundsOfThePosition() {
    UUID tour = insertTour(1);

    insertTextItem(tour, 1);
    insertTextItem(tour, 20);

    assertThat(count("SELECT count(*) FROM app.tour_itinerary_items WHERE tour_id = ?", tour))
        .isEqualTo(2);
  }

  @Test
  @DisplayName("Hai dòng cùng vị trí của một tour bị từ chối khi transaction kiểm ràng buộc")
  void rejectsTwoItemsAtTheSamePosition() {
    UUID tour = insertTour(1);
    insertTextItem(tour, 1);
    insertTextItem(tour, 1);

    assertRejectedBy(
        "tour_itinerary_items_tour_position_unique",
        () -> jdbc.sql("SET CONSTRAINTS ALL IMMEDIATE").update());
  }

  @Test
  @DisplayName("Đổi chỗ hai dòng của một tour trong một transaction được (DEFERRABLE)")
  void swapsTwoItemsInOneTransaction() {
    UUID tour = insertTour(1);
    UUID first = insertTextItem(tour, 1);
    UUID second = insertTextItem(tour, 2);

    jdbc.sql("UPDATE app.tour_itinerary_items SET position = 2 WHERE id = ?").param(first).update();
    jdbc.sql("UPDATE app.tour_itinerary_items SET position = 1 WHERE id = ?")
        .param(second)
        .update();
    jdbc.sql("SET CONSTRAINTS ALL IMMEDIATE").update();

    assertThat(
            jdbc.sql("SELECT id FROM app.tour_itinerary_items WHERE tour_id = ? ORDER BY position")
                .param(tour)
                .query(UUID.class)
                .list())
        .containsExactly(second, first);
  }

  @Test
  @DisplayName("Loại dòng khác PLACE và TEXT thì bị từ chối")
  void rejectsAnUnknownKind() {
    UUID tour = insertTour(1);

    assertRejectedBy(
        "ck_tour_itinerary_items_kind",
        () ->
            jdbc.sql(
                    "INSERT INTO app.tour_itinerary_items (tour_id, position, kind)"
                        + " VALUES (?, 1, 'NOTE')")
                .param(tour)
                .update());
  }

  @Test
  @DisplayName("Dòng PLACE không có địa điểm thì bị từ chối")
  void rejectsAPlaceItemWithoutAPlace() {
    UUID tour = insertTour(1);

    assertRejectedBy(
        "ck_tour_itinerary_items_place_matches_kind",
        () ->
            jdbc.sql(
                    "INSERT INTO app.tour_itinerary_items (tour_id, position, kind)"
                        + " VALUES (?, 1, 'PLACE')")
                .param(tour)
                .update());
  }

  @Test
  @DisplayName("Dòng TEXT có địa điểm thì bị từ chối")
  void rejectsATextItemWithAPlace() {
    UUID tour = insertTour(1);
    UUID place = insertPlace();

    assertRejectedBy(
        "ck_tour_itinerary_items_place_matches_kind",
        () ->
            jdbc.sql(
                    "INSERT INTO app.tour_itinerary_items (tour_id, position, kind, place_id)"
                        + " VALUES (?, 1, 'TEXT', ?)")
                .params(tour, place)
                .update());
  }

  @Test
  @DisplayName("Dòng có địa điểm không có trong app.places thì bị từ chối")
  void rejectsAnItemOfAnUnknownPlace() {
    UUID tour = insertTour(1);

    assertRejectedBy(
        "fk_tour_itinerary_items_place", () -> insertPlaceItem(tour, 1, UUID.randomUUID()));
  }

  // ---- chữ của dòng tự do -------------------------------------------

  @Test
  @DisplayName("Chữ cho một dòng PLACE bị từ chối (khóa ngoại tới cặp id, kind)")
  void rejectsTextForAPlaceItem() {
    UUID item = insertPlaceItem(insertTour(1), 1, insertPlace());

    assertRejectedBy("fk_tour_itinerary_texts_item", () -> insertItemText(item, "en", "Lunch"));
  }

  @Test
  @DisplayName("Chữ ghi item_kind khác TEXT thì bị từ chối")
  void rejectsTextWhoseKindIsNotText() {
    UUID item = insertPlaceItem(insertTour(1), 1, insertPlace());

    assertRejectedBy(
        "ck_tour_itinerary_texts_item_kind",
        () ->
            jdbc.sql(
                    "INSERT INTO app.tour_itinerary_texts (item_id, item_kind, locale, text)"
                        + " VALUES (?, 'PLACE', 'en', 'Lunch')")
                .param(item)
                .update());
  }

  @Test
  @DisplayName("Dòng TEXT còn chữ không đổi được sang PLACE tại chỗ (khóa ngoại không DEFERRABLE)")
  void blocksChangingTheKindOfATextItemThatHasText() {
    UUID item = insertTextItem(insertTour(1), 1);
    insertItemText(item, "en", "Lunch at a local restaurant");
    UUID place = insertPlace();

    assertRejectedBy(
        "fk_tour_itinerary_texts_item",
        () ->
            jdbc.sql(
                    "UPDATE app.tour_itinerary_items SET kind = 'PLACE', place_id = ?"
                        + " WHERE id = ?")
                .params(place, item)
                .update());
  }

  @Test
  @DisplayName("Xóa một dòng TEXT xóa luôn chữ của nó (ON DELETE CASCADE)")
  void deletingATextItemDeletesItsText() {
    UUID item = insertTextItem(insertTour(1), 1);
    insertItemText(item, "en", "Lunch at a local restaurant");

    jdbc.sql("DELETE FROM app.tour_itinerary_items WHERE id = ?").param(item).update();

    assertThat(count("SELECT count(*) FROM app.tour_itinerary_texts WHERE item_id = ?", item))
        .isZero();
  }

  @Test
  @DisplayName("Chữ dài 120 ký tự ghi được, 121 ký tự bị từ chối")
  void limitsTheTextToOneHundredTwentyCharacters() {
    UUID item = insertTextItem(insertTour(1), 1);
    insertItemText(item, "en", "ồ".repeat(120));

    assertThatThrownBy(() -> insertItemText(item, "vi", "ồ".repeat(121)))
        .isInstanceOf(DataIntegrityViolationException.class)
        .hasMessageContaining("character varying(120)");
  }

  @ParameterizedTest
  @ValueSource(strings = {"", "   ", "\t\n", "\u3000"})
  @DisplayName("Chữ trống hay chỉ có khoảng trắng thì bị từ chối")
  void rejectsBlankItemText(String text) {
    UUID item = insertTextItem(insertTour(1), 1);

    assertRejectedBy(
        "ck_tour_itinerary_texts_text_non_blank", () -> insertItemText(item, "en", text));
  }

  @Test
  @DisplayName("Chữ NULL thì bị từ chối")
  void rejectsNullItemText() {
    UUID item = insertTextItem(insertTour(1), 1);

    assertThatThrownBy(() -> insertItemText(item, "en", null))
        .isInstanceOf(DataIntegrityViolationException.class)
        .hasMessageContaining("\"text\"");
  }

  @Test
  @DisplayName("Chữ ở ngôn ngữ không có trong app.locales thì bị từ chối")
  void rejectsItemTextInAnUnknownLocale() {
    UUID item = insertTextItem(insertTour(1), 1);

    assertRejectedBy(
        "fk_tour_itinerary_texts_locale", () -> insertItemText(item, "de", "Mittagessen"));
  }

  @Test
  @DisplayName("Hai chữ cùng ngôn ngữ của một dòng thì bị từ chối")
  void rejectsTwoTextsInOneLocale() {
    UUID item = insertTextItem(insertTour(1), 1);
    insertItemText(item, "en", "Lunch");

    assertRejectedBy("tour_itinerary_texts_pkey", () -> insertItemText(item, "en", "Lunch again"));
  }

  @Test
  @DisplayName("Mỗi dòng thêm có id mới UUIDv7")
  void givesEveryItemANewVersion7Id() {
    UUID tour = insertTour(1);

    List<UUID> ids = List.of(insertTextItem(tour, 1), insertTextItem(tour, 2));

    assertThat(ids).doesNotHaveDuplicates().allSatisfy(id -> assertThat(id.version()).isEqualTo(7));
  }
}
