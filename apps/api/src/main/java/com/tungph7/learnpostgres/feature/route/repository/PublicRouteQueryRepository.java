package com.tungph7.learnpostgres.feature.route.repository;

import java.sql.Array;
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

import com.tungph7.learnpostgres.feature.route.dto.PublicRouteDetailResponse.AirportPickup;
import com.tungph7.learnpostgres.feature.route.dto.PublicRouteDetailResponse.RouteDetail;
import com.tungph7.learnpostgres.feature.route.dto.PublicRouteDetailResponse.RouteStop;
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

  /** Cột của {@code RouteSummary}, đọc bằng {@link #routeRow}. */
  private static final String ROUTE_COLUMNS =
      """
      r.id, t.slug, t.name, r.distance_km, r.duration_minutes,
             op.id AS origin_id, op.is_airport AS origin_is_airport,
             coalesce(ol.name, oe.name) AS origin_name,
             coalesce(oe.name, ol.name) AS origin_name_en,
             dp.id AS destination_id, dp.is_airport AS destination_is_airport,
             coalesce(dl.name, de.name) AS destination_name,
             coalesce(de.name, dl.name) AS destination_name_en,
             i.storage_key AS cover_key, i.width AS cover_width, i.height AS cover_height
      """;

  /**
   * Tuyến hiện ở ngôn ngữ {@code :locale}, với địa điểm ở ngôn ngữ đó hay ở tiếng Anh ({@code
   * :english}) và ảnh bìa. {@code ol} là bản dịch của điểm đi ở ngôn ngữ của request.
   */
  private static final String VISIBLE_ROUTES =
      """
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
      """;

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
        jdbc.sql("SELECT " + ROUTE_COLUMNS + VISIBLE_ROUTES + "ORDER BY r.position")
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

  /**
   * Tuyến mà {@code slug} chỉ tới ở ngôn ngữ {@code locale}: slug của một bản dịch ngôn ngữ đó,
   * Nháp hay Đã đăng, hay một slug cũ trong {@code route_slug_redirects} (NFR18). Slug của bản dịch
   * thắng slug cũ, như khi lưu.
   *
   * @return trống khi không tuyến nào dùng slug đó ở ngôn ngữ này
   */
  public Optional<UUID> routeIdBySlug(String locale, String slug) {
    return jdbc.sql(
            """
            SELECT s.route_id
            FROM (SELECT route_id, 1 AS rank
                  FROM app.route_translations
                  WHERE locale = :locale AND slug = :slug
                  UNION ALL
                  SELECT route_id, 2 AS rank
                  FROM app.route_slug_redirects
                  WHERE locale = :locale AND slug = :slug) s
            ORDER BY s.rank
            LIMIT 1
            """)
        .param("locale", locale)
        .param("slug", slug)
        .query(UUID.class)
        .optional();
  }

  /**
   * Tuyến {@code routeId} khi nó hiện ở ngôn ngữ {@code locale}, với mọi trường của trang tuyến.
   *
   * @return trống khi không có tuyến đó, tuyến Ẩn, bản dịch {@code locale} chưa Đã đăng, hay tuyến
   *     không có giá nào
   */
  public Optional<RouteDetail> visibleRoute(String locale, UUID routeId) {
    Optional<DetailRow> found =
        jdbc.sql(
                "SELECT "
                    + ROUTE_COLUMNS
                    + """
                      , t.seo_title, t.seo_description, t.intro, t.included, t.excluded,
                        ol.pickup_where, ol.pickup_wait, ol.pickup_late
                      """
                    + VISIBLE_ROUTES
                    + "AND r.id = :id")
            .param("locale", locale)
            .param("english", ENGLISH)
            .param("id", routeId)
            .query(PublicRouteQueryRepository::detailRow)
            .optional();
    return found.map(
        row -> {
          RouteRow route = row.route();
          List<UUID> ids = List.of(route.id());
          return new RouteDetail(
              route.id(),
              route.slug(),
              route.name(),
              route.origin(),
              route.destination(),
              route.distanceKm(),
              route.durationMinutes(),
              pricesOf(ids).getOrDefault(route.id(), List.of()),
              route.coverImage(),
              alternatesOf(ids).getOrDefault(route.id(), List.of()),
              row.seoTitle(),
              row.seoDescription(),
              row.intro(),
              row.included(),
              row.excluded(),
              stopsOf(route.id(), locale),
              route.origin().isAirport() ? row.pickup() : null);
        });
  }

  /**
   * Điểm dừng của tuyến theo thứ tự đi. Tên ở ngôn ngữ {@code locale}, hay tên tiếng Anh khi chưa
   * có bản dịch đó; mô tả chỉ ở ngôn ngữ {@code locale} (AC19).
   */
  private List<RouteStop> stopsOf(UUID routeId, String locale) {
    return jdbc.sql(
            """
            SELECT p.id, coalesce(pl.name, pe.name) AS name, pl.description,
                   i.storage_key AS image_key, i.width AS image_width, i.height AS image_height
            FROM app.route_stops s
            JOIN app.places p ON p.id = s.place_id
            LEFT JOIN app.place_translations pl ON pl.place_id = p.id AND pl.locale = :locale
            LEFT JOIN app.place_translations pe ON pe.place_id = p.id AND pe.locale = :english
            LEFT JOIN app.images i ON i.id = p.image_id
            WHERE s.route_id = :id
            ORDER BY s.position
            """)
        .param("id", routeId)
        .param("locale", locale)
        .param("english", ENGLISH)
        .query(
            (rs, rowNum) ->
                new RouteStop(
                    rs.getObject("id", UUID.class),
                    rs.getString("name"),
                    rs.getString("description"),
                    imageRef(rs, "image")))
        .list();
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
        imageRef(rs, "cover"));
  }

  private static DetailRow detailRow(ResultSet rs, int rowNum) throws SQLException {
    String where = rs.getString("pickup_where");
    String wait = rs.getString("pickup_wait");
    String late = rs.getString("pickup_late");
    // ck_place_translations_pickup_all_or_none giữ 3 mục cùng có; kiểm lại cho chắc.
    AirportPickup pickup =
        where == null || wait == null || late == null ? null : new AirportPickup(where, wait, late);
    return new DetailRow(
        routeRow(rs, rowNum),
        rs.getString("seo_title"),
        rs.getString("seo_description"),
        rs.getString("intro"),
        texts(rs.getArray("included")),
        texts(rs.getArray("excluded")),
        pickup);
  }

  /**
   * Ảnh từ ba cột {@code <prefix>_key}, {@code _width}, {@code _height}; {@code null} khi không có.
   */
  private static ImageRef imageRef(ResultSet rs, String prefix) throws SQLException {
    String storageKey = rs.getString(prefix + "_key");
    return storageKey == null
        ? null
        : new ImageRef(storageKey, rs.getInt(prefix + "_width"), rs.getInt(prefix + "_height"));
  }

  /** Mảng {@code TEXT[]} của Postgres, theo thứ tự lưu; cột {@code NOT NULL DEFAULT '{}'}. */
  private static List<String> texts(Array array) throws SQLException {
    if (array == null) {
      return List.of();
    }
    try {
      return List.of((String[]) array.getArray());
    } finally {
      array.free();
    }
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

  /** Một dòng của truy vấn chi tiết: tuyến, cộng chữ của trang tuyến. */
  private record DetailRow(
      RouteRow route,
      String seoTitle,
      String seoDescription,
      String intro,
      List<String> included,
      List<String> excluded,
      AirportPickup pickup) {}
}
