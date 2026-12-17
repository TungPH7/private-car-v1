package com.tungph7.learnpostgres.feature.route.repository;

import java.sql.Array;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.Collection;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import com.tungph7.learnpostgres.feature.route.dto.AdminRoute;
import com.tungph7.learnpostgres.feature.route.dto.AdminRoute.AdminRouteTranslation;
import com.tungph7.learnpostgres.feature.route.dto.AdminRoute.CoverImage;
import com.tungph7.learnpostgres.feature.route.dto.AdminRouteListResponse.AdminRouteListItem;
import com.tungph7.learnpostgres.feature.route.dto.PublicRouteListResponse.ImageRef;
import com.tungph7.learnpostgres.feature.route.dto.PublicRouteListResponse.RoutePrice;

/**
 * Danh sách, thứ tự và một tuyến cho admin (V22), bằng SQL, không nạp entity (API Contract "Tuyến
 * của admin" của plan PCAR-52). Khác {@link PublicRouteQueryRepository}: gồm tuyến Ẩn, tuyến chưa
 * có giá và bản Nháp, vì admin cần thấy mọi tuyến. Cũng đọc những gì một lần lưu cần kiểm trong
 * transaction của nó: ngôn ngữ, loại xe, địa điểm, slug đang dùng và chỗ của tuyến mới. Ghi tuyến
 * là việc của {@link RouteRepository}.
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

  // ---- một tuyến, thêm và sửa (Story "Thêm và sửa tuyến") -------------

  /** Mã của {@code app.locales}, theo {@code position}. */
  public List<String> locales() {
    return jdbc.sql("SELECT code FROM app.locales ORDER BY position").query(String.class).list();
  }

  /** Mã của {@code app.vehicle_types}, theo {@code position}. */
  public List<String> vehicleTypes() {
    return jdbc.sql("SELECT code FROM app.vehicle_types ORDER BY position")
        .query(String.class)
        .list();
  }

  /**
   * Những id trong {@code ids} là địa điểm có thật, khóa {@code FOR KEY SHARE} tới hết transaction,
   * như khóa ngoại khóa chúng: lần xóa địa điểm chạy cùng lúc chờ lần lưu này, thay vì làm nó vỡ ở
   * khóa ngoại.
   */
  public Set<UUID> lockPlaces(Collection<UUID> ids) {
    if (ids.isEmpty()) {
      return Set.of();
    }
    return Set.copyOf(
        jdbc.sql("SELECT id FROM app.places WHERE id IN (:ids) FOR KEY SHARE")
            .param("ids", List.copyOf(ids))
            .query(UUID.class)
            .list());
  }

  /**
   * Bản dịch, của mọi tuyến, đang giữ một trong các slug ở cùng ngôn ngữ, kể cả bản Nháp: UNIQUE
   * {@code (locale, slug)} của V22 chặn cả chúng. Theo {@code position} của ngôn ngữ.
   *
   * @param slugByLocale slug của mỗi ngôn ngữ mà lần lưu ghi
   */
  public List<SlugHolder> slugHolders(Map<String, String> slugByLocale) {
    if (slugByLocale.isEmpty()) {
      return List.of();
    }
    List<Object[]> pairs = new ArrayList<>();
    slugByLocale.forEach((locale, slug) -> pairs.add(new Object[] {locale, slug}));
    return jdbc.sql(
            """
            SELECT t.locale, t.slug, t.route_id
            FROM app.route_translations t
            JOIN app.locales l ON l.code = t.locale
            WHERE (t.locale, t.slug) IN (:pairs)
            ORDER BY l.position
            """)
        .param("pairs", pairs)
        .query(
            (rs, rowNum) ->
                new SlugHolder(
                    rs.getString("locale"),
                    rs.getString("slug"),
                    rs.getObject("route_id", UUID.class)))
        .list();
  }

  /**
   * Một bản dịch đang giữ một slug.
   *
   * @param routeId tuyến của bản dịch đó
   */
  public record SlugHolder(String locale, String slug, UUID routeId) {}

  /**
   * {@code position} của tuyến mới: sau tuyến cuối.
   *
   * <p>Khóa advisory tới hết transaction trước khi đọc, trong một câu lệnh riêng: hai lần thêm
   * tuyến cùng lúc chạy lần lượt, và lần sau đọc {@code max} sau khi lần trước đã commit, nên hai
   * tuyến không cùng chỗ ({@code routes_position_unique}). Đổi thứ tự không cần khóa này: nó đặt
   * {@code position} 1 tới n cho n tuyến đã commit, luôn nhỏ hơn {@code max + 1}.
   */
  public int nextPosition() {
    jdbc.sql("SELECT 1 FROM pg_advisory_xact_lock('app.routes'::regclass::oid::bigint)")
        .query(Integer.class)
        .single();
    return jdbc.sql("SELECT coalesce(max(position), 0) + 1 FROM app.routes")
        .query(Integer.class)
        .single();
  }

  /**
   * Tuyến {@code id} như form sửa đọc, kể cả khi Ẩn, với bản dịch của cả 6 ngôn ngữ theo {@code
   * position}: ngôn ngữ chưa có dòng là bản Nháp trống. Trong transaction của một lần lưu, nó đọc
   * cái transaction đó vừa ghi, sau khi entity đã flush.
   */
  public Optional<AdminRoute> find(UUID id) {
    Optional<AdminRoute> route =
        jdbc.sql(
                """
                SELECT r.id, r.position, r.origin_place_id, r.destination_place_id,
                       r.distance_km, r.duration_minutes, r.is_visible, r.version, r.updated_at,
                       i.id AS cover_id, i.storage_key, i.width, i.height
                FROM app.routes r
                LEFT JOIN app.images i ON i.id = r.cover_image_id
                WHERE r.id = :id
                """)
            .param("id", id)
            .query(AdminRouteQueryRepository::adminRoute)
            .optional();
    return route.map(
        found ->
            new AdminRoute(
                found.id(),
                found.position(),
                found.originPlaceId(),
                found.destinationPlaceId(),
                found.distanceKm(),
                found.durationMinutes(),
                pricesOf(id),
                found.isVisible(),
                stopsOf(id),
                found.coverImage(),
                translationsOf(id),
                found.version(),
                found.updatedAt()));
  }

  /** Dòng của {@code app.routes} với ảnh bìa, trước khi có giá, điểm dừng và bản dịch. */
  private static AdminRoute adminRoute(ResultSet rs, int rowNum) throws SQLException {
    UUID coverId = rs.getObject("cover_id", UUID.class);
    CoverImage cover =
        coverId == null
            ? null
            : new CoverImage(
                coverId, rs.getString("storage_key"), rs.getInt("width"), rs.getInt("height"));
    return new AdminRoute(
        rs.getObject("id", UUID.class),
        rs.getInt("position"),
        rs.getObject("origin_place_id", UUID.class),
        rs.getObject("destination_place_id", UUID.class),
        rs.getInt("distance_km"),
        rs.getInt("duration_minutes"),
        List.of(),
        rs.getBoolean("is_visible"),
        List.of(),
        cover,
        Map.of(),
        rs.getLong("version"),
        rs.getObject("updated_at", OffsetDateTime.class).toInstant());
  }

  private List<RoutePrice> pricesOf(UUID route) {
    return jdbc.sql(
            """
            SELECT p.vehicle_type, p.price_vnd
            FROM app.route_prices p
            JOIN app.vehicle_types v ON v.code = p.vehicle_type
            WHERE p.route_id = :route
            ORDER BY v.position
            """)
        .param("route", route)
        .query((rs, rowNum) -> new RoutePrice(rs.getString("vehicle_type"), rs.getInt("price_vnd")))
        .list();
  }

  private List<UUID> stopsOf(UUID route) {
    return jdbc.sql(
            "SELECT place_id FROM app.route_stops WHERE route_id = :route ORDER BY position")
        .param("route", route)
        .query(UUID.class)
        .list();
  }

  private Map<String, AdminRouteTranslation> translationsOf(UUID route) {
    Map<String, AdminRouteTranslation> translations = new LinkedHashMap<>();
    jdbc.sql(
            """
            SELECT l.code AS locale, coalesce(t.status, 'DRAFT') AS status, t.published_at,
                   t.slug, t.name, t.seo_title, t.seo_description, t.intro, t.included,
                   t.excluded
            FROM app.locales l
            LEFT JOIN app.route_translations t ON t.route_id = :route AND t.locale = l.code
            ORDER BY l.position
            """)
        .param("route", route)
        .query(
            (ResultSet rs) -> {
              OffsetDateTime publishedAt = rs.getObject("published_at", OffsetDateTime.class);
              translations.put(
                  rs.getString("locale"),
                  new AdminRouteTranslation(
                      rs.getString("status"),
                      rs.getString("slug"),
                      rs.getString("name"),
                      rs.getString("seo_title"),
                      rs.getString("seo_description"),
                      rs.getString("intro"),
                      texts(rs.getArray("included")),
                      texts(rs.getArray("excluded")),
                      publishedAt == null ? null : publishedAt.toInstant()));
            });
    return translations;
  }

  /** Mảng {@code TEXT[]} của Postgres; {@code null} khi ngôn ngữ chưa có dòng. */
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

  // ---- danh sách -------------------------------------------------------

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
