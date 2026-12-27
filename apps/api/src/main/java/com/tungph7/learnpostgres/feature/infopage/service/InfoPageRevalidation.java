package com.tungph7.learnpostgres.feature.infopage.service;

import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

import com.tungph7.learnpostgres.infrastructure.web.RevalidationTag;
import com.tungph7.learnpostgres.infrastructure.web.WebRevalidationClient;

/**
 * Nhờ web làm mới tag {@code info-pages} sau khi transaction ghi trang thông tin hay FAQ commit
 * (mục "Làm mới web" của plan PCAR-152), như {@code RouteRevalidation}: web không bao giờ lấy dữ
 * liệu mà DB chưa giữ. {@link WebRevalidationClient#revalidate} chạy bất đồng bộ, nên response của
 * request ghi không chờ web.
 */
@Component
public class InfoPageRevalidation {

  private final WebRevalidationClient webRevalidation;

  public InfoPageRevalidation(WebRevalidationClient webRevalidation) {
    this.webRevalidation = webRevalidation;
  }

  @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
  public void onChanged(InfoPagesChanged event) {
    webRevalidation.revalidate(RevalidationTag.INFO_PAGES);
  }
}
