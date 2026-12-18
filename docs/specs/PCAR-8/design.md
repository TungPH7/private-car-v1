# Design: Lantern Drivers: yêu cầu kinh doanh, phạm vi MVP và nền móng dự án

> **Epic:** PCAR-8 · **Jira:** https://phunghuutung12b4.atlassian.net/browse/PCAR-8 · **Spec:** docs/specs/PCAR-8/spec.md · **Status:** Approved 2026-12-05
>
> **Figma version:** none
>
> **Claude Design version:** 1795947990-25f7

Nguồn thiết kế: Claude Design "Lantern Drivers – Màn hình nền" (USR-HOME01, ADM-SET01, mỗi màn hình có bản desktop và mobile), và hai design system "Lantern Drivers Web" (bản 1795947568-8c33) và "Lantern Drivers Admin" (bản 1795945075-1df9). Bốn màn hình còn lại chưa có trong Claude Design: ux vẽ ASCII theo hai design system đó.

## Screens

| Code | Name | Route | User story | Kind | App |
|---|---|---|---|---|---|
| USR-HOME01 | Trang chủ | `/{locale}` | Khung site của web; Sáu ngôn ngữ trên web; Sáng và tối; Theme dịp lễ; Kính Liquid Glass của web; Thương hiệu và kênh liên hệ từ cấu hình; Đo lượt liên hệ với GA4 và Google Ads | Claude Design | web |
| USR-ERR01 | Không tìm thấy trang (404) | `/{locale}/*` | Khung site của web (AC5); Sáu ngôn ngữ trên web (AC15) | ASCII | web |
| ADM-SET01 | Theme dịp lễ | `/settings/holiday-theme` | Theme dịp lễ; Khung của admin; Sáng và tối | Claude Design | admin |
| ADM-AUTH01 | Đăng nhập | `/login` | Khung của admin | ASCII | admin |
| ADM-ERR01 | Không tìm thấy trang | `*` | Khung của admin (AC10) | ASCII | admin |
| ADM-ERR02 | Không có quyền | `/access-denied` | Khung của admin | ASCII | admin |

## Flow

```mermaid
%%{init: {"themeVariables": {"lineColor": "#8b95a7", "signalColor": "#8b95a7", "actorLineColor": "#8b95a7"}}}%%
flowchart LR
  USR-HOME01[USR-HOME01 Trang chủ] -->|"[5] Chọn ngôn ngữ"| USR-HOME01
  USR-ERR01[USR-ERR01 Không tìm thấy trang] -->|"[5] Back to home"| USR-HOME01
  ADM-AUTH01[ADM-AUTH01 Đăng nhập] -->|"[6] Đăng nhập"| ADM-SET01[ADM-SET01 Theme dịp lễ]
  ADM-SET01 -->|"[11] Xem trên web"| USR-HOME01
  ADM-SET01 -->|"[8] Đăng xuất"| ADM-AUTH01
  ADM-ERR01[ADM-ERR01 Không tìm thấy trang] -->|"[6] Về trang đầu"| ADM-SET01
  ADM-ERR02[ADM-ERR02 Không có quyền] -->|"[6] Đăng nhập tài khoản khác"| ADM-AUTH01
```

## Screen Details

### USR-HOME01 · Trang chủ

![USR-HOME01 · Trang chủ · desktop 1440 px](design/USR-HOME01-desktop.png)
![USR-HOME01 · Trang chủ · mobile 390 px](design/USR-HOME01-mobile.png)

Prototype: [design/USR-HOME01.html](design/USR-HOME01.html), trang không script của artboard: màu, cỡ chữ, khoảng cách và bố cục trong đó là giá trị chính xác. Bản mobile là cùng trang ở 390 px; artboard mobile chỉ khác chiều cao hero (844 px thay 900 px, trên site là 100svh).

Ở Epic này trang có thanh trên, hero và footer. Các khối sau của thiết kế chưa hiện: menu chính [3], chip đánh giá [8], thanh tìm chuyến [13], ba cột link của footer [16] đến [18], link Privacy và Terms [21], và nút WeChat của [15]. Thiết kế chưa vẽ menu mobile khi mở và danh sách ngôn ngữ khi mở: fe-dev dựng chúng theo mô tả ở `states` của [7] và [5], bằng component của design system, không vẽ thêm trong Claude Design.

