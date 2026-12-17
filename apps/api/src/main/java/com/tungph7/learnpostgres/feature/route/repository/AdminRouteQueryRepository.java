package com.tungph7.learnpostgres.feature.route.repository;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import com.tungph7.learnpostgres.feature.route.dto.AdminRouteListResponse.AdminRouteListItem;
import com.tungph7.learnpostgres.feature.route.dto.PublicRouteListResponse.ImageRef;
import com.tungph7.learnpostgres.feature.route.dto.PublicRouteListResponse.RoutePrice;

/**
 * Danh sách và thứ tự của tuyến cho admin (V22), bằng SQL, không nạp entity (API Contract "Tuyến
 * của admin" của plan PCAR-52). Khác {@link PublicRouteQueryRepository}: gồm tuyến Ẩn, tuyến chưa
 * có giá và bản Nháp, vì admin cần thấy mọi tuyến.
 */
@Repository
public class AdminRouteQueryRepository {

  /** Tên địa điểm thay cho ngôn ngữ chưa có bản dịch. */
  private static final String ENGLISH = "en";

  private final JdbcClient jdbc;

  public AdminRouteQueryRepository(JdbcClient jdbc) {
    this.jdbc = jdbc;
  }

  /** Mọi tuyến theo {@code position}, mỗi tuyến với tên địa điểm ở cả 6 ngôn ngữ. */
  public List<AdminRouteListItem> routesByPosition() {
    List<RouteRow> rows =
        jdbc.sql(
                """
                SELECT r.id, r.position, r.distance_km, r.duration_minutes, r.is_visible,
                       i.storage_key AS cover_key, i.width AS cover_width, i.height AS cover_height
                FROM app.routes r
                LEFT JOIN app.images i ON i.id = r.cover_image_id
                ORDER BY r.position
                """)
            .query(AdminRouteQueryRepository::routeRow)
            .list();
    if (rows.isEmpty()) {
      return List.of();
    }
    Map<UUID, PlaceNames> names = placeNames();
    Map<UUID, List<RoutePrice>> prices = prices();
    Map<UUID, List<String>> published = publishedLocales();
    return rows.stream()
        .map(
            row -> {
              PlaceNames placeNames = names.getOrDefault(row.id(), PlaceNames.EMPTY);
              return new AdminRouteListItem(
                  row.id(),
                  row.position(),
                  placeNames.origin(),
                  placeNames.destination(),
                  row.distanceKm(),
                  row.durationMinutes(),
                  prices.getOrDefault(row.id(), List.of()),
                  row.isVisible(),
                  published.getOrDefault(row.id(), List.of()),
                  row.coverImage());
            })
        .toList();
  }

  /**
   * Id của mọi tuyến theo {@code position}, khóa từng dòng tới hết transaction: hai lần đổi thứ tự
   * cùng lúc chạy lần lượt, và lần sau so tập tuyến với thứ tự mà lần trước đã lưu.
   */
  public List<UUID> lockRouteIds() {
    return jdbc.sql("SELECT id FROM app.routes ORDER BY position FOR UPDATE")
        .query(UUID.class)
        .list();
  }

  /**
   * Đặt {@code position} của mỗi tuyến theo chỗ của nó trong {@code routeIds}, từ 1, trong một câu
   * lệnh: UNIQUE {@code DEFERRABLE INITIALLY DEFERRED} của {@code position} chỉ được kiểm lúc
   * commit, nên hai tuyến đổi chỗ cho nhau không vướng nhau giữa chừng. Chỉ ghi tuyến đổi chỗ;
   * {@code version} giữ nguyên, nên form sửa tuyến đang mở vẫn lưu được.
   *
   * @param routeIds mọi tuyến của {@link #lockRouteIds()}, mỗi tuyến một lần
   * @param updatedBy tài khoản đổi thứ tự, cho cột {@code updated_by}
   * @return số tuyến đổi chỗ
   */
  public int reorder(List<UUID> routeIds, String updatedBy) {
    if (routeIds.isEmpty()) {
      return 0;
    }
    return jdbc.sql(
            """
            UPDATE app.routes r
            SET position = o.ord, updated_by = :updatedBy
            FROM unnest(ARRAY[:ids]::uuid[]) WITH ORDINALITY AS o(id, ord)
            WHERE r.id = o.id AND r.position <> o.ord
            """)
        .param("ids", routeIds)
        .param("updatedBy", updatedBy)
        .update();
  }

