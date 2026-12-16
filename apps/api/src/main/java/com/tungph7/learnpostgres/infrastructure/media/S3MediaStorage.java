package com.tungph7.learnpostgres.infrastructure.media;

import java.net.URI;
import java.util.Comparator;
import java.util.List;
import java.util.Objects;
import java.util.Optional;

import software.amazon.awssdk.auth.credentials.AwsBasicCredentials;
import software.amazon.awssdk.auth.credentials.StaticCredentialsProvider;
import software.amazon.awssdk.core.exception.SdkException;
import software.amazon.awssdk.core.sync.RequestBody;
import software.amazon.awssdk.http.apache5.Apache5HttpClient;
import software.amazon.awssdk.regions.Region;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.model.NoSuchKeyException;
import software.amazon.awssdk.services.s3.model.S3Exception;
import software.amazon.awssdk.services.s3.model.S3Object;

/**
 * Ảnh trong bucket S3 của môi trường: Development, Staging, Production ({@code
 * APP_MEDIA_STORAGE=s3}, ADR-0008, NFR19).
 *
 * <p>Client đồng bộ của AWS SDK v2 trên Apache HttpClient 5. Cặp khóa chỉ đọc từ {@code
 * app.media.s3.*}, qua {@link StaticCredentialsProvider}: không bao giờ qua chuỗi credential mặc
 * định của SDK, để api không lấy nhầm khóa của máy. {@code app.media.s3.endpoint} chỉ test đặt, cho
 * S3Mock. Key được kiểm trước mọi request, nên không request nào ra ngoài {@code images/}, nơi IAM
 * user của môi trường có quyền.
 */
public final class S3MediaStorage implements MediaStorage, AutoCloseable {

  private static final String CONTENT_TYPE = "image/jpeg";

  /** S3 trả 412 khi {@code If-None-Match: *} gặp object đã có. */
  private static final int PRECONDITION_FAILED = 412;

  private final S3Client client;
  private final String bucket;

  /** Mở client của {@code s3}; {@link #close()} đóng nó. */
  public S3MediaStorage(MediaStorageProperties.S3 s3) {
    this.client = newClient(s3);
    this.bucket = s3.bucket();
  }

  /**
   * Client S3 với bucket, region và cặp khóa của {@code s3}. Đặt {@code endpoint} thì client gọi
   * địa chỉ đó, kiểu path-style của S3Mock; không đặt thì gọi S3 của region.
   */
  static S3Client newClient(MediaStorageProperties.S3 s3) {
    var builder =
        S3Client.builder()
            .httpClientBuilder(Apache5HttpClient.builder())
            .credentialsProvider(
                StaticCredentialsProvider.create(
                    AwsBasicCredentials.create(s3.accessKeyId(), s3.secretAccessKey())))
            .region(Region.of(s3.region()));
    if (s3.endpoint() != null && !s3.endpoint().isBlank()) {
      builder.endpointOverride(URI.create(s3.endpoint())).forcePathStyle(true);
    }
    return builder.build();
  }

  /**
   * Ghi object với {@code If-None-Match: *}: S3 từ chối, không ghi đè, khi object của key đã có.
   */
  @Override
  public void put(String key, byte[] jpeg) {
    String objectName = MediaKeys.objectName(key);
    Objects.requireNonNull(jpeg, "jpeg");
    try {
      client.putObject(
          request ->
              request.bucket(bucket).key(objectName).contentType(CONTENT_TYPE).ifNoneMatch("*"),
          RequestBody.fromBytes(jpeg));
    } catch (S3Exception e) {
      if (e.statusCode() == PRECONDITION_FAILED) {
        throw new MediaStorageException("The image " + key + " already exists", e);
      }
      throw new MediaStorageException("Cannot write the image " + key, e);
    } catch (SdkException e) {
      throw new MediaStorageException("Cannot write the image " + key, e);
    }
  }

  @Override
  public Optional<byte[]> get(String key) {
    String objectName = MediaKeys.objectName(key);
    try {
      return Optional.of(
          client.getObjectAsBytes(request -> request.bucket(bucket).key(objectName)).asByteArray());
    } catch (NoSuchKeyException e) {
      return Optional.empty();
    } catch (SdkException e) {
      throw new MediaStorageException("Cannot read the image " + key, e);
    }
  }

  /** S3 trả thành công cả khi object không có, nên gọi lại không sao. */
  @Override
  public void delete(String key) {
    String objectName = MediaKeys.objectName(key);
    try {
      client.deleteObject(request -> request.bucket(bucket).key(objectName));
    } catch (SdkException e) {
      throw new MediaStorageException("Cannot delete the image " + key, e);
    }
  }

  /** Đọc hết các trang của {@code ListObjectsV2} dưới {@code images/<keyPrefix>}. */
  @Override
  public List<StoredMedia> list(String keyPrefix) {
    String prefix = MediaKeys.OBJECT_PREFIX + MediaKeys.requireValidPrefix(keyPrefix);
    try {
      return client
          .listObjectsV2Paginator(request -> request.bucket(bucket).prefix(prefix))
          .contents()
          .stream()
          .flatMap(object -> storedMedia(object).stream())
          .sorted(Comparator.comparing(StoredMedia::key))
          .toList();
    } catch (SdkException e) {
      throw new MediaStorageException("Cannot list the images", e);
    }
  }

  /**
   * Bucket của một môi trường, chỉ api của môi trường đó ghi (ADR-0008): object không có dòng là
   * object bỏ lại.
   */
  @Override
  public boolean isDedicatedToOneDatabase() {
    return true;
  }

  private static Optional<StoredMedia> storedMedia(S3Object object) {
    return MediaKeys.keyOfObjectName(object.key())
        .map(key -> new StoredMedia(key, object.lastModified()));
  }

  @Override
  public void close() {
    client.close();
  }

  /** Chỉ tên bucket: không bao giờ cặp khóa. */
  @Override
  public String toString() {
    return "S3MediaStorage[bucket=" + bucket + "]";
  }
}
