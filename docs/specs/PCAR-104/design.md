# Design: Tour trong ngày: trang tour có SEO, giá xe 4 và 7 chỗ, lịch trình, và trang thuê xe theo giờ

> **Epic:** PCAR-104 · **Jira:** https://phunghuutung12b4.atlassian.net/browse/PCAR-104 · **Spec:** docs/specs/PCAR-104/spec.md · **Status:** Approved 2026-12-19
>
> **Figma version:** none

Epic này không có Claude Design hay Figma mới, và không chạy `/ao-design` (Constraints › Thiết kế của Epic). ux vẽ bằng khung chữ ASCII, dựa trên các màn hình đã có của [design.md của PCAR-52](../PCAR-52/design.md), theo design system của web ([docs/design-system/web.md](../../design-system/web.md)) và của admin ([docs/design-system/admin.md](../../design-system/admin.md)): danh sách tour như danh sách tuyến, trang tour như trang tuyến với lịch trình thay cho điểm dừng, trang thuê theo giờ là một trang bảng giá, và các trang admin như Tuyến xe. Mỗi khối ghi "Như USR-ROUT02.10" thì fe-dev đọc khối đó ở file của PCAR-52 và dựng đúng như vậy; file này chỉ viết phần khác.

Cách đọc:

- **Sáu màn hình mới** (mã TRIP, vùng đã duyệt ở PCAR-8, nên không thêm tiền tố hay vùng nào) và **bốn màn hình đã có** mà Epic này đổi: USR-HOME01, ADM-ROUT01, ADM-ROUT03 và ADM-ROUT04. Bốn màn hình đó chỉ vẽ các khối đổi, giữ số khối của PCAR-8 và PCAR-52; khối mới của USR-HOME01 là [31]. Mọi khối khác của chúng giữ như cũ. Trang 404 của trang tour là USR-ERR01, không đổi: slug không có, hay ngôn ngữ chưa có bản Đã đăng, trả 404 như AC8.
- **Giá trị** viết bằng tên token của design system (`space-4`, `radius-xl`, `blue-text`…). Epic này không thêm token nào; mục Design System ghi các component mới, dựng từ token đã có. fe-dev dựng theo token, không theo con số ước lượng.
- **Chữ giao diện** trong YAML (nhãn, tiêu đề, nút, ghi chú) là bản nháp tiếng Anh, kèm bản tiếng Việt ở nơi cần. seo chốt chữ en và vi ở mục SEO của SPEC; bản ko, zh, ja, fr dịch từ bản en bằng AI và bạn duyệt. Hai tin WhatsApp và chữ "Message on WhatsApp" theo bảng của SPEC.
- **Dữ liệu trong khung** (tên tour, giá, gói) lấy từ bảng dữ liệu thử của SPEC để khung giống thật; đó là ví dụ, không phải giá thật. USD trong khung theo tỷ giá thử khoảng 26.000 ₫ một đô.
- **Admin:** khung (sidebar, thanh trên, tài khoản) theo ADM-SET01 của PCAR-8; cách lưu theo ADM-SET01.16 (đang lưu, lỗi, 401 về ADM-AUTH01, 403 báo không có quyền) và dòng "Đã lưu lúc <giờ>" theo ADM-SET01.10, như mọi trang admin của PCAR-52.
- **Đường dẫn của admin** (`/day-trips`, `/hourly-car-hire`) đặt theo đường dẫn của web ở SPEC; nếu seo đổi đường dẫn của web ở mục SEO (Q3 của SPEC), đường dẫn của admin giữ nguyên.

## Screens

| Code | Name | Route | User story | Kind | App |
|---|---|---|---|---|---|
| USR-HOME01 | Trang chủ | `/{locale}` | Danh sách tour: mục "Day trips" của menu chính và menu mobile, cột "Popular day trips" của footer (AC3) | ASCII | web |
| USR-TRIP01 | Danh sách tour | `/{locale}/day-trips` | Danh sách tour (AC1, AC2, AC3) | ASCII | web |
| USR-TRIP02 | Trang tour | `/{locale}/day-trips/{slug}` | Trang của một tour (AC4 đến AC10, AC21) | ASCII | web |
| USR-TRIP03 | Thuê xe theo giờ | `/{locale}/hourly-car-hire` | Trang thuê xe theo giờ (AC11, AC12) | ASCII | web |
| ADM-ROUT01 | Tuyến xe | `/routes` | Tour trong admin, Thuê theo giờ trong admin: hai mục mới của sidebar (AC14, AC19) | ASCII | admin |
| ADM-ROUT03 | Địa điểm | `/places` | Tour trong admin: số tour đang dùng một địa điểm (AC17) | ASCII | admin |
| ADM-ROUT04 | Thêm hoặc sửa địa điểm | `/places/:placeId` | Tour trong admin: không xóa địa điểm tour đang dùng (AC17) | ASCII | admin |
| ADM-TRIP01 | Tour trong ngày | `/day-trips` | Tour trong admin (AC14, AC18) | ASCII | admin |
| ADM-TRIP02 | Thêm hoặc sửa tour | `/day-trips/:tourId` | Tour trong admin (AC15, AC16, AC17, AC18) | ASCII | admin |
| ADM-TRIP03 | Thuê theo giờ | `/hourly-car-hire` | Thuê theo giờ trong admin (AC18, AC19) | ASCII | admin |

`/day-trips/new` là cùng màn hình ADM-TRIP02 với form trống.

## Flow

```mermaid
%%{init: {"themeVariables": {"lineColor": "#8b95a7", "signalColor": "#8b95a7", "actorLineColor": "#8b95a7"}}}%%
flowchart LR
  USR-HOME01[USR-HOME01 Trang chủ] -->|"[3] Day trips"| USR-TRIP01[USR-TRIP01 Danh sách tour]
  USR-HOME01 -->|"[31] Popular day trips"| USR-TRIP02[USR-TRIP02 Trang tour]
  USR-TRIP01 -->|"[6] Thẻ tour"| USR-TRIP02
  USR-TRIP01 -->|"[11] Thuê xe theo giờ"| USR-TRIP03[USR-TRIP03 Thuê xe theo giờ]
  USR-TRIP02 -->|"[3] All day trips"| USR-TRIP01
  USR-TRIP02 -->|"[1] Ngôn ngữ chưa có bản dịch"| USR-TRIP01
  USR-TRIP02 -->|"[26] Thẻ tour khác cùng thành phố"| USR-TRIP02
  USR-TRIP03 -->|"[1] Day trips"| USR-TRIP01
  ADM-ROUT01[ADM-ROUT01 Tuyến xe] -->|"[1] Tour trong ngày"| ADM-TRIP01[ADM-TRIP01 Tour trong ngày]
  ADM-ROUT01 -->|"[1] Thuê theo giờ"| ADM-TRIP03[ADM-TRIP03 Thuê theo giờ]
  ADM-TRIP01 -->|"[4] Thêm tour"| ADM-TRIP02[ADM-TRIP02 Thêm hoặc sửa tour]
  ADM-TRIP01 -->|"[8] Tên tour"| ADM-TRIP02
  ADM-TRIP02 -->|"[3] Tour trong ngày"| ADM-TRIP01
  ADM-TRIP02 -->|"[7] Thêm địa điểm"| ADM-ROUT03[ADM-ROUT03 Địa điểm]
  ADM-ROUT03 -->|"Tên địa điểm"| ADM-ROUT04[ADM-ROUT04 Thêm hoặc sửa địa điểm]
  ADM-ROUT04 -->|"[18] Tour đang dùng"| ADM-TRIP02
```

## Screen Details

### USR-HOME01 · Trang chủ

Hai thay đổi của Epic này, ở mọi trang của web vì menu và footer là chung: mục **"Day trips"** ở menu chính và menu mobile, và cột **"Popular day trips"** ở footer. Chúng hiện cùng Epic này, vì menu chính và footer chỉ hiện link tới trang đã có (AC6 của PCAR-8).

```text
USR-HOME01 · Trang chủ · desktop 1440 px, menu và footer
+----------------------------------------------------------------------------------------------+
| +------------------------------------------------------------------------------------------+ |
| | Lantern Drivers     [3] Routes   Day trips            (moon)  (EN v)  (Chat with us)     | |
| +------------------------------------------------------------------------------------------+ |
|                                                                                              |
|                      (hero và các khối khác như PCAR-8 và PCAR-52)                           |
|                                                                                              |
| Footer (USR-HOME01.14, .15)       [16] POPULAR ROUTES      [31] POPULAR DAY TRIPS            |
| Lantern Drivers                   Da Nang Airport -> Hoi An  Hue City Tour - 3 Sites         |
| Mô tả, nút app chat               Hue -> Hoi An              Hue - DMZ - Hue                 |
|                                   ... tối đa 5 tuyến         ... tối đa 5 tour               |
|                                   (cột 4 và 5 để trống: Epic của chúng chưa làm)             |
+----------------------------------------------------------------------------------------------+
```

```text
USR-HOME01 · Trang chủ · mobile 390 px, menu mở
+----------------------------------+
| Lantern Drivers              (X) |
| ------------------------------   |
| [30] Routes                  >   |
| ------------------------------   |
|      Day trips               >   |
| ------------------------------   |
| LANGUAGE   6 ngôn ngữ (PCAR-8)   |
| THEME      (sáng) (tối) (máy)    |
| (       Chat with us         )   |
+----------------------------------+
```

```text
USR-HOME01 · Trang chủ · mobile 390 px, footer
+----------------------------------+
| Lantern Drivers                  |
| Mô tả, nút app chat              |
| [16] POPULAR     [31] POPULAR    |
|      ROUTES           DAY TRIPS  |
| Da Nang Airport  Hue City Tour   |
|  -> Hoi An        - 3 Sites      |
| Hue -> Hoi An    Hue - DMZ - Hue |
| ... tối đa 5     ... tối đa 5    |
+----------------------------------+
```

```yaml
screen: USR-HOME01
route: /{locale}
blocks:
  3:
    name: Menu chính (Routes, Day trips)
    type: nav
    content: >-
      Như USR-HOME01.3 của PCAR-52, thêm mục "Day trips" (chữ theo ngôn ngữ trang) ngay sau "Routes", trỏ
      /{locale}/day-trips. Cùng kiểu link: 15px 600 màu ink, vùng bấm cao 44px, cách nhau space-6 (space-4 ở 900px đến
      1199px). Chỉ có từ 900px; dưới 900px hai mục nằm ở [30]. Các mục Fleet, Reviews, Travel guide vẫn chờ Epic của chúng
      (AC6 của PCAR-8). fe-dev đo hàng này ở 900px, cả sáu ngôn ngữ; nếu hai mục và nút "Chat with us" không vừa một hàng
      ở ngôn ngữ nào, nút đó chỉ còn icon từ 900px đến 1099px, như dưới 900px (USR-HOME01.6), thay cho xuống dòng.
    states:
      đang xem: >-
        "Day trips" có aria-current="page" và màu blue-text ở danh sách tour, ở mọi trang tour và ở trang thuê theo giờ;
        "Routes" chỉ có ở danh sách tuyến và trang tuyến.
    a11y: Thẻ nav có aria-label "Main", viết theo ngôn ngữ trang, như PCAR-52.
    ac: [AC3]
  16:
    name: Cột "Popular routes"
    type: list
    content: >-
      Như USR-HOME01.16 của PCAR-52, chỉ đổi lưới của footer (Q1; bạn đồng ý ngày 2026-12-19): từ 900px có 5 cột, cột thương hiệu 1.5fr rồi bốn cột 1fr,
      thay cho 4 cột. "Popular routes" ở cột 2, "Popular day trips" [31] ở cột 3; cột "Lantern Drivers" và "Help" của
      PCAR-8 dời sang cột 4 và 5, và vẫn để trống tới Epic của chúng. Cột chưa có không dồn lại, để cột nào cũng không
      nhảy chỗ khi một Epic khác thêm cột. Dưới 900px hai cột như cũ: thương hiệu trải hết hàng, "Popular routes" bên trái
      và "Popular day trips" bên phải.
    ac: [AC3]
  30:
    name: Link "Routes" và "Day trips" của menu mobile
    type: nav
    content: >-
      Như USR-HOME01.30 của PCAR-52, thêm dòng "Day trips" ngay dưới "Routes": cùng kiểu dòng cao control-lg (56px), 17px
      600 màu ink, mũi tên phải 18px màu ink-faint, vạch line giữa các dòng. Dòng của trang đang xem màu blue-text.
    behavior: Bấm thì sang /{locale}/day-trips và menu đóng (trang tải lại).
    a11y: >-
      Cùng thẻ nav có aria-label "Main"; dòng "Day trips" có aria-current="page" ở danh sách tour, trang tour và trang thuê
      theo giờ. Thứ tự Tab trong tấm menu: nút đóng, Routes, Day trips, sáu ngôn ngữ, bộ chọn sáng/tối, nút chat, rồi quay
      lại nút đóng.
    ac: [AC3]
  31:
    name: Cột "Popular day trips"
    type: list
    content: >-
      Cột 3 của footer (Q1), cùng kiểu với cột "Popular routes" [16]: nhãn eyebrow "Popular day trips" (13px 700 viết hoa, .08em,
      màu ink), rồi tối đa 5 link 15px màu ink-muted, rê chuột thì ink, cách nhau space-2. Chữ link là tên tour ở ngôn
      ngữ trang (seo có thể đổi, ở mục SEO), trỏ trang tour, theo thứ tự của admin. Tên dài xuống tối đa hai dòng
      (text-wrap balance) vì cột chỉ rộng khoảng 195px ở 1440px.
    states:
      không có tour hiện ở ngôn ngữ trang: Không hiện cả cột, kể cả nhãn; ô lưới giữ chỗ trống (AC2, AC3).
      hơn 5 tour: Chỉ 5 tour đầu theo thứ tự của admin.
      đổi thứ tự hay ẩn tour ở admin: Cột theo trong 30 giây (AC3).
    a11y: >-
      Cột là thẻ nav có aria-label "Popular day trips", nhãn nhìn thấy cùng chữ và aria-hidden như [16], để outline của trang
      không đổi. Dưới 900px mỗi link cao tối thiểu 44px (NFR25 của PCAR-52).
    ac: [AC2, AC3]
```

### USR-TRIP01 · Danh sách tour

Trang cho khách xem mọi tour cùng giá, như danh sách tuyến: mỗi tour một thẻ ảnh dọc, bo góc lớn, chữ trắng trên lớp tối dần ở mép dưới ảnh. Thẻ hiện giá của cả xe 4 chỗ và 7 chỗ. Trang không có bộ lọc hay phân trang. Khác danh sách tuyến: thẻ không có nhãn kính "Airport pickup", và dưới lưới có một link sang trang thuê xe theo giờ.

```text
USR-TRIP01 · Danh sách tour · desktop 1440 px
+----------------------------------------------------------------------------------------------+
| +------------------------------------------------------------------------------------------+ |
| | [1] Lantern Drivers    Routes  Day trips (đang xem)     (moon)  (EN v)  (Chat with us)   | |
| +------------------------------------------------------------------------------------------+ |
|                                                                                              |
| [2] -- DAY TRIPS                                                                             |
| [3] Private day trips in Central Vietnam                                                     |
| [4] Giá cố định cho cả xe, xe 4 chỗ và 7 chỗ. Chọn một tour để xem lịch trình và giá gồm gì. |
|                                                                                              |
| [5] Lưới thẻ tour, 3 cột, theo thứ tự của admin (hình thẻ: xem hình thẻ tour)                |
| +--------------------------+  +--------------------------+  +--------------------------+     |
| | (ảnh)                    |  | (ảnh)                    |  | (ảnh)                    |     |
| |                          |  |                          |  |                          |     |
| |                          |  |                          |  |                          |     |
| | Hue City Tour - 3 Sites  |  | Hue - DMZ - Hue          |  | My Son Sanctuary         |     |
| | Từ Huế · ≈ 8 giờ         |  | Từ Huế · ≈ 10 giờ        |  | Từ Hội An · ≈ 6 giờ      |     |
| | 4 chỗ        7 chỗ       |  | 4 chỗ        7 chỗ       |  | 4 chỗ        7 chỗ       |     |
| +--------------------------+  +--------------------------+  +--------------------------+     |
|                                                                                              |
| [11] Thuê xe theo giờ, tự chọn nơi đi                                                    >   |
|                                                                                              |
| +------------------------------------------------------------------------------------------+ |
| | [13] Dải kêu gọi: "Can't find your day trip?"    (WhatsApp) (KakaoTalk) (LINE) ...       | |
| +------------------------------------------------------------------------------------------+ |
|                                                                                              |
| [14] Footer (USR-HOME01.14 đến .21), có cột POPULAR ROUTES và POPULAR DAY TRIPS              |
+----------------------------------------------------------------------------------------------+
```

```text
USR-TRIP01 · Danh sách tour · thẻ tour
+------------------------------------------------------------------------------------------+
| [6] Thẻ tour: cả thẻ là một link tới trang tour                                          |
| +--------------------------------------+  Lớp tối dần ở mép dưới ảnh, chữ trắng          |
| | [7] Ảnh bìa, tỷ lệ 4:5               |  Không có nhãn kính ở góc trên trái             |
| |                                      |  Loại xe không có giá thì không hiện            |
| |                                      |                                                 |
| |                                      |                                                 |
| | [8] Huế City Tour - 3 Điểm           |  Tên tour: H2 ở đây                             |
| | [9] Từ Huế · ≈ 8 giờ                 |                                                 |
| | [10] 4 chỗ         7 chỗ             |                                                 |
| |      700.000       800.000           |                                                 |
| |      VND           VND               |                                                 |
| |      (~$27)        (~$31)            |                                                 |
| +--------------------------------------+                                                 |
+------------------------------------------------------------------------------------------+
```

