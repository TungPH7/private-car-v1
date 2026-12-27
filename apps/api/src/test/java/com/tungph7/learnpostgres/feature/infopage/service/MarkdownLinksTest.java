package com.tungph7.learnpostgres.feature.infopage.service;

import static org.assertj.core.api.Assertions.assertThat;

import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import java.util.List;
import java.util.stream.LongStream;
import java.util.stream.Stream;
import java.util.stream.StreamSupport;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.MethodSource;
import org.junit.jupiter.params.provider.ValueSource;

import com.tungph7.learnpostgres.feature.infopage.service.MarkdownLinks.Link;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/**
 * {@link MarkdownLinks} đọc cùng bộ ví dụ với bộ đọc Markdown của web và admin (NFR8 của PCAR-152,
 * mục "Bộ ví dụ chung" của plan), nên api không nhận link nào mà web hiện như chữ.
 */
class MarkdownLinksTest {

  /** Maven chạy test ở {@code apps/api}. */
  private static final Path EXAMPLES =
      Path.of("..", "..", "e2e", "contract", "markdown-examples.json");

  private static final int BODY_MAX_LENGTH = 20_000;

  private static JsonNode contract() throws Exception {
    return JsonMapper.shared().readTree(Files.readString(EXAMPLES));
  }

  private static Stream<JsonNode> elements(JsonNode array) {
    assertThat(array.isArray()).isTrue();
    return StreamSupport.stream(array.spliterator(), false);
  }

  static Stream<Arguments> examples() throws Exception {
    return elements(contract().get("examples"))
        .map(
            example ->
                Arguments.of(
                    example.get("name").asString(),
                    example.get("markdown").asString(),
                    elements(example.get("links"))
                        .map(
                            link ->
                                new Link(
                                    link.get("target").asString(),
                                    link.get("accepted").asBoolean()))
                        .toList()));
  }

  static Stream<Arguments> targets() throws Exception {
    return elements(contract().get("targets"))
        .map(
            target ->
                Arguments.of(target.get("target").asString(), target.get("accepted").asBoolean()));
  }

  @ParameterizedTest(name = "{0}")
  @MethodSource("examples")
  @DisplayName("NFR8: các link của mỗi ví dụ chung, theo thứ tự")
  void find_givesTheLinksOfTheExample(String name, String markdown, List<Link> links) {
    assertThat(MarkdownLinks.find(markdown)).isEqualTo(links);
  }

  @ParameterizedTest(name = "[{0}] {1}")
  @MethodSource("targets")
  @DisplayName("NFR8: đích của link được nhận hay không, như bộ ví dụ chung")
  void isAccepted_followsTheExamples(String target, boolean accepted) {
    assertThat(MarkdownLinks.isAccepted(target)).isEqualTo(accepted);
  }

  // ---- chỗ JavaScript và Java khác nhau: web là chuẩn ------------------------------

  @ParameterizedTest
  @ValueSource(strings = {"/a\u00a0b", "/a\ufeffb", "/a\u3000b", "/a\u2028b", "/a\u000bb"})
  @DisplayName("Khoảng trắng Unicode trong đích là sai, như \\s của JavaScript")
  void isAccepted_refusesEverySpaceOfJavaScript(String target) {
    assertThat(MarkdownLinks.isAccepted(target)).isFalse();
  }

  @Test
  @DisplayName("Dòng chỉ có khoảng trắng không ngắt tách đoạn, như trim() của JavaScript")
  void find_treatsALineOfNoBreakSpacesAsBlank() {
    assertThat(MarkdownLinks.find("[one\n\u00a0\ufeff\ntwo](javascript:x)")).isEmpty();
    assertThat(MarkdownLinks.find("[one\ntwo](javascript:x)"))
        .containsExactly(new Link("javascript:x", false));
  }

  @Test
  @DisplayName("Link chỉ có khoảng trắng không ngắt làm chữ thì không phải link")
  void find_ignoresALinkWhoseTextIsBlankInJavaScript() {
    assertThat(MarkdownLinks.find("[\u00a0](javascript:x)")).isEmpty();
  }

  @Test
  @DisplayName("Link trong và sau chữ đậm, và không vắt qua dấu đậm")
  void find_readsTheBoldTextOnItsOwn() {
    assertThat(MarkdownLinks.find("**[a](/a)** [b](b) **x [c** d](/c)"))
        .containsExactly(new Link("/a", true), new Link("b", false));
  }

  @Test
  @DisplayName("Đích thiếu dấu đóng không giấu link của đoạn sau")
  void find_afterATargetWithNoEnd_readsTheNextBlock() {
    assertThat(MarkdownLinks.find("[a](/a\n\n- [b](b)")).containsExactly(new Link("b", false));
  }

  // ---- thời gian ------------------------------------------------------------------

  static Stream<String> longestBodies() {
    return Stream.of(
            "[",
            "*",
            "**[",
            "**a",
            "[a](",
            "[a](b) ",
            "[a]",
            "[ ](",
            "![a](/b)",
            "**[a](b)**",
            "> [\n",
            "- [\n",
            "1. a\n",
            " ",
            "\n",
            "# ")
        .map(part -> part.repeat(BODY_MAX_LENGTH / part.length()));
  }

  static Stream<String> longestTargets() {
    return Stream.of(
        "https://" + "a".repeat(BODY_MAX_LENGTH) + "@",
        "https://" + "a:1".repeat(BODY_MAX_LENGTH / 3),
        "mailto:a@" + "a.".repeat(BODY_MAX_LENGTH / 2),
        "mailto:a@a" + ".a".repeat(BODY_MAX_LENGTH / 2) + ",",
        "mailto:" + "a+".repeat(BODY_MAX_LENGTH / 2),
        "/" + "a".repeat(BODY_MAX_LENGTH) + " ");
  }

  @ParameterizedTest
  @MethodSource("longestBodies")
  @DisplayName("NFR8: 20.000 ký tự xấu nhất, như một chuỗi [ hay *, xong trong 50 ms")
  void find_isFastOnTheWorstBody(String body) {
    assertThat(fastest(() -> MarkdownLinks.find(body))).isLessThanOrEqualTo(Duration.ofMillis(50));
  }

  @ParameterizedTest
  @MethodSource("longestTargets")
  @DisplayName("NFR8: đích dài 20.000 ký tự cũng xong trong 50 ms, không tràn stack")
  void find_isFastOnTheWorstTarget(String target) {
    String body = "[a](" + target + ")";

    assertThat(MarkdownLinks.find(body)).containsExactly(new Link(target, false));
    assertThat(fastest(() -> MarkdownLinks.find(body))).isLessThanOrEqualTo(Duration.ofMillis(50));
  }

  @Test
  @DisplayName("Một địa chỉ có rất nhiều đoạn miền vẫn được nhận, không tràn stack")
  void isAccepted_takesAVeryLongAddress() {
    assertThat(MarkdownLinks.isAccepted("mailto:a@a" + ".a".repeat(BODY_MAX_LENGTH / 2))).isTrue();
  }

  /** Lần nhanh nhất trong 5: thời gian của thuật toán, không phải của JIT hay GC. */
  private static Duration fastest(Runnable work) {
    return Duration.ofNanos(
        LongStream.range(0, 5)
            .map(
                run -> {
                  long start = System.nanoTime();
                  work.run();
                  return System.nanoTime() - start;
                })
            .min()
            .orElseThrow());
  }
}
