package com.tungph7.learnpostgres.feature.site;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.jdbc.test.autoconfigure.AutoConfigureTestDatabase;
import org.springframework.boot.jdbc.test.autoconfigure.JdbcTest;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.simple.JdbcClient;

import com.tungph7.learnpostgres.AbstractContainerBaseTest;

/**
 * Phần cài đặt site của V25 (PCAR-156, mục Database Changes của plan PCAR-152, ADR-0010): kênh liên
 * hệ, địa chỉ, giờ, bản đồ, mã QR, tin nhắn mở đầu, email thương hiệu và quyền {@code
 * site-settings:manage}, trên Postgres thật. CHECK là lớp chặn thứ hai sau api (NFR7, NFR9).
 *
 * <p>Mỗi test chạy trong transaction của {@code @JdbcTest} và rollback ở cuối; một lệnh sai làm
 * hỏng transaction, nên mỗi test (mỗi lượt của test tham số) chỉ có một lệnh bị từ chối.
 */
@JdbcTest
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
class ContactSettingsSchemaJdbcTest extends AbstractContainerBaseTest {

  private static final String MAP_URL = "https://www.google.com/maps/embed?pb=";

  @Autowired JdbcClient jdbc;

  private void setChannel(String channel, String value, boolean enabled) {
    int rows =
        jdbc.sql("UPDATE app.contact_channels SET value = ?, is_enabled = ? WHERE channel = ?")
            .params(value, enabled, channel)
            .update();
    assertThat(rows).isOne();
  }

  private void setContact(String column, Object value) {
    jdbc.sql("UPDATE app.contact_settings SET " + column + " = ? WHERE id = 1")
        .param(value)
        .update();
  }

  private void setHours(String from, String to) {
    jdbc.sql(
            "UPDATE app.contact_settings"
                + " SET reply_from = CAST(? AS time), reply_to = CAST(? AS time) WHERE id = 1")
        .params(from, to)
        .update();
  }

  private void setMessage(String message) {
    jdbc.sql("UPDATE app.contact_opening_messages SET message = ? WHERE locale = 'en'")
        .param(message)
        .update();
  }

  private void setEmail(String email) {
    jdbc.sql("UPDATE app.site_settings SET contact_email = ? WHERE id = 1").param(email).update();
  }

  // ---- dòng có sẵn -------------------------------------------------------

  @Test
  @DisplayName("7 kênh có sẵn, tất cả tắt và không có giá trị")
  void seedsTheSevenChannelsOffAndEmpty() {
    assertThat(
            jdbc.sql(
                    "SELECT channel FROM app.contact_channels"
                        + " WHERE value IS NULL AND NOT is_enabled ORDER BY channel")
                .query(String.class)
                .list())
        .containsExactly("kakaotalk", "line", "messenger", "phone", "wechat", "whatsapp", "zalo");
  }

  @Test
  @DisplayName("Một dòng cài đặt liên hệ trống, version 0, chưa ai lưu; thương hiệu cũng vậy")
  void seedsOneEmptyContactRowThatNobodySaved() {
    assertThat(jdbc.sql("SELECT * FROM app.contact_settings").query().singleRow())
        .containsEntry("id", 1)
        .containsEntry("address", null)
        .containsEntry("map_embed_url", null)
        .containsEntry("reply_from", null)
        .containsEntry("reply_to", null)
        .containsEntry("wechat_qr_image_id", null)
        .containsEntry("version", 0L)
        .containsEntry("saved_at", null);
    assertThat(
            jdbc.sql("SELECT contact_email, brand_version, brand_saved_at FROM app.site_settings")
                .query()
                .singleRow())
        .containsEntry("contact_email", null)
        .containsEntry("brand_version", 0L)
        .containsEntry("brand_saved_at", null);
  }

