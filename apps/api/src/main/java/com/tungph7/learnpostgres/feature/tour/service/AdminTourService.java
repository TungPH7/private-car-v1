package com.tungph7.learnpostgres.feature.tour.service;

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

import jakarta.persistence.EntityManager;
import jakarta.persistence.LockModeType;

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
import com.tungph7.learnpostgres.feature.route.service.RoutesChanged;
import com.tungph7.learnpostgres.feature.tour.domain.Tour;
import com.tungph7.learnpostgres.feature.tour.domain.TourContent;
import com.tungph7.learnpostgres.feature.tour.dto.AdminTour;
import com.tungph7.learnpostgres.feature.tour.dto.AdminTourListResponse;
import com.tungph7.learnpostgres.feature.tour.dto.TourInput;
import com.tungph7.learnpostgres.feature.tour.dto.UpdateTourInput;
import com.tungph7.learnpostgres.feature.tour.repository.AdminTourQueryRepository;
import com.tungph7.learnpostgres.feature.tour.repository.TourRepository;
import com.tungph7.learnpostgres.feature.tour.repository.TourSlugRedirectRepository;
import com.tungph7.learnpostgres.feature.tour.service.TourInputRules.Known;

/**
 * Tour của admin (API Contract "Tour của admin" của plan PCAR-104; AC9, AC14 tới AC16, AC18, NFR9):
 * danh sách, thứ tự trên web, một tour, thêm và sửa. {@code SecurityConfig} đòi quyền {@code
 * tour:manage}.
 *
 * <p>Một lần lưu là một transaction (NFR15): tour, giá, 6 bản dịch, lịch trình cùng chữ của nó, gắn
 * ảnh bìa mới và cho ảnh bìa cũ thôi dùng, và chuyển hướng slug. Lỗi ở bất kỳ bước nào thì không gì
 * đổi.
 *
 * <p>Log ghi tài khoản, hành động và id, không ghi chữ.
 */
@Service
public class AdminTourService {

  private static final Logger log = LoggerFactory.getLogger(AdminTourService.class);

  /** Tên trường của body, {@code field} của lỗi kiểm dữ liệu. */
  private static final String TOUR_IDS_FIELD = "tourIds";

  /** Tên của ô ảnh bìa trong request, {@code field} của lỗi khi ảnh không gắn được. */
  private static final String COVER_IMAGE_ID_FIELD = "coverImageId";

  /** UNIQUE {@code (locale, slug)} của {@code app.tour_translations} (V23). */
  private static final String SLUG_UNIQUE = "tour_translations_locale_slug_unique";

  /** Phần Detail của Postgres cho lỗi đó: {@code Key (locale, slug)=(en, hue-city-tour) …}. */
  private static final Pattern SLUG_KEY =
      Pattern.compile("\\(locale, slug\\)=\\(([a-z]{2,3}), ([a-z0-9]+(?:-[a-z0-9]+)*)\\)");

  private final AdminTourQueryRepository repository;
  private final TourRepository tours;
  private final TourSlugRedirectRepository redirects;
  private final ImageService images;
  private final EntityManager entityManager;
  private final ApplicationEventPublisher events;
  private final Clock clock;

  public AdminTourService(
      AdminTourQueryRepository repository,
      TourRepository tours,
      TourSlugRedirectRepository redirects,
      ImageService images,
      EntityManager entityManager,
      ApplicationEventPublisher events,
      Clock clock) {
    this.repository = repository;
    this.tours = tours;
    this.redirects = redirects;
    this.images = images;
    this.entityManager = entityManager;
    this.events = events;
    this.clock = clock;
  }

  /**
   * Mọi tour theo {@code position}, kể cả tour Ẩn. REPEATABLE READ: các truy vấn thấy cùng một bản
   * dữ liệu, nên giá và bản Đã đăng khớp với tour dù admin khác vừa lưu giữa hai truy vấn.
   */
  @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
  public AdminTourListResponse list() {
    return new AdminTourListResponse(repository.toursByPosition());
  }

