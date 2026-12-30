package com.tungph7.learnpostgres.feature.fleet.domain;

import com.fasterxml.jackson.annotation.JsonValue;

/**
 * Một điều kiện để hiện trên web mà tài xế còn thiếu ({@code MissingToShow} của API Contract "Tài
 * xế của admin", docs/specs/PCAR-154/plan.md; AC14, AC15), theo thứ tự của hợp đồng.
 */
public enum MissingToShow {
  CONSENT("consent", "hasConsent"),
  PHOTO("photo", "photoId"),
  DRIVING_SINCE("drivingSince", "drivingSince"),
  HOME_PLACE("homePlace", "homePlace"),
  LANGUAGES("languages", "languages"),
  HIGHLIGHT("highlight", "translations.en.highlight"),
  INTRODUCTION("introduction", "translations.en.introduction");

  private final String code;
  private final String field;

  MissingToShow(String code, String field) {
    this.code = code;
    this.field = field;
  }

  /** Mã trong {@code missingToShow} của response. */
  @JsonValue
  public String code() {
    return code;
  }

  /** Ô của request mà lỗi 400 chỉ tới khi bật hiện mà thiếu điều kiện này. */
  public String field() {
    return field;
  }
}
