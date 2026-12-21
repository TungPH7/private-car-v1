-- =====================================================================
-- V23__create_tours_and_hourly_packages.sql
-- Lược đồ của Epic PCAR-104 (PCAR-108; mục Database Changes của docs/specs/PCAR-104/plan.md,
-- NFR9, NFR13, NFR14, ADR-0009):
--   1) app.tours, app.tour_prices, app.tour_translations, app.tour_slug_redirects
--                                 — tour trong ngày theo mẫu bảng của tuyến: thành phố xuất phát,
--                                   thời lượng, giá theo loại xe, bản dịch có trang (ADR-0005),
--                                   slug cũ chuyển hướng tới slug đang dùng.
--   2) app.tour_itinerary_items, app.tour_itinerary_texts
--                                 — lịch trình có thứ tự; mỗi dòng là một Địa điểm (PLACE) hay một
--                                   dòng chữ tự do (TEXT) có chữ riêng ở từng ngôn ngữ.
--   3) app.hourly_packages, app.hourly_package_prices, app.hourly_package_set
--                                 — gói thuê theo giờ có thứ tự, giá trọn gói và giá vượt theo loại
--                                   xe, và một dòng giữ version của cả bảng gói (id = 1).
--   4) Quyền tour:manage, hourly-hire:manage cho ADMIN.
--
-- Chỉ tạo bảng và thêm dòng, không đổi hay xóa gì có sẵn (NFR14): bản api trước chạy trên lược đồ
-- này không đọc bảng mới, và token mang thêm quyền mà nó không kiểm; sau một lần rollback các bảng
-- mới nằm yên. Khóa ngoại RESTRICT của tour chặn bản trước xóa địa điểm hay ảnh mà tour dùng:
-- transaction rollback, không gì mất. Tour, gói và giá không nằm trong migration: dữ liệu thử của
-- Development ở db/seed/dev (Story 3).
--
-- CHECK và khóa ngoại là lớp chặn thứ hai sau api (NFR9): định dạng slug; khoảng của giá, thời
-- lượng, số giờ và km; vị trí của dòng lịch trình 1–20; mỗi dòng lịch trình có đúng một trong hai,
-- một Địa điểm hay chữ tự do; khóa ngoại ON DELETE RESTRICT chặn xóa địa điểm mà tour dùng (AC17)
-- và ảnh bìa đang gắn. Giá vượt nằm cùng dòng với giá trọn gói NOT NULL, nên DB không giữ giá vượt
-- nào thiếu giá trọn gói.
--
-- Tiền điều kiện: V2 (app.gen_uuid_v7, app.set_updated_at), V20 (app.permissions,
-- app.role_permissions), V22 (app.locales, app.vehicle_types, app.images, app.places,
-- app.has_text, app.text_items_valid).
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Tour
-- ---------------------------------------------------------------------
CREATE TABLE app.tours (
    id                    UUID            PRIMARY KEY DEFAULT app.gen_uuid_v7(),

    start_place_id        UUID            NOT NULL,
    duration_minutes      INTEGER         NOT NULL,
    is_visible            BOOLEAN         NOT NULL DEFAULT false,
    position              INTEGER         NOT NULL,
    cover_image_id        UUID            NULL,

    created_at            TIMESTAMPTZ     NOT NULL DEFAULT now(),
    updated_at            TIMESTAMPTZ     NOT NULL DEFAULT now(),
    created_by            VARCHAR(64)     NOT NULL DEFAULT 'system',
    updated_by            VARCHAR(64)     NOT NULL DEFAULT 'system',
    version               BIGINT          NOT NULL DEFAULT 0,

    CONSTRAINT fk_tours_start_place  FOREIGN KEY (start_place_id) REFERENCES app.places (id) ON DELETE RESTRICT,
    CONSTRAINT fk_tours_cover_image  FOREIGN KEY (cover_image_id) REFERENCES app.images (id) ON DELETE RESTRICT,
    CONSTRAINT tours_position_unique UNIQUE (position) DEFERRABLE INITIALLY DEFERRED,
    CONSTRAINT ck_tours_duration_minutes_range CHECK (duration_minutes BETWEEN 1 AND 1440)
);

CREATE INDEX idx_tours_start_place_id
    ON app.tours (start_place_id);

CREATE TRIGGER trg_tours_set_updated_at
    BEFORE UPDATE ON app.tours
    FOR EACH ROW
    EXECUTE FUNCTION app.set_updated_at();