```yaml
screen: USR-HOME01
route: /{locale}
claude-design: https://claude.ai/artifact/3M5RRutoYYqjqPYXawRRV2
prototype: design/USR-HOME01.html
blocks:
  1:
    name: Thanh trên (header)
    type: header
    content: >-
      Viên thuốc kính ld-header ld-glass, cao 62px (header-h), bo radius-full, padding 0 8px 0 24px (trái 16px
      dưới 900px), các phần cách nhau 24px (16px ở 900–1199px, 4px dưới 900px). Desktop: nằm trong hero, cách
      trên 16px, hai mép theo cột 1200px. Mobile: cách trên và hai bên 8px. Chứa [2] đến [7].
    behavior: >-
      Nằm yên ở đầu trang, không dính khi cuộn, để kính không phải blur lại mỗi khung hình khi cuộn (AC40); Epic
      trang chủ xét lại khi trang dài hơn. Từ 900px có [3] và [4]; dưới 900px ẩn [3], [4] và mũi tên
      của [5], nút [6] chỉ còn icon, và hiện [7].
    a11y: >-
      Thẻ header là landmark banner. Khi máy bật giảm độ trong suốt, giảm chuyển động, hay là máy yếu (class
      ld-solid), kính thành nền surface đặc.
    ac: [AC1, AC2, AC7, AC28, AC29]
  2:
    name: Wordmark "Lantern Drivers"
    type: link
    content: >-
      Tên thương hiệu lấy từ cấu hình, chỉ có chữ: chữ cuối màu blue-text, các chữ trước màu ink ("Lantern" ink,
      "Drivers" blue-text). Zalando Sans 800, 20px, letter-spacing -0.03em; 18px dưới 900px.
    behavior: Về trang chủ của ngôn ngữ đang xem, /{locale}.
    a11y: Tên truy cập là tên thương hiệu; có vòng focus focus-ring.
    ac: [AC1, AC30]
  3:
    name: Menu chính (Routes, Day trips, Fleet, Reviews, Travel guide)
    type: nav
    content: >-
      Link 15px 600 màu ink, cách nhau 24px, nằm giữa thanh; link của trang đang xem màu blue-text và có
      aria-current="page". Chỉ có từ 900px.
    states:
      Epic này: >-
        Ẩn cả vùng, vì chưa mục nào có trang (AC6). Mỗi link hiện cùng Epic làm trang đó.
    a11y: Thẻ nav có aria-label "Main", viết theo ngôn ngữ trang.
    ac: [AC2, AC6]
  4:
    name: Nút sáng/tối của header
    type: button
    content: >-
      Nút icon tròn 40px, nền trong suốt, icon mặt trăng khi trang đang sáng và mặt trời khi đang tối. Chỉ có từ
      900px.
    behavior: >-
      Chuyển giữa Light và Dark, đổi ngay và lưu lựa chọn như [20]. Muốn về Same as device thì dùng [20].
    a11y: >-
      aria-label "Switch to dark mode" hay "Switch to light mode" theo theme đang hiện, viết theo ngôn ngữ trang.
    ac: [AC2, AC19]
  5:
    name: Bộ chọn ngôn ngữ "EN"
    type: disclosure button
    content: >-
      Nút trong suốt cao 40px: icon quả địa cầu 16px, mã ngôn ngữ đang xem (EN, VI, KO, ZH, JA, FR) 14px 600, rồi
      mũi tên xuống; dưới 900px không có mũi tên.
    behavior: >-
      Bấm thì mở danh sách ngôn ngữ ngay dưới nút. Chọn một ngôn ngữ thì sang cùng trang ở ngôn ngữ đó, giữ
      query. Phím Esc, bấm ra ngoài hay chọn xong thì danh sách đóng, focus về nút.
    states:
      open: >-
        Thiết kế chưa vẽ; dựng theo mô tả này. Danh sách ld-menu trên kính dày ld-glass-thick, rộng tối thiểu 232px, padding 8px,
        bo radius-lg, bóng shadow-lg. Sáu dòng 15px/24px theo thứ tự English EN, Tiếng Việt VI, 한국어 KO,
        简体中文 ZH, 日本語 JA, Français FR: tên của chính ngôn ngữ đó bên trái, mã 12px 700 màu ink-faint bên
        phải. Dòng đang xem màu blue-text 600, có icon dấu tick 18px; rê chuột thì nền bg-alt.
    a11y: >-
      Mẫu disclosure: aria-expanded, aria-controls, và aria-label "Language: English" viết theo ngôn ngữ trang.
      Mỗi dòng là thẻ a có hreflang, để crawler đi theo được, và có lang của ngôn ngữ đó (lang="ko"…) để trình
      đọc màn hình đọc đúng; dòng đang xem có aria-current="true". Tên Hàn, Trung, Nhật hiện bằng font của máy
      qua font-sans-ko, -zh, -ja: trang en, vi, fr không tải font Noto.
    ac: [AC12, AC13, AC16]
  6:
    name: Nút "Chat with us"
    type: link
    content: >-
      Nút chính ld-btn--primary cỡ sm, cao 40px: nền blue, chữ on-blue 14px 600, icon bong bóng chat 18px, bóng
      shadow-blue. Dưới 900px chỉ còn icon, thành nút tròn 40px.
    behavior: >-
      Mở WhatsApp theo số trong cấu hình (link wa.me), đồng thời gửi sự kiện generate_lead với lead_source
      whatsapp và lead_location header, không chờ sự kiện gửi xong. Không hiện khi WhatsApp chưa có giá trị
      trong cấu hình.
    states:
      hover: Nền blue-hover.
      active: Thu về 0.97.
    a11y: >-
      Dưới 900px nút chỉ có icon, nên có aria-label "Chat with us" viết theo ngôn ngữ trang. Vùng bấm nới ra
      44px mà không đổi cỡ nhìn thấy. Link mở tab mới có rel="noopener".
    ac: [AC1, AC2, AC4, AC31, AC36]
  7:
    name: Nút "Open menu"
    type: button
    content: Nút icon tròn 40px, icon ba gạch, ở cuối thanh trên; chỉ có dưới 900px.
    behavior: >-
      Mở menu mobile. Nút đóng hay phím Esc thì đóng menu, focus về lại nút này.
    states:
      open: >-
        Thiết kế chưa vẽ; dựng theo mô tả này. Tấm ld-glass-thick bo radius-lg, cách trên và hai bên 8px như thanh
        trên, phủ lớp scrim lên trang và khóa cuộn trang. Trên cùng là wordmark và nút đóng "Close menu" (icon X,
        tròn 40px). Ở Epic này menu không có link, vì menu chính chưa có mục nào (AC6); link của menu chính hiện ở
        đây cùng Epic làm trang đó. Rồi nhãn "Language" kiểu eyebrow và sáu ngôn ngữ như danh sách của [5]; nhãn
        "Theme" và bộ chọn sáng/tối như [20]; cuối cùng nút "Chat with us" rộng hết tấm
        (ld-btn--primary ld-btn--block, cao 56px), mở WhatsApp và gửi generate_lead với lead_location
        mobile_menu. Mở và đóng trong dur-base với ease-out; giảm chuyển động thì hiện ngay.
    a11y: >-
      aria-expanded, aria-controls. Tấm menu có role="dialog", aria-modal="true" và tên "Menu"; khi mở, focus
      vào nút đóng và Tab chỉ đi trong tấm.
    ac: [AC1, AC3, AC12, AC13, AC19, AC36]
  8:
    name: Chip đánh giá "4.9 on Google · 1,200+ trips driven"
    type: badge
    content: Kính ld-glass ở góc phải trên của hero, ba avatar tròn 34px, điểm có ngôi sao màu accent.
    states:
      Epic này: >-
        Không hiện. Hiện ở Epic đánh giá Google (F07) với số thật; không bao giờ hiện số mẫu.
  9:
    name: Chip "Da Nang · Hoi An · Hue"
    type: text
    content: >-
      ld-chip cao 34px, nền blue-tint, chữ blue-strong 14px 600, icon ghim 16px; không bấm được. Chuỗi có ở 6
      ngôn ngữ.
    ac: [AC17]
  10:
    name: Tiêu đề "Private car with driver across Central Vietnam"
    type: heading
    content: >-
      H1 duy nhất của trang, kiểu display: 56px/60px 800, letter-spacing -0.025em, màu ink, text-wrap balance;
      dưới 900px 36px/40px, letter-spacing -0.02em. Cụm "Central Vietnam" màu blue-bright, không xuống dòng giữa
      cụm, gạch chân bằng nét cong màu accent dày 5px (svg aria-hidden). Chuỗi của mỗi ngôn ngữ đánh dấu cụm nhấn
      của nó. Trang ko, ja, zh: letter-spacing 0 và đậm tối đa 700.
    ac: [AC1, AC2, AC16, AC17]
  11:
    name: Đoạn mô tả
    type: text
    content: >-
      "Airport transfers, the Hai Van Pass and day trips, with a fixed price per car and stops wherever you
      like." Kiểu lead 18px/29px 400, màu ink-muted, rộng tối đa 480px, cách H1 16px.
    ac: [AC1, AC17]
  12:
    name: Ảnh hero
    type: image
    content: >-
      Hero tràn màn hình ld-hero--full: rộng hết màn hình, cao tối thiểu 100svh, chữ theo cột 1200px. Desktop:
      ảnh phủ cả hero, mờ dần từ phải sang trái về màu bg và hiện lại thành dải ở đáy; chữ nằm trên phần đã mờ.
      Mobile: ảnh ở trên rồi mờ dần xuống, chữ bắt đầu từ 300px, và dải ảnh ở đáy. Ở Epic này là ảnh giữ chỗ
      ld-photo (dải màu trời và biển), không có nhãn "Ảnh hero" của thiết kế; dải ảnh ở đáy vẫn giữ dù chưa có
      thanh tìm chuyến. Ảnh thật làm ở Epic trang chủ (F02), có alt tả cảnh thật.
    states:
      christmas: >-
        Tuyết rơi trên phần ảnh (ld-hero::after, ba lớp chấm trắng, một vòng 24s). Khi máy bật giảm chuyển động,
        tuyết đứng yên.
    a11y: Ảnh giữ chỗ chỉ để trang trí, aria-hidden.
    ac: [AC1, AC2, AC22, AC24]
  13:
    name: Thanh tìm chuyến (From, To, Pickup, Guests, See prices)
    type: form
    content: >-
      Kính lỏng ld-glass-liquid ở đáy hero; trên mobile là thẻ bốn ô xếp dọc với nút "See prices" rộng hết thẻ.
    states:
      Epic này: Không hiện. Làm ở Epic tuyến và giá (F03), khi có dữ liệu tuyến.
  14:
    name: Khối thương hiệu của footer
    type: text
    content: >-
      Footer nền surface, viền trên line, chữ 15px màu ink-muted, padding 64px 32px 40px (48px 16px 32px dưới
      900px). Wordmark như [2], rồi "Private cars with local drivers in Da Nang, Hoi An, Hue, Quang Tri and Quang
      Binh." rộng tối đa 320px. Ở Epic này footer chỉ có cột này, vì [16] đến [18] chưa hiện.
    a11y: Thẻ footer là landmark contentinfo.
    ac: [AC1, AC2, AC30]
  15:
    name: Nút app chat (WhatsApp, KakaoTalk, LINE, WeChat, Zalo, Messenger, Call)
    type: list
    content: >-
      ld-chat--sm: nút viên thuốc cao 36px, nền surface, viền line, chữ 14px 600, chấm màu 22px của từng app.
      Ở Epic này có WhatsApp, KakaoTalk, LINE, Zalo, Messenger và Call, theo thứ tự đó, với chấm màu và icon nét
      như thiết kế. WeChat, và logo chính thức của từng app thay cho chấm màu, làm ở Epic đặt xe qua app chat
      (F05), cùng bảng chọn kênh.
    behavior: >-
      Mỗi nút mở kênh theo giá trị trong cấu hình (WhatsApp qua wa.me, Zalo qua zalo.me, Messenger qua m.me, LINE
      và KakaoTalk qua link của tài khoản, Call qua tel), và gửi generate_lead với lead_source là kênh (whatsapp,
      kakaotalk, line, zalo, messenger, phone) và lead_location footer, không chờ sự kiện. Kênh không có giá trị
      thì không hiện ở đâu.
    a11y: Danh sách ul; vùng bấm nới ra 44px chiều cao mà không đổi cỡ nhìn thấy.
    ac: [AC30, AC31, AC36]
  16:
    name: Cột "Popular routes"
    type: list
    states:
      Epic này: Không hiện (AC6). Hiện ở Epic tuyến và giá (F03).
    ac: [AC6]
  17:
    name: Cột "Lantern Drivers" (Our drivers, Fleet, Reviews, Travel guide)
    type: list
    content: Tiêu đề cột là tên thương hiệu từ cấu hình.
    states:
      Epic này: Không hiện (AC6). Mỗi link hiện cùng Epic của trang đó (F06, F07, F08).
    ac: [AC6]
  18:
    name: Cột "Help" (How booking works, FAQ, Contact, Cancellation)
    type: list
    states:
      Epic này: Không hiện (AC6). Hiện ở Epic trang giới thiệu, liên hệ, trợ giúp và pháp lý (F09).
    ac: [AC6]
  19:
    name: Dòng bản quyền "© 2027 Lantern Drivers"
    type: text
    content: >-
      Dấu ©, năm hiện tại, rồi tên thương hiệu từ cấu hình; 13px màu ink-faint. Hàng dưới của footer có viền trên
      line, padding 20px 32px (20px 16px dưới 900px), các phần dàn hai đầu.
    ac: [AC30]
  20:
    name: Bộ chọn sáng/tối (Light, Dark, Same as device)
    type: segmented control
    content: >-
      ld-seg: ba nút tròn 34px với icon mặt trời, mặt trăng và màn hình, trong khung nền bg-alt viền line; nút
      đang chọn nền surface, icon blue-text, bóng shadow-sm. Mặc định là Same as device.
    behavior: >-
      Chọn thì đổi theme ngay và lưu lựa chọn, giữ khi tải lại hay sang trang khác. Trang hiện đúng theme ngay từ
      khung hình đầu, không chớp nền sáng.
    a11y: role="group" có aria-label "Theme"; mỗi nút có aria-pressed và aria-label viết theo ngôn ngữ trang.
    ac: [AC18, AC19]
  21:
    name: Link "Privacy", "Terms"
    type: link
    states:
      Epic này: Không hiện (AC6). Hiện ở Epic F09; mã thật của GA4 chỉ đặt khi trang Privacy đã lên.
    ac: [AC6]
```

