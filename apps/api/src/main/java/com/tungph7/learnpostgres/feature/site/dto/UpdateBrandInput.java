package com.tungph7.learnpostgres.feature.site.dto;

import io.swagger.v3.oas.annotations.media.Schema;

/**
 * Body của {@code PUT /api/v1/admin/brand} (API Contract "Thương hiệu của admin" của
 * docs/specs/PCAR-152/plan.md). {@code BrandInputRules} kiểm mọi trường trong một lần (AC26), nên
 * record này không có ràng buộc nào.
 *
 * @param brandName tên thương hiệu, 1–60 ký tự
 * @param email đúng một địa chỉ, tối đa 254 ký tự; {@code null} hay trống: không có email
 * @param version {@code version} của {@link AdminBrand} khi form mở; khác bản trong DB thì 409
 *     {@code OPTIMISTIC_LOCK_CONFLICT} và không gì được ghi
 */
public record UpdateBrandInput(
    @Schema(
            requiredMode = Schema.RequiredMode.REQUIRED,
            example = "Lantern Drivers",
            maxLength = 60)
        String brandName,
    @Schema(example = "hello@lanterndrivers.test", nullable = true, maxLength = 254) String email,
    @Schema(requiredMode = Schema.RequiredMode.REQUIRED, example = "3") Long version) {}