COMMENT ON TABLE  app.tours                  IS 'Tour trong ngày (ADR-0009). Hiện ở ngôn ngữ L khi is_visible, bản dịch L PUBLISHED và có ít nhất một giá.';
COMMENT ON COLUMN app.tours.start_place_id   IS 'Thành phố xuất phát. RESTRICT: địa điểm mà tour dùng không xóa được (AC17).';
COMMENT ON COLUMN app.tours.duration_minutes IS 'Thời lượng, phút, số nguyên 1–1.440.';
COMMENT ON COLUMN app.tours.is_visible       IS 'Hiện trên web. Tour mới Ẩn.';
COMMENT ON COLUMN app.tours.position         IS 'Thứ tự trên web. UNIQUE DEFERRABLE INITIALLY DEFERRED: đổi thứ tự trong một transaction, kiểm lúc commit.';
COMMENT ON COLUMN app.tours.cover_image_id   IS 'Ảnh bìa. RESTRICT: ảnh đang được trỏ tới không bị dọn.';
COMMENT ON COLUMN app.tours.version          IS 'Tăng ở mọi lần lưu, kể cả khi chỉ lịch trình đổi (OPTIMISTIC_FORCE_INCREMENT, NFR9).';

CREATE TABLE app.tour_prices (
    tour_id         UUID            NOT NULL,
    vehicle_type    VARCHAR(16)     NOT NULL,
    price_vnd       INTEGER         NOT NULL,

    CONSTRAINT tour_prices_pkey PRIMARY KEY (tour_id, vehicle_type),
    CONSTRAINT fk_tour_prices_tour         FOREIGN KEY (tour_id)      REFERENCES app.tours (id) ON DELETE CASCADE,
    CONSTRAINT fk_tour_prices_vehicle_type FOREIGN KEY (vehicle_type) REFERENCES app.vehicle_types (code),
    CONSTRAINT ck_tour_prices_price_vnd_range CHECK (price_vnd BETWEEN 1000 AND 100000000)
);

COMMENT ON TABLE  app.tour_prices           IS 'Giá trọn gói của tour theo loại xe; không có dòng: loại xe đó không có giá.';
COMMENT ON COLUMN app.tour_prices.price_vnd IS 'Giá, đồng, số nguyên 1.000–100.000.000.';

CREATE TABLE app.tour_translations (
    tour_id         UUID            NOT NULL,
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

    CONSTRAINT tour_translations_pkey PRIMARY KEY (tour_id, locale),
    CONSTRAINT fk_tour_translations_tour   FOREIGN KEY (tour_id) REFERENCES app.tours (id) ON DELETE CASCADE,
    CONSTRAINT fk_tour_translations_locale FOREIGN KEY (locale)  REFERENCES app.locales (code),
    CONSTRAINT tour_translations_locale_slug_unique UNIQUE (locale, slug),
    CONSTRAINT ck_tour_translations_slug_format     CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
    CONSTRAINT ck_tour_translations_status          CHECK (status IN ('DRAFT', 'PUBLISHED')),
    CONSTRAINT ck_tour_translations_published_complete CHECK (
        status <> 'PUBLISHED'
        OR (slug IS NOT NULL AND name IS NOT NULL AND seo_title IS NOT NULL AND seo_description IS NOT NULL)),
    CONSTRAINT ck_tour_translations_published_at    CHECK (status <> 'PUBLISHED' OR published_at IS NOT NULL),
    CONSTRAINT ck_tour_translations_text_non_blank  CHECK (app.has_text(name)
                                                        AND app.has_text(seo_title)
                                                        AND app.has_text(seo_description)
                                                        AND app.has_text(intro)),
    CONSTRAINT ck_tour_translations_included_items  CHECK (app.text_items_valid(included, 30, 200)),
    CONSTRAINT ck_tour_translations_excluded_items  CHECK (app.text_items_valid(excluded, 30, 200))
);

CREATE INDEX idx_tour_translations_locale_status
    ON app.tour_translations (locale, status);