### USR-ERR01 · Không tìm thấy trang (404)

Trả mã HTTP 404, ở ngôn ngữ của URL; URL có tiền tố không hỗ trợ, như `/de`, hiện bằng tiếng Anh. Cũng là trang của các route mẫu đã gỡ (`/en/products`, `/en/login`…). Khối nội dung nằm trong cột 1200px, căn trái như chữ của hero, cách thanh trên và cách footer 80px trên desktop, 48px trên mobile. Nhãn cách H1 12px, H1 cách mô tả 16px, mô tả cách nút 24px.

Trang lỗi khi render hỏng (`error.tsx`) dùng cùng bố cục, không có mã màn hình riêng: trả mã HTTP 500, không có nhãn [2], H1 "Something went wrong", mô tả "Please try again in a moment.", và nút chính "Try again" thay [5], gọi lại render. Chuỗi có ở 6 ngôn ngữ.

```text
USR-ERR01 · Không tìm thấy trang (404) · desktop 1440 px
+------------------------------------------------------------------------------------+
|  +------------------------------------------------------------------------------+  |
|  | [1] Lantern Drivers                          (moon)  (EN v)  (Chat with us)  |  |
|  +------------------------------------------------------------------------------+  |
|                                                                                    |
|     [2] ERROR 404                                                                  |
|     [3] Page not found                                                             |
|     [4] The page you opened does not exist or has moved.                           |
|     [5] (Back to home)                                                             |
|                                                                                    |
+------------------------------------------------------------------------------------+
| [6] Lantern Drivers, mô tả, nút app chat                                           |
|     (c) 2027 Lantern Drivers                                 (sáng) (tối) (máy)    |
+------------------------------------------------------------------------------------+
```

```text
USR-ERR01 · Không tìm thấy trang (404) · mobile 390 px
+--------------------------------------+
| +----------------------------------+ |
| | [1] Lantern Drivers  EN  (o) (=) | |
| +----------------------------------+ |
|                                      |
| [2] ERROR 404                        |
| [3] Page not found                   |
| [4] Mô tả                            |
| [5] (Back to home)                   |
|                                      |
+--------------------------------------+
| [6] Footer                           |
+--------------------------------------+
```

```yaml
screen: USR-ERR01
route: /{locale}/*
blocks:
  1:
    name: Thanh trên (header)
    type: header
    content: >-
      Như USR-HOME01.1 đến USR-HOME01.7, nhưng nền surface đặc, viền line và bóng shadow-sm thay cho kính, vì
      trang không có ảnh phía sau: design system chỉ đặt kính trên ảnh hay dải màu.
    ac: [AC5]
  2:
    name: Nhãn "Error 404"
    type: text
    content: Kiểu eyebrow 13px 700, viết hoa, letter-spacing .08em, màu blue-text.
    ac: [AC5]
  3:
    name: Tiêu đề "Page not found"
    type: heading
    content: H1 kiểu h2 (32px/38px 800, letter-spacing -0.02em), dưới 600px kiểu h2-sm (26px/32px); màu ink.
    ac: [AC5, AC15]
  4:
    name: Đoạn mô tả
    type: text
    content: >-
      "The page you opened does not exist or has moved." Kiểu body 16px/26px, màu ink-muted, rộng tối đa 480px.
    ac: [AC5, AC17]
  5:
    name: Nút "Back to home"
    type: link
    content: Nút chính ld-btn--primary cỡ md, cao 46px.
    behavior: Về trang chủ của ngôn ngữ đang xem, /{locale}; với URL như /de thì về /en.
    ac: [AC5]
  6:
    name: Footer
    type: footer
    content: Như USR-HOME01.14 đến USR-HOME01.21 ở Epic này.
    ac: [AC5, AC6]
```

### ADM-SET01 · Theme dịp lễ

![ADM-SET01 · Theme dịp lễ · desktop 1440 px](design/ADM-SET01-desktop.png)
![ADM-SET01 · Theme dịp lễ · mobile 390 px](design/ADM-SET01-mobile.png)

Prototype: [design/ADM-SET01.html](design/ADM-SET01.html), trang không script của artboard; bản mobile là cùng trang ở 390 px. Vân grain của kính trỏ tới một ảnh của Claude Design, nên không hiện trong prototype và không dùng: fe-dev tự tạo vân nhiễu nhỏ (PNG 128px hay SVG feTurbulence), vì SPEC cấm dùng texture gốc của cirrel; không có vân thì kính vẫn dùng được.

