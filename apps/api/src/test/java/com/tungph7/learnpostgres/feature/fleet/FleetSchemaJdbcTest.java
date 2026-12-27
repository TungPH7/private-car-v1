package com.tungph7.learnpostgres.feature.fleet;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.nio.file.Files;
import java.nio.file.Path;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Stream;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.MethodSource;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.jdbc.test.autoconfigure.AutoConfigureTestDatabase;
import org.springframework.boot.jdbc.test.autoconfigure.JdbcTest;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.simple.JdbcClient;

import com.tungph7.learnpostgres.AbstractContainerBaseTest;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/**
 * Lược đồ của V28 trên Postgres thật (PCAR-178; mục Database Changes của plan PCAR-154, NFR7,
 * NFR11): mỗi CHECK từ chối giá trị sai, {@code RESTRICT} chặn xóa ảnh đang dùng, quyền {@code
 * fleet:manage}, và số khách khớp {@code e2e/contract/vehicle-types.json}.
 *
 * <p>Test chạy trong transaction của {@code @JdbcTest}, rollback ở cuối. Tên trong test là "Demo".
 */
@JdbcTest
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
class FleetSchemaJdbcTest extends AbstractContainerBaseTest {

  private static final Path CONTRACT = Path.of("..", "..", "e2e", "contract", "vehicle-types.json");

  @Autowired JdbcClient jdbc;

  // ---- dữ liệu thử -------------------------------------------------------------

  private UUID insertPhoto(String hexPair) {
    return insertPhoto(hexPair.repeat(16), 1000, 500, 840, 1050);
  }

  private UUID insertPhoto(String photoKey, int largeBytes, int smallBytes, int width, int height) {
    return jdbc.sql(
            """
            INSERT INTO app.driver_photos (photo_key, large, small, width, height)
            VALUES (?, ?, ?, ?, ?)
            RETURNING id
            """)
        .params(photoKey, new byte[largeBytes], new byte[smallBytes], width, height)
        .query(UUID.class)
        .single();
  }

  /** Tài xế đang ẩn, chỉ có tên và vị trí. */
  private UUID insertDriver(int position) {
    return jdbc.sql(
            "INSERT INTO app.drivers (first_name, position) VALUES ('Demo', ?) RETURNING id")
        .param(position)
        .query(UUID.class)
        .single();
  }

  /** Tài xế đang hiện, đủ mọi điều kiện của một dòng. */
  private UUID insertVisibleDriver(int position, UUID photo) {
    return jdbc.sql(
            """
            INSERT INTO app.drivers (first_name, driving_since, home_place, languages, photo_id,
                                     consented_on, is_visible, position)
            VALUES ('Demo', 2012, 'hue', '{en,vi}', ?, DATE '2026-12-01', true, ?)
            RETURNING id
            """)
        .params(photo, position)
        .query(UUID.class)
        .single();
  }

  private UUID insertImage() {
    return jdbc.sql(
            """
            INSERT INTO app.images (storage_key, content_type, width, height, byte_size)
            VALUES (?, 'image/jpeg', 1200, 800, 1000)
            RETURNING id
            """)
        .param("ce".repeat(16))
        .query(UUID.class)
        .single();
  }

  private void updateSeat4(String assignment) {
    jdbc.sql("UPDATE app.vehicle_types SET " + assignment + " WHERE code = 'seat-4'").update();
  }

  private void updateDriver(UUID driver, String assignment) {
    jdbc.sql("UPDATE app.drivers SET " + assignment + " WHERE id = ?").param(driver).update();
  }

  // ---- quyền -------------------------------------------------------------------

  @Test
  @DisplayName("ADMIN có quyền fleet:manage, module fleet; không vai trò nào khác có")
  void grantsFleetManageToAdminOnly() {
    assertThat(
            jdbc.sql(
                    """
                    SELECT rp.role_code, p.module, p.http_method, p.path
                    FROM app.role_permissions rp
                    JOIN app.permissions p ON p.code = rp.permission_code
                    WHERE p.code = 'fleet:manage'
                    """)
                .query()
                .listOfRows())
        .containsExactly(
            Map.of(
                "role_code", "ADMIN",
                "module", "fleet",
                "http_method", "PUT",
                "path", "/api/v1/admin/drivers/{driverId}"));
  }

  // ---- loại xe -----------------------------------------------------------------

  private record VehicleType(String code, Integer passengers) {}

  @Test
  @DisplayName("Mọi loại xe có số khách, đúng mã và thứ tự của e2e/contract/vehicle-types.json")
  void vehicleTypesMatchTheContract() throws Exception {
    JsonNode contract =
        JsonMapper.builder().build().readTree(Files.readString(CONTRACT)).get("vehicleTypes");
    List<VehicleType> expected =
        contract
            .valueStream()
            .map(
                type ->
                    new VehicleType(type.get("code").asString(), type.get("passengers").asInt()))
            .toList();

    assertThat(
            jdbc.sql("SELECT code, passengers FROM app.vehicle_types ORDER BY position")
                .query(VehicleType.class)
                .list())
        .hasSize(2)
        .isEqualTo(expected);
  }

