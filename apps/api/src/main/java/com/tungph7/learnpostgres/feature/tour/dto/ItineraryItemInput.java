package com.tungph7.learnpostgres.feature.tour.dto;

import java.util.Map;
import java.util.UUID;

import com.fasterxml.jackson.annotation.JsonInclude;

import io.swagger.v3.oas.annotations.media.Schema;

/**
 * {@code ItineraryItemInput} của API Contract "Tour của admin" (docs/specs/PCAR-104/plan.md): một
 * dòng lịch trình, như form gửi và như {@link AdminTour} trả. JSON trả về chỉ có trường của loại
 * dòng: {@code placeId} ở dòng Địa điểm, {@code texts} ở dòng chữ tự do. Khi đọc request, trường
 * của loại kia bị bỏ qua.
 *
 * <p>Không có id: mỗi lần lưu thay cả lịch trình bằng dòng có id mới.
 *
 * @param kind {@code PLACE}: một Địa điểm; {@code TEXT}: chữ tự do
 * @param time giờ treo tường ở Việt Nam, {@code HH:mm} (NFR13); {@code null}: không có giờ
 * @param placeId địa điểm của dòng {@code PLACE}
 * @param texts chữ của dòng {@code TEXT} theo ngôn ngữ, chỉ ngôn ngữ có chữ; mỗi chữ tối đa 120 ký
 *     tự, ít nhất một ngôn ngữ, và mọi ngôn ngữ có bản Đã đăng
 */
public record ItineraryItemInput(
    @Schema(
            requiredMode = Schema.RequiredMode.REQUIRED,
            allowableValues = {"PLACE", "TEXT"})
        String kind,
    @Schema(nullable = true, example = "08:00", pattern = "^([01][0-9]|2[0-3]):[0-5][0-9]$")
        String time,
    @JsonInclude(JsonInclude.Include.NON_NULL) UUID placeId,
    @JsonInclude(JsonInclude.Include.NON_NULL)
        @Schema(example = "{\"en\": \"Lunch in the city\", \"vi\": \"Ăn trưa\"}")
        Map<String, String> texts) {}
