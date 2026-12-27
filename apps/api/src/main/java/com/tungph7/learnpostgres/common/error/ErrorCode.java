package com.tungph7.learnpostgres.common.error;

import org.springframework.http.HttpStatus;

/**
 * Catalog mã lỗi của hệ thống — single source of truth.
 *
 * <p>Mỗi entry có: - `code` (machine-readable, đi vào response body field "code"). -
 * `defaultStatus` (HTTP status) — exception throw có thể override nhưng mặc định khớp. -
 * `defaultTitle` (human-readable, đi vào "title").
 *
 * <p>Convention naming: <DOMAIN>_<TÌNH HUỐNG>: - RESOURCE_NOT_FOUND (4xx) - ROUTE_SLUG_TAKEN (4xx)
 * - VALIDATION_FAILED (4xx — generic cho 400) - INTERNAL_ERROR (5xx — fallback)
 *
 * <p>Khi thêm mới entry: tự hỏi "có ErrorCode nào hiện tại đủ không?" Tránh tạo entry quá
 * fine-grained — frontend dựa vào enum này để switch/case, càng nhiều entry càng khó maintain.
 */
public enum ErrorCode {

  // ==== 400 BAD REQUEST ============================================
  VALIDATION_FAILED(HttpStatus.BAD_REQUEST, "Validation failed"),
  MALFORMED_REQUEST(HttpStatus.BAD_REQUEST, "Malformed request body"),
  INVALID_PARAMETER(HttpStatus.BAD_REQUEST, "Invalid request parameter"),
  UNAUTHENTICATED(HttpStatus.UNAUTHORIZED, "Authentication required"),
  ACCESS_DENIED(HttpStatus.FORBIDDEN, "Access denied"),

  // ==== 404 NOT FOUND ==============================================
  RESOURCE_NOT_FOUND(HttpStatus.NOT_FOUND, "Resource not found"),

  // ==== 405 METHOD NOT ALLOWED =====================================
  METHOD_NOT_SUPPORTED(HttpStatus.METHOD_NOT_ALLOWED, "HTTP method not supported"),

  // ==== 406 NOT ACCEPTABLE =========================================
  // Header Accept không nhận kiểu nào endpoint trả được (vd text/csv cho endpoint JSON).
  NOT_ACCEPTABLE(HttpStatus.NOT_ACCEPTABLE, "Requested media type is not available"),

  // ==== 409 CONFLICT ===============================================
  OPTIMISTIC_LOCK_CONFLICT(HttpStatus.CONFLICT, "Resource was modified by another transaction"),
  // Anh em pessimistic của OPTIMISTIC_LOCK_CONFLICT: deadlock (40P01) hoặc serialization failure
  // (40001). Khác DATA_INTEGRITY_VIOLATION ở chỗ RETRY ĐƯỢC — request không sai, chỉ va chạm.
  CONCURRENT_UPDATE_CONFLICT(HttpStatus.CONFLICT, "Concurrent update conflict, retry the request"),
  DATA_INTEGRITY_VIOLATION(HttpStatus.CONFLICT, "Data integrity violation"),

  // ==== 415 UNSUPPORTED MEDIA TYPE =================================
  UNSUPPORTED_MEDIA_TYPE(HttpStatus.UNSUPPORTED_MEDIA_TYPE, "Unsupported media type"),

  // ==== 500 INTERNAL SERVER ERROR ==================================
  INTERNAL_ERROR(HttpStatus.INTERNAL_SERVER_ERROR, "Unexpected server error"),

  // ==== Auth (PCAR-4) ===============================================
  // Email không có và mật khẩu sai trả CÙNG một mã: phân biệt hai trường hợp là cho người dò
  // biết email nào có tài khoản.
  AUTH_INVALID_CREDENTIALS(HttpStatus.UNAUTHORIZED, "Invalid email or password"),
  // Refresh token không có, hết hạn, đã thu hồi, hoặc của tài khoản đã khóa: client đăng nhập lại.
  AUTH_INVALID_REFRESH_TOKEN(HttpStatus.UNAUTHORIZED, "Invalid or expired refresh token"),
  // Đổi mật khẩu: mật khẩu hiện tại gõ sai. 400, không phải 401: người gọi đã đăng nhập.
  AUTH_WRONG_PASSWORD(HttpStatus.BAD_REQUEST, "Current password is incorrect"),

  // ==== PCAR-8 Site settings ========================================
  // Mã theme không có trong app.holiday_themes. 400, không phải 404: đường dẫn có thật, chỉ giá trị
  // trong body sai (API Contract "Theme dịp lễ" của docs/specs/PCAR-8/plan.md).
  HOLIDAY_THEME_UNKNOWN(HttpStatus.BAD_REQUEST, "Unknown holiday theme"),

