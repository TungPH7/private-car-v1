-- =====================================================================
-- V28__create_fleet.sql
-- Lược đồ của Epic PCAR-154 (PCAR-178; mục Database Changes của docs/specs/PCAR-154/plan.md, NFR7,
-- NFR9, NFR11, NFR13, ADR-0011):
--   1) app.has_distinct_items       — hàm cho CHECK: mảng không có mục lặp hay NULL.
--   2) app.vehicle_types            — thêm số khách, ảnh, hành lý, tiện nghi, version và audit.
--      app.vehicle_type_translations — mẫu xe theo ngôn ngữ.
--   3) app.driver_photos            — ảnh chân dung, hai cỡ JPEG đã nén, trong Postgres.
--   4) app.drivers, app.driver_translations — tài xế, và lời giới thiệu theo ngôn ngữ.
--   5) Quyền fleet:manage cho ADMIN.
--
-- Chỉ thêm cột, bảng, hàm và dòng (NFR11). Bản api trước chỉ đọc code, seats và position của
-- app.vehicle_types, ba cột đó không đổi, và nó không biết bảng mới. Sau một lần rollback dữ liệu
-- mới nằm yên, và không bản nào trước V28 có đường đọc ảnh chân dung.
--
-- version = 0 nghĩa là chưa ai lưu trên admin: seed của Development chỉ được sửa dòng như vậy.
--
-- CHECK và khóa ngoại là lớp chặn thứ hai sau api (NFR7). Tài xế đang hiện phải có đồng ý, ảnh, năm
-- bắt đầu lái, nơi sống và ít nhất một ngôn ngữ; điều kiện về bản tiếng Anh nằm ở bảng khác, nên chỉ
-- api kiểm. ON DELETE RESTRICT chặn việc dọn xóa ảnh đang dùng, kể cả việc dọn của bản trước.
--
-- Tiền điều kiện: V2 (app.gen_uuid_v7, app.set_updated_at), V20 (app.permissions,
-- app.role_permissions), V22 (app.locales, app.vehicle_types, app.images, app.has_text).
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Hàm cho CHECK của mảng
-- ---------------------------------------------------------------------
CREATE FUNCTION app.has_distinct_items(items TEXT[])
RETURNS BOOLEAN
LANGUAGE sql
IMMUTABLE
PARALLEL SAFE
AS $$
    SELECT count(*) = count(DISTINCT item) FROM unnest(items) AS item;
$$;

COMMENT ON FUNCTION app.has_distinct_items(TEXT[]) IS
    'Mảng không có mục nào lặp, và không có mục NULL. Dùng trong CHECK của cột là một tập mã.';

-- ---------------------------------------------------------------------
-- 2. Loại xe
-- ---------------------------------------------------------------------
ALTER TABLE app.vehicle_types
    ADD COLUMN passengers      SMALLINT    NULL,
    ADD COLUMN image_id        UUID        NULL,
    ADD COLUMN large_suitcases SMALLINT    NULL,
    ADD COLUMN small_bags      SMALLINT    NULL,
    ADD COLUMN amenities       TEXT[]      NOT NULL DEFAULT '{}',
    ADD COLUMN version         BIGINT      NOT NULL DEFAULT 0,
    ADD COLUMN saved_at        TIMESTAMPTZ NULL,
    ADD COLUMN created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    ADD COLUMN updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    ADD COLUMN created_by      VARCHAR(64) NOT NULL DEFAULT 'system',
    ADD COLUMN updated_by      VARCHAR(64) NOT NULL DEFAULT 'system',
    ADD CONSTRAINT fk_vehicle_types_image
        FOREIGN KEY (image_id) REFERENCES app.images (id) ON DELETE RESTRICT,
    ADD CONSTRAINT ck_vehicle_types_passengers_range      CHECK (passengers BETWEEN 1 AND seats),
    ADD CONSTRAINT ck_vehicle_types_large_suitcases_range CHECK (large_suitcases BETWEEN 0 AND 9),
    ADD CONSTRAINT ck_vehicle_types_small_bags_range      CHECK (small_bags BETWEEN 0 AND 9),
    ADD CONSTRAINT ck_vehicle_types_amenities_known       CHECK (
        amenities <@ ARRAY['air-conditioning', 'bottled-water', 'phone-charger', 'wifi', 'child-seat']),
    ADD CONSTRAINT ck_vehicle_types_amenities_distinct    CHECK (app.has_distinct_items(amenities));