```text
USR-TRIP01 · Danh sách tour · mobile 390 px
+--------------------------------------+
| [1] Header: Lantern Drivers (EN) (=) |
| [2] -- DAY TRIPS                     |
| [3] Private day trips in Central     |
|     Vietnam                          |
| [4] Mô tả                            |
| [5] Lưới thẻ: 1 cột                  |
| +----------------------------------+ |
| | (ảnh)                            | |
| | [6] Thẻ tour: xem hình thẻ       | |
| | [8] Huế City Tour - 3 Điểm       | |
| | [9] Từ Huế · ≈ 8 giờ             | |
| | [10] 4 chỗ   7 chỗ               | |
| +----------------------------------+ |
| +----------------------------------+ |
| | (ảnh)                            | |
| | Huế - DMZ - Huế                  | |
| | 4 chỗ   7 chỗ                    | |
| +----------------------------------+ |
|     ...                              |
| [11] Thuê xe theo giờ            >   |
| [13] Dải kêu gọi + nút liên hệ       |
| [14] Footer                          |
+--------------------------------------+
```

```text
USR-TRIP01 · Danh sách tour · desktop 1440 px, chưa có tour
+----------------------------------------------------------------------------------------------+
| +------------------------------------------------------------------------------------------+ |
| | Lantern Drivers        Routes  Day trips (đang xem)     (moon)  (EN v)  (Chat with us)   | |
| +------------------------------------------------------------------------------------------+ |
|                                                                                              |
| -- DAY TRIPS                                                                                 |
| Private day trips in Central Vietnam                                                         |
| Mô tả                                                                                        |
|                                                                                              |
| +------------------------------------------------------------------------------------------+ |
| | [12] (icon tuyến)  No day trips yet                                                      | |
| |      Day trips are coming soon. Message us with where you want to go.                    | |
| |      (WhatsApp) (KakaoTalk) (LINE) (Zalo) (Messenger) (Call)                             | |
| +------------------------------------------------------------------------------------------+ |
|                                                                                              |
| Footer, không có cột POPULAR DAY TRIPS                                                       |
+----------------------------------------------------------------------------------------------+
```

```yaml
screen: USR-TRIP01
route: /{locale}/day-trips
blocks:
  1:
    name: Thanh trên (header)
    type: header
    content: >-
      Như USR-ROUT01.1: nền surface đặc, viền line, bóng shadow-sm thay kính. Menu chính USR-HOME01.3 có "Day trips" là mục
      đang xem.
    behavior: >-
      Bộ chọn ngôn ngữ đưa tới /{locale}/day-trips của ngôn ngữ đã chọn, vì danh sách tour có ở cả 6 ngôn ngữ (AC2 nói khi
      ngôn ngữ đó chưa có tour).
    ac: [AC3]
  2:
    name: Nhãn "Day trips"
    type: text
    content: Như USR-ROUT01.2, với chữ "Day trips" (vi "Tour trong ngày").
  3:
    name: Tiêu đề "Private day trips in Central Vietnam"
    type: heading
    content: >-
      H1 duy nhất của trang, kiểu và cụm nhấn như USR-ROUT01.3: cụm "Central Vietnam" màu blue-bright với gạch chân cong
      accent. Vi: "Tour riêng trong ngày ở miền Trung Việt Nam".
    ac: [AC1, AC13]
  4:
    name: Đoạn mô tả
    type: text
    content: >-
      "Fixed price per car, in 4-seat and 7-seat cars. Choose a day trip to see its itinerary and what the price includes."
      Kiểu lead (18px/29px), màu ink-muted, rộng tối đa 560px, cách H1 space-4.
    ac: [AC13]
  5:
    name: Lưới thẻ tour
    type: list
    content: >-
      Như USR-ROUT01.5: thẻ ul, mỗi tour một li chứa [6]; từ 900px 3 cột cách space-6, 600px đến 899px 2 cột, dưới 600px 1
      cột xếp dọc. Theo thứ tự bạn đặt trong admin; không bộ lọc, không phân trang. Một hay hai tour thì thẻ giữ cỡ của
      lưới 3 cột và căn trái.
    states:
      api không trả lời: Dữ liệu cuối cùng web lấy được (quyết định "Khi api lỗi" của SPEC).
      chưa từng lấy được dữ liệu nào: Như [12]; sa chốt trong plan.
    a11y: Danh sách ul có tên truy cập là H1 (aria-labelledby).
    ac: [AC1]
  6:
    name: Thẻ tour
    type: card
    content: >-
      Dùng lại thẻ USR-ROUT01.6 (ld-route-card): ảnh 4:5, bo radius-xl, nền ld-photo khi chưa có ảnh bìa, chữ trắng xếp từ
      dưới lên trên lớp photo-shade, cả thẻ là một link phủ bằng pseudo-element, một tab stop. Tên tour là H2.
    behavior: >-
      Bấm thẻ mở USR-TRIP02 của tour, theo slug của ngôn ngữ trang (AC1). Rê chuột, focus và giảm chuyển động như
      USR-ROUT01.6.
    ac: [AC1]
  7:
    name: Ảnh bìa
    type: image
    content: >-
      Như USR-ROUT01.7: ảnh bìa của tour, object-fit cover, có width và height để CLS 0, phủ lớp tối dần photo-shade ở mép
      dưới. Tour chưa có ảnh bìa thì ld-photo (dải màu), aria-hidden. Ảnh của hai thẻ đầu tải ngay, các thẻ sau lazy.
    a11y: alt rỗng, vì link của thẻ đã có tên tour.
    ac: [AC1]
  8:
    name: Tên tour
    type: heading
    content: >-
      Tên tour của bản dịch ở ngôn ngữ trang, cỡ card-title (18px/24px, 800), màu on-blue, text-wrap balance, tối đa hai
      dòng rồi dấu ba chấm; là link của thẻ.
    ac: [AC1]
  9:
    name: Xuất phát và thời lượng
    type: text
    content: >-
      "From Hue · ≈ 8 hours" (vi "Từ Huế · ≈ 8 giờ"): thành phố xuất phát là tên của Địa điểm ở ngôn ngữ trang, rồi thời
      lượng theo giờ và phút, như "≈ 2 giờ 30 phút". Kiểu caption (13px/18px), màu on-blue, cách [8] space-1. Số và đơn vị
      viết theo ngôn ngữ trang.
    ac: [AC1]
  10:
    name: Giá theo loại xe
    type: list
    content: >-
      Như USR-ROUT01.11: hai cột đều nhau trên một vạch mảnh on-blue 30%; mỗi cột có nhãn loại xe "4 seats", giá VND 16px/22px
      700 và giá USD "~$27" 13px/18px, cả ba màu on-blue; số và tiền viết theo quy ước của ngôn ngữ trang.
    states:
      loại xe không có giá: Không có cột đó, không có dòng trống, "0 VND" hay "Liên hệ"; chỉ một loại thì cột đó nằm bên trái.
      chưa có tỷ giá: Không có dòng USD.
    a11y: Danh sách mô tả dl như USR-ROUT01.11; giá USD có aria-label "about 27 US dollars".
    ac: [AC1]
  11:
    name: Link "Thuê xe theo giờ"
    type: link
    content: >-
      Link dạng thẻ ngang như USR-ROUT02.17 (return-trip-link): nền surface, viền line, bo radius-lg, padding space-4 space-5,
      cách lưới space-12. Eyebrow "Hourly car hire" 13px 700, dòng "Hire a car with a driver and choose where to go" 18px
      700 ink, mũi tên phải 20px blue-text ở cuối; rê chuột viền blue-text. Chữ do seo chốt.
    behavior: Mở USR-TRIP03 của cùng ngôn ngữ.
    states:
      chưa có gói thuê theo giờ nào: Không có link, không có khoảng trống (AC1, AC2).
      chưa có tour hiện mà đã có gói: Link vẫn hiện, dưới [12], để khách vào danh sách tour trống vẫn tới được bảng giá thuê theo giờ (Q6; bạn đồng ý ngày 2026-12-19; AC2).
    ac: [AC1, AC2]
  12:
    name: Trạng thái chưa có tour
    type: empty
    content: >-
      Như USR-ROUT01.12, thay [5]: icon tuyến (route) 24px trong vòng tròn 56px nền blue-tint; H2 "No day trips yet"; mô tả
      "Day trips are coming soon. Message us with where you want to go."; rồi các nút liên hệ đã có, ld-chat cỡ md. Trang
      trả 200.
    behavior: >-
      Mỗi nút mở kênh theo cấu hình như ở footer, không có tin soạn sẵn, và gửi generate_lead với lead_location riêng (sa
      đặt tên). Cờ noindex, follow, sitemap và hreflang của trang trống do mục SEO của SPEC.
    states:
      không có kênh liên hệ nào: Chỉ có chữ, không có ul rỗng.
    ac: [AC2]
  13:
    name: Dải kêu gọi
    type: banner
    content: >-
      Như USR-ROUT01.13 với chữ "Can't find your day trip?" và "Message us with where you want to go."; nút mở kênh như
      footer, không tin soạn sẵn, gửi generate_lead với lead_location riêng của dải. Không do AC nào đòi: giữ cho khách không
      thấy tour mình cần vẫn nhắn được ngay; nếu bỏ, xóa khối khỏi file này và không AC nào đổi.
    states:
      không có kênh liên hệ nào: Không hiện dải.
      chưa có tour hiện: Không hiện dải, vì [12] đã có các nút liên hệ.
  14:
    name: Footer
    type: footer
    content: >-
      Như USR-HOME01.14 đến .21, cộng cột "Popular routes" USR-HOME01.16 và cột "Popular day trips" USR-HOME01.31 khi có dữ
      liệu ở ngôn ngữ trang.
    states:
      không có tour hiện ở ngôn ngữ trang: Footer không có cột "Popular day trips" (AC2).
    ac: [AC2, AC3]
```

### USR-TRIP02 · Trang tour

Trang đích của một tour, mobile-first, như trang tuyến: ảnh bìa tràn ngang ở đầu; tấm nội dung đè lên mép dưới ảnh có tên tour, giá "từ", thời lượng, nơi đón và chip loại xe. Dưới đó theo thứ tự: giới thiệu, lịch trình theo giờ, giá và form WhatsApp, giá gồm và không gồm, các tour khác cùng thành phố, dải kêu gọi. Mọi khối đều có trong HTML của server, không cần JS (AC5, AC21).

Khác trang tuyến: lịch trình theo giờ thay cho điểm dừng; khối giá có form WhatsApp (ô Ngày, Số khách, Loại xe) thay cho hàng nút liên hệ cạnh giá, và trang không có các khối "Đón sân bay", "Chiều ngược lại" và "Tuyến khác cùng điểm đi". Thay cho khối cuối đó là khối [26] "More day trips from {city}": tối đa 3 tour khác cùng thành phố xuất phát, để các tour link tới nhau (Q7 của seo; bạn đồng ý ngày 2026-12-19, AC21). Các nút liên hệ đã có vẫn có: thanh cố định [25] dưới 900px, dải kêu gọi [23], và nút "Chat with us" của header.

Trang không có chữ trên ảnh bìa, nên không phụ thuộc ảnh sáng hay tối. Ảnh bìa là LCP (AC10). Chuyển động trang trí chỉ có xe chạy dọc lịch trình, và tắt khi máy bật giảm chuyển động. Khối nào dữ liệu không có thì không hiện, không để khoảng trống: loại xe không có giá, giá gồm hay không gồm trống, tour khác cùng thành phố. Khối [8] là ngoại lệ: luôn hiện, vì web tự dựng câu tóm tắt ở đầu khối.

Số khối [26] là số kế tiếp của file, và khối đứng giữa [22] và [23] ở các khung: [23], [24] và [25] giữ số, vì file này, SPEC và USR-TRIP03 ghi chúng bằng số đó.

```text
USR-TRIP02 · Trang tour · desktop 1440 px, đầu trang
+----------------------------------------------------------------------------------------------+
| +------------------------------------------------------------------------------------------+ |
| | [1] Header kính: Lantern Drivers   Routes  Day trips (đang xem)   (moon) (EN v) (Chat)   | |
| +------------------------------------------------------------------------------------------+ |
|                                                                                              |
| [2] Ảnh bìa của tour, tràn ngang, cao 460 px                                                 |
|                                                                                              |
|                                                                                              |
| +----------------------------------------------------------------------------------+         |
| | [3] < All day trips                                                              |         |
| | [4] Huế City Tour - 3 Điểm                              [5] từ                   |         |
| | [6] ≈ 8 giờ · Đón tại khách sạn ở Huế                       700.000 VND (~$27)   |         |
| | [7] (4 chỗ) (7 chỗ)                                                              |         |
| +----------------------------------------------------------------------------------+         |
|                                                                                              |
| [8] Câu tóm tắt web tự dựng, luôn có: "Tour riêng trong ngày từ Huế: ≈ 8 giờ, gồm Đại Nội,   |
|     chùa Thiên Mụ và lăng Khải Định. Giá cố định từ 700.000 VND (~$27) cho cả xe, chọn xe 4  |
|     chỗ hoặc 7 chỗ." Rồi đến đoạn giới thiệu bạn soạn ở admin, khi có                        |
+----------------------------------------------------------------------------------------------+
```

```text
USR-TRIP02 · Trang tour · desktop 1440 px, nội dung
+----------------------------------------------------------------------------------------------+
| [9] ITINERARY                                                                                |
| o  08:00 · Đón tại khách sạn                         [11] dòng chữ tự do, không ảnh          |
| :                                                                                            |
| o  08:30                                                                                     |
| :  [10] [img] Đại Nội                                dòng Địa điểm có ảnh                    |
| :             mô tả ngắn của địa điểm, ở ngôn ngữ trang                                      |
| o  12:00 · Ăn trưa                                                                           |
| :  [img] Lăng Tự Đức   (không giờ; ld-photo vì địa điểm chưa có ảnh)                         |
| o  16:00 · Về khách sạn                                                                      |
|                                                                                              |
| [12] PRICES                                                                                  |
| +----------------------------------+    +----------------------------------------------+     |
| | [13] 4 chỗ                       |    | [15] Book this day trip                      |     |
| | 700.000 VND                      |    | [16] Ngày (không bắt buộc)  [dd/mm/yyyy]     |     |
| | (~$27)                           |    | [17] Lỗi: ngày đã qua                        |     |
| | Hợp cho tối đa 3 khách           |    | [18] Số khách                    (-) 2 (+)   |     |
| +----------------------------------+    | [19] Loại xe          (o 4 chỗ)  ( ) 7 chỗ   |     |
| | [14] 7 chỗ                       |    |                                              |     |
| | 800.000 VND (~$31)               |    | [20] (     Message on WhatsApp     )         |     |
| | Hợp cho tối đa 6 khách           |    +----------------------------------------------+     |
| +----------------------------------+                                                         |
| Price per car, not per person.                                                               |
| The price covers the car and driver;                                                         |
| entrance tickets and a tour guide                                                            |
| are not included.                                                                            |
|                                                                                              |
| [21] Giá đã gồm                               [22] Giá chưa gồm                              |
| v Xe riêng và tài xế                          x Vé tham quan                                 |
| v Xăng, phí cầu đường                         x Hướng dẫn viên                               |
|                                                                                              |
| [26] MORE DAY TRIPS FROM HUẾ (H2), tối đa 3 thẻ, tên mỗi thẻ là H3                           |
| +--------------------------+    +--------------------------+    +--------------------------+ |
| | (ảnh, lazy)              |    | (ảnh, lazy)              |    | (ảnh, lazy)              | |
| |                          |    |                          |    |                          | |
| | Huế City Tour - 4 Điểm   |    | Huế City Tour - 5 Điểm   |    | Tour DMZ từ Huế          | |
| | Từ Huế · ≈ 8 giờ         |    | Từ Huế · ≈ 8 giờ         |    | Từ Huế · ≈ 10 giờ        | |
| | 4 chỗ        7 chỗ       |    | 4 chỗ        7 chỗ       |    | 4 chỗ        7 chỗ       | |
| | 850.000      950.000     |    | 1.000.000    1.100.000   |    | 1.750.000    1.950.000   | |
| | VND          VND         |    | VND          VND         |    | VND          VND         | |
| +--------------------------+    +--------------------------+    +--------------------------+ |
|                                                                                              |
| +------------------------------------------------------------------------------------------+ |
| | [23] Dải kêu gọi, màu thương hiệu:   (WhatsApp) (KakaoTalk) (LINE) ...                   | |
| +------------------------------------------------------------------------------------------+ |
| [24] Footer                                                                                  |
+----------------------------------------------------------------------------------------------+
```

```text
USR-TRIP02 · Trang tour · mobile 390 px, màn hình đầu
+--------------------------------------+
| [1] Header kính: (EN) (chat) (=)     |
|                                      |
| [2] Ảnh bìa, tràn ngang, cao 300     |
|                                      |
| +----------------------------------+ |
| | [3] < All day trips              | |
| | [4] Huế City Tour   [5] từ       | |
| |     - 3 Điểm        700.000 VND  | |
| |                     (~$27)       | |
| | [6] ≈ 8 giờ                      | |
| |     Đón tại khách sạn ở Huế      | |
| | [7] (4 chỗ)(7 chỗ)               | |
| +----------------------------------+ |
| [25] (WhatsApp)(KakaoTalk)(LINE) ->  |
+--------------------------------------+
```

```text
USR-TRIP02 · Trang tour · mobile 390 px, nội dung
+--------------------------------------+
| [8] Câu tóm tắt web tự dựng, luôn    |
|     có, rồi đoạn giới thiệu (khi có) |
| [9] ITINERARY                        |
| o 08:00 · Đón tại khách sạn          |
| :                                    |
| o 08:30                              |
| : [10] [img] Đại Nội                 |
| :            mô tả ngắn              |
| o 12:00 · [11] Ăn trưa               |
| : [img] Lăng Tự Đức                  |
| o 16:00 · Về khách sạn               |
| [12] PRICES                          |
| [13] 4 chỗ  700.000 VND (~$27)       |
|      Hợp cho tối đa 3 khách          |
| [14] 7 chỗ  800.000 VND (~$31)       |
|      Hợp cho tối đa 6 khách          |
|      Price per car, not per person.  |
|      The price covers the car and    |
|      driver; entrance tickets and a  |
|      tour guide are not included.    |
| [15] Book this day trip              |
| [16] Ngày [dd/mm/yyyy____]           |
| [17] Lỗi: ngày đã qua                |
| [18] Số khách            (-) 2 (+)   |
| [19] Loại xe (o 4 chỗ) ( ) 7 chỗ     |
| [20] (    Message on WhatsApp   )    |
| [21] Giá đã gồm                      |
|      v Xe riêng và tài xế            |
| [22] Giá chưa gồm                    |
|      x Vé tham quan                  |
| [26] MORE DAY TRIPS  (vuốt ngang)    |
|      [thẻ][thẻ] ->  (tên thẻ là H3)  |
| [23] Dải kêu gọi + nút liên hệ       |
| [24] Footer, chừa chỗ cho thanh đáy  |
+--------------------------------------+
```