  /**
   * Lưu thứ tự mới của mọi tour trong một transaction, rồi báo {@link RoutesChanged}: web làm mới
   * tag {@code routes} sau khi commit (NFR2).
   *
   * <p>Khóa mọi dòng của {@code app.tours} trước khi so, nên hai lần lưu cùng lúc chạy lần lượt.
   * Tập tour của body phải đúng tập trong DB; khác, như khi một tour vừa được thêm ở tab khác, thì
   * không gì đổi. Thứ tự đang dùng thì không ghi gì và không nhờ web làm mới.
   *
   * @param changedBy tài khoản của access token
   * @param tourIds mọi tour, mỗi tour một lần, theo thứ tự mới
   * @throws BadRequestException {@link ErrorCode#VALIDATION_FAILED} khi một tour có mặt hai lần
   * @throws ConflictException {@link ErrorCode#TOUR_ORDER_STALE} khi tập tour khác tập trong DB
   */
  @Transactional
  public void reorder(UUID changedBy, List<UUID> tourIds) {
    rejectRepeatedTours(tourIds);
    List<UUID> current = repository.lockTourIds();
    if (!Set.copyOf(current).equals(Set.copyOf(tourIds))) {
      throw new ConflictException(
          ErrorCode.TOUR_ORDER_STALE,
          "The tours of the order differ from the saved tours: reload the list and try again.");
    }
    if (current.equals(tourIds)) {
      return;
    }
    repository.reorder(tourIds, changedBy.toString());
    events.publishEvent(new RoutesChanged());
    log.info("Tour order changed by {}: {}", changedBy, tourIds);
  }

  /**
   * Tour {@code id} như form sửa đọc. REPEATABLE READ: các truy vấn thấy cùng một bản dữ liệu.
   *
   * @throws NotFoundException {@code RESOURCE_NOT_FOUND} khi không có tour {@code id}
   */
  @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
  public AdminTour get(UUID id) {
    return view(id);
  }

  /**
   * Thêm một tour, đứng cuối trên web, rồi nhờ web làm mới sau khi commit.
   *
   * @param createdBy tài khoản của access token
   * @throws BadRequestException {@code VALIDATION_FAILED} khi một ô sai, hay ảnh bìa không gắn
   *     được; không gì được lưu
   * @throws ConflictException {@code TOUR_SLUG_TAKEN} khi một slug là slug của tour khác ở cùng
   *     ngôn ngữ; không gì được lưu
   */
  @Transactional
  public AdminTour create(UUID createdBy, TourInput input) {
    TourContent content = TourInputRules.check(input, known(input));
    Map<String, String> slugs = slugsOf(content);
    rejectTakenSlugs(null, slugs);
    Tour tour = new Tour(content, repository.nextPosition(), now());
    images.replace(null, content.coverImageId(), COVER_IMAGE_ID_FIELD, createdBy);
    flush(() -> tours.saveAndFlush(tour));
    redirects.deleteSlugs(slugs);
    events.publishEvent(new RoutesChanged());
    log.info("Tour {} created by {}", tour.getId(), createdBy);
    return view(tour.getId());
  }

  /**
   * Sửa tour {@code id} với nội dung đầy đủ của form, rồi nhờ web làm mới sau khi commit. Thứ tự
   * trên web giữ nguyên.
   *
   * <p>{@code version} tăng ở mọi lần lưu, kể cả khi chỉ chữ của một dòng lịch trình đổi (NFR9), và
   * response mang {@code version} sau lần lưu, để form lưu tiếp được. Vì vậy force increment chạy
   * ngay, {@code PESSIMISTIC_FORCE_INCREMENT}: {@code OPTIMISTIC_FORCE_INCREMENT} chỉ tăng ngay
   * trước khi commit, sau khi response đã đọc {@code version}. Hibernate tăng thêm một lần khi
   * flush phần tour đổi, nên một lần lưu có thể tăng hai.
   *
   * <p>Chuyển hướng slug (NFR16): slug cũ của bản dịch đã từng được đăng trỏ tới tour; slug của lần
   * lưu bỏ dòng chuyển hướng trùng nó, của tour nào cũng vậy. Hai việc chạy sau khi bản dịch đã
   * flush, nên lần lưu đua nhau cho một slug bị UNIQUE {@code (locale, slug)} chặn trước.
   *
   * @param updatedBy tài khoản của access token
   * @throws BadRequestException {@code VALIDATION_FAILED} khi một ô sai, hay ảnh bìa không gắn được
   * @throws NotFoundException {@code RESOURCE_NOT_FOUND} khi không có tour {@code id}
   * @throws ConflictException {@code OPTIMISTIC_LOCK_CONFLICT} khi tour đã được lưu từ lúc form đọc
   *     {@code version}; {@code TOUR_SLUG_TAKEN} khi một slug là slug của tour khác ở cùng ngôn ngữ
   */
  @Transactional
  public AdminTour update(UUID updatedBy, UUID id, UpdateTourInput input) {
    TourContent content = TourInputRules.check(input, known(input.tour()));
    Tour tour = tours.findForUpdate(id).orElseThrow(AdminTourService::notFound);
    if (!tour.getVersion().equals(input.version())) {
      throw new ConflictException(
          ErrorCode.OPTIMISTIC_LOCK_CONFLICT,
          "This tour was saved somewhere else since the form was opened: reload it and edit it"
              + " again.");
    }
    entityManager.lock(tour, LockModeType.PESSIMISTIC_FORCE_INCREMENT);
    Map<String, String> slugs = slugsOf(content);
    rejectTakenSlugs(id, slugs);
    Map<String, String> retiredSlugs = tour.slugsRetiredBy(content);
    images.replace(tour.getCoverImageId(), content.coverImageId(), COVER_IMAGE_ID_FIELD, updatedBy);
    tour.apply(content, now());
    flush(tours::flush);
    redirects.deleteSlugs(slugs);
    redirects.redirect(id, retiredSlugs);
    events.publishEvent(new RoutesChanged());
    log.info(
        "Tour {} updated by {} to version {}, {} old slug(s) redirected",
        id,
        updatedBy,
        tour.getVersion(),
        retiredSlugs.size());
    return view(id);
  }

