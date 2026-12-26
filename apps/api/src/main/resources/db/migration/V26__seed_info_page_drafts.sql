-- =====================================================================
-- V26__seed_info_page_drafts.sql
-- Bản nháp của 5 trang thông tin ở 6 ngôn ngữ (Epic PCAR-152, PCAR-165; AC3, AC31, mục Dữ liệu và
-- mục SEO của docs/specs/PCAR-152/spec.md, mục "Bản nháp nội dung" của plan.md).
--
-- Chạy ở mọi môi trường, một lần. Chủ nhà xe sửa trên admin trước ngày ra mắt. version = 0: chưa ai
-- lưu, nên migration sau còn được sửa bản nháp, và không đổi content_updated_at (NFR13).
--
-- Nội dung là Markdown rút gọn của plan: ##, ###, danh sách "- ", link [chữ](/đường-dẫn). Chữ trước
-- ## đầu tiên là câu dẫn. {brand} được lưu như chữ, web thay bằng tên thương hiệu.
--
-- H1, mô tả cho Google, câu dẫn và tiêu đề ## của bản vi và en, cùng ba bước của trang Cách đặt xe,
-- là nguyên văn của mục SEO. ko, zh, ja, fr do AI dịch từ en. Mọi con số là của bảng "Điều kiện kinh
-- doanh" của SPEC; bản nháp không có số điện thoại, email, năm, tên người hay tên pháp lý.
--
-- Tiền điều kiện: V25 (app.info_pages, app.info_page_translations), V22 (app.locales).
-- =====================================================================

INSERT INTO app.info_pages (code) VALUES
    ('about'),
    ('how-booking-works'),
    ('cancellation-policy'),
    ('privacy-policy'),
    ('terms');

-- ---------------------------------------------------------------------
-- 1. Giới thiệu (USR-INFO01)
-- ---------------------------------------------------------------------
INSERT INTO app.info_page_translations (page_code, locale, title, seo_description, body) VALUES
('about', 'en',
 'Local drivers in Central Vietnam',
 'Meet the local drivers behind your private car in Da Nang, Hoi An, Hue, Quang Tri and Quang Binh. Fixed price per car. Message us to plan your trip today.',
$md${brand} gives you local drivers in Central Vietnam: Da Nang, Hoi An, Hue, Quang Tri and Quang Binh. You ride in a private 4- or 7-seat car, for a price per car fixed before you go.

## How we look after your trip

You tell us where and when, and we give you one price for the whole car, not per person. See [how booking works](/how-booking-works), or choose one of our [day trips](/day-trips).

At the airport, your driver waits at arrivals with a sign that shows your name, until 60 minutes after your flight lands. At a hotel, your driver waits 30 minutes.

You pay your driver after the trip, in cash, in VND or USD. There is no deposit.$md$),

('about', 'vi',
 'Tài xế địa phương ở miền Trung',
 'Gặp gỡ tài xế địa phương lái xe riêng ở Đà Nẵng, Hội An, Huế, Quảng Trị và Quảng Bình. Giá cố định theo xe. Nhắn cho chúng tôi để lên kế hoạch chuyến đi.',
$md${brand} có tài xế địa phương ở miền Trung: Đà Nẵng, Hội An, Huế, Quảng Trị và Quảng Bình. Bạn đi xe riêng 4 hoặc 7 chỗ, giá theo xe, chốt trước khi đi.

## Chúng tôi phục vụ bạn thế nào

Bạn cho chúng tôi biết đi đâu và lúc nào, chúng tôi báo một giá cho cả xe, không tính theo người. Xem [cách đặt xe](/how-booking-works), hoặc chọn một [tour trong ngày](/day-trips).

Ở sân bay, tài xế đợi bạn ở sảnh đến với bảng ghi tên bạn, tới 60 phút sau khi máy bay hạ cánh. Ở khách sạn, tài xế đợi 30 phút.

Bạn trả tiền mặt cho tài xế sau chuyến đi, bằng VND hoặc USD, không đặt cọc.$md$),

('about', 'ko',
 '베트남 중부의 현지 기사',
 '다낭, 호이안, 후에, 꽝찌, 꽝빈에서 단독 차량을 운전하는 현지 기사를 소개합니다. 요금은 차량당 고정입니다. 메시지로 여행 계획을 알려 주세요.',
$md${brand}에서는 베트남 중부의 현지 기사와 함께합니다: 다낭, 호이안, 후에, 꽝찌, 꽝빈. 4인승 또는 7인승 단독 차량을 이용하시며, 요금은 차량당으로 출발 전에 확정됩니다.

## 여행을 이렇게 돌봐 드립니다

목적지와 시간을 알려 주시면 1인당이 아닌 차량 한 대의 요금을 알려 드립니다. [예약 방법](/how-booking-works)을 보시거나 [당일 투어](/day-trips)를 골라 보세요.

공항에서는 기사가 도착장에서 고객님의 이름이 적힌 피켓을 들고 항공편 착륙 후 60분까지 기다립니다. 호텔에서는 30분 동안 기다립니다.

요금은 이용 후 기사에게 VND 또는 USD 현금으로 내시면 됩니다. 예약금은 없습니다.$md$),

('about', 'zh',
 '越南中部的当地司机',
 '认识在岘港、会安、顺化、广治和广平为您驾驶专用车的当地司机。每辆车一个固定价格，出发前就确定，不按人数计价。欢迎给我们发消息，一起规划您的越南中部行程。',
$md${brand}为您安排越南中部的当地司机：岘港、会安、顺化、广治和广平。您乘坐4座或7座专用车，按车计价，出发前就确定价格。

## 我们如何照顾您的行程

您告诉我们去哪里、什么时候出发，我们给您整辆车的一个价格，不按人计价。请看[预订流程](/how-booking-works)，或选择一个[一日游](/day-trips)。

在机场，司机会举着写有您姓名的接机牌在到达大厅等候，直到航班降落后60分钟。在酒店，司机等候30分钟。

行程结束后，您用越南盾或美元现金付给司机，无需定金。$md$),

('about', 'ja',
 'ベトナム中部の地元ドライバー',
 'ダナン、ホイアン、フエ、クアンチ、クアンビンで専用車を運転する地元ドライバーをご紹介します。料金は1台ごとの定額です。ご旅行の計画はメッセージでご相談ください。',
$md${brand}では、ベトナム中部の地元ドライバーがご案内します：ダナン、ホイアン、フエ、クアンチ、クアンビン。4人乗りまたは7人乗りの専用車で、料金は1台あたり、出発前に確定します。

## ご旅行をこのようにお手伝いします

行き先と日時をお知らせいただければ、1人あたりではなく1台分の料金をお伝えします。[予約の流れ](/how-booking-works)をご覧いただくか、[日帰りツアー](/day-trips)をお選びください。

空港では、お名前を書いたボードを持ったドライバーが到着ロビーで、到着便の着陸後60分までお待ちします。ホテルでは30分お待ちします。

お支払いはご利用後に、ドライバーへ現金（VNDまたはUSD）でお願いします。デポジットは不要です。$md$),

