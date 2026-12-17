package com.tungph7.learnpostgres.feature.route.service;

import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

import com.tungph7.learnpostgres.infrastructure.web.RevalidationTag;
import com.tungph7.learnpostgres.infrastructure.web.WebRevalidationClient;

/**
 * Nhờ web làm mới tag {@code routes} sau khi transaction ghi dữ liệu tuyến commit (mục "Làm mới
 * web: một tag routes" của plan PCAR-52), như {@code HolidayThemeRevalidation}: web không bao giờ
 * lấy dữ liệu mà DB chưa giữ.
 *
 * <p>Chạy bất đồng bộ: {@link WebRevalidationClient#revalidate} gọi web và thử lại trên một virtual
 * thread riêng, nên response của request ghi không chờ web.
 */
@Component
public class RouteRevalidation {

  private final WebRevalidationClient webRevalidation;

  public RouteRevalidation(WebRevalidationClient webRevalidation) {
    this.webRevalidation = webRevalidation;
  }

  @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
  public void onChanged(RoutesChanged event) {
    webRevalidation.revalidate(RevalidationTag.ROUTES);
  }
}