COMMENT ON TABLE  app.tour_translations                 IS 'Bản dịch của tour, một trang mỗi ngôn ngữ (ADR-0005). Slug duy nhất trong các tour cùng ngôn ngữ; tour và tuyến có thể cùng slug (NFR13).';
COMMENT ON COLUMN app.tour_translations.status          IS 'DRAFT hay PUBLISHED. PUBLISHED cần slug, name, seo_title, seo_description.';
COMMENT ON COLUMN app.tour_translations.published_at    IS 'Lần đầu bản dịch chuyển sang PUBLISHED; giữ nguyên khi về DRAFT rồi đăng lại.';
COMMENT ON COLUMN app.tour_translations.slug            IS 'Đoạn cuối của /{locale}/day-trips/{slug}: chữ thường không dấu, số, gạch ngang; tối đa 100.';
COMMENT ON COLUMN app.tour_translations.name            IS 'Tên tour: H1 của trang, chữ link của footer và của thẻ. Tối đa 120.';
COMMENT ON COLUMN app.tour_translations.seo_description IS 'Meta description, tối đa 320 ký tự.';
COMMENT ON COLUMN app.tour_translations.included        IS 'Giá gồm: tối đa 30 dòng, mỗi dòng 1–200 ký tự.';
COMMENT ON COLUMN app.tour_translations.excluded        IS 'Giá không gồm: như included.';

CREATE TABLE app.tour_slug_redirects (
    locale          VARCHAR(8)      NOT NULL,
    slug            VARCHAR(100)    NOT NULL,
    tour_id         UUID            NOT NULL,
    created_at      TIMESTAMPTZ     NOT NULL DEFAULT now(),

    CONSTRAINT tour_slug_redirects_pkey PRIMARY KEY (locale, slug),
    CONSTRAINT fk_tour_slug_redirects_locale FOREIGN KEY (locale)  REFERENCES app.locales (code),
    CONSTRAINT fk_tour_slug_redirects_tour   FOREIGN KEY (tour_id) REFERENCES app.tours (id) ON DELETE CASCADE,
    CONSTRAINT ck_tour_slug_redirects_slug_format CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$')
);

COMMENT ON TABLE app.tour_slug_redirects IS 'Slug cũ của bản đã đăng, trỏ tour (không trỏ slug), nên chuyển 308 một bước tới slug đang dùng (NFR16). Giữ vô thời hạn.';

-- ---------------------------------------------------------------------
-- 2. Lịch trình
-- ---------------------------------------------------------------------
CREATE TABLE app.tour_itinerary_items (
    id              UUID            PRIMARY KEY DEFAULT app.gen_uuid_v7(),

    tour_id         UUID            NOT NULL,
    position        INTEGER         NOT NULL,
    kind            VARCHAR(8)      NOT NULL,
    time_of_day     TIME(0)         NULL,
    place_id        UUID            NULL,

    CONSTRAINT fk_tour_itinerary_items_tour  FOREIGN KEY (tour_id)  REFERENCES app.tours (id) ON DELETE CASCADE,
    CONSTRAINT fk_tour_itinerary_items_place FOREIGN KEY (place_id) REFERENCES app.places (id) ON DELETE RESTRICT,
    CONSTRAINT tour_itinerary_items_tour_position_unique UNIQUE (tour_id, position) DEFERRABLE INITIALLY DEFERRED,
    CONSTRAINT tour_itinerary_items_id_kind_unique       UNIQUE (id, kind),
    CONSTRAINT ck_tour_itinerary_items_position_range    CHECK (position BETWEEN 1 AND 20),
    CONSTRAINT ck_tour_itinerary_items_kind              CHECK (kind IN ('PLACE', 'TEXT')),
    CONSTRAINT ck_tour_itinerary_items_place_matches_kind CHECK ((kind = 'PLACE') = (place_id IS NOT NULL))
);

CREATE INDEX idx_tour_itinerary_items_place_id
    ON app.tour_itinerary_items (place_id);

COMMENT ON TABLE  app.tour_itinerary_items             IS 'Dòng lịch trình của tour theo thứ tự, tối đa 20. Mỗi lần lưu thay cả lịch trình bằng dòng có id mới, không cập nhật dòng tại chỗ.';
COMMENT ON COLUMN app.tour_itinerary_items.position    IS 'Thứ tự của dòng, 1–20. UNIQUE (tour_id, position) DEFERRABLE INITIALLY DEFERRED.';
COMMENT ON COLUMN app.tour_itinerary_items.kind        IS 'PLACE: dòng là một Địa điểm, place_id có giá trị. TEXT: dòng chữ tự do, chữ ở tour_itinerary_texts.';
COMMENT ON COLUMN app.tour_itinerary_items.time_of_day IS 'Giờ treo tường ở Việt Nam, không múi giờ; api đọc và viết HH:mm (NFR13). NULL: không có giờ.';
COMMENT ON COLUMN app.tour_itinerary_items.place_id    IS 'Địa điểm của dòng PLACE. RESTRICT: địa điểm mà tour dùng không xóa được (AC17).';