('about', 'fr',
 'Des chauffeurs locaux au centre du Vietnam',
 'Découvrez les chauffeurs locaux de votre voiture privée à Da Nang, Hoi An, Hué, Quang Tri et Quang Binh. Prix fixe par voiture. Écrivez-nous votre projet.',
$md${brand} vous propose des chauffeurs locaux au centre du Vietnam : Da Nang, Hoi An, Hué, Quang Tri et Quang Binh. Vous voyagez en voiture privée de 4 ou 7 places, à un prix par voiture fixé avant le départ.

## Comment nous prenons soin de votre trajet

Vous nous dites où et quand, et nous vous donnons un seul prix pour toute la voiture, pas par personne. Voyez [comment réserver](/how-booking-works), ou choisissez une de nos [excursions d'une journée](/day-trips).

À l'aéroport, votre chauffeur vous attend aux arrivées avec une pancarte à votre nom, jusqu'à 60 minutes après l'atterrissage de votre vol. À l'hôtel, il vous attend 30 minutes.

Vous payez votre chauffeur après le trajet, en espèces, en VND ou en USD. Nous ne demandons aucun acompte.$md$);

-- ---------------------------------------------------------------------
-- 2. Cách đặt xe (USR-INFO03): mục ## đầu là dải bước, mỗi mục ## sau là một thẻ, mỗi ### một dòng
-- ---------------------------------------------------------------------
INSERT INTO app.info_page_translations (page_code, locale, title, seo_description, body) VALUES
('how-booking-works', 'en',
 'How to book a private driver',
 'How to book a private car with driver in Da Nang, Hoi An and Hue: send your trip, get one price per car, no deposit. Message us on the app you already use.',
$md$How to book a driver in Central Vietnam: send one message with your date, pickup place and number of passengers, and we reply with a price for the car. You pay the driver after the trip, with no deposit.

## Three steps to book your driver

### Send us your trip

Pick a route or a day trip, or just tell us where you want to go. You can [see route prices](/routes) before you write.

### Get one price and confirm

We reply with the price for the whole car and the pickup time. Say yes, and your driver is booked.

### Meet your driver

Before the trip, we send you the driver's name, phone number and car. At the airport, your driver waits at arrivals with your name on a sign.

## What to send us

The more we know, the faster we can confirm.

### Date and pickup time

The day and the hour you want to leave, in Vietnam time.

### Pickup and drop-off

A hotel name or an address is enough.

### Passengers and luggage

Adults and children, and any large suitcases, golf bags or strollers, so we send the right car.

### Flight number

For an airport pickup, so your driver can follow your flight.

## Good to know

### How you pay

Pay your driver after the trip, in cash, in VND or USD. The price covers the car, the driver, fuel, tolls and parking. Entrance tickets are not included.

### How far ahead to book

We suggest booking 1–2 days ahead. You can book for the same day if a car is still free.

### Changes and cancellation

Change or cancel free up to 24 hours before pickup. For later changes, read our [cancellation policy](/cancellation-policy).

### Airport pickup

Your driver waits until 60 minutes after your flight lands, at no extra cost. For anything else, see the [common questions](/faq).$md$),

('how-booking-works', 'vi',
 'Cách đặt xe riêng có tài xế',
 'Cách đặt xe riêng có tài xế ở Đà Nẵng, Hội An và Huế: gửi chuyến đi, nhận giá cho cả xe, không đặt cọc. Nhắn cho chúng tôi trên ứng dụng bạn đang dùng.',
$md$Cách đặt xe riêng có tài xế ở miền Trung: nhắn một tin gồm ngày đi, nơi đón và số khách, chúng tôi trả lời giá cho cả xe. Bạn trả tiền cho tài xế sau chuyến đi, không đặt cọc.

## Ba bước đặt xe riêng

### Gửi chuyến đi của bạn

Chọn một tuyến hay một tour trong ngày, hoặc chỉ cần cho chúng tôi biết nơi bạn muốn đến. Bạn có thể [xem giá từng tuyến](/routes) trước khi nhắn.

### Nhận giá và xác nhận

Chúng tôi trả lời giá cho cả xe và giờ đón. Bạn đồng ý là đã đặt được tài xế.

### Gặp tài xế

Trước chuyến đi, chúng tôi gửi bạn tên, số điện thoại và xe của tài xế. Ở sân bay, tài xế đợi ở sảnh đến với bảng ghi tên bạn.

## Cần gửi cho chúng tôi những gì

Càng đủ thông tin, chúng tôi xác nhận càng nhanh.

### Ngày và giờ đón

Ngày và giờ bạn muốn đi, theo giờ Việt Nam.

### Nơi đón và nơi đến

Chỉ cần tên khách sạn hoặc địa chỉ.

### Số khách và hành lý

Số người lớn và trẻ em, cùng vali lớn, túi gậy golf hay xe đẩy em bé, để chúng tôi gửi đúng xe.

### Số hiệu chuyến bay

Khi đón ở sân bay, để tài xế theo dõi chuyến bay của bạn.

## Điều cần biết

### Cách trả tiền

Bạn trả tiền mặt cho tài xế sau chuyến đi, bằng VND hoặc USD. Giá đã gồm xe, tài xế, xăng, phí cầu đường và bến bãi. Vé tham quan chưa gồm.

### Đặt trước bao lâu

Bạn nên đặt trước 1–2 ngày. Vẫn đặt trong ngày được nếu còn xe.

### Đổi và hủy chuyến

Đổi hoặc hủy miễn phí tới 24 giờ trước giờ đón. Nếu muộn hơn, xem [chính sách hủy](/cancellation-policy).

### Đón sân bay

Tài xế đợi tới 60 phút sau khi máy bay hạ cánh, không tính thêm tiền. Điều khác, xem [câu hỏi thường gặp](/faq).$md$),

('how-booking-works', 'ko',
 '기사 포함 단독 차량 예약 방법',
 '다낭, 호이안, 후에에서 기사 포함 단독 차량을 예약하는 방법: 일정을 보내고 차량당 요금을 받으세요. 예약금은 없습니다. 쓰시는 앱으로 메시지를 보내 주세요.',
$md$베트남 중부에서 기사 포함 차량을 예약하는 방법: 날짜, 픽업 장소, 인원을 메시지 한 번으로 보내 주시면 차량 요금을 알려 드립니다. 요금은 이용 후 기사에게 내시며, 예약금은 없습니다.

## 단독 차량 예약 세 단계

### 일정을 보내 주세요

노선이나 당일 투어를 고르시거나 가고 싶은 곳만 알려 주세요. 메시지를 보내기 전에 [노선별 요금](/routes)을 볼 수 있습니다.

### 요금을 받고 확정하세요

차량 한 대의 요금과 픽업 시간을 알려 드립니다. 동의하시면 기사 예약이 확정됩니다.

### 기사를 만나세요

이용 전에 기사의 이름, 전화번호, 차량을 보내 드립니다. 공항에서는 기사가 도착장에서 고객님의 이름이 적힌 피켓을 들고 기다립니다.

## 보내 주실 내용

내용이 자세할수록 더 빨리 확정해 드릴 수 있습니다.

### 날짜와 픽업 시간

출발하고 싶은 날짜와 시간(베트남 시간)입니다.

### 픽업 장소와 도착지

호텔 이름이나 주소면 충분합니다.

### 인원과 짐

알맞은 차량을 보내 드릴 수 있도록 성인과 어린이 수, 큰 여행 가방, 골프백, 유모차를 알려 주세요.

### 항공편 번호

공항 픽업이라면 기사가 항공편을 확인할 수 있도록 알려 주세요.

## 알아 두세요

### 결제 방법

이용 후 기사에게 VND 또는 USD 현금으로 내시면 됩니다. 요금에는 차량, 기사, 연료비, 통행료, 주차비가 포함됩니다. 입장권은 포함되지 않습니다.

### 예약 시기

1–2일 전에 예약하시는 것이 좋습니다. 남은 차량이 있으면 당일 예약도 가능합니다.

### 변경과 취소

픽업 24시간 전까지 무료로 변경하거나 취소할 수 있습니다. 그 이후에는 [취소 정책](/cancellation-policy)을 확인해 주세요.

### 공항 픽업

기사는 항공편 착륙 후 60분까지 추가 요금 없이 기다립니다. 다른 궁금한 점은 [자주 묻는 질문](/faq)을 확인해 주세요.$md$),

('how-booking-works', 'zh',
 '如何预订带司机的专用车',
 '如何在岘港、会安和顺化预订带司机的专用车：把行程发给我们，收到整辆车的价格，确认后即可出行，无需定金。请用您常用的聊天应用给我们发消息，说明日期和人数。',
$md$如何在越南中部预订带司机的车：发一条消息，写明日期、接客地点和乘客人数，我们会回复整辆车的价格。行程结束后您再付给司机，无需定金。

## 三步预订您的司机

### 把行程发给我们

选择一条线路或一个一日游，或者直接告诉我们您想去哪里。发消息前，您可以先[查看各线路价格](/routes)。

### 收到价格并确认

我们回复整辆车的价格和接送时间。您同意后，司机就预订好了。

### 与司机会面

出发前，我们会把司机的姓名、电话号码和车辆发给您。在机场，司机会举着写有您姓名的接机牌在到达大厅等候。

## 需要发给我们什么

信息越完整，我们确认得越快。

### 日期和接送时间

您想出发的日期和时间，按越南时间。

### 上车地点和目的地

酒店名称或地址就够了。

### 乘客和行李

成人和儿童人数，以及大行李箱、高尔夫球包或婴儿车，方便我们安排合适的车。

### 航班号

机场接机时需要，司机可以据此关注您的航班。

## 须知

### 如何付款

行程结束后，您用越南盾或美元现金付给司机。价格包含车辆、司机、燃油费、过路费和停车费，不包含景点门票。

### 提前多久预订

建议提前1–2天预订。如果还有空车，也可以当天预订。

### 更改和取消

接送时间前24小时以上可免费更改或取消。更晚的情况，请看[取消政策](/cancellation-policy)。

### 机场接机

司机会等候到航班降落后60分钟，不另收费。其他问题请看[常见问题](/faq)。$md$),

('how-booking-works', 'ja',
 'ドライバー付き専用車の予約方法',
 'ダナン、ホイアン、フエでドライバー付き専用車を予約する方法：旅程を送り、1台分の料金を確認するだけ。デポジットは不要です。お使いのアプリでメッセージをお送りください。',
$md$ベトナム中部でドライバー付きの車を予約する方法：日付、お迎え場所、人数をメッセージで送っていただければ、1台分の料金をお返事します。お支払いはご利用後にドライバーへ。デポジットは不要です。

## 予約までの三つのステップ

### 旅程を送る

ルートや日帰りツアーを選ぶか、行きたい場所をお知らせください。メッセージの前に[ルートごとの料金](/routes)を確認できます。

### 料金を確認して確定する

1台分の料金とお迎え時間をお返事します。ご了承いただければ、ドライバーの予約が確定します。

### ドライバーに会う

ご利用前に、ドライバーの名前、電話番号、車をお知らせします。空港では、お名前を書いたボードを持ったドライバーが到着ロビーでお待ちします。

## お知らせいただきたいこと

情報がそろっているほど、早く確定できます。

### 日付とお迎え時間

出発したい日と時刻（ベトナム時間）です。

### お迎え場所と目的地

ホテル名か住所だけで大丈夫です。

### 人数と荷物

大人と子どもの人数、大きなスーツケース、ゴルフバッグ、ベビーカーをお知らせください。最適な車を手配します。

### 便名

空港でのお迎えの場合にお知らせください。ドライバーがフライトを確認します。

## 知っておきたいこと

### お支払い方法

ご利用後に、ドライバーへ現金（VNDまたはUSD）でお支払いください。料金には車、ドライバー、燃料費、通行料、駐車料金が含まれます。入場券は含まれません。

### 予約の時期

1～2日前のご予約をおすすめします。空いている車があれば、当日の予約もできます。

### 変更とキャンセル

お迎えの24時間前まで、無料で変更またはキャンセルできます。それ以降は[キャンセルポリシー](/cancellation-policy)をご覧ください。

### 空港でのお迎え

ドライバーは到着便の着陸後60分まで、追加料金なしでお待ちします。そのほかは[よくある質問](/faq)をご覧ください。$md$),

('how-booking-works', 'fr',
 'Comment réserver un chauffeur privé',
 'Comment réserver une voiture privée avec chauffeur à Da Nang, Hoi An et Hué : envoyez votre trajet, recevez un prix par voiture, sans acompte. Écrivez-nous.',
$md$Comment réserver un chauffeur au centre du Vietnam : envoyez un message avec la date, le lieu de prise en charge et le nombre de passagers, et nous répondons avec un prix pour la voiture. Vous payez le chauffeur après le trajet ; aucun acompte n'est demandé.

## Trois étapes pour réserver votre chauffeur

### Envoyez-nous votre trajet

Choisissez un trajet ou une excursion, ou dites-nous simplement où vous voulez aller. Vous pouvez [voir les prix des trajets](/routes) avant de nous écrire.

### Recevez un prix et confirmez

Nous répondons avec le prix pour toute la voiture et l'heure de prise en charge. Dites oui, et votre chauffeur est réservé.

### Retrouvez votre chauffeur

Avant le trajet, nous vous envoyons le nom, le numéro de téléphone et la voiture du chauffeur. À l'aéroport, il vous attend aux arrivées avec une pancarte à votre nom.

## Ce qu'il faut nous envoyer

Plus nous en savons, plus vite nous pouvons confirmer.

### Date et heure de prise en charge

Le jour et l'heure de départ souhaités, à l'heure du Vietnam.

### Lieu de prise en charge et destination

Le nom d'un hôtel ou une adresse suffit.

### Passagers et bagages

Adultes et enfants, ainsi que les grandes valises, sacs de golf ou poussettes, pour envoyer la bonne voiture.

### Numéro de vol

Pour une prise en charge à l'aéroport, afin que votre chauffeur suive votre vol.

## Bon à savoir

### Comment payer

Payez votre chauffeur après le trajet, en espèces, en VND ou en USD. Le prix comprend la voiture, le chauffeur, le carburant, les péages et le stationnement. Les billets d'entrée ne sont pas inclus.

### Quand réserver

Nous vous conseillons de réserver 1 à 2 jours à l'avance. Vous pouvez réserver pour le jour même s'il reste une voiture.

### Modification et annulation

Modifiez ou annulez gratuitement jusqu'à 24 heures avant la prise en charge. Au-delà, lisez notre [politique d'annulation](/cancellation-policy).

### Prise en charge à l'aéroport

Votre chauffeur vous attend jusqu'à 60 minutes après l'atterrissage de votre vol, sans supplément. Pour le reste, voyez les [questions fréquentes](/faq).$md$);