```yaml
screen: USR-TRIP02
route: /{locale}/day-trips/{slug}
blocks:
  1:
    name: Thanh trên (header)
    type: header
    content: >-
      Như USR-ROUT02.1: ld-header kính đè lên ảnh bìa [2], menu chính có "Day trips" là mục đang xem, và dưới 900px nút "Open
      menu".
    behavior: >-
      Bộ chọn ngôn ngữ đưa tới trang của cùng tour ở ngôn ngữ đã chọn, theo slug của ngôn ngữ đó; ngôn ngữ chưa có bản dịch
      Đã đăng thì đưa tới /{locale}/day-trips thay cho trang 404 (AC8). Mỗi dòng của danh sách là thẻ a có hreflang, với href
      đã tính sẵn ở server.
    a11y: Như USR-ROUT02.1; khi máy bật giảm độ trong suốt hay là máy yếu, kính thành nền surface đặc (ld-solid).
    ac: [AC3, AC8]
  2:
    name: Ảnh bìa
    type: image
    content: >-
      Như USR-ROUT02.2: ảnh tràn ngang, cao 300px dưới 600px, 380px từ 600px, 460px từ 900px; object-fit cover, kích thước cố
      định để CLS 0. Phần dưới ảnh bị [3] đến [7] che: dưới 900px bởi tấm nội dung đè 24px, từ 900px bởi thẻ nổi đè 64px.
      Tour chưa có ảnh bìa thì ld-photo.
    behavior: >-
      Là LCP của trang: img nằm trong HTML của server, fetchpriority="high", không lazy, srcset theo bề ngang; không cần JS.
      Trang này vào các trang đo của CI (AC10).
    a11y: >-
      alt là tên tour (đề xuất; seo có thể đề xuất chữ khác ở mục SEO). Ảnh giữ chỗ ld-photo thì aria-hidden.
    ac: [AC4, AC10]
  3:
    name: Link "All day trips"
    type: link
    content: >-
      Như USR-ROUT02.3: icon mũi tên trái 16px và chữ "All day trips" 14px/22px 600 màu blue-text, đầu tấm nội dung; vùng
      bấm cao 44px.
    behavior: Về USR-TRIP01 của cùng ngôn ngữ.
    ac: [AC4]
  4:
    name: Tên tour
    type: heading
    content: >-
      H1 duy nhất của trang: tên tour của bản dịch ở ngôn ngữ trang. Kiểu như USR-ROUT02.4: h2 (32px/38px 800; dưới 600px
      h2-sm 26px/32px), màu ink, text-wrap balance. Trên điện thoại chip giá [5] đứng cạnh tên khi đủ chỗ, không thì xuống
      dòng dưới tên.
    ac: [AC4]
  5:
    name: Giá "từ"
    type: text
    content: >-
      Như USR-ROUT02.5: giá thấp nhất trong các loại xe có giá, kèm USD; dưới 900px là chip blue-tint, từ 900px là khối căn
      phải ở thẻ nổi.
    states:
      chưa có tỷ giá: Chỉ có giá VND, không có USD.
      tour chỉ có một giá: Vẫn ghi "từ", với giá đó.
    ac: [AC4]
  6:
    name: Thời lượng và nơi đón
    type: text
    content: >-
      Hai mục cạnh nhau, cách space-4, xuống dòng khi không đủ chỗ: icon đồng hồ 16px và thời lượng "≈ 8 hours" (vi "≈ 8
      giờ", hay "≈ 4 giờ 30 phút"), rồi icon ghim 16px và "Hotel pickup in Hue" (vi "Đón tại khách sạn ở Huế"). Câu về nơi
      đón là chuỗi giao diện cố định, với tên của thành phố xuất phát (một Địa điểm) ở ngôn ngữ trang; admin không có ô
      nhập nơi đón. Kiểu body-sm (14px/22px) 600, màu ink-muted, cách [4] space-2.
    ac: [AC4]
  7:
    name: Chip loại xe
    type: list
    content: >-
      ld-chip cao 34px, không bấm được: "4 seats", "7 seats", chỉ loại xe có giá. Cách nhau space-2, cách [6] space-3.
    ac: [AC4]
  8:
    name: Câu tóm tắt và giới thiệu
    type: text
    content: >-
      Khối đầu tiên dưới phần tên tour, cách [7] space-6, rộng tối đa 68ch, luôn hiện. Đứng đầu là câu tóm tắt web tự dựng: một
      thẻ p kiểu lead (18px/29px) màu ink, như USR-ROUT02.8. Chữ của câu là dòng "Câu tóm tắt đầu trang" ở bảng chuỗi cố định
      USR-TRIP02 trong mục SEO của SPEC; admin không có ô nhập cho câu này. Ví dụ ở vi: "Tour riêng trong ngày từ Huế: ≈ 8
      giờ, gồm Đại Nội, chùa Thiên Mụ và lăng Khải Định. Giá cố định từ 700.000 VND (~$27) cho cả xe, chọn xe 4 chỗ hoặc 7 chỗ."
      Sau câu, cách space-4, là đoạn giới thiệu bạn soạn ở admin: body 16px/26px màu ink, nhiều đoạn thì mỗi đoạn một thẻ p
      cách space-4. Khối không nằm trong màn hình đầu trên điện thoại.
    behavior: >-
      Web điền câu từ thành phố xuất phát, thời lượng, tên của tối đa 4 dòng Địa điểm đầu của lịch trình, giá "từ" và các loại
      xe có giá; thời lượng và giá viết theo cùng bộ định dạng với [6] và [5]. Câu và đoạn giới thiệu đều có trong HTML của
      server, không cần JS.
    states:
      đoạn giới thiệu trống: Khối vẫn hiện, chỉ có câu tóm tắt.
      tour không có dòng Địa điểm nào: Câu bỏ cụm "gồm …" (vi), "including …" (en).
      chỉ một loại xe có giá: Câu chỉ nêu loại đó, như "chọn xe 4 chỗ".
      chưa có tỷ giá: Câu chỉ có giá VND, không có USD trong ngoặc.
    a11y: Câu là thẻ p thường, không phải tiêu đề, và không ẩn khỏi mắt.
    ac: [AC5]
  9:
    name: Lịch trình
    type: section
    content: >-
      Section có H2 "Itinerary" (h2-sm) và aria-labelledby, cách khối trên space-12. Một ol theo các dòng bạn đặt ở admin, dọc
      theo đường nét đứt bên trái như USR-ROUT02.16 (ld-timeline: nét 2px dash 2 8 màu blue-text, chấm 12px). Mỗi dòng là
      [10] hay [11]; dòng có giờ thì giờ hiện ở đầu dòng bằng 15px/20px 700 màu blue-text, số cùng độ rộng (tabular). Icon xe
      24px ở đầu nét, chạy dọc nét theo cuộn bằng CSS thuần (animation-timeline: view(), chỉ transform), đứng yên khi trình
      duyệt không có hay máy bật giảm chuyển động. Không có mốc "điểm đi" hay "điểm đến" riêng: giờ đón và giờ về là các dòng
      chữ tự do bạn nhập.
    states:
      tour chưa có dòng lịch trình nào: Không có khối.
    a11y: ol có thứ tự; xe và nét đứt aria-hidden; giờ nằm trong chữ của dòng để trình đọc màn hình đọc "08:30" trước tên.
    ac: [AC5]
  10:
    name: Dòng lịch trình là Địa điểm
    type: list item
    content: >-
      Chấm 12px đặc màu blue. Giờ (nếu có) trên một dòng riêng, rồi một hàng: ảnh vuông 96px (72px dưới 600px) bo radius-md, tên
      H3 (card-title 18px 700, màu ink) và mô tả ngắn body ink-muted, đều là của Địa điểm ở ngôn ngữ trang. Địa điểm chưa có
      ảnh thì ld-photo vuông cùng cỡ, aria-hidden. Mô tả trống thì chỉ có tên. Như dòng điểm dừng của USR-ROUT02.16.
    behavior: >-
      Không là link: Địa điểm không có trang riêng. Bạn sửa tên địa điểm ở admin thì trang hiện tên mới trong 30 giây (AC17).
    a11y: Ảnh có alt rỗng vì tên đứng ngay cạnh; seo có thể đề xuất chữ khác ở mục SEO.
    ac: [AC5, AC17]
  11:
    name: Dòng lịch trình chữ tự do
    type: list item
    content: >-
      Chấm 12px rỗng, viền 2px blue-text (như mốc đầu của USR-ROUT02.16), không ảnh, không tiêu đề. Một dòng: giờ (nếu có) 15px/20px
      700 blue-text, dấu "·", rồi chữ bạn nhập ở ngôn ngữ trang, body 16px/26px 600 màu ink, xuống dòng được. Như "12:00 · Ăn
      trưa".
    a11y: Là thẻ p trong li, không phải tiêu đề.
    ac: [AC5]
  12:
    name: Khối giá
    type: section
    content: >-
      Section có H2 "Prices" (h2-sm) và aria-labelledby, cách khối trên space-12 (space-20 từ 900px). Từ 900px hai cột: bên trái
      các thẻ giá [13], [14] và ghi chú giá (body-sm, ink-muted, một thẻ p, cách thẻ space-3); bên phải form [15], hai cột cách
      space-8, cột trái rộng tối đa 380px nên ghi chú xuống dòng. Dưới 900px xếp dọc: thẻ giá, ghi chú, rồi form. Form không
      dính khi cuộn (position: sticky tốn chỗ ở màn hình thấp và thêm việc cho check độ mượt, AC10).
      Ghi chú giá là chuỗi cố định, chữ ở dòng "Ghi chú giá" của bảng chuỗi USR-TRIP02 trong mục SEO của SPEC, ở 6 ngôn ngữ. Ở
      en: "Price per car, not per person. The price covers the car and driver; entrance tickets and a tour guide are not
      included." Ở vi: "Giá tính theo xe, không tính theo người. Giá gồm xe và tài xế; vé tham quan và hướng dẫn viên không
      gồm."
    a11y: Ghi chú là thẻ p thường, không ẩn khỏi mắt; không dùng tooltip hay "i" để giấu nó.
    ac: [AC4, AC6]
  13:
    name: Thẻ giá xe 4 chỗ
    type: card
    content: >-
      Như USR-ROUT02.10: nền surface, viền line, bo radius-lg, padding space-5; icon xe 20px blue-text và "4 seats"; giá VND
      kiểu h2-sm (26px/32px 800); USD "~$27" 16px/26px 600 ink-muted; vạch line, rồi icon người 16px và "Fits up to 3 passengers"
      body-sm. Hai thẻ là hai li của một ul.
    states:
      tour không có giá xe 4 chỗ: Không hiện thẻ này.
      chưa có tỷ giá: Không có dòng USD.
    a11y: Giá USD có aria-label "about 27 US dollars".
    ac: [AC4]
  14:
    name: Thẻ giá xe 7 chỗ
    type: card
    content: Như [13], với "7 seats" và "Fits up to 6 passengers".
    states:
      tour không có giá xe 7 chỗ: Không hiện thẻ này.
    ac: [AC4]
  15:
    name: Form WhatsApp
    type: form
    content: >-
      Thẻ nền surface, viền line, bo radius-lg, padding space-5 (ld-booking). H3 "Book this day trip" (card-title 18px 700) rồi
      các ô [16] đến [19] xếp một cột, cách nhau space-4, và nút [20] rộng hết thẻ, cách space-5. Không ô nào bắt buộc. Thẻ form
      có aria-labelledby trỏ tới H3, không phải role="search".
    behavior: >-
      Gửi form thì mở tab mới tới https://wa.me/<số của cấu hình>?text=<tin đã mã hóa URL> theo mẫu của SPEC (AC6): lời chào, tên
      tour, ngày, số khách, loại xe, và dòng tóm tắt tiếng Anh ở mọi trang trừ /en. Chữ khách chọn chỉ đi vào tham số text, không
      vào GA4, Google Ads hay log.
    states:
      không có số WhatsApp hợp lệ trong cấu hình: >-
        Không render cả form; ở desktop khối giá chỉ có các thẻ giá. Trang vẫn có các nút liên hệ đã có: thanh cố định [25],
        dải kêu gọi [23] và nút của header (AC7).
      tour chỉ có giá một loại xe: Ô [19] chỉ có loại xe đó.
    a11y: >-
      Mỗi ô có nhãn nhìn thấy gắn bằng label hay legend. Thứ tự Tab: [16], [18], [19], [20]. Trên Chromium, Firefox và WebKit
      (AC13).
    ac: [AC6, AC7, AC13]
  16:
    name: Ô Ngày
    type: input
    content: >-
      Nhãn "Date (optional)" (vi "Ngày (không bắt buộc)") và input type="date" gốc, cao control-md (46px), bo radius-md, nền
      surface, viền line, chữ ink 15px/20px; không có icon tự vẽ. Cách hiện ngày là của trình duyệt, như ô Thời gian đón của
      USR-HOME01.26. Trống khi trang tải.
    behavior: >-
      Lúc hydrate, client đặt min bằng hôm nay theo giờ Việt Nam (Asia/Ho_Chi_Minh), không theo giờ của máy khách. Để trống được:
      WhatsApp vẫn mở, dòng Ngày của tin để trống và dòng tóm tắt bỏ phần ngày (AC7). Ngày viết vào tin theo quy ước của ngôn
      ngữ trang.
    validation: >-
      Khách nhập tay một ngày đã qua rồi bấm [20]: hiện [17], ô có aria-invalid="true", focus về ô, WhatsApp không mở và không gửi
      sự kiện (AC7). Đổi sang ngày hợp lệ thì [17] ẩn.
    a11y: Nhãn gắn bằng label; khi lỗi, aria-describedby trỏ tới [17]. autocomplete="off".
    ac: [AC7, AC13]
  17:
    name: Lỗi của ô Ngày
    type: text
    content: >-
      "This date has passed. Choose today or a later date (Vietnam time)." Hàng riêng ngay dưới [16]: icon dấu chấm than 16px màu
      accent-text, chữ 13px/18px 600 màu ink; ô [16] có viền 2px accent-text. Có icon và chữ, không chỉ màu. Không chiếm chỗ khi
      không có lỗi.
    a11y: role="alert", để trình đọc màn hình đọc ngay khi lỗi hiện.
    ac: [AC7]
  18:
    name: Ô Số khách
    type: stepper
    content: >-
      Một hàng cao tối thiểu control-lg: nhãn "Passengers" bên trái, bộ tăng giảm bên phải: nút "−" tròn 32px, số 15px/20px 600
      (input type="number", min 1, max 20, bỏ mũi tên gốc), nút "+" tròn 32px. Như USR-HOME01.28 nhưng trên nền surface đặc nên nút
      tròn có nền bg-alt và viền line, không dùng liquid-sheen (ld-stepper bản đặc). Mặc định 2.
    behavior: >-
      Bấm "−" hay "+" đổi 1 trong khoảng 1 đến 20; sửa tay được, giá trị ngoài khoảng về 1 hay 20 khi rời ô. "−" tắt ở 1 và "+" tắt
      ở 20 bằng aria-disabled="true", mờ 45%, bấm không làm gì, focus không mất.
    a11y: >-
      Nhóm role="group" có aria-labelledby trỏ tới nhãn; hai nút có aria-label "Fewer passengers" và "More passengers",
      aria-controls trỏ tới input; vùng bấm nới ra 44px.
    ac: [AC7, AC13]
  19:
    name: Ô Loại xe
    type: radio group
    content: >-
      fieldset có legend "Car" (vi "Loại xe") và các lựa chọn là radio gốc vẽ thành viên thuốc (ld-choice) cao control-md, cách nhau
      space-2, mỗi viên một chữ "4 seats" hay "7 seats": nền surface, viền line; viên được chọn nền blue-tint, viền 2px blue-text,
      chữ blue-strong 600 và icon dấu ✓ 16px ở đầu, nên không chỉ dựa vào màu. Chỉ có các loại xe mà tour có giá; chọn sẵn loại
      đầu tiên, xe 4 chỗ trước xe 7 chỗ. Khi chỉ có một loại, viên đó vẫn hiện, đã chọn.
    behavior: Mũi tên đổi lựa chọn như mọi nhóm radio. Loại xe chọn đi vào tin ở dòng "Loại xe" và dòng tóm tắt.
    a11y: Focus của radio vẽ focus-ring quanh viên thuốc; vùng bấm của mỗi viên cao 46px.
    ac: [AC6, AC7, AC13]
  20:
    name: Nút "Message on WhatsApp"
    type: button
    content: >-
      Nút chính ld-btn--primary cỡ lg, rộng hết thẻ: cao 56px, nền blue, chữ on-blue 15px/20px 600, bóng shadow-blue, icon bong bóng chat
      18px đứng trước chữ, như USR-HOME01.29. Chữ "Message on WhatsApp" (vi "Nhắn WhatsApp").
    behavior: >-
      Gửi form. Khi hợp lệ, mở tab mới tới wa.me bằng window.open ngay trong lần bấm, với noopener, rồi gửi generate_lead với
      lead_source whatsapp và lead_location riêng của form tour (sa đặt tên), không chờ sự kiện và không mang chữ khách chọn. Khi
      [16] không hợp lệ thì không mở và không gửi sự kiện (AC7).
    states:
      hover: Nền blue-hover.
      active: Thu về 0.97.
      focus: focus-ring.
    a11y: Có chữ ẩn khỏi mắt "(opens in a new tab)" sau chữ của nút; vùng bấm hơn 44px.
    ac: [AC6, AC7, AC13]
  21:
    name: Giá đã gồm
    type: list
    content: >-
      Như USR-ROUT02.13: cùng [22] nằm trong một thẻ surface, viền line, bo radius-lg, padding space-6, dưới H2 "What's included"
      (h2-sm), cách khối trên space-12. Từ 600px hai cột ngăn bằng vạch dọc line; dưới 600px xếp dọc. Cột có H3 "Included"; mỗi mục
      một dòng: icon dấu ✓ 18px blue-text (SVG aria-hidden) rồi chữ body, theo thứ tự bạn nhập, mỗi dòng của admin là một mục.
    states:
      giá đã gồm trống: Không có cột này; cột kia vẫn hiện, căn trái.
      cả hai danh sách trống: Không có cả khối, kể cả H2.
    a11y: Mỗi cột là một ul; H3 đứng trước ul; có icon và tiêu đề, không chỉ màu.
    ac: [AC4]
  22:
    name: Giá không gồm
    type: list
    content: Như [21] với H3 "Not included" và icon dấu ✗ 18px màu ink-muted thay dấu ✓.
    states:
      giá không gồm trống: Không có cột này.
    ac: [AC4]
  23:
    name: Dải kêu gọi
    type: banner
    content: >-
      Như USR-ROUT02.19 với chữ "Ready to book? Message us." và mô tả "Tell us the date and the number of passengers.", cách khối trên
      space-16. Nút mở kênh như footer, không tin soạn sẵn, gửi generate_lead với lead_location riêng của dải.
    states:
      không có kênh liên hệ nào: Không hiện dải.
    ac: [AC7]
  24:
    name: Footer
    type: footer
    content: >-
      Như USR-HOME01.14 đến .21, cộng cột "Popular routes" USR-HOME01.16 và "Popular day trips" USR-HOME01.31. Dưới 900px đệm dưới của trang
      bằng chiều cao của [25] cộng safe-area, để thanh cố định không che chữ cuối.
    ac: [AC3]
  25:
    name: Thanh liên hệ cố định
    type: toolbar
    content: >-
      Như USR-ROUT02.21: chỉ dưới 900px, cố định ở đáy, cao 64px cộng safe-area-inset-bottom, nền surface đặc, một hàng nút liên
      hệ đã có cao 44px cuộn ngang được; nút đầu (WhatsApp nếu có) là nút chính. Bấm một nút thì kênh mở ngay, và web gửi
      generate_lead với lead_location riêng của thanh này (sa đặt tên).
    states:
      không có kênh liên hệ nào: Không có thanh, và không có đệm dưới ở [24].
    a11y: Thẻ nav có aria-label "Contact"; scroll-padding-bottom của trang bằng chiều cao thanh (WCAG 2.4.11).
    ac: [AC7, AC13]
  26:
    name: Tour khác cùng thành phố
    type: list
    content: >-
      Section có H2 "More day trips from Hue" (vi "Các tour khác từ Huế"; h2-sm) và aria-labelledby, đứng giữa [22] và [23] (mang
      số 26 vì [23] đến [25] giữ số), cách khối trên space-12. Tên thành phố là tên Địa điểm xuất phát của tour đang xem ở ngôn
      ngữ trang; chữ ở dòng "H2 tour cùng thành phố" của bảng chuỗi USR-TRIP02 trong mục SEO của SPEC, ở 6 ngôn ngữ. Dưới H2 là
      tối đa 3 thẻ USR-TRIP01.6 của các tour khác hiện ở ngôn ngữ trang và có cùng thành phố xuất phát, theo thứ tự của admin,
      bỏ tour đang xem. Thẻ giữ nguyên hình thẻ của danh sách tour (ảnh 4:5, tên, "From Hue · ≈ 8 hours", giá từng loại xe bằng
      VND và USD), khác ở ba chỗ: tên tour là H3, không phải H2 của USR-TRIP01.8, vì thẻ nằm dưới H2 của section này; tên tour
      là chữ link của thẻ; ảnh của cả ba thẻ lazy, với srcset và sizes theo cỡ thẻ, và không thẻ nào có fetchpriority="high"
      (ảnh bìa [2] là ảnh duy nhất có). Từ 900px lưới 3 cột, cách space-6; một hay hai thẻ thì giữ cỡ của lưới 3 cột và căn
      trái. Dưới 900px một hàng vuốt ngang như USR-ROUT02.18: scroll-snap-type x mandatory, mỗi thẻ rộng 78% khung, cách
      space-3, lề đầu và cuối bằng lề trang, thanh cuộn ẩn trên màn hình cảm ứng.
    behavior: >-
      Bấm thẻ mở USR-TRIP02 của tour đó, theo slug của ngôn ngữ trang (AC21). Khối là HTML của server, đọc cùng dữ liệu đã cache
      của danh sách tour như cột "Popular day trips" của footer, không thêm lần gọi api (mục SEO, quyết định "Link ngang giữa
      các tour"); sau bao lâu khối đổi khi bạn sửa tour hay Địa điểm là việc của NFR trong SPEC.
    states:
      không có tour nào khác cùng thành phố xuất phát hiện ở ngôn ngữ trang: >-
        Không có khối, kể cả H2, không để khoảng trống: [23] cách [21] và [22] space-16 như khi chưa có khối. Gặp khi tour là
        tour duy nhất của thành phố ở ngôn ngữ đó, hay các tour kia đang Ẩn hay chưa có bản ở ngôn ngữ trang (AC21).
      chưa có bản nào của danh sách tour: Không có khối, như cột "Popular day trips" của footer.
      loại xe của thẻ không có giá: Như USR-TRIP01.10, thẻ không có cột đó.
      chưa có tỷ giá: Như USR-TRIP01.10, thẻ không có dòng USD.
    a11y: >-
      Section có tên truy cập là H2. Mỗi thẻ là một link phủ bằng pseudo-element, một tab stop, tên truy cập là tên tour (H3),
      như USR-TRIP01.6; nên bàn phím không cần vùng cuộn riêng, và thẻ đang focus tự cuộn vào khung dưới 900px. Hàng vuốt
      ngang là role="group" có aria-label là chữ của H2. Ảnh bìa của thẻ alt rỗng, vì link đã có tên tour. Cấp tiêu đề không
      nhảy: H1, H2 của section, H3 của thẻ.
    ac: [AC21]
```

