# Design: Đội xe và tài xế

> **Epic:** PCAR-154 · **Jira:** https://phunghuutung12b4.atlassian.net/browse/PCAR-154 · **Spec:** docs/specs/PCAR-154/spec.md · **Status:** Approved 2026-12-26
>
> **Figma version:** none
>
> **Claude Design version:** 1798263323-e891

Cách đọc:

- **6 màn vẽ trên Claude Design** (canvas "Lantern Drivers – Màn hình nền", trang "Đội xe và tài xế (Epic B)", 10 artboard) dựng theo ảnh và trang render `design/<mã>.html`. Màu, cỡ và khoảng cách chính xác nằm trong khối CSS "Epic B · Fleet and drivers" (web) và phần cuối khối "PCAR-152 · Info pages and contact settings" (admin, các class `ap-*`) của các trang đó. Mở ở 1440 px và 390 px.
- **Ảnh chỉ giữ 2.000 px trên cùng** của màn dài; phần dưới xem trong trang render.
- **Bản vẽ là chuẩn về bố cục, SPEC là chuẩn về nội dung và hành vi.** Chữ trong ảnh và trang render là chữ mẫu. Chữ cam trong ngoặc vuông, tên tài xế, giá, nhãn "Ảnh thật: …" và dải màu thay ảnh là ghi chú của bản vẽ.
- **Phần chung của mọi trang web** trong ảnh: header là USR-HOME01.1 đến .7, footer là USR-HOME01.14 đến .22, nút nổi là USR-BOOK01.1 của PCAR-152. USR-FLT01 và USR-FLT02 không lặp lại những khối đó. Cả hai trang có nút nổi, không có thanh liên hệ cố định.
- **Hai màn chỉ đổi vài khối** (USR-HOME01, USR-INFO05): khung chữ chỉ vẽ các khối đó và giữ số khối cũ. Mọi khối khác giữ như cũ.
- **Chuỗi cố định** của web nằm ở bảng "Chuỗi cố định" cuối phần Screen Details. Chuỗi của admin ghi ngay trong các khối, bằng tiếng Việt; fe-dev viết bản tiếng Anh như các màn admin khác.
- **Phần ảnh không vẽ:** trạng thái đang tải, lỗi, trống, không có giá, không có ảnh và các câu báo lỗi dùng đúng chữ và cách hiện ghi trong các khối.
- **Bề rộng và ngôn ngữ ảnh không có** (ảnh chỉ ở 1440 px và 390 px): web ở 900 px, admin từ 761 đến 1279 px, và tiếng Hàn, Nhật, Trung theo các khối của file này và CSS của trang render; bạn xem trên Development.

Chỗ file này khác bản vẽ: cả 6 dòng của bảng "Chỗ khác bản vẽ" trong SPEC áp dụng nguyên văn. ux thêm các chỗ sau.

- **Header từ 900 đến 1199 px:** nút "Chat with us" chỉ còn icon, để 4 mục menu nằm trên một dòng (USR-HOME01.6).
- **Dải ảnh tròn của tài xế:** xuống nhiều dòng thay cho cuộn ngang (AC18), và không tô sẵn người đầu tiên, vì không thêm JS theo dõi cuộn.
- **Chip ngôn ngữ của tài xế:** theo thứ tự ngôn ngữ của web (en, vi, ko, zh, ja, fr), không theo thứ tự trong ảnh.
- **Dải kêu gọi:** nền `--blue` đặc như PCAR-140 và PCAR-152, không dùng dải màu; có nút "Call" khi kênh gọi điện đang hiện, vì SPEC ghi "các kênh đang hiện".
- **Khối loại xe không có giá:** nút hỏi xe đứng bên trái.
- **Admin, hai danh sách dưới 761 px:** mỗi dòng một khối xếp dọc, không cuộn ngang như ảnh mobile (ADM-FLT01.3, ADM-FLT03.3).
- **Admin, thứ tự ngôn ngữ:** EN VI KO ZH JA FR như mọi form khác (`CONTENT_LOCALES`), cho tab, mã trong danh sách và các ô "Nói được".
- **Admin, ô ảnh:** dùng nguyên `ImageUpload` đang có (xem trước, "Chọn ảnh" hay "Đổi ảnh", "Gỡ ảnh", dòng giới hạn), nên khác hình vẽ ở cỡ khung và các nút. Câu "Như ô ảnh của tuyến." trong ảnh là ghi chú của bản vẽ.
- **ADM-FLT03:** công tắc bị khóa và dòng "còn thiếu" không có trong ảnh (AC14).
- **ADM-FLT04:** "Câu nổi bật" là ô hai dòng để câu dài không bị cắt; "Giới thiệu" có bộ đếm; ghi chú ở thẻ "Hiện trên web" nói rõ phải bấm Lưu.
- **Admin, shell:** sidebar, thanh trên và ngăn kéo theo shell đang chạy; ô "Tìm kiếm ⌘K" và nút thu gọn trong ảnh không thêm.

## Screens

| Code | Name | Route | User story | Kind | App |
|---|---|---|---|---|---|
| USR-HOME01 | Trang chủ và khung trang chung | `/{locale}` | Đường tới hai trang (AC9) | ASCII | web |
| USR-FLT01 | Đội xe | `/{locale}/cars` | Trang Đội xe (AC1–AC5) | Claude Design | web |
| USR-FLT02 | Tài xế | `/{locale}/drivers` | Trang Tài xế (AC6–AC8) | Claude Design | web |
| USR-INFO05 | Trang chính sách | `/{locale}/{policy}` | Đường tới hai trang (AC10) | ASCII | web |
| ADM-FLT01 | Đội xe, tab Loại xe | `/fleet` | Loại xe trên admin (AC12) | Claude Design | admin |
| ADM-FLT02 | Sửa loại xe | `/fleet/cars/:vehicleType` | Loại xe trên admin (AC12, AC13) | Claude Design | admin |
| ADM-FLT03 | Đội xe, tab Tài xế | `/fleet/drivers` | Tài xế trên admin (AC14, AC15) | Claude Design | admin |
| ADM-FLT04 | Thêm hoặc sửa tài xế | `/fleet/drivers/:driverId` | Tài xế trên admin (AC15, AC16, AC22) | Claude Design | admin |

Đường dẫn web theo quyết định Q2 của SPEC, seo xác nhận trong mục SEO. Đường dẫn admin là đề xuất: sa giữ hay đổi trong plan; đổi thì sửa cột Route ở bảng này, dòng `route:` của màn đó, và `docs/design-system/screens.md`.

## Flow

