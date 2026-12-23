package com.tungph7.learnpostgres.feature.tour.dto;

import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import com.tungph7.learnpostgres.feature.route.dto.PublicRouteListResponse.ImageRef;
import com.tungph7.learnpostgres.feature.route.dto.PublicRouteListResponse.RoutePrice;

import io.swagger.v3.oas.annotations.media.Schema;

/**
 * Body của {@code GET /api/v1/admin/tours} (API Contract "Tour của admin" của
 * docs/specs/PCAR-104/plan.md): mọi tour, kể cả tour Ẩn, theo {@code position}, tức thứ tự trên
 * web.
 */
public record AdminTourListResponse(List<AdminTourListItem> tours) {

  public AdminTourListResponse {
    tours = List.copyOf(tours);
  }

  /**
   * Một dòng của trang Tour trong ngày (ADM-TRIP01).
   *
   * @param position thứ tự trên web; số lớn hơn đứng sau
   * @param names tên tour ở cả 6 ngôn ngữ, kể cả của bản Nháp, theo thứ tự của {@code app.locales};
   *     {@code null} ở ngôn ngữ chưa có tên, để admin chọn tên hiện (ADM-TRIP01.8)
   * @param startPlace tên thành phố xuất phát ở cả 6 ngôn ngữ; tên tiếng Anh ở ngôn ngữ chưa có bản
   *     dịch
   * @param durationMinutes thời lượng, phút
   * @param prices theo {@code position} của loại xe; trống khi tour chưa có giá
   * @param isVisible {@code false}: tour Ẩn, không có trên web ở mọi ngôn ngữ
   * @param publishedLocales ngôn ngữ có bản Đã đăng, theo thứ tự của {@code app.locales}
   * @param coverImage {@code null} khi tour chưa có ảnh bìa
   */
  public record AdminTourListItem(
      UUID id,
      @Schema(example = "1") int position,
      @Schema(example = "{\"en\": \"Hue City Tour\", \"vi\": null}") Map<String, String> names,
      @Schema(example = "{\"en\": \"Hue\", \"vi\": \"Huế\"}") Map<String, String> startPlace,
      @Schema(example = "480") int durationMinutes,
      List<RoutePrice> prices,
      boolean isVisible,
      @Schema(example = "[\"en\", \"vi\"]") List<String> publishedLocales,
      @Schema(nullable = true) ImageRef coverImage) {

    public AdminTourListItem {
      // Không dùng Map.copyOf: names có giá trị null, và thứ tự ngôn ngữ phải giữ.
      names = Collections.unmodifiableMap(new LinkedHashMap<>(names));
      startPlace = Collections.unmodifiableMap(new LinkedHashMap<>(startPlace));
      prices = List.copyOf(prices);
      publishedLocales = List.copyOf(publishedLocales);
    }
  }
}
