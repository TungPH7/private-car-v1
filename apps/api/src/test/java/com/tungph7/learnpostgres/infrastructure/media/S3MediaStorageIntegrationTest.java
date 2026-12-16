package com.tungph7.learnpostgres.infrastructure.media;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.net.URI;
import java.time.Duration;
import java.time.Instant;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

import software.amazon.awssdk.core.sync.RequestBody;
import software.amazon.awssdk.http.SdkHttpMethod;
import software.amazon.awssdk.identity.spi.AwsCredentialsIdentity;
import software.amazon.awssdk.regions.Region;
import software.amazon.awssdk.services.s3.S3Client;

/**
 * Bucket S3 của Development, Staging, Production, thử với S3Mock (ADR-0008, NFR19; mục "Ảnh" của
 * plan PCAR-52, phần Nơi lưu). Mỗi test một bucket mới.
 */
class S3MediaStorageIntegrationTest {

  private static final String IMAGE_HEX = "0123456789abcdef0123456789abcdef";
  private static final String OTHER_IMAGE_HEX = "fedcba9876543210fedcba9876543210";
  private static final byte[] JPEG = {(byte) 0xFF, (byte) 0xD8, (byte) 0xFF, 1, 2, 3};

  private S3Client client;
  private String bucket;
  private S3MediaStorage storage;

  @BeforeEach
  void createBucket() {
    client = S3MediaStorage.newClient(S3Mock.properties("unused"));
    bucket = S3Mock.newBucket(client);
    storage = new S3MediaStorage(S3Mock.properties(bucket));
  }

  @AfterEach
  void closeClients() {
    storage.close();
    client.close();
  }

  @Test
  void put_writesAJpegObjectAtImagesSlashKeyDotJpg() {
    storage.put(IMAGE_HEX, JPEG);

    var head =
        client.headObject(request -> request.bucket(bucket).key("images/" + IMAGE_HEX + ".jpg"));
    assertThat(head.contentType()).isEqualTo("image/jpeg");
    assertThat(head.contentLength()).isEqualTo(JPEG.length);
  }

  @Test
  void get_afterPut_returnsTheSameBytes() {
    storage.put(IMAGE_HEX, JPEG);

    assertThat(storage.get(IMAGE_HEX))
        .hasValueSatisfying(bytes -> assertThat(bytes).isEqualTo(JPEG));
  }

  @Test
  void get_whenNoObject_isEmpty() {
    assertThat(storage.get(IMAGE_HEX)).isEmpty();
  }

  @Test
  void put_withAKeyThatHasAnObject_throwsAndKeepsTheObject() {
    storage.put(IMAGE_HEX, JPEG);

    assertThatThrownBy(() -> storage.put(IMAGE_HEX, new byte[] {9}))
        .isInstanceOf(MediaStorageException.class)
        .hasMessageContaining("already exists");
    assertThat(storage.get(IMAGE_HEX))
        .hasValueSatisfying(bytes -> assertThat(bytes).isEqualTo(JPEG));
  }

  @Test
  void delete_removesTheObject() {
    storage.put(IMAGE_HEX, JPEG);

    storage.delete(IMAGE_HEX);

    assertThat(storage.get(IMAGE_HEX)).isEmpty();
  }

  @Test
  void delete_whenNoObject_doesNothing() {
    storage.delete(IMAGE_HEX);

    assertThat(storage.get(IMAGE_HEX)).isEmpty();
  }

  @Test
  void list_withEmptyPrefix_returnsEveryObjectSortedByKeyWithItsLastModifiedTime() {
    Instant before = Instant.now().minus(Duration.ofMinutes(1));
    storage.put(OTHER_IMAGE_HEX, JPEG);
    storage.put(IMAGE_HEX, JPEG);
    Instant after = Instant.now().plus(Duration.ofMinutes(1));

    var listed = storage.list("");

    assertThat(listed).extracting(StoredMedia::key).containsExactly(IMAGE_HEX, OTHER_IMAGE_HEX);
    assertThat(listed)
        .allSatisfy(media -> assertThat(media.lastModified()).isBetween(before, after));
  }

