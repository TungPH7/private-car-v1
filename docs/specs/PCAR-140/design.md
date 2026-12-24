# Design: Vẽ lại trang tuyến USR-ROUT02 theo bản vẽ Claude Design đã duyệt

> **Epic:** PCAR-140 · **Jira:** https://phunghuutung12b4.atlassian.net/browse/PCAR-140 · **Spec:** docs/specs/PCAR-140/spec.md · **Status:** Draft
>
> **Figma version:** none
>
> **Claude Design version:** 1798113950-b363

Cách đọc:

- **USR-ROUT02** dựng theo 5 artboard của canvas đã duyệt. Trang [design/USR-ROUT02.html](design/USR-ROUT02.html) là bản render không script của artboard chính: mở ở 1440 px và 390 px để xem cả trang; màu, cỡ và khoảng cách chính xác nằm trong khối CSS "USR-ROUT02 · Route page (this design)" của trang đó.
- **Bản vẽ là chuẩn về bố cục, SPEC là chuẩn về nội dung.** Chữ trong ảnh và trong trang render là dữ liệu mẫu. H1, tên ở thẻ chiều ngược lại, cách viết thời gian, header, footer và kênh liên hệ theo mục "Quyết định chung" của SPEC. Nhãn "Ảnh bìa: …", "Ảnh Lang Co", "Ảnh tuyến" là ghi chú của bản vẽ, không hiện trên web.
- **Chỗ file này khác bản vẽ**, vì bản vẽ không có dữ liệu dài hay giá 8 chữ số: dải cung đường khi dài (.6), giá ở thẻ xe dưới 900 px (.10), chip được xuống dòng (.5, .9), thẻ "More routes" có thêm dòng USD (.18). Nền dải kêu gọi (.19) giữ như web hiện nay (Q3).
- **Bốn màn hình còn lại** (USR-ROUT01, USR-TRIP01, USR-TRIP02, USR-TRIP03) chỉ đổi chỗ ghi giá (AC24): khung chữ chỉ vẽ các khối đó, giữ số khối của design.md PCAR-52 và PCAR-104. Mọi khối khác giữ như cũ.
- **Cách ghi giá** ở mọi màn hình: theo bảng của AC1, với khoảng trắng không ngắt giữa số và "VND". Số không bao giờ bị ngắt giữa chừng.

## Screens

| Code | Name | Route | User story | Kind | App |
|---|---|---|---|---|---|
| USR-ROUT01 | Danh sách tuyến | `/{locale}/routes` | Giá ghi bằng "VND" (AC1, AC3); chip "Accueil à l’aéroport" (AC22, AC24) | ASCII | web |
| USR-ROUT02 | Trang tuyến | `/{locale}/routes/{slug}` | Đầu trang (AC5–AC8); Giới thiệu và mục lục (AC9–AC11); Giá, gồm và không gồm, đón sân bay (AC12–AC14); Điểm dừng (AC15–AC18); Cuối trang (AC19–AC21); Ngôn ngữ và accessibility (AC22, AC23, AC25); Giá (AC1–AC3) | Claude Design | web |
| USR-TRIP01 | Danh sách tour | `/{locale}/day-trips` | Giá ghi bằng "VND" (AC1, AC3, AC24) | ASCII | web |
| USR-TRIP02 | Trang tour | `/{locale}/day-trips/{slug}` | Giá ghi bằng "VND" (AC1–AC3, AC24) | ASCII | web |
| USR-TRIP03 | Thuê xe theo giờ | `/{locale}/hourly-car-hire` | Giá ghi bằng "VND" (AC1, AC3, AC24) | ASCII | web |

Không có mã màn hình mới. ADM-SET01 và USR-HOME01 nằm trên cùng canvas nhưng thuộc PCAR-8, không đổi.

## Flow

```mermaid
flowchart LR
  USR-ROUT01[USR-ROUT01 Danh sách tuyến] -->|"USR-ROUT01.6 Thẻ tuyến"| USR-ROUT02[USR-ROUT02 Trang tuyến]
  USR-ROUT02 -->|"[3] All routes"| USR-ROUT01
  USR-ROUT02 -->|"[17] Chiều ngược lại"| USR-ROUT02
  USR-ROUT02 -->|"[18] Tuyến khác cùng điểm đi"| USR-ROUT02
  USR-ROUT02 -->|"[22] Mục lục, tới khối trong trang"| USR-ROUT02
  USR-TRIP01[USR-TRIP01 Danh sách tour] -->|"USR-TRIP01.6 Thẻ tour"| USR-TRIP02[USR-TRIP02 Trang tour]
  USR-TRIP01 -->|"USR-TRIP01.11 Thuê xe theo giờ"| USR-TRIP03[USR-TRIP03 Thuê xe theo giờ]
  USR-TRIP02 -->|"[26] Tour khác cùng thành phố"| USR-TRIP02
```

## Screen Details

### USR-ROUT01 · Danh sách tuyến

Chỉ đổi chỗ ghi giá và, ở tiếng Pháp, chữ của nhãn đón sân bay. Số giữ cỡ 16/22 700; "VND" xuống dòng riêng, cỡ 13/18 600, cùng màu trắng; rồi tới dòng USD như cũ. Thẻ vẫn tỷ lệ 4:5: khối chữ cao thêm một dòng, lớp `--photo-shade` cao theo khối chữ nên chữ trắng vẫn đọc được.