### USR-TRIP03 · Thuê xe theo giờ

Một trang bảng giá cho mọi gói thuê xe theo giờ: bảng chung cho Huế, Đà Nẵng và Hội An, nên trang không chia theo khu vực. Đầu trang theo kiểu của danh sách tuyến (nhãn, H1, mô tả), rồi các thẻ gói, form WhatsApp, giá gồm và không gồm. Mỗi gói là một thẻ, không phải một dòng của bảng HTML: ở 390 px một bảng có cột cho từng loại xe cùng giá vượt giờ và vượt km không vừa, và gói không có giá xe 7 chỗ sẽ để một ô trống (AC11). Mọi khối đều có trong HTML của server.

Chữ của trang (H1, mô tả, khu vực phục vụ, câu "khách tự chọn đi đâu trong khu vực", giá gồm và không gồm) là chuỗi giao diện cố định ở 6 ngôn ngữ, do seo và ux viết; admin chỉ sửa các gói và giá. Chữ trong khung là bản nháp tiếng Anh. Tên gói ghép từ số giờ và km, như "4 giờ · tối đa 50 km", nên gói không có bản dịch.

```text
USR-TRIP03 · Thuê xe theo giờ · desktop 1440 px
+----------------------------------------------------------------------------------------------+
| +------------------------------------------------------------------------------------------+ |
| | [1] Lantern Drivers    Routes  Day trips (đang xem)     (moon)  (EN v)  (Chat with us)   | |
| +------------------------------------------------------------------------------------------+ |
|                                                                                              |
| [2] -- HOURLY CAR HIRE                                                                       |
| [3] Hire a car with a driver by the hour                                                     |
| [4] Chọn một gói rồi tự chọn đi đâu trong khu vực. Giá cố định cho cả xe, xe 4 và 7 chỗ.      |
| [5] Khu vực phục vụ:  (pin) Huế   (pin) Đà Nẵng   (pin) Hội An                               |
|                                                                                              |
| [6] PACKAGES AND PRICES                                                                      |
| [7] Danh sách gói, 2 cột, theo thứ tự của admin                                              |
| +--------------------------------------+    +--------------------------------------+         |
| | [8] Thẻ gói                          |    | 8 giờ · tối đa 100 km                |         |
| | [9] 4 giờ · tối đa 50 km             |    | +----------------+                   |         |
| | +----------------+ +---------------+ |    | | 4 chỗ          |                   |         |
| | | [10] 4 chỗ     | | 7 chỗ         | |    | | 1.300.000      |                   |         |
| | | 800.000        | | 1.000.000     | |    | | VND            |                   |         |
| | | VND            | | VND           | |    | | (~$50)         |                   |         |
| | | (~$31)         | | (~$38)        | |    | | Tối đa 3 khách |                   |         |
| | | Tối đa 3 khách | | Tối đa 6 khách| |    | +----------------+                   |         |
| | | [11] Vượt giờ  | | Vượt giờ      | |    +--------------------------------------+         |
| | | 150.000 VND    | | 200.000 VND   | |                                                   |
| | | Vượt km        | | Vượt km       | |                                                   |
| | | 8.000 VND      | | 10.000 VND    | |                                                   |
| | +----------------+ +---------------+ |                                                   |
| +--------------------------------------+                                                   |
| [12] Price per car, not per person.                                                          |
|                                                                                              |
| +------------------------------------------------------------------------------------------+ |
| | [14] Book a package                                                                      | |
| | [15] Gói [4 giờ · tối đa 50 km  v]    [16] Ngày [dd/mm/yyyy]   [17] Lỗi: ngày đã qua     | |
| | [18] Số khách (-) 2 (+)   [19] Loại xe (o 4 chỗ) ( ) 7 chỗ    [20] (Message on WhatsApp) | |
| +------------------------------------------------------------------------------------------+ |
|                                                                                              |
| [21] Giá đã gồm                               Giá chưa gồm                                   |
| v Xe riêng, tài xế, xăng                      x Vé tham quan, ăn uống                        |
| v Phí cầu đường và bến bãi                    x Hướng dẫn viên, phần vượt giờ hay vượt km    |
|                                                                                              |
| [22] Dải kêu gọi: "Ready to book? Message us."   (WhatsApp) (KakaoTalk) (LINE) ...           |
| [23] Footer (USR-HOME01.14 đến .21)                                                          |
+----------------------------------------------------------------------------------------------+
```

```text
USR-TRIP03 · Thuê xe theo giờ · mobile 390 px
+--------------------------------------+
| [1] Header: Lantern Drivers (EN) (=) |
| [2] -- HOURLY CAR HIRE               |
| [3] Hire a car with a driver by      |
|     the hour                         |
| [4] Mô tả                            |
| [5] Khu vực: (Huế)(Đà Nẵng)(Hội An)  |
| [6] PACKAGES AND PRICES              |
| [7] Danh sách gói: 1 cột             |
| +----------------------------------+ |
| | [8] Thẻ gói                      | |
| | [9] 4 giờ · tối đa 50 km         | |
| | [10] 4 chỗ   800.000             | |
| |              VND                 | |
| |              (~$31)              | |
| |      Tối đa 3 khách              | |
| |      [11] Vượt giờ 150.000 VND   | |
| |      Vượt km 8.000 VND           | |
| | ---------------------------------| |
| |      7 chỗ   1.000.000           | |
| |              VND                 | |
| |              (~$38)              | |
| |      Tối đa 6 khách              | |
| +----------------------------------+ |
| | 8 giờ · tối đa 100 km            | |
| |      4 chỗ   1.300.000           | |
| |              VND                 | |
| |              (~$50)              | |
| +----------------------------------+ |
| [12] Price per car, not per person.  |
| [14] Book a package                  |
| [15] Gói [4 giờ · tối đa 50 km  v]   |
| [16] Ngày [dd/mm/yyyy____]           |
| [17] Lỗi: ngày đã qua                |
| [18] Số khách            (-) 2 (+)   |
| [19] Loại xe (o 4 chỗ) ( ) 7 chỗ     |
| [20] (    Message on WhatsApp   )    |
| [21] Giá đã gồm / không gồm          |
| [22] Dải kêu gọi + nút liên hệ       |
| [23] Footer                          |
+--------------------------------------+
```

```text
USR-TRIP03 · Thuê xe theo giờ · desktop 1440 px, chưa có gói
+----------------------------------------------------------------------------------------------+
| +------------------------------------------------------------------------------------------+ |
| | Lantern Drivers        Routes  Day trips (đang xem)     (moon)  (EN v)  (Chat with us)   | |
| +------------------------------------------------------------------------------------------+ |
|                                                                                              |
| -- HOURLY CAR HIRE                                                                           |
| Hire a car with a driver by the hour                                                         |
| Mô tả                                                                                        |
|                                                                                              |
| +------------------------------------------------------------------------------------------+ |
| | [13] (icon đồng hồ)  No packages yet                                                     | |
| |      Hourly packages are coming soon. Message us with your plans.                        | |
| |      (WhatsApp) (KakaoTalk) (LINE) (Zalo) (Messenger) (Call)                             | |
| +------------------------------------------------------------------------------------------+ |
|                                                                                              |
| Footer                                                                                       |
+----------------------------------------------------------------------------------------------+
```

