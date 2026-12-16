package com.tungph7.learnpostgres.feature.route.repository;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import com.tungph7.learnpostgres.feature.route.dto.PublicRouteListResponse.ImageRef;
import com.tungph7.learnpostgres.feature.route.dto.PublicRouteListResponse.LocalizedSlug;
import com.tungph7.learnpostgres.feature.route.dto.PublicRouteListResponse.PlaceRef;
import com.tungph7.learnpostgres.feature.route.dto.PublicRouteListResponse.RoutePrice;
import com.tungph7.learnpostgres.feature.route.dto.PublicRouteListResponse.RouteSummary;

/**
 * Đọc công khai của tuyến (V22) bằng SQL, không nạp entity (mục "Code của api" của plan PCAR-52):
 * vài truy vấn có index, trả record DTO của API Contract "Tuyến công khai".
 *
 * <p><b>Tuyến hiện ở ngôn ngữ L:</b> {@code is_visible}, bản dịch L {@code PUBLISHED}, và ít nhất
 * một dòng {@code route_prices}.
 */
@Repository
public class PublicRouteQueryRepository {

  /** Tên địa điểm của mọi bản tiếng Anh: {@code nameEn} của hợp đồng. */
  private static final String ENGLISH = "en";

  private final JdbcClient jdbc;

  public PublicRouteQueryRepository(JdbcClient jdbc) {
    this.jdbc = jdbc;
  }

  /** {@code code} có trong {@code app.locales}, đúng chữ thường như ở đó. */
  public boolean localeExists(String code) {
    return jdbc.sql("SELECT EXISTS (SELECT 1 FROM app.locales WHERE code = :code)")
        .param("code", code)
        .query(Boolean.class)
        .single();
  }

  /** Số đồng cho 1 USD; trống khi admin chưa đặt tỷ giá. */
  public Optional<Integer> vndPerUsd() {
    return jdbc.sql(
            """
            SELECT vnd_per_usd
            FROM app.usd_exchange_rate
            WHERE id = 1 AND vnd_per_usd IS NOT NULL
            """)
        .query(Integer.class)
        .optional();
  }

  /** Ngôn ngữ có ít nhất một tuyến hiện, theo {@code position} của {@code app.locales}. */
  public List<String> localesWithRoutes() {
    return jdbc.sql(
            """
            SELECT l.code
            FROM app.locales l
            WHERE EXISTS (
                SELECT 1
                FROM app.route_translations t
                JOIN app.routes r ON r.id = t.route_id
                WHERE t.locale = l.code
                  AND t.status = 'PUBLISHED'
                  AND r.is_visible
                  AND EXISTS (SELECT 1 FROM app.route_prices p WHERE p.route_id = r.id))
            ORDER BY l.position
            """)
        .query(String.class)
        .list();
  }

  /**
   * Tuyến hiện ở ngôn ngữ {@code locale}, theo {@code position} của tuyến. Tên địa điểm ở ngôn ngữ
   * đó, hay tên tiếng Anh khi chưa có bản dịch đó.
   */
  public List<RouteSummary> visibleRoutes(String locale) {
    List<RouteRow> rows =
        jdbc.sql(
                """
                SELECT r.id, t.slug, t.name, r.distance_km, r.duration_minutes,
                       op.id AS origin_id, op.is_airport AS origin_is_airport,
                       coalesce(ol.name, oe.name) AS origin_name,
                       coalesce(oe.name, ol.name) AS origin_name_en,
                       dp.id AS destination_id, dp.is_airport AS destination_is_airport,
                       coalesce(dl.name, de.name) AS destination_name,
                       coalesce(de.name, dl.name) AS destination_name_en,
                       i.storage_key AS cover_key, i.width AS cover_width, i.height AS cover_height
                FROM app.routes r
                JOIN app.route_translations t ON t.route_id = r.id AND t.locale = :locale
                JOIN app.places op ON op.id = r.origin_place_id
                LEFT JOIN app.place_translations ol ON ol.place_id = op.id AND ol.locale = :locale
                LEFT JOIN app.place_translations oe ON oe.place_id = op.id AND oe.locale = :english
                JOIN app.places dp ON dp.id = r.destination_place_id
                LEFT JOIN app.place_translations dl ON dl.place_id = dp.id AND dl.locale = :locale
                LEFT JOIN app.place_translations de ON de.place_id = dp.id AND de.locale = :english
                LEFT JOIN app.images i ON i.id = r.cover_image_id
                WHERE r.is_visible
                  AND t.status = 'PUBLISHED'
                  AND EXISTS (SELECT 1 FROM app.route_prices p WHERE p.route_id = r.id)
                ORDER BY r.position
                """)
            .param("locale", locale)
            .param("english", ENGLISH)
            .query(PublicRouteQueryRepository::routeRow)
            .list();
    if (rows.isEmpty()) {
      return List.of();
    }
    List<UUID> ids = rows.stream().map(RouteRow::id).toList();
    Map<UUID, List<RoutePrice>> prices = pricesOf(ids);
    Map<UUID, List<LocalizedSlug>> alternates = alternatesOf(ids);
    return rows.stream()
        .map(
            row ->
                new RouteSummary(
                    row.id(),
                    row.slug(),
                    row.name(),
                    row.origin(),
                    row.destination(),
                    row.distanceKm(),
                    row.durationMinutes(),
                    prices.getOrDefault(row.id(), List.of()),
                    row.coverImage(),
                    alternates.getOrDefault(row.id(), List.of())))
        .toList();
  }

