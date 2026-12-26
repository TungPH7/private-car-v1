-- =====================================================================
-- R__seed_dev_contact_channels.sql
-- Cài đặt liên hệ thử của Development (AC31, NFR13 của PCAR-152; PCAR-156), để web hiện đủ 7 kênh,
-- địa chỉ, bản đồ, giờ trả lời, email và mã QR WeChat như thật.
--
-- Chỉ chạy khi Flyway có location classpath:db/seed/dev, mà chỉ application-dev.yml thêm.
-- Staging (profile staging) và Production (profile prod) không có location đó, nên mọi kênh, địa
-- chỉ, giờ, email và bản đồ trống tới khi bạn nhập trên admin.
--
-- Số và ID hư cấu, không thuộc ai: dải 555-01xx dành cho phim ảnh, và miền .test (RFC 2606). Mã QR
-- trỏ tới một địa chỉ .test. Địa chỉ và bản đồ là Đại Nội Huế, một điểm tham quan.
--
-- Repeatable: Flyway chạy lại khi nội dung file đổi. Mỗi form chỉ được ghi khi chưa ai lưu nó trên
-- admin: version = 0 với form kênh, brand_version = 0 với form thương hiệu. Seed không tăng hai số
-- đó (NFR13). Sau một lần lưu, kênh đã tắt vẫn tắt và ảnh mã QR đã gỡ không trở lại.
--
-- Byte của ảnh nằm ở images/<storage_key>.jpg cạnh file này; api đưa nó lên nơi lưu lúc khởi động
-- (DevSeedImages).
--
-- Tiền điều kiện: V25 (app.contact_channels, app.contact_settings, brand_version), V22 (app.images).
-- =====================================================================

DO $$
BEGIN
    -- ---------------------------------------------------------------------
    -- 1. Form kênh. Khóa dòng của form: một lần lưu cùng lúc trên admin chạy trước hay sau, không
    --    xen vào giữa.
    -- ---------------------------------------------------------------------
    PERFORM 1 FROM app.contact_settings WHERE id = 1 AND version = 0 FOR UPDATE;
    IF FOUND THEN
        UPDATE app.contact_channels c
        SET value = seed.value, is_enabled = true, updated_by = 'seed-dev'
        FROM (VALUES
            ('whatsapp',  '15555550100'),
            ('zalo',      '15555550101'),
            ('messenger', 'lanterndrivers.test'),
            ('kakaotalk', 'lanterndrivers.test'),
            ('line',      'lanterndrivers.test'),
            ('wechat',    'lanterndrivers.test'),
            ('phone',     '15555550102')
        ) AS seed (channel, value)
        WHERE c.channel = seed.channel;

        -- Bản chép cho api bản trước: sáu cột cũ giữ giá trị của kênh đang bật (NFR12).
        UPDATE app.site_settings
        SET whatsapp_number = '15555550100',
            zalo_number     = '15555550101',
            phone_number    = '15555550102',
            messenger_id    = 'lanterndrivers.test',
            kakaotalk_id    = 'lanterndrivers.test',
            line_id         = 'lanterndrivers.test',
            updated_by      = 'seed-dev'
        WHERE id = 1;

        -- Ảnh mã QR, đã gắn: ảnh dọc như WeChat lưu ra.
        INSERT INTO app.images (id, storage_key, content_type, width, height, byte_size, attached_at,
                                created_by, updated_by)
        VALUES ('01970000-0000-7000-8000-000000000901', '5eed0000000000000000000000000020',
                'image/jpeg', 828, 1124, 49163, now(), 'seed-dev', 'seed-dev')
        ON CONFLICT DO NOTHING;

        UPDATE app.contact_settings
        SET address            = 'Hoàng thành Huế (Đại Nội), đường 23 Tháng 8, Huế, Việt Nam',
            map_embed_url      = 'https://www.google.com/maps/embed?pb=!1m14!1m12!1m3!1d3826.3!2d107.5779!3d16.4698!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!5e0!3m2!1sen!2s!4v1700000000000!5m2!1sen!2s',
            reply_from         = '06:00',
            reply_to           = '22:00',
            wechat_qr_image_id = '01970000-0000-7000-8000-000000000901',
            updated_by         = 'seed-dev'
        WHERE id = 1;
    END IF;

    -- ---------------------------------------------------------------------
    -- 2. Form thương hiệu: chỉ email. Tên thương hiệu là của V21.
    -- ---------------------------------------------------------------------
    UPDATE app.site_settings
    SET contact_email = 'hello@lanterndrivers.test',
        updated_by    = 'seed-dev'
    WHERE id = 1
      AND brand_version = 0
      AND contact_email IS DISTINCT FROM 'hello@lanterndrivers.test';
END
$$;
