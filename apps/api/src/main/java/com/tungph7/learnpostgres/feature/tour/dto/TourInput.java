package com.tungph7.learnpostgres.feature.tour.dto;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import com.tungph7.learnpostgres.feature.route.dto.RouteInput.RoutePriceInput;
import com.tungph7.learnpostgres.feature.route.dto.RouteTranslationInput;

import io.swagger.v3.oas.annotations.media.Schema;

/**
 * Body của {@code POST /api/v1/admin/tours}, {@code TourInput} của API Contract "Tour của admin"
 * (docs/specs/PCAR-104/plan.md). {@code TourInputRules} kiểm mọi trường trong một lần (AC16, NFR9),
 * nên record này không có ràng buộc nào: {@code field} của lỗi là đường dẫn của request, như {@code
 * translations.vi.slug} hay {@code itinerary[1].texts.vi}.
 *
 * <p>Số là {@link BigDecimal}, không {@code Integer}, như {@code RouteInput}: Jackson cắt số lẻ khi
 * đọc vào {@code Integer}, còn api phải báo nó ở ô đó.
 *
 * @param startPlaceId thành phố xuất phát
 * @param durationMinutes số nguyên 1–1.440
 * @param prices mỗi loại xe tối đa một lần; ít nhất một khi {@code isVisible}
 * @param isVisible tour Hiện; form của tour mới mặc định {@code false}
 * @param coverImageId ảnh vừa tải lên, hay ảnh bìa đang gắn của chính tour này; {@code null}: không
 *     ảnh bìa
 * @param itinerary tối đa 20 dòng, theo thứ tự trong ngày
 * @param translations đủ 6 ngôn ngữ của {@code app.locales}; bản dịch của tour cùng hình với của
 *     tuyến
 */
public record TourInput(
    @Schema(requiredMode = Schema.RequiredMode.REQUIRED) UUID startPlaceId,
    @Schema(
            requiredMode = Schema.RequiredMode.REQUIRED,
            type = "integer",
            example = "480",
            minimum = "1",
            maximum = "1440")
        BigDecimal durationMinutes,
    @Schema(requiredMode = Schema.RequiredMode.REQUIRED) List<RoutePriceInput> prices,
    @Schema(requiredMode = Schema.RequiredMode.REQUIRED, example = "false") Boolean isVisible,
    @Schema(nullable = true, example = "0193d5b2-7c00-7000-8000-0000000000aa") UUID coverImageId,
    @Schema(requiredMode = Schema.RequiredMode.REQUIRED) List<ItineraryItemInput> itinerary,
    @Schema(requiredMode = Schema.RequiredMode.REQUIRED)
        Map<String, RouteTranslationInput> translations) {}
