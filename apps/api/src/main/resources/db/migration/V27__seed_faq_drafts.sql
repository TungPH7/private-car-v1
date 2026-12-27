-- =====================================================================
-- V27__seed_faq_drafts.sql
-- Bản nháp 9 câu hỏi thường gặp ở 6 ngôn ngữ (Epic PCAR-152, PCAR-167; AC31, mục Dữ liệu và mục SEO
-- của USR-INFO04 trong docs/specs/PCAR-152/spec.md, mục "Bản nháp nội dung" của plan.md).
--
-- Chạy ở mọi môi trường, một lần. Chủ nhà xe sửa trên admin trước ngày ra mắt. version = 0: chưa ai
-- lưu, nên migration sau còn được sửa bản nháp (NFR13). Id cố định để migration sau tìm đúng câu,
-- kể cả khi thứ tự đã đổi.
--
-- 9 câu hỏi là của bản vẽ USR-INFO04. Câu trả lời là Markdown rút gọn của plan, một đoạn: câu đầu
-- trả lời thẳng và nhắc lại điều được hỏi, cả câu 40–60 từ ở en, vi, fr. Link là [chữ](/đường-dẫn),
-- web thêm ngôn ngữ của trang. ko, zh, ja, fr do AI dịch từ en.
--
-- Mọi con số là của bảng "Điều kiện kinh doanh" của SPEC, và chữ giống các trang của V26. Câu trả
-- lời không nêu tên app chat: kênh nào hiện là do admin bật, và Staging, Production chưa có kênh.
--
-- Tiền điều kiện: V25 (app.faq_items, app.faq_translations), V22 (app.locales).
-- =====================================================================

INSERT INTO app.faq_items (id, group_code, position, is_visible) VALUES
    ('01970000-0000-7000-8000-000000001001', 'booking', 1, true),
    ('01970000-0000-7000-8000-000000001002', 'booking', 2, true),
    ('01970000-0000-7000-8000-000000001003', 'booking', 3, true),
    ('01970000-0000-7000-8000-000000001004', 'prices',  1, true),
    ('01970000-0000-7000-8000-000000001005', 'prices',  2, true),
    ('01970000-0000-7000-8000-000000001006', 'prices',  3, true),
    ('01970000-0000-7000-8000-000000001007', 'airport', 1, true),
    ('01970000-0000-7000-8000-000000001008', 'airport', 2, true),
    ('01970000-0000-7000-8000-000000001009', 'changes', 1, true);

