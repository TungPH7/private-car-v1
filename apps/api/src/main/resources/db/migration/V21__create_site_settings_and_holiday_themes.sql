-- =====================================================================
-- V21__create_site_settings_and_holiday_themes.sql
-- Lược đồ của Epic PCAR-8 (PCAR-11; mục Database Changes của docs/specs/PCAR-8/plan.md):
--   1) app.holiday_themes        — danh mục theme, khóa tự nhiên (code). Seed default, christmas.
--   2) app.site_settings         — cài đặt site, đúng một dòng (id = 1): tên thương hiệu, theme
--                                  đang dùng, kênh liên hệ. Seed 'Lantern Drivers', 'default',
--                                  không kênh nào. Kênh thử của Development ở
--                                  db/seed/dev/R__seed_dev_contact_channels.sql (NFR19).
--   3) app.holiday_theme_changes — lịch sử đổi theme: ai đổi, lúc nào, từ theme nào sang theme nào.
--   4) Quyền holiday-theme:update cho ADMIN (PUT /api/v1/site-settings/holiday-theme).
--
-- Chỉ tạo bảng và thêm dòng, không đổi hay xóa gì có sẵn (NFR18): bản trước chạy trên lược đồ này
-- không biết tới ba bảng mới; sau một lần rollback chúng nằm yên.
--
-- CHECK của kênh liên hệ là lớp chặn link độc đầu tiên (NFR11): số chỉ có chữ số (mã nước, không
-- dấu +), ID chỉ có [A-Za-z0-9._-], nên không giá trị nào chèn được scheme, đường dẫn hay query
-- vào link mà web dựng theo mẫu cố định.
--
-- Tiền điều kiện: V2 (app.gen_uuid_v7, app.set_updated_at), V20 (app.users, app.roles,
-- app.permissions, app.role_permissions).
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Danh mục theme
-- ---------------------------------------------------------------------
CREATE TABLE app.holiday_themes (
    code            VARCHAR(32)     PRIMARY KEY,
    theme_group     VARCHAR(16)     NOT NULL,
    position        SMALLINT        NOT NULL,

    CONSTRAINT holiday_themes_position_unique UNIQUE (position),
    CONSTRAINT ck_holiday_themes_code_format  CHECK (code ~ '^[a-z][a-z0-9-]*$'),
    CONSTRAINT ck_holiday_themes_group        CHECK (theme_group IN ('YEAR_ROUND', 'HOLIDAY'))
);

COMMENT ON TABLE  app.holiday_themes             IS 'Danh mục theme dịp lễ. code là giá trị data-holiday của <html> ở web và admin.';
COMMENT ON COLUMN app.holiday_themes.theme_group IS 'YEAR_ROUND: dùng quanh năm; HOLIDAY: theme của một dịp lễ.';
COMMENT ON COLUMN app.holiday_themes.position    IS 'Thứ tự hiện trong danh sách theme của admin.';

-- ---------------------------------------------------------------------
-- 2. Cài đặt site, một dòng
-- ---------------------------------------------------------------------
CREATE TABLE app.site_settings (
    id                       SMALLINT        PRIMARY KEY DEFAULT 1,

    brand_name               VARCHAR(60)     NOT NULL,
    holiday_theme_code       VARCHAR(32)     NOT NULL REFERENCES app.holiday_themes (code),
    holiday_theme_changed_at TIMESTAMPTZ     NOT NULL DEFAULT now(),

    whatsapp_number          VARCHAR(15)     NULL,
    zalo_number              VARCHAR(15)     NULL,
    phone_number             VARCHAR(15)     NULL,
    messenger_id             VARCHAR(64)     NULL,
    kakaotalk_id             VARCHAR(64)     NULL,
    line_id                  VARCHAR(64)     NULL,

    updated_at               TIMESTAMPTZ     NOT NULL DEFAULT now(),
    updated_by               VARCHAR(64)     NOT NULL DEFAULT 'system',
    version                  BIGINT          NOT NULL DEFAULT 0,

    CONSTRAINT ck_site_settings_single_row            CHECK (id = 1),
    CONSTRAINT ck_site_settings_brand_name_non_blank  CHECK (length(btrim(brand_name)) > 0),
    CONSTRAINT ck_site_settings_whatsapp_number_format CHECK (whatsapp_number ~ '^[1-9][0-9]{6,14}$'),
    CONSTRAINT ck_site_settings_zalo_number_format     CHECK (zalo_number     ~ '^[1-9][0-9]{6,14}$'),
    CONSTRAINT ck_site_settings_phone_number_format    CHECK (phone_number    ~ '^[1-9][0-9]{6,14}$'),
    CONSTRAINT ck_site_settings_messenger_id_format    CHECK (messenger_id    ~ '^[A-Za-z0-9._-]+$'),
    CONSTRAINT ck_site_settings_kakaotalk_id_format    CHECK (kakaotalk_id    ~ '^[A-Za-z0-9._-]+$'),
    CONSTRAINT ck_site_settings_line_id_format         CHECK (line_id         ~ '^[A-Za-z0-9._-]+$')
);

