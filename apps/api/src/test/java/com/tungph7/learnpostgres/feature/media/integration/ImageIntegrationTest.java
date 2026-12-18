package com.tungph7.learnpostgres.feature.media.integration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.request;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpRequest.BodyPublishers;
import java.net.http.HttpResponse;
import java.net.http.HttpResponse.BodyHandlers;
import java.nio.charset.StandardCharsets;
import java.time.OffsetDateTime;
import java.util.Arrays;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Stream;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.MethodSource;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.RequestBuilder;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockMultipartHttpServletRequestBuilder;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

import com.tungph7.learnpostgres.AbstractContainerBaseTest;
import com.tungph7.learnpostgres.feature.auth.AuthFixtures;
import com.tungph7.learnpostgres.feature.auth.domain.UserAccount;
import com.tungph7.learnpostgres.feature.auth.repository.RefreshTokenRepository;
import com.tungph7.learnpostgres.feature.auth.repository.UserAccountRepository;
import com.tungph7.learnpostgres.feature.auth.service.TokenService;
import com.tungph7.learnpostgres.feature.media.service.ImageFixtures;
import com.tungph7.learnpostgres.infrastructure.media.MediaStorage;
import com.tungph7.learnpostgres.infrastructure.media.MediaStorageException;
import com.tungph7.learnpostgres.infrastructure.media.S3Mock;
import com.tungph7.learnpostgres.infrastructure.media.StoredMedia;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

