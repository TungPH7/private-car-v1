package com.tungph7.learnpostgres.feature.infopage;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.regex.MatchResult;
import java.util.regex.Pattern;
import java.util.stream.Collectors;
import java.util.stream.Stream;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.MethodSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.jdbc.test.autoconfigure.AutoConfigureTestDatabase;
import org.springframework.boot.jdbc.test.autoconfigure.JdbcTest;
import org.springframework.jdbc.core.simple.JdbcClient;

import com.tungph7.learnpostgres.AbstractContainerBaseTest;

/**
 * Bản nháp 9 câu FAQ mà V27 nạp ở mọi môi trường (PCAR-167; AC31 của SPEC PCAR-152, mục "Bản nháp
 * nội dung" của plan, mục SEO của USR-INFO04), đọc từ Postgres sau migration.
 *
 * <p>Câu nào nhắc tới điều kiện nào của bảng "Điều kiện kinh doanh" nằm ở {@link
 * #conditionsOfEachQuestion}, và chữ của điều kiện ở mỗi ngôn ngữ ở {@link #CONDITIONS}: một bản
 * dịch ghi sai số hay thiếu "không" thì cụm chữ đó không còn. Cụm chữ giống của {@code
 * InfoPageDraftsJdbcTest}, nên FAQ và 5 trang nói cùng một điều.
 */
@JdbcTest
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
class FaqDraftsJdbcTest extends AbstractContainerBaseTest {

  private static final List<String> LOCALES = List.of("en", "vi", "ko", "zh", "ja", "fr");

  /** Nhóm và vị trí của 9 câu, theo thứ tự hiện trên web. */
  private static final List<String> QUESTIONS =
      List.of(
          "booking 1",
          "booking 2",
          "booking 3",
          "prices 1",
          "prices 2",
          "prices 3",
          "airport 1",
          "airport 2",
          "changes 1");

  private static final Pattern LINK = Pattern.compile("\\[([^\\]]*)]\\(([^)]*)\\)");
  private static final Pattern NUMBER = Pattern.compile("\\d+");

  /** Số của bảng điều kiện và số chỗ của xe. Không năm, không số khác. */
  private static final List<String> KNOWN_NUMBERS = List.of("1", "2", "4", "7", "24", "60");

  /** Điều kiện → cụm chữ theo thứ tự của {@link #LOCALES}. */
  private static final Map<String, List<String>> CONDITIONS =
      Map.of(
          "24 hours",
          List.of(
              "24 hours before pickup",
              "24 giờ trước giờ đón",
              "픽업 24시간 전까지",
              "接送时间前24小时",
              "お迎えの24時間前まで",
              "24 heures avant la prise en charge"),
          "no fee",
          List.of(
              "we charge no fee",
              "chúng tôi không thu phí",
              "수수료는 받지 않습니다",
              "我们不收取费用",
              "手数料はいただきません",
              "nous ne facturons aucuns frais"),
          "60 minutes",
          List.of(
              "60 minutes after your flight lands",
              "60 phút sau khi máy bay hạ cánh",
              "항공편 착륙 후 60분",
              "航班降落后60分钟",
              "到着便の着陸後60分",
              "60 minutes après l'atterrissage"),
          "no deposit",
          List.of("no deposit", "không đặt cọc", "예약금은 없", "无需定金", "デポジットは不要", "aucun acompte"),
          "cash",
          List.of(
              "in cash, in VND or USD",
              "tiền mặt cho tài xế sau chuyến đi, bằng VND hoặc USD",
              "VND 또는 USD 현금",
              "越南盾或美元现金",
              "現金（VNDまたはUSD）",
              "en espèces, en VND ou en USD"),
          "ahead",
          List.of("1–2 days ahead", "trước 1–2 ngày", "1–2일 전", "提前1–2天", "1～2日前", "1 à 2 jours"),
          "same day",
          List.of(
              "if a car is still free",
              "nếu còn xe",
              "남은 차량이 있으면",
              "如果还有空车",
              "空いている車があれば",
              "s'il reste une voiture"));

  @Autowired JdbcClient jdbc;

  private record Draft(String question, String answer) {}

  /**
   * @param place nhóm và vị trí, như {@code booking 1}
   */
  private Draft draft(String place, String locale) {
    return jdbc.sql(
            """
            SELECT t.question, t.answer
            FROM app.faq_items i
            JOIN app.faq_translations t ON t.item_id = i.id
            WHERE i.group_code || ' ' || i.position = ? AND t.locale = ?
            """)
        .params(place, locale)
        .query(Draft.class)
        .single();
  }

  static Stream<Arguments> everyDraft() {
    return QUESTIONS.stream()
        .flatMap(place -> LOCALES.stream().map(locale -> Arguments.of(place, locale)));
  }

  /** Câu hỏi và điều kiện mà câu trả lời nhắc tới, ở mọi ngôn ngữ. */
  static Stream<Arguments> conditionsOfEachQuestion() {
    Map<String, List<String>> questions =
        Map.of(
            "booking 2", List.of("ahead", "same day"),
            "booking 3", List.of("ahead", "same day"),
            "prices 3", List.of("cash", "no deposit"),
            "airport 2", List.of("60 minutes"),
            "changes 1", List.of("24 hours", "no fee"));
    return questions.entrySet().stream()
        .flatMap(
            question ->
                question.getValue().stream()
                    .map(condition -> Arguments.of(question.getKey(), condition)));
  }

  private static List<String> targets(String answer) {
    return LINK.matcher(answer).results().map(link -> link.group(2)).toList();
  }

  private static Set<String> numbers(String text) {
    return NUMBER.matcher(text).results().map(MatchResult::group).collect(Collectors.toSet());
  }

