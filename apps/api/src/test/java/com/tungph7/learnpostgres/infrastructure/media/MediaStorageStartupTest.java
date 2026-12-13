package com.tungph7.learnpostgres.infrastructure.media;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.nio.file.Path;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.api.io.TempDir;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.boot.Banner;
import org.springframework.boot.WebApplicationType;
import org.springframework.boot.builder.SpringApplicationBuilder;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.boot.logging.LogLevel;
import org.springframework.boot.logging.LoggerConfiguration;
import org.springframework.boot.logging.LoggingSystem;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.context.ConfigurableApplicationContext;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Import;
import org.springframework.core.env.StandardEnvironment;
import org.springframework.core.env.SystemEnvironmentPropertySource;

import software.amazon.awssdk.services.s3.S3Client;

/**
 * Khởi động thật của Spring Boot, với {@code application.yml} và file profile của api: {@code
 * app.media.storage} chọn bản nơi lưu, và profile {@code staging}, {@code prod} không khởi động khi
 * nơi lưu không phải S3 hay thiếu biến (NFR19). Không cần DB: context chỉ có nơi lưu và cấu hình.
 */
@ExtendWith(OutputCaptureExtension.class)
class MediaStorageStartupTest {

  private static final String IMAGE_HEX = "0123456789abcdef0123456789abcdef";
  private static final byte[] JPEG = {(byte) 0xFF, (byte) 0xD8, (byte) 0xFF, 1, 2, 3};

  private static final LoggingSystem LOGGING =
      LoggingSystem.get(MediaStorageStartupTest.class.getClassLoader());

  @Configuration(proxyBeanMethods = false)
  @EnableConfigurationProperties(MediaStorageProperties.class)
  @Import(MediaStorageConfig.class)
  static class StorageOnly {}

  private Map<String, LogLevel> logLevelsBefore;

  @BeforeEach
  void rememberLogLevels() {
    logLevelsBefore = new HashMap<>();
    for (LoggerConfiguration logger : LOGGING.getLoggerConfigurations()) {
      logLevelsBefore.put(logger.getName(), logger.getConfiguredLevel());
    }
  }

  /**
   * Spring Boot đặt mức log cho cả JVM khi khởi động, và giữ nó sau khi context đóng: trả mức cũ,
   * để test sau không chạy với DEBUG của test này, hay của profile {@code dev}.
   */
  @AfterEach
  void restoreLogLevels() {
    for (LoggerConfiguration logger : LOGGING.getLoggerConfigurations()) {
      String name = logger.getName();
      LogLevel before = logLevelsBefore.get(name);
      if (before != null || !LoggingSystem.ROOT_LOGGER_NAME.equals(name)) {
        LOGGING.setLogLevel(name, before);
      }
    }
  }

  private static ConfigurableApplicationContext start(String profile, String... variables) {
    var args = new ArrayList<String>(List.of("--spring.profiles.active=" + profile));
    for (String variable : variables) {
      args.add("--" + variable);
    }
    return new SpringApplicationBuilder(StorageOnly.class)
        .web(WebApplicationType.NONE)
        .bannerMode(Banner.Mode.OFF)
        .run(args.toArray(String[]::new));
  }

  /** Đủ 4 biến S3 của một môi trường, với cặp khóa thử. */
  private static String[] awsVariables(String storage) {
    return new String[] {
      "APP_MEDIA_STORAGE=" + storage,
      "APP_MEDIA_S3_BUCKET=private-car-v1-media-test",
      "APP_MEDIA_S3_REGION=ap-southeast-1",
      "APP_MEDIA_S3_ACCESS_KEY_ID=" + S3Mock.ACCESS_KEY_ID,
      "APP_MEDIA_S3_SECRET_ACCESS_KEY=" + S3Mock.SECRET_ACCESS_KEY
    };
  }

  @ParameterizedTest
  @ValueSource(strings = {"staging", "prod"})
  void strictProfile_withLocalStorage_doesNotStart(String profile) {
    assertThatThrownBy(() -> start(profile, awsVariables("local")).close())
        .rootCause()
        .isInstanceOf(IllegalStateException.class)
        .hasMessageContaining("APP_MEDIA_STORAGE must be s3 in the staging and prod profiles");
  }

