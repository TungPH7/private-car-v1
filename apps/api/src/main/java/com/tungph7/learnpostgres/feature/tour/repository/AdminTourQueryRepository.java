package com.tungph7.learnpostgres.feature.tour.repository;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import com.tungph7.learnpostgres.feature.route.dto.AdminRoute.AdminRouteTranslation;
import com.tungph7.learnpostgres.feature.route.dto.AdminRoute.CoverImage;
import com.tungph7.learnpostgres.feature.route.dto.PublicRouteListResponse.ImageRef;
import com.tungph7.learnpostgres.feature.route.dto.PublicRouteListResponse.RoutePrice;
import com.tungph7.learnpostgres.feature.tour.dto.AdminTour;
import com.tungph7.learnpostgres.feature.tour.dto.AdminTourListResponse.AdminTourListItem;
import com.tungph7.learnpostgres.feature.tour.dto.ItineraryItemInput;

/**
 * Danh sách, thứ tự và một tour cho admin (V23), bằng SQL, không nạp entity (API Contract "Tour của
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

  // ---- một tour, thêm và sửa -------------------------------------------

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
  public Set<UUID> lockPlaces(Set<UUID> ids) {
    if (ids.isEmpty()) {
      return Set.of();
    }
    return Set.copyOf(
        jdbc.sql("SELECT id FROM app.places WHERE id IN (:ids) FOR KEY SHARE")
            .param("ids", ids)
            .query(UUID.class)
            .list());
  }

  /**
   * Bản dịch, của mọi tour, đang giữ một trong các slug ở cùng ngôn ngữ, kể cả bản Nháp: UNIQUE
   * {@code (locale, slug)} của V23 chặn cả chúng. Theo {@code position} của ngôn ngữ.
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
            SELECT t.locale, t.slug, t.tour_id
            FROM app.tour_translations t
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
                    rs.getObject("tour_id", UUID.class)))
        .list();
  }

  /**
   * Một bản dịch đang giữ một slug.
   *
   * @param tourId tour của bản dịch đó
   */
  public record SlugHolder(String locale, String slug, UUID tourId) {}

  /**
   * {@code position} của tour mới: sau tour cuối.
   *
   * <p>Khóa advisory tới hết transaction trước khi đọc, trong một câu lệnh riêng: hai lần thêm tour
   * cùng lúc chạy lần lượt, và lần sau đọc {@code max} sau khi lần trước đã commit, nên hai tour
   * không cùng chỗ ({@code tours_position_unique}). Đổi thứ tự không cần khóa này: nó đặt {@code
   * position} 1 tới n cho n tour đã commit, luôn nhỏ hơn {@code max + 1}.
   */
  public int nextPosition() {
    jdbc.sql("SELECT 1 FROM pg_advisory_xact_lock('app.tours'::regclass::oid::bigint)")
        .query(Integer.class)
        .single();
    return jdbc.sql("SELECT coalesce(max(position), 0) + 1 FROM app.tours")
        .query(Integer.class)
        .single();
  }

  /**
   * Tour {@code id} như form sửa đọc, kể cả khi Ẩn, với bản dịch của cả 6 ngôn ngữ theo {@code
   * position}: ngôn ngữ chưa có dòng là bản Nháp trống. Trong transaction của một lần lưu, nó đọc
   * cái transaction đó vừa ghi, sau khi entity đã flush.
   */
  public Optional<AdminTour> find(UUID id) {
    return jdbc.sql(
            """
            SELECT t.id, t.position, t.start_place_id, t.duration_minutes, t.is_visible, t.version,
                   t.updated_at, i.id AS cover_id, i.storage_key, i.width, i.height
            FROM app.tours t
            LEFT JOIN app.images i ON i.id = t.cover_image_id
            WHERE t.id = :id
            """)
        .param("id", id)
        .query(this::adminTour)
        .optional();
  }

  private AdminTour adminTour(ResultSet rs, int rowNum) throws SQLException {
    UUID id = rs.getObject("id", UUID.class);
    UUID coverId = rs.getObject("cover_id", UUID.class);
    return new AdminTour(
        id,
        rs.getInt("position"),
        rs.getObject("start_place_id", UUID.class),
        rs.getInt("duration_minutes"),
        pricesOf(id),
        rs.getBoolean("is_visible"),
        coverId == null
            ? null
            : new CoverImage(
                coverId, rs.getString("storage_key"), rs.getInt("width"), rs.getInt("height")),
        itineraryOf(id),
        translationsOf(id),
        rs.getLong("version"),
        rs.getObject("updated_at", OffsetDateTime.class).toInstant());
  }

  private List<RoutePrice> pricesOf(UUID tour) {
    return jdbc.sql(
            """
            SELECT p.vehicle_type, p.price_vnd
            FROM app.tour_prices p
            JOIN app.vehicle_types v ON v.code = p.vehicle_type
            WHERE p.tour_id = :tour
            ORDER BY v.position
            """)
        .param("tour", tour)
        .query((rs, rowNum) -> new RoutePrice(rs.getString("vehicle_type"), rs.getInt("price_vnd")))
        .list();
  }

  /** Lịch trình của tour theo thứ tự; chữ của dòng tự do theo {@code position} của ngôn ngữ. */
  private List<ItineraryItemInput> itineraryOf(UUID tour) {
    Map<UUID, Map<String, String>> texts = new HashMap<>();
    jdbc.sql(
            """
            SELECT x.item_id, x.locale, x.text
            FROM app.tour_itinerary_texts x
            JOIN app.tour_itinerary_items i ON i.id = x.item_id
            JOIN app.locales l ON l.code = x.locale
            WHERE i.tour_id = :tour
            ORDER BY l.position
            """)
        .param("tour", tour)
        .query(
            (ResultSet rs) -> {
              texts
                  .computeIfAbsent(
                      rs.getObject("item_id", UUID.class), item -> new LinkedHashMap<>())
                  .put(rs.getString("locale"), rs.getString("text"));
            });
    return jdbc.sql(
            """
            SELECT id, kind, to_char(time_of_day, 'HH24:MI') AS time, place_id
            FROM app.tour_itinerary_items
            WHERE tour_id = :tour
            ORDER BY position
            """)
        .param("tour", tour)
        .query(
            (rs, rowNum) ->
                new ItineraryItemInput(
                    rs.getString("kind"),
                    rs.getString("time"),
                    rs.getObject("place_id", UUID.class),
                    texts.get(rs.getObject("id", UUID.class))))
        .list();
  }

  private Map<String, AdminRouteTranslation> translationsOf(UUID tour) {
    Map<String, AdminRouteTranslation> translations = new LinkedHashMap<>();
    jdbc.sql(
            """
            SELECT l.code AS locale, coalesce(t.status, 'DRAFT') AS status, t.published_at,
                   t.slug, t.name, t.seo_title, t.seo_description, t.intro,
                   coalesce(t.included, '{}') AS included, coalesce(t.excluded, '{}') AS excluded
            FROM app.locales l
            LEFT JOIN app.tour_translations t ON t.tour_id = :tour AND t.locale = l.code
            ORDER BY l.position
            """)
        .param("tour", tour)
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
                      List.of((String[]) rs.getArray("included").getArray()),
                      List.of((String[]) rs.getArray("excluded").getArray()),
                      publishedAt == null ? null : publishedAt.toInstant()));
            });
    return translations;
  }

  // ---- danh sách -------------------------------------------------------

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