  @Test
  @DisplayName("Loại xe nhận hành lý 0 và 9, và cả 5 tiện nghi")
  void acceptsAVehicleTypeAtItsLimits() {
    updateSeat4(
        "large_suitcases = 0, small_bags = 9, passengers = 4,"
            + " amenities = '{air-conditioning,bottled-water,phone-charger,wifi,child-seat}'");

    assertThat(
            jdbc.sql("SELECT cardinality(amenities) FROM app.vehicle_types WHERE code = 'seat-4'")
                .query(Integer.class)
                .single())
        .isEqualTo(5);
  }

  @ParameterizedTest
  @CsvSource(
      delimiter = '|',
      value = {
        "passengers = 0                | ck_vehicle_types_passengers_range",
        "passengers = 5                | ck_vehicle_types_passengers_range",
        "large_suitcases = -1          | ck_vehicle_types_large_suitcases_range",
        "large_suitcases = 10          | ck_vehicle_types_large_suitcases_range",
        "small_bags = -1               | ck_vehicle_types_small_bags_range",
        "small_bags = 10               | ck_vehicle_types_small_bags_range",
        "amenities = '{wifi,minibar}'  | ck_vehicle_types_amenities_known",
        "amenities = '{wifi,wifi}'     | ck_vehicle_types_amenities_distinct",
        "amenities = '{wifi,NULL}'     | ck_vehicle_types_amenities"
      })
  @DisplayName("Loại xe từ chối số khách, hành lý và tiện nghi sai")
  void rejectsAWrongVehicleType(String assignment, String constraint) {
    assertThatThrownBy(() -> updateSeat4(assignment))
        .isInstanceOf(DataIntegrityViolationException.class)
        .hasMessageContaining(constraint);
  }

  @Test
  @DisplayName("Ảnh đang dùng của loại xe không xóa được (RESTRICT)")
  void rejectsDeletingTheImageOfAVehicleType() {
    UUID image = insertImage();
    jdbc.sql("UPDATE app.vehicle_types SET image_id = ? WHERE code = 'seat-4'")
        .param(image)
        .update();

    assertThatThrownBy(() -> jdbc.sql("DELETE FROM app.images WHERE id = ?").param(image).update())
        .isInstanceOf(DataIntegrityViolationException.class)
        .hasMessageContaining("fk_vehicle_types_image");
  }

  private void insertModel(String type, String locale, String model) {
    jdbc.sql(
            "INSERT INTO app.vehicle_type_translations (vehicle_type, locale, model)"
                + " VALUES (?, ?, ?)")
        .params(type, locale, model)
        .update();
  }

  @Test
  @DisplayName("Mẫu xe 120 ký tự được nhận")
  void acceptsAModelOf120Characters() {
    insertModel("seat-4", "ko", "차".repeat(120));

    assertThat(
            jdbc.sql("SELECT length(model) FROM app.vehicle_type_translations")
                .query(Integer.class)
                .single())
        .isEqualTo(120);
  }

  @ParameterizedTest
  @CsvSource({
    "seat-4,  de, Demo, fk_vehicle_type_translations_locale",
    "seat-99, en, Demo, fk_vehicle_type_translations_vehicle_type",
    "seat-4,  en, '  ', ck_vehicle_type_translations_model_non_blank"
  })
  @DisplayName("Mẫu xe của ngôn ngữ lạ, loại xe lạ hay chỉ có khoảng trắng bị từ chối")
  void rejectsAWrongModel(String type, String locale, String model, String constraint) {
    assertThatThrownBy(() -> insertModel(type, locale, model))
        .isInstanceOf(DataIntegrityViolationException.class)
        .hasMessageContaining(constraint);
  }

  @Test
  @DisplayName("Mẫu xe 121 ký tự bị từ chối")
  void rejectsAModelOf121Characters() {
    assertThatThrownBy(() -> insertModel("seat-4", "en", "a".repeat(121)))
        .isInstanceOf(DataIntegrityViolationException.class);
  }

  // ---- ảnh chân dung -------------------------------------------------------------

  @ParameterizedTest
  @CsvSource({"120000, 15000, 840, 1050", "1, 1, 840, 840", "1, 1, 1, 1", "1, 1, 4, 5"})
  @DisplayName("Ảnh chân dung ở đúng giới hạn được nhận, id là UUIDv7")
  void acceptsAPhotoAtItsLimits(int large, int small, int width, int height) {
    UUID photo = insertPhoto("a1".repeat(16), large, small, width, height);

    assertThat(photo.version()).isEqualTo(7);
  }