```mermaid
flowchart LR
  USR-HOME01[USR-HOME01 Khung trang chung] -->|"[3] Cars, [18] Help: Cars"| USR-FLT01[USR-FLT01 Đội xe]
  USR-HOME01 -->|"[3] Drivers, [18] Help: Drivers"| USR-FLT02[USR-FLT02 Tài xế]
  USR-HOME01 -->|"Footer: Privacy policy"| USR-INFO05[USR-INFO05 Trang chính sách]
  USR-FLT01 -->|"[9] See the drivers"| USR-FLT02
  ADM-FLT01[ADM-FLT01 Loại xe] -->|"[4] Sửa"| ADM-FLT02[ADM-FLT02 Sửa loại xe]
  ADM-FLT02 -->|"[1] Quay lại"| ADM-FLT01
  ADM-FLT01 -->|"[2] Tab Tài xế"| ADM-FLT03[ADM-FLT03 Tài xế]
  ADM-FLT03 -->|"[2] Tab Loại xe"| ADM-FLT01
  ADM-FLT03 -->|"[1] Thêm tài xế, [6] Sửa"| ADM-FLT04[ADM-FLT04 Thêm hoặc sửa tài xế]
  ADM-FLT04 -->|"[1] Quay lại"| ADM-FLT03
```

## Screen Details

### USR-HOME01 · Trang chủ và khung trang chung

Đổi trên mọi trang web: menu chính và menu mobile có thêm hai mục sau "Day trips"; cột Help của footer có thêm hai link sau "About us"; header từ 900 đến 1199 px thu gọn nút chat.

```text
USR-HOME01 · Trang chủ và khung trang chung · header, desktop từ 1200 px
+--------------------------------------------------------------------------------------------+
| Lantern Drivers    [3] Routes  Day trips  Cars  Drivers    (moon) EN v  [6] (Chat with us) |
+--------------------------------------------------------------------------------------------+
```

```text
USR-HOME01 · Trang chủ và khung trang chung · header, 900 đến 1199 px
+---------------------------------------------------------------------------------+
| Lantern Drivers    [3] Routes  Day trips  Cars  Drivers    (moon) EN v  [6] (o) |
+---------------------------------------------------------------------------------+
```

```text
USR-HOME01 · Trang chủ và khung trang chung · menu mobile và footer, 390 px
+--------------------------------------+
| Lantern Drivers          Close menu  |
| [30] Routes                        > |
|      Day trips                     > |
|      Cars                          > |
|      Drivers                       > |
|      Language, Theme                 |
|      (Chat with us)                  |
+--------------------------------------+
| (footer)                             |
| [18] HELP                            |
|      About us                        |
|      Cars                            |
|      Drivers                         |
|      How booking works               |
|      FAQ                             |
|      Cancellation policy             |
|      Contact                         |
+--------------------------------------+
```

```yaml
screen: USR-HOME01
route: /{locale}
blocks:
  3:
    name: Menu chính
    type: nav
    content: >-
      "Routes", "Day trips", "Cars", "Drivers" theo ngôn ngữ trang; hai mục mới trỏ /{locale}/cars và /{locale}/drivers.
      Kiểu link giữ như cũ (15/20 600, cách nhau --space-4 từ 900 đến 1199 px, --space-6 từ 1200 px). Từ 900 px cả 4 mục
      nằm trên một dòng, không chữ nào bị cắt, ở cả 6 ngôn ngữ. Chữ của hai mục mới là chữ ngắn: en Cars, Drivers; vi Đội
      xe, Tài xế; ko 차량, 기사; zh 车型, 司机; ja 車両, ドライバー; fr Voitures, Chauffeurs. seo chốt chữ trong giới hạn bề rộng
      đã đo: ở 883 px (900 px trừ thanh cuộn) tiếng Pháp chỉ còn dư 40 px, nên hai chữ tiếng Pháp cộng lại chỉ được rộng
      hơn "Voitures" và "Chauffeurs" tối đa 40 px ("Nos voitures" và "Nos chauffeurs" tràn 18 px).
    states:
      đang xem: >-
        "Cars" ở /{locale}/cars, "Drivers" ở /{locale}/drivers có aria-current="page" và màu --blue-text.
    a11y: nav giữ tên "Main" theo ngôn ngữ trang; mỗi link cao 44 px.
    ac: [AC9]
  6:
    name: Nút "Chat with us" của header
    type: button
    content: >-
      Từ 1200 px: viên có icon và chữ như cũ. Từ 900 đến 1199 px: chỉ còn icon, nút tròn --control-sm như dưới 900 px.
      Dưới 900 px: không đổi. Nút đổi theme [4] vẫn hiện từ 900 px.
    behavior: Như PCAR-152 (mở bảng chọn app). Không đổi.
    a11y: aria-label "Chat with us" theo ngôn ngữ trang ở mọi bề rộng; vùng bấm 44 px.
    ac: [AC9, AC18]
  18:
    name: Cột "Help" của footer
    type: list
    content: >-
      About us, Cars, Drivers, How booking works, FAQ, Cancellation policy, Contact. Chữ của hai link mới giống menu. Không
      thêm cột, không đổi lưới của footer.
    a11y: Như PCAR-152; link cao ít nhất 44 px dưới 900 px; trang đang xem có aria-current="page".
    ac: [AC9]
  30:
    name: Menu mobile
    type: dialog
    content: >-
      4 dòng Routes, Day trips, Cars, Drivers theo thứ tự đó, cùng kiểu dòng hiện có (cao --control-lg, mũi tên, vạch giữa
      các dòng). Phần còn lại không đổi; màn hình thấp thì tấm menu cuộn như hiện có.
    states:
      đang xem: Dòng của trang đang xem có aria-current="page".
    ac: [AC9]
```

### USR-FLT01 · Đội xe

![USR-FLT01 · Đội xe · desktop 1440](design/USR-FLT01-desktop.png)
![USR-FLT01 · Đội xe · mobile 390](design/USR-FLT01-mobile.png)
![USR-FLT01 · Đội xe, tiếng Pháp · mobile 390](design/USR-FLT01-mobile-fr.png)

Mỗi loại xe trong `app.vehicle_types` là một khối [3] đến [8], theo `position`. Từ 900 px, ảnh và chữ đổi bên xen kẽ (khối đầu ảnh bên trái, 7 phần ảnh và 5 phần chữ); dưới 900 px ảnh nằm trên chữ. Các khối cách nhau một vạch `--line`, đệm 64 px (40 px dưới 900 px). Trang có đủ nội dung trong HTML của server, không có trạng thái đang tải; api lỗi thì giữ dữ liệu cuối cùng web lấy được.

