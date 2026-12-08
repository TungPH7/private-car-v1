package com.tungph7.learnpostgres.infrastructure.web;

import static java.nio.charset.StandardCharsets.UTF_8;
import static org.assertj.core.api.Assertions.assertThat;

import java.io.IOException;
import java.net.HttpURLConnection;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.util.List;
import java.util.Queue;
import java.util.concurrent.ConcurrentLinkedQueue;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Semaphore;
import java.util.concurrent.TimeUnit;

import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;

/**
 * Web giả cho test của {@link WebRevalidationClient}: một HTTP server thật trên cổng trống của
 * 127.0.0.1, trả lần lượt các phản hồi đã xếp và ghi lại mọi request. Hết phản hồi đã xếp thì trả
 * 200.
 */
final class FakeWebServer implements AutoCloseable {

  /** Phản hồi của một request. */
  sealed interface Reply permits Status, Drop, Hang {}

  /** Trả mã {@code code}, không body. */
  record Status(int code) implements Reply {}

  /** Đóng kết nối mà không trả gì: lỗi mạng. */
  record Drop() implements Reply {}

  /** Chỉ trả {@code code} sau {@link #release()}: client hết timeout trước. */
  record Hang(int code) implements Reply {}

  /** Request web nhận được. */
  record ReceivedRequest(
      String method, String path, String authorization, String contentType, String body) {}

  private static final long WAIT_SECONDS = 10;
  private static final String PATH = "/api/revalidate";

  private final HttpServer server;
  private final ExecutorService executor = Executors.newVirtualThreadPerTaskExecutor();
  private final Queue<Reply> replies;
  private final List<ReceivedRequest> requests = new CopyOnWriteArrayList<>();
  private final Semaphore received = new Semaphore(0);
  private final Semaphore answered = new Semaphore(0);
  private final CountDownLatch released = new CountDownLatch(1);

  private FakeWebServer(List<Reply> replies) throws IOException {
    this.replies = new ConcurrentLinkedQueue<>(replies);
    this.server = HttpServer.create(new InetSocketAddress(InetAddress.getLoopbackAddress(), 0), 0);
    server.createContext("/", this::handle);
    server.setExecutor(executor);
    server.start();
  }

  static FakeWebServer start(Reply... replies) throws IOException {
    return new FakeWebServer(List.of(replies));
  }

  /** URL của webhook, như {@code APP_WEB_REVALIDATE_URL}. */
  String url() {
    return "http://127.0.0.1:" + server.getAddress().getPort() + PATH;
  }

  List<ReceivedRequest> requests() {
    return List.copyOf(requests);
  }

  /** Chờ tới khi web đã nhận đủ {@code count} request, tối đa 10 giây. */
  void awaitRequests(int count) throws InterruptedException {
    assertThat(received.tryAcquire(count, WAIT_SECONDS, TimeUnit.SECONDS))
        .as("web nhận %d request trong %d giây", count, WAIT_SECONDS)
        .isTrue();
  }

  /** Chờ tới khi web đã trả lời đủ {@code count} request, tối đa 10 giây. */
  void awaitAnswers(int count) throws InterruptedException {
    assertThat(answered.tryAcquire(count, WAIT_SECONDS, TimeUnit.SECONDS))
        .as("web trả lời %d request trong %d giây", count, WAIT_SECONDS)
        .isTrue();
  }

  /** Cho các request {@link Hang} trả lời. */
  void release() {
    released.countDown();
  }

  @Override
  public void close() {
    released.countDown();
    server.stop(0);
    executor.shutdownNow();
  }

  private void handle(HttpExchange exchange) throws IOException {
    String body = new String(exchange.getRequestBody().readAllBytes(), UTF_8);
    requests.add(
        new ReceivedRequest(
            exchange.getRequestMethod(),
            exchange.getRequestURI().getPath(),
            exchange.getRequestHeaders().getFirst("Authorization"),
            exchange.getRequestHeaders().getFirst("Content-Type"),
            body));
    received.release();
    Reply reply = replies.poll();
    switch (reply) {
      case null -> respond(exchange, HttpURLConnection.HTTP_OK);
      case Status status -> respond(exchange, status.code());
      case Drop drop -> exchange.close();
      case Hang hang -> {
        awaitRelease();
        respond(exchange, hang.code());
      }
    }
  }

  private void awaitRelease() {
    try {
      released.await(WAIT_SECONDS, TimeUnit.SECONDS);
    } catch (InterruptedException e) {
      Thread.currentThread().interrupt();
    }
  }

  private void respond(HttpExchange exchange, int code) {
    try (exchange) {
      exchange.sendResponseHeaders(code, -1);
      answered.release();
    } catch (IOException e) {
      // Client đã bỏ đi vì hết timeout: không còn ai nhận phản hồi.
    }
  }
}
