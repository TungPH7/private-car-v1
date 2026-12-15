-- =====================================================================
-- R__seed_dev_routes.sql
-- Dữ liệu thử của Development (AC46, NFR21 của PCAR-52; PCAR-61): địa điểm, tuyến, giá, bản dịch,
-- điểm dừng, một slug cũ, ảnh thử và tỷ giá, đủ để QA và E2E kiểm mọi tiêu chí của Epic.
--
-- Chỉ chạy khi Flyway có location classpath:db/seed/dev, mà chỉ application-dev.yml thêm.
-- Staging (profile staging) và Production (profile prod) không có location đó, nên không có
-- địa điểm, tuyến, ảnh hay tỷ giá nào cho tới khi chủ nhà xe nhập.
--
-- Repeatable: Flyway chạy lại khi nội dung file đổi. Id cố định, và lần chạy lại không ghi đè
-- dữ liệu QA đã sửa:
--   - địa điểm và tuyến chỉ được tạo khi chưa có dòng của id đó. Bản dịch, giá, điểm dừng, slug
--     cũ và ảnh của chúng chỉ được tạo cùng lúc với chúng: một tuyến đã có, kể cả khi QA đã đổi
--     giá hay bản dịch của nó, giữ nguyên;
--   - tuyến được tạo lại đứng sau mọi tuyến đang có, vì routes_position_unique là DEFERRABLE nên
--     không làm đích của ON CONFLICT được;
--   - tỷ giá chỉ được đặt khi dòng chưa ai sửa (version = 0 và vnd_per_usd NULL).
--
-- Dữ liệu:
--   - giá là số tròn, không phải giá thật; tỷ giá 26.000, bằng ví dụ của AC24;
--   - Huế → Hội An: 120 km, 3 giờ, 1.200.000 và 1.500.000 ₫, như ví dụ của AC16; dừng ở Lăng Cô,
--     đèo Hải Vân (có ảnh và mô tả) và Ngũ Hành Sơn (không ảnh, không mô tả; AC19);
--   - Đà Nẵng → Huế: chỉ giá 4 chỗ, không ảnh bìa, không đoạn giới thiệu, không "Giá không gồm"
--     (AC16, AC18, AC24);
--   - Huế → Đà Nẵng Ẩn; Hội An → Huế Đã đăng ở en, ko, fr (AC26), Nháp ở zh, không có vi (AC27,
--     AC28) và ja;
--   - slug en cũ danang-to-hoi-an chuyển tới Đà Nẵng → Hội An (AC30);
--   - tên tuyến, title và meta description của en và vi, tên tuyến và title của ko và fr theo
--     bảng "Ví dụ" của USR-ROUT02 trong mục SEO của SPEC; chữ còn lại dịch bằng AI.
--
-- Ảnh thử: dải màu có chữ "Ảnh thử", tự tạo, mỗi file ≤ 50 KB, ở db/seed/dev/images/<key>.jpg.
-- Dòng app.images ở đây đã gắn; DevSeedImages đưa byte lên nơi lưu lúc api khởi động ở profile
-- dev, nếu nơi lưu chưa có.
--
-- Tiền điều kiện: V22 (app.locales, app.vehicle_types, app.usd_exchange_rate và các bảng tuyến).
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Địa điểm và tuyến chưa có: chỉ chúng được tạo ở lần chạy này
-- ---------------------------------------------------------------------
CREATE TEMP TABLE seed_new_places (id UUID PRIMARY KEY) ON COMMIT DROP;

INSERT INTO seed_new_places (id)
SELECT seed.id
FROM (VALUES
    ('01970000-0000-7000-8000-000000000101'::uuid),  -- Đà Nẵng
    ('01970000-0000-7000-8000-000000000102'),        -- Hội An
    ('01970000-0000-7000-8000-000000000103'),        -- Huế
    ('01970000-0000-7000-8000-000000000104'),        -- Sân bay Đà Nẵng
    ('01970000-0000-7000-8000-000000000105'),        -- Lăng Cô
    ('01970000-0000-7000-8000-000000000106'),        -- Đèo Hải Vân
    ('01970000-0000-7000-8000-000000000107')         -- Ngũ Hành Sơn
) AS seed (id)
WHERE NOT EXISTS (SELECT 1 FROM app.places p WHERE p.id = seed.id);

CREATE TEMP TABLE seed_new_routes (id UUID PRIMARY KEY) ON COMMIT DROP;

INSERT INTO seed_new_routes (id)
SELECT seed.id
FROM (VALUES
    ('01970000-0000-7000-8000-000000000201'::uuid),  -- Đà Nẵng → Hội An
    ('01970000-0000-7000-8000-000000000202'),        -- Hội An → Đà Nẵng
    ('01970000-0000-7000-8000-000000000203'),        -- Huế → Hội An
    ('01970000-0000-7000-8000-000000000204'),        -- Sân bay Đà Nẵng → Hội An
    ('01970000-0000-7000-8000-000000000205'),        -- Sân bay Đà Nẵng → Đà Nẵng
    ('01970000-0000-7000-8000-000000000206'),        -- Đà Nẵng → Huế
    ('01970000-0000-7000-8000-000000000207'),        -- Huế → Đà Nẵng (Ẩn)
    ('01970000-0000-7000-8000-000000000208')         -- Hội An → Huế
) AS seed (id)
WHERE NOT EXISTS (SELECT 1 FROM app.routes r WHERE r.id = seed.id);

-- ---------------------------------------------------------------------
-- 2. Ảnh thử, đã gắn: bìa của tuyến và ảnh của điểm dừng mới tạo
-- ---------------------------------------------------------------------
INSERT INTO app.images (id, storage_key, content_type, width, height, byte_size, attached_at,
                        created_by, updated_by)
SELECT seed.id, seed.storage_key, 'image/jpeg', seed.width, seed.height, seed.byte_size, now(),
       'seed-dev', 'seed-dev'