  @Test
  void list_withPrefix_returnsOnlyTheKeysThatStartWithIt() {
    storage.put(IMAGE_HEX, JPEG);
    storage.put(OTHER_IMAGE_HEX, JPEG);

    assertThat(storage.list("fed")).extracting(StoredMedia::key).containsExactly(OTHER_IMAGE_HEX);
    assertThat(storage.list("01")).extracting(StoredMedia::key).containsExactly(IMAGE_HEX);
    assertThat(storage.list(IMAGE_HEX)).extracting(StoredMedia::key).containsExactly(IMAGE_HEX);
    assertThat(storage.list("9")).isEmpty();
  }

  @Test
  void list_skipsObjectsThatAreNotAnImageOfAValidKey() {
    storage.put(IMAGE_HEX, JPEG);
    putRaw("images/notes.txt");
    putRaw("images/" + OTHER_IMAGE_HEX.toUpperCase() + ".jpg");
    putRaw("images/" + OTHER_IMAGE_HEX + ".png");
    putRaw("images/" + OTHER_IMAGE_HEX + ".jpg/x");
    putRaw("other/" + OTHER_IMAGE_HEX + ".jpg");
    putRaw(OTHER_IMAGE_HEX + ".jpg");

    assertThat(storage.list("")).extracting(StoredMedia::key).containsExactly(IMAGE_HEX);
  }

  @Test
  void list_whenNothingWasEverPut_isEmpty() {
    assertThat(storage.list("")).isEmpty();
  }

  @Test
  void isDedicatedToOneDatabase_isTrue_becauseOnlyTheApiOfItsEnvironmentWritesTheBucket() {
    assertThat(storage.isDedicatedToOneDatabase()).isTrue();
  }

  @ParameterizedTest
  @ValueSource(
      strings = {
        "../x",
        "../0123456789abcdef0123456789abcde",
        "0123456789ABCDEF0123456789ABCDEF",
        "0123456789abcdef0123456789abcde",
        "0123456789abcdef0123456789abcdef0",
        "0123456789abcdef0123456789abcdef.jpg",
        ""
      })
  void everyOperation_withAMalformedKey_throwsBeforeTouchingTheBucket(String key) {
    assertThatThrownBy(() -> storage.put(key, JPEG)).isInstanceOf(IllegalArgumentException.class);
    assertThatThrownBy(() -> storage.get(key)).isInstanceOf(IllegalArgumentException.class);
    assertThatThrownBy(() -> storage.delete(key)).isInstanceOf(IllegalArgumentException.class);
    assertThat(client.listObjectsV2(request -> request.bucket(bucket)).contents()).isEmpty();
  }

  @ParameterizedTest
  @ValueSource(strings = {"../", "A", "0123456789abcdef0123456789abcdef0", "images/"})
  void list_withAMalformedPrefix_throws(String prefix) {
    assertThatThrownBy(() -> storage.list(prefix)).isInstanceOf(IllegalArgumentException.class);
  }

  @Test
  void put_withNullBytes_throws() {
    assertThatThrownBy(() -> storage.put(IMAGE_HEX, null)).isInstanceOf(NullPointerException.class);
  }

  @Test
  void everyOperation_whenTheBucketDoesNotExist_throwsMediaStorageExceptionWithoutTheKeyPair() {
    try (var missing = new S3MediaStorage(S3Mock.properties("no-such-bucket-of-the-test"))) {
      assertStorageFailure(() -> missing.put(IMAGE_HEX, JPEG));
      assertStorageFailure(() -> missing.get(IMAGE_HEX));
      assertStorageFailure(() -> missing.delete(IMAGE_HEX));
      assertStorageFailure(() -> missing.list(""));
    }
  }

  @Test
  void everyOperation_whenS3CannotBeReached_throwsMediaStorageExceptionWithoutTheKeyPair() {
    var unreachable =
        new MediaStorageProperties.S3(
            bucket,
            S3Mock.REGION,
            S3Mock.ACCESS_KEY_ID,
            S3Mock.SECRET_ACCESS_KEY,
            "http://127.0.0.1:1");
    try (var down = new S3MediaStorage(unreachable)) {
      assertStorageFailure(() -> down.put(IMAGE_HEX, JPEG));
      assertStorageFailure(() -> down.get(IMAGE_HEX));
      assertStorageFailure(() -> down.delete(IMAGE_HEX));
      assertStorageFailure(() -> down.list(""));
    }
  }

