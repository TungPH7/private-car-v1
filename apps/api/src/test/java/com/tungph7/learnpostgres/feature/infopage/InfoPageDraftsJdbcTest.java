package com.tungph7.learnpostgres.feature.infopage;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import java.util.Map;
import java.util.regex.MatchResult;
import java.util.regex.Pattern;
import java.util.stream.Stream;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.MethodSource;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.jdbc.test.autoconfigure.AutoConfigureTestDatabase;
import org.springframework.boot.jdbc.test.autoconfigure.JdbcTest;
import org.springframework.jdbc.core.simple.JdbcClient;

import com.tungph7.learnpostgres.AbstractContainerBaseTest;

/**
 * Bản nháp 5 trang thông tin mà V26 nạp ở mọi môi trường (PCAR-165; AC3, AC31 của SPEC PCAR-152,
 * mục "Bản nháp nội dung" của plan), cùng mục về tài xế mà V29 thêm vào trang Privacy (PCAR-189),
 * đọc từ Postgres sau migration.
 *
 * <p>Mỗi điều kiện của bảng "Điều kiện kinh doanh" của SPEC có một cụm chữ ở mỗi ngôn ngữ ({@link
 * #CONDITIONS}). Trang nào nhắc tới điều kiện nào nằm ở {@link #conditionsOfEachPage}: một bản dịch
 * ghi sai số hay thiếu "không" thì cụm chữ đó không còn.
 */
@JdbcTest
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
class InfoPageDraftsJdbcTest extends AbstractContainerBaseTest {

  private static final List<String> PAGES =
      List.of("about", "how-booking-works", "cancellation-policy", "privacy-policy", "terms");

  private static final List<String> LOCALES = List.of("en", "vi", "ko", "zh", "ja", "fr");

  private static final Pattern LINK = Pattern.compile("\\[([^\\]]*)]\\(([^)]*)\\)");
  private static final Pattern NUMBER = Pattern.compile("\\d+");