```yaml
screen: USR-TRIP03
route: /{locale}/hourly-car-hire
blocks:
  1:
    name: Thanh trên (header)
    type: header
    content: >-
      Như USR-ROUT01.1: nền surface đặc, viền line, bóng shadow-sm thay kính, vì phía sau không có ảnh. Menu chính có "Day trips" là
      mục đang xem.
    behavior: Bộ chọn ngôn ngữ đưa tới /{locale}/hourly-car-hire của ngôn ngữ đã chọn; trang có ở cả 6 ngôn ngữ.
    ac: [AC3, AC11]
  2:
    name: Nhãn "Hourly car hire"
    type: text
    content: Như USR-ROUT01.2, với chữ "Hourly car hire" (vi "Thuê xe theo giờ").
  3:
    name: Tiêu đề "Hire a car with a driver by the hour"
    type: heading
    content: >-
      H1 duy nhất của trang, kiểu như USR-ROUT01.3. Cụm nhấn "by the hour" màu blue-bright với gạch chân cong accent. Chữ do seo
      chốt ở mục SEO.
    ac: [AC11, AC13]
  4:
    name: Đoạn mô tả
    type: text
    content: >-
      "Choose a package, then go wherever you like in the area. Fixed price per car, in 4-seat and 7-seat cars." Kiểu lead
      (18px/29px), màu ink-muted, rộng tối đa 560px. Đây là câu "khách tự chọn đi đâu trong khu vực" của SPEC.
    ac: [AC11, AC13]
  5:
    name: Khu vực phục vụ
    type: list
    content: >-
      Nhãn "Service area" (eyebrow, 13px 700) rồi ba ld-chip cao 34px có icon ghim: "Hue", "Da Nang", "Hoi An", cách nhau space-2, xuống
      dòng khi không đủ chỗ; chip không bấm được. Tên là chuỗi giao diện cố định ở 6 ngôn ngữ, không lấy từ danh mục Địa điểm, vì
      trang không có bảng giá theo khu vực.
    a11y: Là một ul có aria-label "Service area"; icon aria-hidden.
    ac: [AC11]
  6:
    name: Khối gói và giá
    type: section
    content: >-
      Section có H2 "Packages and prices" (h2-sm) và aria-labelledby, cách khối trên space-12 (space-20 từ 900px). Chứa [7], [12]
      và nằm trước form [14].
    ac: [AC11]
  7:
    name: Danh sách gói
    type: list
    content: >-
      Thẻ ul, mỗi gói một li chứa [8], theo thứ tự bạn đặt trong admin. Từ 900px 2 cột cách space-6, mỗi thẻ rộng như nhau và cao theo
      nội dung; dưới 900px 1 cột xếp dọc cách space-4. Không phân trang.
    states:
      api không trả lời: Dữ liệu cuối cùng web lấy được.
      chưa từng lấy được dữ liệu nào: Như [13]; sa chốt trong plan.
    a11y: Danh sách ul có tên truy cập là H2 (aria-labelledby).
    ac: [AC11]
  8:
    name: Thẻ gói
    type: card
    content: >-
      Nền surface, viền line, bo radius-lg, padding space-5 (ld-package). Bên trong: tên gói [9], rồi các khối giá theo loại xe [10]
      cạnh nhau (từ 600px, mỗi loại xe một cột đều nhau; dưới 600px xếp dọc, ngăn bằng vạch line). Chỉ có khối của loại xe có giá.
    ac: [AC11]
  9:
    name: Tên gói
    type: heading
    content: >-
      H3 "4 hours · up to 50 km" (vi "4 giờ · tối đa 50 km"), kiểu card-title (18px/24px 700), màu ink, ghép từ số giờ và km của gói,
      số và đơn vị viết theo ngôn ngữ trang. Icon đồng hồ 16px ở đầu, aria-hidden.
    ac: [AC11]
  10:
    name: Giá theo loại xe
    type: list
    content: >-
      Mỗi khối: icon xe 20px blue-text và "4 seats" 15px/20px 600; giá VND kiểu h2-sm (26px/32px 800) màu ink; USD "~$31" 16px/26px
      600 ink-muted; vạch line, rồi icon người 16px và "Fits up to 3 passengers" body-sm ink-muted ("6 passengers" với xe 7
      chỗ). Một dl theo cặp loại xe và giá, như USR-ROUT01.11. Số và tiền viết theo quy ước của ngôn ngữ trang.
    states:
      gói không có giá xe 7 chỗ: Không có khối 7 chỗ, không có ô hay dòng trống; khối 4 chỗ nằm bên trái và giữ cỡ của một cột (AC11).
      chưa có tỷ giá: Không có dòng USD.
    a11y: Giá USD có aria-label "about 31 US dollars".
    ac: [AC11]
  11:
    name: Giá vượt giờ và vượt km
    type: list
    content: >-
      Dưới "Fits up to…" của mỗi khối [10], trên vạch line, hai dòng body-sm: "Extra hour" rồi giá VND 600 và USD, "Extra km" rồi giá
      VND 600 và USD, nhãn màu ink-muted, số màu ink. Giá vượt không bắt buộc: trống thì dòng đó không hiện; cả hai trống thì không
      có vạch. Giá vượt chỉ có khi loại xe có giá trọn gói (AC19).
    states:
      giá vượt km nhỏ: >-
        USD của giá vượt km hiện hai chữ số thập phân khi dưới 10 đô, như "~$0.31", vì 8.000 VND một km chỉ khoảng 0,31 đô và làm tròn tới đô thành "~$0"; mọi giá khác như USR-ROUT01.11, tròn tới đô (Q4; bạn đồng ý ngày 2026-12-19). ba ghi quy tắc này vào spec.md (comment "Cần ba:" trên Epic); sa dựng nó trong plan, với cùng bộ ví dụ trong test.
    ac: [AC11]
  12:
    name: Ghi chú giá tính theo xe
    type: text
    content: '"Price per car, not per person." body-sm, ink-muted, cách danh sách gói space-3.'
    ac: [AC11]
  13:
    name: Trạng thái chưa có gói
    type: empty
    content: >-
      Như USR-ROUT01.12, thay [6] và form [14]: icon đồng hồ 24px trong vòng tròn 56px nền blue-tint; H2 "No packages yet"; mô tả "Hourly
      packages are coming soon. Message us with your plans."; rồi các nút liên hệ đã có, ld-chat cỡ md. Trang trả 200.
    behavior: >-
      Mỗi nút mở kênh theo cấu hình, không tin soạn sẵn, và gửi generate_lead với lead_location riêng (sa đặt tên). Cờ noindex,
      follow và việc không có trong sitemap do mục SEO của SPEC.
    states:
      không có kênh liên hệ nào: Chỉ có chữ, không có ul rỗng.
    ac: [AC11]
  14:
    name: Form WhatsApp
    type: form
    content: >-
      Như USR-TRIP02.15, với H3 "Book a package", đứng dưới ghi chú [12], trong cột 1200px (từ 900px thẻ rộng hết cột, các ô [15], [16],
      [18], [19] xếp lưới 2 hàng và nút [20] ở cuối hàng; dưới 900px một cột). Tin soạn sẵn theo mẫu "thuê theo giờ" của SPEC (AC12): lời chào,
      gói, ngày, số khách, loại xe, và dòng tóm tắt tiếng Anh ở mọi trang trừ /en. Không ô nào bắt buộc.
    states:
      không có số WhatsApp hợp lệ trong cấu hình: Không render form; trang vẫn có các nút liên hệ đã có ở [22] và header (AC12).
    a11y: Như USR-TRIP02.15, trên Chromium, Firefox và WebKit.
    ac: [AC12, AC13]
  15:
    name: Ô Gói
    type: select
    content: >-
      Nhãn "Package" (vi "Gói") và select gốc cao control-md, bo radius-md, nền surface, viền line, mũi tên vẽ bằng gradient màu ink-muted
      ở cuối ô. Mỗi lựa chọn là tên gói ("4 hours · up to 50 km") theo thứ tự của admin; chọn sẵn gói đầu tiên.
    behavior: >-
      Đổi gói thì [19] đổi theo: chỉ còn các loại xe mà gói đang chọn có giá. Loại xe đang chọn còn hợp lệ thì giữ, không thì về loại
      đầu tiên. Một vùng role="status" ẩn khỏi mắt đọc "Car options updated" để trình đọc màn hình biết ô Loại xe đã đổi.
    a11y: Nhãn gắn bằng label.
    ac: [AC12]
  16:
    name: Ô Ngày
    type: input
    content: Như USR-TRIP02.16.
    behavior: Như USR-TRIP02.16, với dòng Ngày của tin thuê theo giờ.
    validation: Như USR-TRIP02.16, hiện lỗi ở [17].
    ac: [AC12, AC13]
  17:
    name: Lỗi của ô Ngày
    type: text
    content: Như USR-TRIP02.17.
    a11y: role="alert".
    ac: [AC12]
  18:
    name: Ô Số khách
    type: stepper
    content: Như USR-TRIP02.18; mặc định 2, từ 1 tới 20.
    ac: [AC12, AC13]
  19:
    name: Ô Loại xe
    type: radio group
    content: >-
      Như USR-TRIP02.19, nhưng các lựa chọn là các loại xe mà gói đang chọn ở [15] có giá. Gói 8 giờ trong ví dụ chỉ có "4 seats".
    behavior: Đổi theo [15]; loại xe chọn đi vào tin ở dòng "Loại xe" và dòng tóm tắt.
    ac: [AC12, AC13]
  20:
    name: Nút "Message on WhatsApp"
    type: button
    content: Như USR-TRIP02.20.
    behavior: >-
      Như USR-TRIP02.20, với tin thuê theo giờ, và lead_location riêng của form thuê theo giờ (sa đặt tên); không gửi sự kiện khi WhatsApp
      không mở.
    ac: [AC12, AC13]
  21:
    name: Giá đã gồm và không gồm
    type: list
    content: >-
      Như USR-TRIP02.21 và .22 trong một thẻ, dưới H2 "What's included" (h2-sm), cách khối trên space-12. Chữ là chuỗi cố định ở 6 ngôn
      ngữ. Gồm: xe riêng, tài xế, xăng, phí cầu đường và bến bãi. Không gồm: vé tham quan, ăn uống, hướng dẫn viên, và phần vượt giờ hay vượt km.
    a11y: >-
      Như USR-TRIP02.21, mỗi cột là một ul, H3 "Included" và "Not included", có icon ✓ và ✗.
    ac: [AC11]
  22:
    name: Dải kêu gọi
    type: banner
    content: Như USR-TRIP02.23.
    states:
      không có kênh liên hệ nào: Không hiện dải.
      chưa có gói: Không hiện dải, vì [13] đã có các nút liên hệ.
    ac: [AC12]
  23:
    name: Footer
    type: footer
    content: >-
      Như USR-HOME01.14 đến .21, cộng cột "Popular routes" và "Popular day trips" khi có dữ liệu ở ngôn ngữ trang. Trang không có thanh
      liên hệ cố định ở đáy (Q3; bạn đồng ý ngày 2026-12-19): trang đã có form, dải kêu gọi ở cuối trang và nút "Chat with us" của header; thanh cố định chỉ có ở trang tuyến và trang tour.
    ac: [AC3]
```

### ADM-ROUT01 · Tuyến xe

Chỉ khối [1] đổi: sidebar có thêm hai mục của Epic này. Mọi khối khác của ADM-ROUT01 theo [design.md của PCAR-52](../PCAR-52/design.md).

```text
ADM-ROUT01 · Tuyến xe · desktop 1440 px, sidebar
+----------------------+
| [1] Sidebar          |
| Lantern Drivers      |
| NỘI DUNG             |
|  > Tuyến xe          |
|    Địa điểm          |
|    Tour trong ngày   |
|    Thuê theo giờ     |
| CÀI ĐẶT              |
|    Theme dịp lễ      |
|    Tỷ giá            |
|                      |
| (moon) Giao diện tối |
| Tài khoản            |
+----------------------+
```

```yaml
screen: ADM-ROUT01
route: /routes
blocks:
  1:
    name: Sidebar
    type: nav
    content: >-
      Như ADM-ROUT01.1 của PCAR-52, nhóm "Nội dung" có thêm hai mục ở cuối, theo thứ tự: "Tuyến xe", "Địa điểm", "Tour trong
      ngày" (icon la bàn, compass), "Thuê theo giờ" (icon đồng hồ, clock). "Địa điểm" giữ chỗ ngay dưới "Tuyến xe" như bạn đã duyệt ở
      PCAR-52, vì bạn nhập địa điểm trước khi tạo tuyến hay tour; hai mục mới nối theo sau, "Tour trong ngày" trước "Thuê theo giờ",
      như thứ tự "Tuyến xe, Tour trong ngày" của PCAR-8. Nhóm "Cài đặt" không đổi. Hai icon mới cùng bộ nét 24px của
      component Icon. Trang con ADM-TRIP02 thuộc "Tour trong ngày" nên giữ mục đó ở trạng thái đang xem. Rail 761px đến 1279px chỉ có
      icon, tên truy cập giữ nguyên; dưới 761px là ngăn kéo. Các mục chưa có trang (Tổng quan, Đội xe, Bài viết, Đánh giá, Ảnh và video)
      vẫn chưa hiện, và đường dẫn gốc `/` của admin không đổi.
    a11y: >-
      Mục đang xem có aria-current="page" ở trang của chính nó, và aria-current="true" khi đang ở trang con của nó.
    ac: [AC14, AC19]
```

### ADM-ROUT03 · Địa điểm

Chỉ khối [8] đổi: số lần dùng một địa điểm tính cả tour. Mọi khối khác theo PCAR-52.

```text
ADM-ROUT03 · Địa điểm · desktop 1440 px, các dòng của danh sách
+--------------------------------------------------------------------------------------------------+
| Huế                                         [8] Dùng ở 2 tuyến, 3 tour                           |
| Đèo Hải Vân                                     Dùng ở 1 tuyến                                   |
| Bà Nà Hills                                     Dùng ở 1 tour                                    |
| Lăng Cô                                         Chưa dùng                                        |
+--------------------------------------------------------------------------------------------------+
```

```yaml
screen: ADM-ROUT03
route: /places
blocks:
  8:
    name: Số tuyến và tour đang dùng
    type: text
    content: >-
      Như ADM-ROUT03.8 của PCAR-52, 12.5px muted, cuối dòng: "Dùng ở 2 tuyến, 3 tour", "Dùng ở 1 tuyến", "Dùng ở 1 tour" hay "Chưa dùng".
      Một địa điểm là điểm đi, điểm đến hay điểm dừng của một tuyến, hay thành phố xuất phát hay một dòng lịch trình của một tour, thì
      tính là đang dùng. Nói trước điều AC17 sẽ chặn: địa điểm đang dùng không xóa được.
    ac: [AC17]
```

### ADM-ROUT04 · Thêm hoặc sửa địa điểm

Hai khối đổi, ở vùng "Xóa địa điểm" cuối trang: [17] và [18]. Mọi khối khác theo PCAR-52.

```text
ADM-ROUT04 · Thêm hoặc sửa địa điểm · desktop 1440 px, cuối trang
+--------------------------------------------------------------------------------------------------+
|                           +------------------------------------------------------------------+   |
|                           | [17] Xóa địa điểm                    (Xóa địa điểm)              |   |
|                           | Chỉ xóa được địa điểm không tuyến hay tour nào dùng.             |   |
|                           +------------------------------------------------------------------+   |
|                           [18] Chưa xóa được "Huế" vì đang dùng ở: tuyến Huế -> Hội An;          |
|                                tour Huế City Tour - 3 Điểm; tour Huế - DMZ - Huế.               |
+--------------------------------------------------------------------------------------------------+
```

```yaml
screen: ADM-ROUT04
route: /places/:placeId
blocks:
  17:
    name: Vùng "Xóa địa điểm"
    type: card
    content: >-
      Như ADM-ROUT04.17 của PCAR-52, chỉ đổi mô tả: "Chỉ xóa được địa điểm không tuyến hay tour nào dùng." Nút "Xóa địa điểm" và hộp
      thoại xác nhận như cũ.
    behavior: >-
      Địa điểm không tuyến hay tour nào dùng: mở hộp thoại xác nhận như PCAR-52. Địa điểm đang dùng: không xóa, không mở hộp thoại,
      hiện [18] (AC17).
    ac: [AC17]
  18:
    name: Thông báo "không xóa được"
    type: alert
    content: >-
      Như ADM-ROUT04.18 của PCAR-52, nay nêu cả hai loại: .alert role="alert" dưới nút [17]: "Chưa xóa được "Huế" vì đang dùng ở: tuyến
      Huế → Hội An; tour Huế City Tour – 3 Điểm; tour Huế – DMZ – Huế." Mỗi tên là link: tuyến mở ADM-ROUT02, tour mở ADM-TRIP02. Tên tour
      theo ngôn ngữ của admin, như ADM-TRIP01.8.
    behavior: Không gì bị xóa. Bấm tên tour thì sang ADM-TRIP02; bấm tên tuyến thì sang ADM-ROUT02.
    a11y: >-
      Như PCAR-52, role="alert", các link có tên truy cập là tên tuyến hay tên tour.
    ac: [AC17]
```

### ADM-TRIP01 · Tour trong ngày

Danh sách các tour, theo thứ tự trên web, như Tuyến xe. Từ đây bạn thêm tour, mở một tour để sửa, đổi thứ tự và thấy ngay tour nào đang Hiện hay Ẩn, giá, và ngôn ngữ nào đã Đã đăng. Admin không xóa tour: bạn Ẩn tour thay cho xóa, để URL đã lập chỉ mục không mất bản ghi.

```text
ADM-TRIP01 · Tour trong ngày · desktop 1440 px
+--------------------------------------------------------------------------------------------------+
| +----------------------+  [2] Chào buổi sáng   Đã lưu lúc 10:42 · web cập nhật     (^)           |
| | [1] Sidebar          |                                                                         |
| | Lantern Drivers      |  [3] Tour trong ngày                         [4] (+ Thêm tour)          |
| | NỘI DUNG             |      Quản lý tour, giá và thứ tự hiện trên web.                         |
| |    Tuyến xe          |  +------------------------------------------------------------------+   |
| |    Địa điểm          |  | [5] Danh sách tour                                               |   |
| |  > Tour trong ngày   |  | [6] [7]  [8] [img] Huế City Tour - 3 Điểm  [9] 4 chỗ 700.000 ₫   |   |
| |    Thuê theo giờ     |  |     (^)(v)       Xuất phát: Huế · 8 giờ        7 chỗ 800.000 ₫   |   |
| | CÀI ĐẶT              |  |                  [10] Hiện   [11] EN VI KO                       |   |
| |    Theme dịp lễ      |  | ----------------------------------------------------------       |   |
| |    Tỷ giá            |  |     (^)(v)  [img] Bà Nà Hills             4 chỗ 1.000.000 ₫      |   |
| |                      |  |                  Xuất phát: Đà Nẵng · 7 giờ   7 chỗ 1.200.000 ₫  |   |
| | (moon) Giao diện tối |  |                  Ẩn                           EN                 |   |
| | Tài khoản            |  +------------------------------------------------------------------+   |
| +----------------------+  [12] (Lưu thứ tự)  chỉ hiện khi thứ tự đã đổi                          |
|                           [13] Chưa có tour nào. (+ Thêm tour)   (khi danh sách trống)           |
+--------------------------------------------------------------------------------------------------+
```

```text
ADM-TRIP01 · Tour trong ngày · mobile 390 px
+--------------------------------------+
| (=) Tour trong ngày        (^)       |
| [3] Tour trong ngày                  |
|     Quản lý tour, giá, thứ tự.       |
| [4] (+ Thêm tour)                    |
| +----------------------------------+ |
| | [6] [8] [img] Huế City Tour      | |
| |         - 3 Điểm                 | |
| |         Xuất phát: Huế · 8 giờ   | |
| | [9] 4 chỗ 700.000 ₫              | |
| |     7 chỗ 800.000 ₫              | |
| | [10] Hiện  [11] EN VI KO         | |
| | [7] (^)(v)                       | |
| +----------------------------------+ |
| [12] (Lưu thứ tự)                    |
| [2] Đã lưu lúc 10:42 · web cập nhật  |
| [5] Danh sách: mỗi tour một thẻ      |
+--------------------------------------+
```

