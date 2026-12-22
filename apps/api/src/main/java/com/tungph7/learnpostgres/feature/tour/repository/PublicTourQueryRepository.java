package com.tungph7.learnpostgres.feature.tour.repository;

import java.sql.Array;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.LocalTime;
import java.time.format.DateTimeFormatter;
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
import com.tungph7.learnpostgres.feature.route.dto.PublicRouteListResponse.RoutePrice;
import com.tungph7.learnpostgres.feature.tour.dto.PublicTourDetailResponse.ItineraryItem;
import com.tungph7.learnpostgres.feature.tour.dto.PublicTourDetailResponse.ItineraryPlace;
import com.tungph7.learnpostgres.feature.tour.dto.PublicTourDetailResponse.PlaceItem;
import com.tungph7.learnpostgres.feature.tour.dto.PublicTourDetailResponse.TextItem;
import com.tungph7.learnpostgres.feature.tour.dto.PublicTourDetailResponse.TourDetail;
import com.tungph7.learnpostgres.feature.tour.dto.PublicTourListResponse.PlaceName;
import com.tungph7.learnpostgres.feature.tour.dto.PublicTourListResponse.TourSummary;

/**
 * Đọc công khai của tour (V23) bằng SQL, không nạp entity (mục "Code của api" của plan PCAR-104):
 * vài truy vấn có index, trả record DTO của API Contract "Tour công khai", theo mẫu {@code
 * PublicRouteQueryRepository}. Không đọc trường nào của admin: {@code version}, cột audit, bản
 * Nháp, tour Ẩn.
 *
 * <p><b>Tour hiện ở ngôn ngữ L:</b> {@code is_visible}, bản dịch L {@code PUBLISHED}, và ít nhất
 * một dòng {@code tour_prices}.
 */
@Repository
public class PublicTourQueryRepository {

  /** Tên địa điểm thay khi chưa có bản dịch ở ngôn ngữ của request; {@code nameEn} của tour. */
  private static final String ENGLISH = "en";

  /** Giờ của dòng lịch trình trong JSON, như {@code 08:00} (NFR13). */
  private static final DateTimeFormatter TIME_OF_DAY = DateTimeFormatter.ofPattern("HH:mm");

  /** Cột của {@code TourSummary}, đọc bằng {@link #tourRow}. */
  private static final String TOUR_COLUMNS =
      """
      r.id, t.slug, t.name, r.duration_minutes,
             sp.id AS start_id, coalesce(sl.name, se.name) AS start_name,
             i.storage_key AS cover_key, i.width AS cover_width, i.height AS cover_height
      """;

  /**
   * Tour hiện ở ngôn ngữ {@code :locale}, với tên thành phố xuất phát ở ngôn ngữ đó hay ở tiếng Anh
   * ({@code :english}) và ảnh bìa.
   */
  private static final String VISIBLE_TOURS =
      """
      FROM app.tours r
      JOIN app.tour_translations t ON t.tour_id = r.id AND t.locale = :locale
      JOIN app.places sp ON sp.id = r.start_place_id
      LEFT JOIN app.place_translations sl ON sl.place_id = sp.id AND sl.locale = :locale
      LEFT JOIN app.place_translations se ON se.place_id = sp.id AND se.locale = :english
      LEFT JOIN app.images i ON i.id = r.cover_image_id
      WHERE r.is_visible
        AND t.status = 'PUBLISHED'
        AND EXISTS (SELECT 1 FROM app.tour_prices p WHERE p.tour_id = r.id)
      """;

  private final JdbcClient jdbc;

