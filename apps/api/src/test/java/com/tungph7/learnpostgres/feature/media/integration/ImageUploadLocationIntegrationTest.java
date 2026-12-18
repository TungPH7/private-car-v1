package com.tungph7.learnpostgres.feature.media.integration;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpRequest.BodyPublishers;
import java.net.http.HttpResponse;
import java.net.http.HttpResponse.BodyHandlers;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.UUID;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;

import com.tungph7.learnpostgres.AbstractContainerBaseTest;
import com.tungph7.learnpostgres.feature.auth.AuthFixtures;
import com.tungph7.learnpostgres.feature.auth.domain.UserAccount;
import com.tungph7.learnpostgres.feature.auth.repository.RefreshTokenRepository;
import com.tungph7.learnpostgres.feature.auth.repository.UserAccountRepository;
import com.tungph7.learnpostgres.feature.auth.service.TokenService;

import tools.jackson.databind.ObjectMapper;

/**
 * Lỗi của server khi đọc multipart là 500, không phải 400 (finding d56cac4a của PR #66, PCAR-96):
 * thư mục tạm của upload không có, và không tạo được vì cha của nó là một file, nên Tomcat không
 * đọc được một body đúng.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@ExtendWith(OutputCaptureExtension.class)
class ImageUploadLocationIntegrationTest extends AbstractContainerBaseTest {

  @DynamicPropertySource
  static void uploadLocationUnderAFile(DynamicPropertyRegistry registry) throws IOException {
    Path file = Files.createTempFile("pcar96-", ".txt");
    file.toFile().deleteOnExit();
    registry.add("spring.servlet.multipart.location", () -> file.resolve("upload").toString());
  }

  @LocalServerPort int port;

  @Autowired ObjectMapper json;
  @Autowired UserAccountRepository users;
  @Autowired RefreshTokenRepository refreshTokens;
  @Autowired PasswordEncoder passwordEncoder;
  @Autowired TokenService tokenService;

  @AfterEach
  void removeAccounts() {
    refreshTokens.deleteAll();
    users.deleteAll();
  }

  @Test
  void upload_whenTheTemporaryUploadDirectoryIsMissing_is500InternalErrorLoggedAsError(
      CapturedOutput output) throws Exception {
    UserAccount admin =
        AuthFixtures.saveUser(
            users, passwordEncoder, "upload.dir@example.com", "long password", "ADMIN");
    String boundary = "pcar96-" + UUID.randomUUID();
    byte[] head =
        ("--"
                + boundary
                + "\r\nContent-Disposition: form-data; name=\"file\"; filename=\"photo.jpg\""
                + "\r\nContent-Type: image/jpeg\r\n\r\n")
            .getBytes(StandardCharsets.US_ASCII);
    byte[] file = {(byte) 0xFF, (byte) 0xD8, (byte) 0xFF, (byte) 0xD9};
    byte[] tail = ("\r\n--" + boundary + "--\r\n").getBytes(StandardCharsets.US_ASCII);
    HttpRequest request =
        HttpRequest.newBuilder(URI.create("http://localhost:" + port + "/api/v1/admin/images"))
            .header("Content-Type", "multipart/form-data; boundary=" + boundary)
            .header("Authorization", "Bearer " + tokenService.issue(admin).accessToken())
            .POST(BodyPublishers.ofByteArrays(List.of(head, file, tail)))
            .build();

    HttpResponse<String> response;
    try (HttpClient client = HttpClient.newBuilder().version(HttpClient.Version.HTTP_1_1).build()) {
      response = client.send(request, BodyHandlers.ofString());
    }

    assertThat(response.statusCode()).isEqualTo(500);
    assertThat(json.readTree(response.body()).get("code").asString()).isEqualTo("INTERNAL_ERROR");
    assertThat(output.getOut()).contains("ERROR").contains("/api/v1/admin/images");
  }
}