Trang duy nhất của admin ở Epic này: `/` của admin chuyển thẳng tới đây. Các trang mẫu khác của template (`/about`, `/profile` và trang chủ mẫu) cũng gỡ, cùng các trang sản phẩm mẫu. Ở Epic này khung admin chỉ có wordmark, mục "Theme dịp lễ" của nhóm Cài đặt, công tắc "Giao diện tối" và khối tài khoản; ô tìm kiếm [4], nút thu gọn [3], nhóm Nội dung [5], các mục khác của nhóm Cài đặt và thanh tab mobile [21] chưa hiện. Số đánh số theo thứ tự đọc của bản desktop; [19] và [20] chỉ có trên mobile. Nền của thanh trên là [22]; chữ và nút của [9], [10], [11], [19], [20] đứng trên nền đó.

```yaml
screen: ADM-SET01
route: /settings/holiday-theme
claude-design: https://claude.ai/artifact/3M5RRutoYYqjqPYXawRRV2
prototype: design/ADM-SET01.html
blocks:
  1:
    name: Sidebar
    type: nav
    content: >-
      Tấm kính glass-hi cố định, cách trên, dưới và trái 16px, rộng 256px (side-w), bo r-xl 30px, padding 14px
      14px 12px, các phần cách nhau 10px; nội dung trang cách sidebar 32px. Từ 761px đến 1279px thu thành rail
      rộng 84px chỉ có icon; từ 760px trở xuống ẩn, mở bằng [19].
    a11y: Thẻ aside có aria-label "Điều hướng quản trị"; ở rail, mỗi mục giữ tên truy cập.
    ac: [AC8, AC9, AC10]
  2:
    name: Wordmark "Lantern Drivers" và dòng "Quản trị nội dung"
    type: link
    content: >-
      Tên thương hiệu từ cấu hình, 21px 700, letter-spacing -0.02em, màu ink; dòng dưới 11px 600 màu muted, cách
      4px. Không có biểu tượng hình. Ở rail phần chữ ẩn.
    behavior: Về trang đầu của admin, / (chuyển tới trang này).
    ac: [AC8]
  3:
    name: Nút "Thu gọn"
    type: button
    content: Nút tròn 32px cạnh wordmark, thu sidebar thành rail; chỉ có từ 1280px.
    states:
      Epic này: >-
        Không hiện; làm cùng Epic cần nó. Rail ở 761–1279px vẫn theo design system, không cần nút này.
  4:
    name: Ô "Tìm kiếm ⌘K"
    type: button
    content: Viên thuốc cao 40px nền card-2, icon kính lúp, chữ "Tìm kiếm" 13.5px màu muted, phím tắt ⌘K.
    states:
      Epic này: Không hiện, vì chưa có tính năng tìm; làm cùng Epic cần nó.
  5:
    name: Nhóm "Nội dung" (Tổng quan, Tuyến xe, Tour trong ngày, Đội xe, Bài viết, Đánh giá, Ảnh và video)
    type: nav group
    content: >-
      Nhãn nhóm 11px 700 viết hoa, letter-spacing .08em, màu muted. Mỗi mục cao 37px, padding 0 12px, icon 20px
      màu muted, chữ 13.5px 600 màu ink-2; số đếm bên phải (nền accent-soft, chữ accent-text 11px 700) là số
      việc cần làm, không phải tổng số mục.
    states:
      Epic này: >-
        Không có mục nào, vì chưa trang nào có; ẩn cả nhãn nhóm cho tới khi có mục đầu tiên. Sidebar ở Epic này
        chỉ có nhóm Cài đặt.
    ac: [AC8, AC10]
  6:
    name: Nhóm "Cài đặt"
    type: nav group
    content: >-
      Cùng kiểu với [5]. Ở Epic này chỉ có mục "Theme dịp lễ"; Trang chủ, Thương hiệu, Kênh liên hệ và Ngôn ngữ
      hiện cùng Epic làm trang đó (F02, F05, F10).
    states:
      current: >-
        Mục đang xem có viên thuốc nền accent-grad, chữ và icon trắng, bóng 0 8px 14px -6px accent-glow, và
        aria-current="page".
      hover: Nền card-2, chữ ink.
    ac: [AC8, AC10]
  7:
    name: Công tắc "Giao diện tối"
    type: switch
    content: >-
      Hàng cao 40px ở chân sidebar, trên vạch line: icon mặt trăng, chữ "Giao diện tối" 13.5px 600, công tắc
      46x28px; khi bật nền màu on (xanh lá) và núm trắng 24px trượt sang phải 18px.
    behavior: >-
      Lần đầu admin theo chế độ của máy. Bấm thì đổi sáng hay tối ngay và lưu, giữ khi tải lại. Theme dịp lễ áp
      lên cả hai, như Giáng sinh sáng và Giáng sinh tối.
    a11y: role="switch", aria-checked, tên "Giao diện tối".
    ac: [AC8, AC20]
  8:
    name: Khối tài khoản
    type: menu button
    content: >-
      Viên thuốc nền card-2, viền trong line: avatar tròn 34px nền h1 với chữ cái đầu của email, dòng đậm "Tài
      khoản quản trị" 13.5px, dòng nhỏ là email đang đăng nhập, thay dòng "Đăng nhập qua VPS" của thiết kế vì
      admin đăng nhập bằng token của api; cuối khối là icon mũi tên lên xuống.
    behavior: >-
      Bấm thì mở menu nhỏ phía trên khối, kiểu kính glass-hi bo r-md: "Ngôn ngữ" với Tiếng Việt và English (đổi
      ngay và lưu), rồi "Đăng xuất" về ADM-AUTH01. Đây là chỗ đổi ngôn ngữ và đăng xuất duy nhất của admin.
    a11y: aria-haspopup, aria-expanded; phím Esc đóng menu và focus về khối.
    ac: [AC8]
  9:
    name: Lời chào "Chào buổi sáng"
    type: text
    content: >-
      Ở thanh trên từ 761px, 20px 600, letter-spacing -0.015em (17px ở 761–999px). Thanh trên có lời chào và
      dòng trạng thái lưu; tên trang là H1 [12] ngay dưới. Theo giờ của máy: "Chào buổi sáng" trước 11:00, "Chào
      buổi chiều" từ 11:00 đến 17:59, "Chào buổi tối" từ 18:00; bản tiếng Anh "Good morning", "Good afternoon",
      "Good evening".
    ac: [AC8]
  10:
    name: Dòng trạng thái lưu "Đã lưu lúc 10:42 · web cập nhật sau vài giây"
    type: status
    content: >-
      Dưới lời chào, 12.5px 500 màu muted, cắt bằng dấu ba chấm khi dài; trước chữ là chấm good 8px có quầng
      thở 2s. Chỉ hiện sau khi lưu; giờ là giờ lưu xong, dạng HH:mm. Dưới 761px thanh trên không có dòng này:
      nó hiện ngay dưới nút [16], ở chỗ của ghi chú [17].
    a11y: >-
      role="status" để trình đọc màn hình đọc khi lưu xong; khi giảm chuyển động, chấm không thở.
    ac: [AC22, AC23]
  11:
    name: Nút "Xem trên web"
    type: link
    content: Nút icon tròn 42px trên kính ở góc phải thanh trên (40px dưới 761px), icon mũi tên ra ngoài.
    behavior: Mở trang chủ web của cùng môi trường ở tab mới, có rel="noopener".
    a11y: aria-label "Xem trên web (mở tab mới)".
    ac: [AC11]
  12:
    name: Tiêu đề trang "Theme dịp lễ" và mô tả
    type: heading
    content: >-
      H1 cỡ clamp(28px, 2.6vw, 38px), 600, letter-spacing -0.025em. Mô tả 14px màu muted, rộng tối đa 70ch,
      cách H1 8px: "Chọn giao diện theo dịp lễ cho cả web và admin. Sáng hay tối vẫn do từng người xem chọn;
      theme dịp lễ áp lên cả hai."
    ac: [AC8]
  13:
    name: Thẻ "Chọn theme"
    type: card
    content: >-
      Thẻ kính rộng tối đa 760px, bo r-lg 26px, padding 18px 20px 20px (16px dưới 761px, bo 24px). Tiêu đề H2
      "Chọn theme" 15px 600; dòng "Theme đang dùng có viền xanh." 12.5px màu muted. Lưới thẻ theme cột tối thiểu
      240px, cách 18px (12px dưới 761px).
    a11y: Thẻ section có aria-labelledby trỏ tới H2.
    ac: [AC21]
  14:
    name: Thẻ theme "Mặc định"
    type: radio card
    content: >-
      Nền card, viền trong 1px line, bo 26px, padding 10px. Ảnh xem trước cao 150px (110px dưới 761px), bo 16px:
      dải #0060d8 sang #00a0f0 với vạch cam #ff7a1a. Rồi "Quanh năm" 12px 600 màu muted, "Mặc định" 15px 600, và
      "Web nhấn màu cam đèn lồng; admin có quầng xanh sau lớp kính." 12.5px màu muted. Chân thẻ có nhãn "Đang
      dùng" (pill chữ good trên nền good-soft) và vòng chọn 20px ở bên phải.
    states:
      đang dùng: Viền trong 2px màu accent và nhãn "Đang dùng".
      đang chọn: Vòng chọn nền accent có dấu tick trắng; viền và nhãn chỉ đổi sau khi lưu.
      focus: Viền focus 2px màu accent, cách thẻ 2px.
    a11y: >-
      Mỗi thẻ là label của một input radio thật, ẩn khỏi mắt, trong role="radiogroup" tên "Theme dịp lễ"; phím
      mũi tên đổi lựa chọn. Ảnh xem trước aria-hidden.
    ac: [AC21]
  15:
    name: Thẻ theme "Giáng sinh"
    type: radio card
    content: >-
      Như [14]; ảnh xem trước có chấm tuyết trắng cách nhau 24px và vạch đỏ #e0263a. Chữ: "Dịp lễ", "Giáng
      sinh", và "Web nhấn màu đỏ, tuyết rơi trên ảnh hero; admin có quầng đỏ, trắng và xanh lá thông."
    states:
      đang dùng: Như [14].
      đang chọn: Như [14].
    ac: [AC21, AC22]
  16:
    name: Nút "Áp dụng"
    type: button
    content: Nút chính btn--primary cao 40px, nền accent-grad, chữ trắng 13.5px 600, icon dấu tick 18px.
    behavior: >-
      Lưu theme đang chọn qua api bằng token của admin. Lưu xong thì [10] hiện "Đã lưu lúc <giờ> · web cập nhật
      sau vài giây", viền và nhãn "Đang dùng" sang thẻ vừa lưu, và admin đổi ngay sang theme đó. Web đổi theo
      trong vòng 30 giây.
    states:
      không đổi: Khi lựa chọn trùng theme đang dùng, nút mờ và không lưu (aria-disabled="true").
      đang lưu: Chữ "Đang lưu…", nút bị khóa.
      lỗi: >-
        Thiết kế chưa có; dựng theo mô tả này. Dưới nút, chữ bad trên nền bad-soft, có icon: "Chưa lưu được theme. Kiểm tra mạng
        rồi bấm Áp dụng lần nữa."; api trả 401 thì về ADM-AUTH01, đăng nhập xong quay lại trang này; api trả 403
        thì "Tài khoản này không có quyền đổi theme.". Theme đang dùng giữ nguyên.
    ac: [AC22, AC23, AC26]
  17:
    name: Ghi chú "Web đổi theme sau vài giây, không cần build lại."
    type: text
    content: >-
      Icon thông tin 17px và chữ 12.5px màu muted, cách nút [16] 16px; dưới 761px xuống dòng dưới nút, và sau
      khi lưu thì dòng trạng thái [10] thay chỗ nó.
    ac: [AC22]
  18:
    name: Nền tường và quầng màu
    type: background
    content: >-
      Lớp cố định phía sau mọi tấm kính: dải tường wall và năm quầng tròn. Mặc định: xanh dương, cam, xanh ngọc,
      xanh lá, trắng. Giáng sinh: quầng đỏ, trắng và xanh lá thông thay ba quầng xanh. Bản tối có dải tường và
      quầng tối. Dưới 761px các quầng nhỏ hơn.
    a11y: aria-hidden.
    ac: [AC22, AC27]
  19:
    name: Nút "Mở menu"
    type: button
    content: Chỉ có dưới 761px, ở góc trái thanh trên, nút icon phẳng 40px, icon ba gạch.
    behavior: >-
      Mở sidebar thành ngăn kéo từ bên trái, phủ lớp mờ lên trang, focus vào mục đầu. Phím Esc, bấm lớp mờ hay
      chọn một mục thì đóng, focus về nút này.
    a11y: aria-expanded, aria-controls; ngăn kéo có role="dialog", aria-modal="true" và giữ focus bên trong.
    ac: [AC9]
  20:
    name: Tên trang trên thanh trên "Theme dịp lễ"
    type: text
    content: Chỉ có dưới 761px, thay [9] và [10]; 17px 600, cắt bằng dấu ba chấm khi dài.
    ac: [AC9]
  21:
    name: Thanh tab (Tổng quan, Tuyến, Bài viết, Ảnh, Thêm)
    type: nav
    content: Thanh kính viên thuốc ở đáy màn hình dưới 761px, năm ô cao 54px.
    states:
      Epic này: >-
        Không hiện, vì các trang của nó chưa có. Trên mobile sidebar mở bằng [19].
    ac: [AC10]
  22:
    name: Nền của thanh trên khi trang đã cuộn
    type: background
    content: >-
      Lớp kính phủ cả khối .top, nằm sau chữ và nút của [9], [10], [11], [19], [20]; dùng chung một khối ở 1440px, ở
      rail 761–1279px và ở 390px. Chưa cuộn (cuộn không quá 8px): trong suốt, đúng như ảnh của thiết kế. Đã cuộn quá
      8px: kính glass-hi với blur và vân grain như sidebar, hiện dần trong dur-base (300ms) và che nội dung trôi dưới
      thanh; cuộn về đầu thì mờ dần. Không viền, không bóng, không thêm màu. Phủ từ mép trên cửa sổ (cả lề trên 16px và
      vùng safe-area của iPhone) tới đáy khối. Từ 761px: cao 80px, từ mép trái của cột bên phải sidebar hay rail tới
      mép phải của nội dung (cách mép cửa sổ 28px, 18px dưới 1000px), hai góc dưới bo r-lg 26px. Dưới 761px: cao 64px
      cộng safe-area, tràn hết chiều ngang, hai góc dưới bo r-md 16px. Theo Q1 của ux (comment 11168 trên PCAR-100),
      lớp kính dùng glass-solid thay glass-hi, để chữ trên thanh đạt 4.5:1 (NFR25): đo trên Chrome ở 1440px, giao diện
      sáng, với ảnh gần đen trôi dưới dòng "Đã lưu lúc…", chữ --muted trên glass-hi chỉ đạt 3,0:1, trên glass-solid
      đạt 6,5:1 (comment 11170 trên PCAR-100). Blur, vân, hình dáng và mọi điều khác giữ như trên.
    states:
      chưa cuộn: trong suốt.
      đã cuộn: glass-hi, blur, grain; glass-solid thay glass-hi, theo Q1 (xem content).
      giảm chuyển động: hiện ngay, không mờ dần.
      không có backdrop-filter, hay máy bật giảm độ trong suốt: nền đặc glass-solid khi đã cuộn, như mọi kính của admin.
      sáng, tối, Giáng sinh sáng, Giáng sinh tối: >-
        cùng token glass-hi của chế độ sáng hay tối; theme dịp lễ chỉ đổi quầng màu của nền [18], không đổi token kính.
    behavior: >-
      "Đã cuộn" là cuộn quá 8px, để cuộn nảy ở iPhone không làm nháy; đo bằng scroll hay IntersectionObserver do fe-dev
      chọn. Trang có scroll-padding-top bằng chiều cao thanh cộng 8px: 88px từ 761px, 72px cộng safe-area dưới 761px.
    a11y: >-
      Lớp kính chỉ để trang trí, không vào cây truy cập. Chữ trên thanh đạt 4.5:1 (NFR25, AC27). Ô nhận focus bằng Tab
      không nằm dưới thanh (WCAG 2.2, 2.4.11). Hộp xác nhận, ngăn kéo mobile và menu tài khoản vẫn nằm trên thanh
      (z-index của thanh giữ 20).
    ac: [AC8, AC9, AC27]
```