```yaml
screen: USR-FLT01
route: /{locale}/cars
claude-design: https://claude.ai/artifact/3M5RRutoYYqjqPYXawRRV2
prototype: design/USR-FLT01.html
blocks:
  1:
    name: Breadcrumb, H1 và câu dẫn
    type: heading
    content: >-
      "Home / Our cars", H1 cỡ display (display-sm dưới 900 px), câu dẫn cỡ lead, ink-muted. seo có thể đổi H1 và câu dẫn.
    ac: [AC1, AC11]
  2:
    name: Nút nhảy tới từng loại xe
    type: nav
    content: >-
      Một nút viền cho mỗi loại xe: icon xe và tên loại xe, cao 44 px. Xuống dòng khi không vừa (như tiếng Pháp ở 390 px).
    behavior: >-
      Link neo tới khối (#seat-4, #seat-7, giống nhau ở 6 ngôn ngữ), khối có scroll-margin-top 24; không cần JS.
    states:
      rê chuột: Viền và chữ màu --blue-text.
    a11y: nav aria-label "Car types" theo ngôn ngữ trang.
    ac: [AC1]
  3:
    name: Ảnh xe và chip số chỗ
    type: image
    content: >-
      Khung 16:10 bo radius-xl, nền chuyển từ --surface xuống --bg-alt có vệt --blue-tint ở đáy. Ảnh nằm lọt trong khung
      (cách trên 12%, hai bên 6%, đáy 10%), bo radius-lg, cắt kiểu cover ở giữa. Chip "4 seats" (ld-chip, icon xe) ở góc
      trên trái, cách mép 20 px.
    states:
      chưa có ảnh: Dải màu ld-photo ở đúng chỗ ảnh, không có nhãn chữ, aria-hidden; chip vẫn hiện.
    a11y: >-
      alt ghép "<tên loại xe>: <mẫu xe>" ở ngôn ngữ trang, chỉ tên loại xe khi chưa có mẫu xe. Ảnh của khối đầu tải ưu tiên,
      ảnh còn lại tải trễ.
    ac: [AC1, AC3, AC19]
  4:
    name: Tên loại xe và mẫu xe
    type: heading
    content: >-
      H2 tên loại xe (chữ cố định của web), dòng mẫu xe 16/24 ink-muted bạn viết trên admin, như "Toyota Vios, Hyundai Accent
      or similar". Mẫu dài xuống dòng.
    states:
      chưa có mẫu xe: Không có dòng mẫu xe.
      thiếu bản ngôn ngữ của trang: Hiện bản tiếng Anh có lang="en".
    ac: [AC1, AC3]
  5:
    name: Ba ô số liệu
    type: list
    content: >-
      3 cột đều, mỗi ô nền --surface viền --line radius-md: icon 22 px --blue-text, số 24/28 800 (20/24 dưới 900 px), nhãn
      14/20 600. Khách (3 hay 6, cố định), vali lớn, túi nhỏ; nhãn theo số ít và số nhiều của ngôn ngữ. Nhãn dài xuống
      dòng trong ô, như "grandes valises".
    states:
      chưa có số vali hay túi: >-
        Chỉ xảy ra khi loại xe chưa được lưu lần nào (ADM-FLT02.4 bắt buộc cả hai). Không có ô đó; ô "khách" vẫn hiện và
        giữ bề rộng một cột.
      số 0: Hiện "0".
    a11y: Mỗi ô đọc thành một mục, như "3 passengers"; icon aria-hidden.
    ac: [AC1, AC3]
  6:
    name: Tiện nghi
    type: list
    content: >-
      Chỉ các tiện nghi đang bật, theo thứ tự cố định: Air-conditioning, Bottled water, Phone charger, Wi-Fi, Child seat on
      request. Mỗi mục một icon --blue-text và chữ 15/22, xuống dòng khi hẹp.
    states:
      không bật tiện nghi nào: Không có danh sách.
    a11y: ul aria-label "Amenities" theo ngôn ngữ trang; icon aria-hidden.
    ac: [AC1, AC3]
  7:
    name: Giá "from" và link tới tuyến
    type: text
    content: >-
      Trên vạch --line: "From" 13/18 600 ink-muted, giá VND 22/28 800 viết như giá của danh sách tuyến, dòng USD như mọi giá
      "from" của web (không có trong ảnh), link "See routes and prices" 14/20 600 --blue-text.
    behavior: Link mở /{locale}/routes.
    states:
      không tuyến nào đang hiện có giá loại xe này: Không có cả giá lẫn link.
    ac: [AC2]
  8:
    name: Nút "Ask for this car"
    type: button
    content: >-
      ld-btn--primary có icon chat. Từ 900 px nằm cạnh giá, căn phải, không đủ chỗ thì xuống dòng; không có giá thì căn
      trái. Dưới 900 px rộng hết khung, dưới giá.
    behavior: >-
      Mở bảng chọn app (USR-BOOK01) với tin mở đầu của ngôn ngữ trang, thêm dòng loại xe và dòng tóm tắt tiếng Anh (AC4).
      Gửi generate_lead với lead_location riêng (sa đặt tên), không kèm nội dung tin. Khi JS chưa tải, là link tới
      /{locale}/contact.
    states:
      không kênh nào hiện: Không có nút.
    a11y: >-
      aria-label "Ask for this car: 4-seat car" để hai nút khác tên; aria-haspopup="dialog"; đóng bảng thì focus về nút.
    ac: [AC1, AC3, AC4]
  9:
    name: Dải "Meet the drivers"
    type: aside
    content: >-
      Nền --bg-alt radius-xl: H2 cỡ h3, một câu ink-muted, ảnh tròn 64 px chồng mép của tối đa 3 tài xế đầu theo thứ tự
      admin, nút secondary "See the drivers" có mũi tên. Dưới 900 px xếp dọc.
    behavior: Nút mở /{locale}/drivers.
    states:
      không tài xế nào đang hiện: Không có dải.
      một hay hai tài xế: Một hay hai ảnh.
    a11y: Cụm ảnh tròn là trang trí (aria-hidden, alt rỗng).
    ac: [AC5]
  10:
    name: Dải kêu gọi "Not sure which car?"
    type: cta
    content: >-
      ld-cta nền --blue đặc, tiêu đề H2, một câu, nút các kênh đang hiện theo thứ tự của footer (gồm Call khi hiện).
    behavior: Như nút kênh ở footer; tin mở đầu không thêm tên xe.
    states:
      không kênh nào hiện: Không có dải.
    ac: [AC5]
```

### USR-FLT02 · Tài xế

![USR-FLT02 · Tài xế · desktop 1440](design/USR-FLT02-desktop.png)
![USR-FLT02 · Tài xế · mobile 390](design/USR-FLT02-mobile.png)

Mỗi tài xế đang hiện là một hồ sơ [3] đến [7], theo thứ tự của admin. Từ 900 px, lưới 420 px cho ảnh và phần còn lại cho chữ, đổi bên xen kẽ (hồ sơ đầu ảnh bên trái); dưới 900 px ảnh nằm trên chữ. Hồ sơ cách nhau một vạch `--line`, đệm 64 px (40 px dưới 900 px), scroll-margin-top 24. Trang có đủ nội dung trong HTML của server; api lỗi thì giữ dữ liệu cuối cùng.

Không tài xế nào đang hiện: chỉ còn [1] và [8], trang trả 200 và có `noindex` (AC8).

