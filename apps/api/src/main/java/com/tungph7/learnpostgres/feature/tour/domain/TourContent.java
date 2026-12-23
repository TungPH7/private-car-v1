package com.tungph7.learnpostgres.feature.tour.domain;

import java.time.LocalTime;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import com.tungph7.learnpostgres.feature.route.domain.RouteContent.Translation;

/**
 * Nội dung của một tour sau khi đã kiểm và chuẩn hóa: cái một lần lưu ghi vào {@link Tour}.
 *
 * @param startPlaceId thành phố xuất phát
 * @param prices giá theo loại xe, theo thứ tự của {@code app.vehicle_types}; loại xe không có giá
 *     thì không có mục
 * @param visible tour Hiện
 * @param coverImageId ảnh bìa được chọn; {@code null}: không ảnh bìa
 * @param itinerary các dòng lịch trình theo thứ tự trong ngày
 * @param translations một bản cho mỗi ngôn ngữ của {@code app.locales}, theo thứ tự của nó
 */
public record TourContent(
    UUID startPlaceId,
    int durationMinutes,
    Map<String, Integer> prices,
    boolean visible,
    UUID coverImageId,
    List<ItineraryLine> itinerary,
    Map<String, Translation> translations) {

  public TourContent {
    prices = Collections.unmodifiableMap(new LinkedHashMap<>(prices));
    itinerary = List.copyOf(itinerary);
    translations = Collections.unmodifiableMap(new LinkedHashMap<>(translations));
  }

  /**
   * Một dòng lịch trình: một Địa điểm, hay chữ tự do.
   *
   * @param time giờ treo tường ở Việt Nam; {@code null}: không có giờ
   * @param placeId địa điểm của dòng; {@code null}: dòng chữ tự do
   * @param texts chữ của dòng chữ tự do theo ngôn ngữ; trống ở dòng Địa điểm
   */
  public record ItineraryLine(LocalTime time, UUID placeId, Map<String, String> texts) {

    public ItineraryLine {
      texts = Collections.unmodifiableMap(new LinkedHashMap<>(texts));
    }
  }
}
