package com.tungph7.learnpostgres.feature.fleet.dto;

import java.util.List;
import java.util.UUID;

import com.tungph7.learnpostgres.feature.route.dto.PublicRouteListResponse.ImageRef;

import io.swagger.v3.oas.annotations.media.Schema;

/**
 * Các tài xế đang hiện ở một ngôn ngữ, theo API Contract "Tài xế công khai" của
 * docs/specs/PCAR-154/plan.md. Không có ngày đồng ý, {@code version}, người sửa hay số người đang
 * ẩn (NFR6).
 *
 * @param locale ngôn ngữ được hỏi
 * @param drivers theo thứ tự của admin; trống khi không ai hiện
 */
public record DriverListResponse(@Schema(example = "fr") String locale, List<Driver> drivers) {

  /**
   * Một tài xế đang hiện và còn đồng ý.
   *
   * @param photo web đọc nó ở {@code /driver-photos/{key}-{small|large}.jpg}; rộng và cao là của
   *     bản large
   * @param languages các ngôn ngữ nói được, theo thứ tự en, vi, ko, zh, ja, fr
   * @param drivingSince năm bắt đầu lái; web tính số năm theo giờ Việt Nam
   * @param highlight câu nổi bật, xét bản tiếng Anh riêng với {@code introduction}
   * @param introduction lời giới thiệu, giữ chỗ xuống dòng
   */
  @Schema(name = "PublicDriver")
  public record Driver(
      UUID id,
      @Schema(example = "Demo An") String firstName,
      ImageRef photo,
      @Schema(example = "[\"en\", \"vi\"]") List<String> languages,
      @Schema(example = "2012") int drivingSince,
      @Schema(
              example = "hue",
              allowableValues = {"da-nang", "hoi-an", "hue", "quang-tri", "quang-binh"})
          String homePlace,
      TextInLocale highlight,
      TextInLocale introduction) {}
}
