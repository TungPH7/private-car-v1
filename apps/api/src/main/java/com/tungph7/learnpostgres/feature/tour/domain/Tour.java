package com.tungph7.learnpostgres.feature.tour.domain;

import java.time.Instant;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import jakarta.persistence.CascadeType;
import jakarta.persistence.CollectionTable;
import jakarta.persistence.Column;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Entity;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.MapKeyColumn;
import jakarta.persistence.OneToMany;
import jakarta.persistence.OrderBy;
import jakarta.persistence.Table;

import com.tungph7.learnpostgres.common.domain.BaseEntity;
import com.tungph7.learnpostgres.feature.route.domain.RouteTranslation;
import com.tungph7.learnpostgres.feature.tour.domain.TourContent.ItineraryLine;

/**
 * Tour trong ngày (V23, ADR-0009; mục "Code của api" của plan PCAR-104).
 *
 * <p>Giá, bản dịch và lịch trình thuộc về entity, nên một lần lưu ghi tour với mọi thứ của nó trong
 * một transaction (NFR15). Bản dịch dùng {@link RouteTranslation}: {@code app.tour_translations} có
 * cùng cột và cùng luật {@code published_at} với bảng của tuyến.
 *
 * <p>Ảnh bìa là id của dòng {@code app.images}, không là quan hệ: gắn và thôi dùng ảnh đi qua
 * {@code ImageService}, trong cùng transaction. Thứ tự trên web ({@code position}) do việc thêm
 * tour và việc đổi thứ tự đặt, không do form.
 */
@Entity
@Table(name = "tours", schema = "app")
public class Tour extends BaseEntity {

  @Column(name = "start_place_id", nullable = false)
  private UUID startPlaceId;

  @Column(name = "duration_minutes", nullable = false)
  private int durationMinutes;

  @Column(name = "is_visible", nullable = false)
  private boolean visible;

  /** Chỉ ghi lúc thêm: đổi thứ tự ghi cột này bằng SQL, và một lần lưu không được ghi đè nó. */
  @Column(name = "position", nullable = false, updatable = false)
  private int position;

  @Column(name = "cover_image_id")
  private UUID coverImageId;

  @ElementCollection
  @CollectionTable(
      name = "tour_prices",
      schema = "app",
      joinColumns = @JoinColumn(name = "tour_id"))
  @MapKeyColumn(name = "vehicle_type", length = 16)
  @Column(name = "price_vnd", nullable = false)
  private Map<String, Integer> prices = new HashMap<>();

  @ElementCollection
  @CollectionTable(
      name = "tour_translations",
      schema = "app",
      joinColumns = @JoinColumn(name = "tour_id"))
  @MapKeyColumn(name = "locale", length = 8)
  private Map<String, RouteTranslation> translations = new HashMap<>();

  /**
   * Tour giữ khóa ngoại của dòng, nên thay lịch trình cũng là đổi tour: {@code updated_by} là tài
   * khoản vừa lưu, kể cả khi chỉ lịch trình đổi.
   */
  @OneToMany(cascade = CascadeType.ALL, orphanRemoval = true)
  @JoinColumn(name = "tour_id", nullable = false, updatable = false)
  @OrderBy("position")
  private List<TourItineraryItem> itinerary = new ArrayList<>();

  protected Tour() {
    // for JPA
  }

  /**
   * @param position thứ tự trên web: sau tour cuối
   * @param now lúc lưu: {@code published_at} của bản dịch Đã đăng
   */
  public Tour(TourContent content, int position, Instant now) {
    this.position = position;
    apply(content, now);
  }

  public UUID getStartPlaceId() {
    return startPlaceId;
  }

  public int getDurationMinutes() {
    return durationMinutes;
  }

  public boolean isVisible() {
    return visible;
  }

  public int getPosition() {
    return position;
  }

  public UUID getCoverImageId() {
    return coverImageId;
  }

  public Map<String, Integer> getPrices() {
    return Collections.unmodifiableMap(prices);
  }

  public Map<String, RouteTranslation> getTranslations() {
    return Collections.unmodifiableMap(translations);
  }

  public List<TourItineraryItem> getItinerary() {
    return Collections.unmodifiableList(itinerary);
  }

  /**
   * Slug cũ mà lần lưu {@code content} để lại, theo ngôn ngữ (NFR16): slug đang lưu của một bản
   * dịch đã từng được đăng, khi {@code content} đổi hay xóa nó. URL của nó có thể đã được Google
   * lập chỉ mục, nên nó chuyển hướng tới tour. Gọi trước {@link #apply}; tour không đổi.
   */
  public Map<String, String> slugsRetiredBy(TourContent content) {
    Map<String, String> retired = new LinkedHashMap<>();
    content
        .translations()
        .forEach(
            (locale, next) -> {
              RouteTranslation saved = translations.get(locale);
              if (saved != null
                  && saved.getPublishedAt() != null
                  && saved.getSlug() != null
                  && !saved.getSlug().equals(next.slug())) {
                retired.put(locale, saved.getSlug());
              }
            });
    return retired;
  }

  /**
   * Ghi {@code content} lên tour. Lịch trình bị thay cả bằng dòng mới, kể cả khi không đổi (mục
   * "Code của api" của plan). Mỗi bản dịch giữ {@code published_at} của bản đang lưu, hay lấy
   * {@code now} khi được đăng lần đầu; bản Nháp trống chưa từng đăng không có dòng.
   *
   * @param now lúc lưu
   */
  public void apply(TourContent content, Instant now) {
    startPlaceId = content.startPlaceId();
    durationMinutes = content.durationMinutes();
    visible = content.visible();
    coverImageId = content.coverImageId();
    prices.keySet().retainAll(content.prices().keySet());
    prices.putAll(content.prices());
    content
        .translations()
        .forEach(
            (locale, text) -> {
              RouteTranslation next = RouteTranslation.after(translations.get(locale), text, now);
              if (next.isBlank()) {
                translations.remove(locale);
              } else {
                translations.put(locale, next);
              }
            });
    itinerary.clear();
    for (ItineraryLine line : content.itinerary()) {
      itinerary.add(new TourItineraryItem(itinerary.size() + 1, line));
    }
  }
}