FROM (VALUES
    ('01970000-0000-7000-8000-000000000301'::uuid, '5eed0000000000000000000000000001', 1280, 854, 35035,
     '01970000-0000-7000-8000-000000000201'::uuid),
    ('01970000-0000-7000-8000-000000000302', '5eed0000000000000000000000000002', 1280, 854, 35563,
     '01970000-0000-7000-8000-000000000202'),
    ('01970000-0000-7000-8000-000000000303', '5eed0000000000000000000000000003', 1280, 854, 33816,
     '01970000-0000-7000-8000-000000000203'),
    ('01970000-0000-7000-8000-000000000304', '5eed0000000000000000000000000004', 1280, 854, 39353,
     '01970000-0000-7000-8000-000000000204'),
    ('01970000-0000-7000-8000-000000000305', '5eed0000000000000000000000000005', 1280, 854, 42943,
     '01970000-0000-7000-8000-000000000205'),
    ('01970000-0000-7000-8000-000000000306', '5eed0000000000000000000000000006', 1280, 854, 34842,
     '01970000-0000-7000-8000-000000000207'),
    ('01970000-0000-7000-8000-000000000307', '5eed0000000000000000000000000007', 1280, 854, 32420,
     '01970000-0000-7000-8000-000000000208'),
    ('01970000-0000-7000-8000-000000000308', '5eed0000000000000000000000000008', 800, 600, 16991,
     '01970000-0000-7000-8000-000000000105'),
    ('01970000-0000-7000-8000-000000000309', '5eed0000000000000000000000000009', 800, 600, 16969,
     '01970000-0000-7000-8000-000000000106')
) AS seed (id, storage_key, width, height, byte_size, owner_id)
WHERE seed.owner_id IN (SELECT id FROM seed_new_routes UNION ALL SELECT id FROM seed_new_places)
ON CONFLICT DO NOTHING;

-- ---------------------------------------------------------------------
-- 3. Địa điểm, tên và mô tả ở 6 ngôn ngữ; đoạn "Đón sân bay" của Sân bay Đà Nẵng
-- ---------------------------------------------------------------------
INSERT INTO app.places (id, is_airport, image_id, created_by, updated_by)
SELECT seed.id, seed.is_airport, seed.image_id, 'seed-dev', 'seed-dev'
FROM (VALUES
    ('01970000-0000-7000-8000-000000000101'::uuid, false, NULL::uuid),
    ('01970000-0000-7000-8000-000000000102', false, NULL),
    ('01970000-0000-7000-8000-000000000103', false, NULL),
    ('01970000-0000-7000-8000-000000000104', true,  NULL),
    ('01970000-0000-7000-8000-000000000105', false, '01970000-0000-7000-8000-000000000308'),
    ('01970000-0000-7000-8000-000000000106', false, '01970000-0000-7000-8000-000000000309'),
    ('01970000-0000-7000-8000-000000000107', false, NULL)
) AS seed (id, is_airport, image_id)
WHERE seed.id IN (SELECT id FROM seed_new_places);

INSERT INTO app.place_translations (place_id, locale, name, description)
SELECT seed.place_id, seed.locale, seed.name, seed.description
FROM (VALUES
    -- Đà Nẵng
    ('01970000-0000-7000-8000-000000000101'::uuid, 'en', 'Da Nang', NULL::text),
    ('01970000-0000-7000-8000-000000000101', 'vi', 'Đà Nẵng', NULL),
    ('01970000-0000-7000-8000-000000000101', 'ko', '다낭', NULL),
    ('01970000-0000-7000-8000-000000000101', 'zh', '岘港', NULL),
    ('01970000-0000-7000-8000-000000000101', 'ja', 'ダナン', NULL),
    ('01970000-0000-7000-8000-000000000101', 'fr', 'Da Nang', NULL),
    -- Hội An
    ('01970000-0000-7000-8000-000000000102', 'en', 'Hoi An', NULL),
    ('01970000-0000-7000-8000-000000000102', 'vi', 'Hội An', NULL),
    ('01970000-0000-7000-8000-000000000102', 'ko', '호이안', NULL),
    ('01970000-0000-7000-8000-000000000102', 'zh', '会安', NULL),
    ('01970000-0000-7000-8000-000000000102', 'ja', 'ホイアン', NULL),
    ('01970000-0000-7000-8000-000000000102', 'fr', 'Hoi An', NULL),
    -- Huế
    ('01970000-0000-7000-8000-000000000103', 'en', 'Hue', NULL),
    ('01970000-0000-7000-8000-000000000103', 'vi', 'Huế', NULL),
    ('01970000-0000-7000-8000-000000000103', 'ko', '후에', NULL),
    ('01970000-0000-7000-8000-000000000103', 'zh', '顺化', NULL),
    ('01970000-0000-7000-8000-000000000103', 'ja', 'フエ', NULL),
    ('01970000-0000-7000-8000-000000000103', 'fr', 'Hué', NULL),
    -- Sân bay Đà Nẵng: đoạn "Đón sân bay" thêm ở dưới
    ('01970000-0000-7000-8000-000000000104', 'en', 'Da Nang Airport', NULL),
    ('01970000-0000-7000-8000-000000000104', 'vi', 'Sân bay Đà Nẵng', NULL),
    ('01970000-0000-7000-8000-000000000104', 'ko', '다낭공항', NULL),
    ('01970000-0000-7000-8000-000000000104', 'zh', '岘港机场', NULL),
    ('01970000-0000-7000-8000-000000000104', 'ja', 'ダナン空港', NULL),
    ('01970000-0000-7000-8000-000000000104', 'fr', 'Aéroport de Da Nang', NULL),
    -- Lăng Cô: có ảnh và mô tả
    ('01970000-0000-7000-8000-000000000105', 'en', 'Lang Co',
     'A quiet lagoon village by a long white-sand beach, where you can stretch your legs and watch the fishing boats.'),
    ('01970000-0000-7000-8000-000000000105', 'vi', 'Lăng Cô',
     'Làng ven đầm phá yên tĩnh cạnh bãi cát trắng dài, nơi bạn duỗi chân và ngắm thuyền đánh cá.'),
    ('01970000-0000-7000-8000-000000000105', 'ko', '랑꼬',
     '긴 백사장 옆 조용한 석호 마을로, 잠시 쉬며 고기잡이배를 구경할 수 있습니다.'),
    ('01970000-0000-7000-8000-000000000105', 'zh', '朗姑',
     '长长白沙滩旁宁静的潟湖小村，可以下车舒展身体，看看渔船。'),
    ('01970000-0000-7000-8000-000000000105', 'ja', 'ランコー',
     '長い白砂のビーチに面した静かなラグーンの村。足を伸ばして漁船を眺められます。'),
    ('01970000-0000-7000-8000-000000000105', 'fr', 'Lang Co',
     'Un village tranquille au bord d''une lagune et d''une longue plage de sable blanc, pour se dégourdir les jambes et voir les bateaux de pêche.'),
    -- Đèo Hải Vân: có ảnh và mô tả
    ('01970000-0000-7000-8000-000000000106', 'en', 'Hai Van Pass',
     'The mountain pass between Hue and Da Nang, with wide views over the sea; we stop at the top for photos.'),
    ('01970000-0000-7000-8000-000000000106', 'vi', 'Đèo Hải Vân',
     'Con đèo giữa Huế và Đà Nẵng, nhìn xuống biển rất rộng; xe dừng trên đỉnh để bạn chụp ảnh.'),
    ('01970000-0000-7000-8000-000000000106', 'ko', '하이반 고개',
     '후에와 다낭 사이의 산길로 바다가 넓게 내려다보이며, 정상에서 사진을 찍을 수 있도록 정차합니다.'),
    ('01970000-0000-7000-8000-000000000106', 'zh', '海云岭',
     '顺化与岘港之间的山口，可远眺大海；我们在山顶停车，方便您拍照。'),
    ('01970000-0000-7000-8000-000000000106', 'ja', 'ハイヴァン峠',
     'フエとダナンの間の峠で、海を広く見渡せます。頂上で写真のために停車します。'),
    ('01970000-0000-7000-8000-000000000106', 'fr', 'Col de Hai Van',
     'Le col entre Hué et Da Nang, avec une large vue sur la mer ; nous nous arrêtons au sommet pour les photos.'),
    -- Ngũ Hành Sơn: không ảnh, không mô tả (AC19)
    ('01970000-0000-7000-8000-000000000107', 'en', 'Marble Mountains', NULL),
    ('01970000-0000-7000-8000-000000000107', 'vi', 'Ngũ Hành Sơn', NULL),
    ('01970000-0000-7000-8000-000000000107', 'ko', '오행산', NULL),
    ('01970000-0000-7000-8000-000000000107', 'zh', '五行山', NULL),
    ('01970000-0000-7000-8000-000000000107', 'ja', '五行山', NULL),
    ('01970000-0000-7000-8000-000000000107', 'fr', 'Montagnes de Marbre', NULL)
) AS seed (place_id, locale, name, description)
WHERE seed.place_id IN (SELECT id FROM seed_new_places);

