package com.tungph7.learnpostgres.feature.site.service;

import java.time.LocalTime;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.regex.Pattern;

import com.tungph7.learnpostgres.common.error.BadRequestException;
import com.tungph7.learnpostgres.common.error.ErrorCode;
import com.tungph7.learnpostgres.feature.route.service.RouteInputRules;
import com.tungph7.learnpostgres.feature.route.service.RouteInputRules.Errors;
import com.tungph7.learnpostgres.feature.site.domain.ContactSettingsContent;
import com.tungph7.learnpostgres.feature.site.dto.ContactChannelSetting;
import com.tungph7.learnpostgres.feature.site.dto.ContactSettingsInput;
import com.tungph7.learnpostgres.feature.site.dto.SiteSettingsResponse.ReplyHours;

/**
 * Luật của một lần lưu kênh liên hệ ở api (API Contract "Kênh liên hệ của admin" của plan PCAR-152;
 * AC23, AC32, NFR7, NFR9), dù admin đã kiểm:
 *
 * <ul>
 *   <li>đủ 7 kênh. Kênh đang bật phải có giá trị; kênh đang tắt mà có giá trị thì giá trị vẫn phải
 *       đúng định dạng: nó sẽ thành link khi bật lại;
 *   <li>đủ một tin nhắn cho mỗi ngôn ngữ của {@code app.locales}, 1–300 ký tự;
 *   <li>địa chỉ tối đa 200 ký tự; bản đồ chỉ là URL nhúng của Google Maps, tối đa 2.000 ký tự. Mã
 *       HTML bị từ chối: lấy {@code src} ra là việc của admin (AC32);
 *   <li>giờ trả lời ở bước 30 phút, có đủ hai đầu, và kết thúc sau khi bắt đầu;
 *   <li>bỏ khoảng trắng đầu và cuối của mỗi ô, như {@code String.strip()}. Không có giá trị thì gửi
 *       {@code null}: chữ trống ở kênh hay bản đồ là một giá trị sai, như bộ ví dụ chung {@code
 *       e2e/contract/contact-examples.json} ghi.
 * </ul>
 *
 * <p>Độ dài đếm như {@code length} của JavaScript, vì web bỏ cả một tin hay địa chỉ dài hơn giới
 * hạn theo cách đếm đó. Số này không bao giờ nhỏ hơn cách đếm của {@code VARCHAR(n)}.
 *
 * <p>Mọi ô sai được báo trong một lần, theo thứ tự của form. Mỗi ô tối đa một lỗi. Ảnh không gắn
 * được là việc của {@code ImageService.replace}.
 */
final class ContactSettingsInputRules {

  static final int MESSAGE_MAX_LENGTH = 300;
  static final int ADDRESS_MAX_LENGTH = 200;
  static final int MAP_EMBED_URL_MAX_LENGTH = 2_000;

  /** Kênh mà giá trị là số điện thoại; giá trị của kênh khác là ID. */
  private static final Set<String> NUMBER_CHANNELS = Set.of("whatsapp", "zalo", "phone");

  private static final Pattern NUMBER = Pattern.compile("[1-9][0-9]{6,14}");
  private static final Pattern ID = Pattern.compile("[A-Za-z0-9._-]{1,64}");

  /** Mẫu của web và của CHECK trong V25; {@code \s} của web gồm cả khoảng trắng Unicode và BOM. */
  private static final Pattern MAP_EMBED_URL =
      Pattern.compile("https://www\\.google\\.com/maps/embed\\?pb=[^\\s\\p{Z}\\uFEFF\"'<>\\\\#]+");

  private static final Pattern HALF_HOUR = Pattern.compile("(?:[01][0-9]|2[0-3]):[03]0");

  private static final String NOT_NULL = "must not be null";

  private ContactSettingsInputRules() {}

  /**
   * @param locales mã của {@code app.locales}, theo {@code position}
   * @return form đã bỏ khoảng trắng đầu và cuối, kênh theo thứ tự của hợp đồng, tin nhắn theo thứ
   *     tự của {@code locales}
   * @throws BadRequestException {@link ErrorCode#VALIDATION_FAILED} với mọi ô sai
   */
  static ContactSettingsContent check(ContactSettingsInput input, List<String> locales) {
    Errors errors = new Errors();
    Map<String, ContactChannelSetting> channels = channels(input.channels(), errors);
    Map<String, String> messages = openingMessages(input.openingMessages(), locales, errors);
    String address = RouteInputRules.strip(input.address());
    if (address != null) {
      checkLength("address", input.address(), address, ADDRESS_MAX_LENGTH, errors);
    }
    String mapEmbedUrl = mapEmbedUrl(input.mapEmbedUrl(), errors);
    ReplyHours hours = input.replyHours();
    LocalTime replyFrom = hours == null ? null : time("replyHours.from", hours.from(), errors);
    LocalTime replyTo = hours == null ? null : time("replyHours.to", hours.to(), errors);
    if (replyFrom != null && replyTo != null && !replyTo.isAfter(replyFrom)) {
      errors.add("replyHours.to", hours.to(), "must be after from");
    }
    if (input.version() == null) {
      errors.add("version", null, NOT_NULL);
    }
    errors.throwIfAny();
    return new ContactSettingsContent(
        channels, messages, address, mapEmbedUrl, replyFrom, replyTo);
  }

