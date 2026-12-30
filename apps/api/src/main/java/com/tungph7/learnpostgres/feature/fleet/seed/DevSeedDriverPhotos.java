package com.tungph7.learnpostgres.feature.fleet.seed;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.context.annotation.Profile;
import org.springframework.context.event.EventListener;
import org.springframework.core.io.ClassPathResource;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionOperations;

import com.tungph7.learnpostgres.feature.fleet.service.DriverPhotoService;
import com.tungph7.learnpostgres.feature.fleet.service.FleetChanged;

/**
 * Gắn ảnh tự vẽ vào ba tài xế mẫu của Development và bật hiện họ (AC21, NFR14 của PCAR-154;
 * PCAR-187).
 *
 * <p>Ảnh nằm ở {@code db/seed/dev/driver-photos/}, cạnh {@code R__seed_dev_drivers.sql}, nơi tạo ba
 * tài xế đang ẩn. Lúc api sẵn sàng, ảnh đi qua đúng đường tải lên của admin ({@link
 * DriverPhotoService#upload}), vì SQL không nén được hai cỡ. Chỉ tài xế chưa ai lưu trên admin
 * ({@code version = 0}) và chưa có ảnh: khởi động lại không làm gì, và không bật lại người bạn đã
 * ẩn.
 *
 * <p>Tất cả trong một transaction, có khóa dòng của tài xế: hai bản api cùng khởi động không để lại
 * ảnh mồ côi. Lỗi thì không gì được ghi, api vẫn chạy, và lần khởi động sau làm lại.
 *
 * <p>Chỉ có ở profile {@code dev}, như location {@code db/seed/dev} của Flyway: Staging và
 * Production không có tài xế mẫu.
 */
@Component
@Profile("dev")
public class DevSeedDriverPhotos {

  private static final Logger log = LoggerFactory.getLogger(DevSeedDriverPhotos.class);

  private static final String DIRECTORY = "db/seed/dev/driver-photos/";

  /** Id trong {@code R__seed_dev_drivers.sql}, và file ảnh của người đó. */
  private static final Map<UUID, String> FILES =
      Map.of(
          UUID.fromString("01970000-0000-7000-8000-000000001301"), "demo-an.jpg",
          UUID.fromString("01970000-0000-7000-8000-000000001302"), "demo-binh.jpg",
          UUID.fromString("01970000-0000-7000-8000-000000001303"), "demo-chi.jpg");

  /** Log của lần tải lên ghi tài khoản; seed không thuộc tài khoản nào. */
  private static final UUID NO_ACCOUNT = new UUID(0, 0);

  private final JdbcClient jdbc;
  private final DriverPhotoService photos;
  private final TransactionOperations transactions;
  private final ApplicationEventPublisher events;

  public DevSeedDriverPhotos(
      JdbcClient jdbc,
      DriverPhotoService photos,
      TransactionOperations transactions,
      ApplicationEventPublisher events) {
    this.jdbc = jdbc;
    this.photos = photos;
    this.transactions = transactions;
    this.events = events;
  }

  @EventListener(ApplicationReadyEvent.class)
  public void onApplicationReady() {
    try {
      log.info("Dev seed driver photos: {} attached", attach());
    } catch (RuntimeException e) {
      log.warn("Dev seed driver photos were not attached; the next start tries again", e);
    }
  }

  /**
   * Gắn ảnh và bật hiện mọi tài xế mẫu còn chờ ảnh, rồi nhờ web làm mới khi có gì đổi.
   *
   * @return số tài xế vừa có ảnh
   */
  int attach() {
    return Objects.requireNonNull(
        transactions.execute(
            status -> {
              List<UUID> waiting = lockDriversWaitingForAPhoto();
              waiting.forEach(this::attachPhoto);
              if (!waiting.isEmpty()) {
                events.publishEvent(new FleetChanged());
              }
              return waiting.size();
            }));
  }

  private List<UUID> lockDriversWaitingForAPhoto() {
    return jdbc.sql(
            """
            SELECT d.id
            FROM app.drivers d
            WHERE d.id IN (:ids) AND d.version = 0 AND d.photo_id IS NULL
            ORDER BY d.id
            FOR UPDATE
            """)
        .param("ids", FILES.keySet())
        .query(UUID.class)
        .list();
  }

  private void attachPhoto(UUID driver) {
    UUID photo = photos.upload(NO_ACCOUNT, bytesOf(FILES.get(driver))).id();
    jdbc.sql(
            """
            UPDATE app.drivers
            SET photo_id = :photo, is_visible = true, updated_by = 'seed-dev'
            WHERE id = :driver
            """)
        .param("photo", photo)
        .param("driver", driver)
        .update();
  }

  private static byte[] bytesOf(String file) {
    try {
      return new ClassPathResource(DIRECTORY + file).getContentAsByteArray();
    } catch (IOException e) {
      throw new UncheckedIOException(e);
    }
  }
}