  /** Ngôn ngữ, loại xe, và những địa điểm có thật trong các id của request, đã khóa. */
  private Known known(TourInput input) {
    return new Known(
        repository.locales(),
        repository.vehicleTypes(),
        repository.lockPlaces(TourInputRules.placeIds(input)));
  }

  /**
   * 409 khi một slug của lần lưu đang là slug của tour khác ở cùng ngôn ngữ, ngôn ngữ đầu tiên
   * trước.
   *
   * @param tourId tour đang sửa, slug của chính nó không tính; {@code null} khi thêm
   */
  private void rejectTakenSlugs(UUID tourId, Map<String, String> slugs) {
    repository.slugHolders(slugs).stream()
        .filter(holder -> !holder.tourId().equals(tourId))
        .findFirst()
        .ifPresent(
            holder -> {
              throw slugTaken(holder.locale(), holder.slug());
            });
  }

  /**
   * Ghi xuống DB. Lần lưu đua nhau, khi tour khác vừa commit cùng slug sau lần kiểm của {@link
   * #rejectTakenSlugs}, bị UNIQUE {@code (locale, slug)} chặn ở đây, và cũng thành 409 {@code
   * TOUR_SLUG_TAKEN}.
   */
  private static void flush(Runnable flush) {
    try {
      flush.run();
    } catch (DataIntegrityViolationException e) {
      throw takenSlug(e).<RuntimeException>map(taken -> taken).orElse(e);
    }
  }

  /**
   * {@code TOUR_SLUG_TAKEN} của một lỗi UNIQUE {@code (locale, slug)}, với ngôn ngữ và slug từ phần
   * Detail của Postgres; lỗi của ràng buộc khác thì rỗng.
   */
  static Optional<ConflictException> takenSlug(DataIntegrityViolationException e) {
    String message = NestedExceptionUtils.getMostSpecificCause(e).getMessage();
    if (message == null || !message.contains(SLUG_UNIQUE)) {
      return Optional.empty();
    }
    Matcher key = SLUG_KEY.matcher(message);
    return key.find() ? Optional.of(slugTaken(key.group(1), key.group(2))) : Optional.empty();
  }

  private static ConflictException slugTaken(String locale, String slug) {
    ConflictException e =
        new ConflictException(
            ErrorCode.TOUR_SLUG_TAKEN,
            "Another tour uses this slug in this language: choose another slug.");
    e.putProperty("locale", locale);
    e.putProperty("slug", slug);
    return e;
  }

  /** Slug của mỗi ngôn ngữ có slug, theo thứ tự ngôn ngữ. */
  private static Map<String, String> slugsOf(TourContent content) {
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

  /** Tour như {@code get} trả, đọc trong transaction đang chạy. */
  private AdminTour view(UUID id) {
    return repository.find(id).orElseThrow(AdminTourService::notFound);
  }

  private static NotFoundException notFound() {
    return new NotFoundException(ErrorCode.RESOURCE_NOT_FOUND, "No tour has this id.");
  }

  /** Cùng hình {@code errors[]} với lỗi Bean Validation của {@code GlobalExceptionHandler}. */
  private static void rejectRepeatedTours(List<UUID> tourIds) {
    Set<UUID> seen = new HashSet<>();
    for (UUID id : tourIds) {
      if (!seen.add(id)) {
        Map<String, Object> error = new LinkedHashMap<>();
        error.put("field", TOUR_IDS_FIELD);
        error.put("rejectedValue", id.toString());
        error.put("message", "must list each tour once");
        var exception =
            new BadRequestException(
                ErrorCode.VALIDATION_FAILED, "Validation failed for 1 field(s).");
        exception.putProperty("errors", List.of(error));
        throw exception;
      }
    }
  }
}