  private static Map<String, ContactChannelSetting> channels(
      Map<String, ContactChannelSetting> sent, Errors errors) {
    Map<String, ContactChannelSetting> channels = new LinkedHashMap<>();
    if (sent == null) {
      errors.add("channels", null, NOT_NULL);
      return channels;
    }
    for (String channel : SiteSettingsService.CHANNEL_ORDER) {
      String path = "channels." + channel;
      ContactChannelSetting setting = sent.get(channel);
      if (setting == null) {
        errors.add(path, null, NOT_NULL);
        continue;
      }
      if (setting.isEnabled() == null) {
        errors.add(path + ".isEnabled", null, NOT_NULL);
      }
      channels.put(
          channel,
          new ContactChannelSetting(
              channelValue(path + ".value", channel, setting, errors), setting.isEnabled()));
    }
    sent.keySet().stream()
        .filter(channel -> !SiteSettingsService.CHANNEL_ORDER.contains(channel))
        .forEach(channel -> errors.add("channels." + channel, null, "is not a contact channel"));
    return channels;
  }

  /** Giá trị của kênh; {@code null} khi kênh tắt chưa có giá trị. */
  private static String channelValue(
      String field, String channel, ContactChannelSetting setting, Errors errors) {
    String sent = setting.value();
    String value = RouteInputRules.strip(sent);
    if (value == null && Boolean.TRUE.equals(setting.isEnabled())) {
      errors.add(field, sent, "must not be blank when the channel is enabled");
      return null;
    }
    if (sent == null) {
      return null;
    }
    boolean isNumber = NUMBER_CHANNELS.contains(channel);
    if (value == null || !(isNumber ? NUMBER : ID).matcher(value).matches()) {
      errors.add(
          field,
          sent,
          isNumber
              ? "must be the country code then the number, 7 to 15 digits, without +"
              : "must be 1 to 64 letters, digits, dots, underscores or hyphens");
    }
    return value;
  }

  private static Map<String, String> openingMessages(
      Map<String, String> sent, List<String> locales, Errors errors) {
    Map<String, String> messages = new LinkedHashMap<>();
    if (sent == null) {
      errors.add("openingMessages", null, NOT_NULL);
      return messages;
    }
    for (String locale : locales) {
      String field = "openingMessages." + locale;
      String message = RouteInputRules.strip(sent.get(locale));
      if (message == null) {
        errors.add(field, sent.get(locale), "must not be blank");
      } else {
        checkLength(field, sent.get(locale), message, MESSAGE_MAX_LENGTH, errors);
      }
      messages.put(locale, message);
    }
    sent.keySet().stream()
        .filter(locale -> !locales.contains(locale))
        .forEach(
            locale ->
                errors.add("openingMessages." + locale, null, "is not a language of the site"));
    return messages;
  }

  /** Link quá dài chỉ báo số ký tự: cả một trang HTML có thể đã được dán vào ô này. */
  private static String mapEmbedUrl(String sent, Errors errors) {
    if (sent == null) {
      return null;
    }
    String url = sent.strip();
    if (url.length() > MAP_EMBED_URL_MAX_LENGTH) {
      errors.add("mapEmbedUrl", url.length(), atMost(MAP_EMBED_URL_MAX_LENGTH));
    } else if (!MAP_EMBED_URL.matcher(url).matches()) {
      errors.add(
          "mapEmbedUrl",
          sent,
          "must be a link like https://www.google.com/maps/embed?pb=…, not HTML; null for no map");
    }
    return url;
  }

  private static LocalTime time(String field, String sent, Errors errors) {
    if (sent == null || !HALF_HOUR.matcher(sent).matches()) {
      errors.add(field, sent, "must be a time on the half hour, from 00:00 to 23:30");
      return null;
    }
    return LocalTime.parse(sent);
  }

  private static void checkLength(
      String field, String sent, String text, int max, Errors errors) {
    if (text.length() > max) {
      errors.add(field, sent, atMost(max));
    }
  }

  private static String atMost(int max) {
    return "must be at most %d characters".formatted(max);
  }
}
