package com.tungph7.learnpostgres.feature.infopage.service;

import java.util.ArrayList;
import java.util.List;
import java.util.regex.Pattern;

/**
 * Link trong Markdown rút gọn của trang thông tin và FAQ (mục "Markdown rút gọn" của plan PCAR-152;
 * NFR8): tìm mọi {@code [chữ](đích)} mà web đọc là link, và kiểm đích của nó. Api không dựng nội
 * dung; nó chỉ từ chối một đích mà web sẽ hiện như chữ.
 *
 * <p>Cùng luật với {@code apps/web/src/lib/markdown/parse-markdown.ts} và bản chép của admin, và cả
 * ba đọc một bộ ví dụ, {@code e2e/contract/markdown-examples.json}: sửa luật thì sửa ở đó trước.
 * Khoảng trắng là khoảng trắng của JavaScript ({@link #isSpace}), không phải của {@code
 * String.strip()}.
 *
 * <p>Đọc một lượt từ trái sang phải. Khi đã biết không còn dấu đóng thì không tìm lại, và mọi mẫu
 * dùng lượng từ possessive, không quay lui và không đệ quy, nên thời gian tăng tuyến tính.
 */
final class MarkdownLinks {

  private static final Pattern LINE_BREAK = Pattern.compile("\\r\\n?|\\n");

  /** Tiêu đề, một dòng của danh sách chấm hay số: mỗi dòng là một khối. */
  private static final Pattern ONE_LINE_BLOCK =
      Pattern.compile("(?:##|###|[-*]|\\d{1,3}\\.) [^\\n\\r\\u2028\\u2029]++");

  private static final Pattern QUOTE = Pattern.compile("> [^\\n\\r\\u2028\\u2029]++");

  private static final String BOLD = "**";

  /** Ngoài khoảng trắng, không bao giờ có trong đích của link. */
  private static final String FORBIDDEN_IN_TARGET = "'\"<>\\";

  private static final Pattern PATH_TARGET = Pattern.compile("/(?!/)[^\\n]*+");

  /** Có host, có thể có cổng, và không có tên đăng nhập trước host. */
  private static final Pattern HTTPS_TARGET =
      Pattern.compile("https://[^/?#@:]++(?::\\d{1,5}+)?+(?:[/?#][^\\n]*+)?+");

  private static final Pattern MAILTO_TARGET =
      Pattern.compile(
          "mailto:[\\w.+-]++@[a-z\\d-]++(?:\\.[a-z\\d-]++)++", Pattern.CASE_INSENSITIVE);

  private MarkdownLinks() {}

  /**
   * Một link của nội dung.
   *
   * @param target phần giữa hai dấu ngoặc tròn, nguyên văn
   * @param accepted đích đúng một trong ba dạng ({@link #isAccepted})
   */
  record Link(String target, boolean accepted) {}

  /** Mọi link của {@code markdown} theo thứ tự, kể cả link có đích sai; ảnh không phải link. */
  static List<Link> find(String markdown) {
    List<Link> links = new ArrayList<>();
    for (String block : blocks(markdown)) {
      addLinks(block, true, links);
    }
    return List.copyOf(links);
  }

  /**
   * Link được tới {@code target}: một đường dẫn của web như {@code /contact}, một trang {@code
   * https://} không có tên đăng nhập, hay {@code mailto:} với đúng một địa chỉ.
   */
  static boolean isAccepted(String target) {
    if (target.chars().anyMatch(c -> isSpace(c) || FORBIDDEN_IN_TARGET.indexOf(c) != -1)) {
      return false;
    }
    return PATH_TARGET.matcher(target).matches()
        || HTTPS_TARGET.matcher(target).matches()
        || MAILTO_TARGET.matcher(target).matches();
  }

  /** Chữ của từng khối: link và chữ đậm không vắt qua hai khối. */
  private static List<String> blocks(String markdown) {
    List<String> blocks = new ArrayList<>();
    // Các dòng của đoạn văn hay trích dẫn đang đọc.
    List<String> open = new ArrayList<>();
    boolean quoteIsOpen = false;
    for (String rawLine : LINE_BREAK.split(markdown, -1)) {
      String line = trim(rawLine);
      boolean isOneLineBlock = ONE_LINE_BLOCK.matcher(line).matches();
      boolean isQuote = QUOTE.matcher(line).matches();
      if (line.isEmpty() || isOneLineBlock || isQuote != quoteIsOpen) {
        blocks.add(String.join(" ", open));
        open.clear();
      }
      quoteIsOpen = isQuote;
      if (isOneLineBlock) {
        // Dấu ở đầu dòng không tạo được link, nên không cần bỏ nó ra; chỉ "* " là dễ lẫn với "**".
        blocks.add(line.substring(line.indexOf(' ') + 1));
      } else if (!line.isEmpty()) {
        open.add(isQuote ? line.substring(2) : line);
      }
    }
    blocks.add(String.join(" ", open));
    return blocks;
  }

  /**
   * @param readsBold đọc cả chữ đậm; {@code false} khi {@code text} đã là phần trong của chữ đậm
   */
  private static void addLinks(String text, boolean readsBold, List<Link> links) {
    boolean boldMayClose = readsBold;
    boolean targetMayClose = true;
    int at = 0;
    while (at < text.length()) {
      if (boldMayClose && text.startsWith(BOLD, at)) {
        int end = text.indexOf(BOLD, at + BOLD.length());
        if (end != -1) {
          addLinks(text.substring(at + BOLD.length(), end), false, links);
          at = end + BOLD.length();
          continue;
        }
        boldMayClose = false;
      }
      int targetStart = targetMayClose ? targetStart(text, at) : -1;
      if (targetStart != -1) {
        int end = text.indexOf(')', targetStart);
        if (end != -1) {
          boolean isImage = at > 0 && text.charAt(at - 1) == '!';
          if (!isImage) {
            String target = text.substring(targetStart, end);
            links.add(new Link(target, isAccepted(target)));
          }
          at = end + 1;
          continue;
        }
        targetMayClose = false;
      }
      at++;
    }
  }

  /**
   * Chỗ bắt đầu của đích khi {@code [chữ](} bắt đầu ở {@code at}, hay {@code -1}. Chữ của link
   * không trống và không có ngoặc vuông, nên link bắt đầu ở dấu {@code [} gần nhất.
   */
  private static int targetStart(String text, int at) {
    if (text.charAt(at) != '[') {
      return -1;
    }
    int end = at + 1;
    boolean isBlank = true;
    while (end < text.length() && text.charAt(end) != '[' && text.charAt(end) != ']') {
      isBlank &= isSpace(text.charAt(end));
      end++;
    }
    return !isBlank && text.startsWith("](", end) ? end + 2 : -1;
  }

  /** Như {@code trim()} của JavaScript. */
  private static String trim(String line) {
    int start = 0;
    int end = line.length();
    while (start < end && isSpace(line.charAt(start))) {
      start++;
    }
    while (end > start && isSpace(line.charAt(end - 1))) {
      end--;
    }
    return line.substring(start, end);
  }

  /** {@code \s} và {@code trim()} của JavaScript: gồm cả khoảng trắng không ngắt và BOM. */
  private static boolean isSpace(int c) {
    return c == ' ' || (c >= '\t' && c <= '\r') || c == '\uFEFF' || Character.isSpaceChar(c);
  }
}