```yaml
screen: USR-FLT02
route: /{locale}/drivers
claude-design: https://claude.ai/artifact/3M5RRutoYYqjqPYXawRRV2
prototype: design/USR-FLT02.html
blocks:
  1:
    name: Breadcrumb, H1 và câu dẫn
    type: heading
    content: >-
      "Home / Our drivers", H1 "Your driver, before you meet" cỡ display (display-sm dưới 900 px), câu dẫn cỡ lead. seo có
      thể đổi H1 và câu dẫn.
    states:
      không tài xế nào: H1 giữ nguyên, câu dẫn đổi sang chuỗi drivers.leadEmpty.
    ac: [AC6, AC8, AC11]
  2:
    name: Dải ảnh tròn có tên
    type: nav
    content: >-
      Mỗi tài xế một ô rộng 108 px: ảnh tròn 72 px cắt giữa từ ảnh chân dung, tên gọi 14/18 700 ở dưới. Các ô xuống nhiều
      dòng khi không vừa; tên dài xuống dòng trong ô, không cắt.
    behavior: Link neo tới hồ sơ (#driver-<id>), không cần JS. Không tô sẵn ô nào.
    states:
      rê chuột: Nền ô --bg-alt.
      không tài xế nào: Không có dải.
    a11y: nav aria-label "Drivers"; ảnh trong link có alt rỗng, tên là tên của link.
    ac: [AC6, AC8, AC18]
  3:
    name: Ảnh tài xế
    type: image
    content: >-
      Bo radius-xl, cắt kiểu cover ở giữa. Từ 900 px tỉ lệ 4:5, rộng tối đa 420 px; dưới 900 px cắt vuông từ cùng ảnh đó,
      rộng hết cột.
    a11y: alt là tên gọi. Ảnh của hồ sơ đầu tải ưu tiên, ảnh còn lại tải trễ.
    ac: [AC6, AC18]
  4:
    name: Tên gọi và ngôn ngữ nói được
    type: heading
    content: >-
      H2 tên gọi, rồi mỗi ngôn ngữ một ld-chip có icon địa cầu, viết bằng tên của chính ngôn ngữ đó (English, Tiếng Việt,
      한국어, 中文, 日本語, Français), theo thứ tự ngôn ngữ của web. Xuống dòng khi hẹp.
    a11y: ul aria-label "Speaks" theo ngôn ngữ trang; mỗi chip có lang của tên đó.
    ac: [AC6, AC7]
  5:
    name: Số năm lái và nơi sống
    type: list
    content: >-
      "14 years driving" (icon vô lăng) và "Lives in Hue" (icon ghim), 15/22 600 ink-muted, icon --blue-text. Số năm là năm
      hiện tại theo giờ Việt Nam trừ năm bắt đầu; số ít và số nhiều theo ngôn ngữ; nơi sống viết bằng ngôn ngữ trang.
    ac: [AC6, AC7]
  6:
    name: Câu nổi bật
    type: quote
    content: >-
      blockquote 20/30 600 (18/27 dưới 900 px), dấu mở ngoặc kép 44 px màu --accent ở góc trên trái chỉ để trang trí.
    states:
      thiếu bản ngôn ngữ của trang: >-
        Hiện bản tiếng Anh có lang="en". Xét riêng câu này: lời giới thiệu [7] vẫn hiện bản của ngôn ngữ trang nếu có.
    ac: [AC6, AC7]
  7:
    name: Lời giới thiệu
    type: text
    content: >-
      16/26 ink-muted, rộng tối đa 60ch, giữ chỗ xuống dòng bạn gõ, chữ thường (không chạy HTML).
    states:
      thiếu bản ngôn ngữ của trang: >-
        Hiện bản tiếng Anh có lang="en". Xét riêng đoạn này: câu nổi bật [6] vẫn hiện bản của ngôn ngữ trang nếu có.
    ac: [AC6, AC7, AC17]
  8:
    name: Dải kêu gọi "Want a driver who speaks your language?"
    type: cta
    content: >-
      ld-cta nền --blue đặc như USR-FLT01.10, chữ của trang Tài xế.
    states:
      không kênh nào hiện: Không có dải.
    ac: [AC6, AC8]
```

### USR-INFO05 · Trang chính sách

Chỉ trang Privacy policy đổi: thêm một mục về tài xế ở cuối nội dung, ở 6 ngôn ngữ. Đây là nội dung của trang (Markdown, sửa được ở ADM-INFO02), không phải chuỗi cố định, nên không có kiểu mới.

```text
USR-INFO05 · Trang chính sách · Privacy policy, 390 px
+--------------------------------------+
| [5] (nội dung đang có)               |
|     ...                              |
|     ## Our drivers                   |
|     Một đoạn về ảnh và thông tin     |
|     của tài xế, và quyền yêu cầu gỡ  |
+--------------------------------------+
```

```yaml
screen: USR-INFO05
route: /{locale}/{policy}
blocks:
  5:
    name: Nội dung
    type: content
    content: >-
      Thêm mục H2 cuối trang, kể đủ sáu thứ web hiện: tên gọi, ảnh, lời giới thiệu, ngôn ngữ nói được, số năm lái và nơi
      sống. en: "Our drivers", "We show a driver's first name, photo, languages, years of driving, where they live and their
      introduction on this website only when the driver has agreed. A driver can ask us to remove them at any time." vi:
      "Tài xế của chúng tôi", "Web chỉ hiện tên gọi, ảnh, ngôn ngữ nói được, số năm lái, nơi sống và lời giới thiệu của một
      tài xế khi người đó đã đồng ý. Tài xế có thể yêu cầu gỡ bất cứ lúc nào." Từ 900 px mục lục của trang tự có thêm mục
      này.
    states:
      trang đã được bạn lưu trên admin: Migration không đổi gì; bạn tự dán đoạn này.
    ac: [AC10]
```

### ADM-FLT01 · Đội xe, tab Loại xe

![ADM-FLT01 · Đội xe, tab Loại xe · desktop 1440](design/ADM-FLT01-desktop.png)
![ADM-FLT01 · Đội xe, tab Loại xe · mobile 390](design/ADM-FLT01-mobile.png)

Shell như ADM-ROUT01.1 và .2. Sidebar: nhóm Nội dung thêm "Đội xe" (icon xe) sau "Thuê theo giờ", trước "Trang thông tin"; mục này đang xem ở cả bốn màn FLT.

```yaml
screen: ADM-FLT01
route: /fleet
claude-design: https://claude.ai/artifact/3M5RRutoYYqjqPYXawRRV2
prototype: design/ADM-FLT01.html
blocks:
  1:
    name: Tiêu đề "Đội xe"
    type: heading
    content: >-
      H1 và mô tả "Loại xe và tài xế hiện ở trang Đội xe và trang Tài xế của web. Sửa xong, web cập nhật sau vài giây."
    ac: [AC12]
  2:
    name: Tab "Loại xe" và "Tài xế"
    type: tabs
    content: >-
      Hai tab là link (/fleet và /fleet/drivers), mỗi tab có số đếm (tài xế đếm cả người đang ẩn). Tab đang xem gạch dưới
      --accent.
    a11y: nav aria-label "Đội xe", tab đang xem có aria-current="page"; vùng bấm 44 px.
    ac: [AC12]
  3:
    name: Danh sách loại xe
    type: table
    content: >-
      Thẻ "2 loại xe", mô tả "Loại xe đi theo giá của tuyến và tour; thêm loại mới làm sau MVP." Cột: Loại xe (ảnh nhỏ 64 x
      44, tên, mã seat-4), Mẫu xe (bản tiếng Anh, xuống dòng, không cắt bằng "…"), Khách, Vali lớn / nhỏ, Nội dung theo ngôn
      ngữ (mã EN VI KO ZH JA FR, nền xanh là đã có mẫu xe, viền rỗng là chưa), Sửa. Từ 761 đến 1279 px cột mã xuống dòng
      dưới, như ADM-ROUT01. Dưới 761 px mỗi loại xe một khối xếp dọc, không cuộn ngang: ảnh, tên, mã và nút Sửa; rồi mẫu
      xe; rồi "3 khách, 2 vali lớn, 2 túi nhỏ"; rồi mã ngôn ngữ.
    states:
      đang tải: Hai dòng .skeleton, aria-busy.
      lỗi tải: >-
        .alert "Chưa tải được đội xe. Kiểm tra mạng rồi thử lại." kèm "Thử lại"; 401 về ADM-AUTH01, 403 sang ADM-ERR02.
      chưa có dữ liệu của một xe: 'Ảnh: ô có icon ảnh. Mẫu xe: "Chưa có mẫu xe" màu muted. Vali: "—".'
    a11y: >-
      Cả nhóm mã có aria-label "Đã có mẫu xe: English, Tiếng Việt; chưa có: …", không chỉ màu (có kiểu viền).
    ac: [AC12]
  4:
    name: Nút "Sửa"
    type: link
    content: .btn--sm có icon bút.
    behavior: Mở ADM-FLT02 của loại xe đó.
    a11y: aria-label "Sửa xe 4 chỗ".
    ac: [AC12]
```

