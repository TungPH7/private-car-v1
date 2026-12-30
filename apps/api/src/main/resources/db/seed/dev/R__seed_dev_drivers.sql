-- =====================================================================
-- R__seed_dev_drivers.sql
-- Ba tài xế mẫu của Development (AC21, NFR14 của PCAR-154; PCAR-187): Demo An, Demo Bình, Demo Chi.
-- Không ai trong số này là người thật, và mỗi lời giới thiệu tự nói đây là hồ sơ thử.
--
-- Chỉ chạy khi Flyway có location classpath:db/seed/dev, mà chỉ application-dev.yml thêm. Staging và
-- Production không có tài xế nào cho tới khi bạn nhập trên admin.
--
-- Repeatable: Flyway chạy lại khi nội dung file đổi. Id cố định. Tài xế đã có thì giữ nguyên, dù đã
-- lưu trên admin hay chưa: chữ chỉ được tạo cùng lúc với tài xế của nó, nên chữ đã xóa không trở lại.
-- Vị trí là cuối danh sách, vì drivers_position_unique là DEFERRABLE nên không làm đích của
-- ON CONFLICT được. version = 0: chưa ai lưu trên admin.
--
-- Tài xế vào DB khi đang ẩn và chưa có ảnh. DevSeedDriverPhotos nén ảnh ở driver-photos/ cạnh file
-- này, gắn vào và bật hiện lúc api khởi động: SQL không nén ảnh được.
--
-- Demo Chi chỉ có lời giới thiệu ở en, vi và fr, còn câu nổi bật có đủ 6 ngôn ngữ, để kiểm AC7: ở
-- ko, zh và ja chỉ lời giới thiệu là bản tiếng Anh.
--
-- Tiền điều kiện: V28 (app.drivers, app.driver_translations), V22 (app.locales).
-- =====================================================================