```yaml
screen: ADM-TRIP01
route: /day-trips
blocks:
  1:
    name: Sidebar
    type: nav
    content: Như ADM-ROUT01.1 của mục này (xem ADM-ROUT01.1 ở file này); mục "Tour trong ngày" ở trạng thái đang xem.
    ac: [AC14]
  2:
    name: Thanh trên
    type: header
    content: >-
      Như ADM-ROUT01.2: lời chào, dòng trạng thái lưu và nút "Xem trên web". Dòng trạng thái hiện sau khi lưu, "Đã lưu lúc 10:42 · web cập
      nhật sau vài giây". Dưới 761px: nút "Mở menu" và tên trang, còn dòng trạng thái hiện ngay dưới nút Lưu của trang.
    ac: [AC14]
  3:
    name: Tiêu đề trang "Tour trong ngày"
    type: heading
    content: >-
      H1 "Tour trong ngày" như ADM-ROUT01.3, mô tả 14px muted rộng tối đa 70ch: "Quản lý tour, giá và thứ tự hiện trên web. Tour Ẩn không có
      trên web ở mọi ngôn ngữ."
    ac: [AC14]
  4:
    name: Nút "Thêm tour"
    type: link
    content: >-
      Nút chính btn--primary cao 40px, icon dấu cộng 18px, ở góc phải của khối tiêu đề; dưới 761px xuống dưới mô tả và rộng hết khung.
    behavior: Mở ADM-TRIP02 ở /day-trips/new, với form trống.
    ac: [AC15]
  5:
    name: Danh sách tour
    type: list
    content: >-
      Thẻ .card kính có H2 "Danh sách tour" và mô tả "Thứ tự ở đây là thứ tự trên web và ở cột Popular day trips của footer." Một ul, mỗi tour
      một li ngăn nhau bằng vạch line. Gồm cả tour Ẩn.
    states:
      đang tải: Ba dòng khung xương (.skeleton--row), aria-busy="true".
      lỗi tải: >-
        .alert "Chưa tải được danh sách tour. Kiểm tra mạng rồi thử lại." kèm nút "Thử lại"; api trả 401 thì về ADM-AUTH01, đăng nhập xong
        quay lại trang này; api trả 403 thì ADM-ERR02.
      trống: Như [13].
    ac: [AC14]
  6:
    name: Dòng tour
    type: list item
    content: >-
      Một li, lưới [7] | [8] | [9] | [10] | [11], padding space-3 0, như ADM-ROUT01.6. Từ 1280px một hàng; 761px đến 1279px (rail): [9] và [11]
      xuống hàng dưới [8]; dưới 761px mỗi tour một khối xếp dọc. Tour Ẩn: tên màu muted.
    behavior: Chỉ tên tour [8] là link; cả dòng không phải link, để nút [7] không lồng trong link.
    ac: [AC14]
  7:
    name: Nút Lên và Xuống
    type: button
    content: >-
      Hai .icon-btn--sm (34px, vùng bấm 44px), icon mũi tên lên và xuống, ở đầu dòng; "Lên" tắt ở dòng đầu và "Xuống" tắt ở dòng cuối bằng
      aria-disabled="true", mờ 45%.
    behavior: >-
      Đổi chỗ tour với dòng kế ngay trong danh sách, chưa lưu; focus ở lại nút của dòng vừa chuyển; [12] hiện. Đổi thứ tự bằng nút, không
      kéo thả, để dùng được bằng bàn phím và cảm ứng.
    a11y: >-
      aria-label "Chuyển tour Huế City Tour – 3 Điểm lên" và "… xuống"; sau mỗi lần bấm một vùng role="status" đọc "Huế City Tour – 3 Điểm: vị
      trí 2 trên 8".
    ac: [AC14]
  8:
    name: Ảnh nhỏ, tên tour, xuất phát và thời lượng
    type: link
    content: >-
      Ảnh bìa 56 × 42px, bo r-sm (ld-photo nhỏ khi chưa có ảnh, aria-hidden). Tên tour 14px 600 màu ink, là link. Dưới tên: "Xuất phát: Huế · 8
      giờ" 12.5px muted (thời lượng đổi từ phút ra giờ và phút, như "4 giờ 30 phút"). Tên tour là tên ở bản dịch của ngôn ngữ admin; chưa có thì
      bản en; chưa có thì bản đầu tiên có tên; không bản nào có tên thì "(Chưa có tên)". Tên thành phố viết ở ngôn ngữ của admin.
    behavior: Mở ADM-TRIP02 của tour.
    ac: [AC14]
  9:
    name: Giá 4 chỗ và 7 chỗ
    type: text
    content: >-
      Như ADM-ROUT01.9: hai dòng, nhãn "4 chỗ" 12.5px muted rồi giá "700.000 ₫" 14px 600; "7 chỗ" cũng vậy. Loại xe chưa có giá: "Chưa có" màu muted.
    ac: [AC14]
  10:
    name: Trạng thái Hiện hay Ẩn
    type: badge
    content: >-
      .pill cao 24px, chấm 6px, "Hiện" là pill--good, "Ẩn" là pill thường nền card-3. Có chữ, không chỉ màu.
    ac: [AC14]
  11:
    name: Các ngôn ngữ Đã đăng
    type: list
    content: >-
      Các mã EN, VI, KO, ZH, JA, FR của bản dịch Đã đăng, mỗi mã một .pill--info 12px; chỉ liệt kê bản Đã đăng. Chưa có bản nào: "Chưa đăng" màu muted.
    a11y: Cả nhóm có aria-label "Đã đăng ở English, Tiếng Việt, 한국어", tên đầy đủ của từng ngôn ngữ.
    ac: [AC14]
  12:
    name: Nút "Lưu thứ tự"
    type: button
    content: Nút chính btn--primary cao 40px dưới danh sách. Chỉ hiện khi thứ tự đã khác thứ tự đã lưu.
    behavior: >-
      Lưu thứ tự của mọi tour qua api bằng token của admin. Lưu xong thì [2] hiện "Đã lưu lúc <giờ> · web cập nhật sau vài giây", và trong 30
      giây danh sách tour và cột "Popular day trips" của web theo thứ tự mới (AC14).
    states:
      đang lưu: Chữ "Đang lưu…", nút bị khóa.
      lỗi: >-
        Như ADM-SET01.16: .alert dưới nút, "Chưa lưu được thứ tự. Kiểm tra mạng rồi bấm Lưu thứ tự lần nữa."; 401 về ADM-AUTH01; 403 "Tài khoản này
        không có quyền đổi thứ tự tour." Thứ tự trên màn hình giữ nguyên để bấm lại.
    ac: [AC14, AC18]
  13:
    name: Trạng thái chưa có tour
    type: empty
    content: >-
      Thay [5], trong thẻ .card: icon la bàn, H2 "Chưa có tour nào", mô tả "Thêm tour đầu tiên để khách thấy giá trên web. Mỗi tour cần một thành phố
      xuất phát, nên thêm địa điểm trước nếu chưa có.", nút chính "Thêm tour", và link "Thêm địa điểm" tới ADM-ROUT03.
    behavior: Nút mở ADM-TRIP02 với form trống; link mở ADM-ROUT03.
    ac: [AC14]
```

### ADM-TRIP02 · Thêm hoặc sửa tour

Một form dài, chia thành các thẻ theo thứ tự bạn nghĩ khi nhập một tour: thông tin chung (không phụ thuộc ngôn ngữ), ảnh bìa, lịch trình, rồi nội dung của từng ngôn ngữ trong 6 tab. Một nút Lưu ở cuối lưu tour và cả 6 bản dịch cùng lúc; nếu có lỗi thì không gì được lưu và đầu trang có tóm tắt lỗi. Dựng như ADM-ROUT02: dùng lại tab ngôn ngữ, ô tải ảnh, tóm tắt lỗi, bộ đếm ký tự và dòng "Đã lưu lúc".

Tour mới ở trạng thái Ẩn (AC15). Mỗi bản dịch ở Nháp cho tới khi bạn chuyển sang Đã đăng; chỉ bản Đã đăng có trên web.

Khác ADM-ROUT02: tour có **lịch trình** thay cho điểm dừng, và chữ của các dòng lịch trình tự do nằm ở **từng tab ngôn ngữ**, vì SPEC để chúng trong bản dịch. Mỗi dòng chữ tự do ở thẻ Lịch trình có nút "Nhập chữ" đưa bạn tới ô của dòng đó ở tab đang chọn.

```text
ADM-TRIP02 · Thêm hoặc sửa tour · desktop 1440 px, nửa trên
+--------------------------------------------------------------------------------------------------+
| +----------------------+  [2] Chào buổi sáng   Đã lưu lúc 10:42 · web cập nhật     (^)           |
| | [1] Sidebar          |  [3] < Tour trong ngày                                                  |
| | Lantern Drivers      |  [4] Sửa tour: Huế City Tour - 3 Điểm                                   |
| | NỘI DUNG             |  [5] Có 2 lỗi, chưa lưu: Giá 4 chỗ ...; Tiếng Việt: Slug ...            |
| |    Tuyến xe          |  +------------------------------------------------------------------+   |
| |    Địa điểm          |  | [6] Thông tin chung                                              |   |
| |  > Tour trong ngày   |  | [7] Xuất phát [Huế        v]    [8] Thời lượng [480__] phút      |   |
| |    Thuê theo giờ     |  | [9] Giá 4 chỗ [700.000__] ₫     [10] Giá 7 chỗ [800.000__] ₫   |   |
| | CÀI ĐẶT              |  | [11] Hiện trên web  (o--)   Tour Ẩn không có trên web            |   |
| |    Theme dịp lễ      |  +------------------------------------------------------------------+   |
| |    Tỷ giá            |  +------------------------------------------------------------------+   |
| |                      |  | [12] Ảnh bìa   [ảnh xem trước]   (Chọn ảnh) (Xóa ảnh)            |   |
| | (moon) Giao diện tối |  |      JPEG hoặc PNG, tối đa 10 MB                                 |   |
| | Tài khoản            |  +------------------------------------------------------------------+   |
| +----------------------+  +------------------------------------------------------------------+   |
|                           | [13] Lịch trình  (tối đa 20 dòng, theo thứ tự trong ngày)        |   |
|                           | 1 [08:00] (Địa điểm|*Chữ tự do*) "Đón..." (Nhập chữ) (^)(v)(x)   |   |
|                           | [14] 2 [08:30] (*Địa điểm*|Chữ tự do) [Đại Nội      v] (^)(v)(x) |   |
|                           | 3 [12:00] (Địa điểm|*Chữ tự do*) "Ăn trưa" (Nhập chữ) (^)(v)(x) |   |
|                           | (+ Thêm dòng)                                                    |   |
|                           +------------------------------------------------------------------+   |
+--------------------------------------------------------------------------------------------------+
```

```text
ADM-TRIP02 · Thêm hoặc sửa tour · desktop 1440 px, nửa dưới
+--------------------------------------------------------------------------------------------------+
| (Thanh trên và sidebar    +------------------------------------------------------------------+   |
| như nửa trên)             | [15] Nội dung theo ngôn ngữ                                      |   |
|                           | (EN v) (VI *) (KO) (ZH) (JA) (FR)    v Đã đăng   * Có lỗi        |   |
|                           | [16] Bản dịch:  (Nháp) (Đã đăng)                                 |   |
|                           | [17] Slug   /vi/day-trips/ [hue-city-tour-3-diem_]               |   |
|                           | [18] Tên tour (H1) [Huế City Tour - 3 Điểm_____]                 |   |
|                           | [19] Title [__________________________] 0/..                     |   |
|                           | [20] Meta description [_____________________] 0/..               |   |
|                           | [21] Đoạn giới thiệu [_________________________]                 |   |
|                           | [22] Giá gồm (mỗi dòng một mục)  [____________]                  |   |
|                           | [23] Giá không gồm (mỗi dòng một mục) [_______]                  |   |
|                           | [24] Chữ của các dòng lịch trình tự do                           |   |
|                           |      Dòng 1 · 08:00 [Đón tại khách sạn______]                    |   |
|                           |      Dòng 3 · 12:00 [Ăn trưa________________]                    |   |
|                           +------------------------------------------------------------------+   |
|                           [25] (Lưu)                                                             |
+--------------------------------------------------------------------------------------------------+
```

```text
ADM-TRIP02 · Thêm hoặc sửa tour · mobile 390 px
+--------------------------------------+
| (=) Sửa tour                 (^)     |
| [3] < Tour trong ngày                |
| [4] Sửa tour: Huế City Tour          |
| [6] Thông tin chung, một cột         |
| [7] Xuất phát [Huế          v]       |
| [8] Thời lượng [480___] phút         |
| [9] Giá 4 chỗ [700.000] ₫            |
| [10] Giá 7 chỗ [800.000] ₫           |
| [11] Hiện trên web  (o--)            |
| [12] Ảnh bìa                         |
| [13] Lịch trình                      |
|  1 (^)(v)(x)                         |
|    [08:00] (Địa điểm|*Chữ tự do*)    |
|    Đón tại khách sạn (Nhập chữ)      |
| [14] 2 (^)(v)(x)                     |
|    [08:30] (*Địa điểm*|Chữ tự do)    |
|    [Đại Nội                  v]      |
|  (+ Thêm dòng)                       |
| [15] (EN)(VI)(KO)(ZH)(JA)(FR) ->     |
|      vuốt ngang                      |
| [16] (Nháp) (Đã đăng)                |
| [17] Slug [_________________]        |
| [18] Tên [___________________]       |
| [19] Title [20] Meta [21] Giới thiệu |
| [22] Giá gồm  [23] Giá không gồm     |
| [24] Chữ dòng 1, dòng 3              |
| [25] (          Lưu          )       |
| [5] Tóm tắt lỗi ở đầu trang          |
+--------------------------------------+
```