  /**
   * Tên điểm đi và điểm đến của mọi tuyến ở mọi ngôn ngữ, theo {@code position} của {@code
   * app.locales}: tên của ngôn ngữ đó, hay tên tiếng Anh khi chưa có bản dịch đó.
   */
  private Map<UUID, PlaceNames> placeNames() {
    Map<UUID, PlaceNames> names = new HashMap<>();
    jdbc.sql(
            """
            SELECT r.id AS route_id, l.code AS locale,
                   coalesce(ol.name, oe.name) AS origin_name,
                   coalesce(dl.name, de.name) AS destination_name
            FROM app.routes r
            CROSS JOIN app.locales l
            LEFT JOIN app.place_translations ol
                   ON ol.place_id = r.origin_place_id AND ol.locale = l.code
            LEFT JOIN app.place_translations oe
                   ON oe.place_id = r.origin_place_id AND oe.locale = :english
            LEFT JOIN app.place_translations dl
                   ON dl.place_id = r.destination_place_id AND dl.locale = l.code
            LEFT JOIN app.place_translations de
                   ON de.place_id = r.destination_place_id AND de.locale = :english
            ORDER BY l.position
            """)
        .param("english", ENGLISH)
        .query(
            (ResultSet rs) -> {
              PlaceNames route =
                  names.computeIfAbsent(
                      rs.getObject("route_id", UUID.class),
                      id -> new PlaceNames(new LinkedHashMap<>(), new LinkedHashMap<>()));
              String locale = rs.getString("locale");
              route.origin().put(locale, rs.getString("origin_name"));
              route.destination().put(locale, rs.getString("destination_name"));
            });
    return names;
  }

  /** Giá của mọi tuyến, theo {@code position} của loại xe. */
  private Map<UUID, List<RoutePrice>> prices() {
    Map<UUID, List<RoutePrice>> prices = new HashMap<>();
    jdbc.sql(
            """
            SELECT p.route_id, p.vehicle_type, p.price_vnd
            FROM app.route_prices p
            JOIN app.vehicle_types v ON v.code = p.vehicle_type
            ORDER BY v.position
            """)
        .query(
            (ResultSet rs) -> {
              prices
                  .computeIfAbsent(rs.getObject("route_id", UUID.class), id -> new ArrayList<>())
                  .add(new RoutePrice(rs.getString("vehicle_type"), rs.getInt("price_vnd")));
            });
    return prices;
  }

  /** Ngôn ngữ có bản Đã đăng của mọi tuyến, theo {@code position} của ngôn ngữ. */
  private Map<UUID, List<String>> publishedLocales() {
    Map<UUID, List<String>> published = new HashMap<>();
    jdbc.sql(
            """
            SELECT t.route_id, t.locale
            FROM app.route_translations t
            JOIN app.locales l ON l.code = t.locale
            WHERE t.status = 'PUBLISHED'
            ORDER BY l.position
            """)
        .query(
            (ResultSet rs) -> {
              published
                  .computeIfAbsent(rs.getObject("route_id", UUID.class), id -> new ArrayList<>())
                  .add(rs.getString("locale"));
            });
    return published;
  }

  private static RouteRow routeRow(ResultSet rs, int rowNum) throws SQLException {
    String coverKey = rs.getString("cover_key");
    ImageRef cover =
        coverKey == null
            ? null
            : new ImageRef(coverKey, rs.getInt("cover_width"), rs.getInt("cover_height"));
    return new RouteRow(
        rs.getObject("id", UUID.class),
        rs.getInt("position"),
        rs.getInt("distance_km"),
        rs.getInt("duration_minutes"),
        rs.getBoolean("is_visible"),
        cover);
  }

  /** Một dòng của truy vấn tuyến, trước khi có tên địa điểm, giá và bản Đã đăng. */
  private record RouteRow(
      UUID id,
      int position,
      int distanceKm,
      int durationMinutes,
      boolean isVisible,
      ImageRef coverImage) {}

  /** Tên điểm đi và điểm đến của một tuyến, theo ngôn ngữ. */
  private record PlaceNames(Map<String, String> origin, Map<String, String> destination) {
    static final PlaceNames EMPTY = new PlaceNames(Map.of(), Map.of());
  }
}