CREATE TABLE app.tour_itinerary_texts (
    item_id         UUID            NOT NULL,
    item_kind       VARCHAR(8)      NOT NULL DEFAULT 'TEXT',
    locale          VARCHAR(8)      NOT NULL,

    text            VARCHAR(120)    NOT NULL,

    CONSTRAINT tour_itinerary_texts_pkey PRIMARY KEY (item_id, locale),
    -- Không DEFERRABLE: không dòng nào đổi kind tại chỗ (mục "Code của api" của plan).
    CONSTRAINT fk_tour_itinerary_texts_item   FOREIGN KEY (item_id, item_kind)
        REFERENCES app.tour_itinerary_items (id, kind) ON DELETE CASCADE,
    CONSTRAINT fk_tour_itinerary_texts_locale FOREIGN KEY (locale) REFERENCES app.locales (code),
    CONSTRAINT ck_tour_itinerary_texts_item_kind      CHECK (item_kind = 'TEXT'),
    CONSTRAINT ck_tour_itinerary_texts_text_non_blank CHECK (app.has_text(text))
);

COMMENT ON TABLE  app.tour_itinerary_texts           IS 'Chữ của dòng lịch trình tự do theo ngôn ngữ. Khóa ngoại tới cặp (id, kind) với item_kind = TEXT, nên dòng PLACE không có chữ.';
COMMENT ON COLUMN app.tour_itinerary_texts.item_kind IS 'Luôn TEXT; chỉ để khóa ngoại tới (id, kind) của dòng.';
COMMENT ON COLUMN app.tour_itinerary_texts.text      IS 'Chữ thuần, 1–120 ký tự, không chỉ có khoảng trắng.';

-- ---------------------------------------------------------------------
-- 3. Gói thuê theo giờ
-- ---------------------------------------------------------------------
CREATE TABLE app.hourly_packages (
    id              UUID            PRIMARY KEY DEFAULT app.gen_uuid_v7(),

    position        INTEGER         NOT NULL,
    hours           INTEGER         NOT NULL,
    km_limit        INTEGER         NOT NULL,

    created_at      TIMESTAMPTZ     NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ     NOT NULL DEFAULT now(),
    created_by      VARCHAR(64)     NOT NULL DEFAULT 'system',
    updated_by      VARCHAR(64)     NOT NULL DEFAULT 'system',

    CONSTRAINT hourly_packages_position_unique  UNIQUE (position),
    CONSTRAINT ck_hourly_packages_position_range CHECK (position BETWEEN 1 AND 30),
    CONSTRAINT ck_hourly_packages_hours_range    CHECK (hours    BETWEEN 1 AND 24),
    CONSTRAINT ck_hourly_packages_km_limit_range CHECK (km_limit BETWEEN 1 AND 1000)
);

CREATE TRIGGER trg_hourly_packages_set_updated_at
    BEFORE UPDATE ON app.hourly_packages
    FOR EACH ROW
    EXECUTE FUNCTION app.set_updated_at();

COMMENT ON TABLE  app.hourly_packages          IS 'Gói thuê theo giờ, không có bản dịch hay URL (ADR-0009). Mỗi lần lưu xóa mọi gói rồi thêm lại; version chung ở hourly_package_set.';
COMMENT ON COLUMN app.hourly_packages.position IS 'Thứ tự trên web, 1–30 (tối đa 30 gói, NFR9).';
COMMENT ON COLUMN app.hourly_packages.hours    IS 'Số giờ của gói, số nguyên 1–24.';
COMMENT ON COLUMN app.hourly_packages.km_limit IS 'Số km tối đa của gói, số nguyên 1–1.000.';