```yaml
screen: ADM-TRIP02
route: /day-trips/:tourId
blocks:
  1:
    name: Sidebar
    type: nav
    content: Như ADM-ROUT01.1 của file này; mục "Tour trong ngày" ở trạng thái đang xem (aria-current="true" ở trang con).
    ac: [AC14]
  2:
    name: Thanh trên
    type: header
    content: Như ADM-ROUT01.2. Sau khi lưu tour mới, trang chuyển tới /day-trips/:tourId của nó và dòng trạng thái hiện ở đây.
    ac: [AC15]
  3:
    name: Link "Tour trong ngày"
    type: link
    content: >-
      Như ADM-ROUT02.3, icon mũi tên trái 16px và chữ "Tour trong ngày" 13.5px 600 màu accent-text, trên H1; vùng bấm cao 44px.
    behavior: Về ADM-TRIP01. Chưa có xác nhận khi bỏ thay đổi chưa lưu (ngoài phạm vi Epic này, như ADM-ROUT02).
  4:
    name: Tiêu đề trang
    type: heading
    content: >-
      H1 "Thêm tour" ở /day-trips/new; "Sửa tour: Huế City Tour – 3 Điểm" khi sửa, tên theo ngôn ngữ của admin như ADM-TRIP01.8. Mô tả 14px
      muted: "Thành phố xuất phát, thời lượng, giá, ảnh và lịch trình dùng chung cho mọi ngôn ngữ; chữ nhập riêng cho từng ngôn ngữ ở thẻ cuối."
    ac: [AC15]
  5:
    name: Tóm tắt lỗi
    type: alert
    content: >-
      .alert-summary như ADM-ROUT02.5, chỉ hiện khi lưu không được: dòng đậm "Có 2 lỗi, chưa lưu." rồi danh sách, mỗi lỗi một link tới ô sai, như
      "Giá 4 chỗ: nhập giá từ 1.000 đến 100.000.000 ₫.", "Lịch trình, dòng 2: chọn địa điểm." hay "Tiếng Việt, Dòng 3: nhập chữ cho dòng này."
    behavior: >-
      Lưu không được thì focus chuyển vào đây. Bấm một lỗi thì chuyển sang tab đúng (nếu lỗi nằm ở tab ngôn ngữ) và đưa focus về ô sai. Mỗi ô sai
      cũng có lỗi riêng ngay dưới nó.
    a11y: Mỗi tab có lỗi mang chấm lỗi ở [15]; ô sai có aria-invalid="true" và aria-describedby trỏ tới lỗi của nó.
    ac: [AC16]
  6:
    name: Thẻ "Thông tin chung"
    type: card
    content: >-
      Thẻ .card, H2 "Thông tin chung". Ô xếp lưới hai cột từ 761px (Xuất phát | Thời lượng, giá 4 chỗ | giá 7 chỗ), một cột dưới 761px. Nhãn 12.5px
      600 cách ô 6px, như .field.
    ac: [AC15]
  7:
    name: Ô Thành phố xuất phát
    type: select
    content: >-
      Nhãn "Xuất phát" và một select gốc kiểu .input (cao 42px). Các lựa chọn là mọi địa điểm, A đến Z theo tên ở ngôn ngữ của admin, sau lựa chọn đầu
      "Chọn địa điểm". Dưới ô có link "Thêm địa điểm" tới ADM-ROUT03; khi chưa có địa điểm nào, link đó là câu "Chưa có địa điểm. Thêm địa điểm trước."
      Trang tour ghi "Đón tại khách sạn ở <tên địa điểm này>": admin không có ô nhập nơi đón.
    validation: Bắt buộc, kể cả khi tour Ẩn. "Chọn thành phố xuất phát."
    ac: [AC15, AC16]
  8:
    name: Ô Thời lượng
    type: input
    content: >-
      Nhãn "Thời lượng", ô .input số nguyên (inputmode="numeric"), hậu tố "phút". Dưới ô, chữ muted 12.5px cho biết web hiện thế nào: "Web hiện ≈ 8 giờ".
    validation: >-
      Bắt buộc, kể cả khi tour Ẩn; số nguyên từ 1 tới 1.440. Lỗi "Nhập thời lượng từ 1 đến 1.440 phút."
    a11y: Hậu tố nằm trong nhãn truy cập của ô, "Thời lượng, phút".
    ac: [AC15, AC16]
  9:
    name: Ô Giá xe 4 chỗ
    type: input
    content: >-
      Nhãn "Giá xe 4 chỗ", ô .input (inputmode="numeric"), hậu tố "₫". Nhận "700000", "700.000" hay "700,000", rồi hiện "700.000" khi rời ô. Có thể để
      trống: loại xe này không hiện trên web.
    validation: >-
      Số nguyên từ 1.000 đến 100.000.000: "Nhập giá từ 1.000 đến 100.000.000 ₫." Không phải số: "Giá phải là một số."
    ac: [AC15, AC16]
  10:
    name: Ô Giá xe 7 chỗ
    type: input
    content: Như [9], nhãn "Giá xe 7 chỗ".
    validation: Như [9].
    ac: [AC15, AC16]
  11:
    name: Công tắc "Hiện trên web"
    type: switch
    content: >-
      .switch 46 × 28px và nhãn "Hiện trên web", dòng mô tả 12.5px muted: "Tour Ẩn không có trên web ở mọi ngôn ngữ. Admin không xóa tour: muốn gỡ tour,
      chuyển sang Ẩn." Tour mới tắt (Ẩn).
    behavior: >-
      Bật rồi Lưu thì trong 30 giây tour có trên web, ở các ngôn ngữ có bản Đã đăng, trong danh sách, footer và sitemap (AC15). Tắt rồi Lưu thì trang tour
      trả 404 ở mọi ngôn ngữ và tour ra khỏi danh sách, footer và sitemap; bật lại thì mọi thứ trở lại với cùng URL.
    validation: 'Bật mà cả hai giá trống: lỗi dưới công tắc, "Tour Hiện cần ít nhất một giá."'
    a11y: role="switch", aria-checked, tên "Hiện trên web".
    ac: [AC15, AC16]
  12:
    name: Thẻ "Ảnh bìa"
    type: upload
    content: >-
      Như ADM-ROUT02.14: thẻ .card, H2 "Ảnh bìa", ảnh xem trước 160 × 120px (ld-photo khi chưa có ảnh, kèm chữ "Chưa có ảnh: web hiện dải màu thay ảnh"), nút "Chọn
      ảnh" và "Xóa ảnh", dòng hướng dẫn luôn hiện: "JPEG hoặc PNG, tối đa 10 MB. Nên dùng ảnh có cạnh dài khoảng 3.000 px; hệ thống tự thu nhỏ về 2.048 px." Chỉ có một
      ảnh bìa, không có bộ ảnh. Ảnh bìa là LCP của trang tour.
    behavior: >-
      Như ADM-ROUT02.14, ảnh được tải lên ngay khi chọn, nút Lưu khóa tới khi tải xong, Lưu chỉ gửi id của ảnh.
    validation: >-
      Như ADM-ROUT02.14: kiểm kiểu và cỡ ngay khi chọn, chữ lỗi theo mã của api (IMAGE_TYPE_UNSUPPORTED, IMAGE_DIMENSIONS_TOO_LARGE, IMAGE_UNREADABLE, 413). Ảnh sai không được nhận;
      tóm tắt lỗi có dòng "Ảnh bìa: <chữ lỗi>". Ảnh bìa không bắt buộc, kể cả khi tour Hiện (AC16).
    a11y: Như ADM-ROUT02.14.
    ac: [AC15, AC16]
  13:
    name: Thẻ "Lịch trình"
    type: list
    content: >-
      Thẻ .card, H2 "Lịch trình", mô tả 12.5px muted "Theo thứ tự trong ngày, tối đa 20 dòng. Mỗi dòng là một địa điểm hay một dòng chữ tự do, như Ăn trưa." Một ol các dòng [14], rồi
      nút "Thêm dòng" (.btn) ở cuối, khóa khi đã đủ 20 dòng kèm chữ "Đã đủ 20 dòng".
    behavior: >-
      "Thêm dòng" thêm một dòng ở cuối, loại Địa điểm, select trống, không giờ. Thứ tự của danh sách là thứ tự trên trang tour (AC5).
    states:
      chưa có dòng nào: Chữ "Chưa có dòng lịch trình" màu muted; tour không có lịch trình thì trang tour không có khối đó. Tour vẫn lưu được.
    a11y: aria-label của các nút nêu số dòng và nội dung, như "Chuyển dòng 2, Đại Nội, xuống".
    ac: [AC5, AC15, AC16]
  14:
    name: Dòng lịch trình
    type: list item
    content: >-
      Một li. Từ 1280px một hàng lưới: số thứ tự | Giờ | Loại | nội dung | nút; 761px đến 1279px nội dung xuống hàng dưới; dưới 761px xếp dọc (số và ba nút trên, rồi Giờ và Loại, rồi nội
      dung). Các thành phần: (a) **Giờ**: .input rộng 96px, placeholder "HH:MM", inputmode="numeric", nhãn truy cập "Giờ, dòng 2", không bắt buộc. (b) **Loại**: .seg hai nút "Địa điểm" và "Chữ tự do", vùng bấm nới ra
      44px dưới 761px. (c) **Nội dung**, theo loại: loại Địa điểm là select gốc kiểu .input với mọi địa điểm A đến Z, sau lựa chọn đầu "Chọn địa điểm"; loại Chữ tự do là chữ muted 12.5px "Chữ nhập ở từng ngôn ngữ, ở thẻ
      cuối." kèm bản xem trước của ngôn ngữ admin ("Ăn trưa") và nút "Nhập chữ" (.btn--sm). (d) Nút Lên, Xuống (.icon-btn--sm) và Bỏ (icon dấu x), như ADM-ROUT02.15.
    behavior: >-
      Đổi loại không làm mất giá trị đã nhập ở loại kia cho tới khi lưu, nên bấm nhầm thì bấm lại được. "Nhập chữ" đưa focus tới ô chữ của dòng này ở [24], ở tab đang chọn. Lên, Xuống đổi chỗ dòng với dòng kế như
      ADM-TRIP01.7, kể cả số dòng ở các nhãn của [24]. Bỏ bỏ dòng ngay, không hỏi, vì chưa lưu. Rời ô Giờ: "8:00" thành "08:00".
    validation: >-
      Giờ không bắt buộc; có thì dạng HH:MM từ 00:00 đến 23:59, lỗi "Nhập giờ dạng HH:MM, như 08:30." Dòng loại Địa điểm phải có địa điểm: "Chọn địa điểm." Dòng loại Chữ tự do phải có chữ ở ít nhất một ngôn ngữ: "Nhập chữ cho
      dòng này ở một ngôn ngữ." Bản Nháp thiếu chữ vẫn lưu được khi có ít nhất một ngôn ngữ có chữ; bản Đã đăng cần chữ của dòng đó ở ngôn ngữ của nó (Q5; bạn đồng ý ngày 2026-12-19).
    a11y: Mỗi ô có nhãn truy cập nêu số dòng; nhóm .seg có aria-label "Loại dòng, dòng 2" và các nút aria-pressed.
    ac: [AC15, AC16]
  15:
    name: Thẻ "Nội dung theo ngôn ngữ" và các tab
    type: tabs
    content: >-
      Như ADM-ROUT02.16: thẻ .card, H2 "Nội dung theo ngôn ngữ", rồi LanguageTabs sáu ngôn ngữ EN, VI, KO, ZH, JA, FR; mỗi tab có dấu trạng thái (tick khi Đã đăng, vòng rỗng khi Nháp, chấm lỗi khi có lỗi). Dưới 761px
      thanh tab cuộn ngang.
    behavior: >-
      Chuyển tab không làm mất chữ đã nhập: cả sáu bản nằm trong một form. Mở form thì tab đầu là EN. Một tab có lỗi thì mang chấm lỗi dù đang không chọn.
    a11y: >-
      Như ADM-ROUT02.16, role="tablist", mũi tên trái phải, Home và End; panel mang lang của ngôn ngữ đó.
    ac: [AC15, AC16]
  16:
    name: Trạng thái của bản dịch
    type: segmented control
    content: .seg hai nút "Nháp" và "Đã đăng", mô tả 12.5px muted "Chỉ bản Đã đăng có trên web." Bản dịch mới ở Nháp.
    behavior: >-
      Chuyển về Nháp rồi Lưu thì chỉ ngôn ngữ đó mất khỏi web; các ngôn ngữ khác giữ nguyên. Đã đăng thì các ô bắt buộc của tab này được kiểm: slug, tên tour, title, meta
      description và chữ của mọi dòng lịch trình tự do (AC16).
    a11y: Mỗi nút có aria-pressed.
    ac: [AC15, AC16]
  17:
    name: Ô Slug
    type: input
    content: >-
      Như ADM-ROUT02.18: nhãn "Slug", tiền tố cố định "/vi/day-trips/" theo ngôn ngữ của tab, dòng gợi ý "Chữ thường không dấu, số và gạch ngang." Khi sửa slug của một bản
      Đã đăng thêm: "Đổi slug thì URL cũ tự chuyển sang URL mới."
    validation: >-
      Chỉ chữ thường không dấu, số và gạch ngang; duy nhất trong các tour cùng ngôn ngữ. Lỗi: "Slug chỉ có chữ thường không dấu, số và gạch ngang." hay "Slug này đã có ở tour
      khác." Bắt buộc khi Đã đăng. Kể cả ở ko, zh, ja, slug là chữ Latin.
    ac: [AC16]
  18:
    name: Ô Tên tour
    type: input
    content: Nhãn "Tên tour (tiêu đề H1 của trang)", ô .input; gợi ý "Ví dụ Huế City Tour – 3 Điểm".
    validation: Bắt buộc khi Đã đăng. Lỗi "Nhập tên tour."
    ac: [AC16]
  19:
    name: Ô Title
    type: input
    content: >-
      Như ADM-ROUT02.20: nhãn "Title (hiện trên Google)", ô .input, bộ đếm ký tự ở cuối nhãn. Giới hạn độ dài và hướng dẫn nhập là của mục SEO của SPEC; vượt thì bộ đếm đổi màu bad và có chữ
      "Quá dài".
    validation: Bắt buộc khi Đã đăng.
    ac: [AC16]
  20:
    name: Ô Meta description
    type: textarea
    content: Nhãn "Meta description", textarea 3 dòng kiểu .input, bộ đếm như [19].
    validation: Bắt buộc khi Đã đăng.
    ac: [AC16]
  21:
    name: Ô Đoạn giới thiệu
    type: textarea
    content: >-
      Nhãn "Đoạn giới thiệu", textarea 6 dòng; dòng trống tách đoạn. Hiện ở trang tour dưới phần chip (USR-TRIP02.8). Không bắt buộc.
    ac: [AC16]
  22:
    name: Ô Giá gồm
    type: textarea
    content: >-
      Nhãn "Giá đã gồm", textarea 5 dòng, gợi ý "Mỗi dòng một mục. Ví dụ: xe riêng và tài xế." Để trống thì phần này không hiện trên web.
    ac: [AC16]
  23:
    name: Ô Giá không gồm
    type: textarea
    content: >-
      Như [22], nhãn "Giá không gồm". Gợi ý "Ví dụ: vé tham quan, hướng dẫn viên." Để trống thì phần này không hiện trên web.
    ac: [AC16]
  24:
    name: Chữ của các dòng lịch trình tự do
    type: list
    content: >-
      Dưới [23], nhãn nhóm "Chữ của các dòng lịch trình" và một .input cho mỗi dòng loại Chữ tự do của [13], theo thứ tự của lịch trình, mỗi ô có nhãn "Dòng 3 · 12:00" (số dòng và giờ của dòng; không giờ thì chỉ số
      dòng), chữ viết ở ngôn ngữ của tab. Tối đa 120 ký tự mỗi ô (đề xuất; sa chốt trong plan).
    states:
      lịch trình không có dòng chữ tự do: Chữ muted "Lịch trình chưa có dòng chữ tự do." và không có ô nào.
      thêm hay bỏ dòng chữ tự do ở [13]: Ô tương ứng hiện hay mất ở cả sáu tab ngay, chữ của các dòng còn lại giữ nguyên.
    validation: >-
      Bản Đã đăng: mọi ô phải có chữ, lỗi "Nhập chữ cho dòng này." Bản Nháp lưu được khi còn thiếu (AC16).
    ac: [AC5, AC16]
  25:
    name: Nút "Lưu"
    type: button
    content: Nút chính btn--primary cao 40px cuối form; dưới 761px rộng hết khung.
    behavior: >-
      Kiểm toàn form, rồi lưu tour và cả 6 bản dịch qua api bằng token của admin. Thành công: [2] hiện "Đã lưu lúc <giờ> · web cập nhật sau vài giây"; tour mới ở trạng thái Ẩn và trang chuyển
      tới /day-trips/:tourId của nó. Web đổi trong 30 giây, không build lại hay deploy, theo cách của PCAR-52 (AC15).
    states:
      đang lưu: Chữ "Đang lưu…", nút bị khóa.
      lỗi kiểm dữ liệu: Không gì được lưu; hiện [5] và lỗi dưới từng ô sai (AC16).
      lỗi mạng: >-
        Như ADM-SET01.16: .alert dưới nút, "Chưa lưu được tour. Kiểm tra mạng rồi bấm Lưu lần nữa."; dữ liệu trong form giữ nguyên.
      không đăng nhập hay không có quyền: >-
        401 về ADM-AUTH01, đăng nhập xong quay lại trang này; 403 "Tài khoản này không có quyền sửa tour." Không gì đổi (AC18).
    ac: [AC15, AC16, AC18]
```

### ADM-TRIP03 · Thuê theo giờ

Một trang cho mọi gói thuê xe theo giờ, chung cho Huế, Đà Nẵng và Hội An. Bạn thêm, sửa, xóa và đổi thứ tự gói ngay trong danh sách, rồi một nút Lưu lưu cả danh sách. Gói không có trang riêng hay URL, nên xóa được, và không có bản dịch: tên gói ghép từ số giờ và km. Không có công tắc Hiện hay Ẩn: gói nào không muốn hiện thì xóa.

Mỗi gói là một khối nhiều ô, không phải một dòng của bảng rộng: ở 1280 px cạnh sidebar, một bảng có ba giá cho mỗi loại xe không đủ chỗ.

```text
ADM-TRIP03 · Thuê theo giờ · desktop 1440 px
+--------------------------------------------------------------------------------------------------+
| +----------------------+  [2] Chào buổi sáng   Đã lưu lúc 10:42 · web cập nhật     (^)           |
| | [1] Sidebar          |  [3] Thuê theo giờ                                                      |
| | Lantern Drivers      |      Gói và giá thuê xe theo giờ, chung cho Huế, Đà Nẵng và Hội An.     |
| | NỘI DUNG             |  [4] Có 1 lỗi, chưa lưu: Gói 2, Xe 7 chỗ, Giá vượt giờ: ...             |
| |    Tuyến xe          |  +------------------------------------------------------------------+   |
| |    Địa điểm          |  | [5] Các gói                                                      |   |
| |    Tour trong ngày   |  | [6] 1 [7] Số giờ [4__] [8] Giới hạn [50__] km [11](^)(v) [12](x) |   |
| |  > Thuê theo giờ     |  |     [13] Web hiện: 4 giờ · tối đa 50 km                          |   |
| | CÀI ĐẶT              |  |     [9] Xe 4 chỗ                                                 |   |
| |    Theme dịp lễ      |  |     Trọn gói [800.000__]  Vượt giờ [150.000_]  Vượt km [8.000__] |   |
| |    Tỷ giá            |  |     [10] Xe 7 chỗ                                                |   |
| |                      |  |     Trọn gói [1.000.000]  Vượt giờ [200.000_]  Vượt km [10.000_] |   |
| | (moon) Giao diện tối |  | --------------------------------------------------------------   |   |
| | Tài khoản            |  |   2 Số giờ [8__] Giới hạn [100_] km                 (^)(v)(x)    |   |
| +----------------------+  |     Xe 4 chỗ Trọn gói [1.300.000] Vượt giờ [___] Vượt km [___] |   |
|                           |     Xe 7 chỗ Trọn gói [_________] Vượt giờ [___] Vượt km [___] |   |
|                           |   (+ Thêm gói)                                                   |   |
|                           +------------------------------------------------------------------+   |
|                                                                                                  |
|                           [14] (Lưu)                                                             |
|                           [15] Chưa có gói nào. (+ Thêm gói)   (khi danh sách trống)             |
+--------------------------------------------------------------------------------------------------+
```

```text
ADM-TRIP03 · Thuê theo giờ · mobile 390 px
+--------------------------------------+
| (=) Thuê theo giờ            (^)     |
| [3] Thuê theo giờ                    |
| [4] Tóm tắt lỗi ở đầu trang          |
| +----------------------------------+ |
| | [5] Các gói                      | |
| | [6] Gói 1  [11](^)(v)  [12](x)   | |
| | [7] Số giờ [4___]                | |
| | [8] Giới hạn [50___] km          | |
| | [13] Web hiện: 4 giờ · 50 km     | |
| | [9] Xe 4 chỗ                     | |
| |     Trọn gói [800.000___] ₫      | |
| |     Vượt giờ [150.000___] ₫      | |
| |     Vượt km  [8.000_____] ₫      | |
| | [10] Xe 7 chỗ                    | |
| |     Trọn gói [1.000.000] ₫       | |
| |     Vượt giờ [200.000___] ₫      | |
| |     Vượt km  [10.000____] ₫      | |
| | ------------------------------   | |
| | Gói 2 ...                        | |
| | (+ Thêm gói)                     | |
| +----------------------------------+ |
| [14] (          Lưu          )       |
| [2] Đã lưu lúc 10:42 · web cập nhật  |
+--------------------------------------+
```

