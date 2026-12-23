package com.tungph7.learnpostgres.feature.hourlyhire.integration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.List;
import java.util.UUID;
import java.util.stream.StreamSupport;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

import com.tungph7.learnpostgres.AbstractContainerBaseTest;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

/**
 * {@code GET /api/v1/hourly-packages} end-to-end trên Postgres thật (API Contract "Gói thuê theo
 * giờ công khai" của docs/specs/PCAR-104/plan.md; NFR8): bảng của V23, bộ lọc của SecurityConfig,
 * hình JSON của {@code HourlyPackagesResponse}. Mọi request ở đây không có token.
 *
 * <p>Hai gói của AC11: 4 giờ, 50 km, đủ giá của hai loại xe; và 8 giờ, 100 km, chỉ có giá 4 chỗ.
 */
@SpringBootTest
@AutoConfigureMockMvc
class PublicHourlyPackageIntegrationTest extends AbstractContainerBaseTest {

  private static final String PATH = "/api/v1/hourly-packages";

  private static final UUID FOUR_HOURS = UUID.fromString("01970000-0000-7000-8000-00000000f301");
  private static final UUID EIGHT_HOURS = UUID.fromString("01970000-0000-7000-8000-00000000f302");

  @Autowired MockMvc mockMvc;
  @Autowired ObjectMapper json;
  @Autowired JdbcClient jdbc;
  @Autowired PlatformTransactionManager transactionManager;

  @AfterEach
  void deleteTheTestPackages() {
    inTransaction(
        () -> {
          jdbc.sql("DELETE FROM app.hourly_packages WHERE id IN (:ids)")
              .param("ids", List.of(FOUR_HOURS, EIGHT_HOURS))
              .update();
          jdbc.sql("UPDATE app.usd_exchange_rate SET vnd_per_usd = NULL WHERE id = 1").update();
        });
  }

  @Test
  void get_withoutAPackage_givesAnEmptyListAndANullRate() throws Exception {
    JsonNode body = read();

    assertThat(body.propertyNames()).containsExactlyInAnyOrder("vndPerUsd", "packages");
    assertThat(body.get("vndPerUsd").isNull()).isTrue();
    assertThat(body.get("packages").isArray()).isTrue();
    assertThat(body.get("packages").isEmpty()).isTrue();
  }

  @Test
  void get_listsThePackages_inTheOrderOfTheAdmin() throws Exception {
    inTransaction(
        () -> {
          // Thêm trước, và id nhỏ hơn, nhưng đứng sau theo position.
          createPackage(FOUR_HOURS, 2, 4, 50);
          price(FOUR_HOURS, "seat-4", 800_000, null, null);
          createPackage(EIGHT_HOURS, 1, 8, 100);
          price(EIGHT_HOURS, "seat-4", 1_300_000, null, null);
        });

    assertThat(ids(read().get("packages")))
        .containsExactly(EIGHT_HOURS.toString(), FOUR_HOURS.toString());
  }

  @Test
  void get_givesEachPackageWithTheFieldsOfTheContract_andNoFieldOfTheAdmin() throws Exception {
    createThePackagesOfAc11();

    JsonNode fourHours = read().get("packages").get(0);

    assertThat(fourHours.propertyNames())
        .containsExactlyInAnyOrder("id", "hours", "kmLimit", "prices");
    assertThat(fourHours.get("id").asString()).isEqualTo(FOUR_HOURS.toString());
    assertThat(fourHours.get("hours").asInt()).isEqualTo(4);
    assertThat(fourHours.get("kmLimit").asInt()).isEqualTo(50);
  }

  @Test
  void get_givesThePricesOfAPackage_inTheOrderOfTheVehicleTypes() throws Exception {
    createThePackagesOfAc11();

    JsonNode prices = read().get("packages").get(0).get("prices");

    assertThat(prices).hasSize(2);
    assertThat(prices.get(0).propertyNames())
        .containsExactlyInAnyOrder("vehicleType", "vnd", "extraHourVnd", "extraKmVnd");
    assertThat(prices.get(0).get("vehicleType").asString()).isEqualTo("seat-4");
    assertThat(prices.get(0).get("vnd").asInt()).isEqualTo(800_000);
    assertThat(prices.get(0).get("extraHourVnd").asInt()).isEqualTo(150_000);
    assertThat(prices.get(0).get("extraKmVnd").asInt()).isEqualTo(8_000);
    assertThat(prices.get(1).get("vehicleType").asString()).isEqualTo("seat-7");
    assertThat(prices.get(1).get("vnd").asInt()).isEqualTo(1_000_000);
    assertThat(prices.get(1).get("extraHourVnd").asInt()).isEqualTo(200_000);
    assertThat(prices.get(1).get("extraKmVnd").asInt()).isEqualTo(10_000);
  }

