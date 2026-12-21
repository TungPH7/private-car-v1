-- =====================================================================
-- R__seed_dev_tours.sql
-- Dữ liệu thử của Development (AC20 của PCAR-104; PCAR-110; mục Dữ liệu thử của SPEC và mục
-- Database Changes, phần Seed, của plan): địa điểm của lịch trình, 8 tour với giá, bản dịch, lịch
-- trình và ảnh thử, và 2 gói thuê theo giờ, đủ để QA và E2E kiểm mọi tiêu chí của Epic.
--
-- Chỉ chạy khi Flyway có location classpath:db/seed/dev, mà chỉ application-dev.yml thêm.
-- Staging và Production không có location đó, nên không có tour hay gói nào cho tới khi chủ nhà xe
-- nhập. Tên file xếp sau R__seed_dev_routes.sql, nên Flyway chạy nó sau: tour xuất phát từ Huế, Hội
-- An, Đà Nẵng và tour Ngũ Hành Sơn dùng lại địa điểm của seed tuyến.
--
-- Repeatable: Flyway chạy lại khi nội dung file đổi. Id cố định, và lần chạy lại không ghi đè
-- dữ liệu QA đã sửa, như seed tuyến:
--   - địa điểm và tour chỉ được tạo khi chưa có dòng của id đó. Bản dịch, giá, lịch trình và ảnh
--     của chúng chỉ được tạo cùng lúc với chúng; tour đã có giữ nguyên;
--   - tour được tạo lại đứng sau mọi tour đang có, vì tours_position_unique là DEFERRABLE nên không
--     làm đích của ON CONFLICT được;
--   - gói thuê theo giờ chỉ được tạo khi bảng gói chưa ai lưu (version = 0 và không có gói nào).
--
-- Dữ liệu (bảng Dữ liệu thử của SPEC; tour xếp theo thứ tự của bảng):
--   - giá của 5 tour Huế lấy từ hue-car-tours, commit ngày 2026-10-07; giá của tour Hội An, Đà Nẵng
--     và của gói là giá tạm, số tròn, không phải giá thật;
--   - tên tour, title, meta description và slug của en và vi theo bảng "Ví dụ" của USR-TRIP02 trong
--     mục SEO; slug của ko, zh, ja, fr là slug tiếng Anh, vi viết "diem" thay "sites"; chữ ko, zh,
--     ja, fr dịch bằng AI với từ khóa của mục SEO;
--   - Thánh địa Mỹ Sơn có bản vi Nháp; Bà Nà Hills Ẩn; Ngũ Hành Sơn chỉ có giá 4 chỗ, không ảnh bìa,
--     không đoạn giới thiệu; Huế có 5 tour hiện, Hội An có 1;
--   - lịch trình theo mẫu của SPEC: "Đón tại khách sạn" (chữ tự do), các Địa điểm, "Ăn trưa" (chữ
--     tự do) với tour cả ngày, rồi "Về khách sạn" (chữ tự do). Địa điểm có ảnh thử và mô tả: Đại
--     Nội, chùa Thiên Mụ, lăng Tự Đức, cầu Hiền Lương, thánh địa Mỹ Sơn; các địa điểm khác không ảnh,
--     không mô tả. Tên tiếng Việt của địa điểm viết thường chữ đầu ("chùa Thiên Mụ"), như ví dụ câu
--     tóm tắt đầu trang của USR-TRIP02.
--
-- Ảnh thử: dải màu có chữ "Ảnh thử", tự tạo, mỗi file ≤ 50 KB, ở db/seed/dev/images/<key>.jpg.
-- DevSeedImages đưa byte lên nơi lưu lúc api khởi động ở profile dev, nếu nơi lưu chưa có.
--
-- Tiền điều kiện: V22, V23, R__seed_dev_routes.sql (Đà Nẵng, Hội An, Huế, Ngũ Hành Sơn).
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Địa điểm và tour chưa có: chỉ chúng được tạo ở lần chạy này
-- ---------------------------------------------------------------------
CREATE TEMP TABLE seed_new_tour_places (id UUID PRIMARY KEY) ON COMMIT DROP;

INSERT INTO seed_new_tour_places (id)
SELECT seed.id
FROM (VALUES
    ('01970000-0000-7000-8000-000000000401'::uuid),  -- Đại Nội
    ('01970000-0000-7000-8000-000000000402'),        -- chùa Thiên Mụ
    ('01970000-0000-7000-8000-000000000403'),        -- lăng Khải Định
    ('01970000-0000-7000-8000-000000000404'),        -- lăng Tự Đức
    ('01970000-0000-7000-8000-000000000405'),        -- lăng Minh Mạng
    ('01970000-0000-7000-8000-000000000406'),        -- cầu Hiền Lương
    ('01970000-0000-7000-8000-000000000407'),        -- địa đạo Vịnh Mốc
    ('01970000-0000-7000-8000-000000000408'),        -- căn cứ Khe Sanh
    ('01970000-0000-7000-8000-000000000409'),        -- thánh địa Mỹ Sơn
    ('01970000-0000-7000-8000-000000000410')         -- Bà Nà Hills
) AS seed (id)
WHERE NOT EXISTS (SELECT 1 FROM app.places p WHERE p.id = seed.id);

-- Tour, thành phố xuất phát và thời lượng, theo thứ tự của bảng Dữ liệu thử. Một tour mà thành phố
-- xuất phát đã bị xóa không được tạo.
CREATE TEMP TABLE seed_tours (
    id               UUID PRIMARY KEY,
    seed_order       INTEGER NOT NULL,
    start_place_id   UUID NOT NULL,
    duration_minutes INTEGER NOT NULL,
    is_visible       BOOLEAN NOT NULL,
    cover_image_id   UUID NULL
) ON COMMIT DROP;

INSERT INTO seed_tours (id, seed_order, start_place_id, duration_minutes, is_visible, cover_image_id)
VALUES
    -- Huế City Tour – 3 điểm, từ Huế
    ('01970000-0000-7000-8000-000000000501', 1, '01970000-0000-7000-8000-000000000103', 480, true,
     '01970000-0000-7000-8000-000000000601'),
    -- Huế City Tour – 4 điểm
    ('01970000-0000-7000-8000-000000000502', 2, '01970000-0000-7000-8000-000000000103', 540, true,
     '01970000-0000-7000-8000-000000000602'),
    -- Huế City Tour – 5 điểm: không ảnh bìa
    ('01970000-0000-7000-8000-000000000503', 3, '01970000-0000-7000-8000-000000000103', 600, true,
     NULL),
    -- Tour DMZ từ Huế
    ('01970000-0000-7000-8000-000000000504', 4, '01970000-0000-7000-8000-000000000103', 600, true,
     '01970000-0000-7000-8000-000000000603'),
    -- Tour căn cứ Khe Sanh từ Huế: không ảnh bìa
    ('01970000-0000-7000-8000-000000000505', 5, '01970000-0000-7000-8000-000000000103', 720, true,
     NULL),
    -- Thánh địa Mỹ Sơn, từ Hội An: bản vi Nháp
    ('01970000-0000-7000-8000-000000000506', 6, '01970000-0000-7000-8000-000000000102', 300, true,
     '01970000-0000-7000-8000-000000000604'),
    -- Bà Nà Hills, từ Đà Nẵng: Ẩn
    ('01970000-0000-7000-8000-000000000507', 7, '01970000-0000-7000-8000-000000000101', 540, false,
     '01970000-0000-7000-8000-000000000605'),
    -- Ngũ Hành Sơn, từ Đà Nẵng: chỉ giá 4 chỗ, không ảnh bìa
    ('01970000-0000-7000-8000-000000000508', 8, '01970000-0000-7000-8000-000000000101', 240, true,
     NULL);

CREATE TEMP TABLE seed_new_tours (id UUID PRIMARY KEY) ON COMMIT DROP;

INSERT INTO seed_new_tours (id)
SELECT seed.id
FROM seed_tours seed
WHERE NOT EXISTS (SELECT 1 FROM app.tours t WHERE t.id = seed.id)
  AND EXISTS (SELECT 1 FROM app.places p WHERE p.id = seed.start_place_id);

