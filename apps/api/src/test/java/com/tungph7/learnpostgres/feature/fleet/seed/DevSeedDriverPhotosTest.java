package com.tungph7.learnpostgres.feature.fleet.seed;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.util.List;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;

import javax.imageio.ImageIO;
import javax.sql.DataSource;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.core.io.ClassPathResource;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.jdbc.datasource.init.ResourceDatabasePopulator;
import org.springframework.test.context.event.ApplicationEvents;
import org.springframework.test.context.event.RecordApplicationEvents;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionOperations;
import org.springframework.transaction.support.TransactionTemplate;

import com.tungph7.learnpostgres.AbstractContainerBaseTest;
import com.tungph7.learnpostgres.common.error.BadRequestException;
import com.tungph7.learnpostgres.common.error.ErrorCode;
import com.tungph7.learnpostgres.feature.fleet.dto.DriverListResponse.Driver;
import com.tungph7.learnpostgres.feature.fleet.repository.PublicDriverRepository;
import com.tungph7.learnpostgres.feature.fleet.service.DriverPhotoService;
import com.tungph7.learnpostgres.feature.fleet.service.FleetChanged;

/**
 * Ảnh của ba tài xế mẫu trên Development (PCAR-187; AC21, NFR14 của PCAR-154; bổ sung sau review
 * của PR #134) trên Postgres thật. Context có profile test, nên bean không tự chạy: test chạy seed
 * SQL rồi tự tạo nó. Mỗi test xóa mọi thứ nó ghi.
 */
@SpringBootTest
@AutoConfigureMockMvc
@RecordApplicationEvents
class DevSeedDriverPhotosTest extends AbstractContainerBaseTest {

  private static final String SEED = "db/seed/dev/R__seed_dev_drivers.sql";
  private static final int MAX_FILE_BYTES = 50 * 1024;

  @Autowired JdbcClient jdbc;
  @Autowired DataSource dataSource;
  @Autowired PlatformTransactionManager transactionManager;
  @Autowired ApplicationEventPublisher events;
  @Autowired ApplicationEvents publishedEvents;
  @Autowired DriverPhotoService photos;
  @Autowired PublicDriverRepository drivers;
  @Autowired MockMvc mockMvc;

  private TransactionTemplate transactions;
  private DevSeedDriverPhotos seed;

  @BeforeEach
  void runTheSqlSeed() {
    transactions = new TransactionTemplate(transactionManager);
    seed = new DevSeedDriverPhotos(jdbc, photos, transactions, events);
    transactions.executeWithoutResult(
        status -> new ResourceDatabasePopulator(new ClassPathResource(SEED)).execute(dataSource));
  }

  @AfterEach
  void removeRows() {
    transactions.executeWithoutResult(
        status -> {
          jdbc.sql("DELETE FROM app.drivers").update();
          jdbc.sql("DELETE FROM app.driver_photos").update();
        });
  }

  private List<String> photoKeys() {
    return drivers.visibleDrivers("en").stream().map(driver -> driver.photo().key()).toList();
  }

  private long photoRows() {
    return jdbc.sql("SELECT count(*) FROM app.driver_photos").query(Long.class).single();
  }

  @Test
  @DisplayName("AC21: lúc khởi động, ba tài xế có ảnh 4:5 và hiện trên web; ảnh đọc được công khai")
  void onApplicationReady_showsTheThreeDriversWithTheirPhotos() throws Exception {
    seed.onApplicationReady();

    List<Driver> visible = drivers.visibleDrivers("en");
    assertThat(visible)
        .extracting(Driver::firstName)
        .containsExactly("Demo An", "Demo Bình", "Demo Chi");
    assertThat(visible)
        .allSatisfy(
            driver -> {
              assertThat(driver.photo().width()).isEqualTo(840);
              assertThat(driver.photo().height()).isEqualTo(1050);
            });
    assertThat(photoKeys()).doesNotHaveDuplicates();
    for (String key : photoKeys()) {
      for (String size : List.of("small", "large")) {
        mockMvc
            .perform(get("/api/v1/driver-photos/" + key + "-" + size + ".jpg"))
            .andExpect(status().isOk());
      }
    }
  }

  @Test
  @DisplayName("Seed không tăng version: trên admin vẫn là chưa ai lưu")
  void attach_leavesTheVersionAtZero() {
    seed.attach();

    assertThat(jdbc.sql("SELECT version FROM app.drivers").query(Long.class).list())
        .hasSize(3)
        .containsOnly(0L);
  }

