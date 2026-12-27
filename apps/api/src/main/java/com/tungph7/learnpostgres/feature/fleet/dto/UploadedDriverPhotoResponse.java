package com.tungph7.learnpostgres.feature.fleet.dto;

import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

/**
 * Ảnh chân dung vừa tải lên (API Contract "Ảnh chân dung" của docs/specs/PCAR-154/plan.md). Ảnh
 * chưa thuộc về tài xế nào: lưu form gửi lại {@code id}, và ảnh chưa gắn bị xóa sau 24 giờ.
 *
 * @param id id của ảnh, gửi lại trong {@code photoId} của tài xế
 * @param key 32 chữ hex thường; admin đọc ảnh ở {@code
 *     /api/v1/admin/driver-photos/{key}-{small|large}.jpg}
 * @param width chiều rộng của bản large, px, tối đa 840
 * @param height chiều cao của bản large, px, tối đa 1.050
 */
public record UploadedDriverPhotoResponse(
    @Schema(example = "0193d5b2-7c00-7000-8000-0000000000aa") UUID id,
    @Schema(example = "0123456789abcdef0123456789abcdef") String key,
    @Schema(example = "840") int width,
    @Schema(example = "1050") int height) {}
