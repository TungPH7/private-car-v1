package com.tungph7.learnpostgres.feature.site.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.catchThrowableOfType;
import static org.assertj.core.api.Assertions.tuple;

import java.nio.file.Files;
import java.nio.file.Path;
import java.time.LocalTime;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Stream;
import java.util.stream.StreamSupport;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.MethodSource;
import org.junit.jupiter.params.provider.NullSource;
import org.junit.jupiter.params.provider.ValueSource;

import com.tungph7.learnpostgres.common.error.BadRequestException;
import com.tungph7.learnpostgres.common.error.ErrorCode;
import com.tungph7.learnpostgres.feature.site.domain.ContactSettingsContent;
import com.tungph7.learnpostgres.feature.site.dto.ContactChannelSetting;
import com.tungph7.learnpostgres.feature.site.dto.ContactSettingsInput;
import com.tungph7.learnpostgres.feature.site.dto.SiteSettingsResponse.ReplyHours;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/**
 * Luật của một lần lưu kênh liên hệ (API Contract "Kênh liên hệ của admin" của plan PCAR-152; AC23,
 * AC32, NFR7, NFR9), dù admin đã kiểm. Giá trị của kênh và link bản đồ theo cùng bộ ví dụ với web
 * và admin. Lỗi là 400 {@code VALIDATION_FAILED} với một mục {@code errors[]} cho mỗi ô sai.
 */
class ContactSettingsInputRulesTest {

  /** Maven chạy test ở {@code apps/api}. */
  private static final Path EXAMPLES =
      Path.of("..", "..", "e2e", "contract", "contact-examples.json");

  private static final List<String> LOCALES = List.of("en", "vi", "ko", "zh", "ja", "fr");
  private static final List<String> CHANNELS =
      List.of("whatsapp", "zalo", "messenger", "kakaotalk", "line", "wechat", "phone");
  private static final String NUMBER = "15555550100";
  private static final String MAP = "https://www.google.com/maps/embed?pb=!1m14!1m12";

  // ============================================================
  // Form hợp lệ
  // ============================================================

  @Test
  @DisplayName("Form đủ mọi phần: kênh theo thứ tự của hợp đồng, tin theo thứ tự của site")
  void check_givesTheWholeForm_inTheOrderOfTheContract() {
    Form form = new Form();
    form.channels = new LinkedHashMap<>();
    CHANNELS.reversed().forEach(channel -> form.channels.put(channel, on(valueOf(channel))));
    form.messages = new LinkedHashMap<>();
    LOCALES.reversed().forEach(locale -> form.messages.put(locale, "Hello {brand} " + locale));
    form.address = "Huế, Việt Nam";
    form.mapEmbedUrl = MAP;
    form.replyHours = new ReplyHours("06:00", "22:30");

    ContactSettingsContent content = form.check();

    assertThat(content.channels().keySet()).containsExactlyElementsOf(CHANNELS);
    assertThat(content.channels()).containsEntry("line", on("lanterndrivers.test"));
    assertThat(content.openingMessages().keySet()).containsExactlyElementsOf(LOCALES);
    assertThat(content.openingMessages()).containsEntry("ko", "Hello {brand} ko");
    assertThat(content.address()).isEqualTo("Huế, Việt Nam");
    assertThat(content.mapEmbedUrl()).isEqualTo(MAP);
    assertThat(content.replyFrom()).isEqualTo(LocalTime.of(6, 0));
    assertThat(content.replyTo()).isEqualTo(LocalTime.of(22, 30));
  }

  @Test
  @DisplayName("Kênh tắt không có giá trị, địa chỉ, bản đồ và giờ đều để trống được")
  void check_everythingOptionalLeftOut_isAllowed() {
    ContactSettingsContent content = new Form().check();

    assertThat(content.channels().values()).containsOnly(off(null));
    assertThat(content.address()).isNull();
    assertThat(content.mapEmbedUrl()).isNull();
    assertThat(content.replyFrom()).isNull();
    assertThat(content.replyTo()).isNull();
  }

  @Test
  @DisplayName("AC22: kênh tắt giữ giá trị của nó")
  void check_aChannelTurnedOff_keepsItsValue() {
    assertThat(new Form().channel("zalo", off(NUMBER)).check().channels())
        .containsEntry("zalo", off(NUMBER));
  }