/**
 * API ảnh end-to-end (API Contract "Ảnh" của docs/specs/PCAR-52/plan.md; AC44, NFR9, NFR13, NFR17):
 * {@code POST /api/v1/admin/images} và {@code GET /api/v1/media/{key}.jpg} trên Postgres thật, với
 * nơi lưu S3 là S3Mock (một bucket riêng cho class này), bộ lọc của SecurityConfig và token thật.
 *
 * <p>MockMvc không đọc multipart như Tomcat, nên giới hạn 10 MB chạy qua HTTP thật tới cổng của
 * server. Nơi lưu là spy: test thấy api có gọi nó hay không, và giả lỗi của S3.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@AutoConfigureMockMvc
class ImageIntegrationTest extends AbstractContainerBaseTest {

  private static final String UPLOAD = "/api/v1/admin/images";
  private static final String MEDIA = "/api/v1/media/";

  /** {@code spring.servlet.multipart.max-file-size: 10MB}: Spring đọc MB là 2²⁰ byte. */
  private static final int TEN_MB = 10 * 1024 * 1024;

  private static final String IMMUTABLE = "public, max-age=31536000, immutable";

  /** Các method có thể ghi ảnh: các ca 401 và 403 gửi kèm một JPEG cho chúng. */
  private static final Set<HttpMethod> WRITING_METHODS =
      Set.of(HttpMethod.POST, HttpMethod.PUT, HttpMethod.PATCH);

  private static final String BUCKET = S3Mock.newBucket();

  @DynamicPropertySource
  static void imagesInS3Mock(DynamicPropertyRegistry registry) {
    registry.add("app.media.storage", () -> "s3");
    registry.add("app.media.s3.bucket", () -> BUCKET);
    registry.add("app.media.s3.region", () -> S3Mock.REGION);
    registry.add("app.media.s3.access-key-id", () -> S3Mock.ACCESS_KEY_ID);
    registry.add("app.media.s3.secret-access-key", () -> S3Mock.SECRET_ACCESS_KEY);
    registry.add("app.media.s3.endpoint", S3Mock::endpoint);
  }

  @LocalServerPort int port;

  @Autowired MockMvc mockMvc;
  @Autowired ObjectMapper json;
  @Autowired JdbcClient jdbc;
  @Autowired PlatformTransactionManager transactionManager;
  @Autowired UserAccountRepository users;
  @Autowired RefreshTokenRepository refreshTokens;
  @Autowired PasswordEncoder passwordEncoder;
  @Autowired TokenService tokenService;

  @MockitoSpyBean MediaStorage storage;

  private UserAccount admin;

  /** Authorization của một quản trị: ADMIN có quyền image:upload của V22. */
  private String adminBearer;

  /** Authorization của một tài khoản CUSTOMER: token hợp lệ, không có quyền image:upload. */
  private String customerBearer;

  @BeforeEach
  void signIn() {
    admin =
        AuthFixtures.saveUser(
            users, passwordEncoder, "image.admin@example.com", "long password", "ADMIN");
    adminBearer = "Bearer " + tokenService.issue(admin).accessToken();
    UserAccount customer =
        AuthFixtures.saveUser(
            users, passwordEncoder, "image.customer@example.com", "long password", "CUSTOMER");
    customerBearer = "Bearer " + tokenService.issue(customer).accessToken();
  }

  @AfterEach
  void removeImagesAndAccounts() {
    // Hikari chạy với auto-commit tắt: ngoài transaction, lệnh xóa không được commit, và dòng ảnh
    // còn lại làm hỏng test sau, như RouteSchemaJdbcTest.seedsNoRoutePlacePriceOrImage.
    new TransactionTemplate(transactionManager)
        .executeWithoutResult(
            status ->
                jdbc.sql("DELETE FROM app.images WHERE created_by = :admin")
                    .param("admin", admin.getId().toString())
                    .update());
    for (StoredMedia object : storage.list("")) {
      storage.delete(object.key());
    }
    refreshTokens.deleteAll();
    users.deleteAll();
  }

  private static byte[] jpeg(int width, int height) {
    return ImageFixtures.jpeg(ImageFixtures.rgb(width, height, (x, y) -> ImageFixtures.RED));
  }

  // ============================================================
  // POST /api/v1/admin/images: 201
  // ============================================================

  @Test
  void upload_aJpeg_gives201WithTheImageAndWhereToReadIt() throws Exception {
    JsonNode body =
        readJson(
            mockMvc
                .perform(upload(adminBearer, jpeg(300, 200)))
                .andExpect(status().isCreated())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_JSON)));

    assertThat(body.propertyNames()).containsExactly("id", "key", "width", "height");
    String key = body.get("key").asString();
    assertThat(key).matches("[0-9a-f]{32}");
    assertThat(UUID.fromString(body.get("id").asString())).isNotNull();
    assertThat(body.get("width").asInt()).isEqualTo(300);
    assertThat(body.get("height").asInt()).isEqualTo(200);
    assertThat(storage.get(key)).isPresent();
  }

  @Test
  void upload_aJpeg_givesTheLocationOfTheImage() throws Exception {
    ResultActions result =
        mockMvc.perform(upload(adminBearer, jpeg(64, 64))).andExpect(status().isCreated());

    String key = readJson(result).get("key").asString();
    result.andExpect(header().string("Location", MEDIA + key + ".jpg"));
  }

  @Test
  void upload_aJpeg_recordsOneUnattachedRowOfTheAdmin() throws Exception {
    JsonNode body =
        readJson(
            mockMvc.perform(upload(adminBearer, jpeg(300, 200))).andExpect(status().isCreated()));
    String key = body.get("key").asString();

    List<Object> row =
        jdbc.sql(
                """
                SELECT storage_key, content_type, width, height, byte_size,
                       attached_at, retired_at, created_by, updated_by
                FROM app.images WHERE id = :id
                """)
            .param("id", UUID.fromString(body.get("id").asString()))
            .query(
                (rs, n) ->
                    Arrays.<Object>asList(
                        rs.getString("storage_key"),
                        rs.getString("content_type"),
                        rs.getInt("width"),
                        rs.getInt("height"),
                        rs.getInt("byte_size"),
                        rs.getObject("attached_at", OffsetDateTime.class),
                        rs.getObject("retired_at", OffsetDateTime.class),
                        rs.getString("created_by"),
                        rs.getString("updated_by")))
            .single();
    String adminId = admin.getId().toString();
    int storedBytes = storage.get(key).orElseThrow().length;
    assertThat(row)
        .containsExactly(key, "image/jpeg", 300, 200, storedBytes, null, null, adminId, adminId);
  }

  @Test
  void upload_aJpegWithExif_storesItWithoutExif() throws Exception {
    byte[] withExif = ImageFixtures.withJpegExif(jpeg(64, 48), 1);
    assertThat(new String(withExif, StandardCharsets.ISO_8859_1)).contains("Exif\0\0");

    String key =
        readJson(mockMvc.perform(upload(adminBearer, withExif)).andExpect(status().isCreated()))
            .get("key")
            .asString();

    byte[] stored = storage.get(key).orElseThrow();
    assertThat(stored).startsWith(0xFF, 0xD8, 0xFF);
    assertThat(new String(stored, StandardCharsets.ISO_8859_1)).doesNotContain("Exif");
  }

  // ============================================================
  // GET /api/v1/media/{key}.jpg
  // ============================================================

  @Test
  void read_anUploadedImage_withoutAToken_givesTheStoredJpegForAYear() throws Exception {
    String key =
        readJson(
                mockMvc.perform(upload(adminBearer, jpeg(120, 80))).andExpect(status().isCreated()))
            .get("key")
            .asString();
    byte[] stored = storage.get(key).orElseThrow();

    byte[] read =
        mockMvc
            .perform(get(MEDIA + key + ".jpg"))
            .andExpect(status().isOk())
            .andExpect(content().contentType(MediaType.IMAGE_JPEG))
            .andExpect(header().string("Cache-Control", IMMUTABLE))
            .andExpect(header().string("X-Content-Type-Options", "nosniff"))
            .andExpect(header().longValue("Content-Length", stored.length))
            .andReturn()
            .getResponse()
            .getContentAsByteArray();

    assertThat(read).isEqualTo(stored);
  }

  @Test
  void read_aWellFormedKeyWithNoImage_is404Problem() throws Exception {
    mockMvc
        .perform(get(MEDIA + "0123456789abcdef0123456789abcdef.jpg"))
        .andExpect(status().isNotFound())
        .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
        .andExpect(jsonPath("$.code").value("RESOURCE_NOT_FOUND"));
  }

  @ParameterizedTest
  @ValueSource(
      strings = {
        "0123456789ABCDEF0123456789ABCDEF.jpg",
        "0123456789abcdef0123456789abcde.jpg",
        "0123456789abcdef0123456789abcdef0.jpg",
        "0123456789abcdef0123456789abcdeg.jpg",
        "0123456789abcdef0123456789abcdef.jpg.jpg",
        "0123456789abcdef0123456789abcdef.png",
        "0123456789abcdef0123456789abcdef.JPG",
        "0123456789abcdef0123456789abcdef",
        ".jpg"
      })
  void read_aMalformedKey_is404WithoutAskingTheStorage(String file) throws Exception {
    mockMvc
        .perform(get(MEDIA + file))
        .andExpect(status().isNotFound())
        .andExpect(jsonPath("$.code").value("RESOURCE_NOT_FOUND"));

    verify(storage, never()).get(anyString());
  }

  /**
   * {@code ../x} không tới controller: bộ lọc tường lửa của Spring Security từ chối đường dẫn chưa
   * chuẩn hóa, có {@code %2F} hay {@code %2E}, bằng 400. Controller cũng trả 404 cho key đó ({@code
   * ImageServiceTest}). Dù cách nào, nơi lưu không được hỏi.
   */
  @ParameterizedTest
  @ValueSource(
      strings = {
        "/api/v1/media/../x.jpg",
        "/api/v1/media/..%2Fx.jpg",
        "/api/v1/media/%2E%2E%2Fx.jpg",
        "/api/v1/media/..%5Cx.jpg",
        "/api/v1/media/./0123456789abcdef0123456789abcdef.jpg"
      })
  void read_aPathThatClimbsOutOfImages_neverReachesTheStorage(String path) throws Exception {
    int status = mockMvc.perform(get(URI.create(path))).andReturn().getResponse().getStatus();

    assertThat(status).isEqualTo(400);
    verify(storage, never()).get(anyString());
  }

  @Test
  void read_whenTheStorageFails_is503() throws Exception {
    doThrow(new MediaStorageException("Cannot read the image", new RuntimeException("S3 down")))
        .when(storage)
        .get(anyString());

    mockMvc
        .perform(get(MEDIA + "0123456789abcdef0123456789abcdef.jpg"))
        .andExpect(status().isServiceUnavailable())
        .andExpect(jsonPath("$.code").value("IMAGE_STORAGE_UNAVAILABLE"));
  }

  // ============================================================
  // POST /api/v1/admin/images: lỗi của ô ảnh, không gì được lưu
  // ============================================================

  /** Đuôi {@code .jpg} và {@code Content-Type: image/jpeg} không được tin (NFR13). */
  @Test
  void upload_textNamedLikeAJpeg_is400ImageTypeUnsupportedAndSavesNothing() throws Exception {
    byte[] text = "this is not an image".getBytes(StandardCharsets.US_ASCII);

    expectRejected(upload(adminBearer, text), 400, "IMAGE_TYPE_UNSUPPORTED");
  }

  @Test
  void upload_aHeaderOver10000Px_is400ImageDimensionsTooLargeAndSavesNothing() throws Exception {
    expectRejected(
        upload(adminBearer, ImageFixtures.pngHeaderOnly(10_001, 100)),
        400,
        "IMAGE_DIMENSIONS_TOO_LARGE");
  }

  @Test
  void upload_aJpegSignatureFollowedByText_is400ImageUnreadableAndSavesNothing() throws Exception {
    byte[] fake = {(byte) 0xFF, (byte) 0xD8, (byte) 0xFF, 'h', 'e', 'l', 'l', 'o'};

    expectRejected(upload(adminBearer, fake), 400, "IMAGE_UNREADABLE");
  }

  /** NFR17: S3 lỗi thì api trả lỗi, và không dòng nào được ghi. */
  @Test
  void upload_whenTheStorageFails_is503AndRecordsNothing() throws Exception {
    doThrow(new MediaStorageException("Cannot write the image", new RuntimeException("S3 down")))
        .when(storage)
        .put(anyString(), any());
    int rowsBefore = imageRows();

    mockMvc
        .perform(upload(adminBearer, jpeg(64, 64)))
        .andExpect(status().isServiceUnavailable())
        .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
        .andExpect(jsonPath("$.code").value("IMAGE_STORAGE_UNAVAILABLE"));

    assertThat(imageRows()).isEqualTo(rowsBefore);
  }

  @Test
  void upload_withoutTheFilePart_is400ValidationFailedOnFile() throws Exception {
    mockMvc
        .perform(
            multipart(UPLOAD)
                .file(new MockMultipartFile("photo", "photo.jpg", "image/jpeg", jpeg(8, 8)))
                .header("Authorization", adminBearer))
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.code").value("VALIDATION_FAILED"))
        .andExpect(jsonPath("$.errors[0].field").value("file"));

    verify(storage, never()).put(anyString(), any());
  }

  @Test
  void upload_asJson_is415() throws Exception {
    mockMvc
        .perform(
            post(UPLOAD)
                .header("Authorization", adminBearer)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"file\":\"x\"}"))
        .andExpect(status().isUnsupportedMediaType())
        .andExpect(jsonPath("$.code").value("UNSUPPORTED_MEDIA_TYPE"));

    verify(storage, never()).put(anyString(), any());
  }

  // ============================================================
  // POST /api/v1/admin/images: giới hạn 10 MB, qua HTTP thật
  // ============================================================

  @Test
  void upload_aFileOver10Mb_is413ImageTooLargeAndSavesNothing() throws Exception {
    int rowsBefore = imageRows();

    HttpResponse<String> response = postOverHttp(adminBearer, new byte[TEN_MB + 1]);

    assertThat(response.statusCode()).isEqualTo(413);
    assertThat(response.headers().firstValue("Content-Type"))
        .hasValueSatisfying(type -> assertThat(type).startsWith("application/problem+json"));
    assertThat(json.readTree(response.body()).get("code").asString()).isEqualTo("IMAGE_TOO_LARGE");
    assertThat(imageRows()).isEqualTo(rowsBefore);
    verify(storage, never()).put(anyString(), any());
  }

  /** Đúng 10 MB thì qua giới hạn của multipart: file toàn byte 0 bị bước nhận dạng từ chối. */
  @Test
  void upload_aFileOfExactly10Mb_passesTheSizeLimit() throws Exception {
    HttpResponse<String> response = postOverHttp(adminBearer, new byte[TEN_MB]);

    assertThat(response.statusCode()).isEqualTo(400);
    assertThat(json.readTree(response.body()).get("code").asString())
        .isEqualTo("IMAGE_TYPE_UNSUPPORTED");
  }

  // ============================================================
  // POST /api/v1/admin/images: body multipart hỏng là lỗi của client, qua HTTP thật
  // ============================================================

  /** Body dừng trước boundary cuối, như một upload bị cắt giữa chừng. */
  @Test
  void upload_aBodyEndingBeforeItsClosingBoundary_is400MalformedRequest() throws Exception {
    String boundary = "pcar96-" + UUID.randomUUID();
    byte[] body =
        ("--"
                + boundary
                + "\r\nContent-Disposition: form-data; name=\"file\"; filename=\"photo.jpg\""
                + "\r\nContent-Type: image/jpeg\r\n\r\nnot the end")
            .getBytes(StandardCharsets.US_ASCII);

    HttpResponse<String> response =
        postRawOverHttp("multipart/form-data; boundary=" + boundary, body);

    assertMalformedMultipart(response);
  }

  @Test
  void upload_aMultipartContentTypeWithoutABoundary_is400MalformedRequest() throws Exception {
    HttpResponse<String> response =
        postRawOverHttp("multipart/form-data", "file=photo".getBytes(StandardCharsets.US_ASCII));

    assertMalformedMultipart(response);
  }

  private void assertMalformedMultipart(HttpResponse<String> response) {
    assertThat(response.statusCode()).isEqualTo(400);
    assertThat(json.readTree(response.body()).get("code").asString())
        .isEqualTo("MALFORMED_REQUEST");
    verify(storage, never()).put(anyString(), any());
  }

  /** Bộ lọc của Spring Security chạy trước khi multipart được đọc. */
  @Test
  void upload_aFileOver10MbWithoutAToken_is401() throws Exception {
    HttpResponse<String> response = postOverHttp(null, new byte[TEN_MB + 1]);

    assertThat(response.statusCode()).isEqualTo(401);
  }

  // ============================================================
  // AC44: 401 và 403, không gì được lưu
  // ============================================================

  @Test
  void upload_withoutAToken_is401AndSavesNothing() throws Exception {
    expectRejected(upload(null, jpeg(64, 64)), 401, "UNAUTHENTICATED");
  }

  @Test
  void upload_withATokenWithoutImageUpload_is403AndSavesNothing() throws Exception {
    expectRejected(upload(customerBearer, jpeg(64, 64)), 403, "ACCESS_DENIED");
  }

  @Test
  void upload_withAnInvalidToken_is401AndSavesNothing() throws Exception {
    expectRejected(upload("Bearer not-a-token", jpeg(64, 64)), 401, "UNAUTHENTICATED");
  }

  /**
   * Mọi method của path tải lên và của path dưới nó ({@code /**} của matcher image:upload). Chỉ
   * POST của path gốc có handler: các ca còn lại không có bộ lọc thì rơi vào {@code /api/**} mở.
   */
  static Stream<Arguments> everyMethodOfTheUploadPaths() {
    return Stream.of(UPLOAD, UPLOAD + "/", UPLOAD + "/x")
        .flatMap(
            path ->
                Stream.of("GET", "POST", "PUT", "PATCH", "DELETE")
                    .map(method -> Arguments.of(HttpMethod.valueOf(method), path)));
  }

  @ParameterizedTest(name = "{0} {1}")
  @MethodSource("everyMethodOfTheUploadPaths")
  void everyMethodOfTheUploadPath_withoutAToken_is401AndSavesNothing(HttpMethod method, String path)
      throws Exception {
    expectRejected(withAnImage(method, path, null), 401, "UNAUTHENTICATED");
  }

  @ParameterizedTest(name = "{0} {1}")
  @MethodSource("everyMethodOfTheUploadPaths")
  void everyMethodOfTheUploadPath_withoutImageUpload_is403AndSavesNothing(
      HttpMethod method, String path) throws Exception {
    expectRejected(withAnImage(method, path, customerBearer), 403, "ACCESS_DENIED");
  }

  // ============================================================
  // Helpers
  // ============================================================

  private static MockMultipartHttpServletRequestBuilder upload(String authorization, byte[] file) {
    MockMultipartHttpServletRequestBuilder request =
        multipart(UPLOAD).file(new MockMultipartFile("file", "photo.jpg", "image/jpeg", file));
    if (authorization != null) {
      request.header("Authorization", authorization);
    }
    return request;
  }

  /**
   * Một request tới {@code path}. POST, PUT và PATCH mang một JPEG trong phần {@code file} như một
   * lần tải lên, vì đó là các method có thể ghi ảnh nếu bộ lọc để lọt.
   */
  private static RequestBuilder withAnImage(HttpMethod method, String path, String authorization) {
    HttpHeaders headers = new HttpHeaders();
    if (authorization != null) {
      headers.set(HttpHeaders.AUTHORIZATION, authorization);
    }
    if (WRITING_METHODS.contains(method)) {
      return multipart(method, path)
          .file(new MockMultipartFile("file", "photo.jpg", "image/jpeg", jpeg(8, 8)))
          .headers(headers);
    }
    return request(method, path).headers(headers);
  }

  private void expectRejected(RequestBuilder request, int status, String code) throws Exception {
    int rowsBefore = imageRows();

    mockMvc
        .perform(request)
        .andExpect(status().is(status))
        .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
        .andExpect(jsonPath("$.code").value(code));

    assertThat(imageRows()).isEqualTo(rowsBefore);
    assertThat(storage.list("")).isEmpty();
    verify(storage, never()).put(anyString(), any());
  }

  /** Một request multipart thật tới cổng của server, với một phần {@code file}. */
  private HttpResponse<String> postOverHttp(String authorization, byte[] file) throws Exception {
    String boundary = "pcar59-" + UUID.randomUUID();
    byte[] head =
        ("--"
                + boundary
                + "\r\nContent-Disposition: form-data; name=\"file\"; filename=\"photo.jpg\""
                + "\r\nContent-Type: image/jpeg\r\n\r\n")
            .getBytes(StandardCharsets.US_ASCII);
    byte[] tail = ("\r\n--" + boundary + "--\r\n").getBytes(StandardCharsets.US_ASCII);
    HttpRequest.Builder request =
        HttpRequest.newBuilder(URI.create("http://localhost:" + port + UPLOAD))
            .header("Content-Type", "multipart/form-data; boundary=" + boundary)
            .POST(BodyPublishers.ofByteArrays(List.of(head, file, tail)));
    if (authorization != null) {
      request.header("Authorization", authorization);
    }
    try (HttpClient client = HttpClient.newBuilder().version(HttpClient.Version.HTTP_1_1).build()) {
      return client.send(request.build(), BodyHandlers.ofString());
    }
  }

  /** Request của quản trị tới cổng của server, với {@code contentType} và {@code body}. */
  private HttpResponse<String> postRawOverHttp(String contentType, byte[] body) throws Exception {
    HttpRequest request =
        HttpRequest.newBuilder(URI.create("http://localhost:" + port + UPLOAD))
            .header("Content-Type", contentType)
            .header("Authorization", adminBearer)
            .POST(BodyPublishers.ofByteArray(body))
            .build();
    try (HttpClient client = HttpClient.newBuilder().version(HttpClient.Version.HTTP_1_1).build()) {
      return client.send(request, BodyHandlers.ofString());
    }
  }

  private int imageRows() {
    return jdbc.sql("SELECT count(*) FROM app.images").query(Integer.class).single();
  }

  private JsonNode readJson(ResultActions result) throws Exception {
    return json.readTree(result.andReturn().getResponse().getContentAsString());
  }
}