Đã đo trong Chromium bằng font Zalando Sans và CSS hiện có của web, với giá 8 chữ số `12,500,000`: số rộng 91 px, cột hẹp nhất là 107 px ở màn hình 900 px, không trang nào cuộn ngang ở 390, 600, 900, 1024 và 1440 px.

```text
USR-ROUT01 · Danh sách tuyến · thẻ tuyến, cột giá hẹp nhất ở 900 px
+--------------------------------------+
| (ảnh)                                |
| [8] (Accueil à l’aéroport)           |
| Hue -> Hoi An                        |
| ≈ 3 giờ · 120 km                     |
| [11] 4 chỗ           7 chỗ           |
|      1.300.000       1.600.000       |
|      VND             VND             |
|      ~$50            ~$62            |
+--------------------------------------+
```

```yaml
screen: USR-ROUT01
route: /{locale}/routes
blocks:
  8:
    name: Nhãn "Đón sân bay"
    type: badge
    content: >-
      Như USR-ROUT01.8 của PCAR-52. Chỉ chuỗi tiếng Pháp đổi từ "Accueil aéroport" thành "Accueil à l’aéroport" (bảng
      chuỗi viết lại của SPEC).
    ac: [AC22, AC24]
  11:
    name: Giá theo loại xe
    type: list
    content: >-
      Như USR-ROUT01.11 của PCAR-52, nhưng mỗi cột là: nhãn loại xe, số 16/22 700, "VND" dòng riêng 13/18 600, USD "~$50"
      13/18 400. Số và "VND" nằm trong cùng một dd, để trình đọc màn hình đọc liền "1,300,000 VND".
    states:
      chưa có tỷ giá: Không có dòng USD.
      loại xe không có giá: Không có cột đó.
    a11y: Danh sách dl như USR-ROUT01.11; giá USD giữ aria-label "about 50 US dollars".
    ac: [AC1, AC3]
```

### USR-ROUT02 · Trang tuyến

![USR-ROUT02 · Trang tuyến · desktop 1440 px](design/USR-ROUT02-desktop.png)
![USR-ROUT02 · Trang tuyến · mobile 390 px](design/USR-ROUT02-mobile.png)
![USR-ROUT02 · Trang tuyến · tiếng Pháp, mobile 390 px](design/USR-ROUT02-mobile-fr.png)
![USR-ROUT02 · Trang tuyến · tuyến ít dữ liệu, mobile 390 px](design/USR-ROUT02-mobile-sparse.png)

Mỗi ảnh chỉ có **2000 px trên cùng** của artboard (Q1). Phần dưới xem ở [design/USR-ROUT02.html](design/USR-ROUT02.html), và theo các khối dưới đây.

- **Màn hình đầu (AC5, artboard USR-ROUT02-mobile-first, 390 × 844):** là 844 px trên cùng của ảnh mobile, cộng thanh liên hệ cố định ở đáy màn hình (trong ảnh cao 2000 px, thanh này nằm ở đáy ảnh). Artboard này dùng cùng một trang với bản mobile, nên không có ảnh riêng. Đã đo: với tên hai đầu dài nhất thử (dải cao 80 px), đáy của dải cung đường, thời gian và quãng đường ở 580 px, còn trên thanh liên hệ (bắt đầu ở 780 px).
- **Tiếng Pháp:** bố cục như tiếng Anh; H2 giá xuống 2 dòng ở 390 px. Chữ của artboard "de l’aéroport de Hué" thay bằng chuỗi viết lại của SPEC ("Prix : {from} – {to}"…).
- **Ít dữ liệu** (một loại xe, chưa có tỷ giá, không điểm dừng, điểm đi không phải sân bay, không giới thiệu, không "Not included", không chiều ngược lại): chip "from 1,100,000 VND per car"; dải không có chấm; chip chỉ "4 seats"; một thẻ giá không có USD; khung gồm một cột rộng hết khung; không có khối .15, .16, .17, nên không để lại khoảng trống; mục lục (desktop) chỉ có Prices, What's included, More routes; "More routes" có 2 thẻ, mỗi thẻ chỉ giá 4 chỗ.

**Bố cục theo bề ngang** (mốc của khối CSS trong artboard):

| Bề ngang | Bố cục |
|---|---|
| Từ 900 px | Cột 1200 px, lề 32 px. Ảnh bìa 560 px. Tấm tiêu đề là thẻ nổi hai cột. Mục lục bên phải phần giới thiệu. Các khối cách nhau 80 px. Có "Book by chat", không có thanh liên hệ cố định. Ba thẻ "More routes" một hàng. Điểm dừng hai cột. Ba bước đón sân bay ba cột. |
| 600 đến 899 px | Lề 16 px. Ảnh bìa 340 px. Tấm tiêu đề một cột, nền trang. H1 26/32. Không mục lục, không "Book by chat". Khối cách nhau 48 px. **Hai thẻ giá cạnh nhau; khung gồm và không gồm hai cột.** Ba bước đón sân bay xếp dọc. Điểm dừng một cột, ảnh 3:2 rộng hết cột ở trên chữ (tới khoảng 820 × 550 px ở 899 px). "More routes" vuốt ngang, thẻ 78%. Thanh liên hệ cố định ở đáy. |
| Dưới 600 px | Như trên, nhưng thẻ giá một cột, khung gồm và không gồm xếp dọc. |

