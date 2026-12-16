package com.tungph7.learnpostgres.feature.media.service;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

/**
 * Lần tải ảnh lên đầu tiên sau khi api khởi động (NFR7 của PCAR-52, QA fail của PCAR-59): trên
 * Development, lần đầu mất 13,7 giây và lần sau 3,3 đến 5 giây, vì lần đầu nạp hàng trăm class và
 * thư viện native của ImageIO, TwelveMonkeys, Java2D và LCMS từ ổ đĩa chậm của VPS.
 *
 * <p>Mỗi lần chạy là một JVM con mới, như api vừa khởi động ({@link ColdStartProbe}). Sau {@link
 * ImageUploadWarmUp#warmUp()}, lần chuẩn hóa đầu tiên của mỗi loại ảnh hay gặp gần như không nạp
 * class nào: việc nạp đã xảy ra lúc khởi động, ngoài request.
 */
class ImageUploadWarmUpColdStartTest {

  /**
   * Class mà một lần tải đầu còn được nạp sau khi làm nóng: lambda và class ẩn của JIT, không phải
   * decoder.
   */
  private static final int MAX_CLASSES_AFTER_THE_WARM_UP = 10;

  /** Không làm nóng, ảnh đầu tiên nạp hàng trăm class: probe thấy được việc nạp class. */
  private static final int MIN_CLASSES_OF_A_COLD_UPLOAD = 200;

  private static final Duration PROBE_TIMEOUT = Duration.ofSeconds(180);
  private static final List<String> JVM_OPTIONS =
      List.of("-XX:+UseG1GC", "-Xmx256m", "-Djava.awt.headless=true");

  @TempDir Path dir;

  @Test
  void firstUploadOfEachKindAfterTheWarmUp_loadsAlmostNoClasses() throws Exception {
    Map<String, Integer> loaded = firstUploads(ColdStartProbe.WARM_UP);

    assertThat(loaded)
        .allSatisfy(
            (kind, classes) ->
                assertThat(classes).as(kind).isLessThanOrEqualTo(MAX_CLASSES_AFTER_THE_WARM_UP));
  }

  @Test
  void firstUploadWithoutTheWarmUp_loadsHundredsOfClasses() throws Exception {
    Map<String, Integer> loaded = firstUploads(ColdStartProbe.NO_WARM_UP);

    assertThat(loaded.values().iterator().next())
        .isGreaterThanOrEqualTo(MIN_CLASSES_OF_A_COLD_UPLOAD);
  }

  /** Ảnh hay gặp khi admin tải lên, theo thứ tự tải; mỗi loại một file. */
  private Map<String, byte[]> uploads() {
    Map<String, byte[]> uploads = new LinkedHashMap<>();
    uploads.put(
        "photo of an iPhone: JPEG, Display P3, EXIF orientation 6",
        ImageFixtures.withJpegIcc(
            ImageFixtures.withJpegExif(
                ImageFixtures.jpeg(ImageFixtures.rgb(1024, 768, (x, y) -> (x * 7) ^ (y * 13))), 6),
            ImageFixtures.displayP3Profile()));
    uploads.put(
        "large photo: JPEG over 4,096 px, read at 1 pixel in 2",
        ImageFixtures.withJpegExif(
            ImageFixtures.jpeg(ImageFixtures.rgb(4200, 320, (x, y) -> x * y)), 1));
    uploads.put(
        "screenshot of a Mac: PNG with alpha, Display P3",
        ImageFixtures.withPngIcc(
            ImageFixtures.png(ImageFixtures.argb(640, 480, (x, y) -> ((x + y) << 24) | x * y)),
            ImageFixtures.displayP3Profile()));
    uploads.put(
        "image of the web: PNG without alpha",
        ImageFixtures.png(ImageFixtures.rgb(640, 480, (x, y) -> x ^ y)));
    return uploads;
  }

  /** Số class mà lần chuẩn hóa đầu tiên của mỗi ảnh nạp, trong một JVM con mới. */
  private Map<String, Integer> firstUploads(String warmUp)
      throws IOException, InterruptedException {
    Map<String, byte[]> uploads = uploads();
    Path storage = Files.createDirectories(dir.resolve("storage"));
    List<String> args = new ArrayList<>(List.of(warmUp, storage.toString()));
    int index = 0;
    for (byte[] upload : uploads.values()) {
      Path file = dir.resolve("upload-" + index++ + ".bin");
      Files.write(file, upload);
      args.add(file.toString());
    }

    ChildJvm.Result result =
        ChildJvm.run(
            JVM_OPTIONS, ColdStartProbe.class, args, dir.resolve("probe.txt"), PROBE_TIMEOUT);

    String output = result.output();
    assertThat(result.exitCode()).as("exit code; output:%n%s", output).isZero();
    List<Integer> counts =
        output
            .lines()
            .filter(line -> line.startsWith("classes "))
            .map(line -> Integer.valueOf(line.substring("classes ".length())))
            .toList();
    assertThat(counts).as("output:%n%s", output).hasSize(uploads.size());
    Map<String, Integer> loaded = new LinkedHashMap<>();
    int at = 0;
    for (String kind : uploads.keySet()) {
      loaded.put(kind, counts.get(at++));
    }
    System.out.printf("Classes of the first uploads (%s): %s%n", warmUp, loaded);
    return loaded;
  }
}