-- ---------------------------------------------------------------------
-- 1. Đặt xe (booking)
-- ---------------------------------------------------------------------
INSERT INTO app.faq_translations (item_id, locale, question, answer) VALUES
('01970000-0000-7000-8000-000000001001', 'en', 'How do I book a car?',
$md$To book a car, send us one message on the chat app you already use. Tell us the date, the pickup place, where you want to go and the number of passengers. We reply with one price for the whole car, and your booking is confirmed when you say yes. See [how booking works](/how-booking-works).$md$),
('01970000-0000-7000-8000-000000001001', 'vi', 'Tôi đặt xe thế nào?',
$md$Để đặt xe, bạn chỉ cần nhắn một tin trên ứng dụng chat đang dùng. Cho chúng tôi biết ngày đi, nơi đón, nơi đến và số khách. Chúng tôi trả lời một giá cho cả xe, và chuyến được xác nhận khi bạn đồng ý. Xem [cách đặt xe](/how-booking-works).$md$),
('01970000-0000-7000-8000-000000001001', 'ko', '차량은 어떻게 예약하나요?',
$md$차량을 예약하려면 쓰시는 채팅 앱으로 메시지 한 통만 보내 주세요. 날짜, 픽업 장소, 목적지, 인원을 알려 주시면 차량 한 대의 요금을 알려 드립니다. 고객님이 동의하시면 예약이 확정됩니다. [예약 방법](/how-booking-works)을 확인해 주세요.$md$),
('01970000-0000-7000-8000-000000001001', 'zh', '如何预订车辆？',
$md$要预订车辆，只需在您常用的聊天应用中给我们发一条消息，写明日期、上车地点、目的地和乘客人数。我们会回复整辆车的价格，您同意后预订即确认。请看[预订流程](/how-booking-works)。$md$),
('01970000-0000-7000-8000-000000001001', 'ja', '車はどのように予約しますか？',
$md$車のご予約は、お使いのチャットアプリでメッセージを1通お送りいただくだけです。日付、お迎え場所、目的地、人数をお知らせください。1台分の料金をお返事し、ご了承いただいた時点で予約が確定します。[予約の流れ](/how-booking-works)もご覧ください。$md$),
('01970000-0000-7000-8000-000000001001', 'fr', 'Comment réserver une voiture ?',
$md$Pour réserver une voiture, envoyez-nous un message sur l'appli de messagerie que vous utilisez. Indiquez la date, le lieu de prise en charge, la destination et le nombre de passagers. Nous répondons avec un seul prix pour toute la voiture, et la réservation est confirmée dès que vous dites oui. Voyez [comment réserver](/how-booking-works).$md$),

('01970000-0000-7000-8000-000000001002', 'en', 'How far ahead should I book?',
$md$We suggest booking your car 1–2 days ahead. That gives us time to find the right car and driver for your trip. If your plans are not fixed yet, send us what you know: the day and the route are enough to start. For a trip today, ask us if a car is still free.$md$),
('01970000-0000-7000-8000-000000001002', 'vi', 'Nên đặt xe trước bao lâu?',
$md$Bạn nên đặt xe trước 1–2 ngày, để chúng tôi kịp tìm đúng xe và tài xế cho chuyến đi. Nếu lịch chưa chốt, cứ gửi những gì bạn đã biết: ngày đi và tuyến đường là đủ để bắt đầu. Cần đi ngay hôm nay thì hỏi chúng tôi, vẫn đặt được nếu còn xe.$md$),
('01970000-0000-7000-8000-000000001002', 'ko', '얼마나 미리 예약해야 하나요?',
$md$차량은 1–2일 전에 예약하시는 것이 좋습니다. 그래야 일정에 맞는 차량과 기사를 찾을 시간이 있습니다. 일정이 아직 정해지지 않았다면 날짜와 노선만 알려 주셔도 시작할 수 있습니다. 오늘 이용하셔야 한다면 문의해 주세요. 남은 차량이 있으면 예약할 수 있습니다.$md$),
('01970000-0000-7000-8000-000000001002', 'zh', '需要提前多久预订？',
$md$建议提前1–2天预订车辆，这样我们有时间安排合适的车和司机。如果行程还没定下来，先告诉我们日期和线路就可以开始。如果今天就要出行，请联系我们；如果还有空车，也可以当天预订。$md$),
('01970000-0000-7000-8000-000000001002', 'ja', 'どのくらい前に予約すればよいですか？',
$md$車は1～2日前のご予約をおすすめします。ご旅行に合う車とドライバーを手配する時間ができるためです。予定がまだ決まっていない場合は、日付とルートだけお知らせください。当日のご利用は、空いている車があればご予約いただけますので、お問い合わせください。$md$),
('01970000-0000-7000-8000-000000001002', 'fr', 'Combien de temps à l''avance faut-il réserver ?',
$md$Nous vous conseillons de réserver votre voiture 1 à 2 jours à l'avance. Nous avons ainsi le temps de trouver la voiture et le chauffeur qu'il vous faut. Si votre programme n'est pas encore fixé, la date et le trajet suffisent pour commencer. Pour un trajet aujourd'hui, demandez-nous s'il reste une voiture.$md$),

('01970000-0000-7000-8000-000000001003', 'en', 'Can I book for today?',
$md$Yes, you can book for today if a car is still free. [Contact us](/contact) with the pickup place, the time and the number of passengers, and we check for you. If your trip is not today, we suggest booking 1–2 days ahead.$md$),
('01970000-0000-7000-8000-000000001003', 'vi', 'Tôi đặt xe cho hôm nay được không?',
$md$Được, bạn vẫn đặt xe cho hôm nay được nếu còn xe. Hãy [liên hệ](/contact) và cho chúng tôi biết nơi đón, giờ đón và số khách, chúng tôi kiểm tra giúp bạn. Nếu chuyến đi không phải hôm nay, bạn nên đặt trước 1–2 ngày.$md$),
('01970000-0000-7000-8000-000000001003', 'ko', '오늘 이용할 차량도 예약할 수 있나요?',
$md$네, 남은 차량이 있으면 오늘 이용할 차량도 예약할 수 있습니다. 픽업 장소, 시간, 인원을 [문의](/contact)로 보내 주시면 확인해 드립니다. 오늘이 아니라면 1–2일 전에 예약하시는 것이 좋습니다.$md$),
('01970000-0000-7000-8000-000000001003', 'zh', '可以预订今天的车吗？',
$md$可以，如果还有空车，您可以预订今天的车。请[联系我们](/contact)，告诉我们上车地点、时间和乘客人数，我们为您查询。如果不是今天出行，建议提前1–2天预订。$md$),
('01970000-0000-7000-8000-000000001003', 'ja', '今日の車を予約できますか？',
$md$はい、空いている車があれば、今日の車もご予約いただけます。お迎え場所、時間、人数を添えて[お問い合わせ](/contact)ください。空きを確認します。ご利用が今日でなければ、1～2日前のご予約をおすすめします。$md$),
('01970000-0000-7000-8000-000000001003', 'fr', 'Puis-je réserver pour aujourd''hui ?',
$md$Oui, vous pouvez réserver pour aujourd'hui s'il reste une voiture. [Contactez-nous](/contact) avec le lieu de prise en charge, l'heure et le nombre de passagers, et nous vérifions pour vous. Si votre trajet n'est pas aujourd'hui, nous vous conseillons de réserver 1 à 2 jours à l'avance.$md$);

-- ---------------------------------------------------------------------
-- 2. Giá và thanh toán (prices)
-- ---------------------------------------------------------------------
INSERT INTO app.faq_translations (item_id, locale, question, answer) VALUES
('01970000-0000-7000-8000-000000001004', 'en', 'Is the price per person?',
$md$No, the price is per car, not per person. You pay one price for the whole 4-seat or 7-seat car, whatever the number of passengers it carries. We agree on the price with you before the trip. Tell us how many people and large bags you have, and we suggest the right car.$md$),
('01970000-0000-7000-8000-000000001004', 'vi', 'Giá có tính theo người không?',
$md$Không, giá tính theo xe, không tính theo người. Bạn trả một giá cho cả xe 4 chỗ hoặc 7 chỗ, dù đi bao nhiêu khách trong số chỗ của xe. Hai bên chốt giá trước chuyến đi. Cho chúng tôi biết số khách và vali lớn, chúng tôi gợi ý xe vừa với bạn.$md$),
('01970000-0000-7000-8000-000000001004', 'ko', '요금은 1인당인가요?',
$md$아니요, 요금은 1인당이 아니라 차량당입니다. 4인승 또는 7인승 차량 한 대의 요금을 내시며, 탑승 가능 인원 안에서는 몇 분이 타셔도 같습니다. 요금은 이용 전에 서로 확정합니다. 인원과 큰 여행 가방 수를 알려 주시면 알맞은 차량을 추천해 드립니다.$md$),
('01970000-0000-7000-8000-000000001004', 'zh', '价格是按人计算吗？',
$md$不是，价格按整辆车计算，不按人计价。4座或7座车都是一车一价，在车辆可载人数之内，几位乘客价格都一样。价格在行程前由双方确定。请告诉我们乘客人数和大行李箱数量，我们为您推荐合适的车。$md$),
('01970000-0000-7000-8000-000000001004', 'ja', '料金は1人あたりですか？',
$md$いいえ、料金は1人あたりではなく、1台あたりです。4人乗りまたは7人乗りの車1台分の料金で、定員内であれば何人でも変わりません。料金はご利用前に双方で確定します。人数と大きなスーツケースの数をお知らせいただければ、合う車をご案内します。$md$),
('01970000-0000-7000-8000-000000001004', 'fr', 'Le prix est-il par personne ?',
$md$Non, le prix est par voiture, pas par personne. Vous payez un seul prix pour toute la voiture de 4 ou 7 places, quel que soit le nombre de passagers qu'elle transporte. Nous fixons ce prix ensemble avant le trajet. Dites-nous combien vous êtes et combien de grandes valises vous avez, et nous vous conseillons la bonne voiture.$md$),

('01970000-0000-7000-8000-000000001005', 'en', 'What does the price include?',
$md$The price includes the car, the driver, fuel, tolls and parking. Entrance tickets, meals and a tour guide are not included, so you pay for those yourself. The price is for the whole car, not per person, and we agree on it with you before the trip.$md$),
('01970000-0000-7000-8000-000000001005', 'vi', 'Giá gồm những gì?',
$md$Giá đã gồm xe, tài xế, xăng, phí cầu đường và bến bãi. Vé tham quan, ăn uống và hướng dẫn viên chưa gồm, nên bạn tự trả các khoản đó. Giá tính cho cả xe, không tính theo người, và hai bên chốt trước chuyến đi.$md$),
('01970000-0000-7000-8000-000000001005', 'ko', '요금에는 무엇이 포함되나요?',
$md$요금에는 차량, 기사, 연료비, 통행료, 주차비가 포함됩니다. 입장권, 식사, 투어 가이드는 포함되지 않으므로 직접 내셔야 합니다. 요금은 1인당이 아닌 차량 한 대의 요금이며, 이용 전에 서로 확정합니다.$md$),
('01970000-0000-7000-8000-000000001005', 'zh', '价格包含哪些费用？',
$md$价格包含车辆、司机、燃油费、过路费和停车费，不包含景点门票、餐饮和导游，这些由您自行支付。价格按整辆车计算，不按人计价，并在行程前由双方确定。$md$),
('01970000-0000-7000-8000-000000001005', 'ja', '料金には何が含まれますか？',
$md$料金には車、ドライバー、燃料費、通行料、駐車料金が含まれます。入場券、食事、ツアーガイドは含まれませんので、お客様のご負担となります。料金は1人あたりではなく1台あたりで、ご利用前に双方で確定します。$md$),
('01970000-0000-7000-8000-000000001005', 'fr', 'Que comprend le prix ?',
$md$Le prix comprend la voiture, le chauffeur, le carburant, les péages et le stationnement. Les billets d'entrée, les repas et un guide ne sont pas inclus : vous les payez vous-même. Le prix est pour toute la voiture, pas par personne, et nous le fixons ensemble avant le trajet.$md$),

('01970000-0000-7000-8000-000000001006', 'en', 'How do I pay?',
$md$You pay your driver after the trip, in cash, in VND or USD. There is no deposit, so you pay nothing when you book. The amount is the price for the whole car that we agreed on with you before the trip. Entrance tickets and meals are separate.$md$),
('01970000-0000-7000-8000-000000001006', 'vi', 'Tôi trả tiền thế nào?',
$md$Bạn trả tiền mặt cho tài xế sau chuyến đi, bằng VND hoặc USD. Bạn không đặt cọc, nên không phải trả gì khi đặt xe. Số tiền là giá cho cả xe mà hai bên đã chốt trước chuyến đi. Vé tham quan và ăn uống bạn trả riêng.$md$),
('01970000-0000-7000-8000-000000001006', 'ko', '요금은 어떻게 내나요?',
$md$요금은 이용 후 기사에게 VND 또는 USD 현금으로 내시면 됩니다. 예약금은 없으므로 예약하실 때 내실 금액이 없습니다. 내실 금액은 이용 전에 서로 확정한 차량 한 대의 요금입니다. 입장권과 식사는 별도입니다.$md$),
('01970000-0000-7000-8000-000000001006', 'zh', '如何付款？',
$md$行程结束后，您用越南盾或美元现金付给司机。预订时无需定金，也不用支付任何费用。金额就是双方在行程前确定的整辆车价格。景点门票和餐饮另付。$md$),
('01970000-0000-7000-8000-000000001006', 'ja', 'どのように支払いますか？',
$md$お支払いはご利用後に、ドライバーへ現金（VNDまたはUSD）でお願いします。デポジットは不要で、ご予約時のお支払いはありません。金額は、ご利用前に双方で確定した1台分の料金です。入場券と食事は別払いです。$md$),
('01970000-0000-7000-8000-000000001006', 'fr', 'Comment payer ?',
$md$Vous payez votre chauffeur après le trajet, en espèces, en VND ou en USD. Nous ne demandons aucun acompte : vous ne payez rien à la réservation. Le montant est le prix pour toute la voiture, fixé ensemble avant le trajet. Les billets d'entrée et les repas se paient à part.$md$);

-- ---------------------------------------------------------------------
-- 3. Đón sân bay (airport)
-- ---------------------------------------------------------------------
INSERT INTO app.faq_translations (item_id, locale, question, answer) VALUES
('01970000-0000-7000-8000-000000001007', 'en', 'Where will my driver meet me?',
$md$At the airport, your driver meets you at arrivals, after customs, holding a sign with your name. Before the trip, we send you the driver's name, phone number and car, so you know who to look for. Send us your flight number when you book, so your driver can follow your flight.$md$),
('01970000-0000-7000-8000-000000001007', 'vi', 'Tài xế đón tôi ở đâu?',
$md$Ở sân bay, tài xế đón bạn ở sảnh đến, sau khu hải quan, với bảng ghi tên bạn. Trước chuyến đi, chúng tôi gửi bạn tên, số điện thoại và xe của tài xế, để bạn biết cần tìm ai. Hãy gửi số hiệu chuyến bay khi đặt xe, để tài xế theo dõi chuyến bay của bạn.$md$),
('01970000-0000-7000-8000-000000001007', 'ko', '기사를 어디서 만나나요?',
$md$공항에서는 세관을 통과하신 뒤 도착장에서 기사를 만납니다. 기사는 고객님의 이름이 적힌 피켓을 들고 기다립니다. 이용 전에 기사의 이름, 전화번호, 차량을 보내 드립니다. 예약하실 때 항공편 번호를 보내 주시면 기사가 항공편을 확인합니다.$md$),
('01970000-0000-7000-8000-000000001007', 'zh', '司机在哪里接我？',
$md$在机场，您过海关之后，司机会举着写有您姓名的接机牌在到达大厅等候。出发前，我们会把司机的姓名、电话号码和车辆发给您，方便您辨认。预订时请把航班号发给我们，司机可以据此关注您的航班。$md$),
('01970000-0000-7000-8000-000000001007', 'ja', 'ドライバーとはどこで会えますか？',
$md$空港では、税関を出た先の到着ロビーで、お名前を書いたボードを持ったドライバーがお待ちします。ご利用前に、ドライバーの名前、電話番号、車をお知らせします。ご予約時に便名をお知らせいただければ、ドライバーがフライトを確認します。$md$),
('01970000-0000-7000-8000-000000001007', 'fr', 'Où le chauffeur m''attend-il ?',
$md$À l'aéroport, votre chauffeur vous attend aux arrivées, après la douane, avec une pancarte à votre nom. Avant le trajet, nous vous envoyons le nom, le numéro de téléphone et la voiture du chauffeur, pour que vous sachiez qui chercher. Envoyez-nous votre numéro de vol à la réservation, afin que votre chauffeur suive votre vol.$md$),

('01970000-0000-7000-8000-000000001008', 'en', 'What if my flight is late?',
$md$If your flight is late, your driver still waits for you: until 60 minutes after your flight lands, at no extra cost. Send us your flight number when you book, so your driver can follow the flight. If you need more time at the airport, [contact us](/contact) as soon as you can.$md$),
('01970000-0000-7000-8000-000000001008', 'vi', 'Chuyến bay của tôi bị trễ thì sao?',
$md$Nếu chuyến bay của bạn bị trễ, tài xế vẫn đợi: tới 60 phút sau khi máy bay hạ cánh, không tính thêm tiền. Hãy gửi số hiệu chuyến bay khi đặt xe, để tài xế theo dõi. Cần thêm thời gian ở sân bay, hãy [liên hệ](/contact) với chúng tôi sớm nhất có thể.$md$),
('01970000-0000-7000-8000-000000001008', 'ko', '항공편이 늦어지면 어떻게 되나요?',
$md$항공편이 늦어져도 기사는 항공편 착륙 후 60분까지 추가 요금 없이 기다립니다. 예약하실 때 항공편 번호를 보내 주시면 기사가 항공편을 확인합니다. 공항에서 시간이 더 필요하시면 되도록 빨리 [문의](/contact)해 주세요.$md$),
('01970000-0000-7000-8000-000000001008', 'zh', '如果航班晚点怎么办？',
$md$如果航班晚点，司机仍会等候您，直到航班降落后60分钟，不另收费。预订时请把航班号发给我们，司机可以据此关注航班。如果您在机场还需要更多时间，请尽快[联系我们](/contact)。$md$),
('01970000-0000-7000-8000-000000001008', 'ja', 'フライトが遅れた場合はどうなりますか？',
$md$フライトが遅れた場合も、ドライバーは到着便の着陸後60分まで、追加料金なしでお待ちします。ご予約時に便名をお知らせいただければ、ドライバーがフライトを確認します。空港でさらに時間が必要なときは、できるだけ早く[お問い合わせ](/contact)ください。$md$),
('01970000-0000-7000-8000-000000001008', 'fr', 'Et si mon vol a du retard ?',
$md$Si votre vol a du retard, votre chauffeur vous attend quand même : jusqu'à 60 minutes après l'atterrissage de votre vol, sans supplément. Envoyez-nous votre numéro de vol à la réservation, afin que votre chauffeur suive le vol. S'il vous faut plus de temps à l'aéroport, [contactez-nous](/contact) dès que possible.$md$);

-- ---------------------------------------------------------------------
-- 4. Hủy và thay đổi (changes)
-- ---------------------------------------------------------------------
INSERT INTO app.faq_translations (item_id, locale, question, answer) VALUES
('01970000-0000-7000-8000-000000001009', 'en', 'Can I cancel for free?',
$md$Yes, you can cancel for free up to 24 hours before pickup. If you cancel later than that, please tell us right away; we charge no fee. You can also change your trip for free up to 24 hours before pickup, if a car and a driver are free at the new time. See our [cancellation policy](/cancellation-policy).$md$),
('01970000-0000-7000-8000-000000001009', 'vi', 'Tôi hủy miễn phí được không?',
$md$Được, bạn hủy miễn phí tới 24 giờ trước giờ đón. Nếu hủy muộn hơn, xin báo ngay cho chúng tôi; chúng tôi không thu phí. Bạn cũng đổi chuyến miễn phí tới 24 giờ trước giờ đón, nếu còn xe và tài xế ở giờ mới. Xem [chính sách hủy](/cancellation-policy).$md$),
('01970000-0000-7000-8000-000000001009', 'ko', '무료로 취소할 수 있나요?',
$md$네, 픽업 24시간 전까지 무료로 취소할 수 있습니다. 그 이후에 취소하시면 바로 알려 주세요. 수수료는 받지 않습니다. 새로운 시간에 이용할 수 있는 차량과 기사가 있으면 일정 변경도 픽업 24시간 전까지 무료입니다. [취소 정책](/cancellation-policy)을 확인해 주세요.$md$),
('01970000-0000-7000-8000-000000001009', 'zh', '可以免费取消吗？',
$md$可以，接送时间前24小时以上，您可以免费取消。如果更晚取消，请马上告诉我们；我们不收取费用。只要新的时间还有车和司机，接送时间前24小时以上也可以免费更改行程。请看[取消政策](/cancellation-policy)。$md$),
('01970000-0000-7000-8000-000000001009', 'ja', '無料でキャンセルできますか？',
$md$はい、お迎えの24時間前まで、無料でキャンセルできます。それ以降にキャンセルされる場合は、すぐにお知らせください。手数料はいただきません。新しい時間に空いている車とドライバーがあれば、変更もお迎えの24時間前まで無料です。[キャンセルポリシー](/cancellation-policy)をご覧ください。$md$),
('01970000-0000-7000-8000-000000001009', 'fr', 'Puis-je annuler sans frais ?',
$md$Oui, vous pouvez annuler sans frais jusqu'à 24 heures avant la prise en charge. Si vous annulez plus tard, prévenez-nous tout de suite ; nous ne facturons aucuns frais. Vous pouvez aussi modifier votre trajet sans frais dans le même délai, si une voiture et un chauffeur sont libres au nouvel horaire. Voyez notre [politique d'annulation](/cancellation-policy).$md$);

-- ---------------------------------------------------------------------
-- 5. Log
-- ---------------------------------------------------------------------
INSERT INTO app._app_migration_log (migration_name, notes)
VALUES (
    'V27__seed_faq_drafts',
    'Seeded the drafts of the 9 frequently asked questions in 6 locales: 9 rows of ' ||
    'app.faq_items, visible, at version 0 (booking 3, prices 3, airport 2, changes 1), 54 rows ' ||
    'of app.faq_translations.'
);
