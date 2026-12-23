package com.tungph7.learnpostgres.feature.tour.repository;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

/**
 * Slug cũ của tour, {@code app.tour_slug_redirects} (V23; NFR16; mục Database Changes, phần Chuyển
 * hướng slug của plan PCAR-104). Mỗi dòng trỏ tour, không trỏ slug, nên một slug cũ chuyển một bước
 * tới slug đang dùng, kể cả khi đổi slug nhiều lần. {@code AdminTourService} ghi bảng này trong
 * transaction lưu tour; {@link PublicTourQueryRepository} đọc nó.
 */
@Repository
public class TourSlugRedirectRepository {

  private final JdbcClient jdbc;

  public TourSlugRedirectRepository(JdbcClient jdbc) {
    this.jdbc = jdbc;
  }

  /**
   * Bỏ dòng chuyển hướng của các slug mà một tour vừa lưu đang dùng, của tour nào cũng vậy: slug
   * đang dùng thắng slug cũ. Slug cũ của chính tour đó, khi nó lấy lại slug ấy, cũng bị bỏ.
   *
   * @param slugByLocale slug đang dùng của mỗi ngôn ngữ có slug
   */
  public void deleteSlugs(Map<String, String> slugByLocale) {
    if (slugByLocale.isEmpty()) {
      return;
    }
    List<Object[]> pairs = new ArrayList<>();
    slugByLocale.forEach((locale, slug) -> pairs.add(new Object[] {locale, slug}));
    jdbc.sql("DELETE FROM app.tour_slug_redirects WHERE (locale, slug) IN (:pairs)")
        .param("pairs", pairs)
        .update();
  }

  /**
   * Cho mỗi slug cũ trỏ tour {@code tourId}. {@link #deleteSlugs} đã bỏ mọi dòng của slug đang
   * dùng, nên chỉ dòng nạp thẳng bằng SQL mới trùng slug: nó chuyển sang tour này, vì tour này vừa
   * giữ slug.
   *
   * @param oldSlugByLocale slug mà lần lưu bỏ, theo ngôn ngữ
   */
  public void redirect(UUID tourId, Map<String, String> oldSlugByLocale) {
    oldSlugByLocale.forEach(
        (locale, slug) ->
            jdbc.sql(
                    """
                    INSERT INTO app.tour_slug_redirects (locale, slug, tour_id)
                    VALUES (:locale, :slug, :tour)
                    ON CONFLICT (locale, slug)
                    DO UPDATE SET tour_id = EXCLUDED.tour_id, created_at = now()
                    """)
                .param("locale", locale)
                .param("slug", slug)
                .param("tour", tourId)
                .update());
  }
}
