package com.tungph7.learnpostgres.feature.site.domain;

import java.time.LocalTime;
import java.util.Map;

import com.tungph7.learnpostgres.feature.site.dto.ContactChannelSetting;

/**
 * Form kênh liên hệ đã qua mọi luật và đã bỏ khoảng trắng đầu, cuối, sẵn sàng để ghi. Ảnh mã QR
 * không ở đây: {@code ImageService.replace} quyết định nó gắn được hay không.
 *
 * @param channels đủ 7 kênh; kênh tắt giữ giá trị của nó
 * @param openingMessages đủ mọi ngôn ngữ của site
 * @param address {@code null} khi không có, như {@code mapEmbedUrl}
 * @param replyFrom có cùng {@code replyTo} hay cùng {@code null}
 */
public record ContactSettingsContent(
    Map<String, ContactChannelSetting> channels,
    Map<String, String> openingMessages,
    String address,
    String mapEmbedUrl,
    LocalTime replyFrom,
    LocalTime replyTo) {}
