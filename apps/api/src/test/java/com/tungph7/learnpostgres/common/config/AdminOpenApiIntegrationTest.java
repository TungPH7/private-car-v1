package com.tungph7.learnpostgres.common.config;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.test.web.servlet.MockMvc;

import com.tungph7.learnpostgres.AbstractContainerBaseTest;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

/**
 * Mã lỗi mà OpenAPI khai cho các endpoint admin, đọc từ {@code /v3/api-docs} do springdoc sinh trên
 * context thật. Khai thiếu hay sai không làm test nào khác đỏ: app chạy đúng, chỉ tài liệu sai.
 */
@SpringBootTest
@AutoConfigureMockMvc
class AdminOpenApiIntegrationTest extends AbstractContainerBaseTest {

  private static final String ADMIN = "/api/v1/admin";
  private static final String PROBLEM_REF = "#/components/schemas/ProblemDetail";

  @Autowired MockMvc mockMvc;
  @Autowired ObjectMapper objectMapper;

  private JsonNode apiDocs;

  @BeforeEach
  void readApiDocs() throws Exception {
    String json =
        mockMvc
            .perform(get("/v3/api-docs"))
            .andExpect(status().isOk())
            .andReturn()
            .getResponse()
            .getContentAsString(StandardCharsets.UTF_8);
    apiDocs = objectMapper.readTree(json);
  }

  /** 404 / 409 / 503 chỉ khai ở đúng những thao tác ném chúng, body là ProblemDetail. */
  @Test
  @DisplayName(
      "404 ở đọc, lưu, xóa địa điểm và đọc, lưu tuyến, tour, trang thông tin và loại xe, lưu và xóa"
          + " câu FAQ, đọc ảnh chân dung; 409 ở thứ tự tuyến và tour, thêm, lưu tuyến và tour, lưu"
          + " và xóa địa điểm, lưu tỷ giá, bảng gói thuê theo giờ, trang thông tin, loại xe, thương"
          + " hiệu và kênh liên hệ, thêm và lưu câu FAQ, lưu danh sách FAQ; 503 ở tải ảnh và ảnh"
          + " chân dung lên")
  void errorStatusesWhereTheyHappen() {
    Map<String, List<String>> expected =
        Map.of(
            "404",
            List.of(
                "get /places/{placeId}",
                "put /places/{placeId}",
                "delete /places/{placeId}",
                "get /routes/{routeId}",
                "put /routes/{routeId}",
                "get /tours/{tourId}",
                "put /tours/{tourId}",
                "get /info-pages/{page}",
                "put /info-pages/{page}",
                "put /faq-items/{itemId}",
                "delete /faq-items/{itemId}",
                "get /driver-photos/{file}",
                "get /vehicle-types/{code}",
                "put /vehicle-types/{code}",
                "get /drivers/{driverId}",
                "put /drivers/{driverId}"),
            "409",
            List.of(
                "put /route-order",
                "put /tour-order",
                "post /routes",
                "put /routes/{routeId}",
                "post /tours",
                "put /tours/{tourId}",
                "put /places/{placeId}",
                "delete /places/{placeId}",
                "put /exchange-rate",
                "put /hourly-packages",
                "put /contact-settings",
                "put /info-pages/{page}",
                "post /faq-items",
                "put /faq-items/{itemId}",
                "put /faq-list",
                "put /brand",
                "put /vehicle-types/{code}",
                "put /drivers/{driverId}"),
            "503",
            List.of("post /images", "post /driver-photos"));

    expected.forEach(
        (code, operations) -> {
          List<String> declared = new ArrayList<>();
          for (Map.Entry<String, JsonNode> path : apiDocs.path("paths").properties()) {
            if (!path.getKey().startsWith(ADMIN)) {
              continue;
            }
            for (Map.Entry<String, JsonNode> operation : path.getValue().properties()) {
              JsonNode response = operation.getValue().path("responses").path(code);
              if (!response.isMissingNode()) {
                declared.add(operation.getKey() + " " + path.getKey().substring(ADMIN.length()));
                assertThat(
                        response
                            .path("content")
                            .path("application/problem+json")
                            .path("schema")
                            .path("$ref")
                            .asString())
                    .isEqualTo(PROBLEM_REF);
              }
            }
          }
          assertThat(declared).as(code).containsExactlyInAnyOrderElementsOf(operations);
        });
  }
}
