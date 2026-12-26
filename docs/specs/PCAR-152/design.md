# Design: Trang thông tin và kênh liên hệ

> **Epic:** PCAR-152 · **Jira:** https://phunghuutung12b4.atlassian.net/browse/PCAR-152 · **Spec:** docs/specs/PCAR-152/spec.md · **Status:** Approved 2026-12-26
>
> **Figma version:** none
>
> **Claude Design version:** 1798255753-8fca

Cách đọc:

- **11 màn vẽ trên Claude Design** (canvas "Lantern Drivers – Màn hình nền", 23 artboard) dựng theo ảnh và trang render `design/<mã>.html`. Màu, cỡ và khoảng cách chính xác nằm trong khối CSS "PCAR-152 · Info pages and the contact chooser" (web) và "PCAR-152 · Info pages and contact settings" (admin) của các trang đó. Mở ở 1440 px và 390 px. Mỗi ảnh chỉ giữ 2.000 px trên cùng; phần dưới xem trong trang render.
- **Bản vẽ là chuẩn về bố cục, SPEC là chuẩn về nội dung và hành vi.** Chữ trong ảnh và trang render là chữ mẫu. Phần cam trong ngoặc vuông, tên app, số, ID, nhãn "Ảnh thật: …" và bản đồ giả là ghi chú của bản vẽ, không hiện trên web.
- **Bốn màn đã có** (USR-HOME01, USR-ROUT02, USR-TRIP02, USR-TRIP03) chỉ đổi vài khối: khung chữ chỉ vẽ các khối đó và giữ số khối cũ. Mọi khối khác giữ như cũ.
- **Phần chung của mọi trang web** trong ảnh: header là USR-HOME01.1 đến .7, footer là USR-HOME01.14 đến .22, nút nổi là USR-BOOK01.1. Các màn INFO không lặp lại những khối đó.
- **Không vẽ lại:** dải kêu gọi của USR-ROUT01 và USR-TRIP01 thêm WeChat theo cùng quy tắc như ở các trang khác; trang 404 (USR-ERR01) có nút nổi (AC12).
- **Chuỗi cố định** của web và của admin nằm ở bảng "Chuỗi cố định" cuối phần Screen Details.
- **Phần ảnh không vẽ:** phần mobile ngoài ảnh (dưới 2.000 px, menu mở, lỗi, trống) theo trang render và các khối của file này. Trạng thái lỗi, trống, đang tải và câu báo lỗi dùng đúng chữ ghi trong các khối.

Chỗ file này khác bản vẽ: cả 10 dòng của bảng "Chỗ khác bản vẽ" trong SPEC áp dụng nguyên văn. ux thêm các chỗ sau:

- **Không cắt chữ (AC27):** số và ID dài trên thẻ kênh và trong bảng chọn app xuống dòng, không kết thúc bằng "…"; hàng chip nhóm của FAQ và nút chuyển 3 trang chính sách xuống nhiều dòng, không cuộn ngang.
- **Bản đồ của Contact:** nút "Open in Google Maps" nằm ngay dưới khung, không đè lên góc khung, để không che logo và dòng ghi nguồn của Google. Khi khung chưa tải, hình giữ chỗ có nút "Show map".
- **Mã QR WeChat:** ô rộng 160 px ở Contact (120 px dưới 600 px) và 140 px trong bảng chọn app, cao theo ảnh, không cắt, để mã đủ lớn mà quét.
- **"Call":** dải kêu gọi và ô "Still have a question?" có nút gọi khi kênh gọi điện đang hiện, vì SPEC ghi "các kênh đang hiện".
- **Trích dẫn:** tên người dưới lời trích không có kiểu riêng.
- **Admin, danh sách câu hỏi:** có thanh Lưu cho thứ tự và bật tắt, như danh sách tuyến.
- **Nền dải kêu gọi:** giữ `--blue` đặc như PCAR-140, vì chữ trắng trên đầu sáng của dải màu chỉ đạt 2,9:1.
- **Mục lục trang chính sách:** không tô mục nào, vì không thêm JS theo dõi cuộn.
- **Đáy trang dưới 900 px:** footer chừa 80 px thay cho 64 px, để nút nổi (56 px, cách đáy 16 px) không đè lên chữ.
- **Admin, không cắt chữ:** danh sách 5 trang dưới 761 px xếp dọc thay cho bảng cuộn ngang; danh sách câu hỏi ở mobile vẫn hiện đủ 6 mã ngôn ngữ (AC20) và câu dài xuống dòng.
- **Admin, thứ tự ngôn ngữ:** EN VI KO ZH JA FR như mọi form khác (`CONTENT_LOCALES`), không phải VI EN FR JA KO ZH.
- **Admin, form trang Giới thiệu:** có thêm thẻ "Ảnh của trang" (SPEC đòi, bản vẽ không có).
- **Admin, phần không làm:** dòng "Đường dẫn là mẫu: seo chốt trong SPEC." là ghi chú của bản vẽ; ô "Tìm kiếm ⌘K" và nút thu gọn sidebar theo shell đang chạy, không thêm.

## Screens

| Code | Name | Route | User story | Kind | App |
|---|---|---|---|---|---|
| USR-HOME01 | Trang chủ và khung trang chung | `/{locale}` | Footer có cột Help và link pháp lý (AC4); "Chat with us" mở bảng chọn app (AC12) | ASCII | web |
| USR-BOOK01 | Nút liên hệ nổi và bảng chọn app | `/{locale}/*` | Nút liên hệ nổi và bảng chọn app (AC12–AC17) | Claude Design | web |
| USR-INFO01 | Giới thiệu | `/{locale}/about` | Giới thiệu và Cách đặt xe (AC5, AC6) | Claude Design | web |
| USR-INFO02 | Liên hệ | `/{locale}/contact` | Liên hệ (AC10, AC11) | Claude Design | web |
| USR-INFO03 | Cách đặt xe | `/{locale}/how-booking-works` | Giới thiệu và Cách đặt xe (AC7) | Claude Design | web |
| USR-INFO04 | FAQ | `/{locale}/faq` | FAQ (AC8, AC9) | Claude Design | web |
| USR-INFO05 | Trang chính sách | `/{locale}/{policy}` | Trang chính sách và điều khoản (AC1–AC3) | Claude Design | web |
| USR-ROUT02 | Trang tuyến | `/{locale}/routes/{slug}` | Thanh liên hệ cố định thay cho nút nổi dưới 900 px (AC14–AC16) | ASCII | web |
| USR-TRIP02 | Trang tour | `/{locale}/day-trips/{slug}` | Thanh liên hệ dưới 900 px; nút nổi nhường nút gửi của form (AC14–AC16) | ASCII | web |
| USR-TRIP03 | Thuê xe theo giờ | `/{locale}/hourly-car-hire` | Nút nổi nhường nút gửi của form (AC16) | ASCII | web |
| ADM-INFO01 | Trang thông tin | `/pages` | Sửa trang thông tin trên admin (AC18) | Claude Design | admin |
| ADM-INFO02 | Sửa một trang | `/pages/:pageId` | Sửa trang thông tin trên admin (AC18, AC19) | Claude Design | admin |
| ADM-INFO03 | Câu hỏi thường gặp | `/pages/faq` | Sửa FAQ trên admin (AC20, AC21) | Claude Design | admin |
| ADM-SET03 | Kênh liên hệ | `/settings/contact-channels` | Kênh liên hệ trên admin (AC22–AC25, AC32) | Claude Design | admin |
| ADM-SET04 | Thương hiệu | `/settings/brand` | Thương hiệu trên admin (AC26) | Claude Design | admin |

Đường dẫn web là mẫu của bản vẽ, seo chốt trong mục SEO của SPEC. seo đổi đường dẫn nào thì sửa cột Route ở bảng này, dòng `route:` của màn đó, và cột Route ở `docs/design-system/screens.md`.

## Flow

```mermaid
flowchart LR
  USR-HOME01[USR-HOME01 Khung trang chung] -->|"[6] Chat with us"| USR-BOOK01[USR-BOOK01 Bảng chọn app]
  USR-HOME01 -->|"[18] Help: About us"| USR-INFO01[USR-INFO01 Giới thiệu]
  USR-HOME01 -->|"[18] Help: Contact"| USR-INFO02[USR-INFO02 Liên hệ]
  USR-HOME01 -->|"[18] Help: How booking works"| USR-INFO03[USR-INFO03 Cách đặt xe]
  USR-HOME01 -->|"[18] Help: FAQ"| USR-INFO04[USR-INFO04 FAQ]
  USR-HOME01 -->|"[18] Cancellation policy, [21] Privacy, Terms"| USR-INFO05[USR-INFO05 Trang chính sách]
  USR-BOOK01 -->|"Khi JS chưa tải"| USR-INFO02
  USR-INFO03 -->|"Link trong nội dung"| USR-INFO05
  USR-INFO04 -->|"Link trong câu trả lời"| USR-INFO03
  USR-INFO05 -->|"[6] Contact us"| USR-INFO02
  USR-INFO05 -->|"[3] Chuyển trang chính sách"| USR-INFO05
  USR-ROUT02[USR-ROUT02 Trang tuyến] -->|"[21] WeChat"| USR-BOOK01
  USR-TRIP02[USR-TRIP02 Trang tour] -->|"[25] WeChat"| USR-BOOK01
  USR-TRIP03[USR-TRIP03 Thuê xe theo giờ] -->|"Nút nổi"| USR-BOOK01
  ADM-INFO01[ADM-INFO01 Trang thông tin] -->|"[4] Sửa"| ADM-INFO02[ADM-INFO02 Sửa một trang]
  ADM-INFO02 -->|"[1] Quay lại"| ADM-INFO01
  ADM-INFO01 -->|"[2] Tab Câu hỏi thường gặp"| ADM-INFO03[ADM-INFO03 Câu hỏi thường gặp]
  ADM-INFO01 -->|"[5] Cài đặt, Kênh liên hệ"| ADM-SET03[ADM-SET03 Kênh liên hệ]
  ADM-SET04[ADM-SET04 Thương hiệu] -->|"Tên thương hiệu vào xem trước tin"| ADM-SET03
```

## Screen Details

### USR-HOME01 · Trang chủ và khung trang chung

Ba chỗ đổi, trên mọi trang web: nút "Chat with us" (header và menu mobile) mở bảng chọn app; footer có cột Help và hai link pháp lý; footer có thêm WeChat. Riêng trang chủ, nút nổi nhường nút gửi của thanh nhắn tin [29] (AC16).

