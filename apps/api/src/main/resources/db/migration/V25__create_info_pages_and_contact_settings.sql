-- =====================================================================
-- V25__create_info_pages_and_contact_settings.sql
-- Lược đồ của Epic PCAR-152 (PCAR-156; mục Database Changes của docs/specs/PCAR-152/plan.md,
-- NFR7, NFR9, NFR12, NFR13, ADR-0010):
--   1) app.contact_channels        — 7 kênh liên hệ, mỗi kênh một dòng: giá trị, đang bật hay tắt.
--      app.contact_settings        — địa chỉ, link nhúng bản đồ, giờ trả lời, ảnh mã QR WeChat;
--                                    đúng một dòng (id = 1), version riêng của form kênh.
--      app.contact_opening_messages — tin nhắn mở đầu, một dòng mỗi ngôn ngữ.
--   2) app.site_settings           — thêm contact_email, brand_version, brand_saved_at.
--   3) app.info_pages, app.info_page_translations — 5 trang thông tin, nội dung Markdown rút gọn.
--   4) app.faq_items, app.faq_translations        — câu hỏi thường gặp theo nhóm, có thứ tự.
--   5) Quyền info-page:manage, site-settings:manage cho ADMIN.
--
-- Chỉ thêm bảng, cột và dòng (NFR12). Bản api trước đọc app.site_settings theo tên cột, chỉ ghi các
-- cột theme, và không biết bảng mới. Sáu cột kênh cũ của app.site_settings (whatsapp_number,
-- zalo_number, phone_number, messenger_id, kakaotalk_id, line_id) từ nay là bản chép của kênh đang
-- bật, NULL khi kênh tắt: ai ghi app.contact_channels thì ghi lại sáu cột trong cùng transaction,
-- nên rollback không làm hiện lại kênh đã tắt. Sáu cột được bỏ sớm nhất ở bản release thứ hai có
-- code của Epic này.
--
-- version = 0 (và brand_version = 0) nghĩa là chưa ai lưu trên admin. Migration sau và seed của
-- Development chỉ được sửa dòng còn 0, và không tăng số này (NFR13).
--
-- CHECK và khóa ngoại là lớp chặn thứ hai sau api (NFR7): định dạng số và ID của kênh như V21, kênh
-- bật phải có giá trị, link nhúng đúng dạng của Google Maps, email không thêm được gì vào mailto:,
-- và ON DELETE RESTRICT chặn việc dọn xóa ảnh đang dùng.
--
-- 5 trang và 9 câu FAQ không nằm ở đây: V26 và V27 nạp bản nháp.
--
-- Tiền điều kiện: V2 (app.gen_uuid_v7, app.set_updated_at), V20 (app.permissions,
-- app.role_permissions), V21 (app.site_settings và dòng id = 1), V22 (app.locales, app.images,
-- app.has_text).
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Kênh liên hệ, cài đặt liên hệ, tin nhắn mở đầu
-- ---------------------------------------------------------------------
CREATE TABLE app.contact_channels (
    channel         VARCHAR(16)     PRIMARY KEY,

    value           VARCHAR(64)     NULL,
    is_enabled      BOOLEAN         NOT NULL DEFAULT false,

    created_at      TIMESTAMPTZ     NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ     NOT NULL DEFAULT now(),
    created_by      VARCHAR(64)     NOT NULL DEFAULT 'system',
    updated_by      VARCHAR(64)     NOT NULL DEFAULT 'system',

    CONSTRAINT ck_contact_channels_channel CHECK (
        channel IN ('whatsapp', 'zalo', 'messenger', 'kakaotalk', 'line', 'wechat', 'phone')),
    CONSTRAINT ck_contact_channels_value_format CHECK (
        CASE WHEN channel IN ('whatsapp', 'zalo', 'phone') THEN value ~ '^[1-9][0-9]{6,14}$'
             ELSE value ~ '^[A-Za-z0-9._-]+$'
        END),
    CONSTRAINT ck_contact_channels_enabled_has_value CHECK (NOT is_enabled OR value IS NOT NULL)
);

