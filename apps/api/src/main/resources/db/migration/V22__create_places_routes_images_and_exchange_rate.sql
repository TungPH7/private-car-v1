-- =====================================================================
-- V22__create_places_routes_images_and_exchange_rate.sql
-- Lược đồ của Epic PCAR-52 (PCAR-55; mục Database Changes của docs/specs/PCAR-52/plan.md,
-- NFR15, NFR16, ADR-0005):
--   1) app.locales              — 6 ngôn ngữ của web, theo thứ tự của apps/web/src/config/i18n.ts.
--   2) app.vehicle_types        — loại xe có giá: seat-4, seat-7. Epic 7 thêm dòng, không đổi cột.
--   3) app.images               — ảnh đã chuẩn hóa trên nơi lưu (S3 hay thư mục): key, rộng, cao,
--                                 kiểu; không có byte ảnh. Chưa gắn, đang dùng hay thôi dùng.
--   4) app.places, app.place_translations — địa điểm và tên, mô tả, đoạn "Đón sân bay" ở 6 ngôn ngữ.
--   5) app.routes, app.route_prices, app.route_translations, app.route_stops,
--      app.route_slug_redirects — tuyến, giá theo loại xe, bản dịch có trang (ADR-0005), điểm
--                                 dừng có thứ tự, slug cũ chuyển hướng tới slug đang dùng.
--   6) app.usd_exchange_rate    — tỷ giá USD, đúng một dòng (id = 1), vnd_per_usd NULL.
--   7) Quyền route:manage, place:manage, image:upload, exchange-rate:manage cho ADMIN.
--
-- Chỉ tạo bảng, hàm và thêm dòng, không đổi hay xóa gì có sẵn (NFR16): bản api trước chạy trên
-- lược đồ này không đọc bảng mới, và token mang thêm quyền mà nó không kiểm; sau một lần rollback
-- các bảng mới nằm yên. Tuyến, địa điểm, giá và tỷ giá không nằm trong migration: dữ liệu thử của
-- Development ở db/seed/dev.
--
-- CHECK và khóa ngoại là lớp chặn thứ hai sau api (NFR10): định dạng slug, khoảng của giá, tỷ giá,
-- quãng đường và thời gian, điểm đi khác điểm đến (AC41, AC45); khóa ngoại ON DELETE RESTRICT chặn
-- xóa địa điểm đang là điểm đi, điểm đến hay điểm dừng (AC37), và ảnh đang được trỏ tới. Chữ tùy
-- chọn là NULL hay có chữ: api đổi ô trống thành NULL (NFR11), nên chuỗi mà String.strip() của
-- Java cắt thành rỗng (dấu cách, tab, xuống dòng, U+3000…; hàm app.has_text) bị từ chối, và "cùng
-- có hay cùng trống" của ba mục đón sân bay có nghĩa.
--
-- Tiền điều kiện: V2 (app.gen_uuid_v7, app.set_updated_at), V20 (app.roles, app.permissions,
-- app.role_permissions).
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Ngôn ngữ và loại xe
-- ---------------------------------------------------------------------
CREATE TABLE app.locales (
    code            VARCHAR(8)      PRIMARY KEY,
    language_tag    VARCHAR(16)     NOT NULL,
    position        SMALLINT        NOT NULL,

    CONSTRAINT locales_language_tag_unique UNIQUE (language_tag),
    CONSTRAINT locales_position_unique     UNIQUE (position),
    CONSTRAINT ck_locales_code_format      CHECK (code ~ '^[a-z]{2,3}$')
);

COMMENT ON TABLE  app.locales              IS 'Ngôn ngữ của nội dung, khớp locales của apps/web/src/config/i18n.ts (ADR-0004, ADR-0005).';
COMMENT ON COLUMN app.locales.code         IS 'Tiền tố URL của web: en, vi, ko, zh, ja, fr.';
COMMENT ON COLUMN app.locales.language_tag IS 'BCP 47 của <html lang> và hreflang: zh là zh-Hans.';
COMMENT ON COLUMN app.locales.position     IS 'Thứ tự của bộ chọn ngôn ngữ, như i18n.ts.';

