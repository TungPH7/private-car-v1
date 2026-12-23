package com.tungph7.learnpostgres.feature.tour.domain;

import java.time.LocalTime;
import java.util.Collections;
import java.util.HashMap;
import java.util.Map;
import java.util.UUID;

import jakarta.persistence.CollectionTable;
import jakarta.persistence.Column;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.MapKeyColumn;
import jakarta.persistence.Table;

import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import com.tungph7.learnpostgres.common.domain.UuidV7;
import com.tungph7.learnpostgres.feature.tour.domain.TourContent.ItineraryLine;

/**
 * Một dòng lịch trình của {@link Tour} (V23): một Địa điểm, hay chữ tự do theo ngôn ngữ. Dòng không
 * bao giờ được cập nhật tại chỗ: mỗi lần lưu tour thay cả lịch trình bằng dòng có id mới (mục "Code
 * của api" của plan PCAR-104), nên không lệnh UPDATE nào đổi {@code kind} của một dòng còn chữ.
 *
 * <p>Không kế thừa {@code BaseEntity}: bảng không có cột audit hay {@code version}, vì {@code
 * version} của tour bao cả lịch trình.
 */
@Entity
@Table(name = "tour_itinerary_items", schema = "app")
public class TourItineraryItem {

  /** Loại của dòng. */
  public enum Kind {
    PLACE,
    TEXT
  }

  @Id
  @Column(name = "id", nullable = false, updatable = false)
  private UUID id;

  @Column(name = "position", nullable = false, updatable = false)
  private int position;

  @Enumerated(EnumType.STRING)
  @Column(name = "kind", nullable = false, updatable = false, length = 8)
  private Kind kind;

  /**
   * Giờ treo tường ở Việt Nam (NFR13). {@code LOCAL_TIME} đưa thẳng {@code LocalTime} cho driver;
   * kiểu mặc định đi qua {@code java.sql.Time} và {@code hibernate.jdbc.time_zone}, nên đổi giờ.
   */
  @JdbcTypeCode(SqlTypes.LOCAL_TIME)
  @Column(name = "time_of_day", updatable = false)
  private LocalTime timeOfDay;

  @Column(name = "place_id", updatable = false)
  private UUID placeId;

  @ElementCollection
  @CollectionTable(
      name = "tour_itinerary_texts",
      schema = "app",
      joinColumns = @JoinColumn(name = "item_id"))
  @MapKeyColumn(name = "locale", length = 8)
  @Column(name = "text", nullable = false, length = 120)
  private Map<String, String> texts = new HashMap<>();

  protected TourItineraryItem() {
    // for JPA
  }

  /**
   * @param position chỗ của dòng trong lịch trình, từ 1
   */
  TourItineraryItem(int position, ItineraryLine line) {
    this.id = UuidV7.generate();
    this.position = position;
    this.kind = line.placeId() == null ? Kind.TEXT : Kind.PLACE;
    this.timeOfDay = line.time();
    this.placeId = line.placeId();
    this.texts = new HashMap<>(line.texts());
  }

  public UUID getId() {
    return id;
  }

  public int getPosition() {
    return position;
  }

  public Kind getKind() {
    return kind;
  }

  public LocalTime getTimeOfDay() {
    return timeOfDay;
  }

  public UUID getPlaceId() {
    return placeId;
  }

  public Map<String, String> getTexts() {
    return Collections.unmodifiableMap(texts);
  }

  @Override
  public boolean equals(Object o) {
    return this == o || (o instanceof TourItineraryItem that && id != null && id.equals(that.id));
  }

  @Override
  public int hashCode() {
    return TourItineraryItem.class.hashCode();
  }
}
