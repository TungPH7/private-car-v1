package com.tungph7.learnpostgres.feature.fleet.repository;

import java.sql.Array;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcOperations;
import org.springframework.jdbc.core.namedparam.SqlParameterSource;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import com.tungph7.learnpostgres.feature.fleet.dto.AdminVehicleType;
import com.tungph7.learnpostgres.feature.route.dto.AdminRoute.CoverImage;

/**
 * Loại xe của admin (V28): đọc hai loại xe, và ghi một loại xe cùng mẫu xe của mọi ngôn ngữ. SQL
 * thẳng, không qua entity, như {@link PublicVehicleTypeRepository} của web. Không câu nào ghi mã,
 * số chỗ, số khách hay {@code position}.
 */
@Repository
public class VehicleTypeRepository {

  private final JdbcClient jdbc;
  private final NamedParameterJdbcOperations batch;

  public VehicleTypeRepository(JdbcClient jdbc, NamedParameterJdbcOperations batch) {
    this.jdbc = jdbc;
    this.batch = batch;
  }

  /**
   * Cái một lần lưu cần biết về loại xe đang lưu.
   *
   * @param imageId {@code null}: chưa có ảnh
   */
  public record LockedVehicleType(UUID imageId, long version) {}

  /** Mã của {@code app.locales}, theo {@code position}. */
  public List<String> locales() {
    return jdbc.sql("SELECT code FROM app.locales ORDER BY position").query(String.class).list();
  }

  /**
   * Mọi loại xe theo {@code position}, với mọi ngôn ngữ của site. Một câu SQL, nên nội dung và
   * {@code version} của mỗi loại xe luôn là của cùng một lần lưu.
   */
  public List<AdminVehicleType> findAll() {
    return jdbc.sql(
            """
            SELECT v.code, v.seats, v.passengers, v.large_suitcases, v.small_bags, v.amenities,
                   v.version, v.saved_at,
                   i.id AS image_id, i.storage_key, i.width, i.height,
                   l.code AS locale, t.model
            FROM app.vehicle_types v
            CROSS JOIN app.locales l
            LEFT JOIN app.vehicle_type_translations t
                   ON t.vehicle_type = v.code AND t.locale = l.code
            LEFT JOIN app.images i ON i.id = v.image_id
            ORDER BY v.position, l.position
            """)
        .query(VehicleTypeRepository::vehicleTypes);
  }

  /**
   * Loại xe {@code code}. Chỉ có hai loại xe, nên lọc từ {@link #findAll}.
   *
   * @return trống khi không có loại xe đó
   */
  public Optional<AdminVehicleType> find(String code) {
    return findAll().stream().filter(type -> type.code().equals(code)).findFirst();
  }

  /**
   * Khóa loại xe {@code code} tới hết transaction, nên hai lần lưu cùng lúc chạy lần lượt, và lần
   * sau thấy {@code version} của lần trước. {@code NO KEY}: lần lưu giá của tuyến, tour hay gói
   * theo giờ, có khóa ngoại tới dòng này, không phải chờ.
   *
   * @return trống khi không có loại xe đó
   */
  public Optional<LockedVehicleType> lock(String code) {
    return jdbc.sql(
            "SELECT image_id, version FROM app.vehicle_types WHERE code = :code FOR NO KEY UPDATE")
        .param("code", code)
        .query(
            (rs, rowNum) ->
                new LockedVehicleType(rs.getObject("image_id", UUID.class), rs.getLong("version")))
        .optional();
  }

  /**
   * Thay ảnh, hành lý, tiện nghi và mọi mẫu xe của loại xe, và tăng {@code version}. Gọi sau {@link
   * #lock} trong cùng transaction.
   *
   * @param imageId {@code null}: không có ảnh
   * @param models các ngôn ngữ có mẫu xe; ngôn ngữ khác không còn mẫu xe
   * @param savedBy tài khoản lưu
   */
  public void save(
      String code,
      UUID imageId,
      Map<String, String> models,
      int largeSuitcases,
      int smallBags,
      List<String> amenities,
      String savedBy) {
    jdbc.sql(
            """
            UPDATE app.vehicle_types
            SET image_id = :imageId::uuid, large_suitcases = :largeSuitcases,
                small_bags = :smallBags, amenities = :amenities, version = version + 1,
                saved_at = now(), updated_by = :savedBy
            WHERE code = :code
            """)
        .param("imageId", imageId)
        .param("largeSuitcases", largeSuitcases)
        .param("smallBags", smallBags)
        .param("amenities", amenities.toArray(String[]::new))
        .param("savedBy", savedBy)
        .param("code", code)
        .update();
    jdbc.sql("DELETE FROM app.vehicle_type_translations WHERE vehicle_type = :code")
        .param("code", code)
        .update();
    batch.batchUpdate(
        """
        INSERT INTO app.vehicle_type_translations (vehicle_type, locale, model)
        VALUES (:code, :locale, :model)
        """,
        models.entrySet().stream()
            .map(
                one ->
                    new MapSqlParameterSource("code", code)
                        .addValue("locale", one.getKey())
                        .addValue("model", one.getValue()))
            .toArray(SqlParameterSource[]::new));
  }

  /** Mỗi dòng một ngôn ngữ của một loại xe; các dòng của cùng loại xe đi liền nhau. */
  private static List<AdminVehicleType> vehicleTypes(ResultSet rs) throws SQLException {
    List<AdminVehicleType> types = new ArrayList<>();
    boolean hasRow = rs.next();
    while (hasRow) {
      String code = rs.getString("code");
      int seats = rs.getInt("seats");
      int passengers = rs.getInt("passengers");
      CoverImage image = image(rs);
      Integer largeSuitcases = rs.getObject("large_suitcases", Integer.class);
      Integer smallBags = rs.getObject("small_bags", Integer.class);
      List<String> amenities = texts(rs.getArray("amenities"));
      long version = rs.getLong("version");
      Instant savedAt = instant(rs, "saved_at");
      Map<String, String> models = new LinkedHashMap<>();
      do {
        models.put(rs.getString("locale"), rs.getString("model"));
        hasRow = rs.next();
      } while (hasRow && code.equals(rs.getString("code")));
      types.add(
          new AdminVehicleType(
              code,
              seats,
              passengers,
              image,
              models,
              largeSuitcases,
              smallBags,
              amenities,
              version,
              savedAt));
    }
    return types;
  }

  private static CoverImage image(ResultSet rs) throws SQLException {
    UUID id = rs.getObject("image_id", UUID.class);
    return id == null
        ? null
        : new CoverImage(id, rs.getString("storage_key"), rs.getInt("width"), rs.getInt("height"));
  }

  private static Instant instant(ResultSet rs, String column) throws SQLException {
    OffsetDateTime value = rs.getObject(column, OffsetDateTime.class);
    return value == null ? null : value.toInstant();
  }

  private static List<String> texts(Array array) throws SQLException {
    try {
      return List.of((String[]) array.getArray());
    } finally {
      array.free();
    }
  }
}
