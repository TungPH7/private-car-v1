package com.tungph7.learnpostgres.infrastructure.web;

import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * Webhook làm mới của web — prefix {@code app.web.revalidate}.
 *
 * <p>{@code url} đọc từ {@code APP_WEB_REVALIDATE_URL}, {@code secret} từ {@code
 * REVALIDATE_SECRET}, một giá trị chung với web (mục Environment Variables của plan PCAR-8). Thiếu
 * hay sai thì app vẫn khởi động: {@link WebRevalidationClient} log ERROR và không gọi web, và cache
 * của web tự hết hạn sau 15 phút.
 */
@ConfigurationProperties(prefix = "app.web.revalidate")
public record WebRevalidationProperties(String url, String secret) {

  /** Không bao giờ in secret, kể cả khi cả record bị log. */
  @Override
  public String toString() {
    String shownSecret = secret == null || secret.isEmpty() ? "<empty>" : "<hidden>";
    return "WebRevalidationProperties[url=" + url + ", secret=" + shownSecret + "]";
  }
}
