package com.tungph7.learnpostgres.feature.tour.repository;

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

import com.tungph7.learnpostgres.feature.route.dto.PublicRouteListResponse.ImageRef;
import com.tungph7.learnpostgres.feature.route.dto.PublicRouteListResponse.RoutePrice;
import com.tungph7.learnpostgres.feature.tour.dto.AdminTourListResponse.AdminTourListItem;

/**
 * Danh sách tour cho admin (V23), bằng SQL, không nạp entity (API Contract "Tour của admin" của
 * plan PCAR-104), theo mẫu {@code AdminRouteQueryRepository}. Khác {@link
 * PublicTourQueryRepository}: gồm tour Ẩn, tour chưa có giá và bản Nháp, vì admin cần thấy mọi
 * tour.
 */
@Repository
public class AdminTourQueryRepository {

  /** Tên địa điểm thay cho ngôn ngữ chưa có bản dịch. */
  private static final String ENGLISH = "en";

  private final JdbcClient jdbc;

  public AdminTourQueryRepository(JdbcClient jdbc) {
    this.jdbc = jdbc;
  }

  /** Mọi tour theo {@code position}, mỗi tour với tên của nó ở cả 6 ngôn ngữ. */
  public List<AdminTourListItem> toursByPosition() {
    List<TourRow> rows =
        jdbc.sql(
                """
                SELECT r.id, r.position, r.duration_minutes, r.is_visible,
                       i.storage_key AS cover_key, i.width AS cover_width, i.height AS cover_height
                FROM app.tours r
                LEFT JOIN app.images i ON i.id = r.cover_image_id
                ORDER BY r.position
                """)
            .query(AdminTourQueryRepository::tourRow)
            .list();
    if (rows.isEmpty()) {
      return List.of();
    }
    Map<UUID, TourTexts> texts = texts();
    Map<UUID, List<RoutePrice>> prices = prices();
    return rows.stream()
        .map(
            row -> {
              TourTexts tour = texts.getOrDefault(row.id(), TourTexts.EMPTY);
              return new AdminTourListItem(
                  row.id(),
                  row.position(),
                  tour.names(),
                  tour.startPlace(),
                  row.durationMinutes(),
                  prices.getOrDefault(row.id(), List.of()),
                  row.isVisible(),
                  tour.publishedLocales(),
                  row.coverImage());
            })
        .toList();
  }

  /**
   * Tên tour, tên thành phố xuất phát và các bản Đã đăng của mọi tour, theo {@code position} của
   * {@code app.locales}. Tên tour là {@code null} ở ngôn ngữ chưa có tên; tên thành phố là tên
   * tiếng Anh ở ngôn ngữ chưa có bản dịch.
   */
  private Map<UUID, TourTexts> texts() {
    Map<UUID, TourTexts> texts = new HashMap<>();
    jdbc.sql(
            """
            SELECT r.id AS tour_id, l.code AS locale, t.name,
                   coalesce(t.status = 'PUBLISHED', false) AS published,
                   coalesce(sl.name, se.name) AS start_name
            FROM app.tours r
            CROSS JOIN app.locales l
            LEFT JOIN app.tour_translations t ON t.tour_id = r.id AND t.locale = l.code
            LEFT JOIN app.place_translations sl
                   ON sl.place_id = r.start_place_id AND sl.locale = l.code
            LEFT JOIN app.place_translations se
                   ON se.place_id = r.start_place_id AND se.locale = :english
            ORDER BY l.position
            """)
        .param("english", ENGLISH)
        .query(
            (ResultSet rs) -> {
              TourTexts tour =
                  texts.computeIfAbsent(
                      rs.getObject("tour_id", UUID.class),
                      id ->
                          new TourTexts(
                              new LinkedHashMap<>(), new LinkedHashMap<>(), new ArrayList<>()));
              String locale = rs.getString("locale");
              tour.names().put(locale, rs.getString("name"));
              tour.startPlace().put(locale, rs.getString("start_name"));
              if (rs.getBoolean("published")) {
                tour.publishedLocales().add(locale);
              }
            });
    return texts;
  }

  /** Giá của mọi tour, theo {@code position} của loại xe. */
  private Map<UUID, List<RoutePrice>> prices() {
    Map<UUID, List<RoutePrice>> prices = new HashMap<>();
    jdbc.sql(
            """
            SELECT p.tour_id, p.vehicle_type, p.price_vnd
            FROM app.tour_prices p
            JOIN app.vehicle_types v ON v.code = p.vehicle_type
            ORDER BY v.position
            """)
        .query(
            (ResultSet rs) -> {
              prices
                  .computeIfAbsent(rs.getObject("tour_id", UUID.class), id -> new ArrayList<>())
                  .add(new RoutePrice(rs.getString("vehicle_type"), rs.getInt("price_vnd")));
            });
    return prices;
  }

  private static TourRow tourRow(ResultSet rs, int rowNum) throws SQLException {
    String coverKey = rs.getString("cover_key");
    ImageRef cover =
        coverKey == null
            ? null
            : new ImageRef(coverKey, rs.getInt("cover_width"), rs.getInt("cover_height"));
    return new TourRow(
        rs.getObject("id", UUID.class),
        rs.getInt("position"),
        rs.getInt("duration_minutes"),
        rs.getBoolean("is_visible"),
        cover);
  }

  /** Một dòng của truy vấn tour, trước khi có tên, giá và bản Đã đăng. */
  private record TourRow(
      UUID id, int position, int durationMinutes, boolean isVisible, ImageRef coverImage) {}

  /** Chữ của một tour theo ngôn ngữ, và ngôn ngữ có bản Đã đăng. */
  private record TourTexts(
      Map<String, String> names, Map<String, String> startPlace, List<String> publishedLocales) {
    static final TourTexts EMPTY = new TourTexts(Map.of(), Map.of(), List.of());
  }
}
