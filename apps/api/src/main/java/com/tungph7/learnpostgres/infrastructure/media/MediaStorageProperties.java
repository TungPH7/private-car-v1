package com.tungph7.learnpostgres.infrastructure.media;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * Nơi lưu ảnh — prefix {@code app.media} (ADR-0008, NFR19; mục Environment Variables của plan
 * PCAR-52).
 *
 * <p>{@code application.yml} chỉ có tên khóa và giá trị mặc định: {@code APP_MEDIA_STORAGE} (mặc
 * định {@code local}), {@code APP_MEDIA_LOCAL_DIR} (mặc định {@code target/media}), {@code
 * APP_MEDIA_S3_BUCKET}, {@code APP_MEDIA_S3_REGION}, {@code APP_MEDIA_S3_ACCESS_KEY_ID}, {@code
 * APP_MEDIA_S3_SECRET_ACCESS_KEY}. Khóa chỉ nằm trong file secrets của môi trường.
 *
 * <p>Một biến đặt mà rỗng đọc như không đặt: {@code storage} về {@code local} (trừ profile {@code
 * staging} và {@code prod}, xem {@link #validate}), {@code localDir} về {@code target/media}.
 *
 * @param storage bản nơi lưu: {@code local} hay {@code s3}; {@code null} khi biến rỗng
 * @param localDir thư mục của {@code local}, tính từ thư mục chạy của api
 * @param s3 bucket và khóa của {@code s3}
 */
@ConfigurationProperties(prefix = "app.media")
public record MediaStorageProperties(StorageKind storage, String localDir, S3 s3) {

  /** Thư mục của {@code local} khi {@code APP_MEDIA_LOCAL_DIR} không đặt hay rỗng. */
  public static final String DEFAULT_LOCAL_DIR = "target/media";

  public MediaStorageProperties {
    localDir = isBlank(localDir) ? DEFAULT_LOCAL_DIR : localDir;
    s3 = s3 == null ? S3.empty() : s3;
  }

  /** {@code storage}, hay {@code local} khi biến rỗng. */
  public StorageKind storageOrDefault() {
    return storage == null ? StorageKind.LOCAL : storage;
  }

  /** Bản nơi lưu của {@code app.media.storage}. */
  public enum StorageKind {
    /** Thư mục ở máy: lane, CI, E2E. */
    LOCAL,
    /** Bucket S3 của môi trường: Development, Staging, Production. */
    S3
  }

  /**
   * Kiểm lúc khởi động. Thông điệp chỉ nêu tên biến, không bao giờ giá trị.
   *
   * <ul>
   *   <li>Mọi profile: {@code s3} cần đủ bucket, region và cặp khóa.
   *   <li>Profile {@code staging} và {@code prod} ({@code strict}): chỉ nhận {@code s3}, và không
   *       nhận {@code app.media.s3.endpoint}, chỉ dành cho test với S3Mock.
   * </ul>
   *
   * @param strict profile {@code staging} hay {@code prod} đang bật
   * @throws IllegalStateException liệt kê mọi biến thiếu hay sai
   */
  public void validate(boolean strict) {
    var problems = new ArrayList<String>();
    if (strict && storage != StorageKind.S3) {
      problems.add(
          "APP_MEDIA_STORAGE must be s3 in the staging and prod profiles, it is "
              + (storage == null ? "not set" : storage.name().toLowerCase(Locale.ROOT)));
    }
    if (storage == StorageKind.S3) {
      problems.addAll(s3.problems());
      if (strict && !isBlank(s3.endpoint())) {
        problems.add(
            "app.media.s3.endpoint is for tests only: unset it in the staging and prod profiles");
      }
    }
    if (!problems.isEmpty()) {
      throw new IllegalStateException(
          "The image storage is not configured: " + String.join("; ", problems) + ".");
    }
  }

  /**
   * Bucket và khóa của IAM user của môi trường, chỉ quyền trên {@code images/*} của bucket đó.
   *
   * @param bucket {@code APP_MEDIA_S3_BUCKET}
   * @param region {@code APP_MEDIA_S3_REGION}, như {@code ap-southeast-1}
   * @param accessKeyId {@code APP_MEDIA_S3_ACCESS_KEY_ID}
   * @param secretAccessKey {@code APP_MEDIA_S3_SECRET_ACCESS_KEY}
   * @param endpoint chỉ test đặt, cho S3Mock; không có biến môi trường trong {@code
   *     application.yml}
   */
  public record S3(
      String bucket, String region, String accessKeyId, String secretAccessKey, String endpoint) {

    /** Không bucket, không khóa: giá trị khi {@code app.media.s3} không có gì. */
    public static S3 empty() {
      return new S3(null, null, null, null, null);
    }

    List<String> problems() {
      var problems = new ArrayList<String>();
      if (isBlank(bucket)) {
        problems.add("APP_MEDIA_S3_BUCKET is not set");
      }
      if (isBlank(region)) {
        problems.add("APP_MEDIA_S3_REGION is not set");
      }
      if (isBlank(accessKeyId)) {
        problems.add("APP_MEDIA_S3_ACCESS_KEY_ID is not set");
      }
      if (isBlank(secretAccessKey)) {
        problems.add("APP_MEDIA_S3_SECRET_ACCESS_KEY is not set");
      }
      return problems;
    }

    /** Không bao giờ in cặp khóa, kể cả khi cả record bị log. */
    @Override
    public String toString() {
      return "S3[bucket="
          + bucket
          + ", region="
          + region
          + ", accessKeyId="
          + hidden(accessKeyId)
          + ", secretAccessKey="
          + hidden(secretAccessKey)
          + ", endpoint="
          + (isBlank(endpoint) ? "<empty>" : endpoint)
          + "]";
    }
  }

  /** Không bao giờ in cặp khóa, kể cả khi cả record bị log. */
  @Override
  public String toString() {
    return "MediaStorageProperties[storage="
        + storage
        + ", localDir="
        + localDir
        + ", s3="
        + s3
        + "]";
  }

  private static String hidden(String value) {
    return isBlank(value) ? "<empty>" : "<hidden>";
  }

  private static boolean isBlank(String value) {
    return value == null || value.isBlank();
  }
}