### ADM-FLT02 · Sửa loại xe

![ADM-FLT02 · Sửa loại xe · desktop 1440](design/ADM-FLT02-desktop.png)
![ADM-FLT02 · Sửa loại xe · mobile 390](design/ADM-FLT02-mobile.png)

Từ 1180 px hai cột (Tiện nghi ở cột phải 320 px); hẹp hơn một cột theo thứ tự [2], [3], [4], [5]. Không có nút thêm hay xóa loại xe. Ảnh vẽ còn ô "Mô tả ảnh (alt)": không làm (SPEC).

```yaml
screen: ADM-FLT02
route: /fleet/cars/:vehicleType
claude-design: https://claude.ai/artifact/3M5RRutoYYqjqPYXawRRV2
prototype: design/ADM-FLT02.html
blocks:
  1:
    name: Quay lại, tiêu đề và "Xem trên web"
    type: header
    content: >-
      .back-link "Đội xe", H1 "Xe 4 chỗ", "Mã seat-4. Số chỗ đi theo giá, không sửa ở đây.", nút .btn "Xem trên web".
    behavior: >-
      "Xem trên web" mở /en/cars#seat-4 ở tab mới. Rời trang khi có thay đổi chưa lưu thì hỏi bằng ConfirmDialog "Bỏ thay
      đổi chưa lưu?" (Ở lại, Bỏ thay đổi).
    states:
      đang tải: .skeleton, aria-busy.
      lỗi tải: Như ADM-FLT01.3.
      mã xe không có: Trang ADM-ERR01.
    ac: [AC12]
  2:
    name: Thẻ "Ảnh xe"
    type: upload
    content: >-
      ImageUpload đang có: mô tả "Ảnh thật, nhìn ngang, nền sáng, xe ở giữa.", chữ khi trống "Chưa có ảnh xe", "Chọn ảnh"
      hay "Đổi ảnh", "Gỡ ảnh", dòng giới hạn của NFR13. Không có ô alt.
    behavior: Ảnh chỉ đổi trên web sau khi Lưu.
    states:
      đang tải lên: '"Đang tải lên…", nút Lưu bị khóa.'
      lỗi: Theo ImageUpload (ảnh sai luật AC41 của PCAR-52); ảnh đang dùng không đổi.
    ac: [AC12, AC13]
  3:
    name: Thẻ "Tên và mẫu xe"
    type: form
    content: >-
      Mô tả "Mỗi ngôn ngữ một bản.", LanguageTabs EN VI KO ZH JA FR (dấu tick là đã có mẫu xe). Mỗi tab: "Tên hiện trên web"
      chỉ đọc (tên cố định của web ở ngôn ngữ đó), gợi ý "Cố định trong MVP."; ô "Mẫu xe", gợi ý 'Ghi "or similar": khách
      biết xe có thể khác mẫu.'
    validation: >-
      EN bắt buộc: "Điền mẫu xe tiếng Anh."; quá 120 ký tự: "Mẫu xe tối đa 120 ký tự." Ngôn ngữ khác được để trống.
    a11y: Ô chỉ đọc dùng readonly, nhìn khác ô sửa được (nền mờ, không viền focus xanh đậm).
    ac: [AC12, AC13]
  4:
    name: Thẻ "Sức chứa"
    type: form
    content: >-
      "Khách tối đa" chỉ đọc (3 hay 6), "Vali lớn", "Túi nhỏ" (inputmode numeric). Dưới 761 px hai cột.
    validation: >-
      Vali lớn và túi nhỏ đều bắt buộc, số nguyên 0 đến 9: "Điền số từ 0 đến 9."
    ac: [AC12, AC13]
  5:
    name: Thẻ "Tiện nghi"
    type: form
    content: >-
      Mô tả "Danh sách cố định, chữ đã dịch sẵn 6 ngôn ngữ." Năm ô chọn cao 44 px: Điều hòa, Nước uống, Sạc điện thoại,
      Wi-Fi, Ghế trẻ em khi đặt trước.
    a11y: fieldset có legend "Tiện nghi".
    ac: [AC12]
  6:
    name: Thanh Lưu dính đáy
    type: bar
    content: >-
      Viên .glass dính đáy (dưới 761 px radius 22): trạng thái, "Hủy thay đổi" (chỉ khi có thay đổi), "Lưu" (primary).
      Trạng thái "Đã lưu lúc 10:42" hay "Có thay đổi chưa lưu".
    behavior: Lưu cả form một lần; web theo trong 30 giây. "Hủy thay đổi" trả lại bản đang lưu.
    states:
      đang lưu: '"Đang lưu…", nút khóa.'
      ô sai: >-
        .alert-summary "Có 2 lỗi, chưa lưu." đầu form, link tới từng ô; mở tab ngôn ngữ của ô sai; không gì được lưu.
      lỗi: >-
        "Chưa lưu được. Kiểm tra mạng rồi bấm Lưu lần nữa."; 401 về ADM-AUTH01; 403 "Tài khoản này không có quyền sửa đội
        xe."
      đã lưu: Thanh trên hiện "Đã lưu lúc <giờ> · web cập nhật sau vài giây" (role="status").
    a11y: Thanh không che ô đang focus (trang có đệm đáy bằng chiều cao thanh).
    ac: [AC12, AC13, AC20]
```

### ADM-FLT03 · Đội xe, tab Tài xế

![ADM-FLT03 · Đội xe, tab Tài xế · desktop 1440](design/ADM-FLT03-desktop.png)
![ADM-FLT03 · Đội xe, tab Tài xế · mobile 390](design/ADM-FLT03-mobile.png)

Tiêu đề, mô tả và hai tab như ADM-FLT01.1 và .2. Không có nút xóa tài xế (AC22).

