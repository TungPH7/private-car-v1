package com.tungph7.learnpostgres.feature.place.repository;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import com.tungph7.learnpostgres.feature.place.dto.AdminPlace;
import com.tungph7.learnpostgres.feature.place.dto.AdminPlace.PlaceImage;
import com.tungph7.learnpostgres.feature.place.dto.AdminPlaceListResponse.AdminPlaceListItem;
import com.tungph7.learnpostgres.feature.place.dto.AirportPickupInput;
import com.tungph7.learnpostgres.feature.place.dto.PlaceTranslationInput;
import com.tungph7.learnpostgres.feature.place.dto.RouteRef;
import com.tungph7.learnpostgres.feature.place.dto.TourRef;

/**
 * Đọc địa điểm cho admin bằng SQL, không nạp entity (API Contract "Địa điểm của admin" của plan
 * PCAR-52), như {@code AdminRouteQueryRepository}. Trong transaction của một lần lưu, nó đọc cái
 * transaction đó vừa ghi, sau khi entity đã flush.
 *
 * <p>Một địa điểm được một tuyến dùng khi nó là điểm đi, điểm đến hay một điểm dừng của tuyến đó,
 * và được một tour dùng khi nó là thành phố xuất phát hay một dòng lịch trình của tour đó (API
 * Contract "Địa điểm của admin, phần thêm" của plan PCAR-104).
 */
@Repository
public class PlaceQueryRepository {

  /** Tên thay cho ngôn ngữ chưa có bản dịch, ở danh sách và ở tuyến dùng địa điểm. */
  private static final String ENGLISH = "en";

  private final JdbcClient jdbc;

  public PlaceQueryRepository(JdbcClient jdbc) {
    this.jdbc = jdbc;
  }

  /** Mã của {@code app.locales}, theo {@code position}. */
  public List<String> locales() {
    return jdbc.sql("SELECT code FROM app.locales ORDER BY position").query(String.class).list();
  }

  /**
   * Mọi địa điểm theo thứ tự tạo, mỗi địa điểm với tên ở cả 6 ngôn ngữ, số tuyến và số tour dùng
   * nó. Admin xếp lại theo tên ở ngôn ngữ giao diện.
   */
  public List<AdminPlaceListItem> list() {
    Map<UUID, Map<String, String>> names = new LinkedHashMap<>();
    jdbc.sql(
            """
            SELECT p.id AS place_id, l.code AS locale, coalesce(t.name, e.name, '') AS name
            FROM app.places p
            CROSS JOIN app.locales l
            LEFT JOIN app.place_translations t ON t.place_id = p.id AND t.locale = l.code
            LEFT JOIN app.place_translations e ON e.place_id = p.id AND e.locale = :english
            ORDER BY p.id, l.position
            """)
        .param("english", ENGLISH)
        .query(
            (ResultSet rs) -> {
              names
                  .computeIfAbsent(
                      rs.getObject("place_id", UUID.class), id -> new LinkedHashMap<>())
                  .put(rs.getString("locale"), rs.getString("name"));
            });
    return jdbc.sql(
            """
            SELECT p.id, p.is_airport, count(DISTINCT u.route_id) AS route_count,
                   count(DISTINCT u.tour_id) AS tour_count
            FROM app.places p
            LEFT JOIN (
                SELECT id AS route_id, NULL::uuid AS tour_id, origin_place_id AS place_id
                FROM app.routes
                UNION ALL
                SELECT id, NULL, destination_place_id FROM app.routes
                UNION ALL
                SELECT route_id, NULL, place_id FROM app.route_stops
                UNION ALL
                SELECT NULL, id, start_place_id FROM app.tours
                UNION ALL
                SELECT NULL, tour_id, place_id FROM app.tour_itinerary_items
            ) u ON u.place_id = p.id
            GROUP BY p.id, p.is_airport
            ORDER BY p.id
            """)
        .query(
            (rs, rowNum) -> {
              UUID id = rs.getObject("id", UUID.class);
              return new AdminPlaceListItem(
                  id,
                  names.getOrDefault(id, Map.of()),
                  rs.getBoolean("is_airport"),
                  rs.getInt("route_count"),
                  rs.getInt("tour_count"));
            })
        .list();
  }

  /**
   * Địa điểm {@code id} như form sửa đọc.
   *
   * <p>Bản dịch của cả 6 ngôn ngữ, theo {@code position}. Ngôn ngữ chưa có dòng, điều chỉ xảy ra
   * khi dữ liệu được ghi thẳng bằng SQL vì api đòi đủ 6, có tên trống, để form đòi nhập tên.
   */
  public Optional<AdminPlace> find(UUID id) {
    Optional<PlaceRow> row =
        jdbc.sql(
                """
                SELECT p.id, p.is_airport, p.version, p.updated_at,
                       i.id AS image_id, i.storage_key, i.width, i.height
                FROM app.places p
                LEFT JOIN app.images i ON i.id = p.image_id
                WHERE p.id = :id
                """)
            .param("id", id)
            .query(PlaceQueryRepository::placeRow)
            .optional();
    return row.map(
        place ->
            new AdminPlace(
                place.id(),
                place.airport(),
                place.image(),
                translations(id),
                usedByRoutes(id),
                usedByTours(id),
                place.version(),
                place.updatedAt().toInstant()));
  }

