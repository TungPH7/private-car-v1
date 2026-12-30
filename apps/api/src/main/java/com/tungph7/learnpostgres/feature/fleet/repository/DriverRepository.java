package com.tungph7.learnpostgres.feature.fleet.repository;

import java.sql.Array;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Instant;
import java.time.LocalDate;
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

import com.tungph7.learnpostgres.feature.fleet.domain.DriverContent;
import com.tungph7.learnpostgres.feature.fleet.domain.DriverText;
import com.tungph7.learnpostgres.feature.route.dto.AdminRoute.CoverImage;

/**
 * Tài xế của admin (V28): đọc mọi tài xế, kể cả người đang ẩn, và ghi một tài xế cùng chữ của mọi
 * ngôn ngữ. SQL thẳng, không qua entity, như {@link PublicDriverRepository} của web. Không câu nào
 * đọc byte của ảnh.
 */
@Repository
public class DriverRepository {

  /** Mỗi dòng một ngôn ngữ của một tài xế; cột chữ {@code NULL} khi ngôn ngữ đó chưa có. */
  private static final String SELECT =
      """
      SELECT d.id, d.first_name, d.driving_since, d.home_place, d.languages, d.consented_on,
             d.is_visible, d.version, d.saved_at,
             p.id AS photo_id, p.photo_key, p.width, p.height,
             l.code AS locale, t.highlight, t.introduction
      FROM app.drivers d
      CROSS JOIN app.locales l
      LEFT JOIN app.driver_translations t ON t.driver_id = d.id AND t.locale = l.code
      LEFT JOIN app.driver_photos p ON p.id = d.photo_id
      """;

  private final JdbcClient jdbc;
  private final NamedParameterJdbcOperations batch;

  public DriverRepository(JdbcClient jdbc, NamedParameterJdbcOperations batch) {
    this.jdbc = jdbc;
    this.batch = batch;
  }

  /**
   * Một tài xế như DB đang giữ.
   *
   * @param content {@code translations} có đủ mọi ngôn ngữ của site
   * @param photo ảnh của {@code content.photoId()}; {@code null}: chưa có ảnh
   */
  public record StoredDriver(
      UUID id, DriverContent content, CoverImage photo, long version, Instant savedAt) {}

  /**
   * Cái một lần lưu cần biết về tài xế đang lưu.
   *
   * @param photoId {@code null}: chưa có ảnh
   * @param consentedOn {@code null}: chưa hay hết đồng ý
   */
  public record LockedDriver(UUID photoId, LocalDate consentedOn, long version) {}

  /** Mã của {@code app.locales}, theo {@code position}. */
  public List<String> locales() {
    return jdbc.sql("SELECT code FROM app.locales ORDER BY position").query(String.class).list();
  }

  /**
   * Mọi tài xế theo thứ tự trên web. Một câu SQL, nên nội dung và {@code version} của mỗi người
   * luôn là của cùng một lần lưu.
   */
  public List<StoredDriver> findAll() {
    return jdbc.sql(SELECT + "ORDER BY d.position, l.position").query(DriverRepository::drivers);
  }

  /**
   * @return trống khi không có tài xế đó
   */
  public Optional<StoredDriver> find(UUID id) {
    return jdbc
        .sql(SELECT + "WHERE d.id = :id ORDER BY l.position")
        .param("id", id)
        .query(DriverRepository::drivers)
        .stream()
        .findFirst();
  }

  /**
   * Khóa tài xế {@code id} tới hết transaction, nên hai lần lưu cùng lúc chạy lần lượt, và lần sau
   * thấy {@code version} của lần trước.
   *
   * @return trống khi không có tài xế đó
   */
  public Optional<LockedDriver> lock(UUID id) {
    return jdbc.sql(
            """
            SELECT photo_id, consented_on, version
            FROM app.drivers
            WHERE id = :id
            FOR NO KEY UPDATE
            """)
        .param("id", id)
        .query(
            (rs, rowNum) ->
                new LockedDriver(
                    rs.getObject("photo_id", UUID.class),
                    rs.getObject("consented_on", LocalDate.class),
                    rs.getLong("version")))
        .optional();
  }

