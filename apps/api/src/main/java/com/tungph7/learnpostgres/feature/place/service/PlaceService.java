package com.tungph7.learnpostgres.feature.place.service;

import java.util.List;
import java.util.Locale;
import java.util.Objects;
import java.util.UUID;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionOperations;

import com.tungph7.learnpostgres.common.error.BadRequestException;
import com.tungph7.learnpostgres.common.error.ConflictException;
import com.tungph7.learnpostgres.common.error.ErrorCode;
import com.tungph7.learnpostgres.common.error.NotFoundException;
import com.tungph7.learnpostgres.feature.media.service.ImageService;
import com.tungph7.learnpostgres.feature.place.domain.Place;
import com.tungph7.learnpostgres.feature.place.domain.PlaceContent;
import com.tungph7.learnpostgres.feature.place.dto.AdminPlace;
import com.tungph7.learnpostgres.feature.place.dto.AdminPlaceListResponse;
import com.tungph7.learnpostgres.feature.place.dto.PlaceInput;
import com.tungph7.learnpostgres.feature.place.dto.RouteRef;
import com.tungph7.learnpostgres.feature.place.dto.TourRef;
import com.tungph7.learnpostgres.feature.place.dto.UpdatePlaceInput;
import com.tungph7.learnpostgres.feature.place.repository.PlaceQueryRepository;
import com.tungph7.learnpostgres.feature.place.repository.PlaceRepository;
import com.tungph7.learnpostgres.feature.route.service.RoutesChanged;

/**
 * Địa điểm của admin (API Contract "Địa điểm của admin" của plan PCAR-52; AC35, AC36, AC37, NFR10,
 * NFR17), với phần tour dùng địa điểm của plan PCAR-104 (AC17): danh sách, một địa điểm, thêm, sửa
 * và xóa. {@code SecurityConfig} đòi quyền {@code place:manage}.
 *
 * <p>Một lần lưu là một transaction (NFR17): địa điểm, 6 bản dịch, gắn ảnh mới và cho ảnh cũ thôi
 * dùng. Lỗi ở bất kỳ bước nào thì không gì đổi. Lưu xong, sửa một địa điểm báo {@link
 * RoutesChanged}, nên web làm mới tag {@code routes} sau khi commit: tên, mô tả và đoạn "Đón sân
 * bay" hiện trên trang của mọi tuyến dùng nó (AC36, AC37).
 *
 * <p>Log ghi tài khoản, hành động và id, không ghi chữ (NFR20).
 */
@Service
public class PlaceService {

  private static final Logger log = LoggerFactory.getLogger(PlaceService.class);

  /** Tên của ô ảnh trong request, {@code field} của lỗi khi ảnh không gắn được. */
  static final String IMAGE_ID_FIELD = "imageId";

  /**
   * Khóa ngoại {@code ON DELETE RESTRICT} tới {@code app.places}: của tuyến và điểm dừng (V22), của
   * tour và dòng lịch trình (V23).
   */
  private static final List<String> PLACE_USE_FOREIGN_KEYS =
      List.of(
          "fk_routes_origin_place",
          "fk_routes_destination_place",
          "fk_route_stops_place",
          "fk_tours_start_place",
          "fk_tour_itinerary_items_place");

  private final PlaceRepository places;
  private final PlaceQueryRepository queries;
  private final ImageService images;
  private final ApplicationEventPublisher events;
  private final TransactionOperations transactions;

  public PlaceService(
      PlaceRepository places,
      PlaceQueryRepository queries,
      ImageService images,
      ApplicationEventPublisher events,
      TransactionOperations transactions) {
    this.places = places;
    this.queries = queries;
    this.images = images;
    this.events = events;
    this.transactions = transactions;
  }

  /**
   * Mọi địa điểm. REPEATABLE READ: hai truy vấn thấy cùng một bản dữ liệu, nên tên, số tuyến và số
   * tour khớp với địa điểm dù admin khác vừa lưu giữa chúng.
   */
  @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
  public AdminPlaceListResponse list() {
    return new AdminPlaceListResponse(queries.list());
  }

  /**
   * @throws NotFoundException {@code RESOURCE_NOT_FOUND} khi không có địa điểm {@code id}
   */
  @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
  public AdminPlace get(UUID id) {
    return view(id);
  }

  /**
   * Thêm một địa điểm. Không nhờ web làm mới: chưa tuyến nào dùng địa điểm mới, nên không trang nào
   * đổi.
   *
   * @param createdBy tài khoản của access token
   * @throws BadRequestException {@code VALIDATION_FAILED} khi một ô sai, hay ảnh không gắn được;
   *     không gì được lưu
   */
  @Transactional
  public AdminPlace create(UUID createdBy, PlaceInput input) {
    PlaceContent content = PlaceInputRules.check(input, queries.locales());
    images.replace(null, content.imageId(), IMAGE_ID_FIELD, createdBy);
    Place place = places.saveAndFlush(new Place(content));
    log.info("Place {} created by {}", place.getId(), createdBy);
    return view(place.getId());
  }