-- ---------------------------------------------------------------------
-- 3. Chính sách hủy (USR-INFO05)
-- ---------------------------------------------------------------------
INSERT INTO app.info_page_translations (page_code, locale, title, seo_description, body) VALUES
('cancellation-policy', 'en',
 'Cancellation policy for private car rides',
 'Private car cancellation policy: change or cancel free up to 24 hours before pickup. See what happens if you cancel later or miss your driver. Message us.',
$md$Under our cancellation policy for private car rides, you can change or cancel free up to 24 hours before pickup.

## Free cancellation

Cancel up to 24 hours before pickup and you pay nothing. Send the cancellation in the same chat you booked in. We take no deposit, so there is nothing to pay back.

## Late cancellation

If you cancel less than 24 hours before pickup, please tell us right away, so your driver does not set out for nothing. We charge no fee.

## Changing a booking

You can change the date, the pickup time or the pickup place free up to 24 hours before pickup, as long as a car and a driver are free at the new time. A longer route can change the price; we tell you before you confirm.

- Tell us as early as you can.
- For an airport pickup, send us the new flight number.

## No-show

If you are not at the pickup place, your driver waits:

- at a hotel: 30 minutes after the pickup time;
- at the airport: until 60 minutes after your flight lands.

After that, the trip counts as cancelled, and we charge no fee. If you are running late, [contact us](/contact) as soon as you can.$md$),