WITH new_drivers AS (
    INSERT INTO app.drivers (id, first_name, driving_since, home_place, languages, consented_on,
                             position, created_by, updated_by)
    SELECT seed.id, seed.first_name, seed.driving_since, seed.home_place, seed.languages::text[],
           DATE '2026-12-01',
           (SELECT coalesce(max(d.position), 0) FROM app.drivers d) + seed.place,
           'seed-dev', 'seed-dev'
    FROM (VALUES
        ('01970000-0000-7000-8000-000000001301'::uuid, 1, 'Demo An',   2012, 'hue',     '{en,vi}'),
        ('01970000-0000-7000-8000-000000001302',       2, 'Demo Bình', 2016, 'da-nang', '{en,vi,ko}'),
        ('01970000-0000-7000-8000-000000001303',       3, 'Demo Chi',  2019, 'hoi-an',  '{en,fr}')
    ) AS seed (id, place, first_name, driving_since, home_place, languages)
    ON CONFLICT (id) DO NOTHING
    RETURNING id
)
INSERT INTO app.driver_translations (driver_id, locale, highlight, introduction)
SELECT seed.driver_id, seed.locale, seed.highlight, seed.introduction || E'\n' || sample.note
FROM (VALUES
    ('01970000-0000-7000-8000-000000001301'::uuid, 'en',
     'I grew up on the road to the Hai Van Pass. Ask me where to stop for the best view.',
     'I live in Hue and know this coast in every season. I like early starts, quiet roads and a coffee stop by the lagoon.'),
    ('01970000-0000-7000-8000-000000001301', 'vi',
     'Tôi lớn lên bên con đường lên đèo Hải Vân. Hãy hỏi tôi chỗ dừng ngắm cảnh đẹp nhất.',
     'Tôi sống ở Huế và quen cung đường biển này trong mọi mùa. Tôi thích đi sớm, đường vắng và ghé uống cà phê bên đầm.'),
    ('01970000-0000-7000-8000-000000001301', 'ko',
     '저는 하이반 고개로 가는 길에서 자랐습니다. 경치가 가장 좋은 곳을 물어보세요.',
     '후에에 살며 이 해안 길을 사계절 내내 다닙니다. 이른 출발과 한적한 길, 석호 옆에서 마시는 커피를 좋아합니다.'),
    ('01970000-0000-7000-8000-000000001301', 'zh',
     '我在通往海云岭的路边长大。想看最美的风景，问我在哪里停车。',
     '我住在顺化，熟悉这条海岸公路的四季。我喜欢清早出发、安静的道路，还有在潟湖边喝杯咖啡。'),
    ('01970000-0000-7000-8000-000000001301', 'ja',
     'ハイヴァン峠へ続く道のそばで育ちました。眺めの良い場所はお任せください。',
     'フエに住み、この海岸沿いの道を一年中走っています。早朝の出発、静かな道、ラグーンのそばで飲むコーヒーが好きです。'),
    ('01970000-0000-7000-8000-000000001301', 'fr',
     'J''ai grandi sur la route du col de Hai Van. Demandez-moi où s''arrêter pour la plus belle vue.',
     'J''habite à Hué et je connais cette côte en toute saison. J''aime partir tôt, rouler au calme et m''arrêter prendre un café au bord de la lagune.'),

    ('01970000-0000-7000-8000-000000001302', 'en',
     'Traveling with children? Tell me, and we stop as often as you like.',
     'I live in Da Nang, close to the airport, and I meet many families there. I am learning Korean from my guests, one word at a time.'),
    ('01970000-0000-7000-8000-000000001302', 'vi',
     'Bạn đi cùng trẻ nhỏ? Cứ nói với tôi, mình dừng bao nhiêu lần cũng được.',
     'Tôi sống ở Đà Nẵng, gần sân bay, và hay đón các gia đình ở đó. Tôi học tiếng Hàn từ khách của mình, mỗi lần một từ.'),
    ('01970000-0000-7000-8000-000000001302', 'ko',
     '아이와 함께 여행하시나요? 말씀만 하시면 원하시는 만큼 쉬어 갑니다.',
     '다낭 공항 근처에 살고 있어 가족 손님을 자주 모십니다. 손님들에게 한국어를 한 단어씩 배우고 있습니다.'),
    ('01970000-0000-7000-8000-000000001302', 'zh',
     '带孩子出行？告诉我一声，想停几次就停几次。',
     '我住在岘港，离机场很近，常在那里接家庭客人。我正跟着客人一个词一个词地学韩语。'),
    ('01970000-0000-7000-8000-000000001302', 'ja',
     'お子さま連れですか？声をかけていただければ、何度でも休憩します。',
     'ダナンの空港の近くに住み、ご家族のお客さまをよくお迎えします。韓国語はお客さまから一語ずつ教わっています。'),
    ('01970000-0000-7000-8000-000000001302', 'fr',
     'Vous voyagez avec des enfants ? Dites-le-moi, on s''arrête aussi souvent que vous voulez.',
     'J''habite à Da Nang, près de l''aéroport, où j''accueille beaucoup de familles. J''apprends le coréen avec mes clients, un mot à la fois.'),

    ('01970000-0000-7000-8000-000000001303', 'en',
     'I know the lanes of Hoi An where the lanterns are made.',
     'I live in Hoi An and drive to My Son most weeks. I learned French at school and I am happy to use it on the road.'),
    ('01970000-0000-7000-8000-000000001303', 'vi',
     'Tôi biết những con hẻm ở Hội An, nơi người ta làm đèn lồng.',
     'Tôi sống ở Hội An và gần như tuần nào cũng chạy đi Mỹ Sơn. Tôi học tiếng Pháp ở trường và rất vui khi được nói trên đường đi.'),
    ('01970000-0000-7000-8000-000000001303', 'ko',
     '등불을 만드는 호이안의 골목길을 잘 압니다.', NULL),
    ('01970000-0000-7000-8000-000000001303', 'zh',
     '我知道会安那些制作灯笼的小巷。', NULL),
    ('01970000-0000-7000-8000-000000001303', 'ja',
     'ランタンを作るホイアンの路地をよく知っています。', NULL),
    ('01970000-0000-7000-8000-000000001303', 'fr',
     'Je connais les ruelles de Hoi An où l''on fabrique les lanternes.',
     'J''habite à Hoi An et je vais à My Son presque chaque semaine. J''ai appris le français à l''école et j''aime le parler sur la route.')
) AS seed (driver_id, locale, highlight, introduction)
JOIN (VALUES
    ('en', 'This is a sample profile for testing, not a real driver.'),
    ('vi', 'Đây là hồ sơ thử, không phải tài xế thật.'),
    ('ko', '테스트용 예시 프로필이며 실제 기사가 아닙니다.'),
    ('zh', '这是测试用的示例资料，并非真实司机。'),
    ('ja', 'これはテスト用の見本で、実在のドライバーではありません。'),
    ('fr', 'Ceci est un profil d''essai, pas un vrai chauffeur.')
) AS sample (locale, note) ON sample.locale = seed.locale
WHERE seed.driver_id IN (SELECT id FROM new_drivers);