CREATE TRIGGER trg_vehicle_types_set_updated_at
    BEFORE UPDATE ON app.vehicle_types
    FOR EACH ROW
    EXECUTE FUNCTION app.set_updated_at();

COMMENT ON COLUMN app.vehicle_types.passengers      IS 'Số khách tối đa, không kể tài xế. Mọi loại xe web hiện phải có: test so cột này với e2e/contract/vehicle-types.json.';
COMMENT ON COLUMN app.vehicle_types.image_id        IS 'Ảnh xe. RESTRICT: ảnh đang được trỏ tới không bị dọn. NULL: chưa có.';
COMMENT ON COLUMN app.vehicle_types.large_suitcases IS 'Số vali lớn, 0–9. NULL: chưa ai lưu.';
COMMENT ON COLUMN app.vehicle_types.small_bags      IS 'Số túi nhỏ, 0–9. NULL: chưa ai lưu.';
COMMENT ON COLUMN app.vehicle_types.amenities       IS 'Tập con của air-conditioning, bottled-water, phone-charger, wifi, child-seat, không lặp.';
COMMENT ON COLUMN app.vehicle_types.version         IS 'Chỉ lần lưu trên admin tăng. 0: chưa ai lưu, seed còn được sửa.';
COMMENT ON COLUMN app.vehicle_types.saved_at        IS 'Lần lưu cuối trên admin. NULL: chưa ai lưu.';

CREATE TABLE app.vehicle_type_translations (
    vehicle_type    VARCHAR(16)     NOT NULL,
    locale          VARCHAR(8)      NOT NULL,

    model           VARCHAR(120)    NOT NULL,

    CONSTRAINT vehicle_type_translations_pkey PRIMARY KEY (vehicle_type, locale),
    CONSTRAINT fk_vehicle_type_translations_vehicle_type
        FOREIGN KEY (vehicle_type) REFERENCES app.vehicle_types (code) ON DELETE CASCADE,
    CONSTRAINT fk_vehicle_type_translations_locale FOREIGN KEY (locale) REFERENCES app.locales (code),
    CONSTRAINT ck_vehicle_type_translations_model_non_blank CHECK (app.has_text(model))
);

COMMENT ON TABLE  app.vehicle_type_translations       IS 'Chữ của loại xe ở một ngôn ngữ. Ngôn ngữ chưa có thì không có dòng, và web hiện bản tiếng Anh.';
COMMENT ON COLUMN app.vehicle_type_translations.model IS 'Mẫu xe, chữ thuần, tối đa 120.';

-- ---------------------------------------------------------------------
-- 3. Ảnh chân dung (ADR-0011)
-- ---------------------------------------------------------------------
CREATE TABLE app.driver_photos (
    id              UUID            PRIMARY KEY DEFAULT app.gen_uuid_v7(),

    photo_key       CHAR(32)        NOT NULL,
    large           BYTEA           NOT NULL,
    small           BYTEA           NOT NULL,
    width           INTEGER         NOT NULL,
    height          INTEGER         NOT NULL,

    created_at      TIMESTAMPTZ     NOT NULL DEFAULT now(),

    CONSTRAINT driver_photos_photo_key_unique    UNIQUE (photo_key),
    CONSTRAINT ck_driver_photos_photo_key_format CHECK (photo_key ~ '^[0-9a-f]{32}$'),
    CONSTRAINT ck_driver_photos_large_size       CHECK (octet_length(large) BETWEEN 1 AND 120000),
    CONSTRAINT ck_driver_photos_small_size       CHECK (octet_length(small) BETWEEN 1 AND 15000),
    CONSTRAINT ck_driver_photos_width_range      CHECK (width BETWEEN 1 AND 840),
    CONSTRAINT ck_driver_photos_ratio            CHECK (height >= width AND height * 4 <= width * 5)
);