```yaml
screen: ADM-FLT03
route: /fleet/drivers
claude-design: https://claude.ai/artifact/3M5RRutoYYqjqPYXawRRV2
prototype: design/ADM-FLT03.html
blocks:
  1:
    name: Nút "Thêm tài xế"
    type: button
    content: .btn--primary có icon cộng, ở góc phải khối tiêu đề; dưới 761 px rộng hết khung, dưới mô tả.
    behavior: Mở ADM-FLT04 trống. Người mới đứng cuối danh sách.
    ac: [AC14]
  2:
    name: Tab "Loại xe" và "Tài xế"
    type: tabs
    content: Như ADM-FLT01.2, "Tài xế" đang xem.
    ac: [AC12]
  3:
    name: Danh sách tài xế
    type: table
    content: >-
      Thẻ "3 tài xế", mô tả "Web hiện tài xế đang bật, theo thứ tự này. Đổi thứ tự hay bật tắt rồi bấm Lưu." Cột: Tài xế
      (ảnh tròn 44, tên gọi), Nói được (mã), Lái từ năm, Giới thiệu theo ngôn ngữ (mã EN VI KO ZH JA FR, xanh khi có đủ câu
      nổi bật và lời giới thiệu), Hiện trên web, Thứ tự và sửa. Từ 761 đến 1279 px cột mã xuống dòng dưới. Dưới 761 px mỗi
      người một khối xếp dọc, không cuộn ngang: ảnh, tên và nút Sửa; rồi mã nói được và "Lái từ 2012"; rồi mã giới thiệu;
      rồi công tắc có chữ "Hiện trên web" bên trái và Lên, Xuống bên phải.
    states:
      đang tải: Ba dòng .skeleton, aria-busy.
      lỗi tải: Như ADM-FLT01.3.
      chưa có ai: '"Chưa có tài xế nào." và nút "Thêm tài xế"; không có thanh Lưu.'
      chưa đủ điều kiện để hiện: >-
        Dưới tên gọi, dòng cảnh báo có icon "Còn thiếu: đồng ý, ảnh, năm bắt đầu lái, nơi sống, ngôn ngữ nói được, câu nổi
        bật tiếng Anh, lời giới thiệu tiếng Anh" (chỉ kể phần đang thiếu).
      thiếu ảnh hay thông tin: 'Ảnh tròn có icon người; ô trống ghi "—".'
    a11y: Nhóm mã có aria-label đọc tên đầy đủ của từng ngôn ngữ.
    ac: [AC14, AC22]
  4:
    name: Công tắc "Hiện trên web"
    type: switch
    behavior: Đổi trong danh sách ngay, chưa lên web cho tới khi bấm Lưu ở [7].
    states:
      chưa đủ điều kiện: >-
        Khóa (aria-disabled, mờ), vẫn nhận focus, aria-describedby trỏ tới dòng "Còn thiếu" ở [3].
    a11y: role="switch", tên "Hiện <tên> trên web".
    ac: [AC14]
  5:
    name: Nút Lên và Xuống
    type: button
    behavior: >-
      Đổi với người liền kề; "Lên" ở người đầu và "Xuống" ở người cuối bị tắt (aria-disabled); focus giữ ở nút. Chưa lên
      web cho tới khi bấm Lưu.
    a11y: >-
      Tên "Lên: <tên>", "Xuống: <tên>"; vùng bấm 44 px; sau khi chuyển, role="status" đọc vị trí mới.
    ac: [AC14]
  6:
    name: Nút "Sửa"
    type: link
    content: .btn--sm có icon bút.
    behavior: >-
      Mở ADM-FLT04 của người đó. Danh sách còn thay đổi chưa lưu thì hỏi "Bỏ thay đổi chưa lưu?" trước, cả với [1] và tab.
    a11y: aria-label "Sửa <tên>".
    ac: [AC14]
  7:
    name: Thanh Lưu của danh sách
    type: bar
    content: >-
      Thanh như ADM-FLT02.6, luôn có khi danh sách có người. Chưa đổi gì thì "Lưu" tắt; có thay đổi thì "Có thay đổi chưa
      lưu" và "Hủy thay đổi".
    behavior: Lưu thứ tự và các công tắc một lần; web theo trong 30 giây.
    states:
      đang lưu: '"Đang lưu…", nút khóa.'
      lỗi: >-
        "Chưa lưu được. Kiểm tra mạng rồi bấm Lưu lần nữa."; 401 về ADM-AUTH01; 403 "Tài khoản này không có quyền sửa đội
        xe."
    ac: [AC14, AC20]
```

### ADM-FLT04 · Thêm hoặc sửa tài xế

![ADM-FLT04 · Sửa tài xế · desktop 1440](design/ADM-FLT04-desktop.png)
![ADM-FLT04 · Sửa tài xế · mobile 390](design/ADM-FLT04-mobile.png)

Từ 1180 px hai cột (thẻ "Hiện trên web" ở cột phải 320 px); hẹp hơn một cột, thẻ đó đứng sau "Lời giới thiệu". Tài xế đang ẩn chỉ cần tên gọi để lưu. Không có nút xóa.