('cancellation-policy', 'vi',
 'Chính sách hủy chuyến xe riêng',
 'Chính sách hủy chuyến xe riêng: đổi hoặc hủy miễn phí tới 24 giờ trước giờ đón. Xem cách xử lý khi hủy muộn hay lỡ hẹn tài xế, rồi nhắn cho chúng tôi.',
$md$Theo chính sách hủy chuyến xe riêng của chúng tôi, bạn đổi hoặc hủy miễn phí tới 24 giờ trước giờ đón.

## Hủy miễn phí

Hủy tới 24 giờ trước giờ đón thì bạn không trả gì. Hãy báo hủy trong chính cuộc chat bạn đã đặt xe. Bạn không đặt cọc, nên không có khoản nào phải hoàn lại.

## Hủy muộn hơn

Nếu bạn hủy khi còn dưới 24 giờ trước giờ đón, xin báo ngay cho chúng tôi, để tài xế không phải đi một chuyến không. Chúng tôi không thu phí.

## Đổi chuyến

Bạn đổi ngày, giờ đón hoặc nơi đón miễn phí tới 24 giờ trước giờ đón, miễn là còn xe và tài xế ở giờ mới. Tuyến dài hơn có thể làm giá thay đổi; chúng tôi báo trước khi bạn xác nhận.

- Báo cho chúng tôi càng sớm càng tốt.
- Khi đón ở sân bay, gửi chúng tôi số hiệu chuyến bay mới.

## Khi khách không đến

Nếu bạn chưa có mặt ở nơi đón, tài xế đợi:

- ở khách sạn: 30 phút sau giờ đón;
- ở sân bay: tới 60 phút sau khi máy bay hạ cánh.

Sau đó, chuyến coi như đã hủy, và chúng tôi không thu phí. Nếu bạn đến trễ, hãy [liên hệ](/contact) với chúng tôi sớm nhất có thể.$md$),

('cancellation-policy', 'ko',
 '단독 차량 취소 정책',
 '단독 차량 취소 정책: 픽업 24시간 전까지 무료로 변경하거나 취소할 수 있습니다. 늦은 취소나 노쇼의 처리를 확인하고 메시지를 보내 주세요.',
$md$단독 차량 취소 정책에 따라 픽업 24시간 전까지 무료로 변경하거나 취소할 수 있습니다.

## 무료 취소

픽업 24시간 전까지 취소하시면 내실 금액이 없습니다. 예약하신 채팅에서 취소를 알려 주세요. 예약금은 없으므로 환불할 금액도 없습니다.

## 늦은 취소

픽업까지 24시간이 남지 않은 때에 취소하시면 기사가 헛걸음하지 않도록 바로 알려 주세요. 수수료는 받지 않습니다.

## 예약 변경

새로운 시간에 이용할 수 있는 차량과 기사가 있으면 픽업 24시간 전까지 날짜, 픽업 시간, 픽업 장소를 무료로 바꿀 수 있습니다. 노선이 길어지면 요금이 달라질 수 있으며, 확정하시기 전에 알려 드립니다.

- 되도록 빨리 알려 주세요.
- 공항 픽업이라면 새 항공편 번호를 보내 주세요.

## 노쇼

픽업 장소에 계시지 않으면 기사가 기다리는 시간은 다음과 같습니다.

- 호텔: 픽업 시간부터 30분
- 공항: 항공편 착륙 후 60분까지

그 이후에는 취소된 것으로 처리하며, 수수료는 받지 않습니다. 늦으실 것 같으면 되도록 빨리 [문의](/contact)해 주세요.$md$),