COMMENT ON TABLE  app.driver_photos           IS 'Ảnh chân dung của tài xế (ADR-0011), không có bản nào trên S3. Ảnh bị thay hay gỡ bị xóa trong transaction của lần lưu; ảnh tải lên mà không gắn bị dọn sau 24 giờ (NFR13).';
COMMENT ON COLUMN app.driver_photos.photo_key IS '32 chữ hex ngẫu nhiên, trong đường dẫn của ảnh. Không ghi vào log.';
COMMENT ON COLUMN app.driver_photos.large     IS 'JPEG rộng tối đa 840 px, tỉ lệ từ 4:5 tới vuông, tối đa 120 KB, không metadata.';
COMMENT ON COLUMN app.driver_photos.small     IS 'JPEG vuông, tối đa 216 × 216 px và 15 KB, không metadata.';
COMMENT ON COLUMN app.driver_photos.width     IS 'Chiều rộng của bản large, px.';
COMMENT ON COLUMN app.driver_photos.height    IS 'Chiều cao của bản large, px.';

-- ---------------------------------------------------------------------
-- 4. Tài xế
-- ---------------------------------------------------------------------
CREATE TABLE app.drivers (
    id              UUID            PRIMARY KEY DEFAULT app.gen_uuid_v7(),

    first_name      VARCHAR(40)     NOT NULL,
    driving_since   SMALLINT        NULL,
    home_place      VARCHAR(16)     NULL,
    languages       TEXT[]          NOT NULL DEFAULT '{}',
    photo_id        UUID            NULL,
    consented_on    DATE            NULL,
    is_visible      BOOLEAN         NOT NULL DEFAULT false,
    position        INTEGER         NOT NULL,

    version         BIGINT          NOT NULL DEFAULT 0,
    saved_at        TIMESTAMPTZ     NOT NULL DEFAULT now(),

    created_at      TIMESTAMPTZ     NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ     NOT NULL DEFAULT now(),
    created_by      VARCHAR(64)     NOT NULL DEFAULT 'system',
    updated_by      VARCHAR(64)     NOT NULL DEFAULT 'system',

    CONSTRAINT drivers_photo_id_unique UNIQUE (photo_id),
    CONSTRAINT drivers_position_unique UNIQUE (position) DEFERRABLE INITIALLY DEFERRED,
    CONSTRAINT fk_drivers_photo FOREIGN KEY (photo_id) REFERENCES app.driver_photos (id) ON DELETE RESTRICT,
    CONSTRAINT ck_drivers_first_name_non_blank CHECK (app.has_text(first_name)),
    CONSTRAINT ck_drivers_driving_since_range  CHECK (driving_since >= 1960),
    CONSTRAINT ck_drivers_home_place           CHECK (
        home_place IN ('da-nang', 'hoi-an', 'hue', 'quang-tri', 'quang-binh')),
    CONSTRAINT ck_drivers_languages_known      CHECK (
        languages <@ ARRAY['en', 'vi', 'ko', 'zh', 'ja', 'fr']),
    CONSTRAINT ck_drivers_languages_distinct   CHECK (app.has_distinct_items(languages)),
    CONSTRAINT ck_drivers_position_positive    CHECK (position >= 1),
    CONSTRAINT ck_drivers_visible_is_complete  CHECK (
        NOT is_visible
        OR (consented_on IS NOT NULL
            AND photo_id IS NOT NULL
            AND driving_since IS NOT NULL
            AND home_place IS NOT NULL
            AND cardinality(languages) > 0))
);

CREATE TRIGGER trg_drivers_set_updated_at
    BEFORE UPDATE ON app.drivers
    FOR EACH ROW
    EXECUTE FUNCTION app.set_updated_at();