```text
USR-HOME01 · Trang chủ và khung trang chung · header và footer, desktop từ 900 px
+--------------------------------------------------------------------------------------+
| Lantern Drivers   Routes  Day trips                  (moon) EN v  [6] (Chat with us) |
+--------------------------------------------------------------------------------------+
| [14] Lantern Drivers     [16] POPULAR ROUTES  [31] POPULAR DAY TRIPS  [18] HELP      |
|      mô tả                    ...                  ...                About us       |
| [15] (WhatsApp) (KakaoTalk)                                           How booking... |
|      (LINE) (WeChat) (Zalo)                                           FAQ            |
|      (Messenger) (Call)                                               Cancellation...|
|                                                                       Contact        |
|--------------------------------------------------------------------------------------|
| [19] (c) 2027 Lantern Drivers       [20] (sáng)(tối)(máy)     [21] Privacy  Terms    |
+--------------------------------------------------------------------------------------+
```

```text
USR-HOME01 · Trang chủ và khung trang chung · header, menu mobile và footer, 390 px
+--------------------------------------+
| Lantern Drivers  EN  [6] (chat) [=]  |
+--------------------------------------+
| [30] menu mobile đang mở:            |
|      Routes, Day trips               |
|      (Chat with us), cùng nút header |
+--------------------------------------+
| [14] Lantern Drivers, mô tả          |
| [15] (WhatsApp) (KakaoTalk) (LINE)   |
|      (WeChat) (Zalo) (Messenger)     |
|      (Call)                          |
| [16] POPULAR ROUTES  [31] DAY TRIPS  |
| [18] HELP: About us, How booking     |
|      works, FAQ, Cancellation        |
|      policy, Contact                 |
| [19] (c) 2027 [20] (sáng)(tối)(máy)  |
| [21] Privacy policy   Terms          |
+--------------------------------------+
```

```yaml
screen: USR-HOME01
route: /{locale}
blocks:
  6:
    name: Nút "Chat with us"
    type: button
    content: >-
      Giữ kiểu hiện có (nút ở header từ 900 px, nút tròn chỉ có icon ở mobile, nút rộng trong menu mobile).
    behavior: >-
      Mở USR-BOOK01 thay cho mở WhatsApp. Khi JS chưa tải, đây là link tới /{locale}/contact. Khi không kênh nào hiện thì
      nút không có.
    a11y: aria-haspopup="dialog". Đóng bảng thì focus về đúng nút đã mở nó; mở từ menu mobile thì menu đóng trước, focus về nút "Open menu".
    ac: [AC12, AC13]
  14:
    name: Thương hiệu ở footer
    type: text
    content: Wordmark và mô tả hiện có. Tên thương hiệu lấy từ ADM-SET04.
    ac: [AC26]
  15:
    name: Nút kênh ở footer
    type: list
    content: >-
      .ld-chat--sm. Thứ tự cố định: WhatsApp, KakaoTalk, LINE, WeChat, Zalo, Messenger, Call. Thêm WeChat (chấm #07c160).
      Chỉ có kênh đang hiện.
    behavior: >-
      WhatsApp, Messenger, LINE mở tab mới với tin nhắn mở đầu của ngôn ngữ trang (không thêm tên tuyến hay tour). Zalo,
      KakaoTalk và Call mở không có tin. WeChat mở USR-BOOK01 ở mục WeChat; khi JS chưa tải là link tới Contact.
    ac: [AC4, AC14, AC15]
  16:
    name: Cột "Popular routes"
    type: list
    content: Giữ như cũ.
    ac: [AC4]
  18:
    name: Cột "Help"
    type: list
    content: >-
      Tiêu đề "HELP" kiểu cột của footer. Link theo thứ tự: About us, How booking works, FAQ, Cancellation policy, Contact,
      chữ theo ngôn ngữ trang. Lưới 5 cột từ 900 px, 2 cột dưới 900 px như hiện có.
    a11y: nav có tên là "Help"; link cao ít nhất 44 px dưới 900 px; trang đang xem có aria-current="page".
    ac: [AC4]
  19:
    name: Dòng bản quyền
    type: text
    content: Giữ như cũ.
    ac: [AC4]
  20:
    name: Chọn giao diện sáng, tối, máy
    type: control
    content: Giữ như cũ.
    ac: [AC27]
  21:
    name: Link "Privacy policy" và "Terms"
    type: list
    content: Hiện ở dòng cuối của footer trên mọi trang, chữ theo ngôn ngữ trang.
    a11y: Vùng bấm cao ít nhất 44 px dưới 900 px.
    ac: [AC4]
  30:
    name: Menu mobile
    type: dialog
    content: Giữ như cũ; nút "Chat with us" trong menu theo [6].
    ac: [AC12]
  31:
    name: Cột "Popular day trips"
    type: list
    content: Giữ như cũ.
    ac: [AC4]
```

### USR-BOOK01 · Nút liên hệ nổi và bảng chọn app

![USR-BOOK01 · Bảng chọn app · desktop 1440](design/USR-BOOK01-desktop.png)
![USR-BOOK01 · Bảng chọn app · mobile 390](design/USR-BOOK01-mobile.png)
![USR-BOOK01 · Mục WeChat đang mở · mobile 390](design/USR-BOOK01-mobile-wechat.png)
![USR-BOOK01 · Bảng tiếng Hàn · mobile 390](design/USR-BOOK01-mobile-ko.png)

```yaml
screen: USR-BOOK01
route: /{locale}/*
claude-design: https://claude.ai/artifact/3M5RRutoYYqjqPYXawRRV2
prototype: design/USR-BOOK01.html
blocks:
  1:
    name: Nút nổi "Chat"
    type: button
    content: >-
      Góc dưới phải, nền --blue, chữ trắng, shadow-blue. Từ 900 px: viên cao 56, right và bottom 24, icon chat 22 và chữ
      "Chat". Dưới 900 px: tròn 56 x 56, right và bottom 16 (cộng safe-area), chữ ẩn cho mắt. Khi bảng mở trên desktop:
      icon ×, chữ giữ nguyên.
    behavior: >-
      Bật và tắt bảng. Có trên mọi trang, kể cả 404. Ẩn: (a) USR-ROUT02 và USR-TRIP02 dưới 900 px; (b) USR-HOME01,
      USR-TRIP02 từ 900 px và USR-TRIP03 trong lúc nút gửi của form WhatsApp đang hiện trên màn hình. Ẩn là không thấy,
      không focus được, không đổi bố cục. Không đè lên chữ cuối trang: dưới 900 px trang chừa 80 px ở đáy footer. Không
      kênh nào hiện thì không có nút. Khi JS chưa tải, nút là link tới /{locale}/contact.
    states:
      đang mở: aria-expanded="true".
      hover: nền --blue-hover.
      focus: vòng focus-ring.
    a11y: aria-label "Chat with us" (theo ngôn ngữ trang), aria-haspopup="dialog", aria-expanded. Không có hiệu ứng nhấp nháy.
    ac: [AC12, AC16]
  2:
    name: Đầu bảng
    type: header
    content: H2 "Chat with us" và nút × 44 px.
    behavior: >-
      Mở bằng nút nổi, "Chat with us" hay một nút WeChat. Đóng bằng ×, Esc, nút nổi, bấm ra ngoài (desktop) hay bấm lớp
      tối (mobile). Đóng rồi focus về nút đã mở.
    a11y: >-
      role="dialog", aria-labelledby là H2. Mở thì focus vào ×. Desktop: aria-modal="false", không khoá trang. Mobile:
      aria-modal="true", Tab chạy vòng trong bảng, trang sau không cuộn, phần sau bảng bị ẩn với trình đọc màn hình.
    ac: [AC13]
  3:
    name: Câu giới thiệu
    type: text
    content: >-
      body-sm ink-muted, chuỗi "chooser.intro". Không hứa tin soạn sẵn cho mọi app.
    ac: [AC12]
  4:
    name: App gợi ý
    type: list
    content: >-
      Nhãn "Suggested for you" và một hàng lớn (cao tối thiểu 64, nền --blue-tint, viền --line, radius-md, chấm 44): tên app
      16/22 700, số hay ID 13/18 600 ink-muted (viết như trên thẻ của Contact: "+84 …", LINE là "@<id>"), icon cuối: mũi tên
      mở ngoài, mã QR (WeChat) hay điện thoại (Call). App đầu tiên đang hiện theo thứ tự của ngôn ngữ trang.
    behavior: >-
      Như hàng của [5].
    a11y: Cả hàng là một link (hay nút với WeChat), tên đọc "WhatsApp, +84 …, mở tab mới".
    ac: [AC12, AC14]
  5:
    name: Các app khác
    type: list
    content: >-
      Nhãn "Other apps" rồi mỗi app một hàng cao tối thiểu 52, chấm 36, hover nền --bg-alt. Thứ tự: en và fr WhatsApp,
      Messenger, KakaoTalk, LINE, WeChat, Zalo, Call; vi Zalo, Messenger, WhatsApp, KakaoTalk, LINE, WeChat, Call; ko
      KakaoTalk, WhatsApp, LINE, Messenger, WeChat, Zalo, Call; ja LINE, WhatsApp, Messenger, KakaoTalk, WeChat, Zalo, Call;
      zh WeChat, WhatsApp, LINE, Messenger, KakaoTalk, Zalo, Call. Kênh không hiện thì bỏ, không có hàng mờ. Chỉ còn một
      kênh thì không có nhãn "Other apps". Số hay ID xuống dòng khi dài.
    behavior: >-
      Link mở tab mới. WhatsApp, Messenger, LINE mang tin nhắn mở đầu của ngôn ngữ trang; trang tuyến và tour thêm dòng tên
      tuyến hay tour (và dòng tóm tắt tiếng Anh khi trang khác /en). Chọn app gửi generate_lead (lead_source là app,
      lead_location là nơi mở bảng); chỉ mở bảng thì không gửi. Bảng giữ mở sau khi chọn.
    ac: [AC12, AC14, AC17]
  6:
    name: Mục WeChat đang mở
    type: panel
    content: >-
      Bấm hàng WeChat (hay mở bảng từ một nút WeChat): hàng đổi nền --bg-alt, icon cuối thành mũi tên xuống, bên dưới là ô
      QR trắng rộng 140 px ở cả desktop và mobile, cao theo ảnh, không cắt, kế đó là câu "chooser.wechatHint", ID
      15/22 700, nút [7] và dòng "In WeChat: tap +, then Scan". Dưới 360 px ô QR nằm trên, chữ và nút nằm dưới. Không có ảnh
      QR thì chỉ có ID và Copy ID, không có câu nói quét mã. Bấm hàng lần nữa thì gập.
    behavior: >-
      Ảnh QR chỉ tải khi mục mở lần đầu. Mở mục là một generate_lead (lead_source wechat).
    states:
      ảnh đang tải: Ô trống 140 x 140 nền trắng.
      ảnh lỗi: Ẩn ô, giữ ID và Copy ID.
    a11y: Hàng là nút có aria-expanded. Ảnh có alt "WeChat QR code". Mở bảng từ nút WeChat thì focus vào hàng WeChat và mục cuộn vào tầm nhìn.
    ac: [AC15, AC17, AC24]
  7:
    name: Nút "Copy ID"
    type: button
    content: .ld-btn--secondary sm với icon chép.
    behavior: >-
      Chép ID vào clipboard. Trong bảng không gửi thêm sự kiện. Ở trang Contact (USR-INFO02.5) thì gửi generate_lead.
    states:
      đã chép: Chữ đổi thành "Copied" với icon check trong 2 giây.
      lỗi chép: Chữ "Copy failed. Press and hold the ID to copy it." dưới nút; ID chọn được bằng tay.
    a11y: role="status" đọc "ID copied". Không có JS thì ẩn nút.
    ac: [AC10, AC15, AC17]
  8:
    name: Lớp tối và tay nắm
    type: overlay
    content: >-
      Dưới 900 px: lớp --scrim, bảng trượt từ đáy, bo góc trên radius-xl, cao tối đa 86% màn hình và cuộn bên trong, vạch
      tay nắm 40 x 4 màu --line (trang trí, không kéo được). Từ 900 px: bảng 380 px neo góc dưới phải phía trên nút, cao tối
      đa min(660px, 100dvh - 112px), cuộn bên trong, không lớp tối.
    behavior: Trượt trong dur-base; giảm chuyển động thì hiện ngay.
    ac: [AC12, AC13]
```

