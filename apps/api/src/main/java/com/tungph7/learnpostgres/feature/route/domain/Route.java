package com.tungph7.learnpostgres.feature.route.domain;

import java.time.Instant;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;

import jakarta.persistence.CollectionTable;
import jakarta.persistence.Column;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Entity;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.MapKeyColumn;
import jakarta.persistence.OrderColumn;
import jakarta.persistence.Table;

import org.hibernate.annotations.ListIndexBase;

import com.tungph7.learnpostgres.common.domain.BaseEntity;

/**
 * Tuyến xe (V22; mục "Code của api" của plan PCAR-52).
 *
 * <p>Giá, điểm dừng và bản dịch là {@code @ElementCollection} của entity, nên một lần lưu ghi tuyến
 * với mọi thứ của nó trong một transaction (NFR17), và đổi một giá, một điểm dừng hay một bản dịch
 * cũng tăng {@code version} của tuyến (NFR10): form mở từ trước nhận 409 thay vì xóa mất chữ vừa
 * lưu ở tab khác. {@link #apply} chỉ đụng tới phần khác nội dung đang lưu, nên Hibernate chỉ ghi
 * dòng đổi.
 *
 * <p>Ảnh bìa là id của dòng {@code app.images}, không là quan hệ: gắn và thôi dùng ảnh đi qua
 * {@code ImageService}, trong cùng transaction. Thứ tự trên web ({@code position}) do việc thêm
 * tuyến và việc đổi thứ tự đặt, không do form.
 */
@Entity
@Table(name = "routes", schema = "app")
public class Route extends BaseEntity {

  @Column(name = "origin_place_id", nullable = false)
  private UUID originPlaceId;

  @Column(name = "destination_place_id", nullable = false)
  private UUID destinationPlaceId;

  @Column(name = "distance_km", nullable = false)
  private int distanceKm;

  @Column(name = "duration_minutes", nullable = false)
  private int durationMinutes;

  @Column(name = "is_visible", nullable = false)
  private boolean visible;

  @Column(name = "position", nullable = false)
  private int position;

  @Column(name = "cover_image_id")
  private UUID coverImageId;

  @ElementCollection
  @CollectionTable(
      name = "route_prices",
      schema = "app",
      joinColumns = @JoinColumn(name = "route_id"))
  @MapKeyColumn(name = "vehicle_type", length = 16)
  @Column(name = "price_vnd", nullable = false)
  private Map<String, Integer> prices = new HashMap<>();

  @ElementCollection
  @CollectionTable(
      name = "route_stops",
      schema = "app",
      joinColumns = @JoinColumn(name = "route_id"))
  @OrderColumn(name = "position")
  @ListIndexBase(1)
  @Column(name = "place_id", nullable = false)
  private List<UUID> stopPlaceIds = new ArrayList<>();

  @ElementCollection
  @CollectionTable(
      name = "route_translations",
      schema = "app",
      joinColumns = @JoinColumn(name = "route_id"))
  @MapKeyColumn(name = "locale", length = 8)
  private Map<String, RouteTranslation> translations = new HashMap<>();

  protected Route() {
    // for JPA
  }

  /**
   * @param position thứ tự trên web: sau tuyến cuối
   * @param now lúc lưu: {@code published_at} của bản dịch Đã đăng
   */
  public Route(RouteContent content, int position, Instant now) {
    this.position = position;
    apply(content, now);
  }

  public UUID getOriginPlaceId() {
    return originPlaceId;
  }

  public UUID getDestinationPlaceId() {
    return destinationPlaceId;
  }