```yaml
screen: ADM-FLT04
route: /fleet/drivers/:driverId
claude-design: https://claude.ai/artifact/3M5RRutoYYqjqPYXawRRV2
prototype: design/ADM-FLT04.html
blocks:
  1:
    name: Quay lại và tiêu đề
    type: header
    content: >-
      .back-link "Tài xế", H1 là tên gọi đang lưu (người mới: "Thêm tài xế"), "Hiện ở trang Tài xế của web." hay "Đang ẩn
      trên web." theo bản đang lưu.
    behavior: Rời trang khi chưa lưu thì như ADM-FLT02.1.
    states:
      đang tải: .skeleton, aria-busy.
      lỗi tải: Như ADM-FLT01.3.
      không có tài xế này: Trang ADM-ERR01.
    ac: [AC15]
  2:
    name: Ảnh chân dung
    type: upload
    content: >-
      ImageUpload đang có, khung xem trước tròn 140 px: mô tả "Ảnh đứng, mặt ở giữa. Ảnh thật, nhìn thẳng, nền sáng.", chữ
      khi trống "Chưa có ảnh", "Chọn ảnh" hay "Đổi ảnh", "Gỡ ảnh", dòng giới hạn của NFR13.
    validation: 'Bật "Hiện trên web" mà không có ảnh: "Thêm ảnh trước khi hiện trên web."'
    states:
      đang tải lên: '"Đang tải lên…", nút Lưu bị khóa.'
      lỗi: Theo ImageUpload; ảnh đang dùng không đổi.
    ac: [AC15, AC16, AC22]
  3:
    name: Tên gọi hiện trên web
    type: input
    content: 'Gợi ý ''Chỉ tên gọi, như "Minh". Không ghi số điện thoại riêng.'''
    validation: >-
      Luôn bắt buộc: "Điền tên gọi." Quá 40 ký tự: "Tên gọi tối đa 40 ký tự." Có chữ số: "Tên gọi không được có chữ số."
    ac: [AC16]
  4:
    name: Lái xe từ năm
    type: input
    content: inputmode numeric, gợi ý "Web tự tính số năm."
    validation: >-
      Trước 1960 hay không trước năm nay: "Điền năm từ 1960 đến <năm ngoái>." Bật hiện mà trống: "Điền năm bắt đầu lái."
    ac: [AC15, AC16]
  5:
    name: Sống ở
    type: select
    content: '"Chọn nơi sống" (trống), Đà Nẵng, Hội An, Huế, Quảng Trị, Quảng Bình.'
    validation: 'Bật hiện mà trống: "Chọn nơi sống."'
    ac: [AC15]
  6:
    name: Nói được
    type: checkbox-group
    content: >-
      Sáu ô cao 44 px, tên của chính ngôn ngữ đó: English, Tiếng Việt, 한국어, 中文, 日本語, Français. Hai cột, dưới 761 px một
      cột.
    validation: 'Bật hiện mà chưa chọn: "Chọn ít nhất một ngôn ngữ."'
    a11y: fieldset có legend "Nói được"; mỗi tên có lang của nó.
    ac: [AC15]
  7:
    name: Ô đồng ý
    type: checkbox
    content: >-
      Ô nền --warn-soft: 'Tài xế đồng ý hiện ảnh, tên gọi, ngôn ngữ nói được, số năm lái, nơi sống và lời giới thiệu trên
      web. Bắt buộc trước khi bật "Hiện trên web".' Sau khi lưu có dòng "Đã đồng ý ngày 26/12/2026." ngay dưới.
    behavior: >-
      Bỏ dấu khi công tắc [11] đang bật thì công tắc tự tắt, có chữ "Đã chuyển sang ẩn vì tài xế không còn đồng ý."
      (role="status").
    validation: 'Bật hiện mà chưa đánh dấu: "Cần tài xế đồng ý trước khi hiện trên web."'
    ac: [AC15, AC22]
  8:
    name: Tab ngôn ngữ của lời giới thiệu
    type: tabs
    content: >-
      Thẻ "Lời giới thiệu", mô tả "Một câu nổi bật và vài câu giới thiệu, mỗi ngôn ngữ một bản.", LanguageTabs EN VI KO ZH
      JA FR; dấu tick chỉ khi có đủ cả hai ô.
    validation: >-
      Ngôn ngữ khác tiếng Anh được lưu khi để trống một hay cả hai ô, không báo lỗi; web thay riêng ô thiếu bằng bản tiếng
      Anh.
    ac: [AC7, AC16]
  9:
    name: Câu nổi bật
    type: textarea
    content: Hai dòng, bộ đếm "84 / 140". Enter không xuống dòng.
    validation: >-
      Quá 140 ký tự: "Câu nổi bật tối đa 140 ký tự." Có dãy từ 9 chữ số (kể cả cách bằng dấu cách, chấm, gạch nối): "Không
      ghi số điện thoại." Bật hiện mà bản EN trống: "Điền câu nổi bật tiếng Anh."
    ac: [AC15, AC16, AC22]
  10:
    name: Giới thiệu
    type: textarea
    content: Bốn dòng, kéo cao được, bộ đếm "212 / 600".
    validation: >-
      Quá 600 ký tự: "Lời giới thiệu tối đa 600 ký tự." Số điện thoại: như [9]. Bật hiện mà bản EN trống: "Điền lời giới
      thiệu tiếng Anh."
    ac: [AC15, AC16, AC22]
  11:
    name: Thẻ "Hiện trên web"
    type: switch
    content: >-
      Công tắc, chữ "Đang hiện" hay "Đang ẩn", ghi chú nền --info-soft "Tài xế nghỉ thì tắt rồi bấm Lưu, không xóa: web ẩn
      người đó, dữ liệu còn để bật lại."
    behavior: >-
      Trong form công tắc không bị khóa: bật khi còn thiếu rồi bấm Lưu thì các ô thiếu báo lỗi và không gì được lưu. Người
      mới mặc định tắt.
    a11y: role="switch", tên "Hiện trên web".
    ac: [AC15]
  12:
    name: Thanh Lưu dính đáy
    type: bar
    content: Như ADM-FLT02.6.
    behavior: >-
      Lưu cả form một lần; web theo trong 30 giây. Người mới lưu xong thì ở lại form của người đó.
    states:
      đang lưu: '"Đang lưu…", nút khóa.'
      ô sai: .alert-summary đầu form, link tới từng ô; mở tab ngôn ngữ của ô sai; không gì được lưu.
      lỗi: Như ADM-FLT02.6.
    ac: [AC15, AC16, AC17, AC20, AC22]
```

## Chuỗi cố định

Bản en và vi. ko, zh, ja, fr do AI dịch từ en (như SPEC); chữ menu của bốn ngôn ngữ đó ghi ở USR-HOME01.3, và chữ tiếng Pháp của trang Đội xe lấy đúng từ artboard tiếng Pháp (ảnh `USR-FLT01-mobile-fr`). Chuỗi web đã có (tên loại xe, "4 seats", tin nhắn mở đầu) giữ nguyên. seo chốt chữ menu trong giới hạn bề rộng của USR-HOME01.3, và có thể đổi H1, câu dẫn và tên trang trong mục SEO; khi đó chuỗi của seo thắng.

| Key | en | vi |
|---|---|---|
| nav.cars | Cars | Đội xe |
| nav.drivers | Drivers | Tài xế |
| breadcrumb.cars | Our cars | Đội xe |
| breadcrumb.drivers | Our drivers | Tài xế |
| cars.title | Our cars | Đội xe |
| cars.lead | Two kinds of car, both private, clean and air-conditioned. Pick the size; the driver and the price per car come with it. | Hai loại xe, đều là xe riêng, sạch và có điều hòa. Chọn cỡ xe; tài xế và giá theo xe đi kèm. |
| cars.jumpLabel | Car types | Loại xe |
| car.specs | passengers · large suitcases · small bags | khách · vali lớn · túi nhỏ |
| car.amenitiesLabel | Amenities | Tiện nghi |
| car.amenities | Air-conditioning · Bottled water · Phone charger · Wi-Fi · Child seat on request | Điều hòa · Nước uống · Sạc điện thoại · Wi-Fi · Ghế trẻ em khi đặt trước |
| car.from | From | Giá từ |
| car.routes | See routes and prices | Xem tuyến và giá |
| car.ask | Ask for this car | Hỏi xe này |
| car.askLabel | Ask for this car: {car} | Hỏi xe này: {car} |
| message.car | • Car: {car} | • Loại xe: {car} |
| cars.driversTitle | Meet the drivers | Làm quen với tài xế |
| cars.driversText | Local drivers who know the roads, and the languages they speak. | Tài xế người địa phương, thuộc đường, và các ngôn ngữ họ nói được. |
| cars.driversLink | See the drivers | Xem tài xế |
| cars.ctaTitle | Not sure which car? | Chưa biết chọn xe nào? |
| cars.ctaText | Tell us how many people and suitcases; we pick the car for you. | Cho chúng tôi biết số người và vali, chúng tôi chọn xe giúp bạn. |
| drivers.title | Your driver, before you meet | Biết tài xế trước khi gặp |
| drivers.lead | Every driver lives here and drives these roads every week. See who speaks your language; tell us when you book and we send them if they are free. | Tài xế nào cũng sống ở đây và chạy những đường này hằng tuần. Xem ai nói được tiếng của bạn; báo khi đặt xe, người đó rảnh thì chúng tôi cử tới. |
| drivers.leadEmpty | Driver profiles are coming soon. Tell us which language you need when you book. | Hồ sơ tài xế sẽ sớm có. Khi đặt xe, hãy cho biết bạn cần tài xế nói tiếng gì. |
| drivers.stripLabel | Drivers | Tài xế |
| drivers.speaks | Speaks | Nói được |
| drivers.years | {n} year driving · {n} years driving | Lái xe {n} năm |
| drivers.lives | Lives in {place} | Sống ở {place} |
| places | Da Nang · Hoi An · Hue · Quang Tri · Quang Binh | Đà Nẵng · Hội An · Huế · Quảng Trị · Quảng Bình |
| drivers.ctaTitle | Want a driver who speaks your language? | Muốn tài xế nói được tiếng của bạn? |
| drivers.ctaText | Say so in your message. We send them if they are free on your date. | Hãy ghi trong tin nhắn. Người đó rảnh ngày bạn đi thì chúng tôi cử tới. |

