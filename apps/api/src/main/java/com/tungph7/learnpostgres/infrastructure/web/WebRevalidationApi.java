package com.tungph7.learnpostgres.infrastructure.web;

import java.util.List;

import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.service.annotation.HttpExchange;
import org.springframework.web.service.annotation.PostExchange;

/**
 * Webhook làm mới của web: {@code POST {APP_WEB_REVALIDATE_URL}} (API Contract "Webhook làm mới của
 * web" của plan PCAR-8). Header {@code Authorization: Bearer <REVALIDATE_SECRET>} là default header
 * của {@code RestClient} mà {@link WebRevalidationClient} dựng.
 */
@HttpExchange(contentType = MediaType.APPLICATION_JSON_VALUE)
interface WebRevalidationApi {

  /** 200 khi web đã làm mới mọi tag; 400, 401, 405, 503 theo API Contract. */
  @PostExchange
  ResponseEntity<Void> revalidate(@RequestBody RevalidateRequest request);

  /** 1–10 tag, không trùng, trong danh sách cho phép của web. */
  record RevalidateRequest(List<String> tags) {}
}