  @Test
  @DisplayName("Khởi động hai lần: giữ nguyên key của ba ảnh, không có ảnh mới nào")
  void attach_twice_keepsThePhotos() {
    assertThat(seed.attach()).isEqualTo(3);
    List<String> first = photoKeys();

    assertThat(seed.attach()).isZero();

    assertThat(photoKeys()).isEqualTo(first);
    assertThat(photoRows()).isEqualTo(3);
  }

  @Test
  @DisplayName("Hai bản api cùng khởi động: mỗi tài xế một ảnh, không ảnh mồ côi nào")
  void attach_onTwoInstancesAtOnce_storesOnePhotoForEachDriver() throws Exception {
    try (ExecutorService executor = Executors.newFixedThreadPool(2)) {
      Future<Integer> one = executor.submit(seed::attach);
      Future<Integer> other = executor.submit(seed::attach);

      assertThat(one.get(60, TimeUnit.SECONDS) + other.get(60, TimeUnit.SECONDS)).isEqualTo(3);
    }

    assertThat(photoKeys()).hasSize(3);
    assertThat(photoRows()).isEqualTo(3);
  }

  @Test
  @DisplayName("NFR14: tài xế đã lưu trên admin không được bật lại hay gắn ảnh lại")
  void attach_skipsADriverSavedOnTheAdmin() {
    transactions.executeWithoutResult(
        status ->
            jdbc.sql("UPDATE app.drivers SET version = 1 WHERE first_name = 'Demo Bình'").update());

    assertThat(seed.attach()).isEqualTo(2);

    assertThat(drivers.visibleDrivers("en"))
        .extracting(Driver::firstName)
        .containsExactly("Demo An", "Demo Chi");
    assertThat(photoRows()).isEqualTo(2);
  }

  @Test
  @DisplayName("Gắn ảnh xong thì nhờ web làm mới; không gắn gì thì không")
  void attach_announcesTheChangeOnlyWhenThereIsOne() {
    seed.attach();
    seed.attach();

    assertThat(publishedEvents.stream(FleetChanged.class)).hasSize(1);
  }

  @Test
  @DisplayName("Một ảnh lỗi: api vẫn khởi động, và không gì được ghi dở")
  void onApplicationReady_whenAPhotoFails_changesNothingAndDoesNotThrow() {
    DriverPhotoService failing = mock();
    when(failing.upload(any(), any()))
        .thenAnswer(call -> photos.upload(call.getArgument(0), call.getArgument(1)))
        .thenThrow(new BadRequestException(ErrorCode.IMAGE_UNREADABLE, "Broken"));

    new DevSeedDriverPhotos(jdbc, failing, transactions, events).onApplicationReady();

    assertThat(drivers.visibleDrivers("en")).isEmpty();
    assertThat(photoRows()).isZero();
  }

  @ParameterizedTest
  @ValueSource(strings = {"demo-an", "demo-binh", "demo-chi"})
  @DisplayName("NFR14: mỗi ảnh thử là JPEG 840 x 1050 px, ≤ 50 KB")
  void everySeedPhoto_isASmallPortrait(String name) throws IOException {
    byte[] file =
        new ClassPathResource("db/seed/dev/driver-photos/" + name + ".jpg").getContentAsByteArray();
    BufferedImage image = ImageIO.read(new ByteArrayInputStream(file));

    assertThat(file.length).isLessThanOrEqualTo(MAX_FILE_BYTES);
    assertThat(image.getWidth()).isEqualTo(840);
    assertThat(image.getHeight()).isEqualTo(1050);
  }

  private ApplicationContextRunner contextWithProfile(String profile) {
    return new ApplicationContextRunner()
        .withInitializer(context -> context.getEnvironment().setActiveProfiles(profile))
        .withBean(JdbcClient.class, () -> mock())
        .withBean(DriverPhotoService.class, () -> mock())
        .withBean(TransactionOperations.class, () -> mock())
        .withUserConfiguration(DevSeedDriverPhotos.class);
  }

  @Test
  @DisplayName("AC21: chỉ profile dev có bean này")
  void bean_withTheDevProfile_exists() {
    contextWithProfile("dev")
        .run(context -> assertThat(context).hasSingleBean(DevSeedDriverPhotos.class));
  }

  @ParameterizedTest
  @ValueSource(strings = {"staging", "prod", "test"})
  @DisplayName("AC21: Staging, Production và test không có bean này")
  void bean_withAnotherProfile_doesNotExist(String profile) {
    contextWithProfile(profile)
        .run(context -> assertThat(context).doesNotHaveBean(DevSeedDriverPhotos.class));
  }
}