  /** Giá của các tuyến, theo {@code position} của loại xe. */
  private Map<UUID, List<RoutePrice>> pricesOf(List<UUID> routeIds) {
    Map<UUID, List<RoutePrice>> prices = new HashMap<>();
    jdbc.sql(
            """
            SELECT p.route_id, p.vehicle_type, p.price_vnd
            FROM app.route_prices p
            JOIN app.vehicle_types v ON v.code = p.vehicle_type
            WHERE p.route_id IN (:ids)
            ORDER BY v.position
            """)
        .param("ids", routeIds)
        .query(
            (ResultSet rs) -> {
              prices
                  .computeIfAbsent(rs.getObject("route_id", UUID.class), id -> new ArrayList<>())
                  .add(new RoutePrice(rs.getString("vehicle_type"), rs.getInt("price_vnd")));
            });
    return prices;
  }

  /** Slug của mọi bản Đã đăng của các tuyến, theo {@code position} của ngôn ngữ. */
  private Map<UUID, List<LocalizedSlug>> alternatesOf(List<UUID> routeIds) {
    Map<UUID, List<LocalizedSlug>> alternates = new HashMap<>();
    jdbc.sql(
            """
            SELECT t.route_id, t.locale, t.slug
            FROM app.route_translations t
            JOIN app.locales l ON l.code = t.locale
            WHERE t.route_id IN (:ids) AND t.status = 'PUBLISHED'
            ORDER BY l.position
            """)
        .param("ids", routeIds)
        .query(
            (ResultSet rs) -> {
              alternates
                  .computeIfAbsent(rs.getObject("route_id", UUID.class), id -> new ArrayList<>())
                  .add(new LocalizedSlug(rs.getString("locale"), rs.getString("slug")));
            });
    return alternates;
  }

  private static RouteRow routeRow(ResultSet rs, int rowNum) throws SQLException {
    String coverKey = rs.getString("cover_key");
    ImageRef cover =
        coverKey == null
            ? null
            : new ImageRef(coverKey, rs.getInt("cover_width"), rs.getInt("cover_height"));
    return new RouteRow(
        rs.getObject("id", UUID.class),
        rs.getString("slug"),
        rs.getString("name"),
        new PlaceRef(
            rs.getObject("origin_id", UUID.class),
            rs.getString("origin_name"),
            rs.getString("origin_name_en"),
            rs.getBoolean("origin_is_airport")),
        new PlaceRef(
            rs.getObject("destination_id", UUID.class),
            rs.getString("destination_name"),
            rs.getString("destination_name_en"),
            rs.getBoolean("destination_is_airport")),
        rs.getInt("distance_km"),
        rs.getInt("duration_minutes"),
        cover);
  }

  /** Một dòng của truy vấn tuyến, trước khi có giá và các bản dịch. */
  private record RouteRow(
      UUID id,
      String slug,
      String name,
      PlaceRef origin,
      PlaceRef destination,
      int distanceKm,
      int durationMinutes,
      ImageRef coverImage) {}
}