Thứ tự Tab theo thứ tự DOM: header, All routes, mục lục (từ 900 px), nút chat cạnh giá, thẻ chiều ngược lại, thẻ tuyến khác, nút của dải kêu gọi, thanh liên hệ (dưới 900 px), footer. Phần giới thiệu đứng trước mục lục trong DOM.

**Trạng thái của cả trang** giữ như PCAR-52: web render ở server nên không có trạng thái đang tải; api lỗi thì dùng dữ liệu cuối cùng web lấy được; slug không có thì USR-ERR01; trang không có form nên không có lỗi nhập.

```yaml
screen: USR-ROUT02
route: /{locale}/routes/{slug}
claude-design: https://claude.ai/artifact/3M5RRutoYYqjqPYXawRRV2
prototype: design/USR-ROUT02.html
blocks:
  1:
    name: Thanh trên (header)
    type: header
    content: Không đổi (ld-header kính đè lên ảnh bìa, cách trên 16px, 8px dưới 900px). Menu và kênh là của cấu hình thật.
  2:
    name: Ảnh bìa
    type: image
    content: >-
      Tràn ngang, cao cố định 340px dưới 900px và 560px từ 900px, object-fit cover, không có chữ trên ảnh. Vẫn là ảnh
      LCP: nằm trong HTML của server, tải ưu tiên, srcset theo bề ngang.
    states:
      tuyến chưa có ảnh bìa: Dải màu ld-photo (--photo-sea) cùng chiều cao, aria-hidden.
    a11y: alt là chuỗi coverAlt của PCAR-52; bản fr theo bảng chuỗi viết lại.
    ac: [AC5, AC6, AC8, AC25]
  3:
    name: Link "All routes"
    type: link
    content: Đầu tấm tiêu đề. Icon arrow-left 16px và chữ 14/22 600 blue-text; vùng bấm cao 44px.
    behavior: Về USR-ROUT01 cùng ngôn ngữ.
    ac: [AC5, AC6]
  4:
    name: Tên tuyến
    type: heading
    content: >-
      H1 duy nhất, tên tuyến của admin. Từ 900px kiểu display (56/60 800, -0.025em); dưới 900px 26/32 800, -0.015em. Màu
      ink, text-wrap balance, không cắt. Tên dài như "Da Nang Airport to Hoi An private transfer" chiếm 2 dòng ở 390 và
      1440px, 3 dòng ở 900 đến 1024px (Q5). ko, ja, zh theo quy tắc :lang sẵn có (700, không cách chữ).
    ac: [AC5, AC6]
  5:
    name: Giá "from"
    type: text
    content: >-
      Giá thấp nhất. Từ 900px: cột phải của tấm tiêu đề, căn phải và căn đáy: "from" 13/18 600 ink-muted; giá 32/38 800
      ink, không xuống dòng; "~$50 per car" 16/26 600 ink-muted, USD không ngoặc. Dưới 900px: chip ngay dưới H1 (cách
      12px), nền blue-tint, chữ blue-strong, bo radius-full, cao tối thiểu 34px, đệm ngang 12px: "from" 13/18 600, giá
      15/20 700, "~$50 per car" 13/18. Chip được xuống dòng khi không đủ chỗ, không làm trang cuộn ngang (bản fr giá 8
      chữ số rộng 331px của 358px ở 390px).
    states:
      chưa có tỷ giá: '"from 1,100,000 VND per car", không có USD; "per car" luôn hiện.'
    ac: [AC5, AC6, AC8]
  6:
    name: Dải cung đường, thời gian và quãng đường
    type: list
    content: >-
      Dải (mới), một hàng ba phần: điểm đi, nét đứt, điểm đến. Mỗi đầu: vòng 12px viền 2px blue-text và tên địa điểm
      15/20 600 ink, cách 8px. Nét đứt ngang 2px blue-text (nét 5px, cách 5px), có một chấm blue cho mỗi điểm dừng, chia
      đều. Ba phần cách nhau 12px. Dưới dải (cách 12px): icon clock và "≈ 2 hours 30 minutes", icon route và "125 km", icon
      16px blue-text, chữ 14/22 600 ink-muted, xuống dòng được. Cả khối cách H1 20px, 16px dưới 900px.
    states:
      không có điểm dừng: Nét đứt không có chấm.
      1 đến 8 điểm dừng: Chấm 10px, quầng 3px màu surface.
      từ 9 tới 20 điểm dừng: Chấm 4px, không quầng, cách nhau ít nhất 2px.
      tên dài: >-
        Dải vẫn là một hàng. Mỗi đầu rộng theo chữ, tối đa 40% dải; tên xuống nhiều dòng trong phần của nó, không cắt bằng
        "…", chỉ ngắt giữa một từ khi cả từ không vừa. Nét đứt rộng tối thiểu 48px và đủ chứa các chấm (n x (cỡ chấm + 2px)
        - 2px, n là số điểm dừng). Vòng tròn và nét đứt căn giữa theo chiều cao của hàng. Đã đo với "Aéroport
        international de Da Nang", "Parc national de Phong Nha-Ke Bang" và 20 điểm dừng: không cuộn ngang ở 320, 390 và
        900px; dải cao 80px ở 390px.
    a11y: Dải (cả tên hai đầu) aria-hidden, vì H1 và câu tóm tắt đã nói đủ. Thời gian và quãng đường không ẩn.
    ac: [AC5, AC6, AC7]
  7:
    name: Chip loại xe và đón sân bay
    type: list
    content: >-
      ld-chip cao 34px: "4 seats", "7 seats" (icon car), "Airport pickup" (icon plane). Cách nhau 8px, xuống dòng được; cách
      khối trên 16px, 12px dưới 900px.
    states:
      loại xe không có giá: Không có chip đó.
      điểm đi không phải sân bay: Không có chip "Airport pickup".
    ac: [AC6, AC22]
  8:
    name: Câu tóm tắt và giới thiệu
    type: text
    content: >-
      Câu tóm tắt kiểu lead 18/29 ink, rồi đoạn giới thiệu body 16/26 ink cách 16px; rộng tối đa 68ch. Cách tấm tiêu đề
      64px, 24px dưới 900px. Từ 900px: lưới hai cột, chữ và cột mục lục 260px, cách 64px. Câu viết "… from 1,300,000 VND
      (~$50) per car …" (AC2).
    states:
      đoạn giới thiệu trống: Chỉ có câu tóm tắt.
    ac: [AC2, AC11]
  9:
    name: Khối giá
    type: section
    content: >-
      id "prices". Cách khối trên 80px (48px dưới 900px). H2 "Prices: {from} to {to}" 32/38 800 (26/32 dưới 900px),
      text-wrap balance; cách 12px là chip "Price per car, not per person." (ld-chip, icon car). Chip được xuống 2 dòng
      (bản ja rộng 334px, không vừa màn 360px trên một dòng). Đầu khối cách thẻ 24px. Hai thẻ rộng tối đa 380px, cách nhau
      24px; dưới 600px một cột.
    ac: [AC12]
  10:
    name: Thẻ giá xe 4 chỗ
    type: card
    content: >-
      Nền surface, viền line, bo radius-lg, shadow-sm, đệm 24px, các phần cách 16px. Hàng đầu: icon car 20px blue-text và
      "4 seats" 15/20 600 bên trái; 3 icon một người 14px blue-text bên phải. Giá 32/38 800 ink từ 900px, 26/32 800 dưới
      900px (Q2). USD "~$50" dòng dưới, 16/26 600 ink-muted. Đường kẻ line, rồi icon một người 16px và "Fits up to 3
      passengers" 14/22 ink-muted.
    states:
      tuyến không có giá loại này: Không có thẻ; thẻ còn lại đứng bên trái, giữ cỡ của một cột.
      chưa có tỷ giá: Không có dòng USD.
    a11y: Icon người ở góc aria-hidden; hai thẻ là hai li của một ul; USD có aria-label "about 50 US dollars".
    ac: [AC1, AC3, AC12]
  11:
    name: Thẻ giá xe 7 chỗ
    type: card
    content: Như [10], với "7 seats", 6 icon người và "Fits up to 6 passengers".
    ac: [AC1, AC3, AC12]
  12:
    name: Book by chat
    type: list
    content: >-
      Chỉ từ 900px, cách thẻ 24px: "Book by chat" 14/22 600 ink rồi các nút ld-chat cỡ md, xuống dòng được.
    behavior: Như PCAR-52, mở kênh và gửi generate_lead với lead_location đang có.
    states:
      không có kênh liên hệ nào: Không có khối.
    ac: [AC12, AC21]
  13:
    name: Giá đã gồm
    type: list
    content: >-
      id "included". H2 "What's included" 32/38 (26/32 dưới 900px). Một khung surface viền line bo radius-lg, hai cột ngăn
      bằng đường kẻ dọc; dưới 600px xếp dọc, ngăn bằng đường kẻ ngang. Mỗi cột đệm 24px, H3 "Included" 18/24 700 cách
      danh sách 12px; mỗi dòng: icon check 18px blue-text rồi chữ 16/26 ink, cách nhau 8px.
    states:
      một danh sách trống: Khung một cột rộng hết.
      cả hai trống: Không có khối, không có dòng trong mục lục.
    ac: [AC13]
  14:
    name: Giá không gồm
    type: list
    content: Như [13], H3 "Not included", icon x 18px ink-muted.
    ac: [AC13]
  15:
    name: Đón sân bay
    type: section
    content: >-
      id "airport". H2 "Pickup at {airport}" như [13]. Component ld-step (mới): ol ba bước, từ 900px ba cột cách 32px, dưới
      900px xếp dọc (cột vòng số 48px, cách chữ 16px). Vòng số 48px nền blue chữ on-blue 17px 800, quầng 6px màu bg; nét
      đứt 2px --sky nối các vòng. Tiêu đề H3 18/24 700, chữ của bạn 16/26 ink-muted. Không còn "Step n" và vòng icon.
    states:
      điểm đi không phải sân bay, sân bay chưa có đoạn này ở ngôn ngữ trang, hay tuyến tới sân bay: >-
        Không có khối (AC23 của PCAR-52).
    a11y: Vòng số aria-hidden; thứ tự do ol nói.
    ac: [AC14]
  16:
    name: Điểm dừng, hành trình
    type: section
    content: >-
      id "stops". Dải nền bg-alt tràn hết bề ngang, cách khối trên 80px, đệm trên dưới 80px (48px và 48px dưới 900px), nội
      dung trong cột 1200px. H2 "Stops along the way", cách 12px là câu dẫn "In the order you pass them, from {from} to
      {to}." 16/26 ink-muted; cách danh sách 24px. Bên trái có ray đứng 2px blue-text nét đứt (5px, cách 5px); chữ thụt 64px
      (44px dưới 900px). Hàng đầu và cuối: vòng 14px viền 2px blue-text nền bg-alt trên ray, tên 18/24 700 và "Start" hay
      "Arrive" 14/22 600 ink-muted. Mỗi điểm dừng: chấm 12px blue có quầng 4px bg-alt; từ 900px chữ bên trái và ảnh bên
      phải, hai cột bằng nhau cách 48px, căn giữa theo chiều dọc; dưới 900px ảnh trên chữ, cách 16px. Chữ: "Stop 1 of 3"
      13/18 700 accent-text, H3 22/28 700 (18/24 dưới 900px), mô tả 16/26 ink-muted. Ảnh 3:2 bo radius-lg. Hàng cách nhau
      40px (32px dưới 900px). Xe: vòng 30px nền blue, icon car 18px on-blue, shadow-blue, đứng trên ray ở mốc đầu.
    behavior: >-
      Chỉ CSS, trong @supports (animation-timeline: view()) và prefers-reduced-motion: no-preference. Xe: view-timeline
      --rt-journey đặt trên cả khối hành trình; translateY(0) tới translateY(calc(100% - 30px)); animation-range cover 25%
      tới cover 75%; linear. Ảnh điểm dừng: view() của từng ảnh, opacity 0.35 tới 1 và translateY(24px) tới 0, entry 0% tới
      entry 70%.
    states:
      điểm dừng chưa có ảnh: Dải màu ld-photo cùng tỷ lệ 3:2, aria-hidden.
      điểm dừng chưa có mô tả: Chỉ có nhãn và tên.
      tuyến không có điểm dừng: Không có khối, không có dải nền.
      giảm chuyển động hay trình duyệt không hỗ trợ: Ảnh rõ ngay, không dịch; xe đứng yên ở mốc đầu.
    a11y: >-
      H2 rồi H3 cho từng điểm dừng; một ol gồm điểm đi, các điểm dừng, điểm đến. Ray, chấm và xe aria-hidden; ảnh alt rỗng như
      web hiện nay, vì tên đứng ngay cạnh. ko, ja, zh: ray và chấm theo quy tắc :lang sẵn có của ld-timeline.
    ac: [AC15, AC16, AC17, AC18]
  17:
    name: Thẻ chiều ngược lại
    type: link
    content: >-
      Cách khối trên 80px (48px dưới 900px). Thẻ surface viền line bo radius-lg, đệm 20px 24px: "Return trip" 13/18 700
      ink-faint (không viết hoa), tên tuyến đó 18/24 700 ink, icon arrow-right 20px blue-text ở cuối.
    behavior: >-
      Cả thẻ là một link, một tab stop. Rê chuột: viền blue-text (--dur-fast, --ease-out). Focus: --focus-ring quanh thẻ.
    states:
      không có tuyến chiều ngược lại: Không có thẻ.
    ac: [AC19]
  18:
    name: Tuyến khác cùng điểm đi
    type: list
    content: >-
      id "more". H2 "More routes from {from}" như [13], cách thẻ 24px. Từ 900px lưới 3 cột cách 24px; dưới 900px một hàng
      vuốt ngang, mỗi thẻ 78% khung, cách 12px, scroll-snap, tràn ra hai mép với đệm 16px. Thẻ trắng (ld-card, mới): surface,
      viền line, bo radius-lg, shadow-sm; ảnh 16:10 ở trên; thân đệm 16px 20px 20px, cách 8px: tên H3 18/24 700; thời gian và
      quãng đường 14/22 ink-muted, icon 16px blue-text; đường kẻ line; hai cột giá cách 8px: nhãn loại xe 13/18 ink-faint, số
      17/22 800 blue-text, "VND" dòng riêng 13/18 600 ink-faint, USD "~$50" 13/18 400 ink-muted (bản vẽ thiếu dòng USD).
      Không có nhãn "Airport pickup". Đã đo: giá 8 chữ số vừa cột ở 390 và 900px.
    behavior: >-
      Cả thẻ là một link. Rê chuột: thẻ nhấc 3px và shadow-lg trong --dur-base; giảm chuyển động thì không. Focus: --focus-ring.
    states:
      không có tuyến nào khác cùng điểm đi: Không có khối.
      chỉ một loại xe có giá: Một cột giá, bên trái.
      chưa có tỷ giá: Không có dòng USD.
      tuyến chưa có ảnh: Dải màu ld-photo 16:10.
    a11y: Hàng là role="group" có tên là H2; ảnh alt rỗng; mỗi thẻ một tab stop, thẻ đang focus tự cuộn vào khung.
    ac: [AC1, AC3, AC20]
  19:
    name: Dải kêu gọi
    type: banner
    content: >-
      ld-cta hiện có (nền --blue, chữ on-blue, ld-cta__deco), cách khối trên 64px (48px dưới 900px). Tiêu đề text-wrap
      balance. Nhóm nút rộng tối đa 420px, căn phải từ 900px; dưới 900px rộng theo dải, căn trái.
    behavior: Như PCAR-52, mở kênh và gửi generate_lead.
    states:
      không có kênh liên hệ nào: Không hiện dải.
    ac: [AC21]
  20:
    name: Footer
    type: footer
    content: >-
      Không đổi; cách dải kêu gọi 80px (48px dưới 900px). Dưới 900px đệm đáy 64px cộng safe area, để thanh cố định không che
      dòng cuối.
    ac: [AC21]
  21:
    name: Thanh liên hệ cố định
    type: toolbar
    content: Không đổi (ld-contactbar, chỉ dưới 900px).
    ac: [AC5, AC21]
  22:
    name: Mục lục "On this page"
    type: nav
    content: >-
      Chỉ từ 900px, cột 260px bên phải [8], không dính khi cuộn. Vạch trái 2px line, đệm trái 24px. "On this page" 13/18 700
      ink-faint (không phải heading); các dòng 15/22 600 ink-muted, cao tối thiểu 32px, theo thứ tự: Prices (#prices),
      What's included (#included), Airport pickup (#airport), Stops along the way (#stops), More routes (#more). Thẻ chiều
      ngược lại không có dòng.
    behavior: >-
      Link thường tới id của khối, chạy được khi tắt JS; URL có phần #. Đầu khối có sẵn đệm trên, nên tiêu đề nằm trong màn
      hình; thanh trên không dính nên không che.
    states:
      khối không có trên trang: Không có dòng đó. Khối giá luôn có, nên mục lục luôn có ít nhất một dòng.
      rê chuột: Chữ blue-text.
      focus: --focus-ring bo radius-xs.
      dưới 900px: Không hiện, cả với trình đọc màn hình (display none).
    a11y: nav có aria-label "On this page" theo ngôn ngữ trang.
    ac: [AC9, AC10, AC23]
```