UPDATE app.place_translations t
SET pickup_where = seed.pickup_where,
    pickup_wait  = seed.pickup_wait,
    pickup_late  = seed.pickup_late
FROM (VALUES
    ('en',
     'Your driver waits at the arrivals exit of the terminal, holding a sign with your name.',
     'We wait free of charge for up to 60 minutes after your flight lands.',
     'We follow your flight number, so if your flight is late we wait for it at no extra cost.'),
    ('vi',
     'Tài xế đợi ở cửa ra của ga đến, cầm bảng có tên bạn.',
     'Chúng tôi chờ miễn phí tối đa 60 phút sau khi máy bay hạ cánh.',
     'Chúng tôi theo dõi số hiệu chuyến bay, nên khi chuyến bay trễ, tài xế vẫn đợi mà không tính thêm phí.'),
    ('ko',
     '기사가 터미널 도착 출구에서 고객님의 이름이 적힌 팻말을 들고 기다립니다.',
     '항공편 착륙 후 최대 60분까지 무료로 기다립니다.',
     '항공편 번호를 확인하므로 항공편이 지연되어도 추가 요금 없이 기다립니다.'),
    ('zh',
     '司机在航站楼到达出口等候，手持写有您姓名的接机牌。',
     '航班落地后，我们免费等候最多 60 分钟。',
     '我们会跟踪您的航班号，航班延误时司机照常等候，不收额外费用。'),
    ('ja',
     'ドライバーはターミナルの到着出口で、お名前を書いたボードを持ってお待ちします。',
     '飛行機の着陸後、最大60分まで無料でお待ちします。',
     '便名を確認しているので、フライトが遅れても追加料金なしでお待ちします。'),
    ('fr',
     'Votre chauffeur vous attend à la sortie des arrivées du terminal, avec une pancarte à votre nom.',
     'Nous attendons gratuitement jusqu''à 60 minutes après l''atterrissage de votre vol.',
     'Nous suivons votre numéro de vol : si votre vol est en retard, nous l''attendons sans frais supplémentaires.')
) AS seed (locale, pickup_where, pickup_wait, pickup_late)
WHERE t.place_id = '01970000-0000-7000-8000-000000000104'
  AND t.locale = seed.locale
  AND t.place_id IN (SELECT id FROM seed_new_places);

-- ---------------------------------------------------------------------
-- 4. Tuyến và giá
-- ---------------------------------------------------------------------
INSERT INTO app.routes (id, origin_place_id, destination_place_id, distance_km, duration_minutes,
                        is_visible, position, cover_image_id, created_by, updated_by)
SELECT seed.id, seed.origin_place_id, seed.destination_place_id, seed.distance_km,
       seed.duration_minutes, seed.is_visible,
       (SELECT coalesce(max(r.position), 0) FROM app.routes r)
           + row_number() OVER (ORDER BY seed.seed_order),
       seed.cover_image_id, 'seed-dev', 'seed-dev'
FROM (VALUES
    -- Đà Nẵng → Hội An
    ('01970000-0000-7000-8000-000000000201'::uuid, '01970000-0000-7000-8000-000000000101'::uuid,
     '01970000-0000-7000-8000-000000000102'::uuid, 30, 60, true, 1,
     '01970000-0000-7000-8000-000000000301'::uuid),
    -- Sân bay Đà Nẵng → Hội An
    ('01970000-0000-7000-8000-000000000204', '01970000-0000-7000-8000-000000000104',
     '01970000-0000-7000-8000-000000000102', 35, 50, true, 2,
     '01970000-0000-7000-8000-000000000304'),
    -- Huế → Hội An
    ('01970000-0000-7000-8000-000000000203', '01970000-0000-7000-8000-000000000103',
     '01970000-0000-7000-8000-000000000102', 120, 180, true, 3,
     '01970000-0000-7000-8000-000000000303'),
    -- Hội An → Đà Nẵng
    ('01970000-0000-7000-8000-000000000202', '01970000-0000-7000-8000-000000000102',
     '01970000-0000-7000-8000-000000000101', 30, 60, true, 4,
     '01970000-0000-7000-8000-000000000302'),
    -- Sân bay Đà Nẵng → Đà Nẵng
    ('01970000-0000-7000-8000-000000000205', '01970000-0000-7000-8000-000000000104',
     '01970000-0000-7000-8000-000000000101', 5, 20, true, 5,
     '01970000-0000-7000-8000-000000000305'),
    -- Đà Nẵng → Huế: không ảnh bìa
    ('01970000-0000-7000-8000-000000000206', '01970000-0000-7000-8000-000000000101',
     '01970000-0000-7000-8000-000000000103', 100, 150, true, 6,
     NULL),
    -- Hội An → Huế
    ('01970000-0000-7000-8000-000000000208', '01970000-0000-7000-8000-000000000102',
     '01970000-0000-7000-8000-000000000103', 125, 180, true, 7,
     '01970000-0000-7000-8000-000000000307'),
    -- Huế → Đà Nẵng: Ẩn
    ('01970000-0000-7000-8000-000000000207', '01970000-0000-7000-8000-000000000103',
     '01970000-0000-7000-8000-000000000101', 100, 150, false, 8,
     '01970000-0000-7000-8000-000000000306')
) AS seed (id, origin_place_id, destination_place_id, distance_km, duration_minutes, is_visible,
           seed_order, cover_image_id)
