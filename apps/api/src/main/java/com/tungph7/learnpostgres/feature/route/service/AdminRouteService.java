package com.tungph7.learnpostgres.feature.route.service;

import java.time.Clock;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.core.NestedExceptionUtils;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

import com.tungph7.learnpostgres.common.error.BadRequestException;
import com.tungph7.learnpostgres.common.error.ConflictException;
import com.tungph7.learnpostgres.common.error.ErrorCode;
import com.tungph7.learnpostgres.common.error.NotFoundException;
import com.tungph7.learnpostgres.feature.media.service.ImageService;
import com.tungph7.learnpostgres.feature.route.domain.Route;
import com.tungph7.learnpostgres.feature.route.domain.RouteContent;
import com.tungph7.learnpostgres.feature.route.dto.AdminRoute;
import com.tungph7.learnpostgres.feature.route.dto.AdminRouteListResponse;
import com.tungph7.learnpostgres.feature.route.dto.RouteInput;
import com.tungph7.learnpostgres.feature.route.dto.UpdateRouteInput;
import com.tungph7.learnpostgres.feature.route.repository.AdminRouteQueryRepository;
import com.tungph7.learnpostgres.feature.route.repository.RouteRepository;
import com.tungph7.learnpostgres.feature.route.repository.RouteSlugRedirectRepository;
import com.tungph7.learnpostgres.feature.route.service.RouteInputRules.Known;

/**
 * Tuyến của admin (API Contract "Tuyến của admin" của plan PCAR-52; AC39 tới AC44, NFR10, NFR17):
 * danh sách, thứ tự trên web, một tuyến, thêm và sửa. {@code SecurityConfig} đòi quyền {@code
 * route:manage}.
 *
 * <p>Một lần lưu là một transaction (NFR17): tuyến, giá, điểm dừng, 6 bản dịch, gắn ảnh bìa mới và
 * cho ảnh bìa cũ thôi dùng, và chuyển hướng slug. Lỗi ở bất kỳ bước nào thì không gì đổi. Lưu xong,
 * nó báo {@link RoutesChanged}, nên web làm mới tag {@code routes} sau khi commit (AC30, AC40,
 * AC42, AC43).
 *
 * <p>Chuyển hướng slug (NFR18; mục Database Changes, phần Chuyển hướng slug của plan): đổi slug của
 * một bản dịch đã từng được đăng thì slug cũ trỏ tuyến trong {@code app.route_slug_redirects}, và
 * web trả 308 một bước tới slug đang dùng. Mọi slug mà lần lưu giữ bỏ dòng chuyển hướng cùng ngôn
 * ngữ và slug, của tuyến này hay tuyến khác: slug đang dùng thắng slug cũ.
 *
 * <p>Log ghi tài khoản, hành động và id, không ghi chữ (NFR20).
 */
@Service
public class AdminRouteService {

  private static final Logger log = LoggerFactory.getLogger(AdminRouteService.class);

  /** Tên trường của body, {@code field} của lỗi kiểm dữ liệu. */
  static final String ROUTE_IDS_FIELD = "routeIds";

  /** Tên của ô ảnh bìa trong request, {@code field} của lỗi khi ảnh không gắn được. */
  static final String COVER_IMAGE_ID_FIELD = "coverImageId";

  /** UNIQUE {@code (locale, slug)} của {@code app.route_translations} (V22). */
  static final String SLUG_UNIQUE = "route_translations_locale_slug_unique";

  /** Phần Detail của Postgres cho lỗi đó: {@code Key (locale, slug)=(en, hue-to-hoi-an) …}. */
  private static final Pattern SLUG_KEY =
      Pattern.compile("\\(locale, slug\\)=\\(([a-z]{2,3}), ([a-z0-9]+(?:-[a-z0-9]+)*)\\)");

  private final AdminRouteQueryRepository repository;
  private final RouteRepository routes;
  private final RouteSlugRedirectRepository redirects;
  private final ImageService images;
  private final ApplicationEventPublisher events;
  private final Clock clock;