  /** Số của bảng điều kiện, số chỗ của xe, và "Google Analytics 4". Không năm, không số khác. */
  private static final List<String> KNOWN_NUMBERS = List.of("1", "2", "4", "7", "24", "30", "60");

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
          "30 minutes",
          List.of("30 minutes", "30 phút", "30분", "30分钟", "30分", "30 minutes"),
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
          List.of("1–2 days ahead", "trước 1–2 ngày", "1–2일 전", "提前1–2天", "1～2日前", "1 à 2 jours"));

  @Autowired JdbcClient jdbc;

  private record Draft(String page, String locale, String title, String description, String body) {}

  private Draft draft(String page, String locale) {
    return jdbc.sql(
            """
            SELECT page_code AS page, locale, title, seo_description AS description, body
            FROM app.info_page_translations
            WHERE page_code = ? AND locale = ?
            """)
        .params(page, locale)
        .query(Draft.class)
        .single();
  }

  static Stream<Arguments> everyDraft() {
    return PAGES.stream()
        .flatMap(page -> LOCALES.stream().map(locale -> Arguments.of(page, locale)));
  }

  /** Trang và điều kiện mà trang đó nhắc tới, ở mọi ngôn ngữ. */
  static Stream<Arguments> conditionsOfEachPage() {
    Map<String, List<String>> pages =
        Map.of(
            "about", List.of("30 minutes", "60 minutes", "no deposit", "cash"),
            "how-booking-works", List.of("24 hours", "60 minutes", "no deposit", "cash", "ahead"),
            "cancellation-policy", List.of("24 hours", "30 minutes", "60 minutes", "no deposit"),
            "terms",
                List.of("24 hours", "30 minutes", "60 minutes", "no deposit", "cash", "ahead"));
    return pages.entrySet().stream()
        .flatMap(
            page ->
                page.getValue().stream().map(condition -> Arguments.of(page.getKey(), condition)));
  }

  private static List<String> headings(String body) {
    return body.lines()
        .filter(line -> line.startsWith("## "))
        .map(line -> line.substring(3))
        .toList();
  }

  /** Các dấu tiêu đề theo thứ tự, như {@code [##, ###, ###]}. */
  private static List<String> outline(String body) {
    return body.lines()
        .filter(line -> line.startsWith("#"))
        .map(line -> line.substring(0, line.indexOf(' ')))
        .toList();
  }

  private static List<String> targets(String body) {
    return LINK.matcher(body).results().map(link -> link.group(2)).toList();
  }

  @Test
  @DisplayName("AC31: đủ 5 trang, mỗi trang đủ 6 ngôn ngữ; chưa ai lưu, chưa có ảnh")
  void everyPageHasADraftInTheSixLanguages() {
    assertThat(
            jdbc.sql("SELECT code FROM app.info_pages WHERE version = 0 AND image_id IS NULL")
                .query(String.class)
                .list())
        .containsExactlyInAnyOrderElementsOf(PAGES);
    assertThat(
            jdbc.sql("SELECT page_code || ' ' || locale FROM app.info_page_translations")
                .query(String.class)
                .list())
        .containsExactlyInAnyOrderElementsOf(
            everyDraft().map(draft -> draft.get()[0] + " " + draft.get()[1]).toList());
  }

  // ---- chữ của mục SEO -------------------------------------------------------

  @ParameterizedTest
  @CsvSource(
      delimiter = '|',
      textBlock =
          """
about               | vi | Tài xế địa phương ở miền Trung        | Gặp gỡ tài xế địa phương lái xe riêng ở Đà Nẵng, Hội An, Huế, Quảng Trị và Quảng Bình. Giá cố định theo xe. Nhắn cho chúng tôi để lên kế hoạch chuyến đi.
about               | en | Local drivers in Central Vietnam      | Meet the local drivers behind your private car in Da Nang, Hoi An, Hue, Quang Tri and Quang Binh. Fixed price per car. Message us to plan your trip today.
how-booking-works   | vi | Cách đặt xe riêng có tài xế           | Cách đặt xe riêng có tài xế ở Đà Nẵng, Hội An và Huế: gửi chuyến đi, nhận giá cho cả xe, không đặt cọc. Nhắn cho chúng tôi trên ứng dụng bạn đang dùng.
how-booking-works   | en | How to book a private driver          | How to book a private car with driver in Da Nang, Hoi An and Hue: send your trip, get one price per car, no deposit. Message us on the app you already use.
cancellation-policy | vi | Chính sách hủy chuyến xe riêng        | Chính sách hủy chuyến xe riêng: đổi hoặc hủy miễn phí tới 24 giờ trước giờ đón. Xem cách xử lý khi hủy muộn hay lỡ hẹn tài xế, rồi nhắn cho chúng tôi.
cancellation-policy | en | Cancellation policy for private car rides | Private car cancellation policy: change or cancel free up to 24 hours before pickup. See what happens if you cancel later or miss your driver. Message us.
privacy-policy      | vi | Chính sách quyền riêng tư             | Chính sách quyền riêng tư: trang web dùng Google Analytics và Google Ads ra sao, bản đồ và cookie làm gì, tin nhắn của bạn nằm ở đâu. Đọc hoặc hỏi chúng tôi.
privacy-policy      | en | Privacy policy                        | Privacy policy: how this website uses Google Analytics and Google Ads, what the map and cookies do, and what stays in your chat app. Read it, or ask us.
terms               | vi | Điều khoản đặt xe riêng               | Điều khoản đặt xe riêng có tài xế ở miền Trung: giá, thanh toán, đổi chuyến và trách nhiệm của hai bên. Đọc trước khi đặt, còn gì chưa rõ hãy hỏi chúng tôi.
terms               | en | Terms of service                      | Terms of service for booking a private car with driver in Central Vietnam: prices, payment, changes and what we each agree to. Read them before you book.
""")
  @DisplayName("H1 và mô tả bản vi, en nguyên văn từ mục SEO của SPEC")
  void theTitleAndDescriptionAreThoseOfTheSpec(
      String page, String locale, String title, String description) {
    Draft draft = draft(page, locale);

    assertThat(draft.title()).isEqualTo(title);
    assertThat(draft.description()).isEqualTo(description);
  }

  @ParameterizedTest
  @CsvSource(
      delimiter = '|',
      textBlock =
          """
about               | vi | {brand} có tài xế địa phương ở miền Trung: Đà Nẵng, Hội An, Huế, Quảng Trị và Quảng Bình. Bạn đi xe riêng 4 hoặc 7 chỗ, giá theo xe, chốt trước khi đi. | Chúng tôi phục vụ bạn thế nào
about               | en | {brand} gives you local drivers in Central Vietnam: Da Nang, Hoi An, Hue, Quang Tri and Quang Binh. You ride in a private 4- or 7-seat car, for a price per car fixed before you go. | How we look after your trip
how-booking-works   | vi | Cách đặt xe riêng có tài xế ở miền Trung: nhắn một tin gồm ngày đi, nơi đón và số khách, chúng tôi trả lời giá cho cả xe. Bạn trả tiền cho tài xế sau chuyến đi, không đặt cọc. | Ba bước đặt xe riêng · Cần gửi cho chúng tôi những gì · Điều cần biết
how-booking-works   | en | How to book a driver in Central Vietnam: send one message with your date, pickup place and number of passengers, and we reply with a price for the car. You pay the driver after the trip, with no deposit. | Three steps to book your driver · What to send us · Good to know
cancellation-policy | vi | Theo chính sách hủy chuyến xe riêng của chúng tôi, bạn đổi hoặc hủy miễn phí tới 24 giờ trước giờ đón. | Hủy miễn phí · Hủy muộn hơn · Đổi chuyến · Khi khách không đến
cancellation-policy | en | Under our cancellation policy for private car rides, you can change or cancel free up to 24 hours before pickup. | Free cancellation · Late cancellation · Changing a booking · No-show
privacy-policy      | vi | Chính sách quyền riêng tư này nói rõ trang web đo gì, và tin nhắn của bạn nằm ở đâu. | Chúng tôi đo những gì · Cookie và khách ở châu Âu · Bản đồ ở trang Liên hệ · App chat và tin nhắn của bạn · Tài xế của chúng tôi
privacy-policy      | en | This privacy policy explains what this website measures and where your chat messages stay. | What we measure · Cookies and visitors in Europe · The map on our Contact page · Chat apps and your messages · Our drivers
terms               | vi | Đây là điều khoản đặt xe riêng có tài xế của {brand}. | Đặt xe · Giá và thanh toán · Đổi và hủy chuyến · Ngày đi
terms               | en | These are the terms of service for private car bookings with {brand}. | Booking a car · Price and payment · Changes and cancellation · On the day of your trip
""")
  @DisplayName("Câu dẫn và các tiêu đề ## bản vi, en nguyên văn từ mục SEO của SPEC")
  void theLeadAndTheHeadingsAreThoseOfTheSpec(
      String page, String locale, String lead, String headings) {
    String body = draft(page, locale).body();

    assertThat(body.lines().findFirst()).contains(lead);
    assertThat(String.join(" · ", headings(body))).isEqualTo(headings);
  }

  @ParameterizedTest
  @CsvSource(
      delimiter = '|',
      textBlock =
          """
          vi | ### Gửi chuyến đi của bạn | ### Nhận giá và xác nhận     | ### Gặp tài xế
          en | ### Send us your trip     | ### Get one price and confirm | ### Meet your driver
          """)
  @DisplayName("Ba bước của trang Cách đặt xe bản vi, en nguyên văn từ mục SEO của SPEC")
  void theThreeStepsAreThoseOfTheSpec(String locale, String first, String second, String third) {
    assertThat(draft("how-booking-works", locale).body().lines())
        .containsSubsequence(first, second, third);
  }

  // ---- mọi ngôn ngữ ------------------------------------------------------------

  @ParameterizedTest
  @MethodSource("everyDraft")
  @DisplayName("Mỗi bản có câu dẫn trước ##, cùng bố cục tiêu đề và cùng link với bản en")
  void everyDraftHasTheShapeOfTheEnglishOne(String page, String locale) {
    String english = draft(page, "en").body();
    String body = draft(page, locale).body();

    assertThat(body).doesNotStartWith("#");
    assertThat(outline(body)).isEqualTo(outline(english));
    assertThat(targets(body)).containsExactlyInAnyOrderElementsOf(targets(english));
  }

  @ParameterizedTest
  @MethodSource("conditionsOfEachPage")
  @DisplayName("AC31: trang nhắc tới một điều kiện thì ghi đúng bảng của SPEC, ở cả 6 ngôn ngữ")
  void thePageStatesTheConditionInEveryLanguage(String page, String condition) {
    for (int i = 0; i < LOCALES.size(); i++) {
      assertThat(draft(page, LOCALES.get(i)).body())
          .as("%s, %s", page, LOCALES.get(i))
          .contains(CONDITIONS.get(condition).get(i));
    }
  }

  @ParameterizedTest
  @MethodSource("everyDraft")
  @DisplayName("Không số lạ, nên không số điện thoại hay năm; không email")
  void aDraftHoldsNoNumberOfItsOwn(String page, String locale) {
    Draft draft = draft(page, locale);
    String text = draft.title() + "\n" + draft.description() + "\n" + draft.body();

    assertThat(NUMBER.matcher(text).results().map(MatchResult::group)).isSubsetOf(KNOWN_NUMBERS);
    assertThat(text).doesNotContain("@");
  }

  @ParameterizedTest
  @MethodSource("everyDraft")
  @DisplayName("Mọi link là đường dẫn trong web, tới trang có thật, và có chữ")
  void everyLinkGoesToAPageOfTheWeb(String page, String locale) {
    String body = draft(page, locale).body();

    assertThat(targets(body))
        .isNotEmpty()
        .isSubsetOf(
            "/routes",
            "/day-trips",
            "/contact",
            "/how-booking-works",
            "/faq",
            "/cancellation-policy");
    assertThat(LINK.matcher(body).results().map(link -> link.group(1))).noneMatch(String::isBlank);
    // Ngoài link không còn dấu ngoặc nào của Markdown: một link viết sai hiện như chữ trên web.
    assertThat(LINK.matcher(body).replaceAll("")).doesNotContain("[", "]", "(/");
  }

  @ParameterizedTest
  @CsvSource({
    "about,               '/how-booking-works,/day-trips'",
    "how-booking-works,   '/routes,/cancellation-policy,/faq'",
    "cancellation-policy, '/contact'",
    "privacy-policy,      '/contact'",
    "terms,               '/cancellation-policy,/contact'"
  })
  @DisplayName("Mỗi trang có các link của mục SEO")
  void everyPageLinksWhereTheSpecSays(String page, String links) {
    assertThat(targets(draft(page, "en").body())).containsExactlyInAnyOrder(links.split(","));
  }

  @ParameterizedTest
  @ValueSource(strings = {"en", "vi", "ko", "zh", "ja", "fr"})
  @DisplayName("AC3: trang Privacy nói đủ bốn điều của SPEC, và link tới Contact")
  void thePrivacyPageSaysTheFourThings(String locale) {
    int language = LOCALES.indexOf(locale);
    String[] sections = draft("privacy-policy", locale).body().split("\n## ");

    // sections[0] là câu dẫn, sections[5] là mục về tài xế (V29, AC10 của PCAR-154).
    assertThat(sections).hasSize(6);
    assertThat(sections[1]).contains("Google Analytics", "Google Ads");
    String cookie = "ko".equals(locale) ? "쿠키" : "cookie";
    assertThat(sections[2])
        .containsIgnoringCase(cookie)
        .contains(
            List.of(
                    "the United Kingdom or Switzerland",
                    "Vương quốc Anh hoặc Thụy Sĩ",
                    "영국 또는 스위스",
                    "英国或瑞士",
                    "英国、スイス",
                    "Royaume-Uni ou en Suisse")
                .get(language),
            List.of(
                    "off by default",
                    "mặc định tắt",
                    "기본적으로 꺼져",
                    "默认关闭",
                    "初期設定でオフ",
                    "désactivés par défaut")
                .get(language));
    assertThat(sections[3]).contains("Google Maps", "IP").containsIgnoringCase(cookie);
    assertThat(sections[4])
        .contains(
            List.of("no accounts", "không có tài khoản", "계정이 없", "没有账户", "アカウントはなく", "ni compte")
                .get(language),
            "](/contact)");
  }

  @ParameterizedTest
  @MethodSource("everyDraft")
  @DisplayName("Mô tả cho Google: 145–160 ký tự ở vi, en, fr; 70–90 ở ko, zh, ja")
  void theDescriptionFitsTheSearchResult(String page, String locale) {
    int length = draft(page, locale).description().length();

    if (List.of("ko", "zh", "ja").contains(locale)) {
      assertThat(length).isBetween(70, 90);
    } else {
      assertThat(length).isBetween(145, 160);
    }
  }
}