CREATE TABLE app.vehicle_types (
    code            VARCHAR(16)     PRIMARY KEY,
    seats           SMALLINT        NOT NULL,
    position        SMALLINT        NOT NULL,

    CONSTRAINT vehicle_types_position_unique  UNIQUE (position),
    CONSTRAINT ck_vehicle_types_code_format   CHECK (code ~ '^[a-z][a-z0-9-]*$'),
    CONSTRAINT ck_vehicle_types_seats_positive CHECK (seats > 0)
);

COMMENT ON TABLE  app.vehicle_types       IS 'Loại xe có giá. Epic 7 thêm loại xe bằng một dòng, không đổi cột của route_prices (NFR15).';
COMMENT ON COLUMN app.vehicle_types.seats IS 'Số chỗ của xe, như 4 hay 7.';

-- ---------------------------------------------------------------------
-- 2. Ảnh
-- ---------------------------------------------------------------------
CREATE TABLE app.images (
    id              UUID            PRIMARY KEY DEFAULT app.gen_uuid_v7(),

    storage_key     CHAR(32)        NOT NULL,
    content_type    VARCHAR(32)     NOT NULL,
    width           INTEGER         NOT NULL,
    height          INTEGER         NOT NULL,
    byte_size       INTEGER         NOT NULL,
    attached_at     TIMESTAMPTZ     NULL,
    retired_at      TIMESTAMPTZ     NULL,

    created_at      TIMESTAMPTZ     NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ     NOT NULL DEFAULT now(),
    created_by      VARCHAR(64)     NOT NULL DEFAULT 'system',
    updated_by      VARCHAR(64)     NOT NULL DEFAULT 'system',
    version         BIGINT          NOT NULL DEFAULT 0,

    CONSTRAINT images_storage_key_unique        UNIQUE (storage_key),
    CONSTRAINT ck_images_storage_key_format     CHECK (storage_key ~ '^[0-9a-f]{32}$'),
    CONSTRAINT ck_images_content_type           CHECK (content_type = 'image/jpeg'),
    CONSTRAINT ck_images_width_range            CHECK (width  BETWEEN 1 AND 2048),
    CONSTRAINT ck_images_height_range           CHECK (height BETWEEN 1 AND 2048),
    CONSTRAINT ck_images_byte_size_positive     CHECK (byte_size > 0),
    CONSTRAINT ck_images_retired_after_attached CHECK (retired_at IS NULL OR attached_at IS NOT NULL)
);

CREATE INDEX idx_images_attached_at_created_at
    ON app.images (attached_at, created_at);

CREATE TRIGGER trg_images_set_updated_at
    BEFORE UPDATE ON app.images
    FOR EACH ROW
    EXECUTE FUNCTION app.set_updated_at();

COMMENT ON TABLE  app.images              IS 'Ảnh đã chuẩn hóa (JPEG, cạnh dài ≤ 2.048 px, không metadata) trên nơi lưu, object images/<storage_key>.jpg (ADR-0008). DB không giữ byte ảnh.';
COMMENT ON COLUMN app.images.storage_key  IS '16 byte ngẫu nhiên viết thành 32 chữ hex thường; đổi khi ảnh đổi, nên URL ảnh cache được mãi.';
COMMENT ON COLUMN app.images.byte_size    IS 'Cỡ của bản JPEG đã chuẩn hóa, byte.';
COMMENT ON COLUMN app.images.attached_at  IS 'Lúc ảnh được gắn vào tuyến hay địa điểm. NULL: chưa gắn, bị dọn sau 24 giờ (NFR20).';
COMMENT ON COLUMN app.images.retired_at   IS 'Lúc ảnh thôi dùng (bị thay hay địa điểm bị xóa). Bị dọn sau 30 ngày (NFR20).';