-- ---------------------------------------------------------------------
-- 2. Ảnh thử, đã gắn: bìa của tour và ảnh của địa điểm mới tạo
-- ---------------------------------------------------------------------
INSERT INTO app.images (id, storage_key, content_type, width, height, byte_size, attached_at,
                        created_by, updated_by)
SELECT seed.id, seed.storage_key, 'image/jpeg', seed.width, seed.height, seed.byte_size, now(),
       'seed-dev', 'seed-dev'
FROM (VALUES
    ('01970000-0000-7000-8000-000000000601'::uuid, '5eed0000000000000000000000000010', 1280, 854, 41273,
     '01970000-0000-7000-8000-000000000501'::uuid),
    ('01970000-0000-7000-8000-000000000602', '5eed0000000000000000000000000011', 1280, 854, 38151,
     '01970000-0000-7000-8000-000000000502'),
    ('01970000-0000-7000-8000-000000000603', '5eed0000000000000000000000000012', 1280, 854, 38514,
     '01970000-0000-7000-8000-000000000504'),
    ('01970000-0000-7000-8000-000000000604', '5eed0000000000000000000000000013', 1280, 854, 40526,
     '01970000-0000-7000-8000-000000000506'),
    ('01970000-0000-7000-8000-000000000605', '5eed0000000000000000000000000014', 1280, 854, 38264,
     '01970000-0000-7000-8000-000000000507'),
    ('01970000-0000-7000-8000-000000000606', '5eed0000000000000000000000000015', 800, 600, 20687,
     '01970000-0000-7000-8000-000000000401'),
    ('01970000-0000-7000-8000-000000000607', '5eed0000000000000000000000000016', 800, 600, 19812,
     '01970000-0000-7000-8000-000000000402'),
    ('01970000-0000-7000-8000-000000000608', '5eed0000000000000000000000000017', 800, 600, 19572,
     '01970000-0000-7000-8000-000000000404'),
    ('01970000-0000-7000-8000-000000000609', '5eed0000000000000000000000000018', 800, 600, 20572,
     '01970000-0000-7000-8000-000000000406'),
    ('01970000-0000-7000-8000-000000000610', '5eed0000000000000000000000000019', 800, 600, 20500,
     '01970000-0000-7000-8000-000000000409')
) AS seed (id, storage_key, width, height, byte_size, owner_id)
WHERE seed.owner_id IN (SELECT id FROM seed_new_tours UNION ALL SELECT id FROM seed_new_tour_places)
ON CONFLICT DO NOTHING;

-- ---------------------------------------------------------------------
-- 3. Địa điểm của lịch trình, tên ở 6 ngôn ngữ; mô tả của địa điểm có ảnh
-- ---------------------------------------------------------------------
INSERT INTO app.places (id, is_airport, image_id, created_by, updated_by)
SELECT seed.id, false, seed.image_id, 'seed-dev', 'seed-dev'
FROM (VALUES
    ('01970000-0000-7000-8000-000000000401'::uuid, '01970000-0000-7000-8000-000000000606'::uuid),
    ('01970000-0000-7000-8000-000000000402', '01970000-0000-7000-8000-000000000607'),
    ('01970000-0000-7000-8000-000000000403', NULL),
    ('01970000-0000-7000-8000-000000000404', '01970000-0000-7000-8000-000000000608'),
    ('01970000-0000-7000-8000-000000000405', NULL),
    ('01970000-0000-7000-8000-000000000406', '01970000-0000-7000-8000-000000000609'),
    ('01970000-0000-7000-8000-000000000407', NULL),
    ('01970000-0000-7000-8000-000000000408', NULL),
    ('01970000-0000-7000-8000-000000000409', '01970000-0000-7000-8000-000000000610'),
    ('01970000-0000-7000-8000-000000000410', NULL)
) AS seed (id, image_id)
WHERE seed.id IN (SELECT id FROM seed_new_tour_places);