  @Test
  @DisplayName("AC31: đủ 9 câu trong 4 nhóm, mỗi câu đủ 6 ngôn ngữ; đang bật, chưa ai lưu")
  void everyQuestionHasADraftInTheSixLanguages() {
    assertThat(
            jdbc.sql(
                    "SELECT group_code || ' ' || position FROM app.faq_items"
                        + " WHERE is_visible AND version = 0")
                .query(String.class)
                .list())
        .containsExactlyInAnyOrderElementsOf(QUESTIONS);
    assertThat(
            jdbc.sql(
                    """
                    SELECT i.group_code || ' ' || i.position || ' ' || t.locale
                    FROM app.faq_items i
                    JOIN app.faq_translations t ON t.item_id = i.id
                    """)
                .query(String.class)
                .list())
        .containsExactlyInAnyOrderElementsOf(
            everyDraft().map(draft -> draft.get()[0] + " " + draft.get()[1]).toList());
  }

  @ParameterizedTest
  @CsvSource(
      delimiter = '|',
      textBlock =
          """
booking 1 | How do I book a car?          | Comment réserver une voiture ?
booking 2 | How far ahead should I book?  | Combien de temps à l'avance faut-il réserver ?
booking 3 | Can I book for today?         | Puis-je réserver pour aujourd'hui ?
prices 1  | Is the price per person?      | Le prix est-il par personne ?
prices 2  | What does the price include?  | Que comprend le prix ?
prices 3  | How do I pay?                 | Comment payer ?
airport 1 | Where will my driver meet me? | Où le chauffeur m'attend-il ?
airport 2 | What if my flight is late?    | Et si mon vol a du retard ?
changes 1 | Can I cancel for free?        | Puis-je annuler sans frais ?
""")
  @DisplayName("9 câu hỏi là của bản vẽ USR-INFO04, bản en và fr, đúng nhóm và thứ tự")
  void theQuestionsAreThoseOfTheDesign(String place, String english, String french) {
    assertThat(draft(place, "en").question()).isEqualTo(english);
    assertThat(draft(place, "fr").question()).isEqualTo(french);
  }

  @ParameterizedTest
  @MethodSource("conditionsOfEachQuestion")
  @DisplayName("AC31: câu nhắc tới một điều kiện thì ghi đúng bảng của SPEC, ở cả 6 ngôn ngữ")
  void theAnswerStatesTheConditionInEveryLanguage(String place, String condition) {
    for (int i = 0; i < LOCALES.size(); i++) {
      assertThat(draft(place, LOCALES.get(i)).answer())
          .as("%s, %s", place, LOCALES.get(i))
          .contains(CONDITIONS.get(condition).get(i));
    }
  }

  @ParameterizedTest
  @MethodSource("everyDraft")
  @DisplayName("Không số lạ, nên không số điện thoại hay năm; số giống bản en; không email")
  void aDraftHoldsNoNumberOfItsOwn(String place, String locale) {
    String text = draft(place, locale).question() + "\n" + draft(place, locale).answer();
    // Bản ja viết "1台", "1人" ở chỗ bản en viết bằng chữ; "1–2 days" là một điều kiện ở trên.
    Set<String> small = Set.of("1", "2");
    Set<String> own = numbers(text);
    Set<String> english = numbers(draft(place, "en").answer());

    assertThat(own).isSubsetOf(KNOWN_NUMBERS);
    own.removeAll(small);
    english.removeAll(small);
    assertThat(own).isEqualTo(english);
    assertThat(text).doesNotContain("@");
  }

  @ParameterizedTest
  @CsvSource({
    "booking 1, /how-booking-works",
    "booking 2,",
    "booking 3, /contact",
    "prices 1,",
    "prices 2,",
    "prices 3,",
    "airport 1,",
    "airport 2, /contact",
    "changes 1, /cancellation-policy"
  })
  @DisplayName("Mỗi ngôn ngữ có đúng các link của mục SEO, chữ của link không trống")
  void everyAnswerLinksWhereTheSpecSays(String place, String link) {
    for (String locale : LOCALES) {
      String answer = draft(place, locale).answer();

      assertThat(targets(answer))
          .as("%s, %s", place, locale)
          .isEqualTo(link == null ? List.of() : List.of(link));
      assertThat(LINK.matcher(answer).results().map(found -> found.group(1)))
          .noneMatch(String::isBlank);
      // Ngoài link không còn dấu ngoặc nào của Markdown: một link viết sai hiện như chữ trên web.
      assertThat(LINK.matcher(answer).replaceAll("")).doesNotContain("[", "]", "(/");
    }
  }

  @ParameterizedTest
  @MethodSource("everyDraft")
  @DisplayName("Câu trả lời là một đoạn; dài 40–60 từ ở vi, en, fr như mục SEO")
  void theAnswerIsShort(String place, String locale) {
    String answer = draft(place, locale).answer();

    assertThat(answer).doesNotContain("\n").isEqualTo(answer.strip());
    if (List.of("en", "vi", "fr").contains(locale)) {
      String text = LINK.matcher(answer).replaceAll("$1");
      assertThat(text.split("\\s+").length).as(text).isBetween(40, 60);
    }
  }

  @ParameterizedTest
  @MethodSource("everyDraft")
  @DisplayName("Không nêu tên app chat: kênh có thể đang tắt, và Production chưa có kênh nào")
  void anAnswerNamesNoChatApp(String place, String locale) {
    assertThat(draft(place, locale).answer().toLowerCase(Locale.ROOT))
        .doesNotContain("whatsapp", "zalo", "messenger", "kakao", "line", "wechat");
  }
}