  @ParameterizedTest
  @CsvSource({
    "120001, 1, 840, 1050, ck_driver_photos_large_size",
    "0,      1, 840, 1050, ck_driver_photos_large_size",
    "1,  15001, 840, 1050, ck_driver_photos_small_size",
    "1,      0, 840, 1050, ck_driver_photos_small_size",
    "1,      1, 841, 1000, ck_driver_photos_width_range",
    "1,      1,   0,    0, ck_driver_photos_width_range",
    "1,      1, 840, 1051, ck_driver_photos_ratio",
    "1,      1, 840,  839, ck_driver_photos_ratio"
  })
  @DisplayName("Ảnh chân dung quá nặng, quá rộng, hay ngoài tỉ lệ 4:5 tới vuông bị từ chối")
  void rejectsAWrongPhoto(int large, int small, int width, int height, String constraint) {
    assertThatThrownBy(() -> insertPhoto("a1".repeat(16), large, small, width, height))
        .isInstanceOf(DataIntegrityViolationException.class)
        .hasMessageContaining(constraint);
  }

  @Test
  @DisplayName("Key của ảnh là 32 chữ hex thường, không trùng")
  void rejectsAWrongOrRepeatedPhotoKey() {
    insertPhoto("a1");

    assertThatThrownBy(() -> insertPhoto("a1"))
        .isInstanceOf(DataIntegrityViolationException.class)
        .hasMessageContaining("driver_photos_photo_key_unique");
  }

  @ParameterizedTest
  @ValueSource(strings = {"A1", "g1", "a "})
  @DisplayName("Key có ký tự khác chữ hex thường bị từ chối")
  void rejectsAPhotoKeyThatIsNotLowercaseHex(String pair) {
    assertThatThrownBy(() -> insertPhoto(pair))
        .isInstanceOf(DataIntegrityViolationException.class)
        .hasMessageContaining("ck_driver_photos_photo_key_format");
  }

  // ---- tài xế --------------------------------------------------------------------

  @Test
  @DisplayName("Tài xế chỉ có tên: đang ẩn, chưa đồng ý, version 0, id UUIDv7")
  void aNewDriverIsHidden() {
    UUID driver = insertDriver(1);

    assertThat(driver.version()).isEqualTo(7);
    assertThat(
            jdbc.sql("SELECT is_visible, consented_on, photo_id, version FROM app.drivers")
                .query()
                .singleRow())
        .containsEntry("is_visible", false)
        .containsEntry("consented_on", null)
        .containsEntry("photo_id", null)
        .containsEntry("version", 0L);
  }

  @Test
  @DisplayName("Tài xế đủ điều kiện thì hiện được, với cả 6 ngôn ngữ")
  void acceptsAVisibleDriver() {
    UUID driver = insertVisibleDriver(1, insertPhoto("a1"));

    updateDriver(driver, "languages = '{en,vi,ko,zh,ja,fr}', driving_since = 1960");

    assertThat(
            jdbc.sql("SELECT consented_on FROM app.drivers WHERE is_visible")
                .query(LocalDate.class)
                .single())
        .isEqualTo(LocalDate.of(2026, 12, 1));
  }

  @ParameterizedTest
  @ValueSource(
      strings = {
        "consented_on = NULL",
        "photo_id = NULL",
        "driving_since = NULL",
        "home_place = NULL",
        "languages = '{}'"
      })
  @DisplayName("Tài xế đang hiện không mất được điều kiện nào; ẩn trước thì được")
  void aVisibleDriverKeepsEveryCondition(String assignment) {
    UUID driver = insertVisibleDriver(1, insertPhoto("a1"));

    // Ẩn trong cùng lần ghi thì được, nên lỗi dưới đây chỉ đến từ công tắc.
    updateDriver(driver, assignment + ", is_visible = false");
    assertThatThrownBy(() -> updateDriver(driver, "is_visible = true"))
        .isInstanceOf(DataIntegrityViolationException.class)
        .hasMessageContaining("ck_drivers_visible_is_complete");
  }

  @ParameterizedTest
  @CsvSource(
      delimiter = '|',
      value = {
        "first_name = ' '           | ck_drivers_first_name_non_blank",
        "driving_since = 1959       | ck_drivers_driving_since_range",
        "home_place = 'ha-noi'      | ck_drivers_home_place",
        "languages = '{en,de}'      | ck_drivers_languages_known",
        "languages = '{en,en}'      | ck_drivers_languages_distinct",
        "languages = '{en,NULL}'    | ck_drivers_languages",
        "position = 0               | ck_drivers_position_positive"
      })
  @DisplayName("Tài xế từ chối tên trống, năm, nơi sống, ngôn ngữ và vị trí sai")
  void rejectsAWrongDriver(String assignment, String constraint) {
    UUID driver = insertDriver(1);

    assertThatThrownBy(() -> updateDriver(driver, assignment))
        .isInstanceOf(DataIntegrityViolationException.class)
        .hasMessageContaining(constraint);
  }