### USR-TRIP01 · Danh sách tour

Như thẻ của USR-ROUT01: số 16/22 700, "VND" dòng riêng 13/18 600 màu trắng, rồi USD. Cột hẹp nhất 107 px ở 900 px, số 8 chữ số rộng 91 px.

```text
USR-TRIP01 · Danh sách tour · thẻ tour, cột giá hẹp nhất ở 900 px
+--------------------------------------+
| (ảnh)                                |
| Huế City Tour - 3 Điểm               |
| Từ Huế · ≈ 8 giờ                     |
| [10] 4 chỗ           7 chỗ           |
|      700.000         800.000         |
|      VND             VND             |
|      ~$27            ~$31            |
+--------------------------------------+
```

```yaml
screen: USR-TRIP01
route: /{locale}/day-trips
blocks:
  10:
    name: Giá theo loại xe
    type: list
    content: >-
      Như USR-TRIP01.10 của PCAR-104, chỉ đổi cách ghi giá như USR-ROUT01.11 của file này.
    states:
      chưa có tỷ giá: Không có dòng USD.
    ac: [AC1, AC3, AC24]
```

### USR-TRIP02 · Trang tour

Chữ "VND" nằm cùng dòng với số ở chip "from", câu tóm tắt và hai thẻ giá; chỉ khối "More day trips" đặt "VND" ở dòng riêng, vì dùng thẻ tour. Cỡ chữ của mọi chỗ giữ nguyên. Đã đo thẻ giá với `12,500,000 VND` 26 px: rộng 211 px, chỗ hẹp nhất 226 px ở 600 px.

