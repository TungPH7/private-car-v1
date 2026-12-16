package com.tungph7.learnpostgres.feature.media.service;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.TimeUnit;

/**
 * Chạy {@code main} của một class của test trong một JVM con, với hạn giờ có tác dụng thật.
 *
 * <p>Output của JVM con ghi ra một file, không qua pipe, nên không gì giữ lần chờ ngoài hạn giờ.
 * Quá hạn thì JVM con bị dừng hẳn ({@code destroyForcibly}), và lần chạy ném {@link TimedOut}: test
 * fail, build không treo (Low của reviewer vòng 2 trên PR #63).
 */
public final class ChildJvm {

  /** Chờ JVM con đã bị dừng thoát hẳn, để không còn process nào sau test. */
  private static final Duration STOP_WAIT = Duration.ofSeconds(30);

  private ChildJvm() {}

  /** JVM con đã thoát: mã thoát và output của nó, cả stdout và stderr. */
  public record Result(int exitCode, String output) {}

  /** JVM con chạy quá hạn, và đã bị dừng. */
  public static final class TimedOut extends AssertionError {

    private static final long serialVersionUID = 1L;

    private final long pid;

    TimedOut(long pid, Duration timeout, String output) {
      super(
          "The child JVM "
              + pid
              + " ran past "
              + timeout.toSeconds()
              + " s and was stopped; its output:"
              + System.lineSeparator()
              + output);
      this.pid = pid;
    }

    long pid() {
      return pid;
    }
  }

  /**
   * @param jvmOptions tùy chọn của JVM con, như {@code -Xmx150m}
   * @param mainClass class có {@code main}, trên classpath của test
   * @param output file nhận stdout và stderr của JVM con
   * @throws TimedOut khi JVM con chạy quá {@code timeout}; nó đã bị dừng
   */
  public static Result run(
      List<String> jvmOptions, Class<?> mainClass, List<String> args, Path output, Duration timeout)
      throws IOException, InterruptedException {
    List<String> command = new ArrayList<>();
    command.add(Path.of(System.getProperty("java.home"), "bin", "java").toString());
    command.addAll(jvmOptions);
    command.addAll(List.of("-cp", System.getProperty("java.class.path"), mainClass.getName()));
    command.addAll(args);
    Process process =
        new ProcessBuilder(command)
            .redirectErrorStream(true)
            .redirectOutput(output.toFile())
            .start();
    if (!process.waitFor(timeout.toMillis(), TimeUnit.MILLISECONDS)) {
      process.destroyForcibly();
      process.waitFor(STOP_WAIT.toMillis(), TimeUnit.MILLISECONDS);
      throw new TimedOut(process.pid(), timeout, Files.readString(output));
    }
    return new Result(process.exitValue(), Files.readString(output));
  }
}