### ADM-AUTH01 · Đăng nhập

Trang riêng, không có sidebar, sau lớp basic auth của VPS. Nền tường và quầng màu như ADM-SET01.18. Ở giữa là thẻ kính `.card` rộng tối đa 400px, bo 26px, padding 18px 20px 20px; dưới 761px thẻ rộng hết màn hình trừ lề 14px. Các phần trong thẻ cách nhau 16px; nhãn cách ô nhập 6px.

```text
ADM-AUTH01 · Đăng nhập · desktop và mobile
+------------------------------------------------------------+
|             nền tường và quầng màu như ADM-SET01           |
|          +--------------------------------------+          |
|          | [1] Lantern Drivers                  |          |
|          |     Quản trị nội dung                |          |
|          |                                      |          |
|          | [2] Đăng nhập                        |          |
|          | [3] Email                            |          |
|          |     [______________________________] |          |
|          | [4] Mật khẩu                         |          |
|          |     [______________________________] |          |
|          | [5] Thông báo lỗi                    |          |
|          | [6] (           Đăng nhập          ) |          |
|          | [7] (Tiếng Việt) (English)           |          |
|          +--------------------------------------+          |
+------------------------------------------------------------+
```

```yaml
screen: ADM-AUTH01
route: /login
blocks:
  1:
    name: Wordmark "Lantern Drivers" và dòng "Quản trị nội dung"
    type: text
    content: Như ADM-SET01.2, nhưng không phải link.
  2:
    name: Tiêu đề "Đăng nhập"
    type: heading
    content: H1 20px 600, letter-spacing -0.015em, màu ink.
  3:
    name: Ô Email
    type: input
    content: >-
      Nhãn "Email" 12.5px 600 ở trên; ô .input cao 42px, bo 14px, nền card, viền trong line-2. Kiểu email,
      autocomplete email.
    validation: >-
      Trống thì "Nhập email."; sai định dạng thì "Email chưa đúng định dạng.". Lỗi hiện dưới ô, chữ bad 12.5px có
      icon, ô có viền bad.
    states:
      focus: Viền accent 1.5px và quầng accent-soft 4px.
    a11y: Nhãn gắn với ô; lỗi nối qua aria-describedby, ô có aria-invalid khi sai.
  4:
    name: Ô Mật khẩu
    type: input
    content: Như [3], kiểu password, autocomplete current-password.
    validation: Trống thì "Nhập mật khẩu.".
    a11y: Như [3].
  5:
    name: Thông báo lỗi
    type: text
    content: >-
      Chữ bad trên nền bad-soft, bo 12px, có icon. Email hay mật khẩu sai thì "Email hoặc mật khẩu không đúng.";
      sai quá nhiều lần (429) thì "Đăng nhập sai quá nhiều lần. Thử lại sau ít phút."; không tới được api thì
      "Chưa kết nối được tới máy chủ. Thử lại sau.". Không có lỗi thì không chiếm chỗ.
    a11y: role="alert".
  6:
    name: Nút "Đăng nhập"
    type: button
    content: Nút chính btn--primary rộng hết thẻ, cao 40px.
    behavior: >-
      Kiểm hai ô; sai thì focus vào ô sai đầu tiên. Đúng thì gửi tới api; thành công thì về / của admin, tức
      ADM-SET01.
    states:
      đang gửi: Chữ "Đang đăng nhập…", nút bị khóa.
    ac: [AC8]
  7:
    name: Bộ chọn ngôn ngữ "Tiếng Việt", "English"
    type: segmented control
    content: >-
      .seg căn giữa dưới nút: hai nút cao 30px, chữ 12.5px 600; nút đang chọn nền trắng (tối thì #fff3), chữ ink.
      Mặc định Tiếng Việt.
    behavior: Đổi ngôn ngữ của admin ngay và lưu, như menu Ngôn ngữ ở ADM-SET01.8.
    a11y: Mỗi nút có aria-pressed; tên "English" có lang="en".
```

