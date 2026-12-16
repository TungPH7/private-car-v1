package com.tungph7.learnpostgres.infrastructure.media;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.IOException;
import java.nio.file.Path;
import java.time.Duration;
import java.util.List;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

import com.tungph7.learnpostgres.feature.media.service.ChildJvm;

/**
 * Lần đưa ảnh lên S3 đầu tiên sau khi api khởi động (NFR7 của PCAR-52, QA fail của PCAR-59): seed
 * ảnh của Development chỉ đọc danh sách của bucket, nên PutObject đầu tiên nạp khoảng 240 class của
 * SDK, từ ổ đĩa chậm của VPS. Sau {@link S3MediaStorage#warmUp()}, nó gần như không nạp gì.
 *
 * <p>Mỗi lần chạy là một JVM con mới ({@link StorageColdStartProbe}), với S3Mock.
 */
class S3MediaStorageColdStartIntegrationTest {

  /** Lambda và class ẩn, cùng vài class của Apache HttpClient chỉ dùng khi gửi body thật. */
  private static final int MAX_CLASSES_AFTER_THE_WARM_UP = 30;

  private static final int MIN_CLASSES_OF_A_COLD_PUT = 150;

  private static final Duration PROBE_TIMEOUT = Duration.ofSeconds(120);

  @TempDir Path dir;

  private String bucket;

  @BeforeEach
  void createBucket() {
    bucket = S3Mock.newBucket();
  }

  @Test
  void firstPutAfterTheWarmUp_loadsAlmostNoClasses() throws Exception {
    assertThat(classesOfTheFirstPut(StorageColdStartProbe.WARM_UP))
        .isLessThanOrEqualTo(MAX_CLASSES_AFTER_THE_WARM_UP);
  }

  @Test
  void firstPutWithoutTheWarmUp_loadsTheClassesOfPutObject() throws Exception {
    assertThat(classesOfTheFirstPut(StorageColdStartProbe.NO_WARM_UP))
        .isGreaterThanOrEqualTo(MIN_CLASSES_OF_A_COLD_PUT);
  }

  private int classesOfTheFirstPut(String warmUp) throws IOException, InterruptedException {
    ChildJvm.Result result =
        ChildJvm.run(
            List.of("-Xmx128m"),
            StorageColdStartProbe.class,
            List.of(
                warmUp,
                S3Mock.endpoint(),
                bucket,
                S3Mock.REGION,
                S3Mock.ACCESS_KEY_ID,
                S3Mock.SECRET_ACCESS_KEY),
            dir.resolve("probe.txt"),
            PROBE_TIMEOUT);

    String output = result.output();
    assertThat(result.exitCode()).as("exit code; output:%n%s", output).isZero();
    String line = output.lines().filter(l -> l.startsWith("classes ")).findFirst().orElseThrow();
    int classes = Integer.parseInt(line.substring("classes ".length()));
    System.out.printf("Classes of the first put (%s): %d%n", warmUp, classes);
    return classes;
  }
}