### USR-INFO01 · Giới thiệu

![USR-INFO01 · Giới thiệu · desktop 1440](design/USR-INFO01-desktop.png)
![USR-INFO01 · Giới thiệu · mobile 390](design/USR-INFO01-mobile.png)

```yaml
screen: USR-INFO01
route: /{locale}/about
claude-design: https://claude.ai/artifact/3M5RRutoYYqjqPYXawRRV2
prototype: design/USR-INFO01.html
blocks:
  1:
    name: Breadcrumb
    type: nav
    content: '"Home / About us", 14/22 600 ink-muted, dấu "/" ink-faint. Home là link.'
    a11y: nav aria-label "Breadcrumb", mục cuối aria-current="page", vùng bấm 44 px.
    ac: [AC6, AC27]
  2:
    name: Tiêu đề trang
    type: heading
    content: >-
      H1 của admin ({brand} được thay), class display 56/60 800, rộng tối đa 14ch; dưới 900 px 36/40.
    ac: [AC6]
  3:
    name: Câu dẫn
    type: text
    content: >-
      Chữ trước mục ## đầu tiên, lead 18/29 ink-muted, rộng tối đa 60ch. Không có chữ trước ## thì không có khối này.
    ac: [AC6]
  4:
    name: Ảnh của trang
    type: image
    content: >-
      Ảnh admin tải lên, radius-xl. Từ 900 px: cột phải 440 px, tỉ lệ 4:5. Dưới 900 px: dưới chữ, tỉ lệ 4:3. Cắt theo
      object-fit cover.
    states:
      chưa có ảnh: Dải màu ld-photo, aria-hidden, không nhãn, không ảnh vỡ.
    a11y: >-
      alt cố định "about.photoAlt" ("Our drivers with their cars"), dịch theo ngôn ngữ trang; ảnh tải lên khác chủ đề đó thì
      sửa chuỗi trong file ngôn ngữ. Không có ảnh thì không có alt.
    ac: [AC6, AC27]
  5:
    name: Bốn điểm mạnh
    type: list
    content: >-
      .ld-trust-strip: 4 ô, mỗi ô ô icon 40 (nền blue-tint), tiêu đề 15/20 600 và chữ 13/18 ink-muted: xe, thẻ giá, chat,
      bảng tên. Chuỗi "about.strength*". Từ 900 px 4 cột; dưới 900 px 2 x 2; đến 420 px 1 cột. Là ul.
    ac: [AC6]
  6:
    name: Các mục của bạn
    type: content
    content: >-
      Mỗi mục ## của admin: lưới 320px | 1fr (dưới 900 px một cột), H2 bên trái, nội dung Markdown bên phải (### là H3).
      Trích dẫn ">" hiện 22/32 600, cách trên 24 px, vạch trên 2 px màu --accent. Không có kiểu riêng cho tên người dưới lời
      trích: người viết ghi tên ở đoạn thường sau trích dẫn. Bản nháp không có trích dẫn.
    states:
      "không có mục ##": Không có khối này.
    ac: [AC6, AC2]
  7:
    name: Where we drive
    type: list
    content: >-
      H2 "Where we drive", một câu, và 5 viên link cao 44 px có icon ghim: Da Nang, Hoi An, Hue, Quang Tri, Quang Binh (chuỗi
      cố định, theo ngôn ngữ). Xuống dòng khi hẹp.
    behavior: Mỗi viên mở /{locale}/routes.
    states:
      hover: viền và chữ --blue-text.
    ac: [AC6]
  8:
    name: Dải kêu gọi
    type: cta
    content: >-
      .ld-cta nền --blue đặc: H2 "Plan your trip with us", một câu, và nút kênh (.ld-chat) theo thứ tự của footer, gồm Call
      khi kênh gọi điện đang hiện. Dưới 900 px nút nằm dưới chữ.
    behavior: Như USR-HOME01.15.
    states:
      không kênh nào hiện: Không có khối này.
    ac: [AC6, AC14, AC15]
```

### USR-INFO02 · Liên hệ

![USR-INFO02 · Liên hệ · desktop 1440](design/USR-INFO02-desktop.png)
![USR-INFO02 · Liên hệ · mobile 390](design/USR-INFO02-mobile.png)

```yaml
screen: USR-INFO02
route: /{locale}/contact
claude-design: https://claude.ai/artifact/3M5RRutoYYqjqPYXawRRV2
prototype: design/USR-INFO02.html
blocks:
  1:
    name: Breadcrumb
    type: nav
    content: '"Home / Contact", như USR-INFO01.1.'
    ac: [AC27]
  2:
    name: Tiêu đề và câu dẫn
    type: heading
    content: >-
      H1 "Contact us" và câu dẫn "contact.lead". Khi kênh gọi điện không hiện, dùng "contact.leadNoPhone" (bỏ "or call").
    ac: [AC10]
  3:
    name: Tiêu đề mục kênh
    type: heading
    content: H2 cỡ h3 "Chat apps and phone", hay "Chat apps" khi không có kênh gọi điện.
    ac: [AC10]
  4:
    name: Thẻ kênh
    type: list
    content: >-
      Lưới 2 cột (dưới 600 px một cột), thẻ cao tối thiểu 76, radius-lg, viền --line: chấm 40, tên 17/24 700, số hay ID 14/20
      600 ink-muted (xuống dòng khi dài), mũi tên (điện thoại với Call). Thứ tự của bản vẽ: WhatsApp, Zalo, Messenger,
      KakaoTalk, LINE, Call us, rồi WeChat [5]. Số viết "+84 …", LINE viết "@<id>".
    behavior: >-
      Cả thẻ là link mở tab mới (Call là tel:), mang tin nhắn mở đầu như USR-HOME01.15.
    states:
      không kênh nào hiện: Không có [3], [4], [5], và không có [8].
      hover: viền --blue-text.
      focus: vòng focus-ring.
    ac: [AC10, AC14]
  5:
    name: Thẻ WeChat
    type: card
    content: >-
      Chiếm cả hàng: chấm, ô QR trắng rộng 160 px (dưới 600 px: 120 px), cao theo ảnh, không cắt; tên "WeChat", câu
      "contact.wechatHint", ID 15/22 700 và nút Copy ID (như USR-BOOK01.7).
    behavior: >-
      Ảnh QR tải lười. Copy ID gửi generate_lead (lead_source wechat). Không có JS thì ẩn nút Copy ID. qa quét thử trên web
      một ảnh thật mà WeChat lưu ra (AC24).
    states:
      không có ảnh QR: Chỉ ID và Copy ID, câu đổi thành "contact.wechatHintNoQr".
    a11y: alt "WeChat QR code"; sau khi chép, role="status" đọc "ID copied".
    ac: [AC10, AC24]
  6:
    name: Địa chỉ và giờ
    type: card
    content: >-
      Thẻ radius-lg: H2 cỡ h3 "Address and hours", dl gồm "Address" (chuỗi admin, nguyên văn, không thêm gì), "We reply"
      ("Every day, 06:00–22:00 (GMT+7)": chữ theo ngôn ngữ trang, giờ viết 24 giờ "06:00–22:00" ở mọi ngôn ngữ), "Email"
      (link mailto). Mỗi dòng có icon. Từ 900 px là cột phải 460 px; hẹp hơn nằm dưới kênh.
    states:
      thiếu một ô: Ẩn đúng dòng đó.
      thiếu cả ba: Ẩn thẻ.
    ac: [AC10, AC26]
  7:
    name: Bản đồ và "Open in Google Maps"
    type: embed
    content: >-
      Khung 4:3 radius-lg viền --line. Khi chưa tải, khung là hình giữ chỗ nền --bg-alt với icon ghim và nút
      .ld-btn--secondary "Show map" ở giữa. Nút .ld-btn--secondary "Open in Google Maps" nằm ngay dưới khung, có cả trước và
      sau khi tải.
    behavior: >-
      iframe chỉ được tạo khi người dùng đã cuộn và khung đang trong tầm nhìn (IntersectionObserver, không chỉ
      loading="lazy"), hoặc khi bấm "Show map". Nhờ vậy AC11 đạt cả ở 1440 x 900, nơi khung đã ló ra ở màn đầu. "Open in
      Google Maps" là link thường trong HTML tới Google Maps theo địa chỉ, mở tab mới, dùng được cả khi khung bị chặn. Không
      có JS thì ẩn nút "Show map".
    states:
      thiếu địa chỉ hay link nhúng: Không có khung và cả hai nút.
      chưa tải: Hình giữ chỗ với "Show map".
    a11y: >-
      iframe có title "contact.mapTitle". Hai nút có vùng bấm cao 44 px. Bấm "Show map" thì focus chuyển vào khung.
    ac: [AC11, AC27]
  8:
    name: Dải kêu gọi
    type: cta
    content: >-
      Như USR-INFO01.8: H2 "Ready when you are", câu "contact.ctaText" (không hứa thời gian trả lời), nút kênh.
    ac: [AC10, AC15]
```

### USR-INFO03 · Cách đặt xe

![USR-INFO03 · Cách đặt xe · desktop 1440](design/USR-INFO03-desktop.png)
![USR-INFO03 · Cách đặt xe · mobile 390](design/USR-INFO03-mobile.png)