WHERE seed.id IN (SELECT id FROM seed_new_routes);

INSERT INTO app.route_prices (route_id, vehicle_type, price_vnd)
SELECT seed.route_id, seed.vehicle_type, seed.price_vnd
FROM (VALUES
    ('01970000-0000-7000-8000-000000000201'::uuid, 'seat-4', 400000),
    ('01970000-0000-7000-8000-000000000201', 'seat-7', 500000),
    ('01970000-0000-7000-8000-000000000202', 'seat-4', 400000),
    ('01970000-0000-7000-8000-000000000202', 'seat-7', 500000),
    ('01970000-0000-7000-8000-000000000203', 'seat-4', 1200000),
    ('01970000-0000-7000-8000-000000000203', 'seat-7', 1500000),
    ('01970000-0000-7000-8000-000000000204', 'seat-4', 500000),
    ('01970000-0000-7000-8000-000000000204', 'seat-7', 600000),
    ('01970000-0000-7000-8000-000000000205', 'seat-4', 300000),
    ('01970000-0000-7000-8000-000000000205', 'seat-7', 400000),
    -- Đà Nẵng → Huế: chỉ giá 4 chỗ
    ('01970000-0000-7000-8000-000000000206', 'seat-4', 1200000),
    ('01970000-0000-7000-8000-000000000207', 'seat-4', 1200000),
    ('01970000-0000-7000-8000-000000000207', 'seat-7', 1500000),
    ('01970000-0000-7000-8000-000000000208', 'seat-4', 1300000),
    ('01970000-0000-7000-8000-000000000208', 'seat-7', 1600000)
) AS seed (route_id, vehicle_type, price_vnd)
WHERE seed.route_id IN (SELECT id FROM seed_new_routes);

-- ---------------------------------------------------------------------
-- 5. Bản dịch của tuyến. "Giá gồm" và "Giá không gồm" theo ngôn ngữ, chung cho mọi tuyến;
--    Đà Nẵng → Huế không có "Giá không gồm" (AC18).
-- ---------------------------------------------------------------------
INSERT INTO app.route_translations (route_id, locale, status, published_at, slug, name, seo_title,
                                    seo_description, intro, included, excluded)
SELECT seed.route_id, seed.locale, seed.status,
       CASE WHEN seed.status = 'PUBLISHED' THEN now() END,
       seed.slug, seed.name, seed.seo_title, seed.seo_description, seed.intro,
       lists.included,
       CASE WHEN seed.route_id = '01970000-0000-7000-8000-000000000206'
            THEN '{}'::text[] ELSE lists.excluded END
