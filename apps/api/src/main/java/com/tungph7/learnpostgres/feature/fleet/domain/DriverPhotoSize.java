package com.tungph7.learnpostgres.feature.fleet.domain;

/** Hai cỡ của ảnh chân dung (mục "Ảnh chân dung" của plan PCAR-154). */
public enum DriverPhotoSize {
  /** Rộng tối đa 840 px, tỉ lệ từ 4:5 tới vuông: hồ sơ của tài xế. */
  LARGE,

  /** Vuông, tối đa 216 px: ảnh tròn ở web và admin. */
  SMALL
}