```yaml
screen: USR-INFO03
route: /{locale}/how-booking-works
claude-design: https://claude.ai/artifact/3M5RRutoYYqjqPYXawRRV2
prototype: design/USR-INFO03.html
blocks:
  1:
    name: Breadcrumb
    type: nav
    content: '"Home / How booking works", như USR-INFO01.1.'
    ac: [AC27]
  2:
    name: Tiêu đề và câu dẫn
    type: heading
    content: >-
      H1 của admin; chữ trước mục ## đầu tiên là câu dẫn.
    ac: [AC7]
  3:
    name: Dải bước
    type: list
    content: >-
      Mục ## đầu tiên: dải nền --bg-alt, padding 80 (48 dưới 900), H2, rồi .ld-steps: mỗi ### là một bước đánh số tự động (ol),
      số 48 px nền --blue, nối bằng gạch đứt 2 px --sky; 3 cột từ 900 px, một cột với cột số 48 px khi hẹp. Tiêu đề bước h4,
      chữ body ink-muted tối đa 34ch. Số bước theo số ### có trong nội dung.
    states:
      "mục đầu không có ###": Chữ hiện như đoạn văn thường trong dải.
    ac: [AC7]
  4:
    name: Thẻ thông tin
    type: cards
    content: >-
      Mỗi mục ## sau là một thẻ radius-lg, padding 32 (24 dưới 900): H2 cỡ h3, đoạn văn đầu (nếu có) ink-muted, rồi mỗi ### là
      một dòng: icon check 24 px màu --blue-text, tiêu đề 16/24 700, chữ 15/23 ink-muted, ngăn bằng vạch --line. Cùng một icon
      cho mọi dòng, không theo vị trí dòng. Link trong chữ (như tới Cancellation policy) màu --blue-text gạch chân. Lưới 2
      cột từ 900 px, một cột khi hẹp.
    states:
      "mục không có ###": Chữ hiện như đoạn văn thường, không mất chữ.
    a11y: Icon là trang trí (aria-hidden); tiêu đề dòng là H3.
    ac: [AC7, AC2]
  5:
    name: Dải kêu gọi
    type: cta
    content: >-
      H2 "Start with one message", câu "how.ctaText", nút kênh. Như USR-INFO01.8.
    states:
      không kênh nào hiện: Không có khối này.
    ac: [AC7]
```

### USR-INFO04 · FAQ

![USR-INFO04 · FAQ · desktop 1440](design/USR-INFO04-desktop.png)
![USR-INFO04 · FAQ · mobile 390](design/USR-INFO04-mobile.png)
![USR-INFO04 · FAQ tiếng Pháp · mobile 390](design/USR-INFO04-mobile-fr.png)

```yaml
screen: USR-INFO04
route: /{locale}/faq
claude-design: https://claude.ai/artifact/3M5RRutoYYqjqPYXawRRV2
prototype: design/USR-INFO04.html
blocks:
  1:
    name: Breadcrumb, H1 và câu dẫn
    type: heading
    content: >-
      "Home / FAQ", H1 "Questions and answers", câu dẫn "faq.lead".
    ac: [AC8]
  2:
    name: Chip nhóm
    type: nav
    content: >-
      4 chip cao 44 px theo thứ tự Booking, Prices and payment, Airport pickup, Cancellation and changes; xuống nhiều dòng khi
      hẹp. Chỉ có chip của nhóm đang có câu.
    behavior: Link neo tới nhóm (#id), có scroll-margin-top 24; không cần JS.
    a11y: nav aria-label "Groups of questions".
    ac: [AC8, AC27]
  3:
    name: Nhóm và câu hỏi
    type: accordion
    content: >-
      H2 cỡ h3 cho nhóm, các nhóm cách 48 px. Mỗi câu là details/summary gốc: dòng cao tối thiểu 64, câu 18/26 600 (17/24 dưới
      900), vạch dưới --line, ô tròn 32 px nền blue-tint có dấu "+" xoay thành "×" khi mở. Câu trả lời body ink-muted, link
      --blue-text đậm. Câu đầu trang mở sẵn (open).
    behavior: >-
      Mở và đóng bằng chuột, bàn phím (Enter, Space), không cần JS. Nhiều câu mở cùng lúc được. Thứ tự câu theo admin.
    states:
      không câu nào ở ngôn ngữ này: Hiện các câu tiếng Anh có lang="en"; trang noindex.
      câu tắt hay chưa dịch: Không hiện.
      giảm chuyển động: Dấu đổi không có hiệu ứng.
    ac: [AC8, AC9, AC27]
  4:
    name: Ô "Still have a question?"
    type: aside
    content: >-
      Ô radius-lg nền --bg-alt: H2 cỡ h4, câu "faq.askText", nút kênh (gồm Call khi hiện). Từ 900 px là cột phải 340 px;
      dưới 900 px nằm sau danh sách.
    behavior: Như USR-HOME01.15.
    states:
      không kênh nào hiện: Không có ô.
    ac: [AC8]
```

### USR-INFO05 · Trang chính sách

![USR-INFO05 · Trang chính sách · desktop 1440](design/USR-INFO05-desktop.png)
![USR-INFO05 · Trang chính sách · mobile 390](design/USR-INFO05-mobile.png)

Một mẫu cho ba trang: `policy` là `cancellation-policy`, `privacy-policy` hay `terms`.

```yaml
screen: USR-INFO05
route: /{locale}/{policy}
claude-design: https://claude.ai/artifact/3M5RRutoYYqjqPYXawRRV2
prototype: design/USR-INFO05.html
blocks:
  1:
    name: Breadcrumb và H1
    type: heading
    content: >-
      "Home / <tên trang>" và H1 của admin.
    ac: [AC1]
  2:
    name: Ngày cập nhật
    type: text
    content: >-
      Icon lịch và "Last updated: <ngày>" 14/22 600 ink-faint. Ngày là ngày lưu trang lần cuối (ở ngôn ngữ nào cũng được),
      tính theo giờ Việt Nam, viết dạng ngày dài của ngôn ngữ trang (Intl).
    a11y: Ngày trong thẻ time có datetime.
    ac: [AC1, AC18]
  3:
    name: Nút chuyển 3 trang
    type: nav
    content: >-
      Nhóm viên nền --bg-alt, radius-lg, padding 4: Cancellation policy, Privacy policy, Terms; trang đang xem nền --surface,
      chữ ink, shadow-sm. Xuống nhiều dòng khi hẹp. Vùng bấm 44 px.
    a11y: nav aria-label "Policies", trang đang xem aria-current="page".
    ac: [AC1, AC27]
  4:
    name: Mục lục "On this page"
    type: nav
    content: >-
      Danh sách link tới các ## theo thứ tự, vạch trái 2 px --line, chữ 15/22 600, cột 240 px. Chỉ có từ 900 px. Không tô mục
      đang đọc.
    behavior: Link neo, không cần JS; tiêu đề có scroll-margin-top 24.
    states:
      "không có ##": Không có mục lục, nội dung dùng một cột.
    a11y: nav aria-label "On this page".
    ac: [AC1]
  5:
    name: Nội dung
    type: content
    content: >-
      Markdown rút gọn, rộng tối đa 68ch, p và li 17/28 ink (16/26 dưới 900), H2 cỡ h3 cách trên 48, ul chấm --blue-text, link
      --blue-text gạch chân. HTML gõ vào hiện như chữ. Link chỉ /đường-dẫn (web thêm ngôn ngữ), https:// và mailto:. Có trong
      HTML của server.
    states:
      chưa có bản ngôn ngữ này: Hiện bản tiếng Anh trong khung có lang="en"; trang noindex. Không có thêm thông báo.
      api lỗi: Giữ bản cuối web lấy được.
    ac: [AC2, AC3, AC5]
  6:
    name: Ô liên hệ
    type: note
    content: >-
      Ô nền --bg-alt radius-lg cách trên 48: "Questions about this policy?" (trang Terms: "Questions about these terms?") và
      nút secondary "Contact us" có icon chat.
    behavior: Mở /{locale}/contact.
    ac: [AC1, AC3]
```

### USR-ROUT02 · Trang tuyến

Chỉ đổi khối "Book by chat", thanh liên hệ và dải kêu gọi: thêm WeChat, đổi thứ tự của thanh theo ngôn ngữ, tin nhắn mở đầu có tên tuyến. Nút nổi ẩn dưới 900 px; từ 900 px nút nổi có, kể cả khi khối "Book by chat" đang hiện (khối đó không phải form WhatsApp).

```text
USR-ROUT02 · Trang tuyến · khối Book by chat và dải kêu gọi, 1440 px
+-------------------------------------------+---------------------------+
| (đầu trang)                               | [12] Book by chat         |
|                                           | (WhatsApp)(KakaoTalk)...  |
|                                           | (LINE)(WeChat)(Zalo)...   |
+-------------------------------------------+---------------------------+
| [19] dải kêu gọi: nút kênh, có WeChat                                 |
+-----------------------------------------------------------------------+
```

```text
USR-ROUT02 · Trang tuyến · thanh liên hệ cố định, 390 px
+--------------------------------------+
| (nội dung trang)                     |
| [19] dải kêu gọi: nút kênh, có WeChat|
+--------------------------------------+
| [21] (app 1)(app 2)(app 3)> cuộn     |
+--------------------------------------+
```

```yaml
screen: USR-ROUT02
route: /{locale}/routes/{slug}
blocks:
  12:
    name: Book by chat
    type: list
    content: >-
      Như PCAR-140 (chỉ từ 900 px), thêm WeChat theo thứ tự của footer (USR-HOME01.15).
    behavior: Như [19].
    ac: [AC14, AC15]
  19:
    name: Dải kêu gọi
    type: cta
    content: >-
      Như PCAR-140, thêm WeChat theo thứ tự của footer (USR-HOME01.15).
    behavior: >-
      WhatsApp, Messenger, LINE mang tin nhắn mở đầu và tên tuyến (thêm dòng tiếng Anh khi trang khác /en). WeChat mở
      USR-BOOK01 ở mục WeChat.
    ac: [AC14, AC15]
  21:
    name: Thanh liên hệ cố định
    type: bar
    content: >-
      Dưới 900 px như PCAR-140; thêm WeChat; thứ tự app theo ngôn ngữ trang (bảng của USR-BOOK01.5); app đầu là nút chính,
      phần còn lại cuộn ngang trong thanh như hiện có. Kênh không hiện thì không có.
    behavior: >-
      Tin nhắn như [19]. WeChat mở USR-BOOK01 ở mục WeChat (link tới Contact khi JS chưa tải). Trang không có nút nổi khi
      thanh hiện.
    states:
      không kênh nào hiện: Không có thanh, và không có nút nổi.
    ac: [AC14, AC15, AC16]
```