```text
USR-TRIP02 · Trang tour · các chỗ ghi giá, desktop 1440 px
+------------------------------------------------------------------------------+
| Huế City Tour - 3 Điểm                         [5] from 700,000 VND (~$27)   |
| [8] Câu tóm tắt: Fixed price from 700,000 VND (~$27) per car ...             |
| +------------------------------+                                             |
| | [13] 4 chỗ                   |                                             |
| | 700,000 VND                  |                                             |
| | ~$27                         |                                             |
| +------------------------------+                                             |
| | [14] 7 chỗ                   |                                             |
| | 800,000 VND                  |                                             |
| | ~$31                         |                                             |
| +------------------------------+                                             |
| [26] More day trips, ba thẻ tour                                             |
| +----------------+      +----------------+      +----------------+           |
| | 850,000        |      | 1,000,000      |      | 1,750,000      |           |
| | VND            |      | VND            |      | VND            |           |
| +----------------+      +----------------+      +----------------+           |
+------------------------------------------------------------------------------+
```

```yaml
screen: USR-TRIP02
route: /{locale}/day-trips/{slug}
blocks:
  5:
    name: Giá "from"
    type: text
    content: Như PCAR-104; chỉ đổi "700.000 ₫" thành "700,000 VND" theo ngôn ngữ (AC1). Giao diện của hero không đổi.
    ac: [AC1, AC24]
  8:
    name: Câu tóm tắt và giới thiệu
    type: text
    content: Câu tóm tắt ghi "VND" như câu mẫu của AC2; không đổi chữ nào khác.
    ac: [AC2, AC24]
  13:
    name: Thẻ giá xe 4 chỗ
    type: card
    content: Như PCAR-104; "VND" cùng dòng với số, cỡ h2-sm như cũ.
    ac: [AC1, AC3, AC24]
  14:
    name: Thẻ giá xe 7 chỗ
    type: card
    content: Như [13].
    ac: [AC1, AC3, AC24]
  26:
    name: Tour khác cùng thành phố
    type: list
    content: Như PCAR-104; thẻ đổi theo USR-TRIP01.10, "VND" ở dòng riêng.
    ac: [AC1, AC3, AC24]
```

