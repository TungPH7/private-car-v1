package com.tungph7.learnpostgres.feature.infopage.dto;

import java.util.Map;
import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

/**
 * Body của {@code PUT /api/v1/admin/info-pages/{page}}, {@code UpdateInfoPageInput} của API
 * Contract "Trang thông tin của admin" (docs/specs/PCAR-152/plan.md): cả trang, mọi ngôn ngữ và
 * ảnh. {@code InfoPageInputRules} kiểm mọi trường trong một lần (AC19, NFR7), nên record này không
 * có ràng buộc nào: {@code field} của lỗi là đường dẫn của request, như {@code
 * translations.vi.title}.
 *
 * @param imageId ảnh vừa tải lên, hay ảnh đang gắn của chính trang này; {@code null}: không có ảnh.
 *     Trang khác {@code about} phải là {@code null}
 * @param translations đủ mọi ngôn ngữ của site; {@code null} hay cả ba ô trống: ngôn ngữ đó không
 *     có nội dung. {@code en} phải có nội dung
 * @param version {@code version} của {@link AdminInfoPage} khi form mở; khác bản trong DB thì 409
 *     {@code OPTIMISTIC_LOCK_CONFLICT} và không gì được ghi
 */
public record UpdateInfoPageInput(
    @Schema(nullable = true, example = "0193d5b2-7c00-7000-8000-0000000000aa") UUID imageId,
    @Schema(requiredMode = Schema.RequiredMode.REQUIRED)
        Map<String, InfoPageTranslation> translations,
    @Schema(requiredMode = Schema.RequiredMode.REQUIRED, example = "3") Long version) {}