INSERT INTO app.place_translations (place_id, locale, name, description)
SELECT seed.place_id, seed.locale, seed.name, seed.description
FROM (VALUES
    -- Đại Nội: có ảnh và mô tả
    ('01970000-0000-7000-8000-000000000401'::uuid, 'en', 'Imperial City',
     'The walled citadel of the Nguyen emperors, with gates, halls and gardens to walk through for about two hours.'::text),
    ('01970000-0000-7000-8000-000000000401', 'vi', 'Đại Nội',
     'Kinh thành của các vua Nguyễn, có cổng, điện và vườn để bạn đi bộ khoảng hai giờ.'),
    ('01970000-0000-7000-8000-000000000401', 'ko', '후에 왕궁',
     '응우옌 왕조 황제들의 성곽 도시로, 성문과 전각, 정원을 두 시간쯤 걸어서 둘러봅니다.'),
    ('01970000-0000-7000-8000-000000000401', 'zh', '顺化皇城',
     '阮朝皇帝的城池，城门、殿宇和花园可步行游览约两小时。'),
    ('01970000-0000-7000-8000-000000000401', 'ja', 'フエ王宮',
     '阮朝の皇帝たちの城郭都市。門や宮殿、庭園を2時間ほど歩いて巡ります。'),
    ('01970000-0000-7000-8000-000000000401', 'fr', 'Cité impériale',
     'La citadelle des empereurs Nguyen, avec ses portes, ses palais et ses jardins à parcourir à pied pendant environ deux heures.'),
    -- chùa Thiên Mụ: có ảnh và mô tả
    ('01970000-0000-7000-8000-000000000402', 'en', 'Thien Mu Pagoda',
     'A seven-storey pagoda on a hill above the Perfume River, one of the symbols of Hue.'),
    ('01970000-0000-7000-8000-000000000402', 'vi', 'chùa Thiên Mụ',
     'Ngôi chùa có tháp bảy tầng trên đồi bên sông Hương, một biểu tượng của Huế.'),
    ('01970000-0000-7000-8000-000000000402', 'ko', '티엔무 사원',
     '흐엉강 위 언덕에 선 7층 탑의 사원으로, 후에의 상징 중 하나입니다.'),
    ('01970000-0000-7000-8000-000000000402', 'zh', '天姥寺',
     '香江边山丘上的七层塔寺，是顺化的象征之一。'),
    ('01970000-0000-7000-8000-000000000402', 'ja', 'ティエンムー寺',
     'フーン川を見下ろす丘に建つ七重の塔の寺で、フエの象徴のひとつです。'),
    ('01970000-0000-7000-8000-000000000402', 'fr', 'Pagode Thien Mu',
     'Une pagode à tour de sept étages sur une colline au-dessus de la rivière des Parfums, l''un des symboles de Hué.'),
    -- lăng Khải Định: không ảnh, không mô tả
    ('01970000-0000-7000-8000-000000000403', 'en', 'Khai Dinh Tomb', NULL),
    ('01970000-0000-7000-8000-000000000403', 'vi', 'lăng Khải Định', NULL),
    ('01970000-0000-7000-8000-000000000403', 'ko', '카이딘 황릉', NULL),
    ('01970000-0000-7000-8000-000000000403', 'zh', '启定陵', NULL),
    ('01970000-0000-7000-8000-000000000403', 'ja', 'カイディン帝廟', NULL),
    ('01970000-0000-7000-8000-000000000403', 'fr', 'Tombeau de Khai Dinh', NULL),
    -- lăng Tự Đức: có ảnh và mô tả
    ('01970000-0000-7000-8000-000000000404', 'en', 'Tu Duc Tomb',
     'A quiet tomb among pine trees and lotus ponds, where the emperor came to write poetry.'),
    ('01970000-0000-7000-8000-000000000404', 'vi', 'lăng Tự Đức',
     'Lăng yên tĩnh giữa rừng thông và hồ sen, nơi nhà vua từng đến làm thơ.'),
    ('01970000-0000-7000-8000-000000000404', 'ko', '뜨득 황릉',
     '소나무 숲과 연못 사이의 조용한 황릉으로, 황제가 시를 짓던 곳입니다.'),
    ('01970000-0000-7000-8000-000000000404', 'zh', '嗣德陵',
     '松林与荷塘间的静谧陵墓，皇帝曾在此吟诗。'),
    ('01970000-0000-7000-8000-000000000404', 'ja', 'トゥドゥック帝廟',
     '松林と蓮池に囲まれた静かな帝廟で、皇帝が詩を詠みに訪れた場所です。'),
    ('01970000-0000-7000-8000-000000000404', 'fr', 'Tombeau de Tu Duc',
     'Un tombeau paisible entre pins et étangs de lotus, où l''empereur venait écrire des poèmes.'),
    -- lăng Minh Mạng: không ảnh, không mô tả
    ('01970000-0000-7000-8000-000000000405', 'en', 'Minh Mang Tomb', NULL),
    ('01970000-0000-7000-8000-000000000405', 'vi', 'lăng Minh Mạng', NULL),
    ('01970000-0000-7000-8000-000000000405', 'ko', '민망 황릉', NULL),
    ('01970000-0000-7000-8000-000000000405', 'zh', '明命陵', NULL),
    ('01970000-0000-7000-8000-000000000405', 'ja', 'ミンマン帝廟', NULL),
    ('01970000-0000-7000-8000-000000000405', 'fr', 'Tombeau de Minh Mang', NULL),
    -- cầu Hiền Lương: có ảnh và mô tả
    ('01970000-0000-7000-8000-000000000406', 'en', 'Hien Luong Bridge',
     'The bridge over the Ben Hai River that divided North and South Vietnam until 1975.'),
    ('01970000-0000-7000-8000-000000000406', 'vi', 'cầu Hiền Lương',
     'Cây cầu bắc qua sông Bến Hải, từng chia cắt hai miền Nam Bắc tới năm 1975.'),
    ('01970000-0000-7000-8000-000000000406', 'ko', '히엔르엉 다리',
     '1975년까지 남북 베트남을 나누던 벤하이강 위의 다리입니다.'),
    ('01970000-0000-7000-8000-000000000406', 'zh', '贤良桥',
     '横跨边海河的大桥，1975年前曾是南北越的分界。'),
    ('01970000-0000-7000-8000-000000000406', 'ja', 'ヒエンルオン橋',
     '1975年まで南北ベトナムを分けていたベンハイ川に架かる橋です。'),
    ('01970000-0000-7000-8000-000000000406', 'fr', 'Pont de Hien Luong',
     'Le pont sur la rivière Ben Hai qui a séparé le Nord et le Sud du Vietnam jusqu''en 1975.'),
    -- địa đạo Vịnh Mốc: không ảnh, không mô tả
    ('01970000-0000-7000-8000-000000000407', 'en', 'Vinh Moc Tunnels', NULL),
    ('01970000-0000-7000-8000-000000000407', 'vi', 'địa đạo Vịnh Mốc', NULL),
    ('01970000-0000-7000-8000-000000000407', 'ko', '빈목 터널', NULL),
    ('01970000-0000-7000-8000-000000000407', 'zh', '永谷地道', NULL),
    ('01970000-0000-7000-8000-000000000407', 'ja', 'ヴィンモックトンネル', NULL),
    ('01970000-0000-7000-8000-000000000407', 'fr', 'Tunnels de Vinh Moc', NULL),
    -- căn cứ Khe Sanh: không ảnh, không mô tả
    ('01970000-0000-7000-8000-000000000408', 'en', 'Khe Sanh Combat Base', NULL),
    ('01970000-0000-7000-8000-000000000408', 'vi', 'căn cứ Khe Sanh', NULL),
    ('01970000-0000-7000-8000-000000000408', 'ko', '케산 전투기지', NULL),
    ('01970000-0000-7000-8000-000000000408', 'zh', '溪山战斗基地', NULL),
    ('01970000-0000-7000-8000-000000000408', 'ja', 'ケサン戦闘基地', NULL),
    ('01970000-0000-7000-8000-000000000408', 'fr', 'Base de combat de Khe Sanh', NULL),
    -- thánh địa Mỹ Sơn: có ảnh và mô tả
    ('01970000-0000-7000-8000-000000000409', 'en', 'My Son Sanctuary',
     'Brick temples of the Cham kingdom in a green valley, built between the 4th and the 13th century.'),
    ('01970000-0000-7000-8000-000000000409', 'vi', 'thánh địa Mỹ Sơn',
     'Những đền tháp gạch của vương quốc Chăm trong một thung lũng xanh, xây từ thế kỷ 4 tới thế kỷ 13.'),
    ('01970000-0000-7000-8000-000000000409', 'ko', '미선 유적',
     '4세기부터 13세기 사이에 지어진 참파 왕국의 벽돌 사원들이 푸른 계곡에 남아 있습니다.'),
    ('01970000-0000-7000-8000-000000000409', 'zh', '美山圣地',
     '绿色山谷中的占婆王国砖砌神庙，建于4至13世纪。'),
    ('01970000-0000-7000-8000-000000000409', 'ja', 'ミーソン聖域',
     '緑の谷に残るチャンパ王国のれんが造りの寺院群で、4世紀から13世紀にかけて建てられました。'),
    ('01970000-0000-7000-8000-000000000409', 'fr', 'Sanctuaire de My Son',
     'Les temples de brique du royaume cham dans une vallée verte, bâtis entre le IVe et le XIIIe siècle.'),
    -- Bà Nà Hills: không ảnh, không mô tả
    ('01970000-0000-7000-8000-000000000410', 'en', 'Ba Na Hills', NULL),
    ('01970000-0000-7000-8000-000000000410', 'vi', 'Bà Nà Hills', NULL),
    ('01970000-0000-7000-8000-000000000410', 'ko', '바나힐', NULL),
    ('01970000-0000-7000-8000-000000000410', 'zh', '巴拿山', NULL),
    ('01970000-0000-7000-8000-000000000410', 'ja', 'バナヒル', NULL),
    ('01970000-0000-7000-8000-000000000410', 'fr', 'Ba Na Hills', NULL)
) AS seed (place_id, locale, name, description)
WHERE seed.place_id IN (SELECT id FROM seed_new_tour_places);

-- ---------------------------------------------------------------------
-- 4. Tour và giá
-- ---------------------------------------------------------------------
INSERT INTO app.tours (id, start_place_id, duration_minutes, is_visible, position, cover_image_id,
                       created_by, updated_by)
SELECT seed.id, seed.start_place_id, seed.duration_minutes, seed.is_visible,
       (SELECT coalesce(max(t.position), 0) FROM app.tours t)
           + row_number() OVER (ORDER BY seed.seed_order),
       seed.cover_image_id, 'seed-dev', 'seed-dev'
FROM seed_tours seed
WHERE seed.id IN (SELECT id FROM seed_new_tours);

INSERT INTO app.tour_prices (tour_id, vehicle_type, price_vnd)
SELECT seed.tour_id, seed.vehicle_type, seed.price_vnd
FROM (VALUES
    ('01970000-0000-7000-8000-000000000501'::uuid, 'seat-4', 700000),
    ('01970000-0000-7000-8000-000000000501', 'seat-7', 800000),
    ('01970000-0000-7000-8000-000000000502', 'seat-4', 850000),
    ('01970000-0000-7000-8000-000000000502', 'seat-7', 950000),
    ('01970000-0000-7000-8000-000000000503', 'seat-4', 1000000),
    ('01970000-0000-7000-8000-000000000503', 'seat-7', 1100000),
    ('01970000-0000-7000-8000-000000000504', 'seat-4', 1750000),
    ('01970000-0000-7000-8000-000000000504', 'seat-7', 1950000),
    ('01970000-0000-7000-8000-000000000505', 'seat-4', 2150000),
    ('01970000-0000-7000-8000-000000000505', 'seat-7', 2350000),
    ('01970000-0000-7000-8000-000000000506', 'seat-4', 1000000),
    ('01970000-0000-7000-8000-000000000506', 'seat-7', 1200000),
    ('01970000-0000-7000-8000-000000000507', 'seat-4', 1000000),
    ('01970000-0000-7000-8000-000000000507', 'seat-7', 1200000),
    -- Ngũ Hành Sơn: chỉ giá 4 chỗ
    ('01970000-0000-7000-8000-000000000508', 'seat-4', 600000)
) AS seed (tour_id, vehicle_type, price_vnd)
WHERE seed.tour_id IN (SELECT id FROM seed_new_tours);

-- ---------------------------------------------------------------------
-- 5. Bản dịch của tour. "Giá gồm" và "Giá không gồm" theo ngôn ngữ, chung cho mọi tour; dòng đầu
--    của "Giá không gồm" là vé tham quan và hướng dẫn viên (mục SEO, USR-TRIP02).
-- ---------------------------------------------------------------------
INSERT INTO app.tour_translations (tour_id, locale, status, published_at, slug, name, seo_title,
                                   seo_description, intro, included, excluded)
