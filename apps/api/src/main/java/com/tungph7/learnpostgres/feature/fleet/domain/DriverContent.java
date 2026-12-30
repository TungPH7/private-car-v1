package com.tungph7.learnpostgres.feature.fleet.domain;

import java.time.LocalDate;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * Cái một lần lưu ghi về một tài xế, cũng là cái DB đang giữ về người đó. {@code null}: phần đó
 * chưa có; chỉ tên gọi là luôn có.
 *
 * @param consentedOn ngày đồng ý lên web, theo giờ Việt Nam; {@code null}: chưa hay hết đồng ý
 * @param translations chữ theo ngôn ngữ
 */
public record DriverContent(
    String firstName,
    UUID photoId,
    Integer drivingSince,
    String homePlace,
    List<String> languages,
    LocalDate consentedOn,
    boolean isVisible,
    Map<String, DriverText> translations) {

  public DriverContent {
    languages = List.copyOf(languages);
    translations = Collections.unmodifiableMap(new LinkedHashMap<>(translations));
  }

  /** Cùng nội dung, với chữ của {@code texts}. */
  public DriverContent withTranslations(Map<String, DriverText> texts) {
    return new DriverContent(
        firstName, photoId, drivingSince, homePlace, languages, consentedOn, isVisible, texts);
  }
}
