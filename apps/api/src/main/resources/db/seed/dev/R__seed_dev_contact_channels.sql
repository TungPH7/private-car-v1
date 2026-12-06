-- =====================================================================
-- R__seed_dev_contact_channels.sql
-- Kênh liên hệ thử của Development (NFR19, PCAR-11), để web hiện đủ 6 nút như thật.
--
-- Chỉ chạy khi Flyway có location classpath:db/seed/dev, mà chỉ application-dev.yml thêm.
-- Staging (profile staging) và Production (profile prod) không có location đó, nên mọi kênh
-- trống (AC31).
--
-- Số và ID hư cấu, không thuộc ai: dải 555-01xx dành cho phim ảnh, và miền .test (RFC 2606).
-- Repeatable: Flyway chạy lại khi nội dung file đổi.
--
-- Tiền điều kiện: V21 (app.site_settings và dòng id = 1).
-- =====================================================================

UPDATE app.site_settings
SET whatsapp_number = '15555550100',
    zalo_number     = '15555550101',
    phone_number    = '15555550102',
    messenger_id    = 'lanterndrivers.test',
    kakaotalk_id    = 'lanterndrivers.test',
    line_id         = 'lanterndrivers.test',
    updated_by      = 'seed-dev'
WHERE id = 1;
