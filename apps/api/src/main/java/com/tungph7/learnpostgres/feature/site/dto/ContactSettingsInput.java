package com.tungph7.learnpostgres.feature.site.dto;

import java.util.Map;
import java.util.UUID;

import com.tungph7.learnpostgres.feature.site.dto.SiteSettingsResponse.ReplyHours;

import io.swagger.v3.oas.annotations.media.Schema;

/**
 * Body của {@code PUT /api/v1/admin/contact-settings}, {@code ContactSettingsInput} của API
 * Contract "Kênh liên hệ của admin" (docs/specs/PCAR-152/plan.md): cả form. {@code
 * ContactSettingsInputRules} kiểm mọi trường trong một lần (AC23, AC32, NFR7), nên record này không
 * có ràng buộc nào: {@code field} của lỗi là đường dẫn của request, như {@code
 * channels.whatsapp.value}.
 *
 * @param channels đủ 7 kênh, kể cả kênh đang tắt
 * @param wechatQrImageId ảnh vừa tải lên, hay ảnh mã QR đang gắn; {@code null}: không có ảnh
 * @param openingMessages đủ mọi ngôn ngữ của site, 1–300 ký tự, còn nguyên {@code {brand}}
 * @param address tối đa 200 ký tự; {@code null}: không có
 * @param mapEmbedUrl chỉ URL {@code https://www.google.com/maps/embed?pb=…}, tối đa 2.000 ký tự,
 *     không phải mã {@code <iframe>}; {@code null}: không có
 * @param replyHours {@code HH:mm} ở bước 30 phút, giờ Việt Nam; {@code null}: không có
 * @param version {@code version} của {@link AdminContactSettings} khi form mở; khác bản trong DB
 *     thì 409 {@code OPTIMISTIC_LOCK_CONFLICT} và không gì được ghi
 */
public record ContactSettingsInput(
    @Schema(requiredMode = Schema.RequiredMode.REQUIRED)
        Map<String, ContactChannelSetting> channels,
    @Schema(nullable = true, example = "0193d5b2-7c00-7000-8000-0000000000aa") UUID wechatQrImageId,
    @Schema(
            requiredMode = Schema.RequiredMode.REQUIRED,
            example = "{\"en\": \"Hello {brand}, I'd like to book a private car.\"}")
        Map<String, String> openingMessages,
    @Schema(nullable = true, example = "Hoàng thành Huế, Huế, Việt Nam", maxLength = 200)
        String address,
    @Schema(
            nullable = true,
            example = "https://www.google.com/maps/embed?pb=!1m14",
            maxLength = 2000)
        String mapEmbedUrl,
    @Schema(nullable = true) ReplyHours replyHours,
    @Schema(requiredMode = Schema.RequiredMode.REQUIRED, example = "3") Long version) {}