  /**
   * Thêm một tài xế ở cuối danh sách. {@code version} bắt đầu từ 1: 0 nghĩa là chưa ai lưu trên
   * admin, và seed của Development chỉ sửa dòng như vậy.
   *
   * <p>Khóa advisory tới hết transaction trước khi đọc chỗ cuối, trong một câu lệnh riêng: hai lần
   * thêm cùng lúc chạy lần lượt, nên hai người không cùng chỗ ({@code drivers_position_unique}).
   *
   * @param savedBy tài khoản lưu
   * @return id của dòng mới, do DB sinh
   */
  public UUID insert(DriverContent driver, String savedBy) {
    jdbc.sql("SELECT 1 FROM pg_advisory_xact_lock('app.drivers'::regclass::oid::bigint)")
        .query(Integer.class)
        .single();
    UUID id =
        jdbc.sql(
                """
                INSERT INTO app.drivers
                    (first_name, driving_since, home_place, languages, photo_id, consented_on,
                     is_visible, position, version, created_by, updated_by)
                SELECT :firstName, :drivingSince::smallint, :homePlace, :languages,
                       :photoId::uuid, :consentedOn::date, :isVisible,
                       coalesce(max(d.position), 0) + 1, 1, :savedBy, :savedBy
                FROM app.drivers d
                RETURNING id
                """)
            .paramSource(columns(driver, savedBy))
            .query(UUID.class)
            .single();
    insertTexts(id, driver.translations());
    return id;
  }

  /**
   * Thay mọi thứ của tài xế {@code id} trừ thứ tự, và tăng {@code version}. Chữ không còn trong
   * {@code driver} bị xóa khỏi DB. Gọi sau {@link #lock} trong cùng transaction.
   *
   * @param savedBy tài khoản lưu
   */
  public void save(UUID id, DriverContent driver, String savedBy) {
    jdbc.sql(
            """
            UPDATE app.drivers
            SET first_name = :firstName, driving_since = :drivingSince::smallint,
                home_place = :homePlace, languages = :languages, photo_id = :photoId::uuid,
                consented_on = :consentedOn::date, is_visible = :isVisible,
                version = version + 1, saved_at = now(), updated_by = :savedBy
            WHERE id = :id
            """)
        .paramSource(columns(driver, savedBy).addValue("id", id))
        .update();
    jdbc.sql("DELETE FROM app.driver_translations WHERE driver_id = :id").param("id", id).update();
    insertTexts(id, driver.translations());
  }

  private static MapSqlParameterSource columns(DriverContent driver, String savedBy) {
    return new MapSqlParameterSource("firstName", driver.firstName())
        .addValue("drivingSince", driver.drivingSince())
        .addValue("homePlace", driver.homePlace())
        .addValue("languages", driver.languages().toArray(String[]::new))
        .addValue("photoId", driver.photoId())
        .addValue("consentedOn", driver.consentedOn())
        .addValue("isVisible", driver.isVisible())
        .addValue("savedBy", savedBy);
  }

  private void insertTexts(UUID id, Map<String, DriverText> texts) {
    batch.batchUpdate(
        """
        INSERT INTO app.driver_translations (driver_id, locale, highlight, introduction)
        VALUES (:id, :locale, :highlight, :introduction)
        """,
        texts.entrySet().stream()
            .map(
                one ->
                    new MapSqlParameterSource("id", id)
                        .addValue("locale", one.getKey())
                        .addValue("highlight", one.getValue().highlight())
                        .addValue("introduction", one.getValue().introduction()))
            .toArray(SqlParameterSource[]::new));
  }

  /** Các dòng của cùng một tài xế đi liền nhau. */
  private static List<StoredDriver> drivers(ResultSet rs) throws SQLException {
    List<StoredDriver> drivers = new ArrayList<>();
    boolean hasRow = rs.next();
    while (hasRow) {
      UUID id = rs.getObject("id", UUID.class);
      DriverContent content = contentWithoutTexts(rs);
      CoverImage photo = photo(rs);
      long version = rs.getLong("version");
      Instant savedAt = rs.getObject("saved_at", OffsetDateTime.class).toInstant();
      Map<String, DriverText> texts = new LinkedHashMap<>();
      do {
        texts.put(
            rs.getString("locale"),
            new DriverText(rs.getString("highlight"), rs.getString("introduction")));
        hasRow = rs.next();
      } while (hasRow && id.equals(rs.getObject("id", UUID.class)));
      drivers.add(new StoredDriver(id, content.withTranslations(texts), photo, version, savedAt));
    }
    return drivers;
  }

  private static DriverContent contentWithoutTexts(ResultSet rs) throws SQLException {
    return new DriverContent(
        rs.getString("first_name"),
        rs.getObject("photo_id", UUID.class),
        rs.getObject("driving_since", Integer.class),
        rs.getString("home_place"),
        strings(rs.getArray("languages")),
        rs.getObject("consented_on", LocalDate.class),
        rs.getBoolean("is_visible"),
        Map.of());
  }

  private static CoverImage photo(ResultSet rs) throws SQLException {
    UUID id = rs.getObject("photo_id", UUID.class);
    return id == null
        ? null
        : new CoverImage(id, rs.getString("photo_key"), rs.getInt("width"), rs.getInt("height"));
  }

  private static List<String> strings(Array array) throws SQLException {
    try {
      return List.of((String[]) array.getArray());
    } finally {
      array.free();
    }
  }
}
