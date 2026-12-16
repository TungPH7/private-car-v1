package com.tungph7.learnpostgres.infrastructure.media;

import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.Optional;

import software.amazon.awssdk.http.AbortableInputStream;
import software.amazon.awssdk.http.ContentStreamProvider;
import software.amazon.awssdk.http.ExecutableHttpRequest;
import software.amazon.awssdk.http.HttpExecuteRequest;
import software.amazon.awssdk.http.HttpExecuteResponse;
import software.amazon.awssdk.http.SdkHttpClient;
import software.amazon.awssdk.http.SdkHttpFullResponse;
import software.amazon.awssdk.http.SdkHttpRequest;

/**
 * HTTP client của lần diễn tập PutObject ({@link S3MediaStorage#rehearsePut}): nhận request trong
 * bộ nhớ, đọc hết body, rồi trả 200 rỗng. Không mở kết nối nào, nên request không bao giờ tới S3.
 *
 * <p>Đọc body là để SDK chạy hết phần của một lần tải thật: chunked encoding, checksum CRC32 ở
 * trailer, và ký request.
 */
final class RehearsalHttpClient implements SdkHttpClient {

  private static final int OK = 200;

  private SdkHttpRequest request;
  private long bodyBytes;

  @Override
  public ExecutableHttpRequest prepareRequest(HttpExecuteRequest execute) {
    return new ExecutableHttpRequest() {
      @Override
      public HttpExecuteResponse call() throws IOException {
        record(execute.httpRequest(), readBody(execute.contentStreamProvider()));
        return HttpExecuteResponse.builder()
            .response(SdkHttpFullResponse.builder().statusCode(OK).build())
            .responseBody(AbortableInputStream.create(InputStream.nullInputStream()))
            .build();
      }

      @Override
      public void abort() {
        // Không có gì đang chạy để dừng: call() làm xong trong bộ nhớ.
      }
    };
  }

  private static long readBody(Optional<ContentStreamProvider> body) throws IOException {
    if (body.isEmpty()) {
      return 0;
    }
    try (InputStream in = body.get().newStream()) {
      return in.transferTo(OutputStream.nullOutputStream());
    }
  }

  private synchronized void record(SdkHttpRequest received, long bytes) {
    this.request = received;
    this.bodyBytes = bytes;
  }

  /**
   * @return request cuối cùng đã nhận và số byte của body của nó
   * @throws IllegalStateException khi chưa nhận request nào
   */
  synchronized S3MediaStorage.Rehearsal rehearsal() {
    if (request == null) {
      throw new IllegalStateException("No request was rehearsed");
    }
    return new S3MediaStorage.Rehearsal(request, bodyBytes);
  }

  @Override
  public String clientName() {
    return "Rehearsal";
  }

  @Override
  public void close() {
    // Không giữ tài nguyên nào.
  }
}