  @Test
  void newClient_signsWithTheKeyPairAndRegionOfTheProperties() {
    try (S3Client configured = S3MediaStorage.newClient(S3Mock.properties(bucket))) {
      var configuration = configured.serviceClientConfiguration();
      AwsCredentialsIdentity identity =
          configuration.credentialsProvider().resolveIdentity().join();

      assertThat(identity.accessKeyId()).isEqualTo(S3Mock.ACCESS_KEY_ID);
      assertThat(identity.secretAccessKey()).isEqualTo(S3Mock.SECRET_ACCESS_KEY);
      assertThat(configuration.region()).isEqualTo(Region.of(S3Mock.REGION));
      assertThat(configuration.endpointOverride()).contains(URI.create(S3Mock.endpoint()));
    }
  }

  @Test
  void newClient_withoutEndpoint_setsNoEndpointOverride() {
    var aws =
        new MediaStorageProperties.S3(
            bucket, S3Mock.REGION, S3Mock.ACCESS_KEY_ID, S3Mock.SECRET_ACCESS_KEY, " ");
    try (S3Client configured = S3MediaStorage.newClient(aws)) {
      assertThat(configured.serviceClientConfiguration().endpointOverride()).isEmpty();
    }
  }

  // ============================================================
  // warmUp (QA fail của PCAR-59)
  // ============================================================

  @Test
  void warmUp_listsTheBucketAndRehearsesAPut_withoutWritingAnything() {
    storage.warmUp();

    assertThat(client.listObjectsV2(request -> request.bucket(bucket)).contents()).isEmpty();
  }

  @Test
  void warmUp_whenS3CannotBeReached_throwsMediaStorageExceptionWithoutTheKeyPair() {
    var unreachable =
        new MediaStorageProperties.S3(
            bucket,
            S3Mock.REGION,
            S3Mock.ACCESS_KEY_ID,
            S3Mock.SECRET_ACCESS_KEY,
            "http://127.0.0.1:1");
    try (S3MediaStorage down = new S3MediaStorage(unreachable)) {
      assertStorageFailure(down::warmUp);
    }
  }

  @Test
  void rehearsePut_buildsTheSignedPutObjectOfAnUploadWithItsChecksumAndBody() {
    S3MediaStorage.Rehearsal rehearsal = S3MediaStorage.rehearsePut(S3Mock.properties(bucket));

    var request = rehearsal.request();
    assertThat(request.method()).isEqualTo(SdkHttpMethod.PUT);
    assertThat(request.encodedPath()).contains("/images/").endsWith(".jpg");
    assertThat(request.firstMatchingHeader("If-None-Match")).contains("*");
    assertThat(request.firstMatchingHeader("Content-Type")).contains("image/jpeg");
    assertThat(request.firstMatchingHeader("x-amz-trailer")).isPresent();
    assertThat(rehearsal.bodyBytes()).isPositive();
  }

  @Test
  void rehearsePut_signsWithAKeyPairOfItsOwn_neverTheKeyPairOfTheProperties() {
    S3MediaStorage.Rehearsal rehearsal = S3MediaStorage.rehearsePut(S3Mock.properties(bucket));

    assertThat(rehearsal.request().firstMatchingHeader("Authorization"))
        .hasValueSatisfying(
            authorization ->
                assertThat(authorization)
                    .contains("Credential=" + S3MediaStorage.REHEARSAL_ACCESS_KEY_ID + "/")
                    .doesNotContain(S3Mock.ACCESS_KEY_ID));
  }

  @Test
  void toString_namesTheBucketButNeverTheKeyPair() {
    assertThat(storage.toString())
        .contains(bucket)
        .doesNotContain(S3Mock.ACCESS_KEY_ID)
        .doesNotContain(S3Mock.SECRET_ACCESS_KEY);
  }

  private void putRaw(String objectName) {
    client.putObject(
        request -> request.bucket(bucket).key(objectName), RequestBody.fromBytes(JPEG));
  }

  private static void assertStorageFailure(Runnable operation) {
    assertThatThrownBy(operation::run)
        .isInstanceOf(MediaStorageException.class)
        .satisfies(
            e ->
                assertThat(fullText(e))
                    .doesNotContain(S3Mock.ACCESS_KEY_ID)
                    .doesNotContain(S3Mock.SECRET_ACCESS_KEY));
  }

  /** Thông điệp của lỗi và mọi cause của nó, như khi cả stack bị log. */
  private static String fullText(Throwable error) {
    var text = new StringBuilder();
    for (Throwable e = error; e != null; e = e.getCause()) {
      text.append(e).append('\n');
    }
    return text.toString();
  }
}
