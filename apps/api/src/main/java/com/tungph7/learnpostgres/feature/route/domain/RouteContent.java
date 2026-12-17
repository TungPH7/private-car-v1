package com.tungph7.learnpostgres.feature.route.domain;

import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import com.tungph7.learnpostgres.feature.route.domain.RouteTranslation.Status;

/**
 * Nội dung của một tuyến sau khi đã kiểm và chuẩn hóa: cái một lần lưu ghi vào {@link Route}.
 *
 * @param prices giá theo loại xe, theo thứ tự của {@code app.vehicle_types}; loại xe không có giá
 *     thì không có mục
 * @param visible tuyến Hiện
 * @param coverImageId ảnh bìa được chọn; {@code null}: không ảnh bìa
 * @param stopPlaceIds điểm dừng theo thứ tự đi
 * @param translations một bản cho mỗi ngôn ngữ của {@code app.locales}, theo thứ tự của nó
 */
public record RouteContent(
    UUID originPlaceId,
    UUID destinationPlaceId,
    int distanceKm,
    int durationMinutes,
    Map<String, Integer> prices,
    boolean visible,
    UUID coverImageId,
    List<UUID> stopPlaceIds,
    Map<String, Translation> translations) {

  public RouteContent {
    prices = Collections.unmodifiableMap(new LinkedHashMap<>(prices));
    stopPlaceIds = List.copyOf(stopPlaceIds);
    translations = Collections.unmodifiableMap(new LinkedHashMap<>(translations));
  }

  /**
   * Nội dung của một ngôn ngữ, như form gửi, chưa có {@code published_at}: {@link Route} tính nó từ
   * bản đang lưu. Chữ đã chuẩn hóa (NFR11): không khoảng trắng đầu và cuối, ô trống là {@code
   * null}, không dòng trống trong {@code included} và {@code excluded}.
   */
  public record Translation(
      Status status,
      String slug,
      String name,
      String seoTitle,
      String seoDescription,
      String intro,
      List<String> included,
      List<String> excluded) {

    public Translation {
      included = List.copyOf(included);
      excluded = List.copyOf(excluded);
    }
  }
}
