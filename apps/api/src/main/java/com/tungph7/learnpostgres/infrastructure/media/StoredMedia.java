package com.tungph7.learnpostgres.infrastructure.media;

import java.time.Instant;

/**
 * Một object ảnh trong nơi lưu.
 *
 * @param key 32 chữ hex thường
 * @param lastModified lúc object được ghi; việc dọn ảnh dựa vào nó cho object không có dòng nào
 */
public record StoredMedia(String key, Instant lastModified) {}