  @Test
  @DisplayName("Tin nhắn mở đầu có sẵn ở 6 ngôn ngữ, đúng chữ của SPEC")
  void seedsTheSixOpeningMessagesOfTheSpec() {
    List<String> messages =
        jdbc.sql(
                """
                SELECT m.locale || ': ' || m.message
                FROM app.contact_opening_messages m
                JOIN app.locales l ON l.code = m.locale
                ORDER BY l.position
                """)
            .query(String.class)
            .list();

    assertThat(messages)
        .containsExactly(
            "en: Hello {brand}, I'd like to book a private car.",
            "vi: Xin chào {brand}, tôi muốn đặt xe riêng.",
            "ko: 안녕하세요 {brand}, 전용 차량을 예약하고 싶습니다.",
            "zh: 您好 {brand}，我想预订包车。",
            "ja: こんにちは {brand}、専用車を予約したいです。",
            "fr: Bonjour {brand}, je souhaite réserver une voiture privée.");
  }

  @Test
  @DisplayName("ADMIN có quyền site-settings:manage, module site-settings; CUSTOMER không có")
  void grantsSiteSettingsManageToAdminOnly() {
    assertThat(
            jdbc.sql(
                    """
                    SELECT rp.role_code, p.module, p.http_method, p.path
                    FROM app.role_permissions rp
                    JOIN app.permissions p ON p.code = rp.permission_code
                    WHERE p.code = 'site-settings:manage'
                    """)
                .query()
                .listOfRows())
        .containsExactly(
            Map.of(
                "role_code", "ADMIN",
                "module", "site-settings",
                "http_method", "PUT",
                "path", "/api/v1/admin/contact-settings"));
  }

  @Test
  @DisplayName("Sửa kênh hay cài đặt liên hệ thì trigger đặt lại updated_at")
  void updatingRefreshesUpdatedAt() {
    for (String table : List.of("contact_channels", "contact_settings")) {
      jdbc.sql("UPDATE app." + table + " SET updated_at = now() - interval '1 day'").update();

      assertThat(
              jdbc.sql("SELECT bool_and(updated_at = now()) FROM app." + table)
                  .query(Boolean.class)
                  .single())
          .as(table)
          .isTrue();
    }
  }

  // ---- kênh ---------------------------------------------------------------

  @ParameterizedTest
  @CsvSource({
    "whatsapp,15555550100",
    "zalo,84000000001",
    "phone,1234567",
    "phone,123456789012345",
    "messenger,lantern.drivers_01",
    "kakaotalk,_LanternDrivers",
    "line,Lantern-Drivers",
    "wechat,lanterndrivers.test"
  })
  @DisplayName("Giá trị đúng định dạng được nhận, khi kênh bật và khi kênh tắt")
  void acceptsAWellFormedValue(String channel, String value) {
    setChannel(channel, value, true);
    setChannel(channel, value, false);

    assertThat(
            jdbc.sql("SELECT value FROM app.contact_channels WHERE channel = ?")
                .param(channel)
                .query(String.class)
                .single())
        .isEqualTo(value);
  }

  @ParameterizedTest
  @CsvSource({
    "whatsapp,0123456789",
    "whatsapp,123456",
    "whatsapp,1234567890123456",
    "whatsapp,+15555550100",
    "whatsapp,lanterndrivers",
    "zalo,84 912 345",
    "phone,1555-555-0102",
    "phone,''",
    "messenger,lantern drivers",
    "messenger,''",
    "kakaotalk,@lantern",
    "line,lantern/drivers",
    "line,lantern?x=1",
    "wechat,javascript:alert(1)",
    "wechat,lantérn"
  })
  @DisplayName("Số hay ID sai định dạng bị từ chối, kể cả khi kênh tắt")
  void rejectsAMalformedValueEvenWhenTheChannelIsOff(String channel, String value) {
    assertThatThrownBy(() -> setChannel(channel, value, false))
        .isInstanceOf(DataIntegrityViolationException.class)
        .hasMessageContaining("ck_contact_channels_value_format");
  }