  @Test
  @DisplayName("Tên gọi 40 ký tự được nhận, 41 bị từ chối")
  void limitsTheFirstNameTo40Characters() {
    UUID driver = insertDriver(1);

    updateDriver(driver, "first_name = repeat('ễ', 40)");

    assertThatThrownBy(() -> updateDriver(driver, "first_name = repeat('a', 41)"))
        .isInstanceOf(DataIntegrityViolationException.class);
  }

  @Test
  @DisplayName("Hai tài xế không cùng vị trí; ràng buộc kiểm lúc commit, nên đổi chỗ được")
  void rejectsTwoDriversAtOnePosition() {
    UUID first = insertDriver(1);
    UUID second = insertDriver(2);
    updateDriver(first, "position = 2");
    updateDriver(second, "position = 1");
    jdbc.sql("SET CONSTRAINTS ALL IMMEDIATE").update();

    assertThatThrownBy(() -> updateDriver(first, "position = 1"))
        .isInstanceOf(DataIntegrityViolationException.class)
        .hasMessageContaining("drivers_position_unique");
  }

  @Test
  @DisplayName("Ảnh đang dùng của tài xế không xóa được (RESTRICT), kể cả khi người đó đang ẩn")
  void rejectsDeletingThePhotoOfADriver() {
    UUID photo = insertPhoto("a1");
    UUID driver = insertVisibleDriver(1, photo);
    updateDriver(driver, "is_visible = false, consented_on = NULL");

    assertThatThrownBy(
            () -> jdbc.sql("DELETE FROM app.driver_photos WHERE id = ?").param(photo).update())
        .isInstanceOf(DataIntegrityViolationException.class)
        .hasMessageContaining("fk_drivers_photo");
  }

  @Test
  @DisplayName("Một ảnh không thuộc hai tài xế")
  void rejectsOnePhotoForTwoDrivers() {
    UUID photo = insertPhoto("a1");
    insertVisibleDriver(1, photo);

    assertThatThrownBy(() -> insertVisibleDriver(2, photo))
        .isInstanceOf(DataIntegrityViolationException.class)
        .hasMessageContaining("drivers_photo_id_unique");
  }

  @Test
  @DisplayName("Sửa loại xe hay tài xế thì trigger đặt lại updated_at")
  void updatingRefreshesUpdatedAt() {
    insertDriver(1);

    for (String table : List.of("app.drivers", "app.vehicle_types")) {
      jdbc.sql("UPDATE " + table + " SET updated_at = now() - interval '1 day'").update();

      assertThat(
              jdbc.sql("SELECT bool_and(updated_at = now()) FROM " + table)
                  .query(Boolean.class)
                  .single())
          .as(table)
          .isTrue();
    }
  }

  // ---- chữ của tài xế ------------------------------------------------------------

  private void insertText(UUID driver, String locale, String highlight, String introduction) {
    jdbc.sql(
            "INSERT INTO app.driver_translations (driver_id, locale, highlight, introduction)"
                + " VALUES (?, ?, ?, ?)")
        .params(driver, locale, highlight, introduction)
        .update();
  }

  @Test
  @DisplayName("Chữ ở đúng giới hạn được nhận, mỗi cột trống riêng được, và mất theo tài xế")
  void acceptsTheTextsOfADriver() {
    UUID driver = insertDriver(1);
    insertText(driver, "ko", "차".repeat(140), "차".repeat(600));
    insertText(driver, "en", "Demo highlight", null);
    insertText(driver, "vi", null, "Lời giới thiệu Demo");

    jdbc.sql("DELETE FROM app.drivers WHERE id = ?").param(driver).update();

    assertThat(jdbc.sql("SELECT count(*) FROM app.driver_translations").query(Long.class).single())
        .isZero();
  }

  static Stream<Arguments> wrongTexts() {
    return Stream.of(
        Arguments.of("en", "a".repeat(141), "a"),
        Arguments.of("en", "a", "a".repeat(601)),
        Arguments.of("en", " ", "a"),
        Arguments.of("en", null, " "),
        Arguments.of("de", "a", "a"));
  }

  @ParameterizedTest
  @MethodSource("wrongTexts")
  @DisplayName("Chữ quá dài, chỉ có khoảng trắng hay ở ngôn ngữ lạ bị từ chối")
  void rejectsAWrongText(String locale, String highlight, String introduction) {
    UUID driver = insertDriver(1);

    assertThatThrownBy(() -> insertText(driver, locale, highlight, introduction))
        .isInstanceOf(DataIntegrityViolationException.class);
  }
}