### USR-TRIP02 · Trang tour

Cùng đổi như USR-ROUT02. Thêm: từ 900 px, nút nổi ẩn khi nút "Message on WhatsApp" của form đang hiện.

```text
USR-TRIP02 · Trang tour · nút nổi và form, 1440 px
+-------------------------------------------+---------------------------+
| (nội dung tour)                           | [15] form WhatsApp        |
|                                           | [20 Message on WhatsApp]  |
+-------------------------------------------+---------------------------+
| [23] dải kêu gọi: nút kênh, có WeChat                                 |
+-----------------------------------------------------------------------+
  Nút nổi: ẩn khi [20] trong màn hình; hiện lại khi đã cuộn qua.
```

```text
USR-TRIP02 · Trang tour · thanh liên hệ cố định, 390 px
+--------------------------------------+
| [15] form, [20 Message on WhatsApp]  |
| [23] dải kêu gọi                     |
+--------------------------------------+
| [25] (app 1)(app 2)(app 3)> cuộn     |
+--------------------------------------+
```

```yaml
screen: USR-TRIP02
route: /{locale}/day-trips/{slug}
blocks:
  15:
    name: Form WhatsApp
    type: form
    content: Như PCAR-104, giữ tin nhắn riêng của form. Không đổi.
    ac: [AC16]
  20:
    name: Nút "Message on WhatsApp"
    type: button
    content: Không đổi. Từ 900 px, khi nút này trong màn hình thì nút nổi ẩn.
    behavior: >-
      Theo dõi bằng IntersectionObserver; nút nổi hiện lại khi nút này ra khỏi màn hình, cả khi cuộn lên trên.
    ac: [AC16]
  23:
    name: Dải kêu gọi
    type: cta
    content: Thêm WeChat; tin nhắn mở đầu thêm dòng tên tour (như USR-ROUT02.19).
    ac: [AC14, AC15]
  25:
    name: Thanh liên hệ cố định
    type: bar
    content: >-
      Như USR-ROUT02.21, với tên tour. Ở /en tin kết thúc bằng "• Tour: <tên tour>", không có dòng tóm tắt.
    ac: [AC14, AC15, AC16]
```

### USR-TRIP03 · Thuê xe theo giờ

Trang này không có thanh cố định, nên có nút nổi (cả dưới 900 px), ẩn khi nút gửi của form đang hiện.

```text
USR-TRIP03 · Thuê xe theo giờ · nút nổi và form, 390 px
+--------------------------------------+
| [14] form WhatsApp                   |
| [20 Message on WhatsApp]             |
| [22] dải kêu gọi: kênh, có WeChat    |
+--------------------------------------+
  Nút nổi: ẩn khi [20] trong màn hình; hiện lại khi đã cuộn qua.
```

```yaml
screen: USR-TRIP03
route: /{locale}/hourly-car-hire
blocks:
  14:
    name: Form WhatsApp
    type: form
    content: Như PCAR-104, giữ tin nhắn riêng. Không đổi.
    ac: [AC16]
  20:
    name: Nút "Message on WhatsApp"
    type: button
    content: Không đổi.
    behavior: Khi nút này trong màn hình thì nút nổi ẩn; ra khỏi thì hiện lại.
    ac: [AC16]
  22:
    name: Dải kêu gọi
    type: cta
    content: Thêm WeChat theo thứ tự của footer; tin nhắn mở đầu không thêm tên nào.
    ac: [AC14, AC15]
```

### ADM-INFO01 · Trang thông tin

![ADM-INFO01 · Trang thông tin · desktop 1440](design/ADM-INFO01-desktop.png)
![ADM-INFO01 · Trang thông tin · mobile 390](design/ADM-INFO01-mobile.png)

Shell (sidebar, thanh trên, ngăn kéo mobile) như ADM-ROUT01.1 và .2. Sidebar: nhóm Nội dung thêm "Trang thông tin" (icon trang giấy) sau "Thuê theo giờ"; nhóm Cài đặt có "Theme dịp lễ", "Tỷ giá", "Thương hiệu", "Kênh liên hệ". Mục "Trang thông tin" đang xem ở cả ba màn INFO.

Đường dẫn của năm màn admin mới: `/pages`, `/pages/:pageId`, `/pages/faq`, `/settings/contact-channels`, `/settings/brand`. sa giữ hay đổi trong plan; đổi thì sửa cột Route ở bảng Screens, dòng `route:` và `docs/design-system/screens.md`.

```yaml
screen: ADM-INFO01
route: /pages
claude-design: https://claude.ai/artifact/3M5RRutoYYqjqPYXawRRV2
prototype: design/ADM-INFO01.html
blocks:
  1:
    name: Tiêu đề "Trang thông tin"
    type: heading
    content: >-
      H1 và mô tả "Các trang giới thiệu, cách đặt xe và chính sách trong footer của web. Sửa xong, web cập nhật sau vài giây."
    ac: [AC18]
  2:
    name: Tab "Trang" và "Câu hỏi thường gặp"
    type: tabs
    content: >-
      Hai tab là link (/pages và /pages/faq), tab sau có số câu hỏi. Tab đang xem gạch dưới --accent.
    a11y: nav với aria-current="page" ở tab đang xem; vùng bấm 44 px.
    ac: [AC18, AC20]
  3:
    name: Danh sách 5 trang
    type: table
    content: >-
      Thẻ "5 trang". Cột: Trang (tên tiếng Việt đậm, tên tiếng Anh nhỏ), Đường dẫn (chữ mono), Nội dung theo ngôn ngữ (6 mã,
      xanh là đã có, vòng viền là chưa), Sửa lần cuối (24/12/2026 10:42), Sửa. Dưới 761 px mỗi trang một khối xếp dọc, không
      cuộn ngang. Trang: Giới thiệu, Cách đặt xe, Chính sách hủy, Chính sách quyền riêng tư, Điều khoản.
    states:
      đang tải: Ba dòng .skeleton, aria-busy.
      lỗi tải: >-
        .alert "Chưa tải được danh sách trang. Kiểm tra mạng rồi thử lại." kèm "Thử lại"; 401 về ADM-AUTH01, 403 sang ADM-ERR02.
    a11y: >-
      Cả nhóm mã có aria-label "Đã có nội dung: English, Tiếng Việt…; chưa có: …"; không chỉ màu (có kiểu viền).
    ac: [AC18]
  4:
    name: Nút "Sửa"
    type: link
    content: .btn--sm có icon bút.
    behavior: Mở ADM-INFO02 của trang đó.
    a11y: aria-label "Sửa trang Giới thiệu".
    ac: [AC18]
  5:
    name: Ghi chú về trang Liên hệ
    type: text
    content: >-
      "Trang Liên hệ lấy kênh, địa chỉ và giờ từ Cài đặt → Kênh liên hệ." với "Cài đặt → Kênh liên hệ" là link sang
      ADM-SET03.
    ac: [AC18]
```

### ADM-INFO02 · Sửa một trang

![ADM-INFO02 · Sửa một trang · desktop 1440](design/ADM-INFO02-desktop.png)
![ADM-INFO02 · Sửa một trang · mobile 390](design/ADM-INFO02-mobile.png)

```yaml
screen: ADM-INFO02
route: /pages/:pageId
claude-design: https://claude.ai/artifact/3M5RRutoYYqjqPYXawRRV2
prototype: design/ADM-INFO02.html
blocks:
  1:
    name: Quay lại, tiêu đề và "Xem trên web"
    type: header
    content: >-
      .back-link "Trang thông tin", H1 tên trang tiếng Việt, "Hiện ở /cancellation-policy và trong footer của web.", nút
      .btn "Xem trên web".
    behavior: >-
      "Xem trên web" mở trang tiếng Anh trên web ở tab mới. Quay lại khi có thay đổi chưa lưu thì hỏi bằng ConfirmDialog
      "Bỏ thay đổi chưa lưu?" (Ở lại, Bỏ thay đổi).
    ac: [AC18]
  2:
    name: Tab ngôn ngữ
    type: tabs
    content: >-
      LanguageTabs theo EN VI KO ZH JA FR: tick xanh đã đủ, vòng rỗng chưa có, chấm lỗi khi có ô sai. Mô tả "Mỗi ngôn ngữ
      một bản. Dấu xanh: đã có nội dung."
    ac: [AC18, AC19]
  3:
    name: Tiêu đề trang (H1)
    type: input
    content: .field nhãn "Tiêu đề trang (H1)".
    validation: >-
      EN bắt buộc: "Điền tiêu đề tiếng Anh." Ngôn ngữ khác đủ cả ba ô hoặc trống cả ba: "Điền đủ tiêu đề, mô tả và nội dung,
      hoặc để trống cả ba."
    ac: [AC19]
  4:
    name: Mô tả cho Google
    type: textarea
    content: >-
      Bộ đếm "118 / 160" và gợi ý "Hiện dưới tiêu đề trong kết quả tìm kiếm." Quá 160 thì .field__counter--over "Quá dài".
    validation: 'Như [3]; quá 160 ký tự: "Mô tả tối đa 160 ký tự."'
    ac: [AC19]
  5:
    name: Nội dung Markdown
    type: textarea
    content: >-
      Thanh công cụ H2, H3, B, danh sách chấm, danh sách số, link; nút đoạn "Soạn | Xem trước"; vùng gõ cao tối thiểu 300 px
      (260 ở mobile). Gợi ý theo loại trang: chính sách "## là tiêu đề mục, - là một dòng danh sách. Web tạo mục lục On this
      page từ các tiêu đề ##."; Giới thiệu "Đoạn trước ## đầu tiên là câu dẫn dưới tiêu đề."; Cách đặt xe "Mục ## đầu tiên
      thành các bước, mỗi ### một bước. Mỗi mục ## sau là một thẻ, mỗi ### một dòng."
    behavior: >-
      Nút công cụ chèn cú pháp Markdown vào chỗ con trỏ hay quanh chữ đang chọn. Xem trước hiện đúng như web vẽ (cùng quy
      tắc cắt Markdown), không chạy HTML gõ vào.
    validation: >-
      Như [3]. Link sai dạng: "Link chỉ nhận /đường-dẫn, https:// hay mailto:."
    a11y: >-
      Thanh công cụ role="toolbar" aria-label "Định dạng", mũi tên đi giữa các nút; mỗi nút có aria-label (Tiêu đề mục, Tiêu đề
      nhỏ, Đậm, Danh sách, Danh sách số, Link). "Soạn | Xem trước" là nhóm aria-label "Chế độ" có aria-pressed.
    ac: [AC19]
  6:
    name: Thẻ "Ngôn ngữ"
    type: card
    content: >-
      "4 trên 6 ngôn ngữ có nội dung.", mỗi ngôn ngữ một pill "Có nội dung" (xanh) hay "Chưa có" (cam), và ghi chú "Ngôn ngữ
      chưa có nội dung: web hiện bản tiếng Anh và báo Google không lập chỉ mục trang đó." Từ 1180 px ở cột phải 320 px.
    ac: [AC18]
  7:
    name: Thẻ "Ngày cập nhật"
    type: card
    content: >-
      Chỉ ở ba trang chính sách: '"Last updated" trên web tự đổi thành ngày bạn bấm Lưu.' và "Hiện trên web <ngày>".
    ac: [AC18]
  8:
    name: Thẻ "Ảnh của trang"
    type: upload
    content: >-
      Chỉ ở trang Giới thiệu, không có trong ảnh vẽ: ImageUpload đang dùng ở các form khác (xem trước 160 x 120, "Chọn ảnh",
      "Đổi ảnh", "Gỡ"), gợi ý "JPEG hoặc PNG, tối đa 10 MB. Nên dùng ảnh có cạnh dài khoảng 3.000 px; hệ thống tự thu nhỏ về
      2.048 px." và "Web cắt 4:5 trên desktop, 4:3 trên mobile." Nằm ở cột phải, trên thẻ Ngôn ngữ.
    states:
      đang tải lên: Chữ "Đang tải lên…", nút Lưu bị khóa.
      lỗi: 'Theo ImageUpload: sai loại hay quá 10 MB, ảnh đang dùng không đổi.'
    ac: [AC6, AC19]
  9:
    name: Thanh Lưu dính đáy
    type: bar
    content: >-
      Viên .glass dính đáy (dưới 761 px radius 22): trạng thái, "Hủy thay đổi", "Lưu" (primary). Trạng thái "Đã lưu lúc 10:42"
      hay "Có thay đổi chưa lưu ở EN" (liệt kê mọi ngôn ngữ đã đổi).
    behavior: >-
      Lưu cả trang (mọi ngôn ngữ và ảnh) một lần; web theo trong 30 giây. "Hủy thay đổi" trả lại bản đang lưu. Rời trang khi
      chưa lưu thì như [1].
    states:
      đang lưu: '"Đang lưu…", nút khóa.'
      ô sai: >-
        .alert-summary "Có 2 lỗi, chưa lưu." đầu form, link tới từng ô; mở tab ngôn ngữ chứa ô sai; không gì được lưu.
      lỗi: '"Chưa lưu được. Kiểm tra mạng rồi bấm Lưu lần nữa."; 401 về ADM-AUTH01; 403 "Tài khoản này không có quyền sửa trang."'
      đã lưu: Thanh trên hiện "Đã lưu lúc <giờ> · web cập nhật sau vài giây" (role="status").
    a11y: Thanh không che ô đang focus (trang có padding đáy bằng chiều cao thanh).
    ac: [AC18, AC19, AC30]
```