SELECT seed.tour_id, seed.locale, seed.status,
       CASE WHEN seed.status = 'PUBLISHED' THEN now() END,
       seed.slug, seed.name, seed.seo_title, seed.seo_description, seed.intro,
       lists.included, lists.excluded
FROM (VALUES
    -- Huế City Tour – 3 điểm
    ('01970000-0000-7000-8000-000000000501'::uuid, 'en', 'PUBLISHED', 'hue-city-tour-3-sites',
     'Hue City Tour – 3 Sites',
     'Hue City Tour, 3 Sites by Private Car',
     'Hue City Tour by private car and driver: Imperial City, Thien Mu Pagoda and Khai Dinh Tomb. Fixed price per car, 4- or 7-seat. Message us to book your day trip.',
     'The shortest of our three Hue city tours: start early to see the Imperial City before the midday heat, then follow the river to the pagoda.'::text),
    ('01970000-0000-7000-8000-000000000501', 'vi', 'PUBLISHED', 'hue-city-tour-3-diem',
     'Huế City Tour – 3 Điểm',
     'City tour Huế 3 điểm bằng xe riêng',
     'Tour Huế 1 ngày bằng xe riêng có tài xế: Đại Nội, chùa Thiên Mụ và lăng Khải Định. Giá cố định theo xe 4 chỗ hoặc 7 chỗ. Nhắn tin cho chúng tôi để đặt tour.',
     'Tour ngắn nhất trong ba city tour Huế: đi sớm để xem Đại Nội trước khi trời nắng gắt, rồi theo bờ sông tới chùa.'),
    ('01970000-0000-7000-8000-000000000501', 'ko', 'PUBLISHED', 'hue-city-tour-3-sites',
     '후에 시티투어 – 3곳',
     '후에 시티투어 3곳 단독 차량',
     '후에 시티투어 단독 차량, 기사 포함: 후에 왕궁, 티엔무 사원, 카이딘 황릉. 4인승·7인승 차량당 고정 요금. 메시지로 예약하세요.',
     '세 가지 후에 시티투어 중 가장 짧은 투어입니다. 한낮 더위 전에 왕궁을 보고 강을 따라 사원으로 갑니다.'),
    ('01970000-0000-7000-8000-000000000501', 'zh', 'PUBLISHED', 'hue-city-tour-3-sites',
     '顺化市区游 – 3个景点',
     '顺化一日游包车 3个景点',
     '顺化一日游包车含司机：游览顺化皇城、天姥寺和启定陵，酒店接送。4座或7座车按车固定价格，不按人收费。发消息预订一日游。',
     '三条顺化市区游中最短的一条：早点出发，趁正午炎热前游览皇城，再沿河前往寺庙。'),
    ('01970000-0000-7000-8000-000000000501', 'ja', 'PUBLISHED', 'hue-city-tour-3-sites',
     'フエ市内観光 – 3か所',
     'フエ市内観光 3か所 専用車',
     'フエ市内観光を専用車とドライバーで：王宮、ティエンムー寺、カイディン帝廟。4人乗り・7人乗りの車1台ごとの固定料金。メッセージで予約。',
     '3つのフエ市内観光の中で最も短いツアーです。日中の暑さの前に王宮を見て、川沿いに寺へ向かいます。'),
    ('01970000-0000-7000-8000-000000000501', 'fr', 'PUBLISHED', 'hue-city-tour-3-sites',
     'Visite de Hué – 3 sites',
     'Visite de Hué, 3 sites en voiture privée',
     'Visite de Hué en voiture privée avec chauffeur : Cité impériale, pagode Thien Mu et tombeau de Khai Dinh. Prix fixe par voiture, 4 ou 7 places. Écrivez-nous.',
     'La plus courte de nos trois visites de Hué : partez tôt pour voir la Cité impériale avant la chaleur de midi, puis suivez la rivière jusqu''à la pagode.'),
    -- Huế City Tour – 4 điểm
    ('01970000-0000-7000-8000-000000000502', 'en', 'PUBLISHED', 'hue-city-tour-4-sites',
     'Hue City Tour – 4 Sites',
     'Hue City Tour with Tu Duc Tomb, 4 Sites',
     'Hue City Tour, 4 sites, by private car: Imperial City, Thien Mu Pagoda, Khai Dinh and Tu Duc tombs. Fixed price per car, 4- or 7-seat. Message us to book.',
     'Adds Tu Duc Tomb to the three-site tour, for guests who want to see more of the royal tombs. Expect a fair amount of walking.'),
    ('01970000-0000-7000-8000-000000000502', 'vi', 'PUBLISHED', 'hue-city-tour-4-diem',
     'Huế City Tour – 4 Điểm',
     'City tour Huế 4 điểm, có lăng Tự Đức',
     'City tour Huế 4 điểm bằng xe riêng: Đại Nội, chùa Thiên Mụ, lăng Khải Định và lăng Tự Đức. Giá cố định theo xe 4 chỗ hoặc 7 chỗ. Nhắn tin để đặt tour.',
     'Thêm lăng Tự Đức vào tour 3 điểm, hợp khách muốn xem nhiều lăng hơn. Tour đi bộ khá nhiều.'),
    ('01970000-0000-7000-8000-000000000502', 'ko', 'PUBLISHED', 'hue-city-tour-4-sites',
     '후에 시티투어 – 4곳',
     '후에 시티투어 4곳, 뜨득 황릉',
     '후에 시티투어 4곳 단독 차량: 후에 왕궁, 티엔무 사원, 카이딘 황릉과 뜨득 황릉. 4인승·7인승 차량당 고정 요금. 메시지로 예약하세요.',
     '3곳 투어에 뜨득 황릉을 더해 황릉을 더 보고 싶은 분께 알맞습니다. 걷는 시간이 꽤 깁니다.'),
    ('01970000-0000-7000-8000-000000000502', 'zh', 'PUBLISHED', 'hue-city-tour-4-sites',
     '顺化市区游 – 4个景点',
     '顺化一日游包车 含嗣德陵',
     '顺化一日游包车4个景点：顺化皇城、天姥寺、启定陵和嗣德陵，酒店接送。4座或7座车按车固定价格，不按人收费。发消息预订。',
     '在3个景点的基础上加入嗣德陵，适合想多看几座皇陵的客人。步行较多。'),
    ('01970000-0000-7000-8000-000000000502', 'ja', 'PUBLISHED', 'hue-city-tour-4-sites',
     'フエ市内観光 – 4か所',
     'フエ市内観光 4か所 トゥドゥック帝廟',
     'フエ市内観光4か所を専用車で：王宮、ティエンムー寺、カイディン帝廟、トゥドゥック帝廟。4人乗り・7人乗りの車1台ごとの固定料金。メッセージで予約。',
     '3か所のツアーにトゥドゥック帝廟を加えた、帝廟をもっと見たい方向けのツアーです。歩く時間がやや長めです。'),
    ('01970000-0000-7000-8000-000000000502', 'fr', 'PUBLISHED', 'hue-city-tour-4-sites',
     'Visite de Hué – 4 sites',
     'Visite de Hué, 4 sites avec Tu Duc',
     'Visite de Hué en voiture privée, 4 sites : Cité impériale, pagode Thien Mu, tombeaux de Khai Dinh et Tu Duc. Prix fixe par voiture, 4 ou 7 places. Écrivez-nous.',
     'Ajoute le tombeau de Tu Duc à la visite de trois sites, pour ceux qui veulent voir davantage de tombeaux royaux. Prévoyez pas mal de marche.'),
    -- Huế City Tour – 5 điểm
    ('01970000-0000-7000-8000-000000000503', 'en', 'PUBLISHED', 'hue-city-tour-5-sites',
     'Hue City Tour – 5 Sites',
     'Hue City Tour with Minh Mang Tomb, 5 Sites',
     'Hue City Tour, 5 sites, by private car: Imperial City, Thien Mu Pagoda and tombs of Khai Dinh, Tu Duc and Minh Mang. Fixed price per car. Message us to book.',
     'A full day in Hue with the three great royal tombs, including Minh Mang Tomb by its lakes, and a rest at lunch.'),
    ('01970000-0000-7000-8000-000000000503', 'vi', 'PUBLISHED', 'hue-city-tour-5-diem',
     'Huế City Tour – 5 Điểm',
     'City tour Huế 5 điểm, có lăng Minh Mạng',
     'City tour Huế 5 điểm bằng xe riêng: Đại Nội, chùa Thiên Mụ và lăng Khải Định, Tự Đức, Minh Mạng. Giá cố định theo xe 4 chỗ hoặc 7 chỗ. Nhắn tin để đặt tour.',
     'Trọn một ngày ở Huế với cả ba lăng lớn, kể cả lăng Minh Mạng bên hồ, có giờ nghỉ trưa.'),
    ('01970000-0000-7000-8000-000000000503', 'ko', 'PUBLISHED', 'hue-city-tour-5-sites',
     '후에 시티투어 – 5곳',
     '후에 시티투어 5곳, 민망 황릉',
     '후에 시티투어 5곳 단독 차량: 후에 왕궁, 티엔무 사원, 카이딘·뜨득·민망 황릉. 차량당 고정 요금. 메시지로 예약하세요.',
     '후에에서 보내는 하루 일정으로, 호수 옆 민망 황릉을 포함한 세 황릉을 모두 보고 점심에 쉽니다.'),
    ('01970000-0000-7000-8000-000000000503', 'zh', 'PUBLISHED', 'hue-city-tour-5-sites',
     '顺化市区游 – 5个景点',
     '顺化一日游包车 含明命陵',
     '顺化一日游包车5个景点：顺化皇城、天姥寺及启定陵、嗣德陵、明命陵，酒店接送。4座或7座车按车固定价格。发消息预订。',
     '在顺化度过完整一天，游览三大皇陵，包括湖畔的明命陵，午间可休息。'),
    ('01970000-0000-7000-8000-000000000503', 'ja', 'PUBLISHED', 'hue-city-tour-5-sites',
     'フエ市内観光 – 5か所',
     'フエ市内観光 5か所 ミンマン帝廟',
     'フエ市内観光5か所を専用車で：王宮、ティエンムー寺、カイディン・トゥドゥック・ミンマン帝廟。車1台ごとの固定料金。メッセージで予約。',
     'フエで丸一日、湖のほとりのミンマン帝廟を含む三大帝廟を巡り、昼には休憩します。'),
    ('01970000-0000-7000-8000-000000000503', 'fr', 'PUBLISHED', 'hue-city-tour-5-sites',
     'Visite de Hué – 5 sites',
     'Visite de Hué, 5 sites avec Minh Mang',
     'Visite de Hué en voiture privée, 5 sites : Cité impériale, pagode Thien Mu et tombeaux de Khai Dinh, Tu Duc et Minh Mang. Prix fixe par voiture. Écrivez-nous.',
     'Une journée complète à Hué avec les trois grands tombeaux royaux, dont celui de Minh Mang au bord de ses lacs, et une pause au déjeuner.'),
    -- Tour DMZ từ Huế
    ('01970000-0000-7000-8000-000000000504', 'en', 'PUBLISHED', 'hue-dmz-tour',
     'DMZ Tour from Hue',
     'DMZ Tour from Hue by Private Car',
     'DMZ tour from Hue by private car: Hien Luong Bridge and Vinh Moc Tunnels, with hotel pickup. Fixed price per car, 4- or 7-seat. Message us to book your trip.',
     'A long day north of Hue along the old demilitarised zone. Your driver knows the road; a guide is not included.'),
    ('01970000-0000-7000-8000-000000000504', 'vi', 'PUBLISHED', 'hue-dmz-tour',
     'Tour DMZ từ Huế',
     'Tour DMZ từ Huế bằng xe riêng',
     'Tour DMZ từ Huế bằng xe riêng: cầu Hiền Lương và địa đạo Vịnh Mốc, có đón tại khách sạn. Giá cố định theo xe 4 chỗ hoặc 7 chỗ. Nhắn tin để đặt tour.',
     'Một ngày dài phía bắc Huế, dọc vùng phi quân sự cũ. Tài xế thạo đường; giá không gồm hướng dẫn viên.'),
    ('01970000-0000-7000-8000-000000000504', 'ko', 'PUBLISHED', 'hue-dmz-tour',
     '후에 출발 DMZ 투어',
     '후에 DMZ 투어 단독 차량',
     '후에 출발 DMZ 투어 단독 차량: 히엔르엉 다리와 빈목 터널, 호텔 픽업 포함. 4인승·7인승 차량당 고정 요금. 메시지로 예약하세요.',
     '후에 북쪽의 옛 비무장지대를 따라가는 긴 하루입니다. 기사가 길을 잘 알며, 가이드는 포함되지 않습니다.'),
    ('01970000-0000-7000-8000-000000000504', 'zh', 'PUBLISHED', 'hue-dmz-tour',
     '顺化出发非军事区一日游',
     '顺化 非军事区 DMZ 一日游',
     '顺化出发非军事区（DMZ）一日游包车：贤良桥和永谷地道，酒店接送。4座或7座车按车固定价格，不按人收费。发消息预订。',
     '沿着顺化以北的旧非军事区度过漫长的一天。司机熟悉路线，不含导游。'),
    ('01970000-0000-7000-8000-000000000504', 'ja', 'PUBLISHED', 'hue-dmz-tour',
     'フエ発 DMZツアー',
     'フエ DMZツアー 専用車',
     'フエ発DMZツアーを専用車で：ヒエンルオン橋とヴィンモックトンネル、ホテル送迎付き。4人乗り・7人乗りの車1台ごとの固定料金。メッセージで予約。',
     'フエの北、旧非武装地帯に沿って進む長い一日です。ドライバーは道をよく知っていますが、ガイドは含まれません。'),
    ('01970000-0000-7000-8000-000000000504', 'fr', 'PUBLISHED', 'hue-dmz-tour',
     'Excursion DMZ depuis Hué',
     'Excursion DMZ depuis Hué en voiture privée',
     'Excursion DMZ depuis Hué en voiture privée : pont de Hien Luong et tunnels de Vinh Moc, prise en charge à l''hôtel. Prix fixe par voiture, 4 ou 7 places.',
     'Une longue journée au nord de Hué, le long de l''ancienne zone démilitarisée. Votre chauffeur connaît la route ; le guide n''est pas inclus.'),
    -- Tour căn cứ Khe Sanh từ Huế
    ('01970000-0000-7000-8000-000000000505', 'en', 'PUBLISHED', 'hue-khe-sanh-tour',
     'Khe Sanh Combat Base Tour from Hue',
     'Khe Sanh Tour from Hue by Private Car',
     'Khe Sanh tour from Hue by private car: Hien Luong Bridge, Vinh Moc Tunnels and Khe Sanh Combat Base. Fixed price per car, 4- or 7-seat. Message us to book.',
     'The DMZ tour, then further west into the mountains to the former combat base. The longest of our day trips.'),
    ('01970000-0000-7000-8000-000000000505', 'vi', 'PUBLISHED', 'hue-khe-sanh-tour',
     'Tour căn cứ Khe Sanh từ Huế',
     'Tour Khe Sanh từ Huế bằng xe riêng',
     'Tour Khe Sanh từ Huế bằng xe riêng: cầu Hiền Lương, địa đạo Vịnh Mốc và căn cứ Khe Sanh. Giá cố định theo xe 4 chỗ hoặc 7 chỗ. Nhắn tin để đặt tour.',
     'Tour DMZ, rồi đi tiếp về phía tây vào vùng núi tới căn cứ cũ. Tour dài nhất của chúng tôi.'),
    ('01970000-0000-7000-8000-000000000505', 'ko', 'PUBLISHED', 'hue-khe-sanh-tour',
     '후에 출발 케산 전투기지 투어',
     '후에 케산 투어 단독 차량',
     '후에 출발 케산 투어 단독 차량: 히엔르엉 다리, 빈목 터널, 케산 전투기지. 4인승·7인승 차량당 고정 요금. 메시지로 예약하세요.',
     'DMZ 투어에 이어 서쪽 산악 지대의 옛 전투기지까지 갑니다. 가장 긴 당일 투어입니다.'),
    ('01970000-0000-7000-8000-000000000505', 'zh', 'PUBLISHED', 'hue-khe-sanh-tour',
     '顺化出发溪山战斗基地一日游',
     '顺化 溪山 一日游包车',
     '顺化出发溪山一日游包车：贤良桥、永谷地道和溪山战斗基地，酒店接送。4座或7座车按车固定价格，不按人收费。发消息预订。',
     '先走DMZ路线，再向西深入山区前往昔日的战斗基地。这是我们最长的一日游。'),
    ('01970000-0000-7000-8000-000000000505', 'ja', 'PUBLISHED', 'hue-khe-sanh-tour',
     'フエ発 ケサン戦闘基地ツアー',
     'フエ ケサンツアー 専用車',
     'フエ発ケサンツアーを専用車で：ヒエンルオン橋、ヴィンモックトンネル、ケサン戦闘基地。4人乗り・7人乗りの車1台ごとの固定料金。メッセージで予約。',
     'DMZツアーの後、さらに西の山あいにある旧戦闘基地へ向かいます。当社で最も長い日帰りツアーです。'),
    ('01970000-0000-7000-8000-000000000505', 'fr', 'PUBLISHED', 'hue-khe-sanh-tour',
     'Excursion à la base de Khe Sanh depuis Hué',
     'Excursion Khe Sanh depuis Hué en voiture',
     'Excursion Khe Sanh depuis Hué en voiture privée : pont de Hien Luong, tunnels de Vinh Moc et base de combat de Khe Sanh. Prix fixe par voiture. Écrivez-nous.',
     'L''excursion de la DMZ, puis plus à l''ouest dans les montagnes jusqu''à l''ancienne base de combat. La plus longue de nos excursions.'),
    -- Thánh địa Mỹ Sơn: bản vi Nháp
    ('01970000-0000-7000-8000-000000000506', 'en', 'PUBLISHED', 'hoi-an-my-son-tour',
     'My Son Sanctuary Tour from Hoi An',
     'My Son Tour from Hoi An by Private Car',
     'My Son tour from Hoi An by private car: the Cham ruins of My Son Sanctuary, with hotel pickup. Fixed price per car, 4- or 7-seat. Message us to book your trip.',
     'Leave early to reach the ruins before the tour buses and the heat; you are back in Hoi An by lunchtime.'),
    ('01970000-0000-7000-8000-000000000506', 'vi', 'DRAFT', 'hoi-an-my-son-tour',
     'Tour Thánh địa Mỹ Sơn từ Hội An',
     'Tour Mỹ Sơn từ Hội An bằng xe riêng',
     'Tour Mỹ Sơn từ Hội An bằng xe riêng: tham quan thánh địa Mỹ Sơn, có đón tại khách sạn. Giá cố định theo xe 4 chỗ hoặc 7 chỗ. Nhắn tin để đặt tour hôm nay.',
     'Đi sớm để tới khu đền trước các đoàn khách và trước khi trời nóng; bạn về Hội An kịp giờ ăn trưa.'),
    ('01970000-0000-7000-8000-000000000506', 'ko', 'PUBLISHED', 'hoi-an-my-son-tour',
     '호이안 출발 미선 유적 투어',
     '호이안 미선 투어 단독 차량',
     '호이안 출발 미선 투어 단독 차량: 참파 왕국의 미선 유적, 호텔 픽업 포함. 4인승·7인승 차량당 고정 요금. 메시지로 예약하세요.',
     '단체 관광객과 더위를 피해 일찍 출발하며, 점심 전에 호이안으로 돌아옵니다.'),
    ('01970000-0000-7000-8000-000000000506', 'zh', 'PUBLISHED', 'hoi-an-my-son-tour',
     '会安出发美山圣地一日游',
     '会安 美山圣地 包车',
     '会安出发美山圣地包车：参观占婆王国遗址美山圣地，酒店接送。4座或7座车按车固定价格，不按人收费。发消息预订。',
     '早点出发，赶在旅游团和炎热之前抵达遗址；午饭前回到会安。'),
    ('01970000-0000-7000-8000-000000000506', 'ja', 'PUBLISHED', 'hoi-an-my-son-tour',
     'ホイアン発 ミーソン遺跡ツアー',
     'ホイアン ミーソン遺跡 専用車',
     'ホイアン発ミーソン遺跡ツアーを専用車で：チャンパのミーソン聖域、ホテル送迎付き。4人乗り・7人乗りの車1台ごとの固定料金。メッセージで予約。',
     '団体客や暑さより先に遺跡に着くよう早めに出発し、昼までにホイアンへ戻ります。'),
    ('01970000-0000-7000-8000-000000000506', 'fr', 'PUBLISHED', 'hoi-an-my-son-tour',
     'Excursion au sanctuaire de My Son depuis Hoi An',
     'Excursion My Son depuis Hoi An en voiture',
     'Excursion My Son depuis Hoi An en voiture privée : les ruines chames du sanctuaire de My Son, prise en charge à l''hôtel. Prix fixe par voiture. Écrivez-nous.',
     'Partez tôt pour arriver aux ruines avant les cars de touristes et la chaleur ; vous êtes de retour à Hoi An pour le déjeuner.'),
    -- Bà Nà Hills: tour Ẩn, bản dịch Đã đăng
    ('01970000-0000-7000-8000-000000000507', 'en', 'PUBLISHED', 'da-nang-ba-na-hills-tour',
     'Ba Na Hills Tour from Da Nang',
     'Ba Na Hills Tour from Da Nang by Car',
     'Ba Na Hills tour from Da Nang by private car, with hotel pickup. Fixed price per car in a 4- or 7-seat car. Tickets not included. Message us to book your trip.',
     'The cable car and park tickets are bought at the gate and are not included in the price.'),
    ('01970000-0000-7000-8000-000000000507', 'vi', 'PUBLISHED', 'da-nang-ba-na-hills-tour',
     'Tour Bà Nà Hills từ Đà Nẵng',
     'Tour Bà Nà Hills từ Đà Nẵng bằng xe riêng',
     'Tour Bà Nà Hills từ Đà Nẵng bằng xe riêng, có đón tại khách sạn. Giá cố định theo xe 4 chỗ hoặc 7 chỗ, chưa gồm vé vào cổng. Nhắn tin để đặt tour hôm nay.',
     'Vé cáp treo và vé vào khu du lịch mua tại cổng, không gồm trong giá.'),
    ('01970000-0000-7000-8000-000000000507', 'ko', 'PUBLISHED', 'da-nang-ba-na-hills-tour',
     '다낭 출발 바나힐 투어',
     '다낭 바나힐 투어 단독 차량',
     '다낭 출발 바나힐 투어 단독 차량, 호텔 픽업 포함. 4인승·7인승 차량당 고정 요금, 입장권 불포함. 메시지로 예약하세요.',
     '케이블카와 입장권은 입구에서 구매하며 요금에 포함되지 않습니다.'),
    ('01970000-0000-7000-8000-000000000507', 'zh', 'PUBLISHED', 'da-nang-ba-na-hills-tour',
     '岘港出发巴拿山一日游',
     '岘港 巴拿山 包车',
     '岘港出发巴拿山包车，酒店接送。4座或7座车按车固定价格，不按人收费，不含缆车和门票。发消息预订一日游。',
     '缆车和园区门票在入口购买，不含在价格内。'),
    ('01970000-0000-7000-8000-000000000507', 'ja', 'PUBLISHED', 'da-nang-ba-na-hills-tour',
     'ダナン発 バナヒルツアー',
     'ダナン バナヒル 専用車',
     'ダナン発バナヒルツアーを専用車で、ホテル送迎付き。4人乗り・7人乗りの車1台ごとの固定料金、入場券は含みません。メッセージで予約。',
     'ケーブルカーと入園券は入口で購入し、料金には含まれません。'),
    ('01970000-0000-7000-8000-000000000507', 'fr', 'PUBLISHED', 'da-nang-ba-na-hills-tour',
     'Excursion à Ba Na Hills depuis Da Nang',
     'Excursion Ba Na Hills depuis Da Nang',
     'Excursion à Ba Na Hills depuis Da Nang en voiture privée, prise en charge à l''hôtel. Prix fixe par voiture, 4 ou 7 places, billets non inclus. Écrivez-nous.',
     'Le téléphérique et les billets du parc s''achètent à l''entrée et ne sont pas inclus dans le prix.'),
    -- Ngũ Hành Sơn: không đoạn giới thiệu
    ('01970000-0000-7000-8000-000000000508', 'en', 'PUBLISHED', 'da-nang-marble-mountains-tour',
     'Marble Mountains Tour from Da Nang',
     'Marble Mountains Tour from Da Nang by Car',
     'Marble Mountains tour from Da Nang by private car: explore the caves and pagodas with hotel pickup. Fixed price per car. Message us to book your day trip.',
     NULL),
    ('01970000-0000-7000-8000-000000000508', 'vi', 'PUBLISHED', 'da-nang-marble-mountains-tour',
     'Tour Ngũ Hành Sơn từ Đà Nẵng',
     'Tour Ngũ Hành Sơn từ Đà Nẵng, xe riêng',
     'Tour Ngũ Hành Sơn từ Đà Nẵng bằng xe riêng: tham quan hang động và chùa trên núi, có đón tại khách sạn. Giá cố định theo xe. Nhắn tin để đặt tour hôm nay.',
     NULL),
    ('01970000-0000-7000-8000-000000000508', 'ko', 'PUBLISHED', 'da-nang-marble-mountains-tour',
     '다낭 출발 오행산 투어',
     '다낭 오행산 투어 단독 차량',
     '다낭 출발 오행산 투어 단독 차량: 동굴과 사원 탐방, 호텔 픽업 포함. 차량당 고정 요금. 메시지로 예약하세요.',
     NULL),
    ('01970000-0000-7000-8000-000000000508', 'zh', 'PUBLISHED', 'da-nang-marble-mountains-tour',
     '岘港出发五行山一日游',
     '岘港 五行山 一日游',
     '岘港出发五行山一日游包车：探访山中洞穴和寺庙，酒店接送。按车固定价格，不按人收费。发消息预订一日游。',
     NULL),
    ('01970000-0000-7000-8000-000000000508', 'ja', 'PUBLISHED', 'da-nang-marble-mountains-tour',
     'ダナン発 五行山ツアー',
     'ダナン 五行山ツアー 専用車',
     'ダナン発五行山ツアーを専用車で：洞窟と寺院を巡り、ホテル送迎付き。人数ではなく車1台ごとの固定料金。メッセージで予約。',
     NULL),
    ('01970000-0000-7000-8000-000000000508', 'fr', 'PUBLISHED', 'da-nang-marble-mountains-tour',
     'Excursion aux Montagnes de Marbre depuis Da Nang',
     'Montagnes de Marbre depuis Da Nang',
     'Excursion aux Montagnes de Marbre depuis Da Nang en voiture privée : grottes et pagodes, prise en charge à l''hôtel. Prix fixe par voiture. Écrivez-nous.',
     NULL)
) AS seed (tour_id, locale, status, slug, name, seo_title, seo_description, intro)
JOIN (VALUES
    ('en',
     ARRAY['Private car and driver', 'Fuel, tolls and parking', 'Bottled water'],
     ARRAY['Entrance tickets and a tour guide', 'Meals']),
    ('vi',
     ARRAY['Xe riêng và tài xế', 'Xăng, phí cầu đường và đỗ xe', 'Nước uống đóng chai'],
     ARRAY['Vé tham quan và hướng dẫn viên', 'Bữa ăn']),
    ('ko',
     ARRAY['단독 차량과 기사', '연료비, 통행료, 주차비', '생수'],
     ARRAY['입장료와 가이드', '식사']),
    ('zh',
     ARRAY['专车和司机', '油费、过路费和停车费', '瓶装水'],
     ARRAY['景点门票和导游', '餐费']),
    ('ja',
     ARRAY['専用車とドライバー', '燃料費・通行料・駐車料金', 'ミネラルウォーター'],
     ARRAY['入場料とガイド', '食事']),
    ('fr',
     ARRAY['Voiture privée et chauffeur', 'Carburant, péages et parking', 'Bouteilles d''eau'],
     ARRAY['Billets d''entrée et guide', 'Repas'])
) AS lists (locale, included, excluded) ON lists.locale = seed.locale
WHERE seed.tour_id IN (SELECT id FROM seed_new_tours)
ON CONFLICT DO NOTHING;