CREATE TRIGGER trg_site_settings_set_updated_at
    BEFORE UPDATE ON app.site_settings
    FOR EACH ROW
    EXECUTE FUNCTION app.set_updated_at();

COMMENT ON TABLE  app.site_settings                          IS 'Cài đặt site, đúng một dòng (id = 1): thương hiệu, theme dịp lễ đang dùng, kênh liên hệ.';
COMMENT ON COLUMN app.site_settings.holiday_theme_changed_at IS 'Lúc theme đang dùng được đổi lần cuối.';
COMMENT ON COLUMN app.site_settings.whatsapp_number          IS 'Số theo E.164 không dấu +: mã nước rồi số, 7 tới 15 chữ số. NULL: không có kênh.';
COMMENT ON COLUMN app.site_settings.messenger_id             IS 'ID trang, chỉ [A-Za-z0-9._-]. NULL: không có kênh.';

-- ---------------------------------------------------------------------
-- 3. Lịch sử đổi theme
-- ---------------------------------------------------------------------
CREATE TABLE app.holiday_theme_changes (
    id              UUID            PRIMARY KEY DEFAULT app.gen_uuid_v7(),

    changed_by      UUID            NOT NULL REFERENCES app.users (id),
    changed_at      TIMESTAMPTZ     NOT NULL DEFAULT now(),
    from_code       VARCHAR(32)     NOT NULL REFERENCES app.holiday_themes (code),
    to_code         VARCHAR(32)     NOT NULL REFERENCES app.holiday_themes (code)
);

CREATE INDEX idx_holiday_theme_changes_changed_at
    ON app.holiday_theme_changes (changed_at DESC);

COMMENT ON TABLE  app.holiday_theme_changes            IS 'Lịch sử đổi theme dịp lễ, mới nhất trước theo changed_at.';
COMMENT ON COLUMN app.holiday_theme_changes.changed_by IS 'Tài khoản quản trị đã đổi theme.';

-- ---------------------------------------------------------------------
-- 4. Seed
-- ---------------------------------------------------------------------
INSERT INTO app.holiday_themes (code, theme_group, position) VALUES
    ('default',   'YEAR_ROUND', 1),
    ('christmas', 'HOLIDAY',    2);

INSERT INTO app.site_settings (id, brand_name, holiday_theme_code)
VALUES (1, 'Lantern Drivers', 'default');

INSERT INTO app.permissions (code, module, http_method, path, description)
VALUES ('holiday-theme:update', 'holiday-theme', 'PUT', '/api/v1/site-settings/holiday-theme', 'Đổi theme dịp lễ');

INSERT INTO app.role_permissions (role_code, permission_code)
VALUES ('ADMIN', 'holiday-theme:update');

-- ---------------------------------------------------------------------
-- 5. Log
-- ---------------------------------------------------------------------
INSERT INTO app._app_migration_log (migration_name, notes)
VALUES (
    'V21__create_site_settings_and_holiday_themes',
    'Created app.holiday_themes (seeded default YEAR_ROUND, christmas HOLIDAY), app.site_settings ' ||
    '(single row: Lantern Drivers, theme default, no contact channel; CHECK on numbers and IDs) ' ||
    'and app.holiday_theme_changes; granted holiday-theme:update to ADMIN.'
);
