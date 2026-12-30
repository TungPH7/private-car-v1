package com.tungph7.learnpostgres.feature.fleet.repository;

import java.sql.Array;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.List;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import com.tungph7.learnpostgres.feature.fleet.dto.TextInLocale;
import com.tungph7.learnpostgres.feature.fleet.dto.VehicleTypeListResponse.VehicleType;
import com.tungph7.learnpostgres.feature.route.dto.PublicRouteListResponse.ImageRef;

/**
 * Đọc công khai của loại xe (V28) bằng SQL, không nạp entity. Không đọc trường nào của admin:
 * {@code version}, cột audit.
 */
@Repository
public class PublicVehicleTypeRepository {

  /** Ngôn ngữ thay cho ngôn ngữ chưa có mẫu xe. */
  private static final String ENGLISH = "en";

  private final JdbcClient jdbc;

  public PublicVehicleTypeRepository(JdbcClient jdbc) {
    this.jdbc = jdbc;
  }

  /** {@code code} có trong {@code app.locales}, đúng chữ thường như ở đó. */
  public boolean localeExists(String code) {
    return jdbc.sql("SELECT EXISTS (SELECT 1 FROM app.locales WHERE code = :code)")
        .param("code", code)
        .query(Boolean.class)
        .single();
  }

  /**
   * Mọi loại xe theo {@code position}, với mẫu xe ở ngôn ngữ {@code locale}, hay bản tiếng Anh khi
   * loại xe đó chưa có bản của ngôn ngữ này.
   *
   * @param locale một ngôn ngữ của {@code app.locales}
   */
  public List<VehicleType> vehicleTypes(String locale) {
    return jdbc.sql(
            """
            SELECT v.code, v.seats, v.passengers, v.large_suitcases, v.small_bags,
                   i.storage_key, i.width, i.height,
                   t.model, t.locale AS model_locale,
                   ARRAY(SELECT a.code
                         FROM unnest(v.amenities) AS a (code)
                         ORDER BY array_position(
                             ARRAY['air-conditioning', 'bottled-water', 'phone-charger', 'wifi',
                                   'child-seat'],
                             a.code)) AS amenities
            FROM app.vehicle_types v
            LEFT JOIN app.images i ON i.id = v.image_id
            LEFT JOIN LATERAL (
                SELECT o.model, o.locale
                FROM app.vehicle_type_translations o
                WHERE o.vehicle_type = v.code AND o.locale IN (:locale, :english)
                ORDER BY o.locale = :locale DESC
                LIMIT 1
            ) t ON true
            ORDER BY v.position
            """)
        .param("locale", locale)
        .param("english", ENGLISH)
        .query(PublicVehicleTypeRepository::vehicleType)
        .list();
  }

  private static VehicleType vehicleType(ResultSet rs, int rowNum) throws SQLException {
    String storageKey = rs.getString("storage_key");
    String model = rs.getString("model");
    return new VehicleType(
        rs.getString("code"),
        rs.getInt("seats"),
        rs.getInt("passengers"),
        storageKey == null
            ? null
            : new ImageRef(storageKey, rs.getInt("width"), rs.getInt("height")),
        model == null ? null : new TextInLocale(model, rs.getString("model_locale")),
        rs.getObject("large_suitcases", Integer.class),
        rs.getObject("small_bags", Integer.class),
        texts(rs.getArray("amenities")));
  }

  private static List<String> texts(Array array) throws SQLException {
    try {
      return List.of((String[]) array.getArray());
    } finally {
      array.free();
    }
  }
}
