package com.tungph7.learnpostgres.feature.site.service;

import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

import com.tungph7.learnpostgres.feature.site.service.ContactSettingsService.ContactSettingsChanged;
import com.tungph7.learnpostgres.infrastructure.web.RevalidationTag;
import com.tungph7.learnpostgres.infrastructure.web.WebRevalidationClient;

/**
 * Nhờ web làm mới tag {@code brand} sau khi transaction lưu form kênh liên hệ commit (mục "Làm mới
 * web" của plan PCAR-152): web đọc kênh, tin nhắn và địa chỉ trong cùng một mục cache với tên
 * thương hiệu. Như {@link HolidayThemeRevalidation}, response của {@code PUT} không chờ web.
 */
@Component
public class ContactSettingsRevalidation {

  private final WebRevalidationClient webRevalidation;

  public ContactSettingsRevalidation(WebRevalidationClient webRevalidation) {
    this.webRevalidation = webRevalidation;
  }

  @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
  public void onChanged(ContactSettingsChanged event) {
    webRevalidation.revalidate(RevalidationTag.BRAND);
  }
}
