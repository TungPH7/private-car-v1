package com.tungph7.learnpostgres.infrastructure.media;

/**
 * Nơi lưu ảnh lỗi, hay từ chối thao tác. Thông điệp chỉ nói thao tác và key, không bao giờ có khóa
 * truy cập hay header của request.
 */
public class MediaStorageException extends RuntimeException {

  public MediaStorageException(String message) {
    super(message);
  }

  public MediaStorageException(String message, Throwable cause) {
    super(message, cause);
  }
}