  public int getDistanceKm() {
    return distanceKm;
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

  public List<UUID> getStopPlaceIds() {
    return Collections.unmodifiableList(stopPlaceIds);
  }

  public Map<String, RouteTranslation> getTranslations() {
    return Collections.unmodifiableMap(translations);
  }

  /** Slug đang dùng của mỗi ngôn ngữ có slug. */
  public Map<String, String> slugs() {
    Map<String, String> slugs = new LinkedHashMap<>();
    translations.forEach(
        (locale, translation) -> {
          if (translation.getSlug() != null) {
            slugs.put(locale, translation.getSlug());
          }
        });
    return slugs;
  }

  /**
   * Slug cũ mà lần lưu {@code content} để lại, theo thứ tự ngôn ngữ của {@code content} (NFR18):
   * slug đang lưu của một bản dịch đã từng được đăng ({@code published_at} có), khi {@code content}
   * đổi nó, kể cả khi xóa nó. URL của nó có thể đã được Google lập chỉ mục, nên nó chuyển hướng tới
   * tuyến. Slug của bản chưa từng đăng chưa từng có trên web, nên không có ở đây. Gọi trước {@link
   * #apply}; tuyến không đổi.
   */
  public Map<String, String> slugsRetiredBy(RouteContent content) {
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
   * Ghi {@code content} lên tuyến. Chỉ phần khác nội dung đang lưu bị đụng tới: giá, điểm dừng và
   * bản dịch không đổi giữ nguyên, nên Hibernate không ghi lại dòng của chúng.
   *
   * <p>Bản dịch của mỗi ngôn ngữ giữ {@code published_at} của bản đang lưu (lần đầu được đăng), hay
   * lấy {@code now} khi được đăng lần đầu. Bản Nháp trống chưa từng đăng không có dòng; ngôn ngữ
   * không có trong {@code content} bị xóa.
   *
   * @param now lúc lưu
   * @return {@code true} khi lần lưu đổi gì đó
   */
  public boolean apply(RouteContent content, Instant now) {
    boolean changed = applyRoute(content);
    changed |= applyPrices(content.prices());
    changed |= applyStops(content.stopPlaceIds());
    changed |= applyTranslations(content.translations(), now);
    return changed;
  }

  private boolean applyRoute(RouteContent content) {
    boolean changed =
        !Objects.equals(originPlaceId, content.originPlaceId())
            || !Objects.equals(destinationPlaceId, content.destinationPlaceId())
            || distanceKm != content.distanceKm()
            || durationMinutes != content.durationMinutes()
            || visible != content.visible()
            || !Objects.equals(coverImageId, content.coverImageId());
    originPlaceId = content.originPlaceId();
    destinationPlaceId = content.destinationPlaceId();
    distanceKm = content.distanceKm();
    durationMinutes = content.durationMinutes();
    visible = content.visible();
    coverImageId = content.coverImageId();
    return changed;
  }

  private boolean applyPrices(Map<String, Integer> sent) {
    if (prices.equals(sent)) {
      return false;
    }
    for (String vehicleType : List.copyOf(prices.keySet())) {
      if (!sent.containsKey(vehicleType)) {
        prices.remove(vehicleType);
      }
    }
    sent.forEach(
        (vehicleType, vnd) -> {
          if (!vnd.equals(prices.get(vehicleType))) {
            prices.put(vehicleType, vnd);
          }
        });
    return true;
  }

  private boolean applyStops(List<UUID> sent) {
    if (stopPlaceIds.equals(sent)) {
      return false;
    }
    stopPlaceIds.clear();
    stopPlaceIds.addAll(sent);
    return true;
  }

  /**
   * Chỉ gọi {@code remove} cho khóa có thật và {@code put} cho giá trị khác: một lời gọi ghi trên
   * map của Hibernate đánh dấu nó đã đổi, kể cả khi không đổi gì, và làm tăng {@code version}.
   */
  private boolean applyTranslations(Map<String, RouteContent.Translation> sent, Instant now) {
    boolean changed = false;
    for (String locale : List.copyOf(translations.keySet())) {
      if (!sent.containsKey(locale)) {
        translations.remove(locale);
        changed = true;
      }
    }
    for (Map.Entry<String, RouteContent.Translation> entry : sent.entrySet()) {
      String locale = entry.getKey();
      RouteTranslation previous = translations.get(locale);
      RouteTranslation next = RouteTranslation.after(previous, entry.getValue(), now);
      if (next.isBlank()) {
        if (previous != null) {
          translations.remove(locale);
          changed = true;
        }
      } else if (!next.equals(previous)) {
        translations.put(locale, next);
        changed = true;
      }
    }
    return changed;
  }
}
