package com.tungph7.learnpostgres.feature.route;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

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
 * Lược đồ của V22 (PCAR-55; mục Database Changes của plan PCAR-52): seed, CHECK, khóa ngoại, index
 * và 4 quyền mới của ADMIN, trên Postgres thật. CHECK và khóa ngoại là lớp chặn thứ hai của AC37,
 * AC41, AC45 (NFR10, NFR15): api kiểm trước, DB chặn nếu api để lọt.
 *
 * <p>Mỗi test chạy trong transaction của {@code @JdbcTest} và rollback ở cuối; một lệnh sai làm
 * hỏng transaction, nên mỗi test (mỗi lượt của test tham số) chỉ có một lệnh bị từ chối. Mỗi lần từ
 * chối được so với tên ràng buộc, để chắc đúng ràng buộc đó chặn.
 */
@JdbcTest
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
class RouteSchemaJdbcTest extends AbstractContainerBaseTest {

  /** Danh sách ngôn ngữ của web; test chạy ở {@code apps/api}. */
  private static final Path WEB_I18N = Path.of("..", "web", "src", "config", "i18n.ts");

  /** Một storage_key hợp lệ: 32 chữ hex thường. */
  private static final String IMAGE_HEX = "0123456789abcdef0123456789abcdef";

  @Autowired JdbcClient jdbc;

  // ---- dữ liệu thử -----------------------------------------------------

  private static String key(int n) {
    return "%032x".formatted(n);
  }

  private UUID insertImage(String storageKey) {
    return jdbc.sql(
            """
            INSERT INTO app.images (storage_key, content_type, width, height, byte_size)
            VALUES (?, 'image/jpeg', 2048, 1365, 412345)
            RETURNING id
            """)
        .param(storageKey)
        .query(UUID.class)
        .single();
  }

  private UUID insertPlace() {
    return insertPlace(null);
  }

  private UUID insertPlace(UUID imageId) {
    return jdbc.sql("INSERT INTO app.places (is_airport, image_id) VALUES (false, ?) RETURNING id")
        .param(imageId)
        .query(UUID.class)
        .single();
  }

  private UUID insertRoute(UUID origin, UUID destination, int position) {
    return insertRoute(origin, destination, position, null);
  }

  private UUID insertRoute(UUID origin, UUID destination, int position, UUID coverImageId) {
    return jdbc.sql(
            """
            INSERT INTO app.routes (origin_place_id, destination_place_id, distance_km,
                                    duration_minutes, position, cover_image_id)
            VALUES (?, ?, 120, 180, ?, ?)
            RETURNING id
            """)
        .params(origin, destination, position, coverImageId)
        .query(UUID.class)
        .single();
  }

  private UUID insertRoute(int position) {
    return insertRoute(insertPlace(), insertPlace(), position);
  }

  private void insertDraftTranslation(UUID route, String locale, String slug) {
    jdbc.sql(
            "INSERT INTO app.route_translations (route_id, locale, status, slug)"
                + " VALUES (?, ?, 'DRAFT', ?)")
        .params(route, locale, slug)
        .update();
  }

  /** Bản PUBLISHED đủ trường, với một cột bị đặt lại theo {@code override}. */
  private void insertPublishedTranslation(UUID route, Map<String, Object> override) {
    Map<String, Object> row = new LinkedHashMap<>();
    row.put("route_id", route);
    row.put("locale", "en");
    row.put("status", "PUBLISHED");
    row.put("published_at", java.sql.Timestamp.from(java.time.Instant.now()));
    row.put("slug", "da-nang-to-hoi-an");
    row.put("name", "Da Nang to Hoi An");
    row.put("seo_title", "Private car Da Nang to Hoi An");
    row.put("seo_description", "Private car with driver from Da Nang to Hoi An, fixed price.");
    row.put("intro", null);
    row.putAll(override);
    jdbc.sql(
            """
            INSERT INTO app.route_translations (route_id, locale, status, published_at, slug, name,
                                                seo_title, seo_description, intro)
            VALUES (:route_id, :locale, :status, :published_at, :slug, :name, :seo_title,
                    :seo_description, :intro)
            """)
        .params(row)
        .update();
  }

  private void insertPlaceTranslation(
      UUID place, String name, String where, String wait, String late) {
    jdbc.sql(
            """
            INSERT INTO app.place_translations (place_id, locale, name, pickup_where, pickup_wait,
                                                pickup_late)
            VALUES (?, 'en', ?, ?, ?, ?)
            """)
        .params(place, name, where, wait, late)
        .update();
  }