FROM (VALUES
    -- Đà Nẵng → Hội An
    ('01970000-0000-7000-8000-000000000201'::uuid, 'en', 'PUBLISHED', 'da-nang-to-hoi-an',
     'Da Nang to Hoi An private car',
     'Da Nang to Hoi An Private Car with Driver',
     'Da Nang to Hoi An by private car: about 1 hour, 30 km. Fixed price per car in a 4- or 7-seat car, with a local driver. Message us to book your ride today.',
     'The coast road south from Da Nang runs past My Khe beach and the Marble Mountains to the old town of Hoi An. Your driver drops you at your hotel or at the edge of the walking streets.'::text),
    ('01970000-0000-7000-8000-000000000201', 'vi', 'PUBLISHED', 'da-nang-di-hoi-an',
     'Xe riêng Đà Nẵng đi Hội An',
     'Xe riêng Đà Nẵng đi Hội An có tài xế',
     'Xe riêng Đà Nẵng đi Hội An: khoảng 1 giờ, 30 km. Giá cố định theo xe, chọn xe 4 chỗ hoặc 7 chỗ, tài xế địa phương. Nhắn tin cho chúng tôi để đặt xe hôm nay.',
     'Đường ven biển từ Đà Nẵng đi về phía nam, qua bãi biển Mỹ Khê và Ngũ Hành Sơn rồi tới phố cổ Hội An. Tài xế đưa bạn tới khách sạn hoặc tới đầu phố đi bộ.'),
    ('01970000-0000-7000-8000-000000000201', 'ko', 'PUBLISHED', 'da-nang-to-hoi-an',
     '다낭에서 호이안까지 단독 차량',
     '다낭 호이안 단독 차량, 기사 포함',
     '다낭에서 호이안까지 단독 차량으로 약 1시간, 30km. 4인승·7인승 차량당 고정 요금, 현지 기사. 지금 메시지로 예약하세요.',
     '다낭에서 남쪽으로 해안 도로를 따라 미케 해변과 오행산을 지나 호이안 구시가지에 도착합니다. 기사가 호텔이나 보행자 거리 입구까지 모셔다 드립니다.'),
    ('01970000-0000-7000-8000-000000000201', 'zh', 'PUBLISHED', 'da-nang-to-hoi-an',
     '岘港到会安包车',
     '岘港到会安包车（含司机）',
     '岘港到会安包车，约1小时，30公里。4座或7座车按车固定价格，本地司机。立即发消息预订。',
     '从岘港沿海岸公路向南，经过美溪海滩和五行山，到达会安古镇。司机送您到酒店或步行街入口。'),
    ('01970000-0000-7000-8000-000000000201', 'ja', 'PUBLISHED', 'da-nang-to-hoi-an',
     'ダナンからホイアンへの専用車',
     'ダナン ホイアン 専用車（ドライバー付き）',
     'ダナンからホイアンまで専用車で約1時間、30km。4人乗り・7人乗りの車1台ごとの固定料金、地元ドライバー。今すぐメッセージで予約。',
     'ダナンから海沿いの道を南へ、ミーケービーチと五行山を通ってホイアン旧市街に着きます。ドライバーがホテルか歩行者通りの入口までお送りします。'),
    ('01970000-0000-7000-8000-000000000201', 'fr', 'PUBLISHED', 'da-nang-a-hoi-an',
     'Voiture privée de Da Nang à Hoi An',
     'Transfert privé de Da Nang à Hoi An',
     'De Da Nang à Hoi An en voiture privée : environ 1 heure, 30 km. Prix fixe par voiture, 4 ou 7 places, avec un chauffeur local. Écrivez-nous pour réserver.',
     'La route côtière part de Da Nang vers le sud, longe la plage de My Khe et les Montagnes de Marbre, puis arrive dans la vieille ville de Hoi An. Votre chauffeur vous dépose à votre hôtel ou à l''entrée des rues piétonnes.'),
    -- Hội An → Đà Nẵng
    ('01970000-0000-7000-8000-000000000202', 'en', 'PUBLISHED', 'hoi-an-to-da-nang',
     'Hoi An to Da Nang private car',
     'Hoi An to Da Nang Private Car with Driver',
     'Hoi An to Da Nang by private car: about 1 hour, 30 km. Fixed price per car, 4- or 7-seat, door to door from your hotel. Message us to book your ride today.',
     'From your hotel in Hoi An, the road north follows the coast to Da Nang city, its beaches and the airport.'),
    ('01970000-0000-7000-8000-000000000202', 'vi', 'PUBLISHED', 'hoi-an-di-da-nang',
     'Xe riêng Hội An đi Đà Nẵng',
     'Xe riêng Hội An đi Đà Nẵng có tài xế',
     'Xe riêng Hội An đi Đà Nẵng: khoảng 1 giờ, 30 km. Giá cố định theo xe, chọn xe 4 chỗ hoặc 7 chỗ, đón tận khách sạn. Nhắn tin cho chúng tôi để đặt xe hôm nay.',
     'Từ khách sạn ở Hội An, xe đi đường ven biển về phía bắc tới trung tâm Đà Nẵng, các bãi biển và sân bay.'),
    ('01970000-0000-7000-8000-000000000202', 'ko', 'PUBLISHED', 'hoi-an-to-da-nang',
     '호이안에서 다낭까지 단독 차량',
     '호이안 다낭 단독 차량, 기사 포함',
     '호이안에서 다낭까지 단독 차량으로 약 1시간, 30km. 4인승·7인승 차량당 고정 요금, 호텔 픽업. 지금 메시지로 예약하세요.',
     '호이안 호텔에서 출발해 해안 도로를 따라 북쪽으로 다낭 시내, 해변, 공항까지 갑니다.'),
    ('01970000-0000-7000-8000-000000000202', 'zh', 'PUBLISHED', 'hoi-an-to-da-nang',
     '会安到岘港包车',
     '会安到岘港包车（含司机）',
     '会安到岘港包车，约1小时，30公里。4座或7座车按车固定价格，酒店接送。立即发消息预订。',
     '从会安的酒店出发，沿海岸公路向北，前往岘港市区、海滩和机场。'),
    ('01970000-0000-7000-8000-000000000202', 'ja', 'PUBLISHED', 'hoi-an-to-da-nang',
     'ホイアンからダナンへの専用車',
     'ホイアン ダナン 専用車（ドライバー付き）',
     'ホイアンからダナンまで専用車で約1時間、30km。4人乗り・7人乗りの車1台ごとの固定料金、ホテル送迎。今すぐメッセージで予約。',
     'ホイアンのホテルから海沿いの道を北へ、ダナン市内、ビーチ、空港へ向かいます。'),
    ('01970000-0000-7000-8000-000000000202', 'fr', 'PUBLISHED', 'hoi-an-a-da-nang',
     'Voiture privée de Hoi An à Da Nang',
     'Transfert privé de Hoi An à Da Nang',
     'De Hoi An à Da Nang en voiture privée : environ 1 heure, 30 km. Prix fixe par voiture, 4 ou 7 places, prise en charge à votre hôtel. Écrivez-nous pour réserver.',
     'Depuis votre hôtel à Hoi An, la route côtière remonte vers le nord jusqu''au centre de Da Nang, ses plages et l''aéroport.'),
    -- Huế → Hội An
    ('01970000-0000-7000-8000-000000000203', 'en', 'PUBLISHED', 'hue-to-hoi-an',
     'Hue to Hoi An private car',
     'Hue to Hoi An Private Car with Driver',
     'Hue to Hoi An by private car over the Hai Van Pass: about 3 hours, 120 km. Fixed price per car, 4- or 7-seat, with stops. Message us to book your ride today.',
     'The road leaves Hue for the coast, stops at the Lang Co lagoon, climbs the Hai Van Pass and passes the Marble Mountains on the way to Hoi An. Take your time at each stop.'),
    ('01970000-0000-7000-8000-000000000203', 'vi', 'PUBLISHED', 'hue-di-hoi-an',
     'Xe riêng Huế đi Hội An',
     'Xe riêng Huế đi Hội An qua đèo Hải Vân',
     'Xe riêng Huế đi Hội An qua đèo Hải Vân: khoảng 3 giờ, 120 km. Giá cố định theo xe 4 chỗ hoặc 7 chỗ, có điểm dừng ngắm cảnh. Nhắn tin để đặt xe hôm nay.',
     'Xe rời Huế ra bờ biển, dừng ở đầm Lăng Cô, vượt đèo Hải Vân và qua Ngũ Hành Sơn trên đường tới Hội An. Bạn dừng ở mỗi điểm bao lâu tùy ý.'),
    ('01970000-0000-7000-8000-000000000203', 'ko', 'PUBLISHED', 'hue-to-hoi-an',
     '후에에서 호이안까지 단독 차량',
     '후에 호이안 단독 차량, 기사 포함',
     '후에에서 하이반 고개를 넘어 호이안까지 단독 차량으로 약 3시간, 120km. 4인승·7인승 차량당 고정 요금, 경유지 포함. 지금 메시지로 예약하세요.',
     '후에를 출발해 해안으로 나가 랑꼬 석호에 들르고, 하이반 고개를 넘어 오행산을 지나 호이안에 도착합니다. 경유지마다 원하는 만큼 머무르세요.'),
    ('01970000-0000-7000-8000-000000000203', 'zh', 'PUBLISHED', 'hue-to-hoi-an',
     '顺化到会安包车',
     '顺化到会安包车（经海云岭）',
     '顺化经海云岭到会安包车，约3小时，120公里。4座或7座车按车固定价格，沿途停靠。立即发消息预订。',
     '从顺化出发前往海边，在朗姑潟湖停靠，翻越海云岭，途经五行山抵达会安。每个停靠点可随意停留。'),
    ('01970000-0000-7000-8000-000000000203', 'ja', 'PUBLISHED', 'hue-to-hoi-an',
     'フエからホイアンへの専用車',
     'フエ ホイアン 専用車（ハイヴァン峠経由）',
     'フエからハイヴァン峠を越えてホイアンまで専用車で約3時間、120km。4人乗り・7人乗りの車1台ごとの固定料金、途中停車あり。今すぐメッセージで予約。',
     'フエを出て海岸へ向かい、ランコーのラグーンに立ち寄り、ハイヴァン峠を越え、五行山を通ってホイアンに着きます。各停車地では好きなだけ過ごせます。'),
    ('01970000-0000-7000-8000-000000000203', 'fr', 'PUBLISHED', 'hue-a-hoi-an',
     'Voiture privée de Hué à Hoi An',
     'Transfert privé de Hué à Hoi An',
     'De Hué à Hoi An en voiture privée par le col de Hai Van : environ 3 heures, 120 km. Prix fixe par voiture, 4 ou 7 places, avec arrêts. Écrivez-nous pour réserver.',
     'La route quitte Hué vers la côte, s''arrête à la lagune de Lang Co, franchit le col de Hai Van et passe par les Montagnes de Marbre jusqu''à Hoi An. Prenez votre temps à chaque arrêt.'),
    -- Sân bay Đà Nẵng → Hội An
    ('01970000-0000-7000-8000-000000000204', 'en', 'PUBLISHED', 'da-nang-airport-to-hoi-an',
     'Da Nang Airport to Hoi An private transfer',
     'Da Nang Airport to Hoi An Private Transfer',
     'Da Nang Airport to Hoi An private transfer, with pickup after you land. Fixed price per car, 4- or 7-seat, local driver. Message us to book your ride today.',
     'Your driver meets you at the arrivals exit and takes the coast road south to Hoi An, straight to your hotel.'),
    ('01970000-0000-7000-8000-000000000204', 'vi', 'PUBLISHED', 'san-bay-da-nang-di-hoi-an',
     'Xe đưa đón sân bay Đà Nẵng đi Hội An',
     'Xe sân bay Đà Nẵng đi Hội An có tài xế',
     'Xe đưa đón từ sân bay Đà Nẵng đi Hội An, tài xế đón bạn sau khi hạ cánh. Giá cố định theo xe 4 chỗ hoặc 7 chỗ. Nhắn tin cho chúng tôi để đặt xe hôm nay.',
     'Tài xế đón bạn ở cửa ra ga đến rồi đi đường ven biển về phía nam, đưa bạn thẳng tới khách sạn ở Hội An.'),
    ('01970000-0000-7000-8000-000000000204', 'ko', 'PUBLISHED', 'da-nang-airport-to-hoi-an',
     '다낭공항에서 호이안까지 픽업 차량',
     '다낭공항 호이안 픽업 차량',
     '다낭공항에서 호이안까지 픽업 차량, 착륙 후 바로 픽업. 4인승·7인승 차량당 고정 요금, 현지 기사. 지금 메시지로 예약하세요.',
     '기사가 도착 출구에서 고객님을 맞이하고 해안 도로를 따라 남쪽으로 호이안 호텔까지 바로 모셔다 드립니다.'),
    ('01970000-0000-7000-8000-000000000204', 'zh', 'PUBLISHED', 'da-nang-airport-to-hoi-an',
     '岘港机场到会安接送',
     '岘港机场到会安接送（含司机）',
     '岘港机场到会安专车接送，落地即接。4座或7座车按车固定价格，本地司机。立即发消息预订。',
     '司机在到达出口迎接您，沿海岸公路向南，直接送您到会安的酒店。'),
    ('01970000-0000-7000-8000-000000000204', 'ja', 'PUBLISHED', 'da-nang-airport-to-hoi-an',
     'ダナン空港からホイアンへの送迎',
     'ダナン空港 ホイアン 送迎（ドライバー付き）',
     'ダナン空港からホイアンへの専用送迎、到着後すぐにお迎え。4人乗り・7人乗りの車1台ごとの固定料金、地元ドライバー。今すぐメッセージで予約。',
     'ドライバーが到着出口でお迎えし、海沿いの道を南へ、ホイアンのホテルまで直接お送りします。'),
    ('01970000-0000-7000-8000-000000000204', 'fr', 'PUBLISHED', 'aeroport-da-nang-a-hoi-an',
     'Transfert privé de l''aéroport de Da Nang à Hoi An',
     'Transfert aéroport Da Nang à Hoi An',
     'Transfert privé de l''aéroport de Da Nang à Hoi An, avec prise en charge à l''atterrissage. Prix fixe par voiture, 4 ou 7 places, chauffeur local. Écrivez-nous pour réserver.',
     'Votre chauffeur vous attend à la sortie des arrivées et prend la route côtière vers le sud, directement jusqu''à votre hôtel à Hoi An.'),
    -- Sân bay Đà Nẵng → Đà Nẵng
    ('01970000-0000-7000-8000-000000000205', 'en', 'PUBLISHED', 'da-nang-airport-to-da-nang',
     'Da Nang airport transfer',
     'Da Nang Airport Transfer, Private Car',
     'Da Nang airport transfer by private car: about 20 minutes to the city, fixed price per car in a 4- or 7-seat car. Message us to book your pickup today.',
     'The airport sits right next to the city: your driver meets you at the arrivals exit and takes you to your hotel or to the beach.'),
    ('01970000-0000-7000-8000-000000000205', 'vi', 'PUBLISHED', 'san-bay-da-nang-di-da-nang',
     'Xe đưa đón sân bay Đà Nẵng',
     'Xe đưa đón sân bay Đà Nẵng, xe riêng',
     'Xe đưa đón sân bay Đà Nẵng về trung tâm thành phố bằng xe riêng: khoảng 20 phút, giá cố định theo xe 4 chỗ hoặc 7 chỗ. Nhắn tin để đặt xe đón bạn hôm nay.',
     'Sân bay nằm ngay cạnh thành phố: tài xế đón bạn ở cửa ra ga đến và đưa bạn tới khách sạn hoặc ra biển.'),
    ('01970000-0000-7000-8000-000000000205', 'ko', 'PUBLISHED', 'da-nang-airport-to-da-nang',
     '다낭공항 픽업 샌딩',
     '다낭공항 픽업 샌딩 단독 차량',
     '다낭공항 픽업 샌딩, 단독 차량으로 시내까지 약 20분. 4인승·7인승 차량당 고정 요금. 지금 메시지로 예약하세요.',
     '공항은 시내 바로 옆에 있습니다. 기사가 도착 출구에서 맞이해 호텔이나 해변까지 모셔다 드립니다.'),
    ('01970000-0000-7000-8000-000000000205', 'zh', 'PUBLISHED', 'da-nang-airport-to-da-nang',
     '岘港机场接送',
     '岘港机场接送专车',
     '岘港机场接送专车，到市区约20分钟。4座或7座车按车固定价格。立即发消息预订。',
     '机场就在市区旁边：司机在到达出口迎接您，送您到酒店或海滩。'),
    ('01970000-0000-7000-8000-000000000205', 'ja', 'PUBLISHED', 'da-nang-airport-to-da-nang',
     'ダナン空港送迎',
     'ダナン空港 送迎 専用車',
     'ダナン空港送迎、専用車で市内まで約20分。4人乗り・7人乗りの車1台ごとの固定料金。今すぐメッセージで予約。',
     '空港は市街地のすぐ隣です。ドライバーが到着出口でお迎えし、ホテルやビーチまでお送りします。'),
    ('01970000-0000-7000-8000-000000000205', 'fr', 'PUBLISHED', 'aeroport-da-nang-a-da-nang',
     'Transfert privé depuis l''aéroport de Da Nang',
     'Transfert aéroport de Da Nang',
     'Transfert depuis l''aéroport de Da Nang en voiture privée : environ 20 minutes jusqu''au centre, prix fixe par voiture, 4 ou 7 places. Écrivez-nous pour réserver.',
     'L''aéroport est juste à côté de la ville : votre chauffeur vous attend à la sortie des arrivées et vous conduit à votre hôtel ou à la plage.'),
    -- Đà Nẵng → Huế: không đoạn giới thiệu (AC16), chỉ xe 4 chỗ
    ('01970000-0000-7000-8000-000000000206', 'en', 'PUBLISHED', 'da-nang-to-hue',
     'Da Nang to Hue private car',
     'Da Nang to Hue Private Car with Driver',
     'Da Nang to Hue by private car: about 2 hours 30 minutes, 100 km. Fixed price per car in a 4-seat car, over the Hai Van Pass. Message us to book your ride today.',
     NULL),
    ('01970000-0000-7000-8000-000000000206', 'vi', 'PUBLISHED', 'da-nang-di-hue',
     'Xe riêng Đà Nẵng đi Huế',
     'Xe riêng Đà Nẵng đi Huế có tài xế',
     'Xe riêng Đà Nẵng đi Huế: khoảng 2 giờ 30 phút, 100 km. Giá cố định theo xe 4 chỗ, qua đèo Hải Vân. Nhắn tin cho chúng tôi để đặt xe hôm nay.',
     NULL),
    ('01970000-0000-7000-8000-000000000206', 'ko', 'PUBLISHED', 'da-nang-to-hue',
     '다낭에서 후에까지 단독 차량',
     '다낭 후에 단독 차량, 기사 포함',
     '다낭에서 후에까지 단독 차량으로 약 2시간 30분, 100km. 4인승 차량당 고정 요금. 지금 메시지로 예약하세요.',
     NULL),
    ('01970000-0000-7000-8000-000000000206', 'zh', 'PUBLISHED', 'da-nang-to-hue',
     '岘港到顺化包车',
     '岘港到顺化包车（含司机）',
     '岘港到顺化包车，约2小时30分钟，100公里。4座车按车固定价格。立即发消息预订。',
     NULL),
    ('01970000-0000-7000-8000-000000000206', 'ja', 'PUBLISHED', 'da-nang-to-hue',
     'ダナンからフエへの専用車',
     'ダナン フエ 専用車（ドライバー付き）',
     'ダナンからフエまで専用車で約2時間30分、100km。4人乗りの車1台ごとの固定料金。今すぐメッセージで予約。',
     NULL),
    ('01970000-0000-7000-8000-000000000206', 'fr', 'PUBLISHED', 'da-nang-a-hue',
     'Voiture privée de Da Nang à Hué',
     'Transfert privé de Da Nang à Hué',
     'De Da Nang à Hué en voiture privée : environ 2 h 30, 100 km. Prix fixe par voiture, 4 places, par le col de Hai Van. Écrivez-nous pour réserver.',
     NULL),
    -- Huế → Đà Nẵng: tuyến Ẩn, bản dịch Đã đăng
    ('01970000-0000-7000-8000-000000000207', 'en', 'PUBLISHED', 'hue-to-da-nang',
     'Hue to Da Nang private car',
     'Hue to Da Nang Private Car with Driver',
     'Hue to Da Nang by private car: about 2 hours 30 minutes, 100 km. Fixed price per car, 4- or 7-seat, over the Hai Van Pass. Message us to book your ride today.',
     'The road leaves Hue for the coast and crosses the Hai Van Pass before coming down into Da Nang.'),
    ('01970000-0000-7000-8000-000000000207', 'vi', 'PUBLISHED', 'hue-di-da-nang',
     'Xe riêng Huế đi Đà Nẵng',
     'Xe riêng Huế đi Đà Nẵng có tài xế',
     'Xe riêng Huế đi Đà Nẵng: khoảng 2 giờ 30 phút, 100 km. Giá cố định theo xe, chọn xe 4 chỗ hoặc 7 chỗ, qua đèo Hải Vân. Nhắn tin cho chúng tôi để đặt xe hôm nay.',
     'Xe rời Huế ra bờ biển và vượt đèo Hải Vân trước khi xuống Đà Nẵng.'),
    ('01970000-0000-7000-8000-000000000207', 'ko', 'PUBLISHED', 'hue-to-da-nang',
     '후에에서 다낭까지 단독 차량',
     '후에 다낭 단독 차량, 기사 포함',
     '후에에서 다낭까지 단독 차량으로 약 2시간 30분, 100km. 4인승·7인승 차량당 고정 요금. 지금 메시지로 예약하세요.',
     '후에를 출발해 해안으로 나가 하이반 고개를 넘은 뒤 다낭으로 내려갑니다.'),
    ('01970000-0000-7000-8000-000000000207', 'zh', 'PUBLISHED', 'hue-to-da-nang',
     '顺化到岘港包车',
     '顺化到岘港包车（含司机）',
     '顺化到岘港包车，约2小时30分钟，100公里。4座或7座车按车固定价格。立即发消息预订。',
     '从顺化出发前往海边，翻越海云岭后进入岘港。'),
    ('01970000-0000-7000-8000-000000000207', 'ja', 'PUBLISHED', 'hue-to-da-nang',
     'フエからダナンへの専用車',
     'フエ ダナン 専用車（ドライバー付き）',
     'フエからダナンまで専用車で約2時間30分、100km。4人乗り・7人乗りの車1台ごとの固定料金。今すぐメッセージで予約。',
     'フエを出て海岸へ向かい、ハイヴァン峠を越えてダナンへ下ります。'),
    ('01970000-0000-7000-8000-000000000207', 'fr', 'PUBLISHED', 'hue-a-da-nang',
     'Voiture privée de Hué à Da Nang',
     'Transfert privé de Hué à Da Nang',
     'De Hué à Da Nang en voiture privée : environ 2 h 30, 100 km. Prix fixe par voiture, 4 ou 7 places, par le col de Hai Van. Écrivez-nous pour réserver.',
     'La route quitte Hué vers la côte et franchit le col de Hai Van avant de descendre sur Da Nang.'),
    -- Hội An → Huế: Đã đăng ở en, ko, fr; Nháp ở zh; không có vi và ja
    ('01970000-0000-7000-8000-000000000208', 'en', 'PUBLISHED', 'hoi-an-to-hue',
     'Hoi An to Hue private car',
     'Hoi An to Hue Private Car with Driver',
     'Hoi An to Hue by private car over the Hai Van Pass: about 3 hours, 125 km. Fixed price per car, 4- or 7-seat. Message us to book your ride today.',
     'From Hoi An the road goes north past Da Nang, climbs the Hai Van Pass and follows the coast to Hue.'),
    ('01970000-0000-7000-8000-000000000208', 'ko', 'PUBLISHED', 'hoi-an-to-hue',
     '호이안에서 후에까지 단독 차량',
     '호이안 후에 단독 차량, 기사 포함',
     '호이안에서 하이반 고개를 넘어 후에까지 단독 차량으로 약 3시간, 125km. 4인승·7인승 차량당 고정 요금. 지금 메시지로 예약하세요.',
     '호이안에서 북쪽으로 다낭을 지나 하이반 고개를 넘고 해안을 따라 후에까지 갑니다.'),
    ('01970000-0000-7000-8000-000000000208', 'zh', 'DRAFT', 'hoi-an-to-hue',
     '会安到顺化包车',
     NULL,
     NULL,
     NULL),
    ('01970000-0000-7000-8000-000000000208', 'fr', 'PUBLISHED', 'hoi-an-a-hue',
     'Voiture privée de Hoi An à Hué',
     'Transfert privé de Hoi An à Hué',
     'De Hoi An à Hué en voiture privée par le col de Hai Van : environ 3 heures, 125 km. Prix fixe par voiture, 4 ou 7 places. Écrivez-nous pour réserver.',
     'Depuis Hoi An, la route remonte vers le nord, passe Da Nang, franchit le col de Hai Van et longe la côte jusqu''à Hué.')
) AS seed (route_id, locale, status, slug, name, seo_title, seo_description, intro)
JOIN (VALUES
    ('en',
     ARRAY['Fuel and driver', 'Tolls and parking fees', 'Bottled water'],
     ARRAY['Entrance tickets', 'Meals']),
    ('vi',
     ARRAY['Xăng và tài xế', 'Phí cầu đường và đỗ xe', 'Nước uống đóng chai'],
     ARRAY['Vé tham quan', 'Bữa ăn']),
    ('ko',
     ARRAY['연료비와 기사', '통행료와 주차비', '생수'],
     ARRAY['입장료', '식사']),
    ('zh',
     ARRAY['油费和司机', '过路费和停车费', '瓶装水'],
     ARRAY['景点门票', '餐费']),
    ('ja',
     ARRAY['燃料費とドライバー', '通行料と駐車料金', 'ミネラルウォーター'],
     ARRAY['入場料', '食事']),
    ('fr',
     ARRAY['Carburant et chauffeur', 'Péages et parking', 'Bouteilles d''eau'],
     ARRAY['Billets d''entrée', 'Repas'])
) AS lists (locale, included, excluded) ON lists.locale = seed.locale
WHERE seed.route_id IN (SELECT id FROM seed_new_routes)
ON CONFLICT DO NOTHING;