-- ---------------------------------------------------------------------
-- 3. Địa điểm
-- ---------------------------------------------------------------------
CREATE TABLE app.places (
    id              UUID            PRIMARY KEY DEFAULT app.gen_uuid_v7(),

    is_airport      BOOLEAN         NOT NULL DEFAULT false,
    image_id        UUID            NULL,

    created_at      TIMESTAMPTZ     NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ     NOT NULL DEFAULT now(),
    created_by      VARCHAR(64)     NOT NULL DEFAULT 'system',
    updated_by      VARCHAR(64)     NOT NULL DEFAULT 'system',
    version         BIGINT          NOT NULL DEFAULT 0,

    CONSTRAINT fk_places_image FOREIGN KEY (image_id) REFERENCES app.images (id) ON DELETE RESTRICT
);

CREATE TRIGGER trg_places_set_updated_at
    BEFORE UPDATE ON app.places
    FOR EACH ROW
    EXECUTE FUNCTION app.set_updated_at();

COMMENT ON TABLE  app.places            IS 'Địa điểm: điểm đi, điểm đến hay điểm dừng của tuyến. Không có trang trên web.';
COMMENT ON COLUMN app.places.is_airport IS 'Sân bay: trang tuyến có nó là điểm đi hiện đoạn "Đón sân bay".';
COMMENT ON COLUMN app.places.image_id   IS 'Ảnh của điểm dừng. RESTRICT: ảnh đang được trỏ tới không bị dọn.';

-- Chữ có nghĩa: còn ký tự sau khi bỏ khoảng trắng. Tập khoảng trắng là tập mà String.strip() và
-- String.isBlank() của Java cắt (Character.isWhitespace): U+0009–U+000D, U+001C–U+0020, U+1680,
-- U+2000–U+2006, U+2008–U+200A, U+2028, U+2029, U+205F, U+3000. Khoảng trắng không ngắt dòng
-- (U+00A0, U+2007, U+202F) không nằm trong tập, như ở Java: api và DB theo cùng một luật (NFR11),
-- nên chữ api nhận không bị DB từ chối. Ghi tường minh, không dùng \s hay [[:space:]], vì hai lớp
-- đó đổi theo collation của DB. NULL cho NULL: CHECK để cột tùy chọn trống.
CREATE FUNCTION app.has_text(content TEXT)
RETURNS BOOLEAN
LANGUAGE sql
IMMUTABLE
PARALLEL SAFE
AS $$
    SELECT content ~ '[^\u0009-\u000d\u001c-\u0020\u1680\u2000-\u2006\u2008-\u200a\u2028\u2029\u205f\u3000]';
$$;

COMMENT ON FUNCTION app.has_text(TEXT) IS
    'Chuỗi còn ký tự sau khi bỏ khoảng trắng mà String.strip() của Java cắt (dấu cách, tab, xuống dòng, U+3000…). NULL cho NULL. Dùng trong CHECK "có chữ".';

CREATE TABLE app.place_translations (
    place_id        UUID            NOT NULL,
    locale          VARCHAR(8)      NOT NULL,

    name            VARCHAR(100)    NOT NULL,
    description     VARCHAR(300)    NULL,
    pickup_where    VARCHAR(1000)   NULL,
    pickup_wait     VARCHAR(1000)   NULL,
    pickup_late     VARCHAR(1000)   NULL,

    CONSTRAINT place_translations_pkey PRIMARY KEY (place_id, locale),
    CONSTRAINT fk_place_translations_place  FOREIGN KEY (place_id) REFERENCES app.places (id) ON DELETE CASCADE,
    CONSTRAINT fk_place_translations_locale FOREIGN KEY (locale)   REFERENCES app.locales (code),
    CONSTRAINT ck_place_translations_name_non_blank        CHECK (app.has_text(name)),
    CONSTRAINT ck_place_translations_description_non_blank CHECK (app.has_text(description)),
    CONSTRAINT ck_place_translations_pickup_non_blank      CHECK (app.has_text(pickup_where)
                                                              AND app.has_text(pickup_wait)
                                                              AND app.has_text(pickup_late)),
    CONSTRAINT ck_place_translations_pickup_all_or_none    CHECK (
        (pickup_where IS NULL AND pickup_wait IS NULL AND pickup_late IS NULL)
        OR (pickup_where IS NOT NULL AND pickup_wait IS NOT NULL AND pickup_late IS NOT NULL))
);