  @ParameterizedTest
  @ValueSource(strings = {"whatsapp", "wechat"})
  @DisplayName("Giá trị có xuống dòng ở cuối bị từ chối")
  void rejectsATrailingNewline(String channel) {
    assertThatThrownBy(() -> setChannel(channel, "15555550100\n", false))
        .isInstanceOf(DataIntegrityViolationException.class)
        .hasMessageContaining("ck_contact_channels_value_format");
  }

  @Test
  @DisplayName("ID dài hơn 64 ký tự bị từ chối; đúng 64 được nhận")
  void rejectsAnIdLongerThanSixtyFourCharacters() {
    setChannel("wechat", "a".repeat(64), true);

    assertThatThrownBy(() -> setChannel("wechat", "a".repeat(65), true))
        .isInstanceOf(DataIntegrityViolationException.class);
  }

  @Test
  @DisplayName("Bật một kênh không có giá trị bị từ chối")
  void rejectsAnEnabledChannelWithoutAValue() {
    assertThatThrownBy(() -> setChannel("wechat", null, true))
        .isInstanceOf(DataIntegrityViolationException.class)
        .hasMessageContaining("ck_contact_channels_enabled_has_value");
  }

  @Test
  @DisplayName("Kênh ngoài 7 kênh bị từ chối")
  void rejectsAnUnknownChannel() {
    assertThatThrownBy(
            () ->
                jdbc.sql("INSERT INTO app.contact_channels (channel) VALUES ('telegram')").update())
        .isInstanceOf(DataIntegrityViolationException.class)
        .hasMessageContaining("ck_contact_channels_channel");
  }

  @Test
  @DisplayName("Một kênh không có hai dòng")
  void rejectsASecondRowOfAChannel() {
    assertThatThrownBy(
            () -> jdbc.sql("INSERT INTO app.contact_channels (channel) VALUES ('line')").update())
        .isInstanceOf(DataIntegrityViolationException.class);
  }

  // ---- địa chỉ, giờ, bản đồ, mã QR -------------------------------------------

  @Test
  @DisplayName("Dòng cài đặt liên hệ thứ hai bị từ chối")
  void rejectsASecondContactRow() {
    assertThatThrownBy(() -> jdbc.sql("INSERT INTO app.contact_settings (id) VALUES (2)").update())
        .isInstanceOf(DataIntegrityViolationException.class)
        .hasMessageContaining("ck_contact_settings_single_row");
  }

  @ParameterizedTest
  @ValueSource(strings = {"", " ", "\t\n", "\u3000"})
  @DisplayName("Địa chỉ chỉ có khoảng trắng bị từ chối")
  void rejectsABlankAddress(String address) {
    assertThatThrownBy(() -> setContact("address", address))
        .isInstanceOf(DataIntegrityViolationException.class)
        .hasMessageContaining("ck_contact_settings_address_non_blank");
  }

  @Test
  @DisplayName("Địa chỉ dài hơn 200 ký tự bị từ chối; đúng 200 được nhận")
  void rejectsAnAddressLongerThanTwoHundredCharacters() {
    setContact("address", "ế".repeat(200));

    assertThatThrownBy(() -> setContact("address", "a".repeat(201)))
        .isInstanceOf(DataIntegrityViolationException.class);
  }

  @Test
  @DisplayName("Giờ trả lời có đủ hai đầu và kết thúc sau bắt đầu được nhận")
  void acceptsReplyHours() {
    setHours("06:00", "22:00");

    assertThat(
            jdbc.sql("SELECT reply_from::text || '-' || reply_to::text FROM app.contact_settings")
                .query(String.class)
                .single())
        .isEqualTo("06:00:00-22:00:00");
  }