  public AdminRouteService(
      AdminRouteQueryRepository repository,
      RouteRepository routes,
      RouteSlugRedirectRepository redirects,
      ImageService images,
      ApplicationEventPublisher events,
      Clock clock) {
    this.repository = repository;
    this.routes = routes;
    this.redirects = redirects;
    this.images = images;
    this.events = events;
    this.clock = clock;
  }

  /**
   * Mọi tuyến theo {@code position}, kể cả tuyến Ẩn. REPEATABLE READ: các truy vấn thấy cùng một
   * bản dữ liệu, nên giá và bản Đã đăng khớp với tuyến dù admin khác vừa lưu giữa hai truy vấn.
   */
  @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
  public AdminRouteListResponse list() {
    return new AdminRouteListResponse(repository.routesByPosition());
  }

  /**
   * Lưu thứ tự mới của mọi tuyến trong một transaction.
   *
   * <p>Khóa mọi dòng của {@code app.routes} trước khi so, nên hai lần lưu cùng lúc chạy lần lượt.
   * Tập tuyến của body phải đúng tập trong DB; khác, như khi một tuyến vừa được thêm ở tab khác,
   * thì không gì đổi. Thứ tự mới thì lưu và báo {@link RoutesChanged}; thứ tự đang dùng thì không
   * ghi gì và không nhờ web làm mới.
   *
   * @param changedBy tài khoản của access token
   * @param routeIds mọi tuyến, mỗi tuyến một lần, theo thứ tự mới
   * @throws BadRequestException {@link ErrorCode#VALIDATION_FAILED} khi một tuyến có mặt hai lần
   * @throws ConflictException {@link ErrorCode#ROUTE_ORDER_STALE} khi tập tuyến khác tập trong DB
   */
  @Transactional
  public void reorder(UUID changedBy, List<UUID> routeIds) {
    rejectRepeatedRoutes(routeIds);
    List<UUID> current = repository.lockRouteIds();
    if (!Set.copyOf(current).equals(Set.copyOf(routeIds))) {
      throw new ConflictException(
          ErrorCode.ROUTE_ORDER_STALE,
          "The routes of the order differ from the saved routes: reload the list and try again.");
    }
    if (current.equals(routeIds)) {
      return;
    }
    repository.reorder(routeIds, changedBy.toString());
    events.publishEvent(new RoutesChanged());
  }

  /**
   * Tuyến {@code id} như form sửa đọc. REPEATABLE READ: các truy vấn thấy cùng một bản dữ liệu.
   *
   * @throws NotFoundException {@code RESOURCE_NOT_FOUND} khi không có tuyến {@code id}
   */
  @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
  public AdminRoute get(UUID id) {
    return view(id);
  }

  /**
   * Thêm một tuyến, đứng cuối trên web, rồi nhờ web làm mới sau khi commit. Slug của nó bỏ dòng
   * chuyển hướng của slug cũ trùng nó, nên trang của nó thay cho chuyển hướng tới tuyến khác.
   *
   * @param createdBy tài khoản của access token
   * @throws BadRequestException {@code VALIDATION_FAILED} khi một ô sai, hay ảnh bìa không gắn
   *     được; không gì được lưu
   * @throws ConflictException {@code ROUTE_SLUG_TAKEN} khi một slug là slug của tuyến khác ở cùng
   *     ngôn ngữ; không gì được lưu
   */
  @Transactional
  public AdminRoute create(UUID createdBy, RouteInput input) {
    RouteContent content = RouteInputRules.check(input, known(input));
    Map<String, String> slugs = slugsOf(content);
    rejectTakenSlugs(null, slugs);
    Route route = new Route(content, repository.nextPosition(), now());
    images.replace(null, content.coverImageId(), COVER_IMAGE_ID_FIELD, createdBy);
    flush(() -> routes.saveAndFlush(route), slugs);
    redirects.deleteSlugs(slugs);
    events.publishEvent(new RoutesChanged());
    log.info("Route {} created by {}", route.getId(), createdBy);
    return view(route.getId());
  }