CREATE TRIGGER trg_contact_channels_set_updated_at
    BEFORE UPDATE ON app.contact_channels
    FOR EACH ROW
    EXECUTE FUNCTION app.set_updated_at();

COMMENT ON TABLE  app.contact_channels            IS 'Kênh liên hệ, đúng 7 dòng (ADR-0010). Web chỉ nhận kênh đang bật. Mỗi lần ghi phải chép kênh đang bật sang sáu cột kênh cũ của app.site_settings trong cùng transaction.';
COMMENT ON COLUMN app.contact_channels.value      IS 'whatsapp, zalo, phone: số E.164 không dấu +, 7 tới 15 chữ số. Kênh khác: ID, chỉ [A-Za-z0-9._-], tối đa 64. NULL: chưa có. Kênh tắt vẫn giữ giá trị để bật lại.';
COMMENT ON COLUMN app.contact_channels.is_enabled IS 'Hiện trên web. Kênh bật phải có giá trị.';

CREATE TABLE app.contact_settings (
    id                 SMALLINT        PRIMARY KEY DEFAULT 1,

    address            VARCHAR(200)    NULL,
    map_embed_url      VARCHAR(2000)   NULL,
    reply_from         TIME(0)         NULL,
    reply_to           TIME(0)         NULL,
    wechat_qr_image_id UUID            NULL,

    version            BIGINT          NOT NULL DEFAULT 0,
    saved_at           TIMESTAMPTZ     NULL,

    created_at         TIMESTAMPTZ     NOT NULL DEFAULT now(),
    updated_at         TIMESTAMPTZ     NOT NULL DEFAULT now(),
    created_by         VARCHAR(64)     NOT NULL DEFAULT 'system',
    updated_by         VARCHAR(64)     NOT NULL DEFAULT 'system',

    CONSTRAINT fk_contact_settings_wechat_qr_image
        FOREIGN KEY (wechat_qr_image_id) REFERENCES app.images (id) ON DELETE RESTRICT,
    CONSTRAINT ck_contact_settings_single_row        CHECK (id = 1),
    CONSTRAINT ck_contact_settings_address_non_blank CHECK (app.has_text(address)),
    CONSTRAINT ck_contact_settings_map_embed_url_format CHECK (
        map_embed_url ~ '^https://www\.google\.com/maps/embed\?pb=[^\s"''<>\\#]+$'),
    CONSTRAINT ck_contact_settings_reply_hours_all_or_none CHECK (
        (reply_from IS NULL) = (reply_to IS NULL)),
    CONSTRAINT ck_contact_settings_reply_hours_order CHECK (reply_to > reply_from)
);

CREATE TRIGGER trg_contact_settings_set_updated_at
    BEFORE UPDATE ON app.contact_settings
    FOR EACH ROW
    EXECUTE FUNCTION app.set_updated_at();

COMMENT ON TABLE  app.contact_settings                    IS 'Cài đặt liên hệ, đúng một dòng (id = 1). NULL: web không hiện phần đó.';
COMMENT ON COLUMN app.contact_settings.address            IS 'Địa chỉ, hiện nguyên văn ở mọi ngôn ngữ. Tối đa 200.';
COMMENT ON COLUMN app.contact_settings.map_embed_url      IS 'Link nhúng của Google Maps: https://www.google.com/maps/embed?pb=…, không phải mã HTML. Tối đa 2.000 (NFR9).';
COMMENT ON COLUMN app.contact_settings.reply_from         IS 'Giờ bắt đầu trả lời tin, giờ treo tường ở Việt Nam. Có cùng reply_to hay cùng NULL.';
COMMENT ON COLUMN app.contact_settings.reply_to           IS 'Giờ kết thúc, sau reply_from.';
COMMENT ON COLUMN app.contact_settings.wechat_qr_image_id IS 'Ảnh mã QR WeChat. RESTRICT: ảnh đang được trỏ tới không bị dọn.';
COMMENT ON COLUMN app.contact_settings.version            IS 'Version của form kênh, chỉ lần lưu trên admin tăng. 0: chưa ai lưu, seed và migration còn được sửa (NFR13).';
COMMENT ON COLUMN app.contact_settings.saved_at           IS 'Lần lưu cuối trên admin. NULL: chưa ai lưu.';