  private void setItems(UUID route, String column, String[] items) {
    jdbc.sql("UPDATE app.route_translations SET " + column + " = ? WHERE route_id = ?")
        .params(items, route)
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

  // ---- seed -----------------------------------------------------------

  @Test
  @DisplayName("app.locales có đúng 6 dòng, theo thứ tự và language tag của i18n.ts của web")
  void seedsTheLocalesOfTheWebInItsOrder() throws IOException {
    String i18n = Files.readString(WEB_I18N, StandardCharsets.UTF_8);
    Matcher list = Pattern.compile("locales = \\[([^\\]]*)\\]").matcher(i18n);
    assertThat(list.find()).as("export const locales của %s", WEB_I18N).isTrue();
    List<Map<String, Object>> expected = new ArrayList<>();
    int position = 1;
    for (String quoted : list.group(1).split(",")) {
      String code = quoted.strip().replace("'", "");
      Matcher tag = Pattern.compile("\\b" + code + ": \\{ languageTag: '([^']+)'").matcher(i18n);
      assertThat(tag.find()).as("languageTag của %s", code).isTrue();
      expected.add(Map.of("code", code, "language_tag", tag.group(1), "position", position++));
    }

    List<Map<String, Object>> locales =
        jdbc.sql("SELECT code, language_tag, position FROM app.locales ORDER BY position")
            .query()
            .listOfRows();

    assertThat(expected).hasSize(6);
    assertThat(locales).containsExactlyElementsOf(expected);
    assertThat(locales)
        .extracting(row -> row.get("code"))
        .containsExactly("en", "vi", "ko", "zh", "ja", "fr");
    assertThat(locales.get(3)).containsEntry("language_tag", "zh-Hans");
  }

  @Test
  @DisplayName("app.vehicle_types có seat-4 (4 chỗ) rồi seat-7 (7 chỗ)")
  void seedsTheTwoVehicleTypes() {
    assertThat(
            jdbc.sql("SELECT code, seats, position FROM app.vehicle_types ORDER BY position")
                .query()
                .listOfRows())
        .containsExactly(
            Map.of("code", "seat-4", "seats", 4, "position", 1),
            Map.of("code", "seat-7", "seats", 7, "position", 2));
  }

  @Test
  @DisplayName("app.usd_exchange_rate có một dòng id 1, vnd_per_usd NULL, version 0")
  void seedsOneEmptyExchangeRate() {
    Map<String, Object> row = jdbc.sql("SELECT * FROM app.usd_exchange_rate").query().singleRow();

    assertThat(row)
        .containsEntry("id", 1)
        .containsEntry("vnd_per_usd", null)
        .containsEntry("version", 0L)
        .containsEntry("created_by", "system")
        .containsEntry("updated_by", "system");
  }

  @Test
  @DisplayName("Bảng gốc không có dòng nào: tuyến, địa điểm, giá và ảnh không nằm trong migration")
  void seedsNoRoutePlacePriceOrImage() {
    assertThat(
            count(
                "SELECT (SELECT count(*) FROM app.routes) + (SELECT count(*) FROM app.places)"
                    + " + (SELECT count(*) FROM app.route_prices)"
                    + " + (SELECT count(*) FROM app.images)"))
        .isZero();
  }

  @Test
  @DisplayName("ADMIN có 4 quyền mới, mỗi quyền một method và path của nhóm")
  void grantsTheFourNewPermissionsToAdmin() {
    List<Map<String, Object>> permissions =
        jdbc.sql(
                """
                SELECT p.code, p.module, p.http_method, p.path
                FROM app.role_permissions rp
                JOIN app.permissions p ON p.code = rp.permission_code
                WHERE rp.role_code = 'ADMIN'
                  AND p.code IN ('route:manage', 'place:manage', 'image:upload',
                                 'exchange-rate:manage')
                ORDER BY p.code
                """)
            .query()
            .listOfRows();

    assertThat(permissions)
        .containsExactly(
            Map.of(
                "code", "exchange-rate:manage",
                "module", "exchange-rate",
                "http_method", "PUT",
                "path", "/api/v1/admin/exchange-rate"),
            Map.of(
                "code", "image:upload",
                "module", "image",
                "http_method", "POST",
                "path", "/api/v1/admin/images"),
            Map.of(
                "code", "place:manage",
                "module", "place",
                "http_method", "PUT",
                "path", "/api/v1/admin/places/{placeId}"),
            Map.of(
                "code", "route:manage",
                "module", "route",
                "http_method", "PUT",
                "path", "/api/v1/admin/routes/{routeId}"));
    assertThat(count("SELECT count(*) FROM app.role_permissions WHERE role_code = 'CUSTOMER'"))
        .isZero();
  }

  @Test
  @DisplayName("V22 ghi một dòng vào app._app_migration_log")
  void logsTheMigration() {
    assertThat(
            count(
                "SELECT count(*) FROM app._app_migration_log WHERE migration_name ="
                    + " 'V22__create_places_routes_images_and_exchange_rate'"))
        .isOne();
  }

  // ---- cột audit, index ----------------------------------------------

  @ParameterizedTest
  @ValueSource(strings = {"images", "places", "routes", "usd_exchange_rate"})
  @DisplayName("Bảng gốc có cột audit và version như BaseEntity, và trigger updated_at")
  void rootTablesHaveTheAuditColumnsOfBaseEntity(String table) {
    assertThat(
            jdbc.sql(
                    """
                    SELECT column_name || ' ' || data_type || ' ' || is_nullable
                    FROM information_schema.columns
                    WHERE table_schema = 'app' AND table_name = ?
                      AND column_name IN ('created_at', 'created_by', 'updated_at', 'updated_by',
                                          'version')
                    ORDER BY column_name
                    """)
                .param(table)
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
                "SELECT count(*) FROM pg_trigger WHERE tgrelid = ?::regclass" + " AND tgname = ?",
                "app." + table,
                "trg_" + table + "_set_updated_at"))
        .isOne();
  }