  @Test
  @DisplayName("Bỏ khoảng trắng đầu và cuối của mỗi ô; địa chỉ chỉ có khoảng trắng là không có")
  void check_stripsTheEndsOfEachField() {
    Form form = new Form().channel("phone", on(" " + NUMBER + "\n")).message("en", "\n Hi  you ");
    form.address = " \t ";
    form.mapEmbedUrl = " " + MAP + " ";

    ContactSettingsContent content = form.check();

    assertThat(content.channels()).containsEntry("phone", on(NUMBER));
    assertThat(content.openingMessages()).containsEntry("en", "Hi  you");
    assertThat(content.address()).isNull();
    assertThat(content.mapEmbedUrl()).isEqualTo(MAP);
  }

  @Test
  @DisplayName("NFR7: đúng giới hạn thì được")
  void check_theLongestFields_areAllowed() {
    Form form = new Form().message("vi", "ế".repeat(300));
    form.address = "ế".repeat(200);
    form.mapEmbedUrl = MAP + "1".repeat(2000 - MAP.length());

    ContactSettingsContent content = form.check();

    assertThat(content.openingMessages()).containsEntry("vi", "ế".repeat(300));
    assertThat(content.address()).hasSize(200);
    assertThat(content.mapEmbedUrl()).hasSize(2000);
  }

  // ============================================================
  // Bộ ví dụ chung của ba app
  // ============================================================

  static Stream<Arguments> channelValues() throws Exception {
    return elements(contract().get("channelValues"))
        .flatMap(
            example ->
                Stream.of(true, false)
                    .map(
                        isEnabled ->
                            Arguments.of(
                                example.get("channel").asString(),
                                example.get("value").asString(),
                                isEnabled,
                                example.get("accepted").asBoolean())));
  }

  @ParameterizedTest(name = "AC23 {0} [{1}], on: {2}, accepted: {3}")
  @MethodSource("channelValues")
  void check_aChannelValue_followsTheExamples(
      String channel, String value, boolean isEnabled, boolean accepted) {
    Form form = new Form().channel(channel, new ContactChannelSetting(value, isEnabled));

    if (accepted) {
      assertThat(form.check().channels())
          .containsEntry(channel, new ContactChannelSetting(value, isEnabled));
    } else {
      assertThat(form.errors())
          .extracting(error -> error.get("field"), error -> error.get("rejectedValue"))
          .containsExactly(tuple("channels." + channel + ".value", value));
    }
  }

  static Stream<Arguments> mapEmbedUrls() throws Exception {
    return elements(contract().get("mapEmbedUrls"))
        .map(
            example ->
                Arguments.of(
                    example.get("value").asString(), example.get("accepted").asBoolean()));
  }

  @ParameterizedTest(name = "AC32 [{0}], accepted: {1}")
  @MethodSource("mapEmbedUrls")
  void check_aMapEmbedUrl_followsTheExamples(String value, boolean accepted) {
    expectMapEmbedUrl(value, accepted);
  }

  @ParameterizedTest(name = "AC32 [{0}] is refused")
  @ValueSource(
      strings = {
        "http://www.google.com/maps/embed",
        "https://www.google.com.example.test/maps/embed",
        "https://www.google.com/search",
        "https://www.google.com/maps/embed/../search?pb=1",
        "https://www.google.com:443/maps/embed?pb=1",
        "https://www.google.com/maps/embed?pb=1\u00a02",
        "https://www.google.com/maps/embed?pb=1\ufeff2"
      })
  void check_anotherUrlAsTheMap_isRefused(String value) {
    expectMapEmbedUrl(value, false);
  }

  private static void expectMapEmbedUrl(String value, boolean accepted) {
    Form form = new Form();
    form.mapEmbedUrl = value;

    if (accepted) {
      assertThat(form.check().mapEmbedUrl()).isEqualTo(value);
    } else {
      assertThat(form.errors())
          .containsExactly(
              error(
                  "mapEmbedUrl",
                  value,
                  "must be a link like https://www.google.com/maps/embed?pb=…, not HTML; null for"
                      + " no map"));
    }
  }

  // ============================================================
  // AC23: ô sai
  // ============================================================

