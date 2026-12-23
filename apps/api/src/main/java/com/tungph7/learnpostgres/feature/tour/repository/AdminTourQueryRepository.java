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
 * Danh sách và thứ tự tour cho admin (V23), bằng SQL, không nạp entity (API Contract "Tour của
 * admin" của plan PCAR-104), theo mẫu {@code AdminRouteQueryRepository}. Khác {@link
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
   * Khóa mọi tour tới hết transaction, rồi đọc id của chúng theo {@code position}: hai lần đổi thứ
   * tự cùng lúc chạy lần lượt, và lần sau so với thứ tự mà lần trước đã lưu.
   *
   * <p>Hai câu lệnh: {@code ORDER BY position FOR UPDATE} xếp dòng trước khi chờ khóa, nên sau khi
   * chờ nó trả thứ tự cũ. Câu đọc riêng thấy dữ liệu đã commit (READ COMMITTED).
   */
  public List<UUID> lockTourIds() {
    jdbc.sql("SELECT id FROM app.tours ORDER BY id FOR UPDATE").query(UUID.class).list();
    return jdbc.sql("SELECT id FROM app.tours ORDER BY position").query(UUID.class).list();
  }

  /**
   * Đặt {@code position} của mỗi tour theo chỗ của nó trong {@code tourIds}, từ 1, trong một câu
   * lệnh: UNIQUE {@code DEFERRABLE INITIALLY DEFERRED} của {@code position} chỉ được kiểm lúc
   * commit, nên hai tour đổi chỗ cho nhau không vướng nhau giữa chừng. Chỉ ghi tour đổi chỗ; {@code
   * version} giữ nguyên, nên form sửa tour đang mở vẫn lưu được.
   *
   * @param tourIds mọi tour của {@link #lockTourIds()}, mỗi tour một lần, ít nhất một
   * @param updatedBy tài khoản đổi thứ tự, cho cột {@code updated_by}
   */
  public void reorder(List<UUID> tourIds, String updatedBy) {
    jdbc.sql(
            """
            UPDATE app.tours r
            SET position = o.ord, updated_by = :updatedBy
            FROM unnest(ARRAY[:ids]::uuid[]) WITH ORDINALITY AS o(id, ord)
            WHERE r.id = o.id AND r.position <> o.ord
            """)
        .param("ids", tourIds)
        .param("updatedBy", updatedBy)
        .update();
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