COMMENT ON TABLE  app.place_translations              IS 'Tên, mô tả và đoạn "Đón sân bay" của địa điểm, bắt buộc ở cả 6 ngôn ngữ; không slug hay trạng thái vì địa điểm không có trang.';
COMMENT ON COLUMN app.place_translations.description  IS 'Mô tả ngắn của điểm dừng. NULL: không có.';
COMMENT ON COLUMN app.place_translations.pickup_where IS 'Đón sân bay: tài xế chờ ở đâu. Ba mục pickup_* cùng có hay cùng NULL.';
COMMENT ON COLUMN app.place_translations.pickup_wait  IS 'Đón sân bay: chờ bao lâu.';
COMMENT ON COLUMN app.place_translations.pickup_late  IS 'Đón sân bay: chuyến bay trễ thì sao.';

-- ---------------------------------------------------------------------
-- 4. Tuyến
-- ---------------------------------------------------------------------
-- Phần tử của mảng chữ: không NULL, có chữ (app.has_text), tối đa max_length ký tự; tối đa
-- max_items phần tử.
-- CHECK không chứa được truy vấn con, nên phép kiểm từng phần tử nằm trong hàm IMMUTABLE này.
CREATE FUNCTION app.text_items_valid(items TEXT[], max_items INTEGER, max_length INTEGER)
RETURNS BOOLEAN
LANGUAGE sql
IMMUTABLE
PARALLEL SAFE
AS $$
    SELECT coalesce(array_ndims(items), 1) = 1
       AND cardinality(items) <= max_items
       AND NOT EXISTS (
           SELECT 1
           FROM unnest(items) AS item
           WHERE item IS NULL
              OR char_length(item) > max_length
              OR NOT app.has_text(item)
       );
$$;

COMMENT ON FUNCTION app.text_items_valid(TEXT[], INTEGER, INTEGER) IS
    'Mảng chữ một chiều, tối đa max_items phần tử, mỗi phần tử có chữ và tối đa max_length ký tự. Dùng trong CHECK của route_translations.';

CREATE TABLE app.routes (
    id                    UUID            PRIMARY KEY DEFAULT app.gen_uuid_v7(),

    origin_place_id       UUID            NOT NULL,
    destination_place_id  UUID            NOT NULL,
    distance_km           INTEGER         NOT NULL,
    duration_minutes      INTEGER         NOT NULL,
    is_visible            BOOLEAN         NOT NULL DEFAULT false,
    position              INTEGER         NOT NULL,
    cover_image_id        UUID            NULL,

    created_at            TIMESTAMPTZ     NOT NULL DEFAULT now(),
    updated_at            TIMESTAMPTZ     NOT NULL DEFAULT now(),
    created_by            VARCHAR(64)     NOT NULL DEFAULT 'system',
    updated_by            VARCHAR(64)     NOT NULL DEFAULT 'system',
    version               BIGINT          NOT NULL DEFAULT 0,

    CONSTRAINT fk_routes_origin_place      FOREIGN KEY (origin_place_id)      REFERENCES app.places (id) ON DELETE RESTRICT,
    CONSTRAINT fk_routes_destination_place FOREIGN KEY (destination_place_id) REFERENCES app.places (id) ON DELETE RESTRICT,
    CONSTRAINT fk_routes_cover_image       FOREIGN KEY (cover_image_id)       REFERENCES app.images (id) ON DELETE RESTRICT,
    CONSTRAINT routes_position_unique      UNIQUE (position) DEFERRABLE INITIALLY DEFERRED,
    CONSTRAINT ck_routes_distinct_places         CHECK (origin_place_id <> destination_place_id),
    CONSTRAINT ck_routes_distance_km_range       CHECK (distance_km      BETWEEN 1 AND 2000),
    CONSTRAINT ck_routes_duration_minutes_range  CHECK (duration_minutes BETWEEN 1 AND 2880)
);