-- ---------------------------------------------------------------------
-- 6. Lịch trình: dòng Địa điểm và dòng chữ tự do, giờ treo tường ở Việt Nam
-- ---------------------------------------------------------------------
CREATE TEMP TABLE seed_tour_items (
    id          UUID PRIMARY KEY,
    tour_id     UUID NOT NULL,
    position    INTEGER NOT NULL,
    time_of_day TIME(0) NOT NULL,
    place_id    UUID NULL,     -- dòng PLACE
    text_key    VARCHAR(8) NULL -- dòng TEXT: pickup, lunch, return
) ON COMMIT DROP;

INSERT INTO seed_tour_items (id, tour_id, position, time_of_day, place_id, text_key)
VALUES
    -- Huế City Tour – 3 điểm
    ('01970000-0000-7000-8000-000000000701', '01970000-0000-7000-8000-000000000501', 1, '08:00', NULL, 'pickup'),
    ('01970000-0000-7000-8000-000000000702', '01970000-0000-7000-8000-000000000501', 2, '08:30', '01970000-0000-7000-8000-000000000401', NULL),
    ('01970000-0000-7000-8000-000000000703', '01970000-0000-7000-8000-000000000501', 3, '10:30', '01970000-0000-7000-8000-000000000402', NULL),
    ('01970000-0000-7000-8000-000000000704', '01970000-0000-7000-8000-000000000501', 4, '12:00', NULL, 'lunch'),
    ('01970000-0000-7000-8000-000000000705', '01970000-0000-7000-8000-000000000501', 5, '13:30', '01970000-0000-7000-8000-000000000403', NULL),
    ('01970000-0000-7000-8000-000000000706', '01970000-0000-7000-8000-000000000501', 6, '16:00', NULL, 'return'),
    -- Huế City Tour – 4 điểm
    ('01970000-0000-7000-8000-000000000707', '01970000-0000-7000-8000-000000000502', 1, '08:00', NULL, 'pickup'),
    ('01970000-0000-7000-8000-000000000708', '01970000-0000-7000-8000-000000000502', 2, '08:30', '01970000-0000-7000-8000-000000000401', NULL),
    ('01970000-0000-7000-8000-000000000709', '01970000-0000-7000-8000-000000000502', 3, '10:30', '01970000-0000-7000-8000-000000000402', NULL),
    ('01970000-0000-7000-8000-000000000710', '01970000-0000-7000-8000-000000000502', 4, '12:00', NULL, 'lunch'),
    ('01970000-0000-7000-8000-000000000711', '01970000-0000-7000-8000-000000000502', 5, '13:30', '01970000-0000-7000-8000-000000000403', NULL),
    ('01970000-0000-7000-8000-000000000712', '01970000-0000-7000-8000-000000000502', 6, '15:00', '01970000-0000-7000-8000-000000000404', NULL),
    ('01970000-0000-7000-8000-000000000713', '01970000-0000-7000-8000-000000000502', 7, '17:00', NULL, 'return'),
    -- Huế City Tour – 5 điểm
    ('01970000-0000-7000-8000-000000000714', '01970000-0000-7000-8000-000000000503', 1, '07:30', NULL, 'pickup'),
    ('01970000-0000-7000-8000-000000000715', '01970000-0000-7000-8000-000000000503', 2, '08:00', '01970000-0000-7000-8000-000000000401', NULL),
    ('01970000-0000-7000-8000-000000000716', '01970000-0000-7000-8000-000000000503', 3, '10:00', '01970000-0000-7000-8000-000000000402', NULL),
    ('01970000-0000-7000-8000-000000000717', '01970000-0000-7000-8000-000000000503', 4, '11:30', NULL, 'lunch'),
    ('01970000-0000-7000-8000-000000000718', '01970000-0000-7000-8000-000000000503', 5, '13:00', '01970000-0000-7000-8000-000000000403', NULL),
    ('01970000-0000-7000-8000-000000000719', '01970000-0000-7000-8000-000000000503', 6, '14:15', '01970000-0000-7000-8000-000000000404', NULL),
    ('01970000-0000-7000-8000-000000000720', '01970000-0000-7000-8000-000000000503', 7, '15:30', '01970000-0000-7000-8000-000000000405', NULL),
    ('01970000-0000-7000-8000-000000000721', '01970000-0000-7000-8000-000000000503', 8, '17:30', NULL, 'return'),
    -- Tour DMZ từ Huế
    ('01970000-0000-7000-8000-000000000722', '01970000-0000-7000-8000-000000000504', 1, '07:00', NULL, 'pickup'),
    ('01970000-0000-7000-8000-000000000723', '01970000-0000-7000-8000-000000000504', 2, '09:00', '01970000-0000-7000-8000-000000000406', NULL),
    ('01970000-0000-7000-8000-000000000724', '01970000-0000-7000-8000-000000000504', 3, '10:30', '01970000-0000-7000-8000-000000000407', NULL),
    ('01970000-0000-7000-8000-000000000725', '01970000-0000-7000-8000-000000000504', 4, '12:30', NULL, 'lunch'),
    ('01970000-0000-7000-8000-000000000726', '01970000-0000-7000-8000-000000000504', 5, '17:00', NULL, 'return'),
    -- Tour căn cứ Khe Sanh từ Huế
    ('01970000-0000-7000-8000-000000000727', '01970000-0000-7000-8000-000000000505', 1, '07:00', NULL, 'pickup'),
    ('01970000-0000-7000-8000-000000000728', '01970000-0000-7000-8000-000000000505', 2, '09:00', '01970000-0000-7000-8000-000000000406', NULL),
    ('01970000-0000-7000-8000-000000000729', '01970000-0000-7000-8000-000000000505', 3, '10:30', '01970000-0000-7000-8000-000000000407', NULL),
    ('01970000-0000-7000-8000-000000000730', '01970000-0000-7000-8000-000000000505', 4, '12:30', NULL, 'lunch'),
    ('01970000-0000-7000-8000-000000000731', '01970000-0000-7000-8000-000000000505', 5, '14:30', '01970000-0000-7000-8000-000000000408', NULL),
    ('01970000-0000-7000-8000-000000000732', '01970000-0000-7000-8000-000000000505', 6, '19:00', NULL, 'return'),
    -- Thánh địa Mỹ Sơn: nửa ngày, không ăn trưa
    ('01970000-0000-7000-8000-000000000733', '01970000-0000-7000-8000-000000000506', 1, '07:30', NULL, 'pickup'),
    ('01970000-0000-7000-8000-000000000734', '01970000-0000-7000-8000-000000000506', 2, '08:30', '01970000-0000-7000-8000-000000000409', NULL),
    ('01970000-0000-7000-8000-000000000735', '01970000-0000-7000-8000-000000000506', 3, '12:30', NULL, 'return'),
    -- Bà Nà Hills
    ('01970000-0000-7000-8000-000000000736', '01970000-0000-7000-8000-000000000507', 1, '08:00', NULL, 'pickup'),
    ('01970000-0000-7000-8000-000000000737', '01970000-0000-7000-8000-000000000507', 2, '09:00', '01970000-0000-7000-8000-000000000410', NULL),
    ('01970000-0000-7000-8000-000000000738', '01970000-0000-7000-8000-000000000507', 3, '12:00', NULL, 'lunch'),
    ('01970000-0000-7000-8000-000000000739', '01970000-0000-7000-8000-000000000507', 4, '17:00', NULL, 'return'),
    -- Ngũ Hành Sơn: nửa ngày, dùng lại địa điểm của seed tuyến
    ('01970000-0000-7000-8000-000000000740', '01970000-0000-7000-8000-000000000508', 1, '08:00', NULL, 'pickup'),
    ('01970000-0000-7000-8000-000000000741', '01970000-0000-7000-8000-000000000508', 2, '08:30', '01970000-0000-7000-8000-000000000107', NULL),
    ('01970000-0000-7000-8000-000000000742', '01970000-0000-7000-8000-000000000508', 3, '12:00', NULL, 'return');

