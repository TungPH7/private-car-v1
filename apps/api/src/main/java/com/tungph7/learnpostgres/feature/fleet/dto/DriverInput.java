package com.tungph7.learnpostgres.feature.fleet.dto;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import com.tungph7.learnpostgres.feature.fleet.domain.DriverText;

import io.swagger.v3.oas.annotations.media.Schema;

/**
 * Body của {@code POST /api/v1/admin/drivers}, {@code DriverInput} của API Contract "Tài xế của
 * admin" (docs/specs/PCAR-154/plan.md): cả form, mọi ngôn ngữ và ảnh. {@code DriverInputRules} kiểm
 * mọi trường trong một lần (AC15, AC16), nên record này không có ràng buộc nào. Ngày đồng ý không
 * có ở đây: api tự ghi, và gửi lên thì bị bỏ qua (NFR7).
 *
 * @param photoId ảnh vừa tải lên, hay ảnh đang gắn của chính tài xế này; {@code null}: không có ảnh
 * @param drivingSince số nguyên từ 1960 tới năm ngoái; {@link BigDecimal} để số lẻ là lỗi của ô
 *     này, không bị cắt
 * @param languages các ngôn ngữ nói được, thứ tự nào cũng được
 * @param hasConsent {@code true} khi đã có ngày đồng ý thì giữ ngày đó; {@code false} thì xóa ngày
 * @param translations đủ mọi ngôn ngữ của site; ô {@code null} hay trống: chưa có chữ đó
 */
public record DriverInput(
    @Schema(requiredMode = Schema.RequiredMode.REQUIRED, example = "Demo An", maxLength = 40)
        String firstName,
    @Schema(nullable = true, example = "0193d5b2-7c00-7000-8000-0000000000aa") UUID photoId,
    @Schema(nullable = true, type = "integer", example = "2012", minimum = "1960")
        BigDecimal drivingSince,
    @Schema(
            nullable = true,
            example = "hue",
            allowableValues = {"da-nang", "hoi-an", "hue", "quang-tri", "quang-binh"})
        String homePlace,
    @Schema(requiredMode = Schema.RequiredMode.REQUIRED, example = "[\"en\", \"vi\"]")
        List<String> languages,
    @Schema(requiredMode = Schema.RequiredMode.REQUIRED, example = "true") Boolean hasConsent,
    @Schema(requiredMode = Schema.RequiredMode.REQUIRED, example = "false") Boolean isVisible,
    @Schema(requiredMode = Schema.RequiredMode.REQUIRED) Map<String, DriverText> translations) {}