  @ParameterizedTest
  @ValueSource(strings = {"staging", "prod"})
  void strictProfile_withoutAnyMediaVariable_doesNotStart(String profile) {
    assertThatThrownBy(() -> start(profile).close())
        .rootCause()
        .isInstanceOf(IllegalStateException.class)
        .hasMessageContaining("APP_MEDIA_STORAGE must be s3");
  }

  @ParameterizedTest
  @ValueSource(strings = {"staging", "prod"})
  void strictProfile_withAnEmptyStorageVariable_doesNotStart(String profile) {
    assertThatThrownBy(() -> start(profile, "APP_MEDIA_STORAGE=").close())
        .rootCause()
        .isInstanceOf(IllegalStateException.class)
        .hasMessageContaining(
            "APP_MEDIA_STORAGE must be s3 in the staging and prod profiles, it is")
        .hasMessageContaining("not set");
  }

  @ParameterizedTest
  @ValueSource(strings = {"staging", "prod"})
  void strictProfile_withS3ButMissingVariables_doesNotStartAndNamesThemWithoutTheSecret(
      String profile) {
    assertThatThrownBy(
            () ->
                start(
                        profile,
                        "APP_MEDIA_STORAGE=s3",
                        "APP_MEDIA_S3_REGION=ap-southeast-1",
                        "APP_MEDIA_S3_SECRET_ACCESS_KEY=" + S3Mock.SECRET_ACCESS_KEY)
                    .close())
        .rootCause()
        .isInstanceOf(IllegalStateException.class)
        .hasMessageContaining("APP_MEDIA_S3_BUCKET is not set")
        .hasMessageContaining("APP_MEDIA_S3_ACCESS_KEY_ID is not set")
        .hasMessageNotContaining("APP_MEDIA_S3_REGION")
        .hasMessageNotContaining(S3Mock.SECRET_ACCESS_KEY);
  }

  /**
   * {@code application.yml} không có biến của endpoint, nhưng Spring vẫn đọc biến môi trường {@code
   * APP_MEDIA_S3_ENDPOINT} vào {@code app.media.s3.endpoint}: test đặt nó như deployer đặt biến.
   */
  @ParameterizedTest
  @ValueSource(strings = {"staging", "prod"})
  void strictProfile_withTheEndpointEnvironmentVariable_doesNotStart(String profile) {
    var variables = new HashMap<String, Object>();
    for (String variable : awsVariables("s3")) {
      String[] nameAndValue = variable.split("=", 2);
      variables.put(nameAndValue[0], nameAndValue[1]);
    }
    variables.put("APP_MEDIA_S3_ENDPOINT", "http://127.0.0.1:9090");
    var environment = new StandardEnvironment();
    environment
        .getPropertySources()
        .addFirst(
            new SystemEnvironmentPropertySource(
                "test-" + StandardEnvironment.SYSTEM_ENVIRONMENT_PROPERTY_SOURCE_NAME, variables));

    assertThatThrownBy(
            () ->
                new SpringApplicationBuilder(StorageOnly.class)
                    .environment(environment)
                    .web(WebApplicationType.NONE)
                    .bannerMode(Banner.Mode.OFF)
                    .run("--spring.profiles.active=" + profile)
                    .close())
        .rootCause()
        .isInstanceOf(IllegalStateException.class)
        .hasMessageContaining("app.media.s3.endpoint is for tests only");
  }

  @ParameterizedTest
  @ValueSource(strings = {"staging", "prod"})
  void strictProfile_withEveryS3Variable_startsWithTheBucketOfTheEnvironment(String profile) {
    try (var context = start(profile, awsVariables("s3"))) {
      assertThat(context.getBean(MediaStorage.class))
          .isInstanceOf(S3MediaStorage.class)
          .hasToString("S3MediaStorage[bucket=private-car-v1-media-test]");
    }
  }

  @Test
  void testProfile_withoutAnyMediaVariable_storesInTargetMediaOfTheWorkingFolder() {
    try (var context = start("test")) {
      assertThat(context.getBean(MediaStorage.class))
          .isInstanceOfSatisfying(
              LocalMediaStorage.class,
              local ->
                  assertThat(local.directory())
                      .isEqualTo(Path.of("target", "media").toAbsolutePath().normalize()));
    }
  }

