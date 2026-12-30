package com.tungph7.learnpostgres.infrastructure.web;

/**
 * Tag trong cache của web mà api nhờ web làm mới: {@code RevalidationTag} của API Contract "Webhook
 * làm mới của web" (plan PCAR-8). Web chỉ nhận tag trong danh sách cho phép của nó, nên mỗi tag mới
 * được thêm ở cả hai bên.
 */
public enum RevalidationTag {
  /** Cấu hình thương hiệu: tên thương hiệu và kênh liên hệ. */
  BRAND("brand"),
  /** Theme dịp lễ đang dùng. */
  HOLIDAY_THEME("holiday-theme"),
  /**
   * Mọi dữ liệu tuyến (PCAR-52): tuyến, địa điểm, giá, bản dịch, thứ tự, chuyển hướng slug và tỷ
   * giá.
   */
  ROUTES("routes"),
  /** Trang thông tin và FAQ (PCAR-152): nội dung, ảnh, bản dịch, thứ tự và bật tắt của câu hỏi. */
  INFO_PAGES("info-pages"),
  /** Đội xe (PCAR-154): loại xe và tài xế, ảnh, bản dịch, thứ tự và bật tắt của tài xế. */
  FLEET("fleet");

  private final String value;

  RevalidationTag(String value) {
    this.value = value;
  }

  /** Tên tag mà web dùng trong cache. */
  public String value() {
    return value;
  }
}