  @Test
  void get_leavesOutAVehicleTypeWithoutAPrice_andGivesNullForAnEmptyExtraPrice() throws Exception {
    createThePackagesOfAc11();

    JsonNode prices = read().get("packages").get(1).get("prices");

    assertThat(prices).hasSize(1);
    assertThat(prices.get(0).get("vehicleType").asString()).isEqualTo("seat-4");
    assertThat(prices.get(0).get("vnd").asInt()).isEqualTo(1_300_000);
    assertThat(prices.get(0).has("extraHourVnd")).isTrue();
    assertThat(prices.get(0).get("extraHourVnd").isNull()).isTrue();
    assertThat(prices.get(0).has("extraKmVnd")).isTrue();
    assertThat(prices.get(0).get("extraKmVnd").isNull()).isTrue();
  }

  @Test
  void get_leavesOutAPackageWithoutAPrice() throws Exception {
    inTransaction(
        () -> {
          createPackage(FOUR_HOURS, 1, 4, 50);
          createPackage(EIGHT_HOURS, 2, 8, 100);
          price(EIGHT_HOURS, "seat-7", 1_600_000, null, null);
        });

    assertThat(ids(read().get("packages"))).containsExactly(EIGHT_HOURS.toString());
  }

  @Test
  void get_givesTheRateOfTheAdmin() throws Exception {
    inTransaction(
        () ->
            jdbc.sql("UPDATE app.usd_exchange_rate SET vnd_per_usd = 26000 WHERE id = 1").update());

    assertThat(read().get("vndPerUsd").asInt()).isEqualTo(26_000);
  }

  @Test
  void get_answersWithNoCacheAsJson() throws Exception {
    mockMvc
        .perform(get(PATH))
        .andExpect(status().isOk())
        .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_JSON))
        .andExpect(header().stringValues("Cache-Control", "no-cache"))
        .andExpect(header().string("X-Robots-Tag", "noindex, nofollow"));
  }

  @Test
  void get_isDocumentedInTheOpenApi() throws Exception {
    JsonNode api = read("/v3/api-docs");

    assertThat(api.get("paths").get(PATH).get("get").get("responses").propertyNames())
        .contains("200");
    assertThat(api.get("components").get("schemas").propertyNames())
        .contains("HourlyPackagesResponse", "HourlyPackage", "HourlyPackagePrice");
  }

  private void createThePackagesOfAc11() {
    inTransaction(
        () -> {
          createPackage(FOUR_HOURS, 1, 4, 50);
          // seat-7 trước: thứ tự trong JSON là position của loại xe, không phải thứ tự thêm.
          price(FOUR_HOURS, "seat-7", 1_000_000, 200_000, 10_000);
          price(FOUR_HOURS, "seat-4", 800_000, 150_000, 8_000);
          createPackage(EIGHT_HOURS, 2, 8, 100);
          price(EIGHT_HOURS, "seat-4", 1_300_000, null, null);
        });
  }

  private void createPackage(UUID id, int position, int hours, int kmLimit) {
    jdbc.sql(
            """
            INSERT INTO app.hourly_packages (id, position, hours, km_limit)
            VALUES (:id, :position, :hours, :km)
            """)
        .param("id", id)
        .param("position", position)
        .param("hours", hours)
        .param("km", kmLimit)
        .update();
  }

  private void price(
      UUID packageId, String vehicleType, int vnd, Integer extraHourVnd, Integer extraKmVnd) {
    jdbc.sql(
            """
            INSERT INTO app.hourly_package_prices
                (package_id, vehicle_type, price_vnd, extra_hour_vnd, extra_km_vnd)
            VALUES (:package, :type, :vnd, :hour, :km)
            """)
        .param("package", packageId)
        .param("type", vehicleType)
        .param("vnd", vnd)
        .param("hour", extraHourVnd)
        .param("km", extraKmVnd)
        .update();
  }

  /** Hikari của app tắt auto-commit: câu ghi cần transaction của chính nó để request thấy. */
  private void inTransaction(Runnable writes) {
    new TransactionTemplate(transactionManager).executeWithoutResult(status -> writes.run());
  }

  private JsonNode read() throws Exception {
    return read(PATH);
  }

  private JsonNode read(String path) throws Exception {
    String body =
        mockMvc
            .perform(get(path))
            .andExpect(status().isOk())
            .andReturn()
            .getResponse()
            .getContentAsString();
    return json.readTree(body);
  }

  private static List<String> ids(JsonNode packages) {
    return StreamSupport.stream(packages.spliterator(), false)
        .map(one -> one.get("id").asString())
        .toList();
  }
}
