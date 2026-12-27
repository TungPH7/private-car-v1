-- =====================================================================
-- R__seed_dev_faq.sql
-- Hai câu FAQ thử của Development (AC31 của PCAR-152; PCAR-167), để kiểm AC9: một câu đang tắt, đủ
-- 6 ngôn ngữ, không hiện ở đâu; và một câu đang bật chỉ có tiếng Anh, chỉ hiện ở /en/faq.
--
-- Chỉ chạy khi Flyway có location classpath:db/seed/dev, mà chỉ application-dev.yml thêm. Staging và
-- Production chỉ có 9 câu bản nháp của V27.
--
-- Repeatable: Flyway chạy lại khi nội dung file đổi. Id cố định. Câu đã có thì giữ nguyên, cả bản
-- dịch QA đã sửa hay xóa: bản dịch chỉ được tạo cùng lúc với câu của nó. Câu bị xóa thì được tạo lại.
-- Vị trí là cuối nhóm, vì faq_items_group_position_unique là DEFERRABLE nên không làm đích của
-- ON CONFLICT được. version = 0 (NFR13).
--
-- Câu trả lời theo bảng "Điều kiện kinh doanh" của SPEC, như bản nháp.
--
-- Tiền điều kiện: V25 (app.faq_items, app.faq_translations), V22 (app.locales).
-- =====================================================================

WITH new_items AS (
    INSERT INTO app.faq_items (id, group_code, position, is_visible, created_by, updated_by)
    SELECT seed.id, seed.group_code,
           (SELECT coalesce(max(i.position), 0) + 1
            FROM app.faq_items i
            WHERE i.group_code = seed.group_code),
           seed.is_visible, 'seed-dev', 'seed-dev'
    FROM (VALUES
        ('01970000-0000-7000-8000-000000001101'::uuid, 'prices',  false),  -- đang tắt
        ('01970000-0000-7000-8000-000000001102',       'changes', true)    -- chỉ có tiếng Anh
    ) AS seed (id, group_code, is_visible)
    ON CONFLICT (id) DO NOTHING
    RETURNING id
)
INSERT INTO app.faq_translations (item_id, locale, question, answer)
SELECT seed.item_id, seed.locale, seed.question, seed.answer
FROM (VALUES
    ('01970000-0000-7000-8000-000000001101'::uuid, 'en', 'Do I need to pay a deposit?',
     'No, there is no deposit. You pay your driver after the trip, in cash, in VND or USD.'),
    ('01970000-0000-7000-8000-000000001101', 'vi', 'Tôi có phải đặt cọc không?',
     'Không, bạn không đặt cọc. Bạn trả tiền mặt cho tài xế sau chuyến đi, bằng VND hoặc USD.'),
    ('01970000-0000-7000-8000-000000001101', 'ko', '예약금을 내야 하나요?',
     '아니요, 예약금은 없습니다. 요금은 이용 후 기사에게 VND 또는 USD 현금으로 내시면 됩니다.'),
    ('01970000-0000-7000-8000-000000001101', 'zh', '需要付定金吗？',
     '不需要，预订无需定金。行程结束后，您用越南盾或美元现金付给司机。'),
    ('01970000-0000-7000-8000-000000001101', 'ja', 'デポジットは必要ですか？',
     'いいえ、デポジットは不要です。お支払いはご利用後に、ドライバーへ現金（VNDまたはUSD）でお願いします。'),
    ('01970000-0000-7000-8000-000000001101', 'fr', 'Faut-il verser un acompte ?',
     'Non, nous ne demandons aucun acompte. Vous payez votre chauffeur après le trajet, en espèces, en VND ou en USD.'),
    ('01970000-0000-7000-8000-000000001102', 'en', 'Can I change the pickup time?',
     'Yes, you can change the pickup time for free up to 24 hours before pickup, if a car and a driver are free at the new time. See our [cancellation policy](/cancellation-policy).')
) AS seed (item_id, locale, question, answer)
WHERE seed.item_id IN (SELECT id FROM new_items);