CREATE INDEX idx_routes_origin_place_id
    ON app.routes (origin_place_id);

CREATE INDEX idx_routes_destination_place_id
    ON app.routes (destination_place_id);

CREATE TRIGGER trg_routes_set_updated_at
    BEFORE UPDATE ON app.routes
    FOR EACH ROW
    EXECUTE FUNCTION app.set_updated_at();

COMMENT ON TABLE  app.routes                IS 'Tuyến xe. Hiện ở ngôn ngữ L khi is_visible, bản dịch L PUBLISHED và có ít nhất một giá.';
COMMENT ON COLUMN app.routes.distance_km    IS 'Quãng đường, km, số nguyên 1–2.000.';
COMMENT ON COLUMN app.routes.duration_minutes IS 'Thời gian đi, phút, số nguyên 1–2.880.';
COMMENT ON COLUMN app.routes.is_visible     IS 'Hiện trên web. Tuyến mới Ẩn.';
COMMENT ON COLUMN app.routes.position       IS 'Thứ tự trên web. UNIQUE DEFERRABLE INITIALLY DEFERRED: đổi thứ tự trong một transaction, kiểm lúc commit.';
COMMENT ON COLUMN app.routes.cover_image_id IS 'Ảnh bìa. RESTRICT: ảnh đang được trỏ tới không bị dọn.';

CREATE TABLE app.route_prices (
    route_id        UUID            NOT NULL,
    vehicle_type    VARCHAR(16)     NOT NULL,
    price_vnd       INTEGER         NOT NULL,

    CONSTRAINT route_prices_pkey PRIMARY KEY (route_id, vehicle_type),
    CONSTRAINT fk_route_prices_route        FOREIGN KEY (route_id)     REFERENCES app.routes (id) ON DELETE CASCADE,
    CONSTRAINT fk_route_prices_vehicle_type FOREIGN KEY (vehicle_type) REFERENCES app.vehicle_types (code),
    CONSTRAINT ck_route_prices_price_vnd_range CHECK (price_vnd BETWEEN 1000 AND 100000000)
);

COMMENT ON TABLE  app.route_prices           IS 'Giá trọn gói của tuyến theo loại xe; không có dòng: loại xe đó không có giá.';
COMMENT ON COLUMN app.route_prices.price_vnd IS 'Giá, đồng, số nguyên 1.000–100.000.000. Không dùng số thực cho tiền.';

CREATE TABLE app.route_translations (
    route_id        UUID            NOT NULL,
    locale          VARCHAR(8)      NOT NULL,

    status          VARCHAR(16)     NOT NULL DEFAULT 'DRAFT',
    published_at    TIMESTAMPTZ     NULL,
    slug            VARCHAR(100)    NULL,
    name            VARCHAR(120)    NULL,
    seo_title       VARCHAR(120)    NULL,
    seo_description VARCHAR(320)    NULL,
    intro           VARCHAR(5000)   NULL,
    included        TEXT[]          NOT NULL DEFAULT '{}',
    excluded        TEXT[]          NOT NULL DEFAULT '{}',

    CONSTRAINT route_translations_pkey PRIMARY KEY (route_id, locale),
    CONSTRAINT fk_route_translations_route  FOREIGN KEY (route_id) REFERENCES app.routes (id) ON DELETE CASCADE,
    CONSTRAINT fk_route_translations_locale FOREIGN KEY (locale)   REFERENCES app.locales (code),
    CONSTRAINT route_translations_locale_slug_unique UNIQUE (locale, slug),
    CONSTRAINT ck_route_translations_slug_format     CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
    CONSTRAINT ck_route_translations_status          CHECK (status IN ('DRAFT', 'PUBLISHED')),
    CONSTRAINT ck_route_translations_published_complete CHECK (
        status <> 'PUBLISHED'
        OR (slug IS NOT NULL AND name IS NOT NULL AND seo_title IS NOT NULL AND seo_description IS NOT NULL)),
    CONSTRAINT ck_route_translations_published_at    CHECK (status <> 'PUBLISHED' OR published_at IS NOT NULL),
    CONSTRAINT ck_route_translations_text_non_blank  CHECK (app.has_text(name)
                                                         AND app.has_text(seo_title)
                                                         AND app.has_text(seo_description)
                                                         AND app.has_text(intro)),
    CONSTRAINT ck_route_translations_included_items  CHECK (app.text_items_valid(included, 30, 200)),
    CONSTRAINT ck_route_translations_excluded_items  CHECK (app.text_items_valid(excluded, 30, 200))
);

