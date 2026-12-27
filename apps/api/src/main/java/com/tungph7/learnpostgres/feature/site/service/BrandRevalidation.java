package com.tungph7.learnpostgres.feature.site.service;

import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

import com.tungph7.learnpostgres.feature.site.service.BrandService.BrandChanged;
import com.tungph7.learnpostgres.infrastructure.web.RevalidationTag;
import com.tungph7.learnpostgres.infrastructure.web.WebRevalidationClient;

/**
 * Nhờ web làm mới tag {@code brand} sau khi transaction lưu thương hiệu commit (mục "Làm mới web"
 * của plan PCAR-152), như {@link HolidayThemeRevalidation}: web không bao giờ lấy tên mà DB chưa
 * giữ, và response của {@code PUT} không chờ web.
 */
@Component
public class BrandRevalidation {

  private final WebRevalidationClient webRevalidation;

  public BrandRevalidation(WebRevalidationClient webRevalidation) {
    this.webRevalidation = webRevalidation;
  }

  @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
  public void onChanged(BrandChanged event) {
    webRevalidation.revalidate(RevalidationTag.BRAND);
  }
}