('cancellation-policy', 'zh',
 '包车行程取消政策',
 '包车行程取消政策：接送时间前24小时以上可免费更改或取消。了解临时取消、更改预订或未能与司机会面时如何处理。如有疑问，请给我们发消息，我们会为您说明。',
$md$根据我们的包车行程取消政策，接送时间前24小时以上，您可以免费更改或取消。

## 免费取消

在接送时间前24小时以上取消，您无需支付任何费用。请在预订时的同一个聊天里告诉我们。预订无需定金，所以没有需要退还的款项。

## 临近取消

如果距离接送时间不足24小时才取消，请马上告诉我们，以免司机白跑一趟。我们不收取费用。

## 更改预订

只要新的时间还有车和司机，接送时间前24小时以上，您可以免费更改日期、接送时间或上车地点。路线变长时价格可能会变，我们会在您确认前告诉您。

- 请尽早告诉我们。
- 如果是机场接机，请把新的航班号发给我们。

## 未出现

如果您没有在上车地点，司机会等候：

- 在酒店：接送时间后30分钟；
- 在机场：直到航班降落后60分钟。

之后，行程视为已取消，我们不收取费用。如果您会迟到，请尽快[联系我们](/contact)。$md$),

('cancellation-policy', 'ja',
 '専用車のキャンセルポリシー',
 '専用車のキャンセルポリシー：お迎えの24時間前まで無料で変更・キャンセルできます。直前のキャンセルや、ドライバーに会えなかった場合の対応をご確認のうえ、ご連絡ください。',
$md$専用車のキャンセルポリシーでは、お迎えの24時間前まで、無料で変更またはキャンセルできます。

## 無料キャンセル

お迎えの24時間前までにキャンセルされた場合、お支払いはありません。ご予約時と同じチャットでお知らせください。デポジットは不要のため、返金するものもありません。

## 直前のキャンセル

お迎えまで24時間を切ってからキャンセルされる場合は、ドライバーが無駄足にならないよう、すぐにお知らせください。手数料はいただきません。

## 予約の変更

新しい時間に空いている車とドライバーがあれば、お迎えの24時間前まで、日付、お迎え時間、お迎え場所を無料で変更できます。ルートが長くなると料金が変わることがあります。その場合は、確定の前にお知らせします。

- できるだけ早くお知らせください。
- 空港でのお迎えの場合は、新しい便名をお送りください。

## お越しにならない場合

お迎え場所にいらっしゃらない場合、ドライバーは次の時間までお待ちします。

- ホテル：お迎え時間から30分
- 空港：到着便の着陸後60分

その後はキャンセルとして扱い、手数料はいただきません。遅れそうなときは、できるだけ早く[お問い合わせ](/contact)ください。$md$),

('cancellation-policy', 'fr',
 'Politique d''annulation des trajets en voiture privée',
 'Annulation d''une voiture privée : gratuite jusqu''à 24 heures avant la prise en charge. Voyez les règles si vous annulez plus tard ou manquez le chauffeur.',
$md$Selon notre politique d'annulation des trajets en voiture privée, vous pouvez modifier ou annuler gratuitement jusqu'à 24 heures avant la prise en charge.

## Annulation gratuite

Annulez jusqu'à 24 heures avant la prise en charge et vous ne payez rien. Envoyez l'annulation dans la même conversation que votre réservation. Nous ne demandons aucun acompte : il n'y a donc rien à rembourser.

## Annulation tardive

Si vous annulez moins de 24 heures avant la prise en charge, prévenez-nous tout de suite, pour que votre chauffeur ne se déplace pas pour rien. Nous ne facturons aucuns frais.

## Modifier une réservation

Vous pouvez changer la date, l'heure ou le lieu de prise en charge gratuitement jusqu'à 24 heures avant la prise en charge, si une voiture et un chauffeur sont libres au nouvel horaire. Un trajet plus long peut changer le prix ; nous vous le disons avant que vous confirmiez.

- Prévenez-nous le plus tôt possible.
- Pour une prise en charge à l'aéroport, envoyez-nous le nouveau numéro de vol.

## Non-présentation

Si vous n'êtes pas au lieu de prise en charge, votre chauffeur vous attend :

- à l'hôtel : 30 minutes après l'heure de prise en charge ;
- à l'aéroport : jusqu'à 60 minutes après l'atterrissage de votre vol.

Ensuite, le trajet est considéré comme annulé, sans frais. Si vous êtes en retard, [contactez-nous](/contact) dès que possible.$md$);

-- ---------------------------------------------------------------------
-- 4. Quyền riêng tư (USR-INFO05): bốn điều của quyết định "Trang Privacy phải nói rõ" của SPEC
-- ---------------------------------------------------------------------
INSERT INTO app.info_page_translations (page_code, locale, title, seo_description, body) VALUES
('privacy-policy', 'en',
 'Privacy policy',
 'Privacy policy: how this website uses Google Analytics and Google Ads, what the map and cookies do, and what stays in your chat app. Read it, or ask us.',
$md$This privacy policy explains what this website measures and where your chat messages stay.

## What we measure

We use Google Analytics 4 and Google Ads to count page views and taps on our contact buttons. This tells us which pages and which ads help travellers. We do not send Google what you write in a chat.

## Cookies and visitors in Europe

Google Analytics and Google Ads can set cookies in your browser to measure visits. If you visit from the European Economic Area, the United Kingdom or Switzerland, these measurement cookies are off by default. Google then receives only signals without cookies, so our numbers for these visits are estimates.

This website sets no cookies of its own. If you choose the light or the dark theme, that choice stays in your browser.

## The map on our Contact page

The Contact page can show a map from Google Maps. The map loads only when you scroll to it or ask for it. In our test with a clean browser, it set no cookies. When it loads, Google receives your IP address and can read Google cookies that are already in your browser.

## Chat apps and your messages

This website has no accounts and no forms that send us data. A booking form here only writes a message for you, and you send it yourself in your chat app. Your messages stay in the chat app you choose, under the privacy policy of that app.

If you have a question about your data, [contact us](/contact).$md$),

