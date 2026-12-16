package com.tungph7.learnpostgres.infrastructure.media;

import java.lang.management.ClassLoadingMXBean;
import java.lang.management.ManagementFactory;

/**
 * Chạy trong JVM con của {@link S3MediaStorageColdStartIntegrationTest}: một api vừa khởi động trên
 * Development, mà seed ảnh đã đọc danh sách của bucket, rồi lần đưa ảnh lên đầu tiên.
 *
 * <p>Đối số: {@code --warm-up} hay {@code --no-warm-up}, endpoint, bucket, region, rồi cặp khóa thử
 * của S3Mock. In một dòng {@code classes <n>}: số class mà lần {@link S3MediaStorage#put} đầu tiên
 * nạp thêm.
 */
final class StorageColdStartProbe {

  static final String WARM_UP = "--warm-up";
  static final String NO_WARM_UP = "--no-warm-up";

  private static final byte[] JPEG = new byte[64 * 1024];

  private StorageColdStartProbe() {}

  public static void main(String[] args) {
    ClassLoadingMXBean classes = ManagementFactory.getClassLoadingMXBean();
    classes.getTotalLoadedClassCount();
    var s3 = new MediaStorageProperties.S3(args[2], args[3], args[4], args[5], args[1]);
    try (S3MediaStorage storage = new S3MediaStorage(s3)) {
      // Như DevSeedImages lúc khởi động: request S3 đầu tiên là một lần đọc danh sách.
      storage.list(MediaKeys.newKey());
      if (WARM_UP.equals(args[0])) {
        storage.warmUp();
      }
      long before = classes.getTotalLoadedClassCount();
      storage.put(MediaKeys.newKey(), JPEG);
      System.out.println("classes " + (classes.getTotalLoadedClassCount() - before));
    }
  }
}