CREATE TABLE app.hourly_package_prices (
    package_id      UUID            NOT NULL,
    vehicle_type    VARCHAR(16)     NOT NULL,
    price_vnd       INTEGER         NOT NULL,
    extra_hour_vnd  INTEGER         NULL,
    extra_km_vnd    INTEGER         NULL,

    CONSTRAINT hourly_package_prices_pkey PRIMARY KEY (package_id, vehicle_type),
    CONSTRAINT fk_hourly_package_prices_package      FOREIGN KEY (package_id)   REFERENCES app.hourly_packages (id) ON DELETE CASCADE,
    CONSTRAINT fk_hourly_package_prices_vehicle_type FOREIGN KEY (vehicle_type) REFERENCES app.vehicle_types (code),
    CONSTRAINT ck_hourly_package_prices_price_vnd_range      CHECK (price_vnd      BETWEEN 1000 AND 100000000),
    CONSTRAINT ck_hourly_package_prices_extra_hour_vnd_range CHECK (extra_hour_vnd BETWEEN 1000 AND 100000000),
    CONSTRAINT ck_hourly_package_prices_extra_km_vnd_range   CHECK (extra_km_vnd   BETWEEN 1000 AND 100000000)
);

COMMENT ON TABLE  app.hourly_package_prices                IS 'Giá của gói theo loại xe. Giá vượt nằm cùng dòng với giá trọn gói NOT NULL, nên không có giá vượt nào thiếu giá trọn gói.';
COMMENT ON COLUMN app.hourly_package_prices.price_vnd      IS 'Giá trọn gói, đồng, số nguyên 1.000–100.000.000.';
COMMENT ON COLUMN app.hourly_package_prices.extra_hour_vnd IS 'Giá mỗi giờ vượt, đồng, 1.000–100.000.000. NULL: web không hiện dòng đó.';
COMMENT ON COLUMN app.hourly_package_prices.extra_km_vnd   IS 'Giá mỗi km vượt, đồng, 1.000–100.000.000. NULL: web không hiện dòng đó.';

CREATE TABLE app.hourly_package_set (
    id              SMALLINT        PRIMARY KEY DEFAULT 1,

    version         BIGINT          NOT NULL DEFAULT 0,
    updated_at      TIMESTAMPTZ     NULL,
    updated_by      VARCHAR(64)     NULL,

    CONSTRAINT ck_hourly_package_set_single_row CHECK (id = 1)
);

CREATE TRIGGER trg_hourly_package_set_set_updated_at
    BEFORE UPDATE ON app.hourly_package_set
    FOR EACH ROW
    EXECUTE FUNCTION app.set_updated_at();

COMMENT ON TABLE  app.hourly_package_set            IS 'Bảng gói như một khối, đúng một dòng (id = 1). Một lần lưu: UPDATE ... SET version = version + 1 WHERE id = 1 AND version = ?; 0 dòng thì 409 (NFR9).';
COMMENT ON COLUMN app.hourly_package_set.version    IS 'Version của cả bảng gói.';
COMMENT ON COLUMN app.hourly_package_set.updated_at IS 'Lần lưu cuối. NULL: chưa lưu lần nào (updatedAt null của API).';
COMMENT ON COLUMN app.hourly_package_set.updated_by IS 'Ai lưu lần cuối. NULL: chưa lưu lần nào.';

-- ---------------------------------------------------------------------
-- 4. Seed
-- ---------------------------------------------------------------------
INSERT INTO app.hourly_package_set (id) VALUES (1);

-- Dòng của quyền ghi thao tác ghi chính của nhóm; SecurityConfig kiểm quyền cho mọi method trên
-- các path của nhóm (mục "Quyền của admin" của plan).
INSERT INTO app.permissions (code, module, http_method, path, description) VALUES
    ('tour:manage',        'tour',        'PUT', '/api/v1/admin/tours/{tourId}',  'Quản lý tour trong ngày, giá và thứ tự'),
    ('hourly-hire:manage', 'hourly-hire', 'PUT', '/api/v1/admin/hourly-packages', 'Quản lý gói thuê xe theo giờ');

INSERT INTO app.role_permissions (role_code, permission_code) VALUES
    ('ADMIN', 'tour:manage'),
    ('ADMIN', 'hourly-hire:manage');

-- ---------------------------------------------------------------------
-- 5. Log
-- ---------------------------------------------------------------------
INSERT INTO app._app_migration_log (migration_name, notes)
VALUES (
    'V23__create_tours_and_hourly_packages',
    'Created app.tours, app.tour_prices, app.tour_translations, app.tour_slug_redirects, ' ||
    'app.tour_itinerary_items, app.tour_itinerary_texts, app.hourly_packages, ' ||
    'app.hourly_package_prices and app.hourly_package_set (single row, version 0), with CHECK, ' ||
    'RESTRICT foreign keys and indexes; granted tour:manage, hourly-hire:manage to ADMIN.'
);
