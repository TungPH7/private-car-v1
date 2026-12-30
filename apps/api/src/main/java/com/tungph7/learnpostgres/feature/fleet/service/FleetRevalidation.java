package com.tungph7.learnpostgres.feature.fleet.service;

import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

import com.tungph7.learnpostgres.infrastructure.web.RevalidationTag;
import com.tungph7.learnpostgres.infrastructure.web.WebRevalidationClient;

/**
 * Nhờ web làm mới tag {@code fleet} sau khi transaction ghi loại xe hay tài xế commit (NFR4 và mục
 * "Làm mới web" của plan PCAR-154), như {@code RouteRevalidation}: web không bao giờ lấy dữ liệu mà
 * DB chưa giữ. {@link WebRevalidationClient#revalidate} chạy bất đồng bộ, nên response của request
 * ghi không chờ web.
 *
 * <p>Tag đi trong một request riêng: web bản cũ trả 400 cho cả request có tag lạ.
 */
@Component
public class FleetRevalidation {

  private final WebRevalidationClient webRevalidation;

  public FleetRevalidation(WebRevalidationClient webRevalidation) {
    this.webRevalidation = webRevalidation;
  }

  @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
  public void onChanged(FleetChanged event) {
    webRevalidation.revalidate(RevalidationTag.FLEET);
  }
}