CREATE INDEX idx_route_translations_locale_status
    ON app.route_translations (locale, status);

COMMENT ON TABLE  app.route_translations                 IS 'Bản dịch của tuyến, một trang mỗi ngôn ngữ (ADR-0005). Slug duy nhất trong một ngôn ngữ.';
COMMENT ON COLUMN app.route_translations.status          IS 'DRAFT hay PUBLISHED. PUBLISHED cần slug, name, seo_title, seo_description.';
COMMENT ON COLUMN app.route_translations.published_at    IS 'Lần đầu bản dịch chuyển sang PUBLISHED; giữ nguyên khi về DRAFT rồi đăng lại.';
COMMENT ON COLUMN app.route_translations.slug            IS 'Đoạn cuối của /{locale}/routes/{slug}: chữ thường không dấu, số, gạch ngang; tối đa 100.';
COMMENT ON COLUMN app.route_translations.seo_description IS 'Meta description, tối đa 320 ký tự.';
COMMENT ON COLUMN app.route_translations.included        IS 'Giá gồm: tối đa 30 dòng, mỗi dòng 1–200 ký tự.';
COMMENT ON COLUMN app.route_translations.excluded        IS 'Giá không gồm: như included.';

CREATE TABLE app.route_stops (
    route_id        UUID            NOT NULL,
    position        INTEGER         NOT NULL,
    place_id        UUID            NOT NULL,

    CONSTRAINT route_stops_pkey PRIMARY KEY (route_id, position),
    CONSTRAINT fk_route_stops_route FOREIGN KEY (route_id) REFERENCES app.routes (id) ON DELETE CASCADE,
    CONSTRAINT fk_route_stops_place FOREIGN KEY (place_id) REFERENCES app.places (id) ON DELETE RESTRICT,
    CONSTRAINT ck_route_stops_position_range CHECK (position BETWEEN 1 AND 20)
);

CREATE INDEX idx_route_stops_place_id
    ON app.route_stops (place_id);

COMMENT ON TABLE  app.route_stops          IS 'Điểm dừng của tuyến theo thứ tự đi, tối đa 20.';
COMMENT ON COLUMN app.route_stops.position IS 'Thứ tự của điểm dừng, 1–20. INTEGER, kiểu cột mà @OrderColumn của Hibernate khớp khi ddl-auto validate; entity cần @ListIndexBase(1).';

CREATE TABLE app.route_slug_redirects (
    locale          VARCHAR(8)      NOT NULL,
    slug            VARCHAR(100)    NOT NULL,
    route_id        UUID            NOT NULL,
    created_at      TIMESTAMPTZ     NOT NULL DEFAULT now(),

    CONSTRAINT route_slug_redirects_pkey PRIMARY KEY (locale, slug),
    CONSTRAINT fk_route_slug_redirects_locale FOREIGN KEY (locale)   REFERENCES app.locales (code),
    CONSTRAINT fk_route_slug_redirects_route  FOREIGN KEY (route_id) REFERENCES app.routes (id) ON DELETE CASCADE,
    CONSTRAINT ck_route_slug_redirects_slug_format CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$')
);

COMMENT ON TABLE app.route_slug_redirects IS 'Slug cũ của bản đã đăng, trỏ tuyến (không trỏ slug), nên chuyển 308 một bước tới slug đang dùng (NFR18). Giữ vô thời hạn.';