  @Test
  void devProfile_withAnEmptyStorageVariable_storesInTheLocalDirectory(@TempDir Path dir) {
    try (var context = start("dev", "APP_MEDIA_STORAGE=", "APP_MEDIA_LOCAL_DIR=" + dir)) {
      assertThat(context.getBean(MediaStorage.class))
          .isInstanceOfSatisfying(
              LocalMediaStorage.class,
              local -> assertThat(local.directory()).isEqualTo(dir.toAbsolutePath().normalize()));
    }
  }

  @Test
  void devProfile_withS3_failsToStartWhenAVariableIsMissing() {
    assertThatThrownBy(() -> start("dev", "APP_MEDIA_STORAGE=s3").close())
        .rootCause()
        .isInstanceOf(IllegalStateException.class)
        .hasMessageContaining("APP_MEDIA_S3_BUCKET is not set");
  }

  /**
   * Bật DEBUG cho mọi logger, như khi ai đó dò lỗi: {@code software.amazon.awssdk} và {@code
   * org.apache.hc} của {@code application.yml} vẫn ở WARN, nên log không có cặp khóa hay chữ ký.
   */
  @Test
  void s3Storage_withRootLoggerAtDebug_logsNeitherTheKeyPairNorTheSignature(CapturedOutput output) {
    String bucket = newS3MockBucket();
    try (var context = start("test", s3MockVariables(bucket, "logging.level.root=DEBUG"))) {
      MediaStorage storage = context.getBean(MediaStorage.class);
      storage.put(IMAGE_HEX, JPEG);
      assertThat(storage.get(IMAGE_HEX)).isPresent();
      storage.delete(IMAGE_HEX);
    }

    assertThat(output.getAll())
        .contains("Images are stored in S3MediaStorage[bucket=" + bucket + "]")
        .contains("\"level\":\"DEBUG\"")
        .doesNotContain(S3Mock.ACCESS_KEY_ID)
        .doesNotContain(S3Mock.SECRET_ACCESS_KEY)
        .doesNotContain("AWS4-HMAC-SHA256")
        .doesNotContainIgnoringCase("authorization");
  }

  /**
   * Đối chứng của test trên: không có dòng {@code org.apache.hc: WARN}, log header của HttpClient ở
   * DEBUG có header Authorization với mã khóa truy cập.
   */
  @Test
  void s3Storage_withApacheHttpClientAtDebug_wouldLogTheSignedAuthorizationHeader(
      CapturedOutput output) {
    String bucket = newS3MockBucket();
    try (var context =
        start("test", s3MockVariables(bucket, "logging.level.org.apache.hc=DEBUG"))) {
      context.getBean(MediaStorage.class).put(IMAGE_HEX, JPEG);
    }

    assertThat(output.getAll()).contains("AWS4-HMAC-SHA256").contains(S3Mock.ACCESS_KEY_ID);
  }

  private static String newS3MockBucket() {
    try (S3Client client = S3MediaStorage.newClient(S3Mock.properties("unused"))) {
      return S3Mock.newBucket(client);
    }
  }

  /** Biến của S3 trỏ vào S3Mock, rồi các property thêm, như {@code logging.level.root=DEBUG}. */
  private static String[] s3MockVariables(String bucket, String... extra) {
    var variables = new ArrayList<String>();
    variables.add("APP_MEDIA_STORAGE=s3");
    variables.add("APP_MEDIA_S3_BUCKET=" + bucket);
    variables.add("APP_MEDIA_S3_REGION=" + S3Mock.REGION);
    variables.add("APP_MEDIA_S3_ACCESS_KEY_ID=" + S3Mock.ACCESS_KEY_ID);
    variables.add("APP_MEDIA_S3_SECRET_ACCESS_KEY=" + S3Mock.SECRET_ACCESS_KEY);
    variables.add("app.media.s3.endpoint=" + S3Mock.endpoint());
    for (String argument : extra) {
      variables.add(argument);
    }
    return variables.toArray(String[]::new);
  }
}