-- ---------------------------------------------------------------------
-- 6. Điểm dừng của Huế → Hội An, theo thứ tự đi; slug cũ của Đà Nẵng → Hội An
-- ---------------------------------------------------------------------
INSERT INTO app.route_stops (route_id, position, place_id)
SELECT seed.route_id, seed.position, seed.place_id
FROM (VALUES
    ('01970000-0000-7000-8000-000000000203'::uuid, 1, '01970000-0000-7000-8000-000000000105'::uuid),
    ('01970000-0000-7000-8000-000000000203', 2, '01970000-0000-7000-8000-000000000106'),
    ('01970000-0000-7000-8000-000000000203', 3, '01970000-0000-7000-8000-000000000107')
) AS seed (route_id, position, place_id)
WHERE seed.route_id IN (SELECT id FROM seed_new_routes);

INSERT INTO app.route_slug_redirects (locale, slug, route_id)
SELECT 'en', 'danang-to-hoi-an', '01970000-0000-7000-8000-000000000201'
WHERE '01970000-0000-7000-8000-000000000201'::uuid IN (SELECT id FROM seed_new_routes)
ON CONFLICT DO NOTHING;

-- ---------------------------------------------------------------------
-- 7. Tỷ giá thử, khi chưa ai sửa dòng tỷ giá
-- ---------------------------------------------------------------------
UPDATE app.usd_exchange_rate
SET vnd_per_usd = 26000,
    updated_by  = 'seed-dev'
WHERE id = 1
  AND version = 0
  AND vnd_per_usd IS NULL;
