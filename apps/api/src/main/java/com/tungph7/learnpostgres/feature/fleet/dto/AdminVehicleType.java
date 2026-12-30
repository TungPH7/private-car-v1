package com.tungph7.learnpostgres.feature.fleet.dto;

import java.time.Instant;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import com.tungph7.learnpostgres.feature.route.dto.AdminRoute.CoverImage;

import io.swagger.v3.oas.annotations.media.Schema;

/**
 * {@code AdminVehicleType} của API Contract "Loại xe của admin" (docs/specs/PCAR-154/plan.md): một
 * loại xe như danh sách và form sửa đọc, và như {@code PUT} trả sau khi lưu.
 *
 * @param seats số chỗ, kể cả tài xế; chỉ đọc
 * @param passengers số khách tối đa, không kể tài xế; chỉ đọc
 * @param image {@code null}: chưa có ảnh
 * @param models mẫu xe ở cả 6 ngôn ngữ, theo thứ tự của {@code app.locales}; {@code null}: ngôn ngữ
 *     đó chưa có
 * @param largeSuitcases 0–9; {@code null}: chưa ai lưu
 * @param smallBags 0–9; {@code null}: chưa ai lưu
 * @param amenities các tiện nghi đang bật
 * @param version gửi lại trong {@code PUT} (NFR7)
 * @param savedAt lần lưu cuối trên admin; {@code null}: chưa ai lưu
 */
public record AdminVehicleType(
    @Schema(
            example = "seat-4",
            allowableValues = {"seat-4", "seat-7"})
        String code,
    @Schema(example = "4") int seats,
    @Schema(example = "3") int passengers,
    @Schema(nullable = true) CoverImage image,
    @Schema(
            example =
                "{\"en\": \"Toyota Vios, Hyundai Accent or similar\", \"vi\": null, \"ko\": null,"
                    + " \"zh\": null, \"ja\": null, \"fr\": null}")
        Map<String, String> models,
    @Schema(example = "2", nullable = true) Integer largeSuitcases,
    @Schema(example = "2", nullable = true) Integer smallBags,
    @Schema(example = "[\"air-conditioning\", \"wifi\"]") List<String> amenities,
    @Schema(example = "3") long version,
    @Schema(example = "2026-12-30T03:42:00Z", nullable = true) Instant savedAt) {

  public AdminVehicleType {
    models = Collections.unmodifiableMap(new LinkedHashMap<>(models));
  }
}
