-- =====================================================================
-- V29__add_drivers_section_to_privacy_policy.sql
-- Mục về tài xế ở cuối trang Privacy policy, 6 ngôn ngữ (Epic PCAR-154, PCAR-189; AC10 của
-- docs/specs/PCAR-154/spec.md, khối USR-INFO05.5 của design.md).
--
-- Chỉ sửa khi trang còn version = 0, tức chưa ai lưu trên admin (V25; NFR13 của PCAR-152). Trang đã
-- lưu thì không đổi gì, chủ nhà xe tự dán mục này. Không tăng version và không đổi
-- content_updated_at, là ngày "Last updated" của trang.
--
-- FOR UPDATE: bản api trước còn chạy cạnh bản mới. Một lần lưu trên admin đang giữ dòng của trang
-- thì migration chờ nó xong, thấy version đã tăng, và không sửa gì.
--
-- en và vi nguyên văn từ USR-INFO05.5; ko, zh, ja, fr do AI dịch từ en.
--
-- Tiền điều kiện: V25 (app.info_pages, app.info_page_translations), V26 (bản nháp của trang).
-- =====================================================================

WITH page AS (
    SELECT code
    FROM app.info_pages
    WHERE code = 'privacy-policy' AND version = 0
    FOR UPDATE
),
section (locale, heading, paragraph) AS (
    VALUES
    ('en', 'Our drivers',
     'We show a driver''s first name, photo, languages, years of driving, where they live and their introduction on this website only when the driver has agreed. A driver can ask us to remove them at any time.'),
    ('vi', 'Tài xế của chúng tôi',
     'Web chỉ hiện tên gọi, ảnh, ngôn ngữ nói được, số năm lái, nơi sống và lời giới thiệu của một tài xế khi người đó đã đồng ý. Tài xế có thể yêu cầu gỡ bất cứ lúc nào.'),
    ('ko', '저희 기사',
     '기사의 이름, 사진, 구사 언어, 운전 경력, 거주지, 소개 글은 기사 본인이 동의한 경우에만 이 웹사이트에 공개합니다. 기사는 언제든지 본인 정보의 삭제를 요청할 수 있습니다.'),
    ('zh', '我们的司机',
     '只有在司机本人同意后，我们才会在本网站上显示其名字、照片、会说的语言、驾龄、居住地和个人介绍。司机可以随时要求我们移除这些信息。'),
    ('ja', 'ドライバーについて',
     'ドライバーの名前、写真、話せる言語、運転歴、居住地、紹介文は、本人が同意した場合にのみ本サイトに掲載します。ドライバーは、いつでも掲載の削除を依頼できます。'),
    ('fr', 'Nos chauffeurs',
     'Nous n''affichons le prénom, la photo, les langues parlées, les années de conduite, le lieu de résidence et la présentation d''un chauffeur sur ce site que si celui-ci a donné son accord. Un chauffeur peut nous demander à tout moment de retirer ces informations.')
)
UPDATE app.info_page_translations t
SET body = t.body || E'\n\n## ' || s.heading || E'\n\n' || s.paragraph
FROM page p
CROSS JOIN section s
WHERE t.page_code = p.code AND t.locale = s.locale;

INSERT INTO app._app_migration_log (migration_name, notes)
VALUES (
    'V29__add_drivers_section_to_privacy_policy',
    'Added the section about the drivers to the end of the privacy-policy page in 6 locales, only ' ||
    'when the page was still at version 0 (never saved in the admin); version and ' ||
    'content_updated_at stay.'
);