### USR-TRIP03 · Thuê xe theo giờ

Giá trọn gói: số giữ cỡ 26/32 800, "VND" xuống dòng riêng 13/18 600 ink-faint, rồi USD như cũ. Ở 900 px cột giá rộng 152 px và số 8 chữ số rộng 148 px: vừa, còn dư 4 px, nên không đổi cỡ số hay đệm của thẻ.

Giá vượt giờ và vượt km vẫn ghi số, "VND" và USD liền một dòng. Đã đo ở 900 px: tới `500,000 VND (~$19)` rộng 141 px, vừa 152 px; giá 7 chữ số `1,500,000 VND (~$58)` rộng 154 px, không vừa, nên chỉ phần "(~$58)" xuống dòng (Q4).

```text
USR-TRIP03 · Thuê xe theo giờ · thẻ gói, desktop 900 px
+---------------------------------------------+
| 4 giờ · tối đa 50 km                        |
| +-------------------+ +-------------------+ |
| | [10] 4 chỗ        | | 7 chỗ             | |
| | 800,000           | | 1,000,000         | |
| | VND               | | VND               | |
| | ~$31              | | ~$38              | |
| | [11] Vượt giờ     | | Vượt giờ          | |
| | 150,000 VND (~$6) | | 200,000 VND (~$8) | |
| +-------------------+ +-------------------+ |
+---------------------------------------------+
```