  @ParameterizedTest
  @CsvSource({
    "route_translations, '(locale, status)'",
    "route_stops, '(place_id)'",
    "routes, '(origin_place_id)'",
    "routes, '(destination_place_id)'",
    "images, '(attached_at, created_at)'",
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

  // ---- ảnh ----------------------------------------------------------

  @Test
  @DisplayName("Ảnh hợp lệ ghi được: id UUIDv7 và cột audit tự sinh, chưa gắn")
  void storesAValidImage() {
    UUID id = insertImage(IMAGE_HEX);

    Map<String, Object> row =
        jdbc.sql("SELECT * FROM app.images WHERE id = ?").param(id).query().singleRow();
    assertThat(id.version()).isEqualTo(7);
    assertThat(row)
        .containsEntry("storage_key", IMAGE_HEX)
        .containsEntry("attached_at", null)
        .containsEntry("retired_at", null)
        .containsEntry("version", 0L);
  }

  @ParameterizedTest
  @ValueSource(
      strings = {
        "0123456789ABCDEF0123456789ABCDEF",
        "0123456789abcdeg0123456789abcdef",
        "../../etc/passwd",
        "0123456789abcdef",
        "0123456789abcdef0123456789abcde/"
      })
  @DisplayName("storage_key không phải 32 chữ hex thường thì bị từ chối")
  void rejectsAStorageKeyOutsideThePattern(String storageKey) {
    assertRejectedBy("ck_images_storage_key_format", () -> insertImage(storageKey));
  }

  @Test
  @DisplayName("Hai ảnh cùng storage_key thì bị từ chối")
  void rejectsADuplicateStorageKey() {
    insertImage(IMAGE_HEX);

    assertRejectedBy("images_storage_key_unique", () -> insertImage(IMAGE_HEX));
  }

  @ParameterizedTest
  @CsvSource({
    "image/png,  2048, 1365, 1, ck_images_content_type",
    "image/jpeg, 0,    1365, 1, ck_images_width_range",
    "image/jpeg, 2049, 1365, 1, ck_images_width_range",
    "image/jpeg, 2048, 0,    1, ck_images_height_range",
    "image/jpeg, 2048, 2049, 1, ck_images_height_range",
    "image/jpeg, 2048, 1365, 0, ck_images_byte_size_positive",
  })
  @DisplayName("Kiểu khác image/jpeg, rộng hay cao ngoài 1–2.048, cỡ file 0: bị từ chối")
  void rejectsAnImageOutsideItsLimits(
      String contentType, int width, int height, int byteSize, String constraint) {
    assertRejectedBy(
        constraint,
        () ->
            jdbc.sql(
                    "INSERT INTO app.images (storage_key, content_type, width, height, byte_size)"
                        + " VALUES (?, ?, ?, ?, ?)")
                .params(IMAGE_HEX, contentType, width, height, byteSize)
                .update());
  }

  @Test
  @DisplayName("Ảnh thôi dùng mà chưa từng gắn thì bị từ chối")
  void rejectsARetiredImageThatWasNeverAttached() {
    UUID id = insertImage(IMAGE_HEX);

    assertRejectedBy(
        "ck_images_retired_after_attached",
        () -> jdbc.sql("UPDATE app.images SET retired_at = now() WHERE id = ?").param(id).update());
  }

  @Test
  @DisplayName("Ảnh đã gắn rồi thôi dùng thì ghi được")
  void acceptsAnAttachedThenRetiredImage() {
    UUID id = insertImage(IMAGE_HEX);

    jdbc.sql("UPDATE app.images SET attached_at = now(), retired_at = now() WHERE id = ?")
        .param(id)
        .update();

    assertThat(count("SELECT count(*) FROM app.images WHERE retired_at IS NOT NULL")).isOne();
  }

  @Test
  @DisplayName("Ảnh của một địa điểm không xóa được (RESTRICT)")
  void restrictsDeletingTheImageOfAPlace() {
    UUID image = insertImage(IMAGE_HEX);
    insertPlace(image);

    assertRejectedBy(
        "fk_places_image",
        () -> jdbc.sql("DELETE FROM app.images WHERE id = ?").param(image).update());
  }

  @Test
  @DisplayName("Ảnh bìa của một tuyến không xóa được (RESTRICT)")
  void restrictsDeletingTheCoverImageOfARoute() {
    UUID image = insertImage(IMAGE_HEX);
    insertRoute(insertPlace(), insertPlace(), 1, image);

    assertRejectedBy(
        "fk_routes_cover_image",
        () -> jdbc.sql("DELETE FROM app.images WHERE id = ?").param(image).update());
  }

  @Test
  @DisplayName("Ảnh không còn ai trỏ tới thì xóa được")
  void deletesAnImageNobodyPointsTo() {
    UUID image = insertImage(IMAGE_HEX);

    assertThat(jdbc.sql("DELETE FROM app.images WHERE id = ?").param(image).update()).isOne();
  }

  // ---- địa điểm -------------------------------------------------------

  @Test
  @DisplayName("Địa điểm sân bay có đủ ba mục đón ghi được, mặc định không phải sân bay")
  void storesAPlaceWithItsAirportPickup() {
    UUID place =
        jdbc.sql("INSERT INTO app.places DEFAULT VALUES RETURNING id").query(UUID.class).single();

    insertPlaceTranslation(place, "Da Nang Airport", "Arrival hall", "60 minutes", "We track it");

    assertThat(
            jdbc.sql("SELECT is_airport FROM app.places WHERE id = ?")
                .param(place)
                .query(Boolean.class)
                .single())
        .isFalse();
    assertThat(count("SELECT count(*) FROM app.place_translations WHERE place_id = ?", place))
        .isOne();
  }

  @ParameterizedTest
  @CsvSource(
      nullValues = "NULL",
      value = {
        "Arrival hall, NULL,       NULL",
        "NULL,         60 minutes, NULL",
        "NULL,         NULL,       We track it",
        "Arrival hall, 60 minutes, NULL",
        "Arrival hall, NULL,       We track it",
        "NULL,         60 minutes, We track it",
      })
  @DisplayName("Ba mục đón sân bay không cùng có hay cùng trống thì bị từ chối")
  void rejectsAPartialAirportPickup(String where, String wait, String late) {
    UUID place = insertPlace();

    assertRejectedBy(
        "ck_place_translations_pickup_all_or_none",
        () -> insertPlaceTranslation(place, "Da Nang Airport", where, wait, late));
  }

  @ParameterizedTest
  @CsvSource(
      nullValues = "NULL",
      value = {
        "'   ', NULL,  ck_place_translations_name_non_blank",
        "Hue,   '  ',  ck_place_translations_description_non_blank",
      })
  @DisplayName("Tên hay mô tả chỉ có khoảng trắng thì bị từ chối")
  void rejectsABlankNameOrDescription(String name, String description, String constraint) {
    UUID place = insertPlace();

    assertRejectedBy(
        constraint,
        () ->
            jdbc.sql(
                    "INSERT INTO app.place_translations (place_id, locale, name, description)"
                        + " VALUES (?, 'en', ?, ?)")
                .params(place, name, description)
                .update());
  }

  @Test
  @DisplayName("Mục đón sân bay chỉ có khoảng trắng thì bị từ chối")
  void rejectsABlankAirportPickupItem() {
    UUID place = insertPlace();

    assertRejectedBy(
        "ck_place_translations_pickup_non_blank",
        () -> insertPlaceTranslation(place, "Da Nang Airport", "Arrival hall", " ", "We track it"));
  }

  @Test
  @DisplayName("Bản dịch ở ngôn ngữ không có trong app.locales thì bị từ chối")
  void rejectsAPlaceTranslationInAnUnknownLocale() {
    UUID place = insertPlace();

    assertRejectedBy(
        "fk_place_translations_locale",
        () ->
            jdbc.sql(
                    "INSERT INTO app.place_translations (place_id, locale, name)"
                        + " VALUES (?, 'de', 'Hue')")
                .param(place)
                .update());
  }

  @Test
  @DisplayName("Xóa địa điểm xóa luôn bản dịch của nó")
  void deletingAPlaceDeletesItsTranslations() {
    UUID place = insertPlace();
    insertPlaceTranslation(place, "Hue", null, null, null);

    jdbc.sql("DELETE FROM app.places WHERE id = ?").param(place).update();

    assertThat(count("SELECT count(*) FROM app.place_translations WHERE place_id = ?", place))
        .isZero();
  }

  @ParameterizedTest
  @ValueSource(strings = {"origin", "destination", "stop"})
  @DisplayName("Địa điểm đang là điểm đi, điểm đến hay điểm dừng không xóa được (RESTRICT, AC37)")
  void restrictsDeletingAPlaceThatARouteUses(String use) {
    UUID origin = insertPlace();
    UUID destination = insertPlace();
    UUID stop = insertPlace();
    UUID route = insertRoute(origin, destination, 1);
    jdbc.sql("INSERT INTO app.route_stops (route_id, position, place_id) VALUES (?, 1, ?)")
        .params(route, stop)
        .update();
    UUID place =
        switch (use) {
          case "origin" -> origin;
          case "destination" -> destination;
          default -> stop;
        };
    String constraint =
        switch (use) {
          case "origin" -> "fk_routes_origin_place";
          case "destination" -> "fk_routes_destination_place";
          default -> "fk_route_stops_place";
        };

    assertRejectedBy(
        constraint, () -> jdbc.sql("DELETE FROM app.places WHERE id = ?").param(place).update());
  }

  @Test
  @DisplayName("Địa điểm không tuyến nào dùng thì xóa được")
  void deletesAPlaceNoRouteUses() {
    insertRoute(1);
    UUID unused = insertPlace();

    assertThat(jdbc.sql("DELETE FROM app.places WHERE id = ?").param(unused).update()).isOne();
  }

  // ---- tuyến ---------------------------------------------------------

  @Test
  @DisplayName("Tuyến hợp lệ ghi được: Ẩn mặc định, id UUIDv7, version 0")
  void storesAValidHiddenRoute() {
    UUID route = insertRoute(1);

    Map<String, Object> row =
        jdbc.sql("SELECT * FROM app.routes WHERE id = ?").param(route).query().singleRow();
    assertThat(route.version()).isEqualTo(7);
    assertThat(row).containsEntry("is_visible", false).containsEntry("version", 0L);
  }

  @Test
  @DisplayName("Điểm đi trùng điểm đến thì bị từ chối")
  void rejectsARouteFromAPlaceToItself() {
    UUID place = insertPlace();

    assertRejectedBy("ck_routes_distinct_places", () -> insertRoute(place, place, 1));
  }

  @ParameterizedTest
  @CsvSource({
    "0,    180,  ck_routes_distance_km_range",
    "2001, 180,  ck_routes_distance_km_range",
    "120,  0,    ck_routes_duration_minutes_range",
    "120,  2881, ck_routes_duration_minutes_range",
  })
  @DisplayName("Quãng đường ngoài 1–2.000 km hay thời gian ngoài 1–2.880 phút thì bị từ chối")
  void rejectsADistanceOrDurationOutOfRange(int distance, int duration, String constraint) {
    UUID origin = insertPlace();
    UUID destination = insertPlace();

    assertRejectedBy(
        constraint,
        () ->
            jdbc.sql(
                    """
                    INSERT INTO app.routes (origin_place_id, destination_place_id, distance_km,
                                            duration_minutes, position)
                    VALUES (?, ?, ?, ?, 1)
                    """)
                .params(origin, destination, distance, duration)
                .update());
  }

  @Test
  @DisplayName("Quãng đường 1 và 2.000 km, thời gian 1 và 2.880 phút ghi được")
  void acceptsTheBoundsOfDistanceAndDuration() {
    UUID origin = insertPlace();
    UUID destination = insertPlace();

    jdbc.sql(
            """
            INSERT INTO app.routes (origin_place_id, destination_place_id, distance_km,
                                    duration_minutes, position)
            VALUES (?, ?, 1, 1, 1), (?, ?, 2000, 2880, 2)
            """)
        .params(origin, destination, destination, origin)
        .update();

    assertThat(count("SELECT count(*) FROM app.routes")).isEqualTo(2);
  }

  @Test
  @DisplayName(
      "position UNIQUE DEFERRABLE INITIALLY DEFERRED: đổi chỗ hai tuyến trong một"
          + " transaction được")
  void swapsTwoPositionsInOneTransaction() {
    UUID first = insertRoute(1);
    UUID second = insertRoute(2);

    jdbc.sql("UPDATE app.routes SET position = 2 WHERE id = ?").param(first).update();
    jdbc.sql("UPDATE app.routes SET position = 1 WHERE id = ?").param(second).update();
    jdbc.sql("SET CONSTRAINTS ALL IMMEDIATE").update();

    assertThat(jdbc.sql("SELECT id FROM app.routes ORDER BY position").query(UUID.class).list())
        .containsExactly(second, first);
  }

  @Test
  @DisplayName("Hai tuyến cùng position thì bị từ chối khi transaction kiểm ràng buộc")
  void rejectsTwoRoutesAtTheSamePosition() {
    insertRoute(1);
    insertRoute(1);

    assertRejectedBy(
        "routes_position_unique", () -> jdbc.sql("SET CONSTRAINTS ALL IMMEDIATE").update());
  }

  // ---- giá -----------------------------------------------------------

  @ParameterizedTest
  @ValueSource(ints = {999, 100_000_001, 0, -1_000})
  @DisplayName("Giá ngoài 1.000–100.000.000 ₫ thì bị từ chối")
  void rejectsAPriceOutOfRange(int price) {
    UUID route = insertRoute(1);

    assertRejectedBy(
        "ck_route_prices_price_vnd_range",
        () ->
            jdbc.sql(
                    "INSERT INTO app.route_prices (route_id, vehicle_type, price_vnd)"
                        + " VALUES (?, 'seat-4', ?)")
                .params(route, price)
                .update());
  }

  @Test
  @DisplayName("Giá 1.000 và 100.000.000 ₫ ghi được, mỗi loại xe một giá")
  void acceptsTheBoundsOfThePrice() {
    UUID route = insertRoute(1);

    jdbc.sql(
            "INSERT INTO app.route_prices (route_id, vehicle_type, price_vnd)"
                + " VALUES (?, 'seat-4', 1000), (?, 'seat-7', 100000000)")
        .params(route, route)
        .update();

    assertThat(count("SELECT count(*) FROM app.route_prices WHERE route_id = ?", route))
        .isEqualTo(2);
  }

  @Test
  @DisplayName("Giá của loại xe không có trong app.vehicle_types thì bị từ chối")
  void rejectsAPriceOfAnUnknownVehicleType() {
    UUID route = insertRoute(1);

    assertRejectedBy(
        "fk_route_prices_vehicle_type",
        () ->
            jdbc.sql(
                    "INSERT INTO app.route_prices (route_id, vehicle_type, price_vnd)"
                        + " VALUES (?, 'seat-16', 1200000)")
                .param(route)
                .update());
  }

  @Test
  @DisplayName("Hai giá cùng loại xe của một tuyến thì bị từ chối")
  void rejectsTwoPricesOfOneVehicleType() {
    UUID route = insertRoute(1);
    jdbc.sql(
            "INSERT INTO app.route_prices (route_id, vehicle_type, price_vnd)"
                + " VALUES (?, 'seat-4', 1200000)")
        .param(route)
        .update();

    assertRejectedBy(
        "route_prices_pkey",
        () ->
            jdbc.sql(
                    "INSERT INTO app.route_prices (route_id, vehicle_type, price_vnd)"
                        + " VALUES (?, 'seat-4', 1500000)")
                .param(route)
                .update());
  }

  // ---- bản dịch của tuyến ------------------------------------------

  @Test
  @DisplayName("Bản PUBLISHED đủ trường ghi được, mảng giá gồm và không gồm mặc định trống")
  void storesAPublishedTranslation() {
    UUID route = insertRoute(1);

    insertPublishedTranslation(route, Map.of());

    Map<String, Object> row =
        jdbc.sql(
                "SELECT cardinality(included) AS included, cardinality(excluded) AS excluded"
                    + " FROM app.route_translations WHERE route_id = ?")
            .param(route)
            .query()
            .singleRow();
    assertThat(row).containsEntry("included", 0).containsEntry("excluded", 0);
  }

  @Test
  @DisplayName("Bản DRAFT không slug, tên, title hay meta description ghi được")
  void storesAnEmptyDraft() {
    UUID route = insertRoute(1);

    jdbc.sql("INSERT INTO app.route_translations (route_id, locale) VALUES (?, 'vi')")
        .param(route)
        .update();

    assertThat(
            jdbc.sql("SELECT status FROM app.route_translations WHERE route_id = ?")
                .param(route)
                .query(String.class)
                .single())
        .isEqualTo("DRAFT");
  }

  @ParameterizedTest
  @ValueSource(
      strings = {
        "Da-Nang",
        "da--nang",
        "-da-nang",
        "da-nang-",
        "đà-nẵng",
        "da nang",
        "da_nang",
        "da/nang",
        ""
      })
  @DisplayName("Slug sai mẫu ^[a-z0-9]+(-[a-z0-9]+)*$ thì bị từ chối")
  void rejectsASlugOutsideThePattern(String slug) {
    UUID route = insertRoute(1);

    assertRejectedBy(
        "ck_route_translations_slug_format", () -> insertDraftTranslation(route, "en", slug));
  }

  @Test
  @DisplayName("Slug 100 ký tự ghi được")
  void acceptsASlugOfOneHundredCharacters() {
    UUID route = insertRoute(1);

    insertDraftTranslation(route, "en", "a".repeat(100));

    assertThat(count("SELECT count(*) FROM app.route_translations")).isOne();
  }

  @ParameterizedTest
  @ValueSource(strings = {"slug", "name", "seo_title", "seo_description"})
  @DisplayName("Bản PUBLISHED thiếu slug, tên, title hay meta description thì bị từ chối")
  void rejectsAPublishedTranslationWithoutARequiredField(String column) {
    UUID route = insertRoute(1);
    Map<String, Object> missing = new LinkedHashMap<>();
    missing.put(column, null);

    assertRejectedBy(
        "ck_route_translations_published_complete",
        () -> insertPublishedTranslation(route, missing));
  }

  @Test
  @DisplayName("Bản PUBLISHED không có published_at thì bị từ chối")
  void rejectsAPublishedTranslationWithoutPublishedAt() {
    UUID route = insertRoute(1);
    Map<String, Object> missing = new LinkedHashMap<>();
    missing.put("published_at", null);

    assertRejectedBy(
        "ck_route_translations_published_at", () -> insertPublishedTranslation(route, missing));
  }

  @Test
  @DisplayName("Bản về DRAFT giữ published_at của lần đăng đầu")
  void keepsPublishedAtWhenBackToDraft() {
    UUID route = insertRoute(1);
    insertPublishedTranslation(route, Map.of());

    jdbc.sql("UPDATE app.route_translations SET status = 'DRAFT' WHERE route_id = ?")
        .param(route)
        .update();

    assertThat(
            count(
                "SELECT count(*) FROM app.route_translations"
                    + " WHERE route_id = ? AND published_at IS NOT NULL",
                route))
        .isOne();
  }

  @Test
  @DisplayName("Trạng thái khác DRAFT và PUBLISHED thì bị từ chối")
  void rejectsAnUnknownStatus() {
    UUID route = insertRoute(1);

    assertRejectedBy(
        "ck_route_translations_status",
        () ->
            jdbc.sql(
                    "INSERT INTO app.route_translations (route_id, locale, status)"
                        + " VALUES (?, 'en', 'ARCHIVED')")
                .param(route)
                .update());
  }

  @ParameterizedTest
  @ValueSource(strings = {"name", "seo_title", "seo_description", "intro"})
  @DisplayName("Chữ chỉ có khoảng trắng thì bị từ chối")
  void rejectsBlankText(String column) {
    UUID route = insertRoute(1);
    Map<String, Object> blank = new LinkedHashMap<>();
    blank.put(column, "   ");

    assertRejectedBy(
        "ck_route_translations_text_non_blank", () -> insertPublishedTranslation(route, blank));
  }

  @Test
  @DisplayName("Slug trùng ở cùng ngôn ngữ thì bị từ chối; cùng slug ở ngôn ngữ khác ghi được")
  void rejectsADuplicateSlugInOneLocaleOnly() {
    UUID first = insertRoute(1);
    UUID second = insertRoute(2);
    insertDraftTranslation(first, "en", "da-nang-to-hoi-an");
    insertDraftTranslation(second, "fr", "da-nang-to-hoi-an");

    assertRejectedBy(
        "route_translations_locale_slug_unique",
        () -> insertDraftTranslation(second, "en", "da-nang-to-hoi-an"));
  }

  @Test
  @DisplayName("Nhiều bản Nháp chưa có slug ở cùng ngôn ngữ ghi được")
  void acceptsManyDraftsWithoutASlug() {
    insertDraftTranslation(insertRoute(1), "en", null);
    insertDraftTranslation(insertRoute(2), "en", null);

    assertThat(count("SELECT count(*) FROM app.route_translations WHERE slug IS NULL"))
        .isEqualTo(2);
  }

  @ParameterizedTest
  @ValueSource(strings = {"included", "excluded"})
  @DisplayName("Giá gồm và không gồm: 30 dòng, mỗi dòng 200 ký tự ghi được")
  void acceptsThirtyItemsOfTwoHundredCharacters(String column) {
    UUID route = insertRoute(1);
    insertPublishedTranslation(route, Map.of());
    String[] items = new String[30];
    Arrays.fill(items, "x".repeat(200));

    setItems(route, column, items);

    assertThat(
            count(
                "SELECT cardinality(" + column + ") FROM app.route_translations WHERE route_id = ?",
                route))
        .isEqualTo(30);
  }

  @ParameterizedTest
  @CsvSource({
    "included, too-many",
    "included, too-long",
    "included, blank",
    "included, null-item",
    "excluded, too-many",
    "excluded, too-long",
    "excluded, blank",
    "excluded, null-item",
  })
  @DisplayName("Giá gồm hay không gồm: trên 30 dòng, dòng trên 200 ký tự, dòng trống: từ chối")
  void rejectsItemsOutsideTheLimits(String column, String problem) {
    UUID route = insertRoute(1);
    insertPublishedTranslation(route, Map.of());
    String[] items =
        switch (problem) {
          case "too-many" -> {
            String[] many = new String[31];
            Arrays.fill(many, "Tolls");
            yield many;
          }
          case "too-long" -> new String[] {"Tolls", "x".repeat(201)};
          case "blank" -> new String[] {"Tolls", "  "};
          default -> new String[] {"Tolls", null};
        };

    assertRejectedBy(
        "ck_route_translations_" + column + "_items", () -> setItems(route, column, items));
  }

  @Test
  @DisplayName("Xóa tuyến xóa luôn bản dịch, giá, điểm dừng và chuyển hướng slug của nó")
  void deletingARouteDeletesWhatBelongsToIt() {
    UUID route = insertRoute(1);
    insertDraftTranslation(route, "en", "hue-to-hoi-an");
    jdbc.sql(
            "INSERT INTO app.route_prices (route_id, vehicle_type, price_vnd)"
                + " VALUES (?, 'seat-4', 1200000)")
        .param(route)
        .update();
    jdbc.sql("INSERT INTO app.route_stops (route_id, position, place_id) VALUES (?, 1, ?)")
        .params(route, insertPlace())
        .update();
    jdbc.sql(
            "INSERT INTO app.route_slug_redirects (locale, slug, route_id)"
                + " VALUES ('en', 'hue-hoi-an', ?)")
        .param(route)
        .update();

    jdbc.sql("DELETE FROM app.routes WHERE id = ?").param(route).update();

    assertThat(
            count(
                "SELECT (SELECT count(*) FROM app.route_translations)"
                    + " + (SELECT count(*) FROM app.route_prices)"
                    + " + (SELECT count(*) FROM app.route_stops)"
                    + " + (SELECT count(*) FROM app.route_slug_redirects)"))
        .isZero();
  }

  // ---- điểm dừng -----------------------------------------------------

  @ParameterizedTest
  @ValueSource(ints = {0, 21})
  @DisplayName("Điểm dừng ở vị trí ngoài 1–20 thì bị từ chối")
  void rejectsAStopPositionOutOfRange(int position) {
    UUID route = insertRoute(1);
    UUID stop = insertPlace();

    assertRejectedBy(
        "ck_route_stops_position_range",
        () ->
            jdbc.sql("INSERT INTO app.route_stops (route_id, position, place_id) VALUES (?, ?, ?)")
                .params(route, position, stop)
                .update());
  }

  // ---- chuyển hướng slug -------------------------------------------

  @Test
  @DisplayName("Chuyển hướng slug ghi được, created_at tự sinh")
  void storesASlugRedirect() {
    UUID route = insertRoute(1);

    jdbc.sql(
            "INSERT INTO app.route_slug_redirects (locale, slug, route_id)"
                + " VALUES ('en', 'danang-to-hoi-an', ?)")
        .param(route)
        .update();

    assertThat(
            count(
                "SELECT count(*) FROM app.route_slug_redirects"
                    + " WHERE route_id = ? AND created_at IS NOT NULL",
                route))
        .isOne();
  }

  @ParameterizedTest
  @ValueSource(strings = {"Da-Nang", "da--nang", "đà-nẵng", ""})
  @DisplayName("Slug cũ sai mẫu thì bị từ chối")
  void rejectsARedirectSlugOutsideThePattern(String slug) {
    UUID route = insertRoute(1);

    assertRejectedBy(
        "ck_route_slug_redirects_slug_format",
        () ->
            jdbc.sql(
                    "INSERT INTO app.route_slug_redirects (locale, slug, route_id)"
                        + " VALUES ('en', ?, ?)")
                .params(slug, route)
                .update());
  }

  @Test
  @DisplayName("Một slug cũ chỉ trỏ một tuyến trong một ngôn ngữ")
  void rejectsADuplicateRedirectInOneLocale() {
    UUID first = insertRoute(1);
    UUID second = insertRoute(2);
    jdbc.sql(
            "INSERT INTO app.route_slug_redirects (locale, slug, route_id)"
                + " VALUES ('en', 'hue-hoi-an', ?)")
        .param(first)
        .update();

    assertRejectedBy(
        "route_slug_redirects_pkey",
        () ->
            jdbc.sql(
                    "INSERT INTO app.route_slug_redirects (locale, slug, route_id)"
                        + " VALUES ('en', 'hue-hoi-an', ?)")
                .param(second)
                .update());
  }

  // ---- tỷ giá --------------------------------------------------------

  @ParameterizedTest
  @ValueSource(ints = {9_999, 100_001, 0, -26_000})
  @DisplayName("Tỷ giá ngoài 10.000–100.000 thì bị từ chối (AC45)")
  void rejectsAnExchangeRateOutOfRange(int rate) {
    assertRejectedBy(
        "ck_usd_exchange_rate_vnd_per_usd_range",
        () ->
            jdbc.sql("UPDATE app.usd_exchange_rate SET vnd_per_usd = ? WHERE id = 1")
                .param(rate)
                .update());
  }

  @ParameterizedTest
  @ValueSource(ints = {10_000, 26_000, 100_000})
  @DisplayName("Tỷ giá 10.000, 26.000 và 100.000 ghi được")
  void acceptsAnExchangeRateInRange(int rate) {
    jdbc.sql("UPDATE app.usd_exchange_rate SET vnd_per_usd = ? WHERE id = 1").param(rate).update();

    assertThat(count("SELECT vnd_per_usd FROM app.usd_exchange_rate")).isEqualTo(rate);
  }

  @Test
  @DisplayName("Dòng tỷ giá thứ hai, id khác 1, thì bị từ chối")
  void rejectsASecondExchangeRateRow() {
    assertRejectedBy(
        "ck_usd_exchange_rate_single_row",
        () ->
            jdbc.sql("INSERT INTO app.usd_exchange_rate (id, vnd_per_usd) VALUES (2, 26000)")
                .update());
  }
}