  @ParameterizedTest
  @NullSource
  @ValueSource(strings = {"", " "})
  @DisplayName("AC23: kênh đang bật mà ô trống")
  void check_anEnabledChannelWithoutAValue_failsAtItsValue(String value) {
    assertThat(new Form().channel("whatsapp", on(value)).errors())
        .containsExactly(
            error(
                "channels.whatsapp.value", value, "must not be blank when the channel is enabled"));
  }

  @Test
  @DisplayName("Lỗi nói rõ định dạng của số và của ID")
  void check_aWrongValue_saysTheFormatOfTheChannel() {
    assertThat(new Form().channel("zalo", off("0905")).channel("line", on("@a")).errors())
        .extracting(error -> error.get("field"), error -> error.get("message"))
        .containsExactly(
            tuple(
                "channels.zalo.value",
                "must be the country code then the number, 7 to 15 digits, without +"),
            tuple(
                "channels.line.value",
                "must be 1 to 64 letters, digits, dots, underscores or hyphens"));
  }

  @Test
  @DisplayName("Thiếu kênh, kênh null, thiếu isEnabled và kênh lạ: mỗi thứ một lỗi")
  void check_aMissingOrUnknownChannel_failsAtThatChannel() {
    Form form =
        new Form()
            .channel("zalo", null)
            .channel("wechat", new ContactChannelSetting(NUMBER, null))
            .channel("viber", on(NUMBER));
    form.channels.remove("whatsapp");

    assertThat(form.errors())
        .containsExactly(
            error("channels.whatsapp", null, "must not be null"),
            error("channels.zalo", null, "must not be null"),
            error("channels.wechat.isEnabled", null, "must not be null"),
            error("channels.viber", null, "is not a contact channel"));
  }

  @ParameterizedTest
  @NullSource
  @ValueSource(strings = {"", " \n"})
  @DisplayName("AC23: tin nhắn trống, ở ngôn ngữ nào cũng lỗi")
  void check_aBlankMessage_failsAtItsLanguage(String message) {
    assertThat(new Form().message("ja", message).errors())
        .containsExactly(error("openingMessages.ja", message, "must not be blank"));
  }

  @Test
  @DisplayName("AC23: tin nhắn 301 ký tự; emoji đếm như web, là hai")
  void check_aMessageTooLong_failsAtItsLanguage() {
    String tooLong = "a".repeat(301);
    String emoji = "👋".repeat(151);

    assertThat(new Form().message("en", tooLong).message("fr", emoji).errors())
        .containsExactly(
            error("openingMessages.en", tooLong, "must be at most 300 characters"),
            error("openingMessages.fr", emoji, "must be at most 300 characters"));
  }

  @Test
  @DisplayName("Thiếu một ngôn ngữ, hay có ngôn ngữ lạ")
  void check_aMissingOrUnknownLanguage_failsAtThatLanguage() {
    Form form = new Form().message("de", "Hallo");
    form.messages.remove("vi");

    assertThat(form.errors())
        .containsExactly(
            error("openingMessages.vi", null, "must not be blank"),
            error("openingMessages.de", null, "is not a language of the site"));
  }

  @Test
  @DisplayName("NFR7: địa chỉ và link bản đồ quá dài; link chỉ báo số ký tự")
  void check_theAddressAndTheMapTooLong_failAtEach() {
    Form form = new Form();
    form.address = "a".repeat(201);
    form.mapEmbedUrl = MAP + "1".repeat(2001 - MAP.length());

    assertThat(form.errors())
        .containsExactly(
            error("address", form.address, "must be at most 200 characters"),
            error("mapEmbedUrl", 2001, "must be at most 2000 characters"));
  }

  @ParameterizedTest(name = "AC23 {0} to {1} fails at the end of the hours")
  @CsvSource({"22:00,06:00", "08:00,08:00", "00:30,00:00"})
  void check_hoursThatEndBeforeTheyStart_failAtTheEnd(String from, String to) {
    assertThat(new Form().hours(from, to).errors())
        .containsExactly(error("replyHours.to", to, "must be after from"));
  }

  @ParameterizedTest(name = "[{0}] is not a time of the form")
  @NullSource
  @ValueSource(strings = {"", "6:00", "06:15", "24:00", "06:00:00", "06:00\n", "sáu giờ"})
  void check_aTimeOutsideTheHalfHours_failsAtThatTime(String time) {
    String message = "must be a time on the half hour, from 00:00 to 23:30";

    assertThat(new Form().hours(time, "22:00").errors())
        .containsExactly(error("replyHours.from", time, message));
    assertThat(new Form().hours("06:00", time).errors())
        .containsExactly(error("replyHours.to", time, message));
  }