### ADM-ERR01 · Không tìm thấy trang

Hiện với mọi đường dẫn admin không có trang, gồm đường dẫn cũ của các trang mẫu đã gỡ (`/products`, `/products/:productId`, `/admin`, `/admin/products/:productId/edit`, `/about`, `/profile`). Chưa đăng nhập thì về ADM-AUTH01 trước. Nằm trong khung admin; trên mobile, khung như ADM-SET01 bản mobile. Bố cục chữ như tiêu đề trang ADM-SET01.12.

Trang lỗi khi render hỏng (ErrorBoundary của admin) dùng cùng bố cục, không có mã màn hình riêng: H1 "Đã có lỗi", mô tả "Thử lại sau ít giây.", và nút chính "Thử lại" thay [6], gọi lại render.

```text
ADM-ERR01 · Không tìm thấy trang · desktop 1440 px
+------------------------------------------------------------------------------------+
| +----------------------+                                                           |
| | [1] Sidebar          |  [2] Chào buổi sáng                                  [3]  |
| |     Lantern Drivers  |                                                           |
| |     CÀI ĐẶT          |  [4] Không tìm thấy trang                                 |
| |     Theme dịp lễ     |  [5] Trang này không có trong admin, hoặc đã bị gỡ.       |
| |                      |  [6] (Về trang đầu)                                       |
| |                      |                                                           |
| |     Giao diện tối    |                                                           |
| |     Tài khoản        |                                                           |
| +----------------------+                                                           |
+------------------------------------------------------------------------------------+
```

```yaml
screen: ADM-ERR01
route: '*'
blocks:
  1:
    name: Sidebar
    type: nav
    content: Như ADM-SET01.1 đến ADM-SET01.8; không mục nào đang chọn.
    ac: [AC10]
  2:
    name: Lời chào
    type: text
    content: >-
      Như ADM-SET01.9, không có dòng trạng thái lưu. Dưới 761px thay bằng nút "Mở menu" và tên trang, như
      ADM-SET01.19 và ADM-SET01.20.
  3:
    name: Nút "Xem trên web"
    type: link
    content: Như ADM-SET01.11.
    ac: [AC11]
  4:
    name: Tiêu đề "Không tìm thấy trang"
    type: heading
    content: H1 như ADM-SET01.12.
    ac: [AC10]
  5:
    name: Mô tả "Trang này không có trong admin, hoặc đã bị gỡ."
    type: text
    content: 14px màu muted, cách H1 8px.
    ac: [AC10]
  6:
    name: Nút "Về trang đầu"
    type: link
    content: Nút chính btn--primary cao 40px, cách mô tả 20px.
    behavior: Về / của admin, tức ADM-SET01.
```

### ADM-ERR02 · Không có quyền

