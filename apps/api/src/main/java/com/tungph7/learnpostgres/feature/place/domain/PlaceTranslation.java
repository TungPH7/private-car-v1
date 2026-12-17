package com.tungph7.learnpostgres.feature.place.domain;

import java.util.Objects;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;

/**
 * Một dòng của {@code app.place_translations}: tên, mô tả ngắn và đoạn "Đón sân bay" của một địa
 * điểm ở một ngôn ngữ (V22). Giá trị bất biến: đổi một bản dịch là thay cả giá trị, nên {@link
 * Place} so được bản cũ với bản mới.
 *
 * <p>Chữ đã chuẩn hóa (NFR11): không khoảng trắng đầu và cuối, ô trống là {@code null}. Ba mục
 * {@code pickup*} cùng có hay cùng {@code null}, như CHECK của V22.
 */
@Embeddable
public class PlaceTranslation {

  @Column(name = "name", nullable = false, length = 100)
  private String name;

  @Column(name = "description", length = 300)
  private String description;

  @Column(name = "pickup_where", length = 1000)
  private String pickupWhere;

  @Column(name = "pickup_wait", length = 1000)
  private String pickupWait;

  @Column(name = "pickup_late", length = 1000)
  private String pickupLate;

  protected PlaceTranslation() {
    // for JPA
  }

  /**
   * @param pickupWhere bước 1 của "Đón sân bay"; {@code null} cùng hai bước kia khi không có đoạn
   */
  public PlaceTranslation(
      String name, String description, String pickupWhere, String pickupWait, String pickupLate) {
    this.name = name;
    this.description = description;
    this.pickupWhere = pickupWhere;
    this.pickupWait = pickupWait;
    this.pickupLate = pickupLate;
  }

  public String getName() {
    return name;
  }

  public String getDescription() {
    return description;
  }

  public String getPickupWhere() {
    return pickupWhere;
  }

  public String getPickupWait() {
    return pickupWait;
  }

  public String getPickupLate() {
    return pickupLate;
  }

  @Override
  public boolean equals(Object o) {
    if (this == o) {
      return true;
    }
    if (!(o instanceof PlaceTranslation that)) {
      return false;
    }
    return Objects.equals(name, that.name)
        && Objects.equals(description, that.description)
        && Objects.equals(pickupWhere, that.pickupWhere)
        && Objects.equals(pickupWait, that.pickupWait)
        && Objects.equals(pickupLate, that.pickupLate);
  }

  @Override
  public int hashCode() {
    return Objects.hash(name, description, pickupWhere, pickupWait, pickupLate);
  }

  /** Không in chữ: log không có nội dung (NFR20). */
  @Override
  public String toString() {
    return "PlaceTranslation{hasDescription=%s, hasPickup=%s}"
        .formatted(description != null, pickupWhere != null);
  }
}
