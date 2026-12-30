-- =====================================================================
-- R__seed_dev_vehicle_types.sql
-- Thông số thử của hai loại xe trên Development (AC21, NFR14 của PCAR-154; PCAR-185): ảnh, mẫu xe
-- ở 6 ngôn ngữ, hành lý và tiện nghi, theo bản vẽ USR-FLT01.
--
-- Chỉ chạy khi Flyway có location classpath:db/seed/dev, mà chỉ application-dev.yml thêm.
-- Staging (profile staging) và Production (profile prod) không có location đó, nên hai loại xe chỉ
-- có số chỗ và số khách của V28 tới khi bạn nhập trên admin.
--
-- Repeatable: Flyway chạy lại khi nội dung file đổi. Loại xe nào cũng chỉ được ghi khi chưa ai lưu
-- nó trên admin (version = 0), và seed không tăng số đó. Sau một lần lưu, ảnh đã gỡ, tiện nghi đã
-- tắt hay bản dịch đã xóa không trở lại.
--
-- Ảnh thử: hình vẽ xe có chữ "Ảnh thử", tự tạo, không logo hay biển số, mỗi file ≤ 50 KB. Byte của
-- ảnh nằm ở images/<storage_key>.jpg cạnh file này; api đưa nó lên nơi lưu lúc khởi động
-- (DevSeedImages).
--
-- Tiền điều kiện: V28 (các cột của app.vehicle_types, app.vehicle_type_translations), V22
-- (app.images).
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Loại xe chưa ai lưu: chỉ chúng được ghi ở lần chạy này. Khóa dòng của chúng: một lần lưu cùng
--    lúc trên admin chạy trước hay sau, không xen vào giữa.
-- ---------------------------------------------------------------------
CREATE TEMP TABLE seed_unsaved_vehicle_types (code VARCHAR(16) PRIMARY KEY) ON COMMIT DROP;

INSERT INTO seed_unsaved_vehicle_types (code)
SELECT v.code FROM app.vehicle_types v WHERE v.version = 0 FOR UPDATE;

-- ---------------------------------------------------------------------
-- 2. Ảnh thử, đã gắn
-- ---------------------------------------------------------------------
INSERT INTO app.images (id, storage_key, content_type, width, height, byte_size, attached_at,
                        created_by, updated_by)
SELECT seed.id, seed.storage_key, 'image/jpeg', 1280, 720, seed.byte_size, now(),
       'seed-dev', 'seed-dev'
FROM (VALUES
    ('01970000-0000-7000-8000-000000001201'::uuid, '5eed0000000000000000000000000021', 41952, 'seat-4'),
    ('01970000-0000-7000-8000-000000001202', '5eed0000000000000000000000000022', 40063, 'seat-7')
) AS seed (id, storage_key, byte_size, vehicle_type)
WHERE seed.vehicle_type IN (SELECT code FROM seed_unsaved_vehicle_types)
ON CONFLICT DO NOTHING;

-- ---------------------------------------------------------------------
-- 3. Thông số
-- ---------------------------------------------------------------------
UPDATE app.vehicle_types v
SET image_id        = seed.image_id,
    large_suitcases = seed.large_suitcases,
    small_bags      = seed.small_bags,
    amenities       = '{air-conditioning,bottled-water,phone-charger,wifi,child-seat}',
    updated_by      = 'seed-dev'
FROM (VALUES
    ('seat-4', '01970000-0000-7000-8000-000000001201'::uuid, 2, 2),
    ('seat-7', '01970000-0000-7000-8000-000000001202', 3, 3)
) AS seed (code, image_id, large_suitcases, small_bags)
WHERE v.code = seed.code
  AND v.code IN (SELECT code FROM seed_unsaved_vehicle_types);

-- ---------------------------------------------------------------------
-- 4. Mẫu xe ở 6 ngôn ngữ
-- ---------------------------------------------------------------------
INSERT INTO app.vehicle_type_translations (vehicle_type, locale, model)
SELECT seed.vehicle_type, seed.locale, seed.model
FROM (VALUES
    ('seat-4', 'en', 'Toyota Vios, Hyundai Accent or similar'),
    ('seat-4', 'vi', 'Toyota Vios, Hyundai Accent hoặc tương đương'),
    ('seat-4', 'ko', 'Toyota Vios, Hyundai Accent 또는 동급 차량'),
    ('seat-4', 'zh', 'Toyota Vios、Hyundai Accent 或同级车型'),
    ('seat-4', 'ja', 'Toyota Vios、Hyundai Accent または同等の車'),
    ('seat-4', 'fr', 'Toyota Vios, Hyundai Accent ou similaire'),
    ('seat-7', 'en', 'Toyota Innova, Mitsubishi Xpander or similar'),
    ('seat-7', 'vi', 'Toyota Innova, Mitsubishi Xpander hoặc tương đương'),
    ('seat-7', 'ko', 'Toyota Innova, Mitsubishi Xpander 또는 동급 차량'),
    ('seat-7', 'zh', 'Toyota Innova、Mitsubishi Xpander 或同级车型'),
    ('seat-7', 'ja', 'Toyota Innova、Mitsubishi Xpander または同等の車'),
    ('seat-7', 'fr', 'Toyota Innova, Mitsubishi Xpander ou similaire')
) AS seed (vehicle_type, locale, model)
WHERE seed.vehicle_type IN (SELECT code FROM seed_unsaved_vehicle_types)
ON CONFLICT (vehicle_type, locale) DO UPDATE SET model = EXCLUDED.model;