  public PublicTourQueryRepository(JdbcClient jdbc) {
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

  /** Ngôn ngữ có ít nhất một tour hiện, theo {@code position} của {@code app.locales}. */
  public List<String> localesWithTours() {
    return jdbc.sql(
            """
            SELECT l.code
            FROM app.locales l
            WHERE EXISTS (
                SELECT 1
                FROM app.tour_translations t
                JOIN app.tours r ON r.id = t.tour_id
                WHERE t.locale = l.code
                  AND t.status = 'PUBLISHED'
                  AND r.is_visible
                  AND EXISTS (SELECT 1 FROM app.tour_prices p WHERE p.tour_id = r.id))
            ORDER BY l.position
            """)
        .query(String.class)
        .list();
  }

  /**
   * Tour hiện ở ngôn ngữ {@code locale}, theo {@code position} của tour. Tên thành phố xuất phát ở
   * ngôn ngữ đó, hay tên tiếng Anh khi chưa có bản dịch đó.
   */
  public List<TourSummary> visibleTours(String locale) {
    List<TourRow> rows =
        jdbc.sql("SELECT " + TOUR_COLUMNS + VISIBLE_TOURS + "ORDER BY r.position")
            .param("locale", locale)
            .param("english", ENGLISH)
            .query(PublicTourQueryRepository::tourRow)
            .list();
    if (rows.isEmpty()) {
      return List.of();
    }
    List<UUID> ids = rows.stream().map(TourRow::id).toList();
    Map<UUID, List<RoutePrice>> prices = pricesOf(ids);
    Map<UUID, List<LocalizedSlug>> alternates = alternatesOf(ids);
    return rows.stream()
        .map(
            row ->
                new TourSummary(
                    row.id(),
                    row.slug(),
                    row.name(),
                    row.startPlace(),
                    row.durationMinutes(),
                    prices.getOrDefault(row.id(), List.of()),
                    row.coverImage(),
                    alternates.getOrDefault(row.id(), List.of())))
        .toList();
  }

  /**
   * Tour mà {@code slug} chỉ tới ở ngôn ngữ {@code locale}: slug đang dùng, hay slug cũ của bản đã
   * đăng (NFR16). Slug đang dùng thắng slug cũ cùng chữ. Tour có thể không hiện: {@link
   * #visibleTour} kiểm.
   */
  public Optional<UUID> tourIdBySlug(String locale, String slug) {
    return jdbc.sql(
            """
            SELECT s.tour_id
            FROM (SELECT tour_id, 1 AS rank
                  FROM app.tour_translations
                  WHERE locale = :locale AND slug = :slug
                  UNION ALL
                  SELECT tour_id, 2 AS rank
                  FROM app.tour_slug_redirects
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
   * Tour {@code tourId} khi nó hiện ở ngôn ngữ {@code locale}, với mọi trường của trang tour.
   *
   * @return trống khi không có tour đó, tour Ẩn, bản dịch {@code locale} chưa Đã đăng, hay tour
   *     không có giá nào
   */
  public Optional<TourDetail> visibleTour(String locale, UUID tourId) {
    Optional<DetailRow> found =
        jdbc.sql(
                "SELECT "
                    + TOUR_COLUMNS
                    + """
                      , (SELECT te.name
                         FROM app.tour_translations te
                         WHERE te.tour_id = r.id
                           AND te.locale = :english
                           AND te.status = 'PUBLISHED') AS name_en,
                        t.seo_title, t.seo_description, t.intro, t.included, t.excluded
                      """
                    + VISIBLE_TOURS
                    + "AND r.id = :id")
            .param("locale", locale)
            .param("english", ENGLISH)
            .param("id", tourId)
            .query(PublicTourQueryRepository::detailRow)
            .optional();
    return found.map(
        row -> {
          TourRow tour = row.tour();
          List<UUID> ids = List.of(tour.id());
          return new TourDetail(
              tour.id(),
              tour.slug(),
              tour.name(),
              tour.startPlace(),
              tour.durationMinutes(),
              pricesOf(ids).getOrDefault(tour.id(), List.of()),
              tour.coverImage(),
              alternatesOf(ids).getOrDefault(tour.id(), List.of()),
              row.nameEn(),
              row.seoTitle(),
              row.seoDescription(),
              row.intro(),
              row.included(),
              row.excluded(),
              itineraryOf(tour.id(), locale));
        });
  }

  /**
   * Lịch trình của tour theo thứ tự của admin. Tên địa điểm ở ngôn ngữ {@code locale}, hay tên
   * tiếng Anh khi chưa có bản dịch đó; mô tả và chữ tự do chỉ ở ngôn ngữ {@code locale}, mà {@link
   * #visibleTour} đã kiểm là bản Đã đăng. Dòng chữ tự do không có chữ ở ngôn ngữ đó thì không ra:
   * api admin không cho đăng bản dịch thiếu chữ (NFR9), nhưng DB không chặn.
   */
  private List<ItineraryItem> itineraryOf(UUID tourId, String locale) {
    return jdbc.sql(
            """
            SELECT n.kind, n.time_of_day, x.text,
                   p.id AS place_id, coalesce(pl.name, pe.name) AS place_name, pl.description,
                   i.storage_key AS image_key, i.width AS image_width, i.height AS image_height
            FROM app.tour_itinerary_items n
            LEFT JOIN app.tour_itinerary_texts x ON x.item_id = n.id AND x.locale = :locale
            LEFT JOIN app.places p ON p.id = n.place_id
            LEFT JOIN app.place_translations pl ON pl.place_id = p.id AND pl.locale = :locale
            LEFT JOIN app.place_translations pe ON pe.place_id = p.id AND pe.locale = :english
            LEFT JOIN app.images i ON i.id = p.image_id
            WHERE n.tour_id = :id
              AND (n.kind = 'PLACE' OR x.text IS NOT NULL)
            ORDER BY n.position
            """)
        .param("id", tourId)
        .param("locale", locale)
        .param("english", ENGLISH)
        .query(PublicTourQueryRepository::itineraryItem)
        .list();
  }

  /** Giá của các tour, theo {@code position} của loại xe. */
  private Map<UUID, List<RoutePrice>> pricesOf(List<UUID> tourIds) {
    Map<UUID, List<RoutePrice>> prices = new HashMap<>();
    jdbc.sql(
            """
            SELECT p.tour_id, p.vehicle_type, p.price_vnd
            FROM app.tour_prices p
            JOIN app.vehicle_types v ON v.code = p.vehicle_type
            WHERE p.tour_id IN (:ids)
            ORDER BY v.position
            """)
        .param("ids", tourIds)
        .query(
            (ResultSet rs) -> {
              prices
                  .computeIfAbsent(rs.getObject("tour_id", UUID.class), id -> new ArrayList<>())
                  .add(new RoutePrice(rs.getString("vehicle_type"), rs.getInt("price_vnd")));
            });
    return prices;
  }

  /** Slug của mọi bản Đã đăng của các tour, theo {@code position} của ngôn ngữ. */
  private Map<UUID, List<LocalizedSlug>> alternatesOf(List<UUID> tourIds) {
    Map<UUID, List<LocalizedSlug>> alternates = new HashMap<>();
    jdbc.sql(
            """
            SELECT t.tour_id, t.locale, t.slug
            FROM app.tour_translations t
            JOIN app.locales l ON l.code = t.locale
            WHERE t.tour_id IN (:ids) AND t.status = 'PUBLISHED'
            ORDER BY l.position
            """)
        .param("ids", tourIds)
        .query(
            (ResultSet rs) -> {
              alternates
                  .computeIfAbsent(rs.getObject("tour_id", UUID.class), id -> new ArrayList<>())
                  .add(new LocalizedSlug(rs.getString("locale"), rs.getString("slug")));
            });
    return alternates;
  }

  private static TourRow tourRow(ResultSet rs, int rowNum) throws SQLException {
    return new TourRow(
        rs.getObject("id", UUID.class),
        rs.getString("slug"),
        rs.getString("name"),
        new PlaceName(rs.getObject("start_id", UUID.class), rs.getString("start_name")),
        rs.getInt("duration_minutes"),
        imageRef(rs, "cover"));
  }

  private static DetailRow detailRow(ResultSet rs, int rowNum) throws SQLException {
    return new DetailRow(
        tourRow(rs, rowNum),
        rs.getString("name_en"),
        rs.getString("seo_title"),
        rs.getString("seo_description"),
        rs.getString("intro"),
        texts(rs.getArray("included")),
        texts(rs.getArray("excluded")));
  }

  private static ItineraryItem itineraryItem(ResultSet rs, int rowNum) throws SQLException {
    LocalTime timeOfDay = rs.getObject("time_of_day", LocalTime.class);
    String time = timeOfDay == null ? null : TIME_OF_DAY.format(timeOfDay);
    if ("TEXT".equals(rs.getString("kind"))) {
      return new TextItem(time, rs.getString("text"));
    }
    return new PlaceItem(
        time,
        new ItineraryPlace(
            rs.getObject("place_id", UUID.class),
            rs.getString("place_name"),
            rs.getString("description"),
            imageRef(rs, "image")));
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
    try {
      return List.of((String[]) array.getArray());
    } finally {
      array.free();
    }
  }

  /** Một dòng của truy vấn tour, trước khi có giá và các bản dịch. */
  private record TourRow(
      UUID id,
      String slug,
      String name,
      PlaceName startPlace,
      int durationMinutes,
      ImageRef coverImage) {}

  /** Một dòng của truy vấn chi tiết: tour, cộng chữ của trang tour. */
  private record DetailRow(
      TourRow tour,
      String nameEn,
      String seoTitle,
      String seoDescription,
      String intro,
      List<String> included,
      List<String> excluded) {}
}