CREATE TABLE app.contact_opening_messages (
    locale          VARCHAR(8)      PRIMARY KEY,
    message         VARCHAR(300)    NOT NULL,

    CONSTRAINT fk_contact_opening_messages_locale FOREIGN KEY (locale) REFERENCES app.locales (code),
    CONSTRAINT ck_contact_opening_messages_message_non_blank CHECK (app.has_text(message))
);

COMMENT ON TABLE  app.contact_opening_messages         IS 'Tin nhắn mở đầu soạn sẵn cho app chat, một dòng mỗi ngôn ngữ, đủ 6. Lưu cùng form kênh, theo version của app.contact_settings.';
COMMENT ON COLUMN app.contact_opening_messages.message IS '1–300 ký tự. {brand} được lưu như chữ, web thay bằng tên thương hiệu lúc hiện.';

-- ---------------------------------------------------------------------
-- 2. Thương hiệu: email và version riêng
-- ---------------------------------------------------------------------
ALTER TABLE app.site_settings
    ADD COLUMN contact_email  VARCHAR(254) NULL,
    ADD COLUMN brand_version  BIGINT       NOT NULL DEFAULT 0,
    ADD COLUMN brand_saved_at TIMESTAMPTZ  NULL,
    ADD CONSTRAINT ck_site_settings_contact_email_format CHECK (
        contact_email ~ '^[^\s@?&%#,;:<>()"\\]+@[^\s@?&%#,;:<>()"\\]+$');

COMMENT ON COLUMN app.site_settings.contact_email  IS 'Email liên hệ: đúng một địa chỉ, không có ký tự thêm được gì vào link mailto: (NFR9). NULL: web không hiện.';
COMMENT ON COLUMN app.site_settings.brand_version  IS 'Version của form thương hiệu, chỉ lần lưu trên admin tăng. 0: chưa ai lưu. Tách khỏi version, là số của theme dịp lễ (NFR7).';
COMMENT ON COLUMN app.site_settings.brand_saved_at IS 'Lần lưu cuối của form thương hiệu. NULL: chưa ai lưu.';

-- ---------------------------------------------------------------------
-- 3. Trang thông tin
-- ---------------------------------------------------------------------
CREATE TABLE app.info_pages (
    code               VARCHAR(32)     PRIMARY KEY,

    image_id           UUID            NULL,
    content_updated_at TIMESTAMPTZ     NOT NULL DEFAULT now(),

    created_at         TIMESTAMPTZ     NOT NULL DEFAULT now(),
    updated_at         TIMESTAMPTZ     NOT NULL DEFAULT now(),
    created_by         VARCHAR(64)     NOT NULL DEFAULT 'system',
    updated_by         VARCHAR(64)     NOT NULL DEFAULT 'system',
    version            BIGINT          NOT NULL DEFAULT 0,

    CONSTRAINT fk_info_pages_image FOREIGN KEY (image_id) REFERENCES app.images (id) ON DELETE RESTRICT,
    CONSTRAINT ck_info_pages_code CHECK (
        code IN ('about', 'how-booking-works', 'cancellation-policy', 'privacy-policy', 'terms')),
    CONSTRAINT ck_info_pages_image_only_about CHECK (image_id IS NULL OR code = 'about')
);

CREATE TRIGGER trg_info_pages_set_updated_at
    BEFORE UPDATE ON app.info_pages
    FOR EACH ROW
    EXECUTE FUNCTION app.set_updated_at();