  /**
   * Sửa tuyến {@code id} với nội dung đầy đủ của form. Nội dung đang lưu thì không ghi gì: {@code
   * version} giữ nguyên và web không được nhờ làm mới. Thứ tự trên web giữ nguyên.
   *
   * <p>Slug cũ của bản dịch đã từng được đăng chuyển hướng tới tuyến ({@link
   * Route#slugsRetiredBy}); slug của lần lưu bỏ dòng chuyển hướng trùng nó. Hai việc chạy sau khi
   * bản dịch đã flush, nên lần lưu đua nhau cho một slug bị UNIQUE {@code (locale, slug)} chặn
   * trước khi đụng tới bảng chuyển hướng.
   *
   * @param updatedBy tài khoản của access token
   * @throws BadRequestException {@code VALIDATION_FAILED} khi một ô sai, hay ảnh bìa không gắn được
   * @throws NotFoundException {@code RESOURCE_NOT_FOUND} khi không có tuyến {@code id}
   * @throws ConflictException {@code OPTIMISTIC_LOCK_CONFLICT} khi tuyến đã được lưu từ lúc form
   *     đọc {@code version} (NFR10); {@code ROUTE_SLUG_TAKEN} khi một slug là slug của tuyến khác ở
   *     cùng ngôn ngữ
   */
  @Transactional
  public AdminRoute update(UUID updatedBy, UUID id, UpdateRouteInput input) {
    RouteContent content = RouteInputRules.check(input, known(input.route()));
    Route route = routes.findForUpdate(id).orElseThrow(AdminRouteService::notFound);
    if (!route.getVersion().equals(input.version())) {
      throw new ConflictException(
          ErrorCode.OPTIMISTIC_LOCK_CONFLICT,
          "This route was saved somewhere else since the form was opened: reload it and edit it"
              + " again.");
    }
    Map<String, String> slugs = slugsOf(content);
    rejectTakenSlugs(id, slugs);
    Map<String, String> newSlugs = new LinkedHashMap<>(slugs);
    newSlugs.entrySet().removeAll(route.slugs().entrySet());
    Map<String, String> retiredSlugs = route.slugsRetiredBy(content);
    UUID currentCover = route.getCoverImageId();
    if (!route.apply(content, now())) {
      return view(id);
    }
    images.replace(currentCover, content.coverImageId(), COVER_IMAGE_ID_FIELD, updatedBy);
    flush(routes::flush, newSlugs);
    redirects.deleteSlugs(slugs);
    redirects.redirect(id, retiredSlugs);
    events.publishEvent(new RoutesChanged());
    log.info(
        "Route {} updated by {} to version {}, {} old slug(s) redirected",
        id,
        updatedBy,
        route.getVersion(),
        retiredSlugs.size());
    return view(id);
  }

  /** Ngôn ngữ, loại xe, và những địa điểm có thật trong các id của request, đã khóa. */
  private Known known(RouteInput input) {
    return new Known(
        repository.locales(),
        repository.vehicleTypes(),
        repository.lockPlaces(RouteInputRules.placeIds(input)));
  }

  /**
   * 409 khi một slug của lần lưu đang là slug của tuyến khác ở cùng ngôn ngữ, ngôn ngữ đầu tiên
   * trước. Slug của chính tuyến {@code routeId} không tính.
   *
   * @param routeId tuyến đang sửa; {@code null} khi thêm
   */
  private void rejectTakenSlugs(UUID routeId, Map<String, String> slugs) {
    Optional<AdminRouteQueryRepository.SlugHolder> holder =
        repository.slugHolders(slugs).stream()
            .filter(h -> !h.routeId().equals(routeId))
            .findFirst();
    if (holder.isPresent()) {
      throw slugTaken(holder.get().locale(), holder.get().slug());
    }
  }

