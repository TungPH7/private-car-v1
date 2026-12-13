package com.tungph7.learnpostgres.infrastructure.media;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;

import com.tungph7.learnpostgres.infrastructure.media.MediaStorageProperties.S3;
import com.tungph7.learnpostgres.infrastructure.media.MediaStorageProperties.StorageKind;

/**
 * Kiểm lúc khởi động và che secret (NFR19, ADR-0008; mục Environment Variables của plan PCAR-52).
 */
class MediaStoragePropertiesTest {

  /** Giá trị thử, dựng lúc chạy: không phải khóa thật, và không trông như khóa trong mã nguồn. */
  private static final String ACCESS_KEY_ID = "TESTACCESSKEYID" + "0".repeat(5);

  private static final String SECRET_ACCESS_KEY = "test-secret-" + "s".repeat(28);

  private static final String BUCKET = "private-car-v1-media-staging";
  private static final String REGION = "ap-southeast-1";

  private static S3 fullS3() {
    return new S3(BUCKET, REGION, ACCESS_KEY_ID, SECRET_ACCESS_KEY, null);
  }

  private static MediaStorageProperties s3(S3 s3) {
    return new MediaStorageProperties(StorageKind.S3, "target/media", s3);
  }

  private static MediaStorageProperties local() {
    return new MediaStorageProperties(StorageKind.LOCAL, "target/media", S3.empty());
  }

  @Nested
  class Strict {

    @Test
    void validate_withS3AndEveryVariable_passes() {
      MediaStorageProperties properties = s3(fullS3());

      assertThatCode(() -> properties.validate(true)).doesNotThrowAnyException();
      assertThat(properties.storageOrDefault()).isEqualTo(StorageKind.S3);
    }

    @Test
    void validate_withLocal_throwsNamingApMediaStorage() {
      assertThatThrownBy(() -> local().validate(true))
          .isInstanceOf(IllegalStateException.class)
          .hasMessageContaining("APP_MEDIA_STORAGE must be s3 in the staging and prod profiles");
    }

    @Test
    void validate_withS3AndNoVariable_throwsNamingEachMissingVariable() {
      assertThatThrownBy(() -> s3(S3.empty()).validate(true))
          .isInstanceOf(IllegalStateException.class)
          .hasMessageContaining("APP_MEDIA_S3_BUCKET is not set")
          .hasMessageContaining("APP_MEDIA_S3_REGION is not set")
          .hasMessageContaining("APP_MEDIA_S3_ACCESS_KEY_ID is not set")
          .hasMessageContaining("APP_MEDIA_S3_SECRET_ACCESS_KEY is not set");
    }

    @Test
    void validate_withOneBlankVariable_throwsNamingItWithoutAnyValue() {
      S3 blankSecret = new S3(BUCKET, REGION, ACCESS_KEY_ID, "  ", null);

      assertThatThrownBy(() -> s3(blankSecret).validate(true))
          .isInstanceOf(IllegalStateException.class)
          .hasMessageContaining("APP_MEDIA_S3_SECRET_ACCESS_KEY is not set")
          .message()
          .doesNotContain(ACCESS_KEY_ID, BUCKET, "APP_MEDIA_S3_BUCKET");
    }

    @Test
    void validate_withEndpoint_throws() {
      S3 withEndpoint =
          new S3(BUCKET, REGION, ACCESS_KEY_ID, SECRET_ACCESS_KEY, "http://localhost:9090");

      assertThatThrownBy(() -> s3(withEndpoint).validate(true))
          .isInstanceOf(IllegalStateException.class)
          .hasMessageContaining("app.media.s3.endpoint is for tests only")
          .message()
          .doesNotContain(SECRET_ACCESS_KEY, ACCESS_KEY_ID);
    }

    @Test
    void validate_withNoStorage_throws() {
      MediaStorageProperties none = new MediaStorageProperties(null, null, null);

      assertThatThrownBy(() -> none.validate(true))
          .isInstanceOf(IllegalStateException.class)
          .hasMessageContaining("APP_MEDIA_STORAGE must be s3")
          .hasMessageContaining("it is not set");
    }
  }

  @Nested
  class Lenient {

    @Test
    void validate_withLocalAndNoS3Variable_passes() {
      assertThatCode(() -> local().validate(false)).doesNotThrowAnyException();
    }

    @Test
    void validate_withS3AndEveryVariable_passes() {
      assertThatCode(() -> s3(fullS3()).validate(false)).doesNotThrowAnyException();
    }

    @Test
    void validate_withS3AndEndpoint_passes() {
      S3 withEndpoint =
          new S3(BUCKET, REGION, ACCESS_KEY_ID, SECRET_ACCESS_KEY, "http://localhost:9090");

      assertThatCode(() -> s3(withEndpoint).validate(false)).doesNotThrowAnyException();
    }

    @Test
    void validate_withS3AndAMissingVariable_throws() {
      S3 noBucket = new S3("", REGION, ACCESS_KEY_ID, SECRET_ACCESS_KEY, null);

      assertThatThrownBy(() -> s3(noBucket).validate(false))
          .isInstanceOf(IllegalStateException.class)
          .hasMessageContaining("APP_MEDIA_S3_BUCKET is not set")
          .message()
          .doesNotContain(SECRET_ACCESS_KEY, ACCESS_KEY_ID);
    }

    @Test
    void blankDirectory_readsAsTargetMedia() {
      MediaStorageProperties blankDir =
          new MediaStorageProperties(StorageKind.LOCAL, " ", S3.empty());

      assertThatCode(() -> blankDir.validate(false)).doesNotThrowAnyException();
      assertThat(blankDir.localDir()).isEqualTo("target/media");
    }

    @Test
    void noStorage_readsAsLocal() {
      MediaStorageProperties none = new MediaStorageProperties(null, null, null);

      assertThatCode(() -> none.validate(false)).doesNotThrowAnyException();
      assertThat(none.storageOrDefault()).isEqualTo(StorageKind.LOCAL);
    }
  }

  @Nested
  class Secrets {

    @Test
    void toString_hidesTheAccessKeyIdAndTheSecret() {
      String text = s3(fullS3()).toString();

      assertThat(text)
          .doesNotContain(ACCESS_KEY_ID, SECRET_ACCESS_KEY)
          .contains(
              "storage=S3", BUCKET, REGION, "accessKeyId=<hidden>", "secretAccessKey=<hidden>");
    }

    @Test
    void toString_ofS3_hidesTheAccessKeyIdAndTheSecret() {
      assertThat(fullS3().toString())
          .doesNotContain(ACCESS_KEY_ID, SECRET_ACCESS_KEY)
          .contains("<hidden>");
    }

    @Test
    void toString_withoutKeys_saysTheyAreEmpty() {
      assertThat(S3.empty().toString())
          .contains("accessKeyId=<empty>", "secretAccessKey=<empty>", "endpoint=<empty>");
    }

    @Test
    void nullS3_readsAsEmpty() {
      MediaStorageProperties properties =
          new MediaStorageProperties(StorageKind.LOCAL, "target/media", null);

      assertThat(properties.s3()).isEqualTo(S3.empty());
    }
  }
}