```yaml
screen: USR-TRIP03
route: /{locale}/hourly-car-hire
blocks:
  10:
    name: Giá theo loại xe
    type: list
    content: >-
      Như USR-TRIP03.10 của PCAR-104, nhưng số 26/32 800 ink, "VND" dòng riêng 13/18 600 ink-faint, rồi USD 16/26 600
      ink-muted.
    states:
      chưa có tỷ giá: Không có dòng USD.
    ac: [AC1, AC3, AC24]
  11:
    name: Giá vượt giờ và vượt km
    type: list
    content: >-
      Như PCAR-104: nhãn rồi giá, "VND" không xuống dòng riêng và không tách khỏi số; hàng được xuống dòng như cũ khi nhãn
      và giá không vừa một dòng. Giá mỗi km dưới 10 đô giữ hai chữ số thập phân.
    ac: [AC1, AC3, AC24]
```

## Design System

Giá trị lấy từ khối CSS của artboard và token của Design System "Lantern Drivers Web" trong design inbox; so với [docs/design-system/web.md](../../design-system/web.md). Không thêm thư viện hay JS phía khách.

**App:** web · **Design system của app:** docs/design-system/web.md

| Loại | Tên | Giá trị | Có hay mới |
|---|---|---|---|
| Màu | bg, bg-alt, surface, line, ink, ink-muted, ink-faint, blue, on-blue, blue-text, blue-strong, blue-tint, accent-text | Như web.md, giống Design System | có |
| Màu | --sky | #00a0f0 (sáng và Giáng sinh sáng), #38bdf8 (tối và Giáng sinh tối): nét đứt giữa các bước đón sân bay, chỉ trang trí | mới |
| Font | display, h2, h2-sm, lead, body, body-sm, label, caption | Như web.md | có |
| Font | h4 | 18/24 700: H1 không dùng; tên hàng đầu cuối, H3 của khung gồm, bước, thẻ (web.md: card-title 18/24) | có |
| Font | h3 | 22/28 700, -0.015em: tên điểm dừng từ 900px | mới |
| Font | giá trên thẻ "More routes" | 17/22 800, tabular-nums | mới |
| Font | đơn vị "VND" ở dòng riêng | 13/18 600; màu on-blue trên thẻ ảnh, ink-faint trên thẻ trắng | mới |
| Khoảng cách | space-1 đến space-20, space-1-5 | Như web.md | có |
| Bố cục | lề của nội dung trang tuyến dưới 900px | Bản vẽ: 16px cả từ 600 đến 899px; web.md --gutter: 24px từ 600px. Header, footer giữ như cũ | mới |
| Bố cục | cột mục lục, cột chữ | 260px cách 64px; chữ tối đa 68ch | mới |
| Bo góc, bóng | radius-xs, radius-lg, radius-xl, radius-full; shadow-sm, shadow-lg, shadow-blue, shadow-up, focus-ring | Như web.md | có |
| Điểm ngắt | 600px, 900px | Như web.md | có |
| Kích thước | ảnh bìa trang tuyến | 340px dưới 900px, 560px từ 900px (hiện 300, 380, 460px) | mới |
| Kích thước | vòng số, xe hành trình, vòng đầu cuối | 48px (web.md --step-icon 44px); 30px (hiện --icon-xl 24px); 14px (web.md --timeline-dot 12px, vẫn dùng cho chấm điểm dừng) | mới |
| Component | ld-step | Vòng số 48px, nét đứt --sky, ba cột từ 900px, xếp dọc dưới đó. Thay ld-steps vòng icon trên trang tuyến | mới |
| Component | ld-card, ld-fare | Thẻ trắng của "More routes": ảnh 16:10, giá hai cột, hover nhấc 3px | mới |
| Component | Tấm tiêu đề của trang tuyến | Từ 900px thẻ surface bo radius-xl, shadow-lg, đè ảnh 120px (ld-sheet hiện đè 64px), đệm 32px 48px 40px, hai cột cách 48px. Dưới 900px nền bg, bo hai góc trên, đè 24px, đệm 12px 16px 8px. Markup riêng, không qua DetailHero | mới |
| Component | Dải cung đường | Khối .6; CSS thuần | mới |
| Component | Mục lục "On this page" | Khối .22 | mới |
| Component | Hành trình điểm dừng | Khối .16; biến thể riêng của trang tuyến, ld-timeline của trang tour giữ nguyên | mới |
| Component | Thẻ giá của trang tuyến | Biến thể của ld-price-card: đệm 24px, shadow-sm, icon người theo sức chứa, giá h2 từ 900px | mới |
| Component | Thẻ chiều ngược lại | Eyebrow ink-faint không viết hoa (hiện blue-text viết hoa), đệm 20px 24px (hiện 16px 20px) | mới |
| Component | ld-checklist | Như web.md: một khung, hai cột, đệm 24px, icon 18px; H3 18/24 (web.md ghi 18/29) | có |
| Component | ld-cta, ld-cta__deco | Giữ nền --blue (bản vẽ: dải gradient-start đến gradient-end, Q3); thêm giới hạn 420px cho nhóm nút | có |
| Component | ld-chip | Như web.md; hai chỗ của trang tuyến được xuống dòng (.5, .9) | có |
| Component | ld-header, ld-footer, ld-contactbar, ld-chat, ld-btn, ld-link, ld-photo (--photo-sea) | Không đổi | có |
| Component | "VND" ở dòng riêng trên ld-route-card và ld-package | USR-ROUT01.11, USR-TRIP01.10, USR-TRIP02.26, USR-TRIP03.10 | mới |
| Icon | car, plane, clock, route, check, x, arrow-left, arrow-right | Đã có. Quãng đường dùng route thay ruler ở trang tuyến | có |
| Icon | một người | Vòng đầu và vai, nét như bộ icon: góc thẻ giá và dòng "Fits up to" (users hiện có là hai người) | mới |