COMMENT ON TABLE  app.drivers               IS 'Tài xế. API công khai chỉ được trả người có is_visible VÀ consented_on (NFR6): câu truy vấn lọc cả hai, không tin riêng công tắc.';
COMMENT ON COLUMN app.drivers.first_name    IS 'Tên gọi, chữ thuần, tối đa 40.';
COMMENT ON COLUMN app.drivers.driving_since IS 'Năm bắt đầu lái xe, từ 1960. api kiểm không quá năm nay.';
COMMENT ON COLUMN app.drivers.home_place    IS 'Nơi sống: da-nang, hoi-an, hue, quang-tri, quang-binh.';
COMMENT ON COLUMN app.drivers.languages     IS 'Tập con của 6 mã ngôn ngữ của app.locales, không lặp.';
COMMENT ON COLUMN app.drivers.photo_id      IS 'Ảnh chân dung. UNIQUE: ảnh của người này không mở được nhờ công tắc của người khác. RESTRICT: ảnh đang dùng không bị dọn.';
COMMENT ON COLUMN app.drivers.consented_on  IS 'Ngày đồng ý lên web, theo giờ Việt Nam, api tự ghi. NULL: chưa hay hết đồng ý.';
COMMENT ON COLUMN app.drivers.is_visible    IS 'Hiện trên web. Mới thêm thì tắt.';
COMMENT ON COLUMN app.drivers.position      IS 'Thứ tự trên web, từ 1. UNIQUE DEFERRABLE INITIALLY DEFERRED: đổi thứ tự trong một transaction, kiểm lúc commit.';
COMMENT ON COLUMN app.drivers.version       IS 'Tăng khi lưu form, hay khi danh sách đổi is_visible của người này. 0: chưa ai lưu, seed còn được sửa.';
COMMENT ON COLUMN app.drivers.saved_at      IS 'Lần lưu cuối của người này trên admin, hay lúc seed thêm dòng.';

CREATE TABLE app.driver_translations (
    driver_id       UUID            NOT NULL,
    locale          VARCHAR(8)      NOT NULL,

    highlight       VARCHAR(140)    NULL,
    introduction    VARCHAR(600)    NULL,

    CONSTRAINT driver_translations_pkey PRIMARY KEY (driver_id, locale),
    CONSTRAINT fk_driver_translations_driver FOREIGN KEY (driver_id) REFERENCES app.drivers (id) ON DELETE CASCADE,
    CONSTRAINT fk_driver_translations_locale FOREIGN KEY (locale)    REFERENCES app.locales (code),
    CONSTRAINT ck_driver_translations_text_non_blank CHECK (app.has_text(highlight)
                                                        AND app.has_text(introduction))
);

COMMENT ON TABLE  app.driver_translations              IS 'Chữ về tài xế ở một ngôn ngữ, chữ thuần. Hai cột xét riêng: cột NULL thì web hiện bản tiếng Anh của cột đó.';
COMMENT ON COLUMN app.driver_translations.highlight    IS 'Câu nổi bật, tối đa 140.';
COMMENT ON COLUMN app.driver_translations.introduction IS 'Lời giới thiệu, tối đa 600.';

-- ---------------------------------------------------------------------
-- 5. Dòng có sẵn
-- ---------------------------------------------------------------------
UPDATE app.vehicle_types SET passengers = 3 WHERE code = 'seat-4';
UPDATE app.vehicle_types SET passengers = 6 WHERE code = 'seat-7';

-- Dòng của quyền ghi thao tác ghi chính của nhóm; SecurityConfig kiểm quyền cho mọi method trên
-- các path của nhóm (mục "Dữ liệu và code của api" của plan).
INSERT INTO app.permissions (code, module, http_method, path, description) VALUES
    ('fleet:manage', 'fleet', 'PUT', '/api/v1/admin/drivers/{driverId}', 'Quản lý loại xe và tài xế');

INSERT INTO app.role_permissions (role_code, permission_code) VALUES
    ('ADMIN', 'fleet:manage');

-- ---------------------------------------------------------------------
-- 6. Log
-- ---------------------------------------------------------------------
INSERT INTO app._app_migration_log (migration_name, notes)
VALUES (
    'V28__create_fleet',
    'Added passengers (seat-4: 3, seat-7: 6), image_id, large_suitcases, small_bags, amenities, ' ||
    'version, saved_at and audit columns to app.vehicle_types; created ' ||
    'app.vehicle_type_translations, app.driver_photos, app.drivers and app.driver_translations ' ||
    '(empty), with CHECK and RESTRICT foreign keys, and app.has_distinct_items; granted ' ||
    'fleet:manage to ADMIN.'
);
