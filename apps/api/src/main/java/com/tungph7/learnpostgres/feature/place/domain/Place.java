package com.tungph7.learnpostgres.feature.place.domain;

import java.util.HashMap;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;

import jakarta.persistence.CollectionTable;
import jakarta.persistence.Column;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Entity;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.MapKeyColumn;
import jakarta.persistence.Table;

import com.tungph7.learnpostgres.common.domain.BaseEntity;

/**
 * Địa điểm: điểm đi, điểm đến hay điểm dừng của tuyến (V22; mục "Code của api" của plan PCAR-52).
 *
 * <p>Bản dịch là {@code @ElementCollection} của entity, nên một lần lưu ghi địa điểm và cả 6 bản
 * dịch trong một transaction (NFR17), và đổi một bản dịch cũng tăng {@code version} của địa điểm
 * (NFR10): một form mở từ trước nhận 409 thay vì xóa mất chữ vừa lưu ở tab khác.
 *
 * <p>Ảnh là id của dòng {@code app.images}, không là quan hệ: gắn và thôi dùng ảnh đi qua {@code
 * ImageService}, trong cùng transaction.
 */
@Entity
@Table(name = "places", schema = "app")
public class Place extends BaseEntity {

  @Column(name = "is_airport", nullable = false)
  private boolean airport;

  @Column(name = "image_id")
  private UUID imageId;

  @ElementCollection
  @CollectionTable(
      name = "place_translations",
      schema = "app",
      joinColumns = @JoinColumn(name = "place_id"))
  @MapKeyColumn(name = "locale", length = 8)
  private Map<String, PlaceTranslation> translations = new HashMap<>();

  protected Place() {
    // for JPA
  }

  public Place(PlaceContent content) {
    apply(content);
  }

  public boolean isAirport() {
    return airport;
  }

  public UUID getImageId() {
    return imageId;
  }

  /** {@code true} khi lưu {@code content} không đổi gì. */
  public boolean holds(PlaceContent content) {
    return airport == content.airport()
        && Objects.equals(imageId, content.imageId())
        && translations.equals(content.translations());
  }

  /**
   * Ghi {@code content} lên địa điểm. Chỉ thay bản dịch khác bản đang có, nên Hibernate chỉ ghi
   * dòng đổi; ngôn ngữ không có trong {@code content} bị xóa.
   */
  public void apply(PlaceContent content) {
    airport = content.airport();
    imageId = content.imageId();
    translations.keySet().retainAll(content.translations().keySet());
    content
        .translations()
        .forEach(
            (locale, translation) -> {
              if (!translation.equals(translations.get(locale))) {
                translations.put(locale, translation);
              }
            });
  }
}