INSERT INTO app.tour_itinerary_items (id, tour_id, position, kind, time_of_day, place_id)
SELECT item.id, item.tour_id, item.position,
       CASE WHEN item.place_id IS NULL THEN 'TEXT' ELSE 'PLACE' END,
       item.time_of_day, item.place_id
FROM seed_tour_items item
WHERE item.tour_id IN (SELECT id FROM seed_new_tours)
  AND (item.place_id IS NULL OR EXISTS (SELECT 1 FROM app.places p WHERE p.id = item.place_id));
-- Không ON CONFLICT: tour_itinerary_items_tour_position_unique là DEFERRABLE, không làm đích được;
-- dòng chỉ được thêm cho tour vừa tạo, nên không trùng.

-- Chữ của dòng tự do ở cả 6 ngôn ngữ, nên mọi bản Đã đăng có chữ của mọi dòng TEXT (AC16).
INSERT INTO app.tour_itinerary_texts (item_id, item_kind, locale, text)
SELECT item.id, 'TEXT', texts.locale, texts.text
FROM seed_tour_items item
JOIN (VALUES
    ('pickup', 'en', 'Hotel pickup'),
    ('pickup', 'vi', 'Đón tại khách sạn'),
    ('pickup', 'ko', '호텔 픽업'),
    ('pickup', 'zh', '酒店接客'),
    ('pickup', 'ja', 'ホテルでお迎え'),
    ('pickup', 'fr', 'Prise en charge à l''hôtel'),
    ('lunch',  'en', 'Lunch'),
    ('lunch',  'vi', 'Ăn trưa'),
    ('lunch',  'ko', '점심 식사'),
    ('lunch',  'zh', '午餐'),
    ('lunch',  'ja', '昼食'),
    ('lunch',  'fr', 'Déjeuner'),
    ('return', 'en', 'Back at your hotel'),
    ('return', 'vi', 'Về khách sạn'),
    ('return', 'ko', '호텔 도착'),
    ('return', 'zh', '返回酒店'),
    ('return', 'ja', 'ホテルに到着'),
    ('return', 'fr', 'Retour à l''hôtel')
) AS texts (text_key, locale, text) ON texts.text_key = item.text_key
WHERE item.tour_id IN (SELECT id FROM seed_new_tours)
ON CONFLICT DO NOTHING;

