package com.tungph7.learnpostgres.infrastructure.media;

import java.util.UUID;

import org.testcontainers.containers.GenericContainer;
import org.testcontainers.containers.wait.strategy.Wait;
import org.testcontainers.utility.DockerImageName;

import software.amazon.awssdk.services.s3.S3Client;

/**
 * S3Mock của Adobe trong Docker, chỉ cho test (mục Testing của plan PCAR-52): một container cho mọi
 * test class, như {@code AbstractContainerBaseTest}, Ryuk dọn khi JVM thoát. S3Mock không kiểm chữ
 * ký, nên cặp khóa của test là chuỗi thử, không phải khóa AWS.
 */
public final class S3Mock {

  /** Cặp khóa thử: S3Mock nhận mọi khóa. Không phải khóa AWS thật. */
  public static final String ACCESS_KEY_ID = "test-only-access-key-id-of-s3mock";

  public static final String SECRET_ACCESS_KEY = "test-only-secret-of-s3mock-0123456789abcdef";
  public static final String REGION = "ap-southeast-1";

  private static final int HTTP_PORT = 9090;

  /** Ryuk dừng container khi JVM thoát. */
  private static final GenericContainer<?> CONTAINER =
      new GenericContainer<>(DockerImageName.parse("adobe/s3mock:5.2.3"))
          .withExposedPorts(HTTP_PORT)
          .waitingFor(Wait.forHttp("/").forPort(HTTP_PORT).forStatusCode(200));

  static {
    CONTAINER.start();
  }

  private S3Mock() {}

  /** URL http của S3Mock, cho {@code app.media.s3.endpoint}. */
  public static String endpoint() {
    return "http://" + CONTAINER.getHost() + ":" + CONTAINER.getMappedPort(HTTP_PORT);
  }

  /** Properties {@code s3} trỏ vào S3Mock, với bucket cho sẵn. */
  public static MediaStorageProperties.S3 properties(String bucket) {
    return new MediaStorageProperties.S3(
        bucket, REGION, ACCESS_KEY_ID, SECRET_ACCESS_KEY, endpoint());
  }

  /** Một bucket mới, tên riêng, để mỗi test có bucket của nó. */
  static String newBucket(S3Client client) {
    String bucket = "media-test-" + UUID.randomUUID();
    client.createBucket(request -> request.bucket(bucket));
    return bucket;
  }

  /**
   * Một bucket mới, tạo bằng một client riêng rồi đóng client: cho test của package khác, như test
   * tích hợp của API ảnh, đặt vào {@code app.media.s3.bucket} trước khi context khởi động.
   */
  public static String newBucket() {
    try (S3Client client = S3MediaStorage.newClient(properties("unused"))) {
      return newBucket(client);
    }
  }
}