('privacy-policy', 'vi',
 'Chính sách quyền riêng tư',
 'Chính sách quyền riêng tư: trang web dùng Google Analytics và Google Ads ra sao, bản đồ và cookie làm gì, tin nhắn của bạn nằm ở đâu. Đọc hoặc hỏi chúng tôi.',
$md$Chính sách quyền riêng tư này nói rõ trang web đo gì, và tin nhắn của bạn nằm ở đâu.

## Chúng tôi đo những gì

Chúng tôi dùng Google Analytics 4 và Google Ads để đếm lượt xem trang và lượt bấm các nút liên hệ. Nhờ vậy chúng tôi biết trang nào và quảng cáo nào giúp được khách. Chúng tôi không gửi cho Google những gì bạn viết trong chat.

## Cookie và khách ở châu Âu

Google Analytics và Google Ads có thể đặt cookie trong trình duyệt của bạn để đo lượt truy cập. Nếu bạn truy cập từ Khu vực Kinh tế châu Âu, Vương quốc Anh hoặc Thụy Sĩ, các cookie đo lường này mặc định tắt. Khi đó Google chỉ nhận tín hiệu không có cookie, nên số liệu của chúng tôi về các lượt truy cập này là số ước lượng.

Trang web này không tự đặt cookie nào. Nếu bạn chọn giao diện sáng hay tối, lựa chọn đó nằm trong trình duyệt của bạn.

## Bản đồ ở trang Liên hệ

Trang Liên hệ có thể hiện bản đồ của Google Maps. Bản đồ chỉ tải khi bạn cuộn tới nó hoặc bấm để xem. Khi chúng tôi thử với một trình duyệt sạch, bản đồ không đặt cookie nào. Khi bản đồ tải, Google nhận địa chỉ IP của bạn, và có thể đọc các cookie của Google đã có sẵn trong trình duyệt.

## App chat và tin nhắn của bạn

Trang web này không có tài khoản, và không có form nào gửi dữ liệu cho chúng tôi. Form đặt xe ở đây chỉ soạn sẵn tin nhắn, còn bạn tự gửi tin đó trong app chat của mình. Tin nhắn của bạn nằm ở app chat bạn chọn, theo chính sách quyền riêng tư của app đó.

Nếu có câu hỏi về dữ liệu của mình, hãy [liên hệ](/contact) với chúng tôi.$md$),

('privacy-policy', 'ko',
 '개인정보 처리방침',
 '개인정보 처리방침: Google Analytics와 Google Ads 사용, 지도와 쿠키, 채팅 메시지가 남는 곳을 설명합니다. 궁금한 점은 문의해 주세요.',
$md$이 개인정보 처리방침은 이 웹사이트가 무엇을 측정하는지, 채팅 메시지가 어디에 남는지 설명합니다.

## 측정하는 내용

Google Analytics 4와 Google Ads로 페이지 조회수와 연락 버튼을 누른 횟수를 셉니다. 어떤 페이지와 광고가 여행자에게 도움이 되는지 알기 위해서입니다. 채팅에 쓰신 내용은 Google에 보내지 않습니다.

## 쿠키와 유럽 방문자

Google Analytics와 Google Ads는 방문을 측정하기 위해 브라우저에 쿠키를 저장할 수 있습니다. 유럽경제지역, 영국 또는 스위스에서 방문하시면 이 측정 쿠키는 기본적으로 꺼져 있습니다. 이때 Google은 쿠키가 없는 신호만 받으므로, 이러한 방문에 대한 수치는 추정치입니다.

이 웹사이트가 직접 저장하는 쿠키는 없습니다. 밝은 테마나 어두운 테마를 고르시면 그 선택은 브라우저에만 저장됩니다.

## 문의 페이지의 지도

문의 페이지에는 Google Maps 지도가 표시될 수 있습니다. 지도는 그 위치까지 스크롤하거나 직접 열 때만 불러옵니다. 깨끗한 브라우저로 시험했을 때 지도는 쿠키를 저장하지 않았습니다. 지도를 불러오면 Google은 IP 주소를 받으며, 브라우저에 이미 있는 Google 쿠키를 읽을 수 있습니다.

## 채팅 앱과 메시지

이 웹사이트에는 계정이 없고, 저희에게 데이터를 보내는 양식도 없습니다. 예약 양식은 메시지를 대신 작성해 드릴 뿐이며, 전송은 채팅 앱에서 직접 하십니다. 메시지는 선택하신 채팅 앱에 남으며, 그 앱의 개인정보 처리방침을 따릅니다.

개인정보에 관해 궁금한 점이 있으면 [문의](/contact)해 주세요.$md$),

('privacy-policy', 'zh',
 '隐私政策',
 '隐私政策：说明本网站如何使用Google Analytics和Google Ads，地图和Cookie有什么作用，以及您的聊天消息保存在哪里。如有疑问，欢迎联系我们。',
$md$本隐私政策说明本网站统计什么，以及您的聊天消息保存在哪里。

## 我们统计什么

我们使用Google Analytics 4和Google Ads统计页面浏览量和联系按钮的点击次数，以了解哪些页面和广告对旅客有帮助。您在聊天中写的内容，我们不会发送给Google。

## Cookie与欧洲访客

Google Analytics和Google Ads可能会在您的浏览器中设置Cookie来统计访问。如果您从欧洲经济区、英国或瑞士访问，这些统计Cookie默认关闭。此时Google只会收到不带Cookie的信号，因此我们对这些访问的数据是估算值。

本网站自身不设置任何Cookie。如果您选择浅色或深色主题，该选择只保存在您的浏览器中。

## “联系我们”页面上的地图

“联系我们”页面可能会显示Google Maps地图。只有当您滚动到地图或要求显示时，地图才会加载。我们用干净的浏览器测试时，地图没有设置任何Cookie。地图加载时，Google会收到您的IP地址，并且可以读取您浏览器中已有的Google Cookie。

## 聊天应用与您的消息

本网站没有账户，也没有向我们发送数据的表单。这里的预订表单只是为您写好一条消息，由您自己在聊天应用中发送。您的消息保存在您选择的聊天应用中，适用该应用的隐私政策。

如果您对自己的数据有疑问，请[联系我们](/contact)。$md$),

('privacy-policy', 'ja',
 'プライバシーポリシー',
 'プライバシーポリシー：本サイトでのGoogle AnalyticsとGoogle Adsの利用、地図とCookie、チャットのメッセージの保存先についてご説明します。',
$md$このプライバシーポリシーでは、本サイトが何を計測するか、チャットのメッセージがどこに残るかをご説明します。

## 計測する内容

Google Analytics 4とGoogle Adsを使い、ページの閲覧数と連絡ボタンが押された回数を数えています。どのページや広告が旅行者の役に立っているかを知るためです。チャットに書かれた内容をGoogleに送ることはありません。

## Cookieとヨーロッパからの訪問

Google AnalyticsとGoogle Adsは、訪問を計測するためにブラウザにCookieを保存することがあります。欧州経済領域、英国、スイスからアクセスされた場合、これらの計測用Cookieは初期設定でオフになっています。その場合、GoogleはCookieを使わない信号だけを受け取るため、これらの訪問に関する数値は推定値です。

本サイト自身はCookieを保存しません。ライトまたはダークのテーマを選ぶと、その選択はお使いのブラウザにだけ保存されます。

## お問い合わせページの地図

お問い合わせページには、Google Mapsの地図が表示されることがあります。地図は、そこまでスクロールするか、表示を選んだときにだけ読み込まれます。まっさらなブラウザで試したところ、地図はCookieを保存しませんでした。地図が読み込まれると、GoogleはIPアドレスを受け取り、ブラウザにすでにあるGoogleのCookieを読み取ることがあります。

## チャットアプリとメッセージ

本サイトにアカウントはなく、データを当方に送信するフォームもありません。予約フォームはメッセージの文面を作るだけで、送信はお客様がチャットアプリで行います。メッセージはお選びのチャットアプリに残り、そのアプリのプライバシーポリシーが適用されます。

データについてご質問があれば、[お問い合わせ](/contact)ください。$md$),