  @Test
  @DisplayName("Body rỗng: mỗi phần bắt buộc một lỗi")
  void check_anEmptyBody_failsAtEachRequiredPart() {
    assertThat(errors(new ContactSettingsInput(null, null, null, null, null, null, null)))
        .containsExactly(
            error("channels", null, "must not be null"),
            error("openingMessages", null, "must not be null"),
            error("version", null, "must not be null"));
  }

  @Test
  @DisplayName("AC23: mọi ô sai được báo trong một lần, theo thứ tự của form")
  void check_givesEveryErrorAtOnce() {
    Form form =
        new Form()
            .channel("phone", on("+" + NUMBER))
            .channel("messenger", on(null))
            .message("fr", "")
            .hours("22:00", "06:00");
    form.address = "a".repeat(201);
    form.mapEmbedUrl = "javascript:alert(1)";
    form.version = null;

    assertThat(form.errors().stream().map(error -> (String) error.get("field")))
        .containsExactly(
            "channels.messenger.value",
            "channels.phone.value",
            "openingMessages.fr",
            "address",
            "mapEmbedUrl",
            "replyHours.to",
            "version");
  }

  // ============================================================
  // Helpers
  // ============================================================

  /** Một form đúng: mọi kênh tắt và trống, đủ 6 tin nhắn, không địa chỉ, bản đồ hay giờ. */
  private static final class Form {
    private Map<String, ContactChannelSetting> channels = new LinkedHashMap<>();
    private Map<String, String> messages = new LinkedHashMap<>();
    private String address;
    private String mapEmbedUrl;
    private ReplyHours replyHours;
    private Long version = 0L;

    private Form() {
      CHANNELS.forEach(channel -> channels.put(channel, off(null)));
      LOCALES.forEach(locale -> messages.put(locale, "Hello {brand}"));
    }

    private Form channel(String channel, ContactChannelSetting setting) {
      channels.put(channel, setting);
      return this;
    }

    private Form message(String locale, String message) {
      messages.put(locale, message);
      return this;
    }

    private Form hours(String from, String to) {
      replyHours = new ReplyHours(from, to);
      return this;
    }

    private ContactSettingsInput input() {
      return new ContactSettingsInput(
          channels, null, messages, address, mapEmbedUrl, replyHours, version);
    }

    private ContactSettingsContent check() {
      return ContactSettingsInputRules.check(input(), LOCALES);
    }

    private List<Map<?, ?>> errors() {
      return ContactSettingsInputRulesTest.errors(input());
    }
  }

  private static ContactChannelSetting on(String value) {
    return new ContactChannelSetting(value, true);
  }

  private static ContactChannelSetting off(String value) {
    return new ContactChannelSetting(value, false);
  }

  private static String valueOf(String channel) {
    return List.of("whatsapp", "zalo", "phone").contains(channel) ? NUMBER : "lanterndrivers.test";
  }

  private static JsonNode contract() throws Exception {
    return JsonMapper.shared().readTree(Files.readString(EXAMPLES));
  }

  private static Stream<JsonNode> elements(JsonNode array) {
    assertThat(array.isArray()).isTrue();
    assertThat(array.isEmpty()).isFalse();
    return StreamSupport.stream(array.spliterator(), false);
  }

  private static List<Map<?, ?>> errors(ContactSettingsInput input) {
    BadRequestException e =
        catchThrowableOfType(
            BadRequestException.class, () -> ContactSettingsInputRules.check(input, LOCALES));
    assertThat(e).as("the input is refused").isNotNull();
    assertThat(e.getCode()).isEqualTo(ErrorCode.VALIDATION_FAILED);
    return ((List<?>) e.getProperties().get("errors"))
        .stream().<Map<?, ?>>map(error -> (Map<?, ?>) error).toList();
  }

  private static Map<?, ?> error(String field, Object rejectedValue, String message) {
    Map<String, Object> error = new LinkedHashMap<>();
    error.put("field", field);
    error.put("rejectedValue", rejectedValue);
    error.put("message", message);
    return error;
  }
}
