package com.tungph7.learnpostgres.feature.media.service;

import java.lang.management.ClassLoadingMXBean;
import java.lang.management.ManagementFactory;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;

import com.tungph7.learnpostgres.infrastructure.media.LocalMediaStorage;

/**
 * Chạy trong JVM con của {@link ImageUploadWarmUpColdStartTest}: một api vừa khởi động, rồi lần tải
 * ảnh lên đầu tiên của nó.
 *
 * <p>{@code args[0]} là {@value #WARM_UP}, để chạy {@link ImageUploadWarmUp#warmUp()} như lúc api
 * sẵn sàng, hay {@value #NO_WARM_UP}; {@code args[1]} là thư mục trống cho {@link
 * LocalMediaStorage}; các đối số sau là file ảnh. Với mỗi file, theo thứ tự, in một dòng {@code
 * classes <n>}: số class mà lần chuẩn hóa đầu tiên của file đó nạp thêm.
 *
 * <p>Nạp class, và thư viện native đi theo chúng, là phần lớn của lần tải đầu chậm trên Development
 * (QA fail của PCAR-59): ổ đĩa của VPS chậm, và đọc hàng trăm class từ jar mất nhiều giây. Đếm
 * class không phụ thuộc máy nhanh hay chậm, nên test không chập chờn như khi đo giờ.
 */
final class ColdStartProbe {

  static final String WARM_UP = "--warm-up";
  static final String NO_WARM_UP = "--no-warm-up";

  private ColdStartProbe() {}

  public static void main(String[] args) throws Exception {
    // Đọc mọi file, và nạp MXBean, trước lần đo đầu tiên: chúng không thuộc lần tải ảnh nào.
    List<byte[]> files = new ArrayList<>();
    for (int i = 2; i < args.length; i++) {
      files.add(Files.readAllBytes(Path.of(args[i])));
    }
    ClassLoadingMXBean classes = ManagementFactory.getClassLoadingMXBean();
    classes.getTotalLoadedClassCount();

    ImageNormalizer normalizer = new ImageNormalizer();
    if (WARM_UP.equals(args[0])) {
      boolean warmed =
          new ImageUploadWarmUp(normalizer, new LocalMediaStorage(Path.of(args[1]))).warmUp();
      System.out.println("warm-up " + warmed);
    }
    for (byte[] file : files) {
      long before = classes.getTotalLoadedClassCount();
      normalizer.normalize(file);
      System.out.println("classes " + (classes.getTotalLoadedClassCount() - before));
    }
  }
}
