package com.tungph7.learnpostgres.feature.site.service;

import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

import com.tungph7.learnpostgres.feature.site.service.HolidayThemeService.HolidayThemeChanged;
import com.tungph7.learnpostgres.infrastructure.web.RevalidationTag;
import com.tungph7.learnpostgres.infrastructure.web.WebRevalidationClient;

/**
 * Nhờ web làm mới tag {@code holiday-theme} sau khi transaction đổi theme commit (mục Webhook làm
 * mới của plan PCAR-8): web không bao giờ lấy theme mà DB chưa giữ.
 *
 * <p>Chạy bất đồng bộ: {@link WebRevalidationClient#revalidate} gọi web và thử lại trên một virtual
 * thread riêng, nên response của {@code PUT} không chờ web.
 */
@Component
public class HolidayThemeRevalidation {

  private final WebRevalidationClient webRevalidation;

  public HolidayThemeRevalidation(WebRevalidationClient webRevalidation) {
    this.webRevalidation = webRevalidation;
  }

  @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
  public void onChanged(HolidayThemeChanged event) {
    webRevalidation.revalidate(RevalidationTag.HOLIDAY_THEME);
  }
}