  /**
   * Sửa địa điểm {@code id} với nội dung đầy đủ của form. Nội dung đang lưu thì không ghi gì:
   * {@code version} giữ nguyên và web không được nhờ làm mới.
   *
   * @param updatedBy tài khoản của access token
   * @throws BadRequestException {@code VALIDATION_FAILED} khi một ô sai, hay ảnh không gắn được
   * @throws NotFoundException {@code RESOURCE_NOT_FOUND} khi không có địa điểm {@code id}
   * @throws ConflictException {@code OPTIMISTIC_LOCK_CONFLICT} khi địa điểm đã được lưu từ lúc form
   *     đọc {@code version} (NFR10)
   */
  @Transactional
  public AdminPlace update(UUID updatedBy, UUID id, UpdatePlaceInput input) {
    PlaceContent content = PlaceInputRules.check(input, queries.locales());
    Place place = places.findForUpdate(id).orElseThrow(PlaceService::notFound);
    if (!place.getVersion().equals(input.version())) {
      throw new ConflictException(
          ErrorCode.OPTIMISTIC_LOCK_CONFLICT,
          "This place was saved somewhere else since the form was opened: reload it and edit it"
              + " again.");
    }
    if (place.holds(content)) {
      return view(id);
    }
    images.replace(place.getImageId(), content.imageId(), IMAGE_ID_FIELD, updatedBy);
    place.apply(content);
    places.flush();
    events.publishEvent(new RoutesChanged());
    log.info("Place {} updated by {} to version {}", id, updatedBy, place.getVersion());
    return view(id);
  }

  /**
   * Xóa địa điểm {@code id} khi không tuyến hay tour nào dùng nó (AC37 của PCAR-52, AC17 của
   * PCAR-104), trong một transaction (NFR17): ảnh của nó thôi dùng, nên việc dọn xóa ảnh sau 30
   * ngày; bản dịch đi theo ({@code ON DELETE CASCADE}). Xóa xong, web được nhờ làm mới tag {@code
   * routes} sau khi commit.
   *
   * <p>Dòng của địa điểm bị khóa trước khi kiểm, nên một tuyến hay tour không thể bắt đầu dùng nó
   * giữa lúc kiểm và lúc xóa: khóa ngoại của chúng chờ khóa đó. Các khóa ngoại đó vẫn là lớp chặn
   * cuối: chúng làm lệnh xóa lỗi thì transaction đã hỏng, nên các tuyến và tour được đọc lại trong
   * một transaction mới, và câu trả lời vẫn là 409 {@code PLACE_IN_USE}. Vì vậy method này tự mở
   * transaction.
   *
   * @param deletedBy tài khoản của access token
   * @throws NotFoundException {@code RESOURCE_NOT_FOUND} khi không có địa điểm {@code id}
   * @throws ConflictException {@code PLACE_IN_USE}, với {@code routes} và {@code tours} là các
   *     tuyến và tour dùng nó, khi nó là điểm đi, điểm đến hay điểm dừng của một tuyến, thành phố
   *     xuất phát hay một dòng lịch trình của một tour; không gì đổi
   */
  public void delete(UUID deletedBy, UUID id) {
    try {
      transactions.executeWithoutResult(status -> deleteUnused(deletedBy, id));
    } catch (DataIntegrityViolationException e) {
      if (!isPlaceUseForeignKey(e)) {
        throw e;
      }
      List<RouteRef> routes = transactions.execute(status -> queries.usedByRoutes(id));
      List<TourRef> tours = transactions.execute(status -> queries.usedByTours(id));
      log.info(
          "Place {} not deleted by {}: a route or a tour took it during the delete", id, deletedBy);
      throw inUse(routes, tours, e);
    }
  }

  private void deleteUnused(UUID deletedBy, UUID id) {
    Place place = places.findForUpdate(id).orElseThrow(PlaceService::notFound);
    List<RouteRef> routes = queries.usedByRoutes(id);
    List<TourRef> tours = queries.usedByTours(id);
    if (!routes.isEmpty() || !tours.isEmpty()) {
      log.info(
          "Place {} not deleted by {}: {} routes and {} tours use it",
          id,
          deletedBy,
          routes.size(),
          tours.size());
      throw inUse(routes, tours, null);
    }
    images.replace(place.getImageId(), null, IMAGE_ID_FIELD, deletedBy);
    places.delete(place);
    places.flush();
    events.publishEvent(new RoutesChanged());
    log.info("Place {} deleted by {}", id, deletedBy);
  }

  /** Chỉ nhìn dòng đầu của thông điệp của Postgres, nơi có tên khóa ngoại. */
  private static boolean isPlaceUseForeignKey(DataIntegrityViolationException e) {
    String message = String.valueOf(e.getMostSpecificCause().getMessage());
    String primaryLine = message.lines().findFirst().orElse("").toLowerCase(Locale.ROOT);
    return PLACE_USE_FOREIGN_KEYS.stream().anyMatch(primaryLine::contains);
  }

  private static ConflictException inUse(
      List<RouteRef> routes, List<TourRef> tours, Throwable cause) {
    var exception =
        new ConflictException(
            ErrorCode.PLACE_IN_USE,
            "Routes or tours use this place, as their origin, destination, stop, start place or"
                + " itinerary item: change them first.",
            cause);
    exception.putProperty("routes", Objects.requireNonNullElse(routes, List.of()));
    exception.putProperty("tours", Objects.requireNonNullElse(tours, List.of()));
    return exception;
  }

  /** Địa điểm như {@code get} trả, đọc trong transaction đang chạy. */
  private AdminPlace view(UUID id) {
    return queries.find(id).orElseThrow(PlaceService::notFound);
  }

  private static NotFoundException notFound() {
    return new NotFoundException(ErrorCode.RESOURCE_NOT_FOUND, "No place has this id.");
  }
}