  private Map<String, PlaceTranslationInput> translations(UUID place) {
    Map<String, PlaceTranslationInput> translations = new LinkedHashMap<>();
    jdbc.sql(
            """
            SELECT l.code AS locale, coalesce(t.name, '') AS name, t.description,
                   t.pickup_where, t.pickup_wait, t.pickup_late
            FROM app.locales l
            LEFT JOIN app.place_translations t ON t.place_id = :place AND t.locale = l.code
            ORDER BY l.position
            """)
        .param("place", place)
        .query(
            (ResultSet rs) -> {
              String where = rs.getString("pickup_where");
              AirportPickupInput pickup =
                  where == null
                      ? null
                      : new AirportPickupInput(
                          where, rs.getString("pickup_wait"), rs.getString("pickup_late"));
              translations.put(
                  rs.getString("locale"),
                  new PlaceTranslationInput(
                      rs.getString("name"), rs.getString("description"), pickup));
            });
    return translations;
  }

  /**
   * Tuyến dùng địa điểm, theo {@code position}, tức thứ tự trên web, với tên điểm đi và điểm đến ở
   * cả 6 ngôn ngữ: tên của ngôn ngữ đó, hay tên tiếng Anh khi chưa có bản dịch đó.
   */
  public List<RouteRef> usedByRoutes(UUID place) {
    Map<UUID, RouteNames> routes = new LinkedHashMap<>();
    jdbc.sql(
            """
            SELECT r.id AS route_id, l.code AS locale,
                   coalesce(ol.name, oe.name, '') AS origin_name,
                   coalesce(dl.name, de.name, '') AS destination_name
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
            WHERE r.origin_place_id = :place
               OR r.destination_place_id = :place
               OR EXISTS (SELECT 1 FROM app.route_stops s
                          WHERE s.route_id = r.id AND s.place_id = :place)
            ORDER BY r.position, l.position
            """)
        .param("place", place)
        .param("english", ENGLISH)
        .query(
            (ResultSet rs) -> {
              RouteNames route =
                  routes.computeIfAbsent(
                      rs.getObject("route_id", UUID.class),
                      id -> new RouteNames(new LinkedHashMap<>(), new LinkedHashMap<>()));
              String locale = rs.getString("locale");
              route.origin().put(locale, rs.getString("origin_name"));
              route.destination().put(locale, rs.getString("destination_name"));
            });
    List<RouteRef> refs = new ArrayList<>();
    routes.forEach((id, names) -> refs.add(new RouteRef(id, names.origin(), names.destination())));
    return refs;
  }

  /**
   * Tour dùng địa điểm, kể cả tour Ẩn, theo {@code position}, tức thứ tự trên web, mỗi tour một
   * lần, với tên ở cả 6 ngôn ngữ, kể cả của bản Nháp; {@code null} ở ngôn ngữ chưa có tên.
   *
   * <p>UNION thay cho OR: mỗi nhánh dùng index của nó, {@code tours (start_place_id)} và {@code
   * tour_itinerary_items (place_id)}.
   */
  public List<TourRef> usedByTours(UUID place) {
    Map<UUID, Map<String, String>> tours = new LinkedHashMap<>();
    jdbc.sql(
            """
            SELECT t.id AS tour_id, l.code AS locale, n.name
            FROM app.tours t
            CROSS JOIN app.locales l
            LEFT JOIN app.tour_translations n ON n.tour_id = t.id AND n.locale = l.code
            WHERE t.id IN (SELECT id FROM app.tours WHERE start_place_id = :place
                           UNION
                           SELECT tour_id FROM app.tour_itinerary_items WHERE place_id = :place)
            ORDER BY t.position, l.position
            """)
        .param("place", place)
        .query(
            (ResultSet rs) -> {
              tours
                  .computeIfAbsent(rs.getObject("tour_id", UUID.class), id -> new LinkedHashMap<>())
                  .put(rs.getString("locale"), rs.getString("name"));
            });
    List<TourRef> refs = new ArrayList<>();
    tours.forEach((id, names) -> refs.add(new TourRef(id, names)));
    return refs;
  }

  private static PlaceRow placeRow(ResultSet rs, int rowNum) throws SQLException {
    UUID imageId = rs.getObject("image_id", UUID.class);
    PlaceImage image =
        imageId == null
            ? null
            : new PlaceImage(
                imageId, rs.getString("storage_key"), rs.getInt("width"), rs.getInt("height"));
    return new PlaceRow(
        rs.getObject("id", UUID.class),
        rs.getBoolean("is_airport"),
        image,
        rs.getLong("version"),
        rs.getObject("updated_at", OffsetDateTime.class));
  }

  /** Một dòng của {@code app.places} với ảnh của nó, trước khi có bản dịch, tuyến và tour. */
  private record PlaceRow(
      UUID id, boolean airport, PlaceImage image, long version, OffsetDateTime updatedAt) {}

  /** Tên điểm đi và điểm đến của một tuyến, theo ngôn ngữ. */
  private record RouteNames(Map<String, String> origin, Map<String, String> destination) {}
}