## Design System

Token và component đọc từ CSS của các trang render và hai Design System "Lantern Drivers Web" và "Lantern Drivers Admin". Không token mới; "có" là repo đã ghi ở `docs/design-system/`, "mới" là chưa. Vài component "mới" do PCAR-152 làm trước (breadcrumb, tab cấp trang, thanh Lưu dính đáy): khi đã có thì dùng lại.

**App:** web · **Design system của app:** `docs/design-system/web.md`

| Loại | Tên | Giá trị | Có hay mới |
|---|---|---|---|
| Màu | bg, bg-alt, surface, line, ink, ink-muted, blue, on-blue, blue-text, blue-tint, accent | theo `web.md`, đủ sáng, tối, Giáng sinh | có |
| Màu | rim-low, viền của kính | design system của canvas ghi #ffffff73, `web.md` ghi #ffffffb3: giữ #ffffffb3, không đổi token | mới |
| Font | display, display-sm, h2, h2-sm, h3, lead, body, body-sm, label, caption | theo `web.md`; ko, ja, zh đậm tối đa 700 | có |
| Font | số của ô số liệu, giá "from", câu nổi bật | 24/28 800 (20/24 dưới 900); 22/28 800; 20/30 600 (18/27 dưới 900) | mới |
| Khoảng cách | spacing | thang 4 đến 80 px, gutter 16, 24, 32, nội dung 1200 | có |
| Bo góc, bóng | radius, shadow | md 16, lg 22, xl 28, full; shadow-blue, focus-ring | có |
| Điểm ngắt | 420, 900, 1200 | theo `web.md`; 1200 thêm nghĩa: header hiện chữ của nút chat | có |
| Component | ld-btn primary và secondary, ld-chip, ld-chat, ld-cta, ld-photo, header, footer, menu mobile | theo `web.md`; ld-cta nền --blue đặc | có |
| Component | Breadcrumb | 14/22 600, "/" | mới |
| Component | Nút nhảy tới loại xe | viên viền --line, nền --surface, cao 44 | mới |
| Component | Khối loại xe xen kẽ và khung ảnh xe | 7 và 5 phần; khung 16:10, radius-xl | mới |
| Component | Ô số liệu, danh sách tiện nghi, chân khối giá | 3 ô viền --line radius-md; icon và chữ; vạch, giá, nút | mới |
| Component | Dải "Meet the drivers" | nền --bg-alt, ảnh tròn 64 chồng 14 px | mới |
| Component | Dải ảnh tròn có tên | ô 108, ảnh 72 | mới |
| Component | Hồ sơ tài xế | ảnh 4:5 cột 420, chip ngôn ngữ, sự kiện có icon, câu trích có dấu accent | mới |
| Icon | car, user, pin, chat, arrowRight | đã có ở `icon.tsx` | có |
| Icon | suitcase, bag, snowflake, bottle, plug, wifi, child, steering-wheel, globe | nét 24 px như bộ icon của web | mới |

**App:** admin · **Design system của app:** `docs/design-system/admin.md`

| Loại | Tên | Giá trị | Có hay mới |
|---|---|---|---|
| Màu | accent, accent-text, good, warn, warn-soft, info, info-soft, muted, line | theo `admin.md` | có |
| Font | thân chữ, nhãn, H1 | theo `admin.md` | có |
| Khoảng cách | gap, đệm thẻ | 18 px (12 dưới 761) | có |
| Bo góc, bóng | r-sm, r-field, r-lg, r-pill; kính | theo `admin.md` | có |
| Điểm ngắt | 761, 1180, 1280 | 761 và 1280 đã có; hai cột của form từ 1180 | mới |
| Component | .card, .btn, .icon-btn, .switch, .field, .input, .select, .textarea, .field__counter, .alert, .alert-summary, ConfirmDialog, ImageUpload, LanguageTabs, .rows, .skeleton, .back-link, .page-head--action | theo `admin.md` | có |
| Component | Tab cấp trang có số đếm | link gạch dưới --accent | mới |
| Component | Ô danh sách có ảnh | ảnh 64 x 44, ảnh tròn 44, chip mã ngôn ngữ nói được, mã có hay chưa | mới |
| Component | Ô chọn có viền | checkbox trong ô cao 44, viền --line-2 | mới |
| Component | Ô đồng ý, ghi chú thông tin | nền --warn-soft, --info-soft | mới |
| Component | Ô chỉ đọc | .input readonly, nền --card-3 | mới |
| Component | ImageUpload xem trước tròn và 16:10 | 140 px tròn; 200 px 16:10 | mới |
| Component | Thanh Lưu dính đáy | viên .glass, "Hủy thay đổi", "Lưu" | mới |
| Icon | plus, arrowUp, arrowDown, arrowLeft, externalLink, check, info, alertCircle, image | đã có | có |
| Icon | car, pencil, upload, user | nét 24 px như component Icon | mới |

## Open Questions

Không còn câu hỏi mở. Ngày 2026-12-26 bạn giao làm theo đề xuất, và main session chốt Q1–Q8 của file này (không phải Q1–Q5 của SPEC). Mỗi quyết định đã ghi vào chỗ của nó:

- Câu Q1 (ảnh tài xế 4:5 từ 900 px, cắt vuông dưới 900 px; ba thêm vào AC6 của SPEC): USR-FLT02.3.
- Câu Q2 (từ 900 đến 1199 px nút chat chỉ còn icon có aria-label, chữ menu ngắn do seo chốt trong giới hạn bề rộng, nút đổi theme giữ trên header): USR-HOME01.3 và .6.
- Câu Q3 (câu dẫn riêng khi chưa có tài xế nào): USR-FLT02.1 và chuỗi drivers.leadEmpty.
- Câu Q4 (mục Privacy kể đủ sáu thứ; ba sửa câu đó trong SPEC): USR-INFO05.5.
- Câu Q5 (được lưu một ô, ô thiếu hiện bản tiếng Anh, dấu tick khi đủ cả hai): ADM-FLT04.8, USR-FLT02.6 và .7.
- Câu Q6 (vali lớn và túi nhỏ bắt buộc, số nguyên 0 đến 9): ADM-FLT02.4 và USR-FLT01.5.
- Câu Q7 (chữ và cách hiện của trạng thái ảnh không vẽ): mục "Cách đọc".
- Câu Q8 (bề rộng giữa và tiếng Hàn, Nhật, Trung): mục "Cách đọc".
