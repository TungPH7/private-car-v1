package com.tungph7.learnpostgres.common.error;

import org.springframework.http.HttpStatus;

/**
 * 503 Service Unavailable (RFC 9110 §15.6.4) — server biết vì sao chưa phục vụ được, và tình trạng
 * đó tạm thời: gửi lại y nguyên sau một lúc là được.
 *
 * <p>Khác 500: không phải bug — vd nơi lưu ảnh lỗi ({@code IMAGE_STORAGE_UNAVAILABLE}). Khác 409:
 * không xung đột với request nào khác. Luôn kèm lỗi gốc ({@code cause}) để log còn đủ chuỗi nguyên
 * nhân.
 */
public class ServiceUnavailableException extends BusinessException {

  /** Khi không có lỗi gốc, như hết thời gian chờ tới lượt xử lý ảnh ({@code IMAGE_*}, PCAR-57). */
  public ServiceUnavailableException(ErrorCode code, String detail) {
    super(code, HttpStatus.SERVICE_UNAVAILABLE, detail, null);
  }

  public ServiceUnavailableException(ErrorCode code, String detail, Throwable cause) {
    super(code, HttpStatus.SERVICE_UNAVAILABLE, detail, cause);
  }
}