Tương phản đã tính từ token cho các cặp mới, ở cả 4 theme, đều đạt 4.5:1. Thấp nhất: accent-text trên bg-alt 4.55 (sáng), ink-faint trên bg 5.08, blue-text trên bg 4.87.

## Open Questions

Q1. Ảnh trong design inbox chỉ chụp 2000 px đầu của mỗi artboard (artboard cao 3105 đến 6070 px), nên ảnh ở trên không có: nửa dưới của trang ở cả desktop và mobile. SPEC nói QA đặt ảnh chụp Development "cạnh ảnh artboard trong design.md". Đề xuất: không xuất thêm ảnh; phần dưới bạn xem trên canvas khi duyệt, QA so với design/USR-ROUT02.html mở ở 1440 và 390 px; ba sửa câu đó ở mục Success Criteria.

Q2. Bản vẽ để giá ở thẻ xe cỡ 32 px từ 600 px. Đã đo ở 600 px: "1,300,000 VND" cần 237 px mà thẻ chỉ có 222 px, nên giá bị ngắt hay tràn (trái AC3). Đề xuất: cỡ 26/32 cho mọi bề ngang dưới 900 px, 32/38 từ 900 px.

Q3. Bản vẽ vẽ dải kêu gọi bằng dải màu gradient-start đến gradient-end; web hiện dùng nền --blue đặc với ld-cta__deco. Đề xuất: giữ nền --blue như hiện nay. Bàn giao chỉ nói giữ ld-cta__deco, SPEC chỉ thêm token --sky và h3, và chữ trắng trên gradient-end không đạt 4.5:1.

Q4. SPEC viết giá vượt giờ và vượt km "vẫn ở một dòng". Với giá 7 chữ số, ở 900 px chúng cần 154 px mà cột chỉ có 152 px. Giá thử hiện nay (150.000, 8.000) vừa. Đề xuất: cho riêng phần "(~$58)" xuống dòng khi không vừa; số và "VND" luôn đi cùng nhau.

Q5. H1 là tên tuyến bạn nhập, dài hơn chữ của bản vẽ: ở 900 đến 1024 px cỡ display (56 px) làm tên chiếm 3 dòng. Đề xuất: giữ cỡ của bản vẽ và chấp nhận 3 dòng.