COMMENT ON TABLE  app.info_pages                    IS '5 trang thông tin (ADR-0010). code cũng là đường dẫn của trang trên web.';
COMMENT ON COLUMN app.info_pages.image_id           IS 'Ảnh, chỉ trang about. RESTRICT: ảnh đang được trỏ tới không bị dọn.';
COMMENT ON COLUMN app.info_pages.content_updated_at IS 'Ngày "Last updated" của trang: ngày nạp bản nháp, rồi lần Lưu cuối trên admin. Migration sửa bản nháp không đổi nó (NFR13).';
COMMENT ON COLUMN app.info_pages.version            IS 'Chỉ lần Lưu trên admin tăng. 0: chưa ai lưu, migration còn được sửa bản nháp.';

CREATE TABLE app.info_page_translations (
    page_code       VARCHAR(32)     NOT NULL,
    locale          VARCHAR(8)      NOT NULL,

    title           VARCHAR(120)    NOT NULL,
    seo_description VARCHAR(160)    NOT NULL,
    body            VARCHAR(20000)  NOT NULL,

    CONSTRAINT info_page_translations_pkey PRIMARY KEY (page_code, locale),
    CONSTRAINT fk_info_page_translations_page   FOREIGN KEY (page_code) REFERENCES app.info_pages (code) ON DELETE CASCADE,
    CONSTRAINT fk_info_page_translations_locale FOREIGN KEY (locale)    REFERENCES app.locales (code),
    CONSTRAINT ck_info_page_translations_text_non_blank CHECK (app.has_text(title)
                                                           AND app.has_text(seo_description)
                                                           AND app.has_text(body))
);

COMMENT ON TABLE  app.info_page_translations                 IS 'Nội dung của trang ở một ngôn ngữ. Ngôn ngữ chưa có nội dung thì không có dòng. {brand} được lưu như chữ.';
COMMENT ON COLUMN app.info_page_translations.title           IS 'H1 của trang, tối đa 120.';
COMMENT ON COLUMN app.info_page_translations.seo_description IS 'Meta description, tối đa 160.';
COMMENT ON COLUMN app.info_page_translations.body            IS 'Markdown rút gọn, nguyên văn, tối đa 20.000. DB và API không giữ hay trả HTML.';

-- ---------------------------------------------------------------------
-- 4. FAQ
-- ---------------------------------------------------------------------
CREATE TABLE app.faq_items (
    id              UUID            PRIMARY KEY DEFAULT app.gen_uuid_v7(),

    group_code      VARCHAR(16)     NOT NULL,
    position        INTEGER         NOT NULL,
    is_visible      BOOLEAN         NOT NULL DEFAULT false,

    created_at      TIMESTAMPTZ     NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ     NOT NULL DEFAULT now(),
    created_by      VARCHAR(64)     NOT NULL DEFAULT 'system',
    updated_by      VARCHAR(64)     NOT NULL DEFAULT 'system',
    version         BIGINT          NOT NULL DEFAULT 0,

    CONSTRAINT faq_items_group_position_unique UNIQUE (group_code, position) DEFERRABLE INITIALLY DEFERRED,
    CONSTRAINT ck_faq_items_group_code        CHECK (group_code IN ('booking', 'prices', 'airport', 'changes')),
    CONSTRAINT ck_faq_items_position_positive CHECK (position >= 1)
);

CREATE TRIGGER trg_faq_items_set_updated_at
    BEFORE UPDATE ON app.faq_items
    FOR EACH ROW
    EXECUTE FUNCTION app.set_updated_at();

COMMENT ON TABLE  app.faq_items            IS 'Câu hỏi thường gặp. Web hiện câu đang bật, theo thứ tự nhóm booking, prices, airport, changes rồi position.';
COMMENT ON COLUMN app.faq_items.position   IS 'Thứ tự trong nhóm, từ 1. UNIQUE DEFERRABLE INITIALLY DEFERRED: đổi thứ tự trong một transaction, kiểm lúc commit.';
COMMENT ON COLUMN app.faq_items.is_visible IS 'Hiện trên web.';
COMMENT ON COLUMN app.faq_items.version    IS 'Chỉ lần lưu trên admin tăng. 0: chưa ai lưu, migration còn được sửa bản nháp (NFR13).';