  @ParameterizedTest
  @CsvSource({"06:00,", ",22:00"})
  @DisplayName("Giờ trả lời chỉ có một đầu bị từ chối")
  void rejectsHalfOfTheReplyHours(String from, String to) {
    assertThatThrownBy(() -> setHours(from, to))
        .isInstanceOf(DataIntegrityViolationException.class)
        .hasMessageContaining("ck_contact_settings_reply_hours_all_or_none");
  }

  @ParameterizedTest
  @CsvSource({"22:00,06:00", "06:00,06:00"})
  @DisplayName("Giờ kết thúc không sau giờ bắt đầu bị từ chối")
  void rejectsReplyHoursThatDoNotEndAfterTheyStart(String from, String to) {
    assertThatThrownBy(() -> setHours(from, to))
        .isInstanceOf(DataIntegrityViolationException.class)
        .hasMessageContaining("ck_contact_settings_reply_hours_order");
  }

  @Test
  @DisplayName("Link nhúng của Google Maps được nhận, tối đa 2.000 ký tự")
  void acceptsAGoogleMapsEmbedUrl() {
    setContact("map_embed_url", MAP_URL + "!1m14!2d107.5779!3d16.4698!5e0!3m2!1sen!2s");
    setContact("map_embed_url", MAP_URL + "1".repeat(2000 - MAP_URL.length()));

    assertThatThrownBy(
            () -> setContact("map_embed_url", MAP_URL + "1".repeat(2001 - MAP_URL.length())))
        .isInstanceOf(DataIntegrityViolationException.class);
  }

  @ParameterizedTest
  @ValueSource(
      strings = {
        "",
        "<iframe src=\"https://www.google.com/maps/embed?pb=!1m14\"></iframe>",
        "javascript:alert(1)",
        "http://www.google.com/maps/embed?pb=!1m14",
        "https://www.google.com/maps/embed",
        "https://www.google.com/maps/embed?pb=",
        "https://www.google.com/maps/embed/../search?pb=!1m14",
        "https://www.google.com/search?pb=!1m14",
        "https://www.google.com.example.test/maps/embed?pb=!1m14",
        "https://wwwXgoogle.com/maps/embed?pb=!1m14",
        "https://user@www.google.com/maps/embed?pb=!1m14",
        "https://www.google.com:444/maps/embed?pb=!1m14",
        " https://www.google.com/maps/embed?pb=!1m14",
        "https://www.google.com/maps/embed?pb=!1m14 x",
        "https://www.google.com/maps/embed?pb=!1m14\n",
        "https://www.google.com/maps/embed?pb=!1m14#x",
        "https://www.google.com/maps/embed?pb=!1m14\"",
        "https://www.google.com/maps/embed?pb=!1m14'",
        "https://www.google.com/maps/embed?pb=!1m14<",
        "https://www.google.com/maps/embed?pb=!1m14>",
        "https://www.google.com/maps/embed?pb=!1m14\\"
      })
  @DisplayName("Mọi giá trị khác link nhúng của Google Maps bị từ chối")
  void rejectsAnythingThatIsNotAGoogleMapsEmbedUrl(String url) {
    assertThatThrownBy(() -> setContact("map_embed_url", url))
        .isInstanceOf(DataIntegrityViolationException.class)
        .hasMessageContaining("ck_contact_settings_map_embed_url_format");
  }

  @Test
  @DisplayName("Ảnh mã QR đang dùng không xóa được (RESTRICT)")
  void rejectsDeletingTheQrImageInUse() {
    UUID image =
        jdbc.sql(
                """
                INSERT INTO app.images (storage_key, content_type, width, height, byte_size)
                VALUES (?, 'image/jpeg', 1080, 1440, 1000)
                RETURNING id
                """)
            .param("ab".repeat(16))
            .query(UUID.class)
            .single();
    setContact("wechat_qr_image_id", image);

    assertThatThrownBy(() -> jdbc.sql("DELETE FROM app.images WHERE id = ?").param(image).update())
        .isInstanceOf(DataIntegrityViolationException.class)
        .hasMessageContaining("fk_contact_settings_wechat_qr_image");
  }

