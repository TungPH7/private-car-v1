package com.tungph7.learnpostgres.feature.place.domain;

import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;

/**
 * Nội dung của một địa điểm sau khi đã kiểm và chuẩn hóa: cái một lần lưu ghi vào {@link Place}.
 *
 * @param airport sân bay
 * @param imageId ảnh được chọn; {@code null}: không ảnh
 * @param translations một bản cho mỗi ngôn ngữ của {@code app.locales}, theo thứ tự của nó
 */
public record PlaceContent(
    boolean airport, UUID imageId, Map<String, PlaceTranslation> translations) {

  public PlaceContent {
    translations = Collections.unmodifiableMap(new LinkedHashMap<>(translations));
  }
}