Hiện khi tài khoản đã đăng nhập thiếu quyền của trang đang mở, cùng ý với AC26 ở api. Nằm trong khung admin như ADM-ERR01.

```text
ADM-ERR02 · Không có quyền · desktop 1440 px
+------------------------------------------------------------------------------------+
| +----------------------+                                                           |
| | [1] Sidebar          |  [2] Chào buổi sáng                                  [3]  |
| |     Lantern Drivers  |                                                           |
| |     CÀI ĐẶT          |  [4] Không có quyền                                       |
| |     Theme dịp lễ     |  [5] Tài khoản này không có quyền mở trang này.           |
| |                      |  [6] (Đăng nhập tài khoản khác)                           |
| |                      |                                                           |
| |     Giao diện tối    |                                                           |
| |     Tài khoản        |                                                           |
| +----------------------+                                                           |
+------------------------------------------------------------------------------------+
```

```yaml
screen: ADM-ERR02
route: /access-denied
blocks:
  1:
    name: Sidebar
    type: nav
    content: Như ADM-ERR01.1.
  2:
    name: Lời chào
    type: text
    content: Như ADM-ERR01.2.
  3:
    name: Nút "Xem trên web"
    type: link
    content: Như ADM-SET01.11.
  4:
    name: Tiêu đề "Không có quyền"
    type: heading
    content: H1 như ADM-SET01.12.
  5:
    name: Mô tả "Tài khoản này không có quyền mở trang này."
    type: text
    content: 14px màu muted, cách H1 8px.
  6:
    name: Nút "Đăng nhập tài khoản khác"
    type: button
    content: Nút chính btn--primary cao 40px, cách mô tả 20px.
    behavior: Đăng xuất rồi về ADM-AUTH01.
```

## Design System

Giá trị lấy từ `tokens.json` của hai design system trong inbox, và từ CSS của hai prototype: đó là giá trị chính xác, không phải ước lượng từ ảnh. Cả hai app chưa có `docs/design-system/<app>.md`, nên mọi mục là "mới"; theo SPEC, Task design system của fe-dev viết `web.md` và `admin.md`.

**App:** web · **Design system của app:** chưa có

| Loại | Tên | Giá trị | Có hay mới |
|---|---|---|---|
| Theme | light, dark, christmas, christmas-dark | Đặt bằng data-theme trên html. Theme dịp lễ giữ màu xanh thương hiệu, chỉ đổi nhóm accent và thêm tuyết trên hero | mới |
| Màu | bg / bg-alt / surface / line | Sáng #f4f8fc / #eaf1f9 / #ffffff / #dce6f2; tối #0b1220 / #0f1828 / #121c2e / #25334b. Nền trang, nền xen kẽ và rê chuột, footer và menu, viền | mới |
| Màu | ink / ink-muted / ink-faint | Sáng #0e1a2b / #4a5a70 / #5b6b82; tối #eef3fa / #b4c0d3 / #8a97ad. Tiêu đề và nội dung, mô tả, nhãn nhỏ | mới |
| Màu | blue / blue-hover / on-blue | #0066e6 / #0055c4 (tối #0a5fd0) / #ffffff. Nút chính | mới |
| Màu | blue-text / blue-strong / blue-tint | Sáng #0066e6 / #0055c4 / #e6f0ff; tối #6aaeff / #8cc0ff / #15294a. Link, chữ cuối của wordmark, chip | mới |
| Màu | blue-bright | #0070f8 (tối #4d9cff), chỉ cho chữ từ 24px, như "Central Vietnam" | mới |
| Màu | accent / accent-text / accent-tint | Mặc định sáng #ff7a1a / #c2410c / #fff3e8, tối #ff8a3d / #ffa766 / #3a2416; Giáng sinh sáng #e0263a / #b91c1c / #feecec, tối #ff5c6c / #ff9aa5 / #3b1519. Gạch chân chữ nhấn, ngôi sao; không đặt chữ lên accent | mới |
| Màu | glass / glass-sheen / glass-thick / rim-low | Sáng #ffffff80 / #ffffff73 / #ffffffe6 / #ffffffb3; tối #121c2eb8 / #ffffff14 / #121c2eeb / #ffffff33. Kính của thanh trên, menu mở. rim-low là viền 1px đều bốn cạnh của kính, một màu; ngày 2026-12-08 người chọn viền đều này thay cho vệt sáng trên và dưới (rim-low cũ sáng #ffffff73, tối #ffffff12) | mới |
| Màu | scrim | #0e1a2b59 (tối #00000080), lớp mờ sau menu mobile | mới |
| Màu | chấm app chat | WhatsApp #25d366, KakaoTalk #fee500 (icon #191919), LINE #06c755, Zalo #0068ff, Messenger #0084ff, Call màu blue; logo chính thức thay chấm ở Epic F05 | mới |
| Font | font-sans | Zalando Sans variable 400–800 (latin, latin-ext, vietnamese, mỗi file khoảng 65 KB), SIL OFL 1.1; dùng 400, 600, 700, 800; trang en, vi, fr | mới |
| Font | font-sans-ko / font-sans-ja / font-sans-zh | Zalando Sans cho chữ Latin và số, rồi font CJK của máy; letter-spacing 0, đậm tối đa 700, line-height nội dung 1.75 | mới |
| Font | display / display-sm | 56/60 800 -0.025em; 36/40 800 -0.02em dưới 900px. H1 của hero | mới |
| Font | h2 / h2-sm | 32/38 800 -0.02em; 26/32 800 dưới 600px. H1 của USR-ERR01 | mới |
| Font | lead / body / body-sm | 18/29, 16/26, 14/22, cùng 400 | mới |
| Font | label / eyebrow / caption | 15/20 600; 13/18 700 viết hoa .08em; 13/18 400 | mới |
| Khoảng cách | space-1 đến space-20 | 4, 8, 12, 16, 20, 24, 32, 40, 48, 64, 80 px; lề trang 16 / 24 / 32 px (dưới 600, từ 600, từ 900 px) | mới |
| Bo góc | radius-xs / sm / md / lg / xl / full | 6 / 12 / 16 / 22 / 28 / 9999 px. Thanh trên, nút, chip là viên thuốc; menu radius-lg | mới |
| Bóng | shadow-sm / shadow-lg / shadow-blue | 0 1px 2px #0e1a2b0f, 0 8px 24px -16px #0e1a2b40 / 0 1px 2px #0e1a2b0f, 0 20px 44px -22px #0e1a2b52 / 0 10px 22px -12px #0066e6 | mới |
| Bóng | focus-ring | Khe 2px màu bg rồi vòng 2px #0066e6. glass-edge (inset 0 1px 0 #fffffff2, inset 0 -1px 0 #ffffff73) đã bỏ: ngày 2026-12-08 người chọn viền rim-low 1px đều bốn cạnh thay cho vệt sáng trên và dưới, vì hai vệt đó làm cạnh trên và dưới trông dày hơn hai bên | mới |
| Blur | blur-glass / blur-thick / blur-liquid | 18 / 24 / 12 px, kèm saturate 160% (liquid 180% và brightness 1.08) | mới |
| Kích thước | control-sm / control-md / control-lg / header-h | 40 / 46 / 56 / 62 px; vùng bấm tối thiểu 44px trên mobile | mới |
| Chuyển động | dur-fast / dur-base / dur-enter / dur-slow | 120 / 220 / 600 / 900 ms; ease-out cubic-bezier(.2, .8, .2, 1), ease-back cubic-bezier(.34, 1.4, .64, 1); giảm chuyển động thì về 0 | mới |
| Điểm ngắt | 420, 600, 900, 1200 px | Từ 900px thanh trên có đủ menu và nút sáng/tối; 1200px là cột nội dung | mới |
| Component | Kính ld-glass / ld-glass-thick / ld-glass-liquid | Blur và viền sáng, không bẻ cong nền; nền surface đặc khi giảm độ trong suốt, giảm chuyển động hay máy yếu (ld-solid) | mới |
| Component | Header ld-header | Viên thuốc kính 62px; dưới 900px ẩn menu chính và nút sáng/tối, nút chat chỉ còn icon, có nút menu | mới |
| Component | Button ld-btn | primary, secondary, ghost, white, glass; sm 40, md 46, lg 56 px, block; rê chuột, nhấn co 0.97, focus-ring, disabled mờ 45% | mới |
| Component | Icon button ld-iconbtn | Tròn 40px, icon 20px, nền trong suốt khi ở thanh trên | mới |
| Component | Wordmark ld-wordmark | Chữ của tên thương hiệu, 800, chữ cuối blue-text; bản lg 40px, bản inverse trên dải xanh | mới |
| Component | Language switcher ld-lang, Menu ld-menu | Nút 40px; danh sách tối thiểu 232px trên ld-glass-thick, dòng đang xem blue-text có tick | mới |
| Component | Theme switch ld-seg | Ba nút 34px có aria-pressed | mới |
| Component | Chip ld-chip | Cao 34px, nền blue-tint, chữ blue-strong 14px 600 | mới |
| Component | Hero ld-hero--full | Tràn màn hình, cao 100svh, chữ theo cột 1200px; tuyết của theme Giáng sinh | mới |
| Component | Chat buttons ld-chat | Cao 46px (bản sm 36px), chấm màu 22px của từng app | mới |
| Component | Footer ld-footer | Lưới 1.5fr 1fr 1fr 1fr, dưới 900px hai cột; hàng dưới có bản quyền, bộ chọn sáng/tối, link pháp lý | mới |