### ADM-INFO03 · Câu hỏi thường gặp

![ADM-INFO03 · Danh sách câu hỏi · desktop 1440](design/ADM-INFO03-desktop.png)
![ADM-INFO03 · Danh sách câu hỏi · mobile 390](design/ADM-INFO03-mobile.png)
![ADM-INFO03 · Hộp thoại sửa · desktop 1440](design/ADM-INFO03-edit-desktop.png)
![ADM-INFO03 · Hộp thoại sửa · mobile 390](design/ADM-INFO03-edit-mobile.png)

```yaml
screen: ADM-INFO03
route: /pages/faq
claude-design: https://claude.ai/artifact/3M5RRutoYYqjqPYXawRRV2
prototype: design/ADM-INFO03.html
blocks:
  1:
    name: Tiêu đề và nút "Thêm câu hỏi"
    type: header
    content: >-
      Như ADM-INFO01.1 và .2, thêm nút primary "Thêm câu hỏi" ở góc phải (dưới 761 px rộng hết khung).
    behavior: Mở hộp thoại [5] trống.
    ac: [AC20]
  2:
    name: Lọc theo nhóm
    type: filter
    content: >-
      Chip "Tất cả 9, Đặt xe 3, Giá và thanh toán 3, Đón sân bay 2, Hủy và thay đổi 1", xuống dòng khi hẹp.
    behavior: Lọc danh sách ngay trên trang, không tải lại.
    a11y: Nút có aria-pressed; role="status" đọc "3 câu hỏi".
    states:
      nhóm trống: '"Nhóm này chưa có câu hỏi." và nút "Thêm câu hỏi".'
    ac: [AC20]
  3:
    name: Dòng câu hỏi
    type: list
    content: >-
      Thẻ "Câu hỏi", mô tả "Bấm nút Lên, Xuống để đổi thứ tự. Web hiện câu hỏi theo thứ tự này, trong từng nhóm." Mỗi dòng:
      nút Lên và Xuống (.icon-btn--sm, vùng bấm 44 px, thay tay cầm kéo), câu tiếng Việt đậm (câu tiếng Anh khi chưa có bản
      Việt), "Nhóm · câu tiếng Anh" nhỏ, 6 mã ngôn ngữ, switch hiện trên web, nút bút. Câu dài xuống dòng; dưới 761 px mã và
      switch xuống hàng dưới.
    behavior: >-
      Lên và Xuống đổi với câu liền kề cùng nhóm; "Lên" ở câu đầu nhóm và "Xuống" ở câu cuối nhóm bị tắt (aria-disabled);
      focus giữ ở nút. Thứ tự và switch đổi ngay trong danh sách nhưng chưa lên web cho tới khi bấm Lưu ở [4]. Bút mở [5],
      hộp thoại hiện đúng trạng thái switch đang thấy.
    states:
      đang tải: Ba dòng .skeleton, aria-busy.
      lỗi tải: Như ADM-INFO01.3.
      chưa có câu nào: '"Chưa có câu hỏi nào." và nút "Thêm câu hỏi".'
    a11y: >-
      Switch có tên "Hiện câu hỏi <câu> trên web"; nút thứ tự "Chuyển câu <câu> lên"; sau khi chuyển, role="status" đọc vị
      trí mới trong nhóm.
    ac: [AC20]
  4:
    name: Thanh Lưu của danh sách
    type: bar
    content: >-
      Thanh Lưu dính đáy như ADM-INFO02.9, chỉ hiện khi thứ tự hay switch khác bản đã lưu: "Có thay đổi chưa lưu", "Hủy thay
      đổi", "Lưu".
    behavior: >-
      Lưu mọi thay đổi của danh sách một lần; web theo trong 30 giây. Rời trang khi chưa lưu thì hỏi "Bỏ thay đổi chưa lưu?".
    states:
      đang lưu: '"Đang lưu…", nút khóa.'
      lỗi: '"Chưa lưu được. Kiểm tra mạng rồi bấm Lưu lần nữa."; 401 về ADM-AUTH01; 403 "Tài khoản này không có quyền sửa câu hỏi."'
    ac: [AC20, AC30]
  5:
    name: Hộp thoại thêm và sửa
    type: dialog
    content: >-
      Rộng min(680px, 100% - 28px), radius-xl, tiêu đề "Sửa câu hỏi" (hay "Thêm câu hỏi"), nút ×. Nhóm (select, mặc định trống
      khi thêm), "Hiện trên web" (switch, bật khi thêm), LanguageTabs, "Câu hỏi" (input), "Trả lời" (textarea, gợi ý "Một hai
      đoạn ngắn. Dùng được link: [chữ](đường dẫn)."), dưới cùng "Xóa câu hỏi" (danger, trái, không có khi thêm), "Hủy", "Lưu".
      Nội dung cuộn trong hộp khi cao quá màn hình.
    behavior: >-
      "Lưu" trong hộp lên web ngay, không chờ thanh Lưu của [4] (câu mới vào cuối nhóm); thay đổi đang chờ của các câu khác
      giữ nguyên. Đóng bằng ×, Hủy hay Esc; có thay đổi thì hỏi "Bỏ thay đổi?".
    validation: >-
      "Chọn một nhóm."; EN bắt buộc: "Điền câu hỏi tiếng Anh.", "Điền câu trả lời tiếng Anh."; ngôn ngữ khác đủ cả hai hoặc
      trống: "Điền cả câu hỏi và câu trả lời, hoặc để trống cả hai." Không gì được lưu khi còn lỗi.
    states:
      đang lưu: '"Đang lưu…", nút khóa.'
      lỗi: .alert trong hộp, giữ chữ đã gõ; 401 và 403 như [4].
    a11y: >-
      role="dialog" aria-modal, aria-labelledby là tiêu đề, focus vào ô Nhóm, Tab chạy vòng, đóng thì focus về nút đã mở.
    ac: [AC20, AC21]
  6:
    name: Hộp xác nhận xóa
    type: dialog
    content: >-
      ConfirmDialog (role="alertdialog"): "Xóa câu hỏi này?", "Câu hỏi và mọi bản dịch bị xóa khỏi web. Không hoàn tác được.",
      "Hủy" (focus sẵn) và "Xóa" (danger).
    behavior: >-
      Đồng ý thì xóa và lên web ngay, không chờ thanh Lưu của [4]; thay đổi đang chờ của các câu khác giữ nguyên. Không đồng
      ý thì câu hỏi còn nguyên và hộp sửa vẫn mở.
    ac: [AC20, AC21]
```

### ADM-SET03 · Kênh liên hệ

![ADM-SET03 · Kênh liên hệ · desktop 1440](design/ADM-SET03-desktop.png)
![ADM-SET03 · Kênh liên hệ · mobile 390](design/ADM-SET03-mobile.png)