  // ==== PCAR-52 Ảnh tải lên ==========================================
  // API Contract "Ảnh" của docs/specs/PCAR-52/plan.md. Ba mã 400 là lỗi của ô ảnh: admin hiện chữ
  // của mỗi mã, không ghi con số của giới hạn nào (NFR13). Mọi giới hạn được kiểm từ header hay
  // cấu trúc của file, trước khi giải mã.
  // Các byte đầu không phải JPEG hay PNG, kể cả mọi WebP (đuôi file và Content-Type không được
  // tin); JPEG có SOF khác SOF0, SOF1, SOF2, hơn 64 scan, hay hơn 64 marker segment trước SOS đầu
  // tiên hay từ đó tới EOI.
  IMAGE_TYPE_UNSUPPORTED(HttpStatus.BAD_REQUEST, "Image type not supported"),
  // Trên 50 megapixel hay cạnh dài trên 10.000 px; JPEG progressive, hay tuần tự nhiều scan, có bộ
  // đệm hệ số trên 64 MB.
  IMAGE_DIMENSIONS_TOO_LARGE(HttpStatus.BAD_REQUEST, "Image dimensions too large"),
  // Đúng signature nhưng không giải mã được: file hỏng, cắt cụt, hay giả dạng ảnh; không đọc được
  // cấu trúc tới SOF của JPEG; giải mã quá 10 giây.
  IMAGE_UNREADABLE(HttpStatus.BAD_REQUEST, "Image could not be read"),
  // File trên 10 MB: multipart của Spring từ chối trước khi controller chạy
  // (spring.servlet.multipart.max-file-size), và Caddy của admin chặn trên 11 MB, cũng bằng 413.
  IMAGE_TOO_LARGE(HttpStatus.CONTENT_TOO_LARGE, "Image file too large"),
  // Tạm thời: nơi lưu lỗi, hay chờ quá 30 giây để tới lượt xử lý. Không gì được lưu; gửi lại
  // sau một lúc là được.
  IMAGE_STORAGE_UNAVAILABLE(HttpStatus.SERVICE_UNAVAILABLE, "Image storage unavailable"),

  // ==== PCAR-52 Tuyến của admin =====================================
  // PUT /api/v1/admin/route-order: tập tuyến của body khác tập trong DB, như khi một tuyến vừa
  // được thêm ở tab khác. Không gì đổi; admin tải lại danh sách rồi đổi thứ tự lại.
  ROUTE_ORDER_STALE(HttpStatus.CONFLICT, "Route order is stale"),
  // POST, PUT /api/v1/admin/routes: slug của một bản dịch đang là slug của tuyến khác ở cùng ngôn
  // ngữ, kể cả bản Nháp, hay lần lưu đua nhau bị UNIQUE (locale, slug) chặn. Body có locale và
  // slug, để admin báo lỗi ở ô slug của tab đó. Không gì được lưu.
  ROUTE_SLUG_TAKEN(HttpStatus.CONFLICT, "Route slug already in use"),

  // ==== PCAR-104 Tour của admin =====================================
  // PUT /api/v1/admin/tour-order: tập tour của body khác tập trong DB, như khi một tour vừa được
  // thêm ở tab khác. Không gì đổi; admin tải lại danh sách rồi đổi thứ tự lại.
  TOUR_ORDER_STALE(HttpStatus.CONFLICT, "Tour order is stale"),
  // POST, PUT /api/v1/admin/tours: như ROUTE_SLUG_TAKEN, với tour. Body có locale và slug. Không gì
  // được lưu.
  TOUR_SLUG_TAKEN(HttpStatus.CONFLICT, "Tour slug already in use"),

  // ==== PCAR-52 Địa điểm của admin ==================================
  // DELETE /api/v1/admin/places/{placeId}: địa điểm là điểm đi, điểm đến hay điểm dừng của một
  // tuyến (AC37), hay là thành phố xuất phát hay một dòng lịch trình của một tour (AC17 của
  // PCAR-104). Body có routes: RouteRef[] và tours: TourRef[] để admin nêu tên chúng. Không gì đổi.
  PLACE_IN_USE(HttpStatus.CONFLICT, "Place is in use"),

  // ==== PCAR-152 FAQ của admin ======================================
  // POST /api/v1/admin/faq-items: FAQ đã có 60 câu, kể cả câu đang tắt (NFR7). Không gì được lưu.
  FAQ_LIMIT_REACHED(HttpStatus.CONFLICT, "FAQ is full"),
  // PUT /api/v1/admin/faq-list: danh sách đã đổi từ lúc tab này tải nó, như khi tab khác thêm, xóa,
  // tắt, sửa hay đổi chỗ một câu. Không gì đổi; admin tải lại danh sách rồi sửa lại.
  FAQ_LIST_STALE(HttpStatus.CONFLICT, "FAQ list is stale");

  private final HttpStatus defaultStatus;
  private final String defaultTitle;

  ErrorCode(HttpStatus defaultStatus, String defaultTitle) {
    this.defaultStatus = defaultStatus;
    this.defaultTitle = defaultTitle;
  }

  public HttpStatus defaultStatus() {
    return defaultStatus;
  }

  public String defaultTitle() {
    return defaultTitle;
  }

  /**
   * Trả `code` dạng String để serialize JSON. (Spring serialize enum bằng `name()` mặc định nhưng
   * đặt method riêng để code đọc dễ hơn ở chỗ build response.)
   */
  public String code() {
    return name();
  }
}