-- ---------------------------------------------------------------------
-- 7. Gói thuê theo giờ, khi chưa ai lưu bảng gói
-- ---------------------------------------------------------------------
CREATE TEMP TABLE seed_new_packages (id UUID PRIMARY KEY) ON COMMIT DROP;

INSERT INTO seed_new_packages (id)
SELECT seed.id
FROM (VALUES
    ('01970000-0000-7000-8000-000000000801'::uuid),  -- 4 giờ, 50 km
    ('01970000-0000-7000-8000-000000000802')         -- 8 giờ, 100 km
) AS seed (id)
WHERE EXISTS (SELECT 1 FROM app.hourly_package_set s WHERE s.id = 1 AND s.version = 0)
  AND NOT EXISTS (SELECT 1 FROM app.hourly_packages);

INSERT INTO app.hourly_packages (id, position, hours, km_limit, created_by, updated_by)
SELECT seed.id, seed.position, seed.hours, seed.km_limit, 'seed-dev', 'seed-dev'
FROM (VALUES
    ('01970000-0000-7000-8000-000000000801'::uuid, 1, 4, 50),
    ('01970000-0000-7000-8000-000000000802', 2, 8, 100)
) AS seed (id, position, hours, km_limit)
WHERE seed.id IN (SELECT id FROM seed_new_packages);

INSERT INTO app.hourly_package_prices (package_id, vehicle_type, price_vnd, extra_hour_vnd,
                                       extra_km_vnd)
SELECT seed.package_id, seed.vehicle_type, seed.price_vnd, seed.extra_hour_vnd, seed.extra_km_vnd
FROM (VALUES
    ('01970000-0000-7000-8000-000000000801'::uuid, 'seat-4', 800000, 150000, 8000),
    ('01970000-0000-7000-8000-000000000801', 'seat-7', 1000000, 200000, 10000),
    -- 8 giờ, 100 km: chỉ giá 4 chỗ, không giá vượt
    ('01970000-0000-7000-8000-000000000802', 'seat-4', 1300000, NULL, NULL)
) AS seed (package_id, vehicle_type, price_vnd, extra_hour_vnd, extra_km_vnd)
WHERE seed.package_id IN (SELECT id FROM seed_new_packages);
