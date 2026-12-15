package com.tungph7.learnpostgres.feature.media.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.nio.file.Path;
import java.time.Duration;
import java.util.List;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

/**
 * JVM con của test bộ nhớ: hạn giờ có tác dụng thật (Low của reviewer vòng 2 trên PR #63). JVM con
 * treo thì lần chạy fail và JVM con bị dừng, không để build treo.
 */
class ChildJvmTest {

  @TempDir Path dir;

  @Test
  void run_ofAChildThatEnds_returnsItsExitCodeAndOutput() throws Exception {
    ChildJvm.Result result =
        ChildJvm.run(
            List.of("-Xmx32m"),
            Echo.class,
            List.of("hello", "child"),
            dir.resolve("echo.txt"),
            Duration.ofSeconds(60));

    assertThat(result.exitCode()).isEqualTo(3);
    assertThat(result.output()).contains("hello child");
  }

  @Test
  void run_ofAChildPastItsTimeout_stopsTheChildAndFails() {
    long start = System.nanoTime();

    assertThatThrownBy(
            () ->
                ChildJvm.run(
                    List.of("-Xmx32m"),
                    Sleeper.class,
                    List.of(),
                    dir.resolve("sleeper.txt"),
                    Duration.ofSeconds(2)))
        .isInstanceOfSatisfying(
            ChildJvm.TimedOut.class,
            e -> {
              assertThat(e).hasMessageContaining("ran past 2 s");
              assertThat(ProcessHandle.of(e.pid()).filter(ProcessHandle::isAlive))
                  .as("child JVM %d still alive", e.pid())
                  .isEmpty();
            });
    assertThat(Duration.ofNanos(System.nanoTime() - start)).isLessThan(Duration.ofSeconds(60));
  }

  /** In các tham số, rồi thoát với mã 3. */
  static final class Echo {

    private Echo() {}

    public static void main(String[] args) {
      System.out.println(String.join(" ", args));
      System.exit(3);
    }
  }

  /** Không tự thoát trong thời gian của test, như một decoder bị kẹt. */
  static final class Sleeper {

    private Sleeper() {}

    public static void main(String[] args) throws InterruptedException {
      Thread.sleep(Duration.ofMinutes(5));
    }
  }
}
