package com.tungph7.learnpostgres.feature.fleet.integration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsString;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.io.ByteArrayInputStream;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpRequest.BodyPublishers;
import java.net.http.HttpResponse;
import java.net.http.HttpResponse.BodyHandlers;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.UUID;

import javax.imageio.ImageIO;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.RequestBuilder;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

import com.tungph7.learnpostgres.AbstractContainerBaseTest;
import com.tungph7.learnpostgres.feature.auth.AuthFixtures;
import com.tungph7.learnpostgres.feature.auth.domain.UserAccount;
import com.tungph7.learnpostgres.feature.auth.repository.RefreshTokenRepository;
import com.tungph7.learnpostgres.feature.auth.repository.UserAccountRepository;
import com.tungph7.learnpostgres.feature.auth.service.TokenService;
import com.tungph7.learnpostgres.feature.media.service.ImageFixtures;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

/**
 * API ảnh chân dung end-to-end (API Contract "Ảnh chân dung" của docs/specs/PCAR-154/plan.md; NFR6,
 * NFR9, NFR13) trên Postgres thật, với bộ lọc của SecurityConfig và token thật. Ảnh là hình tự vẽ.
 *
 * <p>401 và 403 của mọi path admin nằm ở {@code FleetAccessIntegrationTest}. MockMvc không đọc
 * multipart như Tomcat, nên giới hạn 10 MB chạy qua HTTP thật tới cổng của server.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@AutoConfigureMockMvc
@ExtendWith(OutputCaptureExtension.class)
class DriverPhotoIntegrationTest extends AbstractContainerBaseTest {

  private static final String UPLOAD = "/api/v1/admin/driver-photos";
  private static final String ADMIN_PHOTOS = UPLOAD + "/";
  private static final String PUBLIC_PHOTOS = "/api/v1/driver-photos/";
  private static final List<String> SIZES = List.of("small", "large");

  private static final int TEN_MB = 10 * 1024 * 1024;

  @LocalServerPort int port;

  @Autowired MockMvc mockMvc;
  @Autowired ObjectMapper json;
  @Autowired JdbcClient jdbc;
  @Autowired PlatformTransactionManager transactionManager;
  @Autowired UserAccountRepository users;
  @Autowired RefreshTokenRepository refreshTokens;
  @Autowired PasswordEncoder passwordEncoder;
  @Autowired TokenService tokenService;

  private String adminBearer;

  @BeforeEach
  void signIn() {
    UserAccount admin =
        AuthFixtures.saveUser(
            users, passwordEncoder, "photo.admin@example.com", "long password", "ADMIN");
    adminBearer = "Bearer " + tokenService.issue(admin).accessToken();
  }

  @AfterEach
  void removeDriversPhotosAndAccounts() {
    inTransaction("DELETE FROM app.drivers");
    inTransaction("DELETE FROM app.driver_photos");
    refreshTokens.deleteAll();
    users.deleteAll();
  }

  // ---- dữ liệu thử --------------------------------------------------------------------

  private void inTransaction(String sql, Object... params) {
    new TransactionTemplate(transactionManager)
        .executeWithoutResult(status -> jdbc.sql(sql).params(params).update());
  }

  /** Dải màu tự vẽ. */
  private static byte[] drawing(int width, int height) {
    return ImageFixtures.jpeg(
        ImageFixtures.rgb(width, height, (x, y) -> (x * 255 / width) << 16 | (y * 255 / height)));
  }

  private RequestBuilder upload(byte[] file) {
    return multipart(UPLOAD)
        .file(new MockMultipartFile("file", "photo.jpg", "image/jpeg", file))
        .header("Authorization", adminBearer);
  }

  private JsonNode uploaded(byte[] file) throws Exception {
    return json.readTree(
        mockMvc
            .perform(upload(file))
            .andExpect(status().isCreated())
            .andReturn()
            .getResponse()
            .getContentAsString(StandardCharsets.UTF_8));
  }

  private void insertVisibleDriver(JsonNode photo) {
    inTransaction(
        """
        INSERT INTO app.drivers (first_name, driving_since, home_place, languages, photo_id,
                                 consented_on, is_visible, position)
        VALUES ('Demo', 2012, 'hue', '{en}', ?, DATE '2026-12-01', true, 1)
        """,
        UUID.fromString(photo.get("id").asString()));
  }

  private long photoRows() {
    return jdbc.sql("SELECT count(*) FROM app.driver_photos").query(Long.class).single();
  }

  private byte[] expectPublic(JsonNode photo, String size) throws Exception {
    return mockMvc
        .perform(get(PUBLIC_PHOTOS + photo.get("key").asString() + "-" + size + ".jpg"))
        .andExpect(status().isOk())
        .andExpect(content().contentType(MediaType.IMAGE_JPEG))
        .andExpect(header().stringValues("Cache-Control", "private, max-age=3600"))
        .andExpect(header().string("X-Robots-Tag", containsString("noindex")))
        .andExpect(header().stringValues("X-Content-Type-Options", "nosniff"))
        .andReturn()
        .getResponse()
        .getContentAsByteArray();
  }

  private String expectNotFound(String path, String authorization) throws Exception {
    var request = get(path);
    if (authorization != null) {
      request.header("Authorization", authorization);
    }
    String body =
        mockMvc
            .perform(request)
            .andExpect(status().isNotFound())
            .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
            .andExpect(jsonPath("$.code").value("RESOURCE_NOT_FOUND"))
            .andExpect(header().string("Cache-Control", containsString("no-store")))
            .andExpect(header().string("X-Robots-Tag", containsString("noindex")))
            .andReturn()
            .getResponse()
            .getContentAsString(StandardCharsets.UTF_8);
    return json.readTree(body).get("detail").asString();
  }

  private void expectNotPublic(JsonNode photo) throws Exception {
    for (String size : SIZES) {
      expectNotFound(PUBLIC_PHOTOS + photo.get("key").asString() + "-" + size + ".jpg", null);
    }
  }

  private byte[] expectAdmin(JsonNode photo, String size) throws Exception {
    return mockMvc
        .perform(
            get(ADMIN_PHOTOS + photo.get("key").asString() + "-" + size + ".jpg")
                .header("Authorization", adminBearer))
        .andExpect(status().isOk())
        .andExpect(content().contentType(MediaType.IMAGE_JPEG))
        .andExpect(header().stringValues("Cache-Control", "no-store"))
        .andExpect(header().string("X-Robots-Tag", containsString("noindex")))
        .andExpect(header().stringValues("X-Content-Type-Options", "nosniff"))
        .andReturn()
        .getResponse()
        .getContentAsByteArray();
  }

  // ---- POST: 201 ------------------------------------------------------------------------

  @Test
  @DisplayName("Tải lên: 201 có đúng id, key, width, height của bản large, và nơi đọc nó")
  void upload_gives201WithThePhotoAndWhereToReadIt() throws Exception {
    var response =
        mockMvc
            .perform(upload(drawing(1600, 2400)))
            .andExpect(status().isCreated())
            .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_JSON))
            .andReturn()
            .getResponse();

    JsonNode body = json.readTree(response.getContentAsString(StandardCharsets.UTF_8));
    assertThat(body.propertyNames()).containsExactly("id", "key", "width", "height");
    assertThat(UUID.fromString(body.get("id").asString()).version()).isEqualTo(7);
    assertThat(body.get("key").asString()).matches("[0-9a-f]{32}");
    assertThat(body.get("width").asInt()).isEqualTo(840);
    assertThat(body.get("height").asInt()).isEqualTo(1050);
    assertThat(response.getHeader("Location"))
        .isEqualTo(ADMIN_PHOTOS + body.get("key").asString() + "-large.jpg");
  }

  @Test
  @DisplayName("Ảnh vừa tải lên: admin đọc được hai cỡ, ≤ 120 KB và ≤ 15 KB; công khai là 404")
  void anUploadedPhoto_isForTheAdminOnly() throws Exception {
    JsonNode photo = uploaded(drawing(1200, 1200));

    byte[] large = expectAdmin(photo, "large");
    byte[] small = expectAdmin(photo, "small");

    assertThat(large.length).isLessThanOrEqualTo(120_000);
    assertThat(small.length).isLessThanOrEqualTo(15_000);
    assertThat(ImageIO.read(new ByteArrayInputStream(large)).getWidth()).isEqualTo(840);
    assertThat(ImageIO.read(new ByteArrayInputStream(small)).getWidth()).isEqualTo(216);
    expectNotPublic(photo);
  }

  @Test
  @DisplayName("Bản lưu trong DB không còn EXIF, GPS hay tên máy ảnh, ở cả hai cỡ")
  void upload_storesNoMetadata() throws Exception {
    uploaded(ImageFixtures.withJpegExif(drawing(400, 400), 1));

    for (String column : List.of("large", "small")) {
      byte[] stored =
          jdbc.sql("SELECT " + column + " FROM app.driver_photos").query(byte[].class).single();
      assertThat(new String(stored, StandardCharsets.ISO_8859_1))
          .doesNotContain("Exif", "TEST-CAMERA", "GPS");
    }
  }

  @Test
  @DisplayName("Log của lần tải lên có id và tài khoản, không có key")
  void upload_logsTheIdWithoutTheKey(CapturedOutput output) throws Exception {
    JsonNode photo = uploaded(drawing(300, 300));

    assertThat(output).contains("Driver photo " + photo.get("id").asString() + " uploaded by ");
    assertThat(output).doesNotContain(photo.get("key").asString());
  }

  // ---- GET công khai ---------------------------------------------------------------------

  @Test
  @DisplayName("Tài xế đang hiện: hai cỡ đọc được không cần token, đúng byte của bản admin")
  void aPhotoOfAVisibleDriver_isPublic() throws Exception {
    JsonNode photo = uploaded(drawing(900, 1000));
    insertVisibleDriver(photo);

    for (String size : SIZES) {
      assertThat(expectPublic(photo, size)).isEqualTo(expectAdmin(photo, size));
    }
  }

  @Test
  @DisplayName("Ẩn tài xế: link cũ 404 ngay, admin vẫn đọc được; bật lại thì ảnh hiện lại")
  void hidingTheDriver_closesThePhotoAtOnce() throws Exception {
    JsonNode photo = uploaded(drawing(400, 500));
    insertVisibleDriver(photo);
    expectPublic(photo, "small");

    inTransaction("UPDATE app.drivers SET is_visible = false");

    expectNotPublic(photo);
    for (String size : SIZES) {
      expectAdmin(photo, size);
    }

    inTransaction("UPDATE app.drivers SET is_visible = true");
    expectPublic(photo, "large");
  }

  @Test
  @DisplayName("Rút đồng ý: link cũ 404 ngay, admin vẫn đọc được")
  void withdrawingConsent_closesThePhotoAtOnce() throws Exception {
    JsonNode photo = uploaded(drawing(400, 500));
    insertVisibleDriver(photo);

    inTransaction("UPDATE app.drivers SET is_visible = false, consented_on = NULL");

    expectNotPublic(photo);
    expectAdmin(photo, "small");
  }

  @Test
  @DisplayName("Đổi ảnh: link cũ 404 ngay, link mới đọc được; xóa ảnh cũ thì admin cũng nhận 404")
  void replacingThePhoto_closesTheOldOneAtOnce() throws Exception {
    JsonNode old = uploaded(drawing(400, 500));
    insertVisibleDriver(old);
    JsonNode next = uploaded(drawing(500, 500));

    inTransaction(
        "UPDATE app.drivers SET photo_id = ?", UUID.fromString(next.get("id").asString()));

    expectNotPublic(old);
    expectPublic(next, "small");

    inTransaction(
        "DELETE FROM app.driver_photos WHERE id = ?", UUID.fromString(old.get("id").asString()));
    expectNotFound(ADMIN_PHOTOS + old.get("key").asString() + "-small.jpg", adminBearer);
  }

  @Test
  @DisplayName("404 của ảnh đang ẩn, chưa gắn và key lạ nói cùng một câu")
  void everyNotFoundSaysTheSame() throws Exception {
    JsonNode hidden = uploaded(drawing(300, 300));
    insertVisibleDriver(hidden);
    inTransaction("UPDATE app.drivers SET is_visible = false");
    JsonNode unattached = uploaded(drawing(320, 320));

    String ofHidden =
        expectNotFound(PUBLIC_PHOTOS + hidden.get("key").asString() + "-small.jpg", null);
    String ofUnattached =
        expectNotFound(PUBLIC_PHOTOS + unattached.get("key").asString() + "-small.jpg", null);
    String ofUnknown = expectNotFound(PUBLIC_PHOTOS + "0c".repeat(16) + "-small.jpg", null);

    assertThat(List.of(ofHidden, ofUnattached, ofUnknown)).containsOnly(ofUnknown);
  }

  @ParameterizedTest
  @ValueSource(strings = {"-medium.jpg", "-small.png", "-SMALL.jpg", ".jpg", "", "-small.jpg.jpg"})
  @DisplayName("Tên file sai dạng là 404, ở cả hai đường")
  void aMalformedName_is404(String end) throws Exception {
    JsonNode photo = uploaded(drawing(300, 300));
    insertVisibleDriver(photo);

    expectNotFound(PUBLIC_PHOTOS + photo.get("key").asString() + end, null);
    expectNotFound(ADMIN_PHOTOS + photo.get("key").asString() + end, adminBearer);
  }

  // ---- POST: lỗi như POST /api/v1/admin/images, không gì được lưu --------------------------

  private void expectRejected(byte[] file, int status, String code) throws Exception {
    mockMvc
        .perform(upload(file))
        .andExpect(status().is(status))
        .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
        .andExpect(jsonPath("$.code").value(code));

    assertThat(photoRows()).isZero();
  }

  @Test
  @DisplayName("Chữ mang tên .jpg là 400 IMAGE_TYPE_UNSUPPORTED")
  void upload_text_is400() throws Exception {
    expectRejected(
        "this is not an image".getBytes(StandardCharsets.US_ASCII), 400, "IMAGE_TYPE_UNSUPPORTED");
  }

  @Test
  @DisplayName("Ảnh quá 10.000 px là 400 IMAGE_DIMENSIONS_TOO_LARGE")
  void upload_aHugeImage_is400() throws Exception {
    expectRejected(ImageFixtures.pngHeaderOnly(10_001, 100), 400, "IMAGE_DIMENSIONS_TOO_LARGE");
  }

  @Test
  @DisplayName("JPEG hỏng là 400 IMAGE_UNREADABLE")
  void upload_aBrokenJpeg_is400() throws Exception {
    byte[] fake = {(byte) 0xFF, (byte) 0xD8, (byte) 0xFF, 'h', 'e', 'l', 'l', 'o'};

    expectRejected(fake, 400, "IMAGE_UNREADABLE");
  }

  @Test
  @DisplayName("Thiếu phần file là 400 VALIDATION_FAILED ở file")
  void upload_withoutTheFilePart_is400() throws Exception {
    mockMvc
        .perform(
            multipart(UPLOAD)
                .file(new MockMultipartFile("photo", "photo.jpg", "image/jpeg", drawing(8, 8)))
                .header("Authorization", adminBearer))
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.code").value("VALIDATION_FAILED"))
        .andExpect(jsonPath("$.errors[0].field").value("file"));
  }

  @Test
  @DisplayName("Body JSON là 415")
  void upload_asJson_is415() throws Exception {
    mockMvc
        .perform(
            post(UPLOAD)
                .header("Authorization", adminBearer)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{}"))
        .andExpect(status().isUnsupportedMediaType());
  }

  @Test
  @DisplayName("File quá 10 MB là 413 IMAGE_TOO_LARGE, qua HTTP thật")
  void upload_aFileOver10Mb_is413() throws Exception {
    String boundary = "pcar178-" + UUID.randomUUID();
    byte[] head =
        ("--"
                + boundary
                + "\r\nContent-Disposition: form-data; name=\"file\"; filename=\"photo.jpg\""
                + "\r\nContent-Type: image/jpeg\r\n\r\n")
            .getBytes(StandardCharsets.US_ASCII);
    byte[] tail = ("\r\n--" + boundary + "--\r\n").getBytes(StandardCharsets.US_ASCII);
    HttpRequest request =
        HttpRequest.newBuilder(URI.create("http://localhost:" + port + UPLOAD))
            .header("Authorization", adminBearer)
            .header("Content-Type", "multipart/form-data; boundary=" + boundary)
            .POST(BodyPublishers.ofByteArrays(List.of(head, new byte[TEN_MB + 1], tail)))
            .build();

    try (HttpClient client = HttpClient.newHttpClient()) {
      HttpResponse<String> response = client.send(request, BodyHandlers.ofString());

      assertThat(response.statusCode()).isEqualTo(413);
      assertThat(json.readTree(response.body()).get("code").asString())
          .isEqualTo("IMAGE_TOO_LARGE");
    }
    assertThat(photoRows()).isZero();
  }
}
