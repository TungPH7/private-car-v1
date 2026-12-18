package com.tungph7.learnpostgres.feature.route.repository;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

/**
 * Slug cũ của tuyến, {@code app.route_slug_redirects} (V22; NFR18; mục Database Changes, phần
 * Chuyển hướng slug của plan PCAR-52). Mỗi dòng trỏ tuyến, không trỏ slug, nên một slug cũ chuyển
 * một bước tới slug đang dùng, kể cả khi đổi slug nhiều lần. {@code AdminRouteService} ghi bảng này
 * trong transaction lưu tuyến; {@link PublicRouteQueryRepository#routeIdBySlug} đọc nó.
 */
@Repository
public class RouteSlugRedirectRepository {

  private final JdbcClient jdbc;

  public RouteSlugRedirectRepository(JdbcClient jdbc) {
    this.jdbc = jdbc;
  }

  /**
   * Bỏ dòng chuyển hướng của các slug mà một tuyến vừa lưu đang dùng, của tuyến nào cũng vậy: slug
   * đang dùng thắng slug cũ. Slug cũ của chính tuyến đó, khi nó lấy lại slug ấy, cũng bị bỏ.
   *
   * @param slugByLocale slug đang dùng của mỗi ngôn ngữ có slug
   * @return số dòng bị bỏ
   */
  public int deleteSlugs(Map<String, String> slugByLocale) {
    if (slugByLocale.isEmpty()) {
      return 0;
    }
    List<Object[]> pairs = new ArrayList<>();
    slugByLocale.forEach((locale, slug) -> pairs.add(new Object[] {locale, slug}));
    return jdbc.sql("DELETE FROM app.route_slug_redirects WHERE (locale, slug) IN (:pairs)")
        .param("pairs", pairs)
        .update();
  }

  /**
   * Cho mỗi slug cũ trỏ tuyến {@code routeId}. Một dòng có sẵn của cùng slug, sót lại từ trước khi
   * có luật "slug đang dùng thắng", chuyển sang tuyến này: tuyến này vừa giữ slug đó.
   *
   * @param oldSlugByLocale slug mà lần lưu bỏ, theo ngôn ngữ
   */
  public void redirect(UUID routeId, Map<String, String> oldSlugByLocale) {
    oldSlugByLocale.forEach(
        (locale, slug) ->
            jdbc.sql(
                    """
                    INSERT INTO app.route_slug_redirects (locale, slug, route_id)
                    VALUES (:locale, :slug, :route)
                    ON CONFLICT (locale, slug)
                    DO UPDATE SET route_id = EXCLUDED.route_id, created_at = now()
                    """)
                .param("locale", locale)
                .param("slug", slug)
                .param("route", routeId)
                .update());
  }
}