('privacy-policy', 'fr',
 'Politique de confidentialité',
 'Politique de confidentialité : usage de Google Analytics et Google Ads, rôle de la carte et des cookies, et ce qui reste dans votre appli. Écrivez-nous.',
$md$Cette politique de confidentialité explique ce que ce site mesure et où restent vos messages.

## Ce que nous mesurons

Nous utilisons Google Analytics 4 et Google Ads pour compter les pages vues et les clics sur nos boutons de contact. Cela nous indique quelles pages et quelles annonces aident les voyageurs. Nous n'envoyons pas à Google ce que vous écrivez dans une conversation.

## Cookies et visiteurs en Europe

Google Analytics et Google Ads peuvent déposer des cookies dans votre navigateur pour mesurer les visites. Si vous êtes dans l'Espace économique européen, au Royaume-Uni ou en Suisse, ces cookies de mesure sont désactivés par défaut. Google ne reçoit alors que des signaux sans cookies, et nos chiffres pour ces visites sont des estimations.

Ce site ne dépose aucun cookie lui-même. Si vous choisissez le thème clair ou sombre, ce choix reste dans votre navigateur.

## La carte de notre page Contact

La page Contact peut afficher une carte Google Maps. La carte ne se charge que lorsque vous faites défiler la page jusqu'à elle ou que vous la demandez. Lors de notre essai avec un navigateur vierge, elle n'a déposé aucun cookie. Quand elle se charge, Google reçoit votre adresse IP et peut lire les cookies de Google déjà présents dans votre navigateur.

## Applis de messagerie et vos messages

Ce site n'a ni compte ni formulaire qui nous envoie des données. Un formulaire de réservation ne fait que rédiger un message, que vous envoyez vous-même dans votre appli. Vos messages restent dans l'appli de messagerie que vous choisissez, selon sa propre politique de confidentialité.

Pour toute question sur vos données, [contactez-nous](/contact).$md$);

-- ---------------------------------------------------------------------
-- 5. Điều khoản (USR-INFO05)
-- ---------------------------------------------------------------------
INSERT INTO app.info_page_translations (page_code, locale, title, seo_description, body) VALUES
('terms', 'en',
 'Terms of service',
 'Terms of service for booking a private car with driver in Central Vietnam: prices, payment, changes and what we each agree to. Read them before you book.',
$md$These are the terms of service for private car bookings with {brand}.

## Booking a car

You book by message, in the chat app you use. Your booking is confirmed when we have sent you a price and you have said yes. We suggest booking 1–2 days ahead; you can book for the same day if a car is still free.

## Price and payment

The price is for the whole car, not per person, and we agree on it before the trip. It covers the car, the driver, fuel, tolls and parking. Entrance tickets, meals and a tour guide are not included.

You pay the driver after the trip, in cash, in VND or USD. There is no deposit.

## Changes and cancellation

You can change or cancel free up to 24 hours before pickup. If you cancel later, please tell us right away; we charge no fee. The details are in our [cancellation policy](/cancellation-policy).

## On the day of your trip

- We send a private car with the number of seats you booked and a driver, at the time and price we agreed on.
- You give us the right pickup place, time and flight number, and travel with no more passengers than the car can carry.

Your driver waits 30 minutes at a hotel, or until 60 minutes after your flight lands at the airport. After that, the trip counts as cancelled, and we charge no fee.

If anything is unclear, [contact us](/contact) before you book.$md$),

('terms', 'vi',
 'Điều khoản đặt xe riêng',
 'Điều khoản đặt xe riêng có tài xế ở miền Trung: giá, thanh toán, đổi chuyến và trách nhiệm của hai bên. Đọc trước khi đặt, còn gì chưa rõ hãy hỏi chúng tôi.',
$md$Đây là điều khoản đặt xe riêng có tài xế của {brand}.

## Đặt xe

Bạn đặt xe bằng tin nhắn, trên app chat bạn đang dùng. Chuyến được xác nhận khi chúng tôi đã gửi giá và bạn đã đồng ý. Bạn nên đặt trước 1–2 ngày; vẫn đặt trong ngày được nếu còn xe.

## Giá và thanh toán

Giá tính cho cả xe, không tính theo người, và hai bên chốt trước chuyến đi. Giá đã gồm xe, tài xế, xăng, phí cầu đường và bến bãi. Vé tham quan, ăn uống và hướng dẫn viên chưa gồm.

Bạn trả tiền mặt cho tài xế sau chuyến đi, bằng VND hoặc USD, không đặt cọc.

## Đổi và hủy chuyến

Bạn đổi hoặc hủy miễn phí tới 24 giờ trước giờ đón. Nếu hủy muộn hơn, xin báo ngay cho chúng tôi; chúng tôi không thu phí. Chi tiết nằm ở [chính sách hủy](/cancellation-policy).

## Ngày đi

- Chúng tôi gửi xe riêng đúng số chỗ bạn đã đặt cùng tài xế, đúng giờ và đúng giá đã chốt.
- Bạn cho chúng tôi biết đúng nơi đón, giờ đón và số hiệu chuyến bay, và không đi quá số khách mà xe chở được.

Tài xế đợi 30 phút ở khách sạn, hoặc tới 60 phút sau khi máy bay hạ cánh ở sân bay. Sau đó, chuyến coi như đã hủy, và chúng tôi không thu phí.

Còn gì chưa rõ, hãy [liên hệ](/contact) với chúng tôi trước khi đặt.$md$),