```yaml
screen: ADM-TRIP03
route: /hourly-car-hire
blocks:
  1:
    name: Sidebar
    type: nav
    content: Như ADM-ROUT01.1 của file này; mục "Thuê theo giờ" ở trạng thái đang xem.
    ac: [AC19]
  2:
    name: Thanh trên
    type: header
    content: >-
      Như ADM-ROUT01.2, lời chào, dòng trạng thái lưu "Đã lưu lúc 10:42 · web cập nhật sau vài giây" và nút "Xem trên web".
    ac: [AC19]
  3:
    name: Tiêu đề trang "Thuê theo giờ"
    type: heading
    content: >-
      H1 "Thuê theo giờ" như ADM-ROUT01.3, mô tả 14px muted rộng tối đa 70ch: "Gói và giá thuê xe theo giờ, chung cho Huế, Đà Nẵng và Hội An. Trang này không
      có bản dịch: tên gói ghép từ số giờ và km. Gói đã xóa và đã lưu không còn trên web."
    ac: [AC19]
  4:
    name: Tóm tắt lỗi
    type: alert
    content: >-
      .alert-summary như ADM-ROUT02.5, chỉ hiện khi lưu không được: dòng đậm "Có 1 lỗi, chưa lưu." rồi mỗi lỗi một link tới ô sai, như "Gói 2, Xe 7 chỗ, Giá vượt giờ: nhập giá trọn
      gói trước, hay xóa giá vượt."
    behavior: Lưu không được thì focus chuyển vào đây; bấm một lỗi thì focus về ô sai. Mỗi ô sai cũng có lỗi riêng ngay dưới nó.
    a11y: Ô sai có aria-invalid="true" và aria-describedby trỏ tới lỗi của nó.
    ac: [AC19]
  5:
    name: Thẻ "Các gói"
    type: card
    content: >-
      Thẻ .card, H2 "Các gói", mô tả 12.5px muted "Thứ tự ở đây là thứ tự trên web. Bấm Lưu để web đổi theo." Một ol các gói [6], ngăn nhau bằng vạch line; rồi nút "Thêm gói" (.btn, icon dấu
      cộng) ở cuối thẻ. "Thêm gói" thêm một gói trống ở cuối, focus vào ô Số giờ của nó. Không giới hạn số gói trong SPEC.
    states:
      đang tải: Hai khối khung xương (.skeleton), aria-busy="true".
      lỗi tải: >-
        .alert "Chưa tải được các gói. Kiểm tra mạng rồi thử lại." kèm nút "Thử lại"; api trả 401 thì về ADM-AUTH01, đăng nhập xong quay lại trang này; api trả 403 thì ADM-ERR02.
      trống: Như [15].
    ac: [AC19]
  6:
    name: Gói
    type: list item
    content: >-
      Một li, tiêu đề ẩn khỏi mắt "Gói 1" cho trình đọc màn hình. Hàng đầu: số thứ tự, [7], [8], rồi nút [11] và [12] ở cuối hàng; dưới hàng đầu là [13], dòng chữ cho biết tên gói trên web; rồi hai nhóm giá [9] và [10]. Từ 761px mỗi nhóm là một nhãn loại xe rồi ba ô cạnh nhau; dưới 761px mọi ô xếp một cột. Dòng xem trước tên gói là [13].
    ac: [AC19]
  7:
    name: Ô Số giờ
    type: input
    content: Nhãn "Số giờ", ô .input số nguyên (inputmode="numeric") rộng 96px, hậu tố "giờ".
    validation: Bắt buộc, số nguyên từ 1 tới 24. Lỗi "Nhập số giờ từ 1 đến 24."
    a11y: Hậu tố nằm trong nhãn truy cập của ô, "Số giờ, gói 1".
    ac: [AC19]
  8:
    name: Ô Giới hạn km
    type: input
    content: Nhãn "Giới hạn km", ô .input số nguyên rộng 120px, hậu tố "km".
    validation: Bắt buộc, số nguyên từ 1 tới 1.000. Lỗi "Nhập giới hạn km từ 1 đến 1.000."
    a11y: Hậu tố nằm trong nhãn truy cập của ô, "Giới hạn km, gói 1".
    ac: [AC19]
  9:
    name: Giá của xe 4 chỗ
    type: group
    content: >-
      Nhóm có nhãn "Xe 4 chỗ" (12.5px 600) và ba .field cạnh nhau: "Giá trọn gói" (hậu tố "₫"), "Giá mỗi giờ vượt" (hậu tố "₫/giờ"), "Giá mỗi km vượt" (hậu tố "₫/km"). Ô nhận "800000", "800.000" hay
      "800,000", rồi hiện "800.000" khi rời ô. Cả ba có thể để trống.
    validation: >-
      Mỗi giá là số nguyên từ 1.000 tới 100.000.000: "Nhập giá từ 1.000 đến 100.000.000 ₫." Không phải số: "Giá phải là một số." Giá vượt có mà giá trọn gói trống: lỗi ở ô giá vượt, "Nhập giá trọn gói trước,
      hay xóa giá vượt." Loại xe nào không có giá trọn gói thì web không hiện loại xe đó ở gói này.
    a11y: Nhóm role="group" có aria-labelledby trỏ tới nhãn; mỗi ô có nhãn truy cập nêu gói và loại xe, như "Giá trọn gói, Xe 4 chỗ, gói 1".
    ac: [AC19]
  10:
    name: Giá của xe 7 chỗ
    type: group
    content: Như [9], nhãn "Xe 7 chỗ".
    validation: >-
      Như [9]. Gói không có giá trọn gói nào, ở cả hai loại xe: lỗi ở nhóm [9], "Nhập ít nhất một giá trọn gói."
    ac: [AC19]
  11:
    name: Nút Lên và Xuống
    type: button
    content: >-
      Hai .icon-btn--sm (34px, vùng bấm 44px), icon mũi tên lên và xuống; "Lên" tắt ở gói đầu và "Xuống" tắt ở gói cuối bằng aria-disabled="true", mờ 45%.
    behavior: >-
      Đổi chỗ gói với gói kế ngay trong danh sách, chưa lưu; focus ở lại nút của gói vừa chuyển. Đổi thứ tự bằng nút, không kéo thả.
    a11y: >-
      aria-label "Chuyển gói 4 giờ, 50 km lên" và "… xuống"; sau mỗi lần bấm một vùng role="status" đọc "Gói 4 giờ, 50 km: vị trí 2 trên 3".
    ac: [AC19]
  12:
    name: Nút Bỏ gói
    type: button
    content: >-
      .icon-btn--sm với icon dấu x và aria-label "Bỏ gói 4 giờ, 50 km". Cạnh nút Lên và Xuống.
    behavior: >-
      Bỏ gói khỏi danh sách ngay, không hỏi, vì chưa lưu; bấm Lưu thì gói mất khỏi web trong 30 giây (AC19). Tải lại trang trước khi Lưu thì gói trở lại. Focus chuyển sang gói kế, hay sang nút "Thêm
      gói" khi không còn gói nào.
    ac: [AC19]
  13:
    name: Dòng xem trước tên gói
    type: text
    content: >-
      Dòng chữ muted 12.5px dưới hàng đầu của mỗi gói: "Web hiện: 4 giờ · tối đa 50 km", đổi theo [7] và [8]; trống khi một trong hai chưa hợp lệ.
    ac: [AC19]
  14:
    name: Nút "Lưu"
    type: button
    content: Nút chính btn--primary cao 40px dưới thẻ [5]; dưới 761px rộng hết khung.
    behavior: >-
      Kiểm toàn bảng, rồi lưu cả danh sách gói qua api bằng token của admin. Thành công: [2] hiện "Đã lưu lúc <giờ> · web cập nhật sau vài giây", và trong 30 giây trang thuê theo giờ của web hiện các gói ở 6
      ngôn ngữ (AC19). Lỗi kiểm dữ liệu: không gì được lưu, hiện [4] và lỗi dưới từng ô sai.
    states:
      đang lưu: Chữ "Đang lưu…", nút bị khóa.
      lỗi mạng: >-
        Như ADM-SET01.16: .alert dưới nút, "Chưa lưu được các gói. Kiểm tra mạng rồi bấm Lưu lần nữa."; dữ liệu trong form giữ nguyên.
      không đăng nhập hay không có quyền: >-
        401 về ADM-AUTH01, đăng nhập xong quay lại trang này; 403 "Tài khoản này không có quyền sửa gói thuê theo giờ." Không gì đổi (AC18).
    ac: [AC18, AC19]
  15:
    name: Trạng thái chưa có gói
    type: empty
    content: >-
      Thay danh sách trong [5], trong thẻ .card: icon đồng hồ, H2 "Chưa có gói nào", mô tả "Thêm gói đầu tiên để trang thuê theo giờ có bảng giá trên web. Khi chưa có gói, web báo chưa có gói và không
      cho khách tìm trang này trên Google.", và nút chính "Thêm gói".
    behavior: Nút thêm một gói trống vào danh sách và đưa focus vào ô Số giờ của nó.
    ac: [AC19]
```

## Design System

Cả mười màn hình là khung chữ, không có ảnh, nên không có giá trị đọc từ ảnh: mục này ghi những gì fe-dev cần thêm vào design system để dựng các màn hình theo token, và so với [docs/design-system/web.md](../../design-system/web.md) và [docs/design-system/admin.md](../../design-system/admin.md): "có" khi file đã có (hay đã có component dùng lại được ở `features/routes`), "mới" khi chưa. Mỗi mục "mới" là việc của Task "Design system của <app>" mà sa đặt đầu plan, nếu sa thấy cần một Task riêng. Epic này không thêm token nào.

**App:** web · **Design system của app:** docs/design-system/web.md

| Loại | Tên | Giá trị | Có hay mới |
|---|---|---|---|
| Màu | ink, ink-muted, ink-faint, surface, bg, bg-alt, line, blue, blue-hover, on-blue, blue-text, blue-strong, blue-tint, blue-bright, accent, accent-text | Như web.md. Viên chọn được chọn dùng blue-tint, blue-strong và blue-text, cặp đã được `design-system.test.ts` kiểm ở bốn tổ hợp theme; giờ của lịch trình blue-text trên bg | có |
| Màu | photo-shade, photo-sea | Như web.md: lớp tối dần dưới chữ của thẻ tour, dải màu ld-photo của ảnh bìa và ảnh của dòng lịch trình | có |
| Font | h2, h2-sm, lead, body, body-sm, label, eyebrow, caption, card-title | Như web.md. Giá VND ở thẻ giá và thẻ gói dùng h2-sm (26/32 800); tên gói là card-title 700 | có |
| Khoảng cách, bo góc, bóng | space-1 đến space-20, radius-md, radius-lg, radius-xl, radius-full, shadow-sm, shadow-lg, shadow-blue, focus-ring | Như web.md. Thẻ form và thẻ gói radius-lg, padding space-5; khoảng giữa các khối của trang tour space-12 (space-20 từ 900px) như trang tuyến | có |
| Kích thước | control-md, control-lg, tap-min, chip-h, stepper-btn, icon-sm đến icon-xl, timeline-dot, stop-photo | Như web.md. Ô của form control-md (46px), hàng Số khách control-lg (56px), nút nhắn tin control-lg | có |
| Điểm ngắt | 420, 600, 900, 1200 px | Như web.md. Form và danh sách gói đổi bố cục ở 600 và 900 | có |
| Chuyển động | dur-base, ease-out | Như web.md. Xe chạy dọc lịch trình bằng CSS thuần, chỉ transform; giảm chuyển động thì tắt | có |
| Component | Thẻ tour ld-route-card | Dùng lại thẻ của danh sách tuyến, không có nhãn kính "Airport pickup". Tên tour là H2 ở danh sách tour (USR-TRIP01.8) và H3 ở khối "More day trips from…" của trang tour (USR-TRIP02.26), như "More routes from…" của PCAR-52 | có |
| Component | Hàng thẻ vuốt ngang dưới 900px, lưới 3 cột từ 900px | Như khối "More routes from…" của USR-ROUT02.18: scroll-snap-type x mandatory, thẻ rộng 78% khung, cách space-3. Component `features/routes/components/more-routes.tsx` (chưa ghi ở web.md); fe-dev dùng lại cho USR-TRIP02.26, chữ H2 và các thẻ là tham số | có |
| Component | Thẻ giá ld-price-card, chip giá, ld-chip, ld-eyebrow, ld-checklist, ld-cta, ld-contactbar, ld-chat, link dạng thẻ ngang (return-trip-link), ld-steps ngoài | Như web.md và `features/routes/components`. Link dạng thẻ ngang dùng cho "Thuê xe theo giờ" ở USR-TRIP01.11; chữ eyebrow và tiêu đề là tham số | có |
| Component | Dòng lịch trình ld-timeline có giờ | `ld-timeline` của web.md thêm: giờ ở đầu dòng (`ld-timeline__time`, 15/20 700 blue-text, số cùng độ rộng), dòng Địa điểm (chấm đặc, ảnh, H3, mô tả) và dòng chữ tự do (chấm rỗng, giờ, dấu "·" và chữ 16/26 600). Không có mốc điểm đi và điểm đến riêng | mới |
| Component | Thẻ đặt chỗ ld-booking và ô của form ld-field | Thẻ surface viền line radius-lg padding space-5; ô có nhãn trên, ô nhập hay select cao control-md, bo radius-md, nền surface, viền line, focus-ring; lỗi: viền 2px accent-text, icon alert và chữ 13/18 600 ink bên dưới (như `ld-search__error`) | mới |
| Component | Nhóm chọn ld-choice | Radio gốc vẽ thành viên thuốc cao control-md; được chọn: nền blue-tint, viền 2px blue-text, chữ blue-strong 600, icon check 16px; focus-ring; không chỉ dựa vào màu | mới |
| Component | Bộ tăng giảm trên nền đặc ld-stepper--solid | `ld-stepper` của web.md với nút tròn nền bg-alt và viền line thay cho liquid-sheen (nền surface đặc không có kính để sáng lên) | mới |
| Component | Thẻ gói ld-package | Thẻ surface viền line radius-lg padding space-5; tên gói H3 card-title 700; các khối giá theo loại xe, hai cột từ 600px, một cột dưới đó ngăn bằng vạch line; dòng giá vượt body-sm | mới |
| Component | Menu chính, menu mobile, footer | Thêm mục "Day trips" ở `MAIN_MENU_ITEMS`, và cột "Popular day trips" ở footer; lưới footer 5 cột từ 900px | có |
| Icon | clock, pin, car, users, check, x, arrow-left, arrow-right, calendar, alert, chat, route, minus, plus | Như web.md, `icon.tsx`; không thêm icon web nào | có |

**App:** admin · **Design system của app:** docs/design-system/admin.md

| Loại | Tên | Giá trị | Có hay mới |
|---|---|---|---|
| Màu, bố cục | ink, muted, accent, accent-text, accent-soft, accent-grad, good, bad, bad-soft, card, card-2, card-3, line, line-2, side-w, side-rail, max, gap, điểm ngắt 761 và 1280 | Như admin.md; không thêm token nào | có |
| Component | Sidebar, nav-item, Top bar, Card, Page head, Drawer | Như admin.md; sidebar thêm mục "Tour trong ngày" và "Thuê theo giờ" | có |
| Component | .btn, .btn--sm, .icon-btn--sm, .pill, .seg, .switch, .input, .select, .textarea, .field, .field__suffix, .field__hint, .field__counter, .alert, .alert-summary, .back-link, .skeleton | Như admin.md. Hậu tố mới chỉ là chữ: "giờ", "₫/giờ", "₫/km" | có |
| Component | Tab ngôn ngữ .tabs, ô tải ảnh .upload, danh sách .rows | Như admin.md: dùng lại ở form tour và danh sách tour | có |
| Component | Dòng lịch trình có thể sắp xếp (giờ, loại, địa điểm hay chữ, Lên, Xuống, Bỏ) | Một ol trong .card; mỗi dòng dùng .input, .seg, .select, .icon-btn--sm; từ 1280px một hàng lưới, dưới đó nhiều hàng. Là component của feature tour, như `route-stops.tsx`; không có class dùng chung | mới |
| Component | Khối gói thuê theo giờ (số giờ, km, hai nhóm giá) | Một ol trong .card; mỗi gói là một khối: hàng đầu số giờ, km và nút, rồi hai hàng giá của hai loại xe, mỗi hàng ba .field | mới |
| Icon | compass, clock | Cùng bộ nét 24px của component Icon, cho mục "Tour trong ngày" và "Thuê theo giờ" của sidebar; `clock` còn dùng ở trạng thái chưa có gói. Các icon route, mapPin, plus, arrowUp, arrowDown, arrowLeft, x, image đã có | mới |

## Open Questions

Không còn câu hỏi mở. Ngày 2026-12-19 bạn đồng ý mọi đề xuất của sáu câu Q1–Q6 của file này (không phải Q1–Q6 của SPEC). Các quyết định đã ghi vào chỗ của chúng:

- Câu Q1 (footer 5 cột từ 900px, "Popular day trips" ở cột 3): USR-HOME01.16 và USR-HOME01.31.
- Câu Q2 (trang tour không có khối "More day trips from…"): bị thay bởi Q7 của seo, mà bạn cũng đồng ý ngày 2026-12-19 (link ngang giữa các tour cùng thành phố, AC21). Trang tour có khối đó, ở USR-TRIP02.26; phần mở đầu của USR-TRIP02 nói điều này.
- Câu Q3 (trang thuê theo giờ không có thanh liên hệ cố định ở đáy): USR-TRIP03.23.
- Câu Q4 (USD của giá mỗi km vượt hiện hai chữ số thập phân khi dưới 10 đô): USR-TRIP03.11.
- Câu Q5 (dòng lịch trình chữ tự do báo lỗi khi không ngôn ngữ nào có chữ; bản Đã đăng cần chữ ở ngôn ngữ của nó): ADM-TRIP02.14 và ADM-TRIP02.24.
- Câu Q6 (link thuê theo giờ vẫn hiện ở danh sách tour trống khi đã có gói): USR-TRIP01.11.

Các câu trả lời cho Q4, Q5 và Q6 thêm điều mà spec.md chưa nói (cách hiện USD của giá vượt km; khi nào dòng chữ tự do báo lỗi; link ở danh sách trống): ux đã nhờ ba cập nhật spec.md bằng comment `Cần ba:` trên PCAR-104, và ba đã làm. Q1 và Q3 không đổi điều gì trong spec.md. Q2 không còn đúng: seo đề xuất khối "More day trips from…" (Q7), spec.md có khối đó ở quyết định "Tour khác cùng thành phố" và AC21, và USR-TRIP02.26 vẽ nó.

Ghi chú về các quyết định của ux (không phải câu hỏi):

- Hai form WhatsApp: ô Loại xe là nhóm radio hai viên thay cho select, vì chỉ có hai lựa chọn nên một lần chạm đủ và cả hai thấy luôn; ô Gói của trang thuê theo giờ là select, vì số gói admin quyết định và không giới hạn.
- Form WhatsApp của trang tour nằm cạnh các thẻ giá từ 900px, dưới thẻ giá trên điện thoại, không dính khi cuộn và không có hàng nút liên hệ cạnh giá như USR-ROUT02.12: form thay hàng đó. Trang vẫn có các nút liên hệ đã có ở USR-TRIP02.23 và .25 và ở header.
- Tên tour trong admin theo ngôn ngữ của admin, rồi bản en, rồi bản đầu tiên có tên (ADM-TRIP01.8), vì tour Nháp chưa chắc có bản dịch ở ngôn ngữ của admin.
- Đường dẫn của web (`/day-trips`, `/hourly-car-hire`) và chữ menu "Day trips" là đề xuất đã được bạn đồng ý ở SPEC (câu Q3 của SPEC); seo xác nhận theo từ khóa ở mục SEO trước cổng ①. Nếu seo đổi, ux sửa các khối ghi `/day-trips` và "Day trips" ở file này, và mã màn hình không đổi.
- Mọi chữ giao diện trong khung là bản nháp tiếng Anh; seo chốt chữ en và vi ở mục SEO, bản ko, zh, ja, fr dịch từ en bằng AI và bạn duyệt, như PCAR-52.
- Mã màn hình mới nằm trong vùng TRIP đã duyệt ở PCAR-8, nên bạn không phải duyệt tiền tố hay vùng nào thêm; sáu hàng mới đã vào [docs/design-system/screens.md](../../design-system/screens.md).