  @Test
  @DisplayName("Mã QR phải là ảnh có thật")
  void rejectsAnUnknownQrImage() {
    assertThatThrownBy(() -> setContact("wechat_qr_image_id", UUID.randomUUID()))
        .isInstanceOf(DataIntegrityViolationException.class)
        .hasMessageContaining("fk_contact_settings_wechat_qr_image");
  }

  // ---- tin nhắn mở đầu ------------------------------------------------------

  @ParameterizedTest
  @ValueSource(strings = {"", " ", "\n"})
  @DisplayName("Tin nhắn mở đầu trống bị từ chối")
  void rejectsABlankOpeningMessage(String message) {
    assertThatThrownBy(() -> setMessage(message))
        .isInstanceOf(DataIntegrityViolationException.class)
        .hasMessageContaining("ck_contact_opening_messages_message_non_blank");
  }

  @Test
  @DisplayName("Tin nhắn mở đầu dài hơn 300 ký tự bị từ chối; đúng 300 được nhận")
  void rejectsAnOpeningMessageLongerThanThreeHundredCharacters() {
    setMessage("차".repeat(300));

    assertThatThrownBy(() -> setMessage("a".repeat(301)))
        .isInstanceOf(DataIntegrityViolationException.class);
  }

  @Test
  @DisplayName("Tin nhắn mở đầu chỉ có ở ngôn ngữ của web")
  void rejectsAnOpeningMessageInAnUnknownLocale() {
    assertThatThrownBy(
            () ->
                jdbc.sql(
                        "INSERT INTO app.contact_opening_messages (locale, message)"
                            + " VALUES ('de', 'Hallo {brand}')")
                    .update())
        .isInstanceOf(DataIntegrityViolationException.class)
        .hasMessageContaining("fk_contact_opening_messages_locale");
  }

  // ---- email của thương hiệu --------------------------------------------------

  @ParameterizedTest
  @ValueSource(strings = {"hello@lanterndrivers.test", "a.b+c-d_e@mail.example.test"})
  @DisplayName("Một địa chỉ email được nhận")
  void acceptsAnEmailAddress(String email) {
    setEmail(email);

    assertThat(jdbc.sql("SELECT contact_email FROM app.site_settings").query(String.class).single())
        .isEqualTo(email);
  }

  @ParameterizedTest
  @ValueSource(
      strings = {
        "",
        "hello",
        "@lanterndrivers.test",
        "hello@",
        "hello @lanterndrivers.test",
        "hello@lanterndrivers.test\n",
        "a@lanterndrivers.test,b@lanterndrivers.test",
        "a,b@lanterndrivers.test",
        "a;b@lanterndrivers.test",
        "hello@lanterndrivers.test?subject=x",
        "hello&x@lanterndrivers.test",
        "hello%0A@lanterndrivers.test",
        "<hello@lanterndrivers.test>",
        "hello@lanterndrivers.test#x"
      })
  @DisplayName(
      "Giá trị không phải đúng một địa chỉ email, hay thêm được gì vào mailto:, bị từ chối")
  void rejectsAnythingThatIsNotOneEmailAddress(String email) {
    assertThatThrownBy(() -> setEmail(email))
        .isInstanceOf(DataIntegrityViolationException.class)
        .hasMessageContaining("ck_site_settings_contact_email_format");
  }

  @Test
  @DisplayName("Email dài hơn 254 ký tự bị từ chối; đúng 254 được nhận")
  void rejectsAnEmailLongerThanTwoHundredFiftyFourCharacters() {
    String domain = "@lanterndrivers.test";
    setEmail("a".repeat(254 - domain.length()) + domain);

    assertThatThrownBy(() -> setEmail("a".repeat(255 - domain.length()) + domain))
        .isInstanceOf(DataIntegrityViolationException.class);
  }
}