```yaml
screen: ADM-SET03
route: /settings/contact-channels
claude-design: https://claude.ai/artifact/3M5RRutoYYqjqPYXawRRV2
prototype: design/ADM-SET03.html
blocks:
  1:
    name: Tiêu đề "Kênh liên hệ"
    type: heading
    content: >-
      "Số và ID các app chat mà nút liên hệ, trang Liên hệ và footer của web dùng. Tắt một kênh thì web ẩn nó ở mọi nơi."
    states:
      đang tải: .skeleton, aria-busy.
      lỗi tải: '.alert "Chưa tải được kênh liên hệ. Kiểm tra mạng rồi thử lại." kèm "Thử lại"; 401 về ADM-AUTH01, 403 sang ADM-ERR02.'
    ac: [AC22]
  2:
    name: App chat và điện thoại
    type: form
    content: >-
      Thẻ, mô tả 'Bấm "Thử mở" để kiểm tra trước khi lưu.' 7 hàng: WhatsApp (+), Zalo (+), Messenger (m.me/), KakaoTalk, LINE,
      WeChat, Gọi điện (+). Mỗi hàng: chấm 40, tên, ô nhập, gợi ý, "Thử mở", switch. Gợi ý: WhatsApp "Số có mã nước, như 84
      rồi số không có số 0 đầu."; Zalo "Số điện thoại đăng ký Zalo."; Messenger "Tên người dùng của trang Facebook."; KakaoTalk
      "ID của Kênh KakaoTalk."; LINE "LINE ID, không có @."; WeChat "WeChat ID. Mã QR ở thẻ bên dưới." Kênh tắt: ô mờ 55%, vẫn
      giữ giá trị, gợi ý "Đang tắt: web ẩn nút gọi." (tên kênh tương ứng).
    behavior: >-
      "Thử mở" mở tab mới với đúng link web sẽ dùng, theo giá trị đang gõ, dù chưa lưu; ô trống hay sai thì tắt nút. WeChat không
      có "Thử mở". Tắt kênh thì ô không sửa được, giá trị giữ nguyên.
    validation: >-
      "Kênh đang bật cần có số." hay "… cần có ID."; "Chỉ gõ mã nước rồi số, 7 tới 15 chữ số."; "ID chỉ gồm chữ, số, dấu chấm,
      gạch dưới và gạch nối." Không gì được lưu khi còn lỗi.
    a11y: >-
      Mỗi ô có nhãn là tên kênh; tiền tố "+" và "m.me/" nằm trong nhãn cho trình đọc màn hình; switch role="switch" tên
      "Bật WhatsApp".
    ac: [AC22, AC23]
  3:
    name: Mã QR WeChat
    type: upload
    content: >-
      Thẻ, mô tả "WeChat không mở được tin nhắn soạn sẵn từ link, nên web hiện mã này để khách quét." Xem trước cả ảnh, rộng
      132 px, cao theo ảnh, không cắt; "Đổi ảnh" (hay "Chọn ảnh"), "Gỡ"; gợi ý "JPEG hoặc PNG, tối đa 10 MB. Lấy trong WeChat:
      Tôi → Mã QR của tôi → Lưu ảnh." Không đòi vuông.
    behavior: Ảnh chỉ đổi trên web sau khi Lưu. Gỡ rồi Lưu thì web còn ID và Copy ID.
    states:
      chưa có ảnh: Ô trống, nút "Chọn ảnh".
      đang tải lên: '"Đang tải lên…", Lưu bị khóa.'
      lỗi: '.field__error "Chọn ảnh JPEG hoặc PNG, tối đa 10 MB."; ảnh đang dùng không đổi.'
    ac: [AC24]
  4:
    name: Tin nhắn mở đầu
    type: textarea
    content: >-
      Thẻ "Tin nhắn mở đầu", mô tả "Điền sẵn khi khách bấm WhatsApp, Messenger hay LINE. Trang tuyến và tour thêm tên tuyến hay
      tên tour vào sau.", LanguageTabs, ô "Tin nhắn" với bộ đếm "58 / 300". {brand} được thay bằng tên thương hiệu khi gửi.
    behavior: Xem trước đổi theo từng ký tự.
    validation: '"Điền tin nhắn." và "Tin nhắn tối đa 300 ký tự."; cả 6 ngôn ngữ đều bắt buộc.'
    a11y: Ghi chú "Gõ {brand} để chèn tên thương hiệu." nối với ô bằng aria-describedby.
    ac: [AC23, AC25]
  5:
    name: Xem trước tin
    type: preview
    content: >-
      "Khách thấy như sau trong WhatsApp:" và bong bóng nền #dcf8c6 chữ #111b21, {brand} thay bằng tên đang lưu. Chữ xuống
      dòng.
    ac: [AC25]
  6:
    name: Địa chỉ và giờ
    type: form
    content: >-
      Thẻ cột phải "Địa chỉ và giờ", "Hiện ở trang Liên hệ.": "Địa chỉ" (input), "Vị trí trên bản đồ" (input, gợi ý "Dán link
      nhúng, hoặc cả mã \"Nhúng bản đồ\" của Google Maps; web chỉ giữ link."), "Giờ trả lời tin nhắn, mỗi ngày" (hai select
      06:00 và 22:00, cách nhau 30 phút), "Giờ Việt Nam (GMT+7). Web tự viết theo ngôn ngữ của khách."
    behavior: >-
      Dán mã iframe thì ô chỉ giữ URL trong src (hiện ngay khi rời ô và sau khi lưu).
    validation: >-
      "Giờ kết thúc phải sau giờ bắt đầu."; "Dán link nhúng Google Maps (https://www.google.com/maps/embed…) hoặc mã \"Nhúng
      bản đồ\"." Địa chỉ, giờ, bản đồ được để trống.
    ac: [AC22, AC23, AC32]
  7:
    name: App gợi ý đầu tiên
    type: card
    content: >-
      Chỉ đọc: vi Zalo; en, fr WhatsApp; ja LINE; ko KakaoTalk; zh WeChat; ghi chú "Thứ tự này cố định trong MVP. App bị tắt
      thì app kế tiếp lên đầu."
    ac: [AC12]
  8:
    name: Thanh Lưu dính đáy
    type: bar
    content: >-
      Như ADM-INFO02.9: trạng thái, "Hủy thay đổi" (chỉ khi có thay đổi), "Lưu".
    behavior: Lưu cả trang một lần; web theo trong 30 giây, không gì lưu một phần.
    states:
      đang lưu: '"Đang lưu…".'
      ô sai: .alert-summary đầu trang với link tới từng ô; mở tab ngôn ngữ của ô sai.
      lỗi: '"Chưa lưu được. Kiểm tra mạng rồi bấm Lưu lần nữa."; 401 về ADM-AUTH01; 403 "Tài khoản này không có quyền sửa kênh liên hệ."'
    ac: [AC22, AC23, AC30]
```

### ADM-SET04 · Thương hiệu

![ADM-SET04 · Thương hiệu · desktop 1440](design/ADM-SET04-desktop.png)
![ADM-SET04 · Thương hiệu · mobile 390](design/ADM-SET04-mobile.png)

```yaml
screen: ADM-SET04
route: /settings/brand
claude-design: https://claude.ai/artifact/3M5RRutoYYqjqPYXawRRV2
prototype: design/ADM-SET04.html
blocks:
  1:
    name: Tiêu đề "Thương hiệu"
    type: heading
    content: >-
      "Tên hiện ở header, footer, tiêu đề trang trên Google và trong tin nhắn soạn sẵn."
    states:
      đang tải: .skeleton, aria-busy.
      lỗi tải: '.alert "Chưa tải được thương hiệu. Kiểm tra mạng rồi thử lại." kèm "Thử lại"; 401 về ADM-AUTH01, 403 sang ADM-ERR02.'
    ac: [AC26]
  2:
    name: Tên thương hiệu
    type: input
    content: >-
      Bộ đếm "15 / 60", gợi ý "Chữ cuối cùng của tên hiện màu xanh ở logo chữ."
    validation: '"Điền tên thương hiệu." và "Tên tối đa 60 ký tự."'
    ac: [AC26]
  3:
    name: Email liên hệ
    type: input
    content: >-
      Gợi ý "Hiện ở trang Liên hệ." Để trống được.
    validation: '"Email chưa đúng định dạng."'
    ac: [AC26]
  4:
    name: Cảnh báo đổi tên
    type: alert
    content: >-
      "Đổi tên: web đổi chữ ở mọi trang sau vài giây. Google cập nhật kết quả tìm kiếm sau vài ngày."
    ac: [AC26]
  5:
    name: Xem trước
    type: preview
    content: >-
      Thẻ "Xem trước": "Header của web" (wordmark và nút "Chat with us") và "Kết quả trên Google" (đường dẫn, tiêu đề, mô tả)
      theo tên đang gõ. Chỉ để xem, không bấm được.
    a11y: >-
      aria-hidden cho bản vẽ, thay bằng câu "Xem trước với tên: <tên>".
    ac: [AC26]
  6:
    name: Thanh Lưu dính đáy
    type: bar
    content: >-
      Như ADM-INFO02.9.
    states:
      lỗi: '"Chưa lưu được. Kiểm tra mạng rồi bấm Lưu lần nữa."; 401 về ADM-AUTH01; 403 "Tài khoản này không có quyền sửa thương hiệu."'
    ac: [AC26, AC30]
```

## Chuỗi cố định

Bản en và vi. ko, zh, ja, fr do AI dịch từ en (như SPEC), lấy chữ đã có trên artboard tiếng Pháp (USR-INFO04) và tiếng Hàn (USR-BOOK01) làm mẫu; bạn xem các bản này trên Development. Các chuỗi web đã có giữ nguyên. seo có thể đổi H1, câu dẫn và tên trang trong mục SEO; khi đó chuỗi của seo thắng.