-- ---------------------------------------------------------------------
-- 5. Tỷ giá, một dòng
-- ---------------------------------------------------------------------
CREATE TABLE app.usd_exchange_rate (
    id              SMALLINT        PRIMARY KEY DEFAULT 1,

    vnd_per_usd     INTEGER         NULL,

    created_at      TIMESTAMPTZ     NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ     NOT NULL DEFAULT now(),
    created_by      VARCHAR(64)     NOT NULL DEFAULT 'system',
    updated_by      VARCHAR(64)     NOT NULL DEFAULT 'system',
    version         BIGINT          NOT NULL DEFAULT 0,

    CONSTRAINT ck_usd_exchange_rate_single_row       CHECK (id = 1),
    CONSTRAINT ck_usd_exchange_rate_vnd_per_usd_range CHECK (vnd_per_usd BETWEEN 10000 AND 100000)
);

CREATE TRIGGER trg_usd_exchange_rate_set_updated_at
    BEFORE UPDATE ON app.usd_exchange_rate
    FOR EACH ROW
    EXECUTE FUNCTION app.set_updated_at();

COMMENT ON TABLE  app.usd_exchange_rate             IS 'Tỷ giá USD, đúng một dòng (id = 1). Web tính giá USD từ giá VND theo nó.';
COMMENT ON COLUMN app.usd_exchange_rate.vnd_per_usd IS 'Số đồng cho 1 USD, số nguyên 10.000–100.000. NULL: web chỉ hiện VND (AC25).';

-- ---------------------------------------------------------------------
-- 6. Seed
-- ---------------------------------------------------------------------
INSERT INTO app.locales (code, language_tag, position) VALUES
    ('en', 'en',      1),
    ('vi', 'vi',      2),
    ('ko', 'ko',      3),
    ('zh', 'zh-Hans', 4),
    ('ja', 'ja',      5),
    ('fr', 'fr',      6);

INSERT INTO app.vehicle_types (code, seats, position) VALUES
    ('seat-4', 4, 1),
    ('seat-7', 7, 2);

INSERT INTO app.usd_exchange_rate (id, vnd_per_usd) VALUES (1, NULL);

-- Dòng của quyền ghi thao tác ghi chính của nhóm; SecurityConfig kiểm quyền cho mọi method trên
-- các path của nhóm (mục "Quyền của admin" của plan).
INSERT INTO app.permissions (code, module, http_method, path, description) VALUES
    ('route:manage',         'route',         'PUT',  '/api/v1/admin/routes/{routeId}', 'Quản lý tuyến xe, giá và thứ tự'),
    ('place:manage',         'place',         'PUT',  '/api/v1/admin/places/{placeId}', 'Quản lý địa điểm'),
    ('image:upload',         'image',         'POST', '/api/v1/admin/images',           'Tải ảnh lên'),
    ('exchange-rate:manage', 'exchange-rate', 'PUT',  '/api/v1/admin/exchange-rate',    'Đặt tỷ giá USD');

INSERT INTO app.role_permissions (role_code, permission_code) VALUES
    ('ADMIN', 'route:manage'),
    ('ADMIN', 'place:manage'),
    ('ADMIN', 'image:upload'),
    ('ADMIN', 'exchange-rate:manage');

-- ---------------------------------------------------------------------
-- 7. Log
-- ---------------------------------------------------------------------
INSERT INTO app._app_migration_log (migration_name, notes)
VALUES (
    'V22__create_places_routes_images_and_exchange_rate',
    'Created app.locales (en, vi, ko, zh-Hans, ja, fr), app.vehicle_types (seat-4, seat-7), ' ||
    'app.images, app.places, app.place_translations, app.routes, app.route_prices, ' ||
    'app.route_translations, app.route_stops, app.route_slug_redirects and app.usd_exchange_rate ' ||
    '(single row, vnd_per_usd NULL), with CHECK, RESTRICT foreign keys and indexes; ' ||
    'granted route:manage, place:manage, image:upload, exchange-rate:manage to ADMIN.'
);
