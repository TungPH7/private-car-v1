package com.tungph7.learnpostgres.feature.fleet.dto;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

/**
 * Body của {@code PUT /api/v1/admin/vehicle-types/{code}}, {@code UpdateVehicleTypeInput} của API
 * Contract "Loại xe của admin" (docs/specs/PCAR-154/plan.md): cả form, mọi ngôn ngữ và ảnh. {@code
 * VehicleTypeInputRules} kiểm mọi trường trong một lần (AC13), nên record này không có ràng buộc
 * nào. Số chỗ và số khách không có ở đây: gửi lên thì bị bỏ qua.
 *
 * @param imageId ảnh vừa tải lên, hay ảnh đang gắn của chính loại xe này; {@code null}: không có
 *     ảnh
 * @param models đủ mọi ngôn ngữ của site; {@code null} hay trống: ngôn ngữ đó không có mẫu xe.
 *     {@code en} phải có
 * @param largeSuitcases số nguyên 0–9; {@link BigDecimal} để số lẻ là lỗi của ô này, không bị cắt
 * @param smallBags số nguyên 0–9
 * @param amenities các tiện nghi bật, thứ tự nào cũng được
 * @param version {@code version} của {@link AdminVehicleType} khi form mở; khác bản trong DB thì
 *     409 {@code OPTIMISTIC_LOCK_CONFLICT} và không gì được ghi
 */
public record UpdateVehicleTypeInput(
    @Schema(nullable = true, example = "0193d5b2-7c00-7000-8000-0000000000aa") UUID imageId,
    @Schema(
            requiredMode = Schema.RequiredMode.REQUIRED,
            example =
                "{\"en\": \"Toyota Vios, Hyundai Accent or similar\", \"vi\": null, \"ko\": null,"
                    + " \"zh\": null, \"ja\": null, \"fr\": null}")
        Map<String, String> models,
    @Schema(
            requiredMode = Schema.RequiredMode.REQUIRED,
            type = "integer",
            example = "2",
            minimum = "0",
            maximum = "9")
        BigDecimal largeSuitcases,
    @Schema(
            requiredMode = Schema.RequiredMode.REQUIRED,
            type = "integer",
            example = "2",
            minimum = "0",
            maximum = "9")
        BigDecimal smallBags,
    @Schema(
            requiredMode = Schema.RequiredMode.REQUIRED,
            example = "[\"air-conditioning\", \"wifi\"]")
        List<String> amenities,
    @Schema(requiredMode = Schema.RequiredMode.REQUIRED, example = "3") Long version) {}