| Key | en | vi |
|---|---|---|
| page.about | About us | Giới thiệu |
| page.contact | Contact | Liên hệ |
| page.how | How booking works | Cách đặt xe |
| page.faq | FAQ | Câu hỏi thường gặp |
| page.cancel | Cancellation policy | Chính sách hủy |
| page.privacy | Privacy policy | Chính sách quyền riêng tư |
| page.terms | Terms | Điều khoản |
| breadcrumb.home | Home | Trang chủ |
| footer.help | Help | Trợ giúp |
| about.photoAlt | Our drivers with their cars | Tài xế của chúng tôi bên xe |
| about.strengthCars | 4- and 7-seat cars · For couples, families and small groups | Xe 4 và 7 chỗ · Cho cặp đôi, gia đình và nhóm nhỏ |
| about.strengthPrice | Price per car · Fixed before you go, not per person | Giá theo xe · Chốt trước khi đi, không tính theo người |
| about.strengthChat | Book by chat · On the app you already use | Đặt qua chat · Trên app bạn đang dùng |
| about.strengthArrivals | Met at arrivals · Your driver holds a sign with your name | Đón ở sảnh đến · Tài xế cầm bảng ghi tên bạn |
| about.drive | Where we drive · Airport transfers, town-to-town routes and day trips across five provinces. | Chúng tôi chạy đâu · Đón sân bay, đường giữa các thành phố và tour trong ngày ở năm tỉnh. |
| about.ctaTitle | Plan your trip with us | Lên kế hoạch chuyến đi cùng chúng tôi |
| about.ctaText | Tell us the date, the pickup and the number of passengers. | Cho chúng tôi biết ngày, nơi đón và số khách. |
| contact.title | Contact us | Liên hệ |
| contact.lead | Message us on the app you use, or call. Send your date, pickup place and number of passengers, and we reply with a fixed price for the car. | Nhắn cho chúng tôi trên app bạn dùng, hoặc gọi. Gửi ngày, nơi đón và số khách, chúng tôi trả lời giá cố định cho cả xe. |
| contact.leadNoPhone | Message us on the app you use. Send your date, pickup place and number of passengers, and we reply with a fixed price for the car. | Nhắn cho chúng tôi trên app bạn dùng. Gửi ngày, nơi đón và số khách, chúng tôi trả lời giá cố định cho cả xe. |
| contact.apps | Chat apps and phone | App chat và điện thoại |
| contact.appsNoPhone | Chat apps | App chat |
| contact.address | Address and hours · Address · We reply · Email | Địa chỉ và giờ · Địa chỉ · Giờ trả lời · Email |
| contact.hours | Every day, {from}–{to} (GMT+7) | Hằng ngày, {from}–{to} (GMT+7) |
| contact.wechatHint | Scan the code in WeChat (tap +, then Scan), or search our ID. | Quét mã trong WeChat (bấm +, rồi Quét), hoặc tìm ID của chúng tôi. |
| contact.wechatHintNoQr | Search our ID in WeChat. | Tìm ID của chúng tôi trong WeChat. |
| contact.mapTitle | Map of our office | Bản đồ văn phòng |
| contact.openMap | Open in Google Maps | Mở trong Google Maps |
| contact.showMap | Show map | Hiện bản đồ |
| contact.ctaTitle | Ready when you are | Sẵn sàng khi bạn cần |
| contact.ctaText | Tell us the date, the pickup and the number of passengers. | Cho chúng tôi biết ngày, nơi đón và số khách. |
| how.ctaTitle | Start with one message | Bắt đầu bằng một tin nhắn |
| how.ctaText | Pick the app you use. We reply with a price for the car. | Chọn app bạn dùng. Chúng tôi trả lời giá cho cả xe. |
| faq.title | Questions and answers | Hỏi và đáp |
| faq.lead | Short answers about booking, prices, airport pickups and the day of your trip. | Trả lời ngắn về đặt xe, giá, đón sân bay và ngày đi. |
| faq.groups | Booking · Prices and payment · Airport pickup · Cancellation and changes | Đặt xe · Giá và thanh toán · Đón sân bay · Hủy và thay đổi |
| faq.askTitle | Still have a question? | Còn câu hỏi? |
| faq.askText | Ask us on the app you use. A person answers, not a bot. | Hỏi chúng tôi trên app bạn dùng. Người thật trả lời, không phải bot. |
| policy.updated | Last updated: {date} | Cập nhật: {date} |
| policy.toc | On this page | Trong trang này |
| policy.question | Questions about this policy? | Có câu hỏi về chính sách này? |
| policy.questionTerms | Questions about these terms? | Có câu hỏi về điều khoản này? |
| policy.contact | Contact us | Liên hệ |
| chooser.title | Chat with us | Nhắn cho chúng tôi |
| chooser.fab | Chat | Chat |
| chooser.intro | Pick the app you use. Where the app allows it, your message is ready; change anything before you send it. | Chọn app bạn dùng. App nào cho phép thì tin đã viết sẵn; bạn sửa được trước khi gửi. |
| chooser.suggested | Suggested for you | Gợi ý cho bạn |
| chooser.other | Other apps | App khác |
| chooser.call | Call | Gọi điện |
| chooser.close | Close | Đóng |
| chooser.newTab | (opens in a new tab) | (mở tab mới) |
| chooser.wechatHint | WeChat cannot open a ready message from a link. Scan the code in WeChat, or search the ID. | WeChat không mở được tin soạn sẵn từ link. Quét mã trong WeChat, hoặc tìm ID. |
| chooser.wechatHintNoQr | WeChat cannot open a ready message from a link. Search the ID in WeChat. | WeChat không mở được tin soạn sẵn từ link. Tìm ID trong WeChat. |
| chooser.scan | In WeChat: tap +, then Scan | Trong WeChat: bấm +, rồi Quét |
| chooser.copy | Copy ID | Chép ID |
| chooser.copied | Copied | Đã chép |
| chooser.copiedSr | ID copied | Đã chép ID |
| chooser.copyFailed | Copy failed. Press and hold the ID to copy it. | Chưa chép được. Giữ vào ID để chép. |
| chooser.qrAlt | WeChat QR code | Mã QR WeChat |

## Design System

Token và component đọc từ CSS của các trang render và hai Design System "Lantern Drivers Web" và "Lantern Drivers Admin". Màu, chữ, khoảng cách, radius, shadow và breakpoint không có token mới; "có" là repo đã có, "mới" là component hay giá trị chưa có.

**App:** web · **Design system của app:** `docs/design-system/web.md`

| Loại | Tên | Giá trị | Có hay mới |
|---|---|---|---|
| Màu | bg, bg-alt, surface, line, ink, ink-muted, ink-faint, blue, blue-hover, on-blue, blue-text, blue-tint, accent, scrim | theo `web.md`, đủ 3 theme | có |
| Màu | chấm WeChat (`--chat-wechat`) | #07c160 | mới |
| Màu | chấm WhatsApp, KakaoTalk, LINE, Zalo, Messenger, phone | theo `web.md` | có |
| Chữ | display, h2, h3, lead, body, body-sm, label, caption | theo `web.md`; ko, ja, zh đậm tối đa 700 | có |
| Chữ | bài chính sách | p, li 17/28 (16/26 dưới 900), tối đa 68ch | mới |
| Khoảng cách | thang 4–80, gutter 16/24/32, nội dung 1200 | theo `web.md` | có |
| Radius, shadow | 6, 12, 16, 22, 28, 9999; shadow-sm, -lg, -blue, focus-ring | theo `web.md` | có |
| Breakpoint | 420, 600, 900, 1200 | theo `web.md` | có |
| Chuyển động | dur-fast 120ms, dur-base 220ms; tắt khi giảm chuyển động | theo `web.md` | có |
| Component | ld-btn, ld-iconbtn, ld-chip, ld-chat, header, footer, ld-steps, ld-cta, ld-card, ld-photo, ld-contactbar, menu mobile | theo `web.md`; ld-cta nền --blue đặc | có |
| Component | Cột "Help" của footer | cột thứ 4 | mới |
| Component | ld-trust-strip | 4 ô, viền --line, radius-lg; 2 x 2 dưới 900, 1 cột đến 420 | mới |
| Component | Breadcrumb | 14/22 600, "/" | mới |
| Component | Nút nổi và bảng chọn app | 56 px; bảng 380 px hay sheet; hàng 64 và 52 | mới |
| Component | Hàng app trong bảng và ô QR WeChat | QR trắng, cao theo ảnh | mới |
| Component | Thẻ kênh và thẻ WeChat | cao tối thiểu 76, radius-lg | mới |
| Component | Chỗ giữ bản đồ và nút "Open in Google Maps" | 4:3, radius-lg | mới |
| Component | FAQ details/summary, chip nhóm | dòng 64, ô 32 | mới |
| Component | Nút chuyển trang chính sách, mục lục, bài Markdown, ô liên hệ | mục lục như rt-toc của trang tuyến | mới |
| Icon | copy, qr, external-link, tag, wallet, briefcase, check, calendar, phone, mail | nét 24px như bộ icon của web; thiếu thì thêm vào `icon.tsx` | mới |

**App:** admin · **Design system của app:** `docs/design-system/admin.md`

| Loại | Tên | Giá trị | Có hay mới |
|---|---|---|---|
| Màu, chữ, khoảng cách, radius, shadow | accent, accent-text, good, warn, bad, info | theo `admin.md`; không giá trị mới, trừ bong bóng tin | có |
| Màu | bong bóng tin WhatsApp xem trước | #dcf8c6, chữ #111b21 | mới |
| Breakpoint | 761, 1180, 1280 | rail và drawer theo `admin.md`; 2 cột 320px từ 1180 | có (1180 mới) |
| Component | .card, .btn, .icon-btn, .switch, .pill, .field, .input, .textarea, .select, .alert, .alert-summary, ConfirmDialog, ImageUpload, LanguageTabs, .skeleton, .back-link | theo `admin.md` | có |
| Component | Tab cấp trang "Trang", "Câu hỏi thường gặp" | link gạch dưới, có số | mới |
| Component | Chip lọc có số | aria-pressed | mới |
| Component | Thanh công cụ Markdown và "Soạn, Xem trước" | H2, H3, B, 2 danh sách, link | mới |
| Component | Hộp thoại sửa | min(680px, 100% - 28px), radius-xl | mới |
| Component | Thanh Lưu dính đáy | viên .glass, "Hủy thay đổi", "Lưu" | mới |
| Component | Ô có tiền tố "+" hay "m.me/" | tiền tố nền nhạt | mới |
| Component | Xem trước header và kết quả Google, bong bóng tin | chỉ xem | mới |
| Icon | file-text, palette, message-circle, list, list-ordered, link | nét 24px như component Icon | mới |

## Open Questions

Không còn câu hỏi mở. Ngày 2026-12-26 bạn giao làm theo đề xuất của Q1–Q13 của file này (không phải Q1–Q13 của SPEC), main session chốt. Mỗi quyết định đã ghi vào chỗ của nó:

- Câu Q1 (đường dẫn admin, sa giữ hay đổi trong plan): phần mở đầu của ADM-INFO01.
- Câu Q2 (seo đổi đường dẫn web thì sửa design.md và screens.md): đoạn dưới bảng Screens.
- Câu Q3 (cỡ ô mã QR WeChat): USR-INFO02.5 và USR-BOOK01.6.
- Câu Q4 ("Call" ở dải kêu gọi và ô "Still have a question?"): USR-INFO01.8 và USR-INFO04.4.
- Câu Q5 (giờ 24 giờ ở mọi ngôn ngữ): USR-INFO02.6.
- Câu Q6 (LINE hiện "@<id>", admin nhập không có "@"): USR-INFO02.4, USR-BOOK01.4 và ADM-SET03.2.
- Câu Q7 (thứ tự và bật tắt chờ "Lưu", hộp thoại lưu ngay): ADM-INFO03.3 đến .6.
- Câu Q8 (alt của ảnh trang Giới thiệu): USR-INFO01.4.
- Câu Q9 (tên người dưới lời trích không có kiểu riêng): USR-INFO01.6.
- Câu Q10 (bản đồ với "Show map"): USR-INFO02.7.
- Câu Q11 (chữ của trạng thái lỗi, trống, đang tải): mục "Cách đọc".
- Câu Q12 (phần mobile ngoài ảnh): mục "Cách đọc".
- Câu Q13 (bản ko, zh, ja, fr của chuỗi cố định): mục "Chuỗi cố định".