**App:** admin · **Design system của app:** chưa có

| Loại | Tên | Giá trị | Có hay mới |
|---|---|---|---|
| Theme | light, dark, christmas, christmas-dark | Đặt bằng data-theme. Theme dịp lễ giữ màu nhấn xanh, chỉ đổi quầng màu sau kính | mới |
| Màu | bg / wall | #e7ecf3 (tối #04070d); dải tường 140deg #dce8f8, #edf2f9, #e2f1ee (tối #050b17, #04070d, #03100f) | mới |
| Màu | ink / ink-2 / muted | Sáng #0b1220 / #283142 / #3f4757; tối #f2f5fa / #ced5e1 / #b6bfcd | mới |
| Màu | accent / accent-text / accent-soft / accent-grad | Sáng #007aff / #005ec4 / #007aff1c, dải nút chính #066cdf sang #0056c2; tối #0a84ff / #6cb4ff / #0a84ff2e, dải #0d6ad6 sang #0056c2. Chữ thường không đặt lên accent phẳng | mới |
| Màu | glass / glass-hi / glass-solid | Sáng #ffffff70 / #ffffff80 / #f8fafdd6; tối #0e121b80 / #1216218f / #161a22e0. Card, sidebar, nền đặc khi không có blur | mới |
| Màu | card / card-2 / card-3, line / line-2 | Sáng #ffffff80 / #ffffff57 / #0f192d14, #0f192d14 / #0f192d26; tối #ffffff14 / #ffffff0d / #ffffff1a, #ffffff14 / #ffffff26 | mới |
| Màu | good / good-soft, bad / bad-soft, on | Sáng #18753a / #34c75929, #c4261c / #ff3b301f, công tắc #34c759; tối #4fdc78 / #30d15826, #ff6f66 / #ff696126, #30d158 | mới |
| Màu | orb-1 đến orb-5 | Mặc định xanh dương, cam, xanh ngọc, xanh lá, trắng; Giáng sinh: orb-1 đỏ (#f0475a, #c4162c), orb-3 trắng, orb-4 xanh lá thông (#4fc98c, #15834d) | mới |
| Font | font-sans | Zalando Sans như web, thay Urbanist của cirrel vì Urbanist thiếu dấu tiếng Việt; thân 500, nút và nhãn 600 | mới |
| Font | fs-2xs đến fs-display | 11, 12, 12.5, 13.5, 14, 15, 17, 20, 22, 26, 34 px | mới |
| Khoảng cách | gap, padding card | 18px giữa các card (12px dưới 761px); padding card 18px 20px 20px | mới |
| Bo góc | r-sm / r-md / r-lg / r-xl / r-pill | 12 / 16 / 26 / 30 / 99 px | mới |
| Bóng | glow / shadow / shadow-lg | Viền trong sáng (inset 0 0 0 1px #ffffff59, inset 0 1px 0 #fffffff2…); 0 1px 1px #0f1e3c0a, 0 18px 40px -22px #0f1e3c61; 0 2px 6px #0f1e3c14, 0 40px 80px -28px #0f1e3c73 | mới |
| Kính | blur, grain | blur(30px) saturate(200%), tối saturate(150%) brightness(.5); vân nhiễu 128px soft-light, fe-dev tự tạo thay grain.png của design system | mới |
| Bố cục | side-w / side-rail / max | 256 / 84 / 1480 px | mới |
| Điểm ngắt | 761, 1280 px | Dưới 761px: thanh trên mobile, sidebar thành ngăn kéo; 761–1279px: rail; từ 1280px: sidebar đầy đủ | mới |
| Chuyển động | ease | cubic-bezier(.22, 1, .36, 1); giảm chuyển động thì thời lượng gần 0 | mới |
| Component | Sidebar .side, .nav-item | Kính glass-hi 256px; mục cao 37px, mục đang xem nền accent-grad chữ trắng; nhãn nhóm 11px viết hoa | mới |
| Component | Top bar .top | Cao tối thiểu 64px (48px dưới 761px); lời chào và trạng thái lưu; nút icon bên phải | mới |
| Component | Card .card | Kính glass, bo 26px, ánh sáng phía trên, viền gradient 1px | mới |
| Component | Button .btn, .icon-btn | .btn cao 40px (sm 32px), bản primary nền accent-grad; .icon-btn tròn 42px trên kính, bản flat | mới |
| Component | Switch .switch | 46x28px, núm 24px, bật nền on | mới |
| Component | Pill .pill | Cao 24px, chấm 6px, bản good, warn, info, accent | mới |
| Component | Radio card .ptile.theme-tile | Ảnh xem trước 150px, nhãn nhỏ, tên, mô tả, chân có pill và vòng chọn .check | mới |
| Component | Input .input | Cao 42px, bo 14px; focus viền accent 1.5px và quầng accent-soft 4px; lỗi viền bad | mới |
| Component | Segmented .seg | Nút cao 30px trong khung viên thuốc, nút đang chọn nền trắng | mới |

## Open Questions

Không còn câu hỏi mở. Ngày 2026-12-05 bạn đồng ý mọi đề xuất của Q1–Q13, và các quyết định đã ghi vào chỗ của chúng: tiền tố và vùng của mã màn hình ở `docs/design-system/screens.md`; menu chính và menu mobile của web ở USR-HOME01.3 và USR-HOME01.7; danh sách ngôn ngữ ở USR-HOME01.5; thanh trên không dính khi cuộn ở USR-HOME01.1; chấm màu của app chat ở USR-HOME01.15; nhóm Nội dung, lời chào của thanh trên, ô tìm kiếm, nút thu gọn, thanh tab, trạng thái lưu, lỗi khi lưu và khối tài khoản ở các khối của ADM-SET01; trang mẫu gỡ khỏi admin và vân của kính ở phần mở đầu của ADM-SET01; trang lỗi khi render hỏng ở USR-ERR01 và ADM-ERR01.

Các câu trả lời cho Q2, Q3 và Q4 đổi AC2, AC3 và AC8 của spec.md, và câu trả lời cho Q9 thêm vào quyết định của story Khung của admin: ux đã nhờ ba sửa spec.md bằng comment trên PCAR-8.
