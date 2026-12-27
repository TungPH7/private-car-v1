package com.tungph7.learnpostgres.feature.infopage.dto;

import java.util.List;

/**
 * Mọi câu hỏi thường gặp của admin, kể cả câu đang tắt (API Contract "FAQ của admin" của
 * docs/specs/PCAR-152/plan.md).
 *
 * @param items theo thứ tự nhóm {@code booking}, {@code prices}, {@code airport}, {@code changes},
 *     rồi thứ tự trong nhóm
 */
public record AdminFaqListResponse(List<AdminFaqItem> items) {

  public AdminFaqListResponse {
    items = List.copyOf(items);
  }
}