CREATE TABLE app.faq_translations (
    item_id         UUID            NOT NULL,
    locale          VARCHAR(8)      NOT NULL,

    question        VARCHAR(200)    NOT NULL,
    answer          VARCHAR(2000)   NOT NULL,

    CONSTRAINT faq_translations_pkey PRIMARY KEY (item_id, locale),
    CONSTRAINT fk_faq_translations_item   FOREIGN KEY (item_id) REFERENCES app.faq_items (id) ON DELETE CASCADE,
    CONSTRAINT fk_faq_translations_locale FOREIGN KEY (locale)  REFERENCES app.locales (code),
    CONSTRAINT ck_faq_translations_text_non_blank CHECK (app.has_text(question) AND app.has_text(answer))
);

COMMENT ON TABLE  app.faq_translations        IS 'Câu hỏi và câu trả lời ở một ngôn ngữ. Ngôn ngữ chưa dịch thì không có dòng. {brand} được lưu như chữ.';
COMMENT ON COLUMN app.faq_translations.answer IS 'Markdown rút gọn, nguyên văn, tối đa 2.000.';

-- ---------------------------------------------------------------------
-- 5. Dòng có sẵn
-- ---------------------------------------------------------------------
-- Chép kênh: cột có giá trị thành kênh đang bật, cột NULL thành kênh tắt không có giá trị.
INSERT INTO app.contact_channels (channel, value, is_enabled)
SELECT old.channel, old.value, old.value IS NOT NULL
FROM app.site_settings s
CROSS JOIN LATERAL (VALUES
    ('whatsapp',  s.whatsapp_number),
    ('zalo',      s.zalo_number),
    ('messenger', s.messenger_id),
    ('kakaotalk', s.kakaotalk_id),
    ('line',      s.line_id),
    ('wechat',    NULL),
    ('phone',     s.phone_number)
) AS old (channel, value)
WHERE s.id = 1;

INSERT INTO app.contact_settings (id) VALUES (1);

-- Bản có sẵn của SPEC (story Kênh liên hệ trên admin), ở mọi môi trường.
INSERT INTO app.contact_opening_messages (locale, message) VALUES
    ('en', 'Hello {brand}, I''d like to book a private car.'),
    ('vi', 'Xin chào {brand}, tôi muốn đặt xe riêng.'),
    ('ko', '안녕하세요 {brand}, 전용 차량을 예약하고 싶습니다.'),
    ('zh', '您好 {brand}，我想预订包车。'),
    ('ja', 'こんにちは {brand}、専用車を予約したいです。'),
    ('fr', 'Bonjour {brand}, je souhaite réserver une voiture privée.');

-- Dòng của quyền ghi thao tác ghi chính của nhóm; SecurityConfig kiểm quyền cho mọi method trên
-- các path của nhóm (mục "Dữ liệu và code của api" của plan).
INSERT INTO app.permissions (code, module, http_method, path, description) VALUES
    ('info-page:manage',     'info-page',     'PUT', '/api/v1/admin/info-pages/{page}',  'Quản lý trang thông tin và câu hỏi thường gặp'),
    ('site-settings:manage', 'site-settings', 'PUT', '/api/v1/admin/contact-settings',   'Quản lý kênh liên hệ và thương hiệu');

INSERT INTO app.role_permissions (role_code, permission_code) VALUES
    ('ADMIN', 'info-page:manage'),
    ('ADMIN', 'site-settings:manage');

-- ---------------------------------------------------------------------
-- 6. Log
-- ---------------------------------------------------------------------
INSERT INTO app._app_migration_log (migration_name, notes)
VALUES (
    'V25__create_info_pages_and_contact_settings',
    'Created app.contact_channels (7 rows copied from the six channel columns of ' ||
    'app.site_settings; a value becomes an enabled channel), app.contact_settings (single row, ' ||
    'version 0), app.contact_opening_messages (6 locales), app.info_pages, ' ||
    'app.info_page_translations, app.faq_items and app.faq_translations (empty), with CHECK and ' ||
    'RESTRICT foreign keys; added contact_email, brand_version, brand_saved_at to ' ||
    'app.site_settings; granted info-page:manage, site-settings:manage to ADMIN.'
);