('terms', 'ko',
 '이용약관',
 '베트남 중부 기사 포함 단독 차량 예약 이용약관: 요금, 결제, 변경과 취소, 서로가 지킬 사항을 안내합니다. 예약 전에 읽어 보시고 궁금한 점은 문의해 주세요.',
$md${brand} 단독 차량 예약에 적용되는 이용약관입니다.

## 차량 예약

쓰시는 채팅 앱에서 메시지로 예약합니다. 저희가 요금을 보내 드리고 고객님이 동의하시면 예약이 확정됩니다. 1–2일 전에 예약하시는 것이 좋으며, 남은 차량이 있으면 당일 예약도 가능합니다.

## 요금과 결제

요금은 1인당이 아닌 차량 한 대의 요금이며, 이용 전에 서로 확정합니다. 차량, 기사, 연료비, 통행료, 주차비가 포함됩니다. 입장권, 식사, 투어 가이드는 포함되지 않습니다.

요금은 이용 후 기사에게 VND 또는 USD 현금으로 내시면 됩니다. 예약금은 없습니다.

## 변경과 취소

픽업 24시간 전까지 무료로 변경하거나 취소할 수 있습니다. 그 이후에 취소하시면 바로 알려 주세요. 수수료는 받지 않습니다. 자세한 내용은 [취소 정책](/cancellation-policy)에 있습니다.

## 이용 당일

- 저희는 예약하신 좌석 수의 단독 차량과 기사를 약속한 시간과 요금으로 보내 드립니다.
- 고객님은 정확한 픽업 장소, 시간, 항공편 번호를 알려 주시고, 차량의 탑승 가능 인원을 넘지 않게 이용해 주세요.

기사는 호텔에서 30분, 공항에서는 항공편 착륙 후 60분까지 기다립니다. 그 이후에는 취소된 것으로 처리하며, 수수료는 받지 않습니다.

궁금한 점이 있으면 예약 전에 [문의](/contact)해 주세요.$md$),

('terms', 'zh',
 '服务条款',
 '越南中部带司机包车预订服务条款：价格、付款、更改与取消，以及双方各自的责任。请在预订前阅读；如有不清楚的地方，欢迎随时给我们发消息，我们会为您说明。',
$md$以下是{brand}包车预订的服务条款。

## 预订车辆

您在常用的聊天应用中发消息预订。我们发出价格并得到您的同意后，预订即确认。建议提前1–2天预订；如果还有空车，也可以当天预订。

## 价格与付款

价格按整辆车计算，不按人计价，并在行程前由双方确定。价格包含车辆、司机、燃油费、过路费和停车费，不包含景点门票、餐饮和导游。

行程结束后，您用越南盾或美元现金付给司机，无需定金。

## 更改与取消

接送时间前24小时以上，您可以免费更改或取消。如果更晚取消，请马上告诉我们；我们不收取费用。详情请看[取消政策](/cancellation-policy)。

## 出行当天

- 我们按约定的时间和价格，派出符合您所订座位数的专用车和司机。
- 您提供正确的上车地点、时间和航班号，乘车人数不超过车辆可载人数。

司机在酒店等候30分钟；在机场，等候到航班降落后60分钟。之后，行程视为已取消，我们不收取费用。

如有不清楚的地方，请在预订前[联系我们](/contact)。$md$),

('terms', 'ja',
 '利用規約',
 'ベトナム中部のドライバー付き専用車のご予約に関する利用規約です。料金、お支払い、変更とキャンセル、双方の約束をまとめています。ご予約の前にお読みください。',
$md${brand}の専用車のご予約に関する利用規約です。

## 車の予約

お使いのチャットアプリのメッセージでご予約いただきます。当方が料金をお知らせし、ご了承いただいた時点で予約が確定します。1～2日前のご予約をおすすめします。空いている車があれば、当日の予約もできます。

## 料金とお支払い

料金は1人あたりではなく1台あたりで、ご利用前に双方で確定します。車、ドライバー、燃料費、通行料、駐車料金が含まれます。入場券、食事、ツアーガイドは含まれません。

お支払いはご利用後に、ドライバーへ現金（VNDまたはUSD）でお願いします。デポジットは不要です。

## 変更とキャンセル

お迎えの24時間前まで、無料で変更またはキャンセルできます。それ以降にキャンセルされる場合は、すぐにお知らせください。手数料はいただきません。詳しくは[キャンセルポリシー](/cancellation-policy)をご覧ください。

## ご利用当日

- 当方は、ご予約の座席数の専用車とドライバーを、お約束した時間と料金で手配します。
- お客様は、正しいお迎え場所、時間、便名をお知らせいただき、車の定員を超えない人数でご利用ください。

ドライバーはホテルでは30分、空港では到着便の着陸後60分までお待ちします。その後はキャンセルとして扱い、手数料はいただきません。

ご不明な点は、ご予約の前に[お問い合わせ](/contact)ください。$md$),

('terms', 'fr',
 'Conditions de service',
 'Conditions de service pour réserver une voiture avec chauffeur au centre du Vietnam : prix, paiement, modifications et engagements. À lire avant de réserver.',
$md$Voici les conditions de service des réservations de voiture privée avec {brand}.

## Réserver une voiture

Vous réservez par message, dans l'appli de messagerie que vous utilisez. La réservation est confirmée quand nous vous avons envoyé un prix et que vous l'avez accepté. Nous vous conseillons de réserver 1 à 2 jours à l'avance ; vous pouvez réserver pour le jour même s'il reste une voiture.

## Prix et paiement

Le prix est pour toute la voiture, pas par personne, et nous le fixons ensemble avant le trajet. Il comprend la voiture, le chauffeur, le carburant, les péages et le stationnement. Les billets d'entrée, les repas et un guide ne sont pas inclus.

Vous payez le chauffeur après le trajet, en espèces, en VND ou en USD. Nous ne demandons aucun acompte.

## Modification et annulation

Vous pouvez modifier ou annuler gratuitement jusqu'à 24 heures avant la prise en charge. Si vous annulez plus tard, prévenez-nous tout de suite ; nous ne facturons aucuns frais. Les détails sont dans notre [politique d'annulation](/cancellation-policy).

## Le jour du trajet

- Nous envoyons une voiture privée avec le nombre de places réservé et un chauffeur, à l'heure et au prix convenus.
- Vous nous donnez le bon lieu de prise en charge, l'heure et le numéro de vol, et vous ne dépassez pas le nombre de passagers que la voiture peut transporter.

Votre chauffeur vous attend 30 minutes à l'hôtel, ou jusqu'à 60 minutes après l'atterrissage de votre vol à l'aéroport. Ensuite, le trajet est considéré comme annulé, sans frais.

Si quelque chose n'est pas clair, [contactez-nous](/contact) avant de réserver.$md$);

-- ---------------------------------------------------------------------
-- 6. Log
-- ---------------------------------------------------------------------
INSERT INTO app._app_migration_log (migration_name, notes)
VALUES (
    'V26__seed_info_page_drafts',
    'Seeded the drafts of the 5 information pages (about, how-booking-works, ' ||
    'cancellation-policy, privacy-policy, terms) in 6 locales: 5 rows of app.info_pages at ' ||
    'version 0, 30 rows of app.info_page_translations.'
);
