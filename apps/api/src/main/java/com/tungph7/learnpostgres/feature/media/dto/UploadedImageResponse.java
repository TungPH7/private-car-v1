package com.tungph7.learnpostgres.feature.media.dto;

import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

/**
 * Ảnh vừa tải lên, theo {@code UploadedImage} của API Contract "Ảnh" trong
 * docs/specs/PCAR-52/plan.md. Ảnh chưa gắn vào tuyến hay địa điểm nào: lưu tuyến hay địa điểm gửi
 * lại {@code id}, và ảnh chưa gắn bị dọn sau 24 giờ (NFR20).
 *
 * @param id id của dòng {@code app.images}, gửi lại trong {@code coverImageId} hay {@code imageId}
 * @param key 32 chữ hex thường; ảnh đọc ở {@code /api/v1/media/{key}.jpg}, và trên web ở {@code
 *     /media/{key}.jpg}
 * @param width chiều rộng của bản chuẩn hóa, px, tối đa 2.048
 * @param height chiều cao của bản chuẩn hóa, px, tối đa 2.048
 */
public record UploadedImageResponse(
    @Schema(example = "0193d5b2-7c00-7000-8000-0000000000aa") UUID id,
    @Schema(example = "0123456789abcdef0123456789abcdef") String key,
    @Schema(example = "2048") int width,
    @Schema(example = "1365") int height) {}