  /**
   * Ghi xuống DB. Lần lưu đua nhau, khi tuyến khác vừa commit cùng slug sau lần kiểm của {@link
   * #rejectTakenSlugs}, bị UNIQUE {@code (locale, slug)} chặn ở đây, và cũng thành 409 {@code
   * ROUTE_SLUG_TAKEN}.
   *
   * @param newSlugs slug mà lần lưu này thêm hay đổi, theo thứ tự ngôn ngữ
   */
  private static void flush(Runnable flush, Map<String, String> newSlugs) {
    try {
      flush.run();
    } catch (DataIntegrityViolationException e) {
      Optional<ConflictException> taken = takenSlug(e, newSlugs);
      if (taken.isPresent()) {
        throw taken.get();
      }
      throw e;
    }
  }

  /**
   * {@code ROUTE_SLUG_TAKEN} của một lỗi UNIQUE {@code (locale, slug)}: ngôn ngữ và slug lấy từ
   * phần Detail của Postgres, hay, khi không đọc được nó, là slug mới đầu tiên của lần lưu, vì chỉ
   * slug mới mới có thể trùng. Lỗi của ràng buộc khác thì rỗng.
   */
  static Optional<ConflictException> takenSlug(
      DataIntegrityViolationException e, Map<String, String> newSlugs) {
    String message = NestedExceptionUtils.getMostSpecificCause(e).getMessage();
    if (message == null || !message.contains(SLUG_UNIQUE)) {
      return Optional.empty();
    }
    Matcher key = SLUG_KEY.matcher(message);
    if (key.find()) {
      return Optional.of(slugTaken(key.group(1), key.group(2)));
    }
    return newSlugs.entrySet().stream()
        .findFirst()
        .map(entry -> slugTaken(entry.getKey(), entry.getValue()));
  }

  private static ConflictException slugTaken(String locale, String slug) {
    ConflictException e =
        new ConflictException(
            ErrorCode.ROUTE_SLUG_TAKEN,
            "Another route uses this slug in this language: choose another slug.");
    e.putProperty("locale", locale);
    e.putProperty("slug", slug);
    return e;
  }

  /** Slug của mỗi ngôn ngữ có slug, theo thứ tự ngôn ngữ. */
  private static Map<String, String> slugsOf(RouteContent content) {
    Map<String, String> slugs = new LinkedHashMap<>();
    content
        .translations()
        .forEach(
            (locale, translation) -> {
              if (translation.slug() != null) {
                slugs.put(locale, translation.slug());
              }
            });
    return slugs;
  }

  /** Lúc lưu, tới micro giây như {@code TIMESTAMPTZ}. */
  private Instant now() {
    return Instant.now(clock).truncatedTo(ChronoUnit.MICROS);
  }

  /** Tuyến như {@code get} trả, đọc trong transaction đang chạy. */
  private AdminRoute view(UUID id) {
    return repository.find(id).orElseThrow(AdminRouteService::notFound);
  }

  private static NotFoundException notFound() {
    return new NotFoundException(ErrorCode.RESOURCE_NOT_FOUND, "No route has this id.");
  }

  /** Cùng hình {@code errors[]} với lỗi Bean Validation của {@code GlobalExceptionHandler}. */
  private static void rejectRepeatedRoutes(List<UUID> routeIds) {
    Set<UUID> seen = new HashSet<>();
    for (UUID id : routeIds) {
      if (!seen.add(id)) {
        Map<String, Object> error = new LinkedHashMap<>();
        error.put("field", ROUTE_IDS_FIELD);
        error.put("rejectedValue", id.toString());
        error.put("message", "must list each route once");
        var exception =
            new BadRequestException(
                ErrorCode.VALIDATION_FAILED, "Validation failed for 1 field(s).");
        exception.putProperty("errors", List.of(error));
        throw exception;
      }
    }
  }
}
