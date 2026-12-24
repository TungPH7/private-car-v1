# Design: Tuyến và giá: trang tuyến có SEO, giá xe 4 và 7 chỗ, thanh nhắn WhatsApp ở trang chủ

> **Epic:** PCAR-52 · **Jira:** https://phunghuutung12b4.atlassian.net/browse/PCAR-52 · **Spec:** docs/specs/PCAR-52/spec.md · **Status:** Approved 2026-12-12
>
> **Figma version:** none

Epic này chưa có thiết kế trong Claude Design hay Figma, nên ux vẽ cả tám màn hình bằng khung chữ ASCII, theo design system Lantern Drivers Web ([docs/design-system/web.md](../../design-system/web.md)) và giao diện `cirrel` của admin ([docs/design-system/admin.md](../../design-system/admin.md)). Bố cục lấy từ ý tưởng bằng lời ở mục Constraints › Thiết kế của Epic (các mẫu Pinterest bạn chọn ngày 2026-12-12): chỉ lấy cách bố cục, không lấy ảnh, chữ, logo hay màu của mẫu nào. Khi một ý tưởng khác phạm vi của SPEC, SPEC thắng: không có dải cam kết, không có chip "tuyến phổ biến", thẻ tuyến hiện giá của cả hai loại xe.

Cách đọc:

- **Giá trị** viết bằng tên token của design system (`space-4`, `radius-xl`, `blue-text`…) và con số px của nó khi cần so; đây là khung chữ, không phải ảnh, nên fe-dev dựng theo token, không theo con số ước lượng. Chỗ nào không có token thì ghi là "mới" ở mục Design System.
- **Chữ giao diện** trong YAML (nhãn, tiêu đề, nút, ghi chú) là bản nháp tiếng Anh, kèm bản tiếng Việt ở nơi cần, để dựng bố cục. seo chốt chữ ở mục SEO của SPEC; bản ko, zh, ja, fr dịch từ bản en bằng AI và bạn duyệt, như quyết định của PCAR-8. Chữ "Price per car, not per person." ở trang tuyến đã được bạn xác nhận là đúng: giá tính theo xe.
- **USR-HOME01** đã có từ PCAR-8: file này chỉ vẽ các khối Epic này thêm hay đổi, và giữ số khối của PCAR-8 cho khối đã có ([3] menu chính, [16] cột "Popular routes"). Thanh tìm chuyến USR-HOME01.13 của PCAR-8 bỏ ở Epic này, số 13 không dùng lại; thanh nhắn tin là các khối [22] đến [29], menu mobile có thêm [30]. Mọi khối khác của trang theo [design.md của PCAR-8](../PCAR-8/design.md).
- **Trang 404** của trang tuyến là USR-ERR01 của PCAR-8, không đổi: slug không có, hay ngôn ngữ chưa có bản dịch Đã đăng, trả 404 như AC27.
- **Admin:** khung (sidebar, thanh trên, tài khoản) theo ADM-SET01 của PCAR-8, cộng các mục mới của sidebar ở ADM-ROUT01.1. Mọi trang mới dùng chung cách lưu của ADM-SET01.16 (đang lưu, lỗi, 401 về ADM-AUTH01, 403 báo không có quyền) và dòng "Đã lưu lúc <giờ>" của ADM-SET01.10.

## Screens

| Code | Name | Route | User story | Kind | App |
|---|---|---|---|---|---|
| USR-HOME01 | Trang chủ | `/{locale}` | Thanh nhắn WhatsApp ở trang chủ (AC1 đến AC12); Danh sách tuyến: menu chính và cột "Popular routes" (AC15) | ASCII | web |
| USR-ROUT01 | Danh sách tuyến | `/{locale}/routes` | Danh sách tuyến (AC13, AC14); Giá bằng VND và USD (AC24, AC25) | ASCII | web |
| USR-ROUT02 | Trang tuyến | `/{locale}/routes/{slug}` | Trang của một tuyến (AC16 đến AC22); Đón sân bay (AC23); Giá bằng VND và USD (AC24, AC25); Trang tuyến trên Google (AC28, AC31) | ASCII | web |
| ADM-ROUT01 | Tuyến xe | `/routes` | Tuyến xe trong admin (AC38, AC39, AC42, AC43) | ASCII | admin |
| ADM-ROUT02 | Thêm hoặc sửa tuyến | `/routes/:routeId` | Tuyến xe trong admin (AC40, AC41, AC44) | ASCII | admin |
| ADM-ROUT03 | Địa điểm | `/places` | Địa điểm trong admin (AC35, AC38) | ASCII | admin |
| ADM-ROUT04 | Thêm hoặc sửa địa điểm | `/places/:placeId` | Địa điểm trong admin; Đón sân bay (AC35 đến AC37, AC44) | ASCII | admin |
| ADM-SET02 | Tỷ giá | `/settings/exchange-rate` | Tỷ giá USD trong admin (AC44, AC45) | ASCII | admin |

Mã mới dùng vùng ROUT và SET đã duyệt ở PCAR-8, không thêm tiền tố hay vùng nào; chúng đã có trong [docs/design-system/screens.md](../../design-system/screens.md). `/routes/new` là cùng màn hình ADM-ROUT02 với form trống, `/places/new` là ADM-ROUT04 với form trống.

## Flow

```mermaid
%%{init: {"themeVariables": {"lineColor": "#8b95a7", "signalColor": "#8b95a7", "actorLineColor": "#8b95a7"}}}%%
flowchart LR
  USR-HOME01[USR-HOME01 Trang chủ] -->|"[3] Routes"| USR-ROUT01[USR-ROUT01 Danh sách tuyến]
  USR-HOME01 -->|"[16] Popular routes"| USR-ROUT02[USR-ROUT02 Trang tuyến]
  USR-ROUT01 -->|"[6] Thẻ tuyến"| USR-ROUT02
  USR-ROUT02 -->|"[3] All routes"| USR-ROUT01
  USR-ROUT02 -->|"[1] Ngôn ngữ chưa có bản dịch"| USR-ROUT01
  USR-ROUT02 -->|"[17] Chiều ngược lại"| USR-ROUT02
  USR-ROUT02 -->|"[18] Tuyến khác cùng điểm đi"| USR-ROUT02
  ADM-ROUT01[ADM-ROUT01 Tuyến xe] -->|"[4] Thêm tuyến"| ADM-ROUT02[ADM-ROUT02 Thêm hoặc sửa tuyến]
  ADM-ROUT01 -->|"[8] Tên tuyến"| ADM-ROUT02
  ADM-ROUT02 -->|"[3] Tuyến xe"| ADM-ROUT01
  ADM-ROUT01 -->|"[1] Địa điểm"| ADM-ROUT03[ADM-ROUT03 Địa điểm]
  ADM-ROUT01 -->|"[1] Tỷ giá"| ADM-SET02[ADM-SET02 Tỷ giá]
  ADM-ROUT02 -->|"[7] Thêm địa điểm"| ADM-ROUT03
  ADM-ROUT03 -->|"[4] Thêm địa điểm"| ADM-ROUT04[ADM-ROUT04 Thêm hoặc sửa địa điểm]
  ADM-ROUT03 -->|"[6] Tên địa điểm"| ADM-ROUT04
  ADM-ROUT04 -->|"[3] Địa điểm"| ADM-ROUT03
  ADM-ROUT04 -->|"[18] Tuyến đang dùng"| ADM-ROUT02
  ADM-SET02 -->|"[1] Tuyến xe"| ADM-ROUT01
```

## Screen Details

### USR-HOME01 · Trang chủ

Hai việc của Epic này trên trang chủ: **thanh nhắn tin** trong hero, thay thanh tìm chuyến "See prices" (USR-HOME01.13 của PCAR-8); và **mục "Routes"** ở menu chính, menu mobile và cột "Popular routes" của footer, vì menu chính và footer chỉ hiện link tới trang đã có (AC6 của PCAR-8).

Thanh nhắn tin là tấm kính lỏng `ld-glass-liquid` nằm trên dải ảnh ở đáy hero, đúng chỗ thanh tìm chuyến của PCAR-8: ảnh phong cảnh ở dưới, tấm kính nổi trên nó. Hero vẫn cao tối thiểu 100svh, chữ không bao giờ nằm trên dải ảnh ở đáy, và hero không có thêm ảnh hay JS nào, nên H1 vẫn là LCP và CLS vẫn 0. Epic 12 làm hero đầy đủ, và xét lại chip "tuyến phổ biến" cùng lúc.

```text
USR-HOME01 · Trang chủ · desktop 1440 px
+----------------------------------------------------------------------------------------------+
| +------------------------------------------------------------------------------------------+ |
| | Lantern Drivers        [3] Routes                  (moon)  (EN v)  (Chat with us)        | |
| +------------------------------------------------------------------------------------------+ |
|                                                                                              |
| (chip) Da Nang - Hoi An - Hue                                                                |
| Private car with driver across Central Vietnam              (ảnh hero như PCAR-8)            |
| Đoạn mô tả (USR-HOME01.11)                                                                   |
|                                                                                              |
| +------------------------------------------------------------------------------------------+ |
| | [22] Thanh nhắn tin, kính lỏng, trên dải ảnh ở đáy hero                                  | |
| | [23] Từ    [24] [25] Đến    [26] Thời gian đón           [28] Số khách [29]              | |
| | [Da Nang..](<->)[Hoi An...][dd/mm/yyyy --:-- (lịch)]   (-) 2 (+)     (Nhắn WhatsApp)     | |
| |                             [27] Lỗi giờ đón                                             | |
| +------------------------------------------------------------------------------------------+ |
|                                                                                              |
| Footer (USR-HOME01.14, .15)                   [16] POPULAR ROUTES                            |
| Lantern Drivers                               Da Nang Airport -> Hoi An                      |
| Mô tả, nút app chat                           Hue -> Hoi An                                  |
|                                               ... tối đa 5 tuyến                             |
+----------------------------------------------------------------------------------------------+
```

```text
USR-HOME01 · Trang chủ · thanh nhắn tin 540 px (420 đến 599 px)
+--------------------------------------------------------------+
| [22] Thanh nhắn tin, kính lỏng, lưới 2 × 2, không icon tròn  |
| [23] Từ                    [24] [25] Đến                     |
| [Da Nang Airport__________](<->)[Hoi An____________________] |
| [26] Thời gian đón (giờ VN)               [28] Số khách      |
| [dd/mm/yyyy --:-- (lịch)_______________]  (-) 2 (+)          |
| [27] Lỗi giờ đón (dưới ô Thời gian đón, khi có lỗi)          |
| (                    [29] Nhắn WhatsApp                    ) |
| Từ 600 đến 899 px: như hình, có icon tròn ở đầu mỗi ô        |
+--------------------------------------------------------------+
```

```text
USR-HOME01 · Trang chủ · mobile 390 px
+----------------------------------+
| Header (USR-HOME01.1 đến .7)     |
| (chip) Da Nang - Hoi An - Hue    |
| H1 Private car with driver       |
| across Central Vietnam           |
| Đoạn mô tả                       |
| +------------------------------+ |
| | [22] Thanh nhắn tin          | |
| | [23] Từ                      | |
| | [Da Nang Apt_____________]   | |
| |                  [24] (<->)  | |
| | [25] Đến                     | |
| | [Hoi An__________________]   | |
| | [26] Thời gian đón (giờ VN)  | |
| | [dd/mm/yyyy --:--________]   | |
| | [27] Lỗi: giờ đón đã qua     | |
| | [28] Số khách      (-) 2 (+) | |
| | [29] (    Nhắn WhatsApp    ) | |
| +------------------------------+ |
| [16] POPULAR ROUTES              |
| Da Nang Airport -> Hoi An        |
| Hue -> Hoi An ... tối đa 5       |
+----------------------------------+
```

```text
USR-HOME01 · Trang chủ · mobile 390 px, menu mở
+----------------------------------+
| Lantern Drivers              (X) |
| ------------------------------   |
| [30] Routes                  >   |
| ------------------------------   |
| LANGUAGE   6 ngôn ngữ (PCAR-8)   |
| THEME      (sáng) (tối) (máy)    |
| (       Chat with us         )   |
+----------------------------------+
```

```yaml
screen: USR-HOME01
route: /{locale}
blocks:
  3:
    name: Menu chính (Routes)
    type: nav
    content: >-
      Như USR-HOME01.3 của PCAR-8, nay hiện, với một mục "Routes" (chữ theo ngôn ngữ trang) trỏ /{locale}/routes. Các
      mục Day trips, Fleet, Reviews, Travel guide vẫn chờ Epic của chúng (AC6 của PCAR-8). Link 15px 600 màu ink, vùng
      bấm cao 44px; link của trang đang xem, tức danh sách tuyến và mọi trang tuyến, màu blue-text. Chỉ có từ 900px;
      dưới 900px mục này nằm ở [30].
    states:
      đang xem: Mục có aria-current="page" ở USR-ROUT01 và USR-ROUT02.
    a11y: Thẻ nav có aria-label "Main", viết theo ngôn ngữ trang.
    ac: [AC15]
  16:
    name: Cột "Popular routes"
    type: list
    content: >-
      Cột của footer như USR-HOME01.16 của PCAR-8, nay hiện: nhãn eyebrow "Popular routes" (13px 700 viết hoa, .08em,
      màu ink), rồi tối đa 5 link 15px màu ink-muted, rê chuột thì ink, cách nhau space-2. Chữ link là "điểm đi →
      điểm đến" ở ngôn ngữ trang (seo có thể đổi, ở mục SEO), trỏ trang tuyến, theo thứ tự của admin. Lưới footer
      giữ 4 cột như PCAR-8; hai cột chưa có để trống, không dồn lại, để cột này không nhảy chỗ khi Epic khác thêm
      cột. Dưới 900px hai cột, như PCAR-8.
    states:
      không có tuyến hiện ở ngôn ngữ trang: Không hiện cả cột, kể cả nhãn (AC14).
      hơn 5 tuyến: Chỉ 5 tuyến đầu.
    a11y: Cột là thẻ nav có aria-label "Popular routes", nhãn nhìn thấy cùng chữ.
    ac: [AC14, AC15]
  22:
    name: Thanh nhắn tin
    type: form
    content: >-
      Kính lỏng ld-glass-liquid (token ở mục Design System; giá trị sáng lấy từ prototype của thanh tìm chuyến PCAR-8,
      giá trị tối do ux đề xuất và bạn đã đồng ý; bạn nhìn thanh ở chế độ tối trên Development trước khi lên
      Production). Từ 900px: một hàng, viên thuốc radius-full, padding space-2 space-2 space-2 space-4, các ô cách
      space-1; cột của [26] và [28] rộng theo nội dung của chúng, [23] và [25] chia đều phần còn lại, rồi cột của [29]
      (grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) auto auto auto), để [26] hiện đủ ngày, tháng, năm và
      giờ:phút ở mọi trình duyệt và ngôn ngữ (AC12); nằm trong dải ảnh ở đáy hero, cách mép dưới hero
      space-10, hai mép theo cột 1200px. 420px đến 899px: lưới 2 × 2 (Từ và Đến, rồi Thời gian đón và Số khách), nút
      rộng hết khung ở hàng 3, radius-xl, padding space-2. Hàng 1 chia đều cho [23] và [25]; hàng 2 không chia đều:
      cột của [28] rộng theo nội dung của nó, [26] lấy phần còn lại của hàng, để [26] hiện đủ ngày, tháng, năm và
      giờ:phút ở mọi trình duyệt và ngôn ngữ (AC12). Ở 420px hàng 2 chỉ có 368px, mà ngày giờ cần 225px ở Firefox, nên
      chia đôi không đủ chỗ; giữ cả icon thì hai ô của hàng 2 cần 501px (đo ở PCAR-135). Vì vậy từ 420px đến 599px bỏ
      icon tròn của cả bốn ô, như ở 900px đến 1199px, và ở 420px đến 479px đệm ngang của [26] và [28] hẹp hơn đệm
      chuẩn của ô: bậc nhỏ nhất của thang space mà [26] vẫn hiện đủ ở sáu ngôn ngữ trên Firefox; fe-dev chọn bậc và ghi
      vào web.md. Từ 600px đến 899px ô giữ icon tròn. Thanh không cao thêm so với lưới 2 × 2 trước đây (218px ở 420px
      đến 599px), nên hero không cao thêm. Dưới 420px: một cột, xếp [23], [25], [26], [28], rồi nút. Trên điện thoại thanh nằm trong luồng, ngay dưới đoạn mô tả, cách space-6, nên hero cao hơn một màn hình khi màn
      hình thấp, như PCAR-8.
    behavior: >-
      Là một form. Enter trong ô Thời gian đón hay Số khách gửi form như bấm [29]. Enter trong ô Từ hay Đến chọn gợi ý
      khi danh sách đang mở, không thì chuyển focus sang ô kế, không gửi, để khách không mở WhatsApp khi mới gõ xong ô
      đầu. Chữ khách nhập chỉ đi vào tham số text của link wa.me, đã mã hóa URL; không vào GA4, Google Ads hay log.
    states:
      không có số WhatsApp hợp lệ: >-
        Không render cả thanh. Hero như trước Epic này, dải ảnh ở đáy vẫn giữ (AC10).
      kính đặc: >-
        Khi máy bật giảm độ trong suốt, giảm chuyển động, hay là máy yếu (class ld-solid): nền surface đặc, bỏ blur,
        giữ viền và bóng; không gì đổi cỡ hay chỗ (AC1).
    a11y: >-
      Thẻ form có aria-label "Book a private car on WhatsApp" viết theo ngôn ngữ trang, không phải role="search". Thanh
      có trong HTML của server, không chờ JS để hiện (AC1). Nhãn và chữ trong ô luôn màu ink để giữ 4.5:1 trên kính.
    ac: [AC1, AC10, AC12]
  23:
    name: Ô Từ
    type: input
    content: >-
      ld-search__field: một label bao icon ghim tròn 40px (nền liquid-sheen; ẩn ở 900px đến 1199px, như prototype
      PCAR-8, và ở 420px đến 599px, PCAR-135), nhãn "From" 13px/18px màu ink, rồi input type="text" 15px/20px 600 màu ink, không viền, nền trong
      suốt. Placeholder "City, airport or hotel" (vi "Thành phố, sân bay hoặc khách sạn") cũng màu ink, đậm 400: màu
      nhạt hơn không đủ 4.5:1 trên kính. Ô cao tối thiểu 56px, nên vùng bấm trên điện thoại hơn 44px. Từ 900px chữ
      của ô là phần còn lại của hàng sau [26], [28] và [29], hẹp hơn lưới đều: khoảng 97 đến 160px ở 1440px và 67 đến
      122px ở 900px, tùy ngôn ngữ (đo ở PCAR-99). Placeholder hay giá trị dài hơn kết thúc bằng dấu ba chấm; tên đầy
      đủ có trong gợi ý của datalist. Từ 420px đến 899px [23] và [25] chia đều hàng 1; từ 420px đến 599px, không có icon,
      chữ của ô dài hơn trước và quy tắc dấu ba chấm giữ nguyên (PCAR-135).
    behavior: >-
      Gõ tự do. Gợi ý bằng datalist gốc, nằm trong HTML của server: tên các địa điểm là điểm đi hay điểm đến của các
      tuyến hiện ở ngôn ngữ trang, viết ở ngôn ngữ đó (AC4). Khách vẫn gõ được nơi không có trong gợi ý, và tin dùng
      nguyên chữ đó. Ô khớp một sân bay thì tin có thêm dòng số hiệu chuyến bay (AC5); ô không đổi hình dạng khi
      khớp. Rê chuột: nền liquid-sheen. Focus: focus-ring quanh ô.
    states:
      chưa có tuyến hiện ở ngôn ngữ trang: >-
        Thanh vẫn hiện (khi có số WhatsApp hợp lệ) với danh sách gợi ý trống; ô vẫn gõ tự do (AC4, AC6).
    validation: >-
      Không bắt buộc (AC6). Cắt khoảng trắng đầu và cuối khi dựng tin. Tối đa 100 ký tự (đề xuất; sa chốt giới hạn
      trong plan, để link wa.me không quá dài).
    a11y: Nhãn gắn với input bằng label bao ngoài; autocomplete="off"; enterkeyhint="next".
    ac: [AC4, AC5, AC6, AC12]
  24:
    name: Nút đổi chiều ⇄
    type: button
    content: >-
      Nút tròn 32px nền liquid-sheen, viền rim-low, icon hai mũi tên ngược chiều 16px. Từ 900px nằm đè lên vạch ngăn
      giữa [23] và [25], căn giữa theo chiều dọc. Ở lưới 2 × 2 nằm chỗ giáp hai cột của hàng 1. Dưới 420px nằm sát
      mép phải, giữa [23] và [25]. Vùng bấm nới ra 44px mà không đổi cỡ nhìn thấy. Từ 420px hai cột của [23] và [25]
      bằng nhau, kể cả khi hàng 2 chia khác (PCAR-135), nên nút vẫn nằm đúng vạch giữa hai ô.
    behavior: Đổi chữ giữa [23] và [25] (AC9). Focus ở lại nút; không gì khác đổi.
    a11y: button type="button"; aria-label "Swap From and To" viết theo ngôn ngữ trang.
    ac: [AC9, AC12]
  25:
    name: Ô Đến
    type: input
    content: Như [23], nhãn "To", icon cờ, placeholder như [23].
    behavior: Như [23], gợi ý cùng danh sách.
    validation: Như [23].
    a11y: Như [23].
    ac: [AC4, AC6, AC12]
  26:
    name: Ô Thời gian đón
    type: input
    content: >-
      Như [23] với icon lịch và input type="datetime-local". Nhãn "Pickup time (VN time)" (vi "Thời gian đón (giờ VN)"):
      giờ là giờ ở nơi đón, tức giờ Việt Nam, nên nhãn ghi điều đó cho khách ở nước khác. Cách hiện ngày giờ là của
      trình duyệt, không phải của ngôn ngữ trang, và danh sách gợi ý của datalist ở các ô Từ và Đến cũng do trình
      duyệt vẽ. Bạn đã đồng ý dùng ô gốc ở Epic này; nếu sau khi xem bạn thấy chưa đẹp, bộ chọn ngày giờ và gợi ý tự
      dựng là một Task riêng ở sau. Từ 900px cột của ô này rộng theo nội dung của input datetime-local: ngày, tháng,
      năm và giờ:phút hiện đủ, không bị cắt, ở cả khuôn trống lẫn giá trị khách chọn, trên Chromium, Firefox và WebKit,
      ở cả sáu ngôn ngữ (AC12). Bề rộng cột do một mình ô [26] quyết: [27] xuống dòng trong bề rộng đó và không làm cột
      rộng thêm. Ở Firefox cột rộng thêm chừng 16px khi khách chọn giá trị (đo: 210px khi trống, 223 đến 226px khi có
      giá trị), [23] và [25] hẹp lại theo; việc này xảy ra sau thao tác của khách nên không tính vào CLS. Từ 420px đến
      899px cột của ô này không rộng theo nội dung: nó lấy phần còn lại của hàng 2 sau cột của [28], và ngày, tháng,
      năm và giờ:phút vẫn hiện đủ, ở cả khuôn trống lẫn giá trị khách chọn, trên Chromium, Firefox và WebKit, ở cả sáu
      ngôn ngữ (AC12). Ngày giờ đã chọn cần 194px ở Chromium và 225px ở Firefox (đo ở PCAR-135). Từ 420px đến 599px ô
      không có icon lịch tròn, và ở 420px đến 479px đệm ngang hẹp hơn, như [22]; từ 600px ô giữ icon. [27] xuống dòng
      trong bề rộng của ô, như từ 900px.
    behavior: >-
      Mở bộ chọn ngày giờ gốc. Lúc hydrate, client đặt min bằng bây giờ theo giờ Việt Nam (Asia/Ho_Chi_Minh), không theo
      giờ của máy khách (AC7). Để trống được (AC6). Giờ khách nhập vào tin theo quy ước ngày giờ của ngôn ngữ trang,
      đồng hồ 24 giờ, không ghi múi giờ.
    validation: >-
      Thời điểm trước lúc này theo giờ Việt Nam: bấm [29] thì hiện [27], focus về ô này, WhatsApp không mở và không gửi
      sự kiện (AC7, AC11). Đổi sang giá trị hợp lệ thì [27] ẩn.
    a11y: Như [23]; khi lỗi, aria-invalid="true" và aria-describedby trỏ tới [27].
    ac: [AC6, AC7, AC12]
  27:
    name: Lỗi của ô Thời gian đón
    type: text
    content: >-
      "Pickup time has passed. Choose a later time (Vietnam time)." Hàng riêng ngay dưới [26]: icon dấu chấm than 16px
      màu accent-text, chữ 13px/18px 600 màu ink; ô [26] có gạch dưới 2px màu accent-text. Thông tin không chỉ bằng màu:
      có icon và chữ. Không chiếm chỗ khi không có lỗi. Lỗi hiện sau khi khách bấm, nên không tính vào CLS.
    a11y: role="alert", để trình đọc màn hình đọc ngay khi lỗi hiện.
    ac: [AC7]
  28:
    name: Ô Số khách
    type: stepper
    content: >-
      Nhãn "Passengers", rồi nhóm: nút "−" tròn 32px, số 15px/20px 600 (input type="number", min 1, max 20, bỏ mũi tên
      gốc, rộng vừa hai chữ số), nút "+" tròn 32px; icon người tròn 40px ở bên trái (ẩn ở 420px đến 599px và ở 900px
      đến 1199px). Mặc định 2. Từ 420px cột rộng theo nội dung của nhãn và nhóm tăng giảm, và [26] lấy phần còn lại
      của hàng 2; ở 420px đến 479px đệm ngang của ô hẹp hơn đệm chuẩn, như [26] (PCAR-135).
    behavior: >-
      Bấm "−" hay "+" đổi 1 trong khoảng 1 đến 20; sửa tay được, giá trị ngoài khoảng về 1 hay 20 khi rời ô (AC8).
      "−" tắt ở 1 và "+" tắt ở 20: aria-disabled="true", mờ 45%, bấm không làm gì, và focus không mất (không dùng
      thuộc tính disabled).
    a11y: >-
      Nhóm role="group" có aria-labelledby trỏ tới nhãn. Hai nút có aria-label "Fewer passengers" và "More
      passengers", aria-controls trỏ tới input; vùng bấm nới ra 44px.
    ac: [AC8, AC12]
  29:
    name: Nút "Nhắn WhatsApp"
    type: button
    content: >-
      Nút chính ld-btn--primary cỡ lg: cao 56px, padding 0 space-6, nền blue, chữ on-blue 15px/20px 600, bóng
      shadow-blue, icon bong bóng chat 18px đứng trước chữ, như nút "Chat with us" của USR-HOME01.6 (logo WhatsApp
      chính thức của các app chat làm cùng ở Epic 8, để chỉ thay ở một chỗ). Chữ "Message on WhatsApp" (vi "Nhắn WhatsApp"). Từ 900px nằm cuối hàng; dưới 900px
      rộng hết khung.
    behavior: >-
      Gửi form. Khi hợp lệ, mở tab mới tới https://wa.me/<số của cấu hình>?text=<tin đã mã hóa URL> bằng window.open ngay
      trong lần bấm, với noopener (AC2, AC3, AC5, AC6), rồi gửi generate_lead với lead_source whatsapp và lead_location
      riêng của thanh này, không chờ sự kiện, không mang chữ khách nhập (AC11). Khi [26] không hợp lệ thì không mở và
      không gửi sự kiện. Đề xuất: trước khi JS tải xong, nút là link tới wa.me/<số> không có tin, để khách bấm sớm vẫn
      mở được WhatsApp; sa chốt trong plan.
    states:
      hover: Nền blue-hover.
      active: Thu về 0.97.
      focus: focus-ring.
    a11y: Có chữ ẩn khỏi mắt "(opens in a new tab)" sau chữ của nút; vùng bấm hơn 44px.
    ac: [AC1, AC2, AC3, AC11, AC12]
  30:
    name: Link "Routes" của menu mobile
    type: nav
    content: >-
      Trong tấm menu của USR-HOME01.7, ngay dưới hàng wordmark và nút đóng, trước nhãn "Language": một danh sách
      link, mỗi link một dòng cao control-lg (56px), 17px 600 màu ink, mũi tên phải 18px màu ink-faint, vạch line giữa
      các dòng. Ở Epic này chỉ có "Routes"; mục khác của menu chính hiện cùng Epic của chúng. Link của trang đang
      xem màu blue-text.
    behavior: Bấm thì sang /{locale}/routes và menu đóng (trang tải lại).
    a11y: >-
      Thẻ nav có aria-label "Main" như [3]; link đang xem có aria-current="page". Tab trong tấm menu: nút đóng, Routes,
      sáu ngôn ngữ, bộ chọn sáng/tối, nút chat, rồi quay lại nút đóng.
    ac: [AC15]
```

### USR-ROUT01 · Danh sách tuyến

Trang cho khách xem mọi tuyến cùng giá. Mỗi tuyến là một thẻ ảnh dọc, bo góc lớn, chữ trắng trên lớp tối dần ở mép dưới ảnh; thẻ hiện giá của cả xe 4 chỗ và 7 chỗ (AC13), không chỉ giá "từ". Trang không có bộ lọc hay phân trang vì số tuyến còn nhỏ.

Header nền đặc như USR-ERR01, vì phía sau không có ảnh để kính hoạt động. Đầu trang theo kiểu của hero (nhãn nhỏ có gạch ngang, tiêu đề lớn với cụm nhấn gạch chân cong), nhưng cỡ nhỏ hơn vì đây không phải hero.

```text
USR-ROUT01 · Danh sách tuyến · desktop 1440 px
+----------------------------------------------------------------------------------------------+
| +------------------------------------------------------------------------------------------+ |
| | [1] Lantern Drivers     Routes (đang xem)           (moon)  (EN v)  (Chat with us)       | |
| +------------------------------------------------------------------------------------------+ |
|                                                                                              |
| [2] -- ROUTES                                                                                |
| [3] Private car routes across Central Vietnam                                                |
| [4] Giá cố định cho cả xe, xe 4 chỗ và 7 chỗ. Chọn một tuyến để xem giá gồm gì.              |
|                                                                                              |
| [5] Lưới thẻ tuyến, 3 cột, theo thứ tự của admin (hình thẻ: xem hình thẻ tuyến)              |
| +--------------------------+  +--------------------------+  +--------------------------+     |
| | (ảnh)                    |  | (ảnh)                    |  | (ảnh)                    |     |
| |                          |  |                          |  |                          |     |
| |                          |  |                          |  |                          |     |
| | Hue -> Hoi An            |  | Hue -> Hoi An            |  | Hue -> Hoi An            |     |
| | ≈ 3 giờ · 120 km         |  | ≈ 3 giờ · 120 km         |  | ≈ 3 giờ · 120 km         |     |
| | 4 chỗ        7 chỗ       |  | 4 chỗ        7 chỗ       |  | 4 chỗ        7 chỗ       |     |
| +--------------------------+  +--------------------------+  +--------------------------+     |
|                                                                                              |
| +------------------------------------------------------------------------------------------+ |
| | [13] Dải kêu gọi: "Can't find your route?"      (WhatsApp) (KakaoTalk) (LINE) ...        | |
| +------------------------------------------------------------------------------------------+ |
|                                                                                              |
| [14] Footer (USR-HOME01.14 đến .21), có cột POPULAR ROUTES                                   |
+----------------------------------------------------------------------------------------------+
```

```text
USR-ROUT01 · Danh sách tuyến · thẻ tuyến
+------------------------------------------------------------------------------------------+
| [6] Thẻ tuyến: cả thẻ là một link tới trang tuyến                                        |
| +--------------------------------------+  Lớp tối dần ở mép dưới ảnh, chữ trắng          |
| | [8] (Đón sân bay)                    |  Nhãn Đón sân bay chỉ có khi điểm đi là sân bay |
| | [7] Ảnh bìa, tỷ lệ 4:5               |  Loại xe không có giá thì không hiện            |
| |                                      |                                                 |
| |                                      |                                                 |
| |                                      |                                                 |
| | [9] Huế -> Hội An                    |  Tên tuyến: H2 ở đây, H3 ở USR-ROUT02.18        |
| | [10] ≈ 3 giờ · 120 km                |                                                 |
| | [11] 4 chỗ         7 chỗ             |                                                 |
| |      1.200.000     1.500.000         |                                                 |
| |      VND           VND               |                                                 |
| |      (~$46)        (~$58)            |                                                 |
| +--------------------------------------+                                                 |
+------------------------------------------------------------------------------------------+
```

```text
USR-ROUT01 · Danh sách tuyến · mobile 390 px
+--------------------------------------+
| [1] Header: Lantern Drivers (EN) (=) |
| [2] -- ROUTES                        |
| [3] Private car routes across        |
|     Central Vietnam                  |
| [4] Mô tả                            |
| [5] Lưới thẻ: 1 cột                  |
| +----------------------------------+ |
| | (ảnh)                            | |
| | [6] Thẻ tuyến: xem hình thẻ      | |
| | [8] (Đón sân bay)                | |
| | [7] Ảnh bìa                      | |
| | Hue -> Hoi An                    | |
| | 4 chỗ   7 chỗ                    | |
| +----------------------------------+ |
| +----------------------------------+ |
| | (ảnh)                            | |
| | Hue -> Hoi An                    | |
| | 4 chỗ   7 chỗ                    | |
| +----------------------------------+ |
|     ...                              |
| [13] Dải kêu gọi + nút liên hệ       |
| [14] Footer                          |
+--------------------------------------+
```

```text
USR-ROUT01 · Danh sách tuyến · desktop 1440 px, chưa có tuyến
+----------------------------------------------------------------------------------------------+
| +------------------------------------------------------------------------------------------+ |
| | [1] Lantern Drivers     Routes (đang xem)           (moon)  (EN v)  (Chat with us)       | |
| +------------------------------------------------------------------------------------------+ |
|                                                                                              |
| [2] -- ROUTES                                                                                |
| [3] Private car routes across Central Vietnam                                                |
| [4] Mô tả                                                                                    |
|                                                                                              |
| +------------------------------------------------------------------------------------------+ |
| | [12] (icon tuyến)  No routes yet                                                         | |
| |      Routes are coming soon. Message us with your trip.                                  | |
| |      (WhatsApp) (KakaoTalk) (LINE) (Zalo) (Messenger) (Call)                             | |
| +------------------------------------------------------------------------------------------+ |
|                                                                                              |
| [14] Footer, không có cột POPULAR ROUTES                                                     |
+----------------------------------------------------------------------------------------------+
```

```yaml
screen: USR-ROUT01
route: /{locale}/routes
blocks:
  1:
    name: Thanh trên (header)
    type: header
    content: >-
      Như USR-ERR01.1: nền surface đặc, viền line, bóng shadow-sm thay kính. Có menu chính USR-HOME01.3 với "Routes" là
      mục đang xem.
    ac: [AC15]
  2:
    name: Nhãn "Routes"
    type: text
    content: >-
      Kiểu eyebrow (13px 700, viết hoa, .08em), màu blue-text, đứng sau một gạch ngang 20 × 2px màu accent, cách chữ
      space-2; gạch là trang trí, aria-hidden. Cách thanh trên space-12 trên desktop, space-8 trên điện thoại.
  3:
    name: Tiêu đề "Private car routes across Central Vietnam"
    type: heading
    content: >-
      H1 duy nhất của trang, kiểu h2 (32px/38px 800, -.02em; dưới 600px h2-sm 26px/32px), màu ink, text-wrap balance,
      tối đa hai dòng, cách nhãn space-3. Cụm "Central Vietnam" màu blue-bright, gạch chân cong accent như
      USR-HOME01.10 (chuỗi của mỗi ngôn ngữ đánh dấu cụm nhấn của nó). Vi: "Tuyến xe riêng khắp miền Trung Việt Nam".
    ac: [AC13, AC33]
  4:
    name: Đoạn mô tả
    type: text
    content: >-
      "Fixed price per car, in 4-seat and 7-seat cars. Choose a route to see what the price includes." Kiểu lead
      (18px/29px), màu ink-muted, rộng tối đa 560px, cách H1 space-4.
    ac: [AC33]
  5:
    name: Lưới thẻ tuyến
    type: list
    content: >-
      Thẻ ul, mỗi tuyến một li chứa [6]. Từ 900px lưới 3 cột, cách space-6; 600px đến 899px 2 cột, cách space-4; dưới
      600px 1 cột xếp dọc, cách space-4: danh sách đầy đủ không vuốt ngang, vì hàng vuốt ngang khó quét hết các tuyến và
      khó dùng bằng bàn phím; hàng vuốt ngang chỉ dùng cho "tuyến khác cùng điểm đi" ở USR-ROUT02.18. Cách mô tả space-10. Theo thứ tự bạn đặt trong admin. Một hay hai
      tuyến thì thẻ giữ cỡ của lưới 3 cột và căn trái, không kéo rộng.
    states:
      api không trả lời: Dữ liệu cuối cùng web lấy được (AC22).
      chưa từng lấy được dữ liệu nào: Như [12]; sa chốt trong plan.
    a11y: Danh sách ul có tên truy cập là H1 (aria-labelledby).
    ac: [AC13, AC22]
  6:
    name: Thẻ tuyến
    type: card
    content: >-
      Thẻ bo radius-xl, tỷ lệ 4:5, ẩn phần tràn, nền ld-photo khi chưa có ảnh. Chữ xếp từ dưới lên trên ảnh, padding
      space-4. Cả thẻ là một link: link nằm ở tên [9] và phủ cả thẻ bằng pseudo-element, nên thẻ có một tab stop và
      chữ truy cập là tên tuyến. Thẻ này dùng lại ở USR-ROUT02.18, nên nhận cấp tiêu đề của [9] qua tham số: H2 ở danh
      sách tuyến, H3 ở đó.
    behavior: >-
      Bấm thẻ mở USR-ROUT02 của tuyến, theo slug của ngôn ngữ trang (AC13). Rê chuột: ảnh phóng 1.03 trong dur-base với
      ease-out, chỉ bằng transform; giảm chuyển động thì không phóng. Focus: focus-ring quanh thẻ, bo theo thẻ.
    ac: [AC13]
  7:
    name: Ảnh bìa
    type: image
    content: >-
      Ảnh bìa của tuyến, object-fit cover, phủ cả thẻ, có width và height (hay aspect-ratio) để CLS 0; phủ lớp tối dần
      photo-shade ở mép dưới, để chữ trắng đọc được trên mọi ảnh. Tuyến chưa có ảnh thì ld-photo (dải màu), aria-hidden.
    behavior: Ảnh của hai thẻ đầu tải ngay, các thẻ sau lazy.
    a11y: >-
      alt rỗng, vì link của thẻ đã có tên tuyến. seo có thể đề xuất chữ thay thế khác ở mục SEO (chữ lấy từ tên tuyến và
      tên địa điểm ở ngôn ngữ trang; admin không có ô nhập riêng).
    ac: [AC13]
  8:
    name: Nhãn "Đón sân bay"
    type: badge
    content: >-
      Viên thuốc ld-glass-thick ở góc trên trái, cách mép space-3, cao 28px: icon máy bay 16px và chữ 13px/18px 700 màu
      blue-strong ("Airport pickup"). Chỉ có khi điểm đi là sân bay.
    states:
      điểm đi không phải sân bay: Không có nhãn.
    ac: [AC13]
  9:
    name: Tên tuyến "Huế → Hội An"
    type: heading
    content: >-
      Tiêu đề của thẻ: "điểm đi → điểm đến", tên địa điểm ở ngôn ngữ trang; cỡ 18px, dòng 24px, 800, màu on-blue (trắng)
      trên lớp tối của [7]; text-wrap balance, tối đa hai dòng rồi dấu ba chấm. Cấp tiêu đề là tham số của thẻ: H2 ở danh
      sách tuyến (USR-ROUT01), H3 ở "More routes from …" (USR-ROUT02.18), như mục "Cấp tiêu đề" của USR-ROUT02 trong mục
      SEO của SPEC. Hai cấp trông giống nhau.
    ac: [AC13]
  10:
    name: Thời gian và quãng đường
    type: text
    content: >-
      "≈ 3 giờ · 120 km" (en "≈ 3 hours · 120 km"); thời gian theo giờ và phút, như "≈ 2 giờ 30 phút". Kiểu caption
      (13px/18px), màu on-blue, cách [9] space-1. Số và đơn vị viết theo ngôn ngữ trang.
    ac: [AC13]
  11:
    name: Giá theo loại xe
    type: list
    content: >-
      Hai cột đều nhau cách space-4, trên một vạch mảnh màu on-blue 30% cách [10] space-3. Mỗi cột: nhãn loại xe "4
      seats" 13px/18px 600, giá VND 16px/22px 700, giá USD "~$46" 13px/18px 400, cả ba màu on-blue. Số và tiền viết
      theo quy ước của ngôn ngữ trang (`1.200.000 VND` ở vi, `1,200,000 VND` ở en). Chỉ có cột của loại xe có giá; chỉ một
      loại thì cột đó nằm bên trái.
    states:
      loại xe không có giá: Không có cột đó, không có dòng trống, "0 VND" hay "Liên hệ" (AC24).
      chưa có tỷ giá: Không có dòng USD (AC25).
    a11y: >-
      Danh sách mô tả dl: loại xe là dt, giá là dd. Dấu "~" của giá USD đọc là "about": giá USD có aria-label
      "about 46 US dollars".
    ac: [AC13, AC24, AC25]
  12:
    name: Trạng thái chưa có tuyến
    type: empty
    content: >-
      Thay [5], trong cột 1200px, căn trái như chữ của trang: icon tuyến 24px trong vòng tròn 56px nền blue-tint (icon
      blue-strong); H2 "No routes yet" (kiểu h2-sm); mô tả body 16px/26px ink-muted "Routes are coming soon. Message us
      with your trip."; rồi các nút liên hệ đã có, ld-chat cỡ md (46px), cách mô tả space-6. Trang vẫn trả 200.
    behavior: >-
      Mỗi nút mở kênh theo cấu hình như ở footer, không có tin soạn sẵn, và gửi generate_lead với lead_location riêng
      (sa đặt tên).
    states:
      không có kênh liên hệ nào: Chỉ có chữ, không có ul rỗng.
    ac: [AC14]
  13:
    name: Dải kêu gọi
    type: banner
    content: >-
      Băng bo radius-xl, nền blue, chữ on-blue, padding space-8 (space-6 dưới 600px), trong cột 1200px, cách lưới space-16.
      H2 kiểu h2-sm "Can't find your route?"; mô tả body "Message us with where you want to go."; rồi các nút liên hệ ld-chat
      cỡ md (nền surface, viền line, chấm màu app). Từ 900px chữ bên trái, nút bên phải; dưới 900px xếp dọc.
      Trang trí: một đường nét đứt cong (nét on-blue 35%, dash 6 8, dày 2px) chạy phía sau chữ ở nửa phải, với icon xe
      nhỏ đứng trên nét; SVG aria-hidden, nằm sau chữ và nút. Dải này dùng lại ở USR-ROUT02.19, nên chuỗi có hai bản. Khối này không do AC nào đòi: bạn đồng ý giữ nó để khách không thấy tuyến mình cần vẫn nhắn được ngay; nếu bỏ, xóa khối khỏi file này và không AC nào đổi.
    behavior: >-
      Nút mở kênh như footer, không tin soạn sẵn, và gửi generate_lead với lead_location riêng của dải (sa đặt tên). Xe
      đứng yên theo mặc định. Chuyển động của xe là tùy chọn: CSS thuần, chỉ transform, và tắt khi máy bật giảm chuyển
      động; nếu check độ mượt (AC32) thấy nặng thì bỏ chuyển động, giữ hình tĩnh.
    states:
      không có kênh liên hệ nào: Không hiện dải.
    a11y: Thẻ section có aria-labelledby trỏ tới H2; xe và nét đứt aria-hidden.
  14:
    name: Footer
    type: footer
    content: >-
      Như USR-HOME01.14 đến .21 của PCAR-8, cộng cột "Popular routes" USR-HOME01.16 khi có tuyến hiện ở ngôn ngữ trang.
    states:
      không có tuyến hiện ở ngôn ngữ trang: Footer không có cột "Popular routes" (AC14).
    ac: [AC14, AC15]
```

### USR-ROUT02 · Trang tuyến

Trang đích của một tuyến, mobile-first. Đầu trang là ảnh bìa tràn ngang; nội dung là một tấm trượt đè lên mép dưới ảnh (trên điện thoại là chính nền trang với hai góc trên bo tròn, trên desktop là một thẻ nổi), có tên tuyến, giá "từ" ngay trong màn hình đầu, và các chip ngắn. Dưới đó là các khối theo thứ tự: giới thiệu (mở đầu bằng câu tóm tắt web tự dựng), giá theo loại xe, giá gồm và không gồm, đón sân bay, điểm dừng, tuyến chiều ngược lại, tuyến khác cùng điểm đi, dải kêu gọi. Mọi khối đều có trong HTML của server (AC31).

Không có chữ trên ảnh bìa: tên tuyến và giá nằm trên nền trang, nên không phụ thuộc ảnh sáng hay tối. Ảnh bìa là LCP của trang (NFR4, AC32). Chuyển động trang trí chỉ có ở điểm dừng và dải kêu gọi, và luôn tắt khi máy bật giảm chuyển động.

Khối nào dữ liệu không có thì không hiện, không để lại khoảng trống: loại xe không có giá, giá gồm hay không gồm trống, tuyến không điểm dừng, điểm đi không phải sân bay, không có tuyến chiều ngược lại hay tuyến khác cùng điểm đi.

```text
USR-ROUT02 · Trang tuyến · desktop 1440 px, đầu trang
+----------------------------------------------------------------------------------------------+
| +------------------------------------------------------------------------------------------+ |
| | [1] Header kính: Lantern Drivers   Routes (đang xem)     (moon)  (EN v)  (Chat with us)  | |
| +------------------------------------------------------------------------------------------+ |
|                                                                                              |
| [2] Ảnh bìa của tuyến, tràn ngang, cao 460 px                                                |
|                                                                                              |
|                                                                                              |
| +----------------------------------------------------------------------------------+         |
| | [3] < All routes                                                                 |         |
| | [4] Huế -> Hội An                                   [5] từ                       |         |
| | [6] ≈ 3 giờ · 120 km                                    1.200.000 VND (~$46)     |         |
| | [7] (4 chỗ) (7 chỗ) (Đón sân bay)                                                |         |
| +----------------------------------------------------------------------------------+         |
|                                                                                              |
| [8] Câu tóm tắt, web tự dựng (kiểu lead):                                                    |
|     "Private car from Hue to Hoi An: ≈ 3 hours, 120 km. Fixed price from 1,200,000 VND       |
|     (~$46) per car, in a 4- or 7-seat car."                                                  |
|     Đoạn giới thiệu bạn soạn ở admin (trống thì khối chỉ còn câu trên)                       |
+----------------------------------------------------------------------------------------------+
```

```text
USR-ROUT02 · Trang tuyến · desktop 1440 px, nội dung
+----------------------------------------------------------------------------------------------+
| [9] PRICES                                                                                   |
| +--------------------------------------+    +--------------------------------------+         |
| | [10] 4 chỗ                           |    | [11] 7 chỗ                           |         |
| | 1.200.000 VND                        |    | 1.500.000 VND                        |         |
| | (~$46)                               |    | (~$58)                               |         |
| | Hợp cho tối đa 3 khách               |    | Hợp cho tối đa 6 khách               |         |
| +--------------------------------------+    +--------------------------------------+         |
| [12] Nhắn để đặt xe: (WhatsApp) (KakaoTalk) (LINE) ...      (chỉ từ 900 px)                  |
|                                                                                              |
| [13] Giá đã gồm                               [14] Giá chưa gồm                              |
| v Xăng, tài xế                                x Vé tham quan                                 |
| v Phí cầu đường                               x Ghế trẻ em                                   |
| ...                                           ...                                            |
|                                                                                              |
| [15] AIRPORT PICKUP (chỉ khi điểm đi là sân bay)                                             |
| +--------------------------+    +--------------------------+    +--------------------------+ |
| | (1) Tài xế đợi ở đâu     |    | (2) Chờ bao lâu          |    | (3) Chuyến bay trễ       | |
| | chữ của bạn              |    | chữ của bạn              |    | chữ của bạn              | |
| +--------------------------+    +--------------------------+    +--------------------------+ |
|                                                                                              |
| [16] STOPS ALONG THE WAY, đường nét đứt có xe                                                |
| o Huế (điểm đi)                                                                              |
| : o [img] Lăng Cô        mô tả ngắn                                                          |
| : o [img] Đèo Hải Vân    mô tả ngắn                                                          |
| o Hội An (điểm đến)                                                                          |
|                                                                                              |
| [17] Chiều ngược lại: Hội An -> Huế  >                                                       |
| [18] MORE ROUTES FROM HUẾ (H2), tối đa 3 thẻ, tên mỗi thẻ là H3                              |
| +--------------------------+    +--------------------------+    +--------------------------+ |
| | (ảnh)                    |    | (ảnh)                    |    | (ảnh)                    | |
| | Huế -> Đà Nẵng           |    | Huế -> Lăng Cô           |    | Huế -> ...               | |
| +--------------------------+    +--------------------------+    +--------------------------+ |
|                                                                                              |
| +------------------------------------------------------------------------------------------+ |
| | [19] Dải kêu gọi, màu thương hiệu:   (WhatsApp) (KakaoTalk) (LINE) ...                   | |
| +------------------------------------------------------------------------------------------+ |
| [20] Footer                                                                                  |
+----------------------------------------------------------------------------------------------+
```

```text
USR-ROUT02 · Trang tuyến · mobile 390 px, màn hình đầu
+--------------------------------------+
| [1] Header kính: (EN) (chat) (=)     |
|                                      |
| [2] Ảnh bìa, tràn ngang, cao 300     |
|                                      |
| +----------------------------------+ |
| | [3] < All routes                 | |
| | [4] Huế -> Hội An   [5] từ       | |
| |                    1.200.000 VND | |
| |                     (~$46)       | |
| | [6] ≈ 3 giờ · 120 km             | |
| | [7] (4 chỗ)(7 chỗ)(Đón sân bay)  | |
| +----------------------------------+ |
| [21] (WhatsApp)(KakaoTalk)(LINE) ->  |
+--------------------------------------+
```

```text
USR-ROUT02 · Trang tuyến · mobile 390 px, nội dung
+--------------------------------------+
| [8] Câu tóm tắt (web tự dựng):       |
|     "Private car from Hue to Hoi An: |
|     ≈ 3 hours, 120 km. Fixed price   |
|     from 1,200,000 VND (~$46) per    |
|     car, in a 4- or 7-seat car."     |
|     Đoạn giới thiệu (nếu có)         |
| [9] PRICES                           |
| [10] 4 chỗ  1.200.000 VND (~$46)     |
|      Hợp cho tối đa 3 khách          |
| [11] 7 chỗ  1.500.000 VND (~$58)     |
|      Hợp cho tối đa 6 khách          |
| [13] Giá đã gồm                      |
|      v Xăng, tài xế                  |
| [14] Giá chưa gồm                    |
|      x Vé tham quan                  |
| [15] AIRPORT PICKUP                  |
|      (1) Tài xế đợi ở đâu            |
|      (2) Chờ bao lâu                 |
|      (3) Chuyến bay trễ              |
| [16] STOPS ALONG THE WAY             |
|      o [img] Lăng Cô                 |
|      o [img] Đèo Hải Vân             |
| [17] Chiều ngược lại >               |
| [18] MORE ROUTES  (vuốt ngang)       |
|      [thẻ][thẻ] ->  (tên thẻ là H3)  |
| [19] Dải kêu gọi + nút liên hệ       |
| [20] Footer, chừa chỗ cho thanh đáy  |
+--------------------------------------+
```

```yaml
screen: USR-ROUT02
route: /{locale}/routes/{slug}
blocks:
  1:
    name: Thanh trên (header)
    type: header
    content: >-
      ld-header kính như USR-HOME01.1, nằm đè lên ảnh bìa [2], cách trên space-4 (space-2 dưới 900px). Có menu chính
      USR-HOME01.3 với "Routes" đang xem, và dưới 900px nút "Open menu" như USR-HOME01.7.
    behavior: >-
      Bộ chọn ngôn ngữ (USR-HOME01.5) đưa tới trang của cùng tuyến ở ngôn ngữ đã chọn, theo slug của ngôn ngữ đó; ngôn
      ngữ chưa có bản dịch Đã đăng thì đưa tới /{locale}/routes thay vì trang 404 (AC28). Mỗi dòng của danh sách là thẻ
      a có hreflang, với href đã tính sẵn ở server.
    a11y: Như USR-HOME01.1; khi máy bật giảm độ trong suốt hay là máy yếu, kính thành nền surface đặc (ld-solid).
    ac: [AC15, AC28]
  2:
    name: Ảnh bìa
    type: image
    content: >-
      Ảnh tràn ngang, cao 300px dưới 600px, 380px từ 600px, 460px từ 900px; object-fit cover, kích thước cố định để CLS 0.
      Header kính nằm trên ảnh. Phần dưới ảnh bị [3] đến [7] che: dưới 900px bởi tấm nội dung trượt đè 24px, hai góc
      trên bo radius-xl; từ 900px bởi thẻ nổi bo radius-xl, nền surface, bóng shadow-lg, rộng theo cột 1200px, đè 64px.
      Chưa có ảnh thì ld-photo.
    behavior: >-
      Là LCP của trang: img nằm trong HTML của server, fetchpriority="high", không lazy, srcset theo bề ngang; không
      cần JS.
    a11y: >-
      alt là tên tuyến (đề xuất: "điểm đi → điểm đến" ở ngôn ngữ trang); seo có thể đề xuất chữ khác ở mục SEO. Ảnh giữ
      chỗ ld-photo thì aria-hidden.
    ac: [AC16, AC32]
  3:
    name: Link "All routes"
    type: link
    content: >-
      Icon mũi tên trái 16px và chữ "All routes" 14px/22px 600 màu blue-text, đầu tấm nội dung; vùng bấm cao 44px.
    behavior: Về USR-ROUT01 của cùng ngôn ngữ.
    ac: [AC16]
  4:
    name: Tên tuyến
    type: heading
    content: >-
      H1 duy nhất của trang: tên tuyến của bản dịch ở ngôn ngữ trang. Kiểu h2 (32px/38px 800, -.02em; dưới 600px h2-sm
      26px/32px), màu ink, text-wrap balance. Trên điện thoại chip giá [5] đứng cạnh tên khi đủ chỗ, không thì xuống
      dòng dưới tên (flex-wrap).
    ac: [AC16]
  5:
    name: Giá "từ"
    type: text
    content: >-
      Giá thấp nhất trong các loại xe có giá, kèm USD. Dưới 900px là chip: nền blue-tint, chữ blue-strong, cao 34px,
      padding 0 space-3, bo radius-full, "from" 13px/18px 600, giá VND 15px/20px 700, "(~$46)" 13px/18px. Từ 900px là khối
      ở bên phải thẻ nổi, căn phải: "from" 13px/18px 600 ink-muted, giá VND kiểu h2 (32px/38px 800), USD 16px/26px 600
      ink-muted.
    states:
      chưa có tỷ giá: Chỉ có giá VND, không có USD (AC25).
      tuyến chỉ có một giá: Vẫn ghi "từ", với giá đó (AC16).
    ac: [AC16, AC24, AC25]
  6:
    name: Quãng đường và thời gian
    type: text
    content: >-
      Hai mục cạnh nhau, cách space-4: icon đồng hồ 16px và "≈ 3 hours" (vi "≈ 3 giờ", hay "≈ 2 giờ 30 phút"), rồi icon
      đo đường 16px và "120 km". Kiểu body-sm (14px/22px) 600, màu ink-muted, cách [4] space-2.
    ac: [AC16]
  7:
    name: Chip loại xe và đón sân bay
    type: list
    content: >-
      ld-chip cao 34px, không bấm được: "4 seats", "7 seats" (chỉ loại xe có giá) và "Airport pickup" (chỉ khi điểm đi
      là sân bay, như nhãn của thẻ tuyến). Xuống dòng khi không đủ chỗ, cách nhau space-2, cách [6] space-3.
    ac: [AC16, AC17]
  8:
    name: Câu tóm tắt và giới thiệu
    type: text
    content: >-
      Khối đầu tiên dưới phần tên tuyến ([3] đến [7]), cách [7] space-6, rộng tối đa 68ch, luôn hiện. Đứng đầu là câu tóm
      tắt web tự dựng: một thẻ p kiểu lead (18px/29px) màu ink. Chữ của câu là dòng "Câu trả lời đầu trang" ở bảng chuỗi
      cố định USR-ROUT02 trong mục SEO của SPEC; admin không có ô nhập cho câu này. Ví dụ ở en: "Private car from Hue to
      Hoi An: ≈ 3 hours, 120 km. Fixed price from 1,200,000 VND (~$46) per car, in a 4- or 7-seat car." Sau câu, cách space-4,
      là đoạn giới thiệu bạn soạn ở admin: body 16px/26px màu ink, nhiều đoạn thì mỗi đoạn một thẻ p cách space-4. Khối
      không bắt buộc nằm trong màn hình đầu trên điện thoại: màn hình đầu dành cho ảnh bìa, tên tuyến và giá (bạn chọn).
    behavior: >-
      Web điền câu từ điểm đi, điểm đến, thời gian, quãng đường, giá "từ" và các loại xe có giá; thời gian và giá viết theo
      cùng bộ định dạng với [5] và [6]. Câu và đoạn giới thiệu đều có trong HTML của server, không cần JS.
    states:
      đoạn giới thiệu trống: Khối vẫn hiện, chỉ có câu tóm tắt.
      chỉ một loại xe có giá: Câu chỉ nêu loại đó, như "in a 4-seat car." (AC16).
      chưa có tỷ giá: Câu chỉ có giá VND, không có giá USD trong ngoặc (AC25).
    a11y: Câu là thẻ p thường, không phải tiêu đề, và không ẩn khỏi mắt.
    ac: [AC16, AC31]
  9:
    name: Khối giá
    type: section
    content: >-
      Section có H2 "Prices" (h2-sm) và aria-labelledby; cách khối trên space-12 (space-20 từ 900px). Chứa [10], [11], dòng
      ghi chú "Price per car, not per person." (body-sm, ink-muted, cách thẻ space-3) và [12]. Từ 600px hai thẻ cạnh nhau, mỗi
      thẻ rộng tối đa 380px; dưới 600px xếp dọc. Chỉ có một thẻ thì thẻ giữ cỡ đó, căn trái.
    ac: [AC17, AC24]
  10:
    name: Thẻ giá xe 4 chỗ
    type: card
    content: >-
      Nền surface, viền line, bo radius-lg, padding space-5. Hàng đầu: icon xe 20px màu blue-text và "4 seats" 15px/20px 600.
      Giá VND kiểu h2-sm (26px/32px 800) màu ink; USD "~$46" 16px/26px 600 màu ink-muted. Vạch line, rồi icon người 16px
      và "Fits up to 3 passengers" body-sm. Số 3 nằm trong chuỗi giao diện, không chỉnh trong admin (Epic 7 có thể chuyển
      nó vào admin).
    states:
      tuyến không có giá xe 4 chỗ: Không hiện thẻ này (AC17, AC24).
      chưa có tỷ giá: Không có dòng USD (AC25).
    a11y: Hai thẻ là hai li của một ul; giá USD có aria-label "about 46 US dollars".
    ac: [AC17, AC24, AC25]
  11:
    name: Thẻ giá xe 7 chỗ
    type: card
    content: Như [10], với "7 seats" và "Fits up to 6 passengers".
    states:
      tuyến không có giá xe 7 chỗ: Không hiện thẻ này.
    ac: [AC17, AC24, AC25]
  12:
    name: Nút liên hệ cạnh giá
    type: list
    content: >-
      Chữ dẫn "Book by chat" body-sm 600, rồi các nút liên hệ đã có, ld-chat cỡ md (46px), cách các thẻ giá space-6. Chỉ có
      từ 900px; dưới 900px đã có thanh cố định [21]. Khối này không do AC nào đòi: bạn đồng ý giữ nó để khách đang đọc giá
      trên desktop nhắn được ngay; nếu bỏ, xóa khối khỏi file này và không AC nào đổi.
    behavior: >-
      Mỗi nút mở kênh ngay như ở header, không tin soạn sẵn (tin soạn sẵn từ trang tuyến là việc của Epic 8), và gửi
      generate_lead với lead_location riêng của vị trí này (sa đặt tên).
    states:
      không có kênh liên hệ nào: Không có khối.
    ac: [AC21]
  13:
    name: Giá đã gồm
    type: list
    content: >-
      Cùng [14] nằm trong một thẻ nền surface, viền line, bo radius-lg, padding space-6, dưới H2 "What's included"
      (h2-sm). Từ 600px hai cột ngăn bằng một vạch line dọc; dưới 600px xếp dọc, ngăn bằng vạch ngang. Mỗi cột có H3
      "Included" (lead 18px 700). Mỗi mục một dòng: icon dấu ✓ 18px màu blue-text (SVG aria-hidden) rồi chữ body
      16px/26px màu ink, theo thứ tự bạn nhập, mỗi dòng của admin là một mục.
    states:
      giá đã gồm trống: Không có cột này; cột kia vẫn hiện, căn trái (AC18).
      cả hai danh sách trống: Không có cả khối, kể cả H2.
    a11y: Mỗi cột là một ul; H3 đứng trước ul, không dùng màu làm dấu duy nhất (có icon và tiêu đề).
    ac: [AC18, AC31]
  14:
    name: Giá không gồm
    type: list
    content: >-
      Như [13] với H3 "Not included", và icon dấu ✗ 18px màu ink-muted thay dấu ✓. Ghế trẻ em, nếu có, bạn ghi ở đây
      hay ở [13] bằng chữ của bạn (ngoài phạm vi của SPEC).
    states:
      giá không gồm trống: Không có cột này (AC18).
    ac: [AC18, AC31]
  15:
    name: Đón sân bay
    type: section
    content: >-
      Section có H2 "Airport pickup" (h2-sm), cách khối trên space-12. Một ol ba bước: từ 900px ba cột, dưới 900px xếp dọc.
      Mỗi bước: vòng tròn 44px nền blue-tint với icon blue-strong 22px (ghim vị trí, đồng hồ, máy bay), eyebrow "Step 1" đến
      "Step 3", tiêu đề 18px 700 ("Where your driver waits", "How long we wait", "If your flight is late"), rồi
      chữ bạn soạn ở admin Địa điểm (ADM-ROUT04.13 đến .15), body 16px/26px màu ink-muted. Tiêu đề bước là chuỗi giao diện;
      3 đoạn chữ là của bạn, không nằm trong code.
    states:
      điểm đi không phải sân bay: Không có khối (AC23).
      sân bay chưa có đoạn này ở ngôn ngữ trang: Không có khối (AC23).
      tuyến tới sân bay: Không có khối ở Epic này.
    a11y: ol có thứ tự; vòng icon aria-hidden.
    ac: [AC23, AC31]
  16:
    name: Điểm dừng
    type: section
    content: >-
      Section có H2 "Stops along the way" (h2-sm), cách khối trên space-12. Một ol dọc theo đường nét đứt (dash 2 8, dày 2px,
      màu blue-text) ở bên trái. Mốc đầu và mốc cuối là tên điểm đi và điểm đến (chấm 12px viền blue-text, chữ 16px/26px 600,
      không ảnh). Giữa là các điểm dừng theo thứ tự bạn đặt: chấm 12px đặc màu blue, ảnh vuông 96px (72px dưới 600px) bo
      radius-md, tên H3 (lead 18px 700) và mô tả ngắn body ink-muted của địa điểm ở ngôn ngữ trang; mô tả trống thì chỉ có
      tên (AC19). Địa điểm không có ảnh thì ld-photo vuông cùng cỡ, aria-hidden. Trang trí: một icon xe 24px màu blue ở
      mốc đầu; ở trình duyệt có animation-timeline: view() thì xe chạy dọc nét theo cuộn, bằng CSS thuần, chỉ transform,
      không JS; trình duyệt không có, hay máy bật giảm chuyển động, thì xe đứng yên ở mốc đầu.
    states:
      tuyến không có điểm dừng: Không có khối (AC19).
    a11y: >-
      ol; xe và nét đứt aria-hidden. Ảnh của điểm dừng có alt rỗng vì tên đứng ngay cạnh; seo có thể đề xuất chữ khác ở
      mục SEO.
    ac: [AC19, AC31]
  17:
    name: Link tuyến chiều ngược lại
    type: link
    content: >-
      Link dạng thẻ ngang: nền surface, viền line, bo radius-lg, padding space-4 space-5, cách khối trên space-12. Eyebrow
      "Return trip" 13px 700, tên "Hội An → Huế" 18px 700 ink, mũi tên phải 20px blue-text ở cuối. Rê chuột: viền
      blue-text. Chỉ có khi tuyến chiều ngược lại hiện ở ngôn ngữ trang.
    behavior: Mở USR-ROUT02 của tuyến đó.
    ac: [AC20]
  18:
    name: Tuyến khác cùng điểm đi
    type: list
    content: >-
      Section có H2 "More routes from Huế" (h2-sm, tên điểm đi ở ngôn ngữ trang), cách khối trên space-12. Tối đa 3 thẻ
      USR-ROUT01.6 theo thứ tự của admin, trừ tuyến đang xem. Tên mỗi thẻ là H3, không phải H2 như ở danh sách tuyến, vì
      thẻ nằm dưới H2 của section này. Từ 900px lưới 3 cột, cách space-6. Dưới 900px một hàng
      vuốt ngang: scroll-snap-type x mandatory, mỗi thẻ rộng 78% khung, cách space-3, lề đầu và cuối bằng lề trang, thanh
      cuộn ẩn trên màn hình cảm ứng.
    states:
      không có tuyến nào khác cùng điểm đi: Không có khối.
    a11y: >-
      Hàng vuốt là role="group" có aria-label là tiêu đề. Mỗi thẻ có tab stop riêng, nên bàn phím không cần vùng cuộn
      riêng, và thẻ đang focus tự cuộn vào khung.
    ac: [AC20]
  19:
    name: Dải kêu gọi
    type: banner
    content: >-
      Như USR-ROUT01.13, với chữ "Ready to book? Message us." và mô tả "Tell us the date and the number of passengers."
      Cách khối trên space-16.
    behavior: >-
      Nút mở kênh như footer, không tin soạn sẵn, và gửi generate_lead với lead_location riêng của dải (sa đặt tên).
    states:
      không có kênh liên hệ nào: Không hiện dải.
    ac: [AC20]
  20:
    name: Footer
    type: footer
    content: >-
      Như USR-HOME01.14 đến .21 của PCAR-8, cộng cột "Popular routes" USR-HOME01.16. Dưới 900px, đệm dưới của trang bằng
      chiều cao của [21] cộng safe-area, để thanh cố định không che chữ cuối.
    ac: [AC15, AC21]
  21:
    name: Thanh liên hệ cố định
    type: toolbar
    content: >-
      Chỉ dưới 900px và chỉ ở trang tuyến (quyết định Q11 trong spec.md; Epic 8 thay nó bằng nút nổi chung). position: fixed ở đáy, cao
      64px cộng safe-area-inset-bottom, nền surface ĐẶC, viền trên line, bóng shadow-lg hướng lên: không dùng kính, vì
      kính cố định phải blur lại ở mỗi khung hình khi cuộn (thanh trên không dính vì lý do này, AC40 của PCAR-8). Một hàng
      nút liên hệ đã có, cao 44px, cuộn ngang được (overflow-x auto, scroll-snap, ẩn thanh cuộn), padding 0 space-4, cách
      nhau space-2. Nút đầu tiên (WhatsApp nếu có) là nút chính ld-btn--primary cỡ md; các nút sau là ld-chat. Mép phải mờ
      dần khi còn nút ngoài khung, nên khi cấu hình có hơn ba kênh các nút vẫn bấm được trực tiếp (AC21), không gộp vào
      nút "More". Kênh trống thì bỏ.
    behavior: >-
      Luôn thấy khi cuộn, không che nội dung cuối trang (AC21). Bấm một nút thì kênh mở ngay, và web gửi generate_lead với
      lead_location riêng của thanh này (sa đặt tên).
    states:
      không có kênh liên hệ nào: Không có thanh, và không có đệm dưới ở [20].
    a11y: >-
      Thẻ nav có aria-label "Contact". Đặt scroll-padding-bottom của trang bằng chiều cao thanh, để phần tử đang focus
      không nằm sau thanh (WCAG 2.4.11).
    ac: [AC21, AC34]
```

### ADM-ROUT01 · Tuyến xe

Danh sách các tuyến, theo thứ tự trên web. Từ đây bạn thêm tuyến, mở một tuyến để sửa, đổi thứ tự và thấy ngay tuyến nào đang Hiện hay Ẩn, giá, và ngôn ngữ nào đã Đã đăng. Admin không xóa tuyến: bạn Ẩn tuyến thay cho xóa, để URL đã lập chỉ mục không mất bản ghi.

Trang này cũng là nơi định nghĩa các thay đổi của sidebar (khối [1]); mọi trang admin mới của Epic dùng lại.

```text
ADM-ROUT01 · Tuyến xe · desktop 1440 px
+--------------------------------------------------------------------------------------------------+
| +----------------------+  [2] Chào buổi sáng   Đã lưu lúc 10:42 · web cập nhật     (^)           |
| | [1] Sidebar          |                                                                         |
| | Lantern Drivers      |  [3] Tuyến xe                              [4] (+ Thêm tuyến)           |
| | NỘI DUNG             |      Quản lý tuyến, giá và thứ tự hiện trên web.                        |
| |  > Tuyến xe          |  +------------------------------------------------------------------+   |
| |    Địa điểm          |  | [5] Danh sách tuyến                                              |   |
| | CÀI ĐẶT              |  | [6] [7]  [8] [img] Huế -> Hội An    [9] 4 chỗ 1.200.000 ₫        |   |
| |    Theme dịp lễ      |  |     (^)(v)      120 km · 3 giờ          7 chỗ 1.500.000 ₫        |   |
| |    Tỷ giá            |  |                 [10] Hiện   [11] EN VI KO                        |   |
| |                      |  | ----------------------------------------------------------       |   |
| | (moon) Giao diện tối |  |     (^)(v)  [img] Đà Nẵng -> Hội An     4 chỗ 800.000 ₫          |   |
| | Tài khoản            |  |                 120 km · 1 giờ          7 chỗ 1.000.000 ₫        |   |
| +----------------------+  |                 Ẩn                      EN                       |   |
|                           +------------------------------------------------------------------+   |
|                           [12] (Lưu thứ tự)  chỉ hiện khi thứ tự đã đổi                          |
|                                                                                                  |
|                           [13] Chưa có tuyến nào. (+ Thêm tuyến)   (khi danh sách trống)         |
+--------------------------------------------------------------------------------------------------+
```

```text
ADM-ROUT01 · Tuyến xe · mobile 390 px
+--------------------------------------+
| (=) Tuyến xe               (^)       |
| [3] Tuyến xe                         |
|     Quản lý tuyến, giá, thứ tự.      |
| [4] (+ Thêm tuyến)                   |
| +----------------------------------+ |
| | [6] [8] [img] Huế -> Hội An      | |
| |         120 km · 3 giờ           | |
| | [9] 4 chỗ 1.200.000 ₫            | |
| |     7 chỗ 1.500.000 ₫            | |
| | [10] Hiện  [11] EN VI KO         | |
| | [7] (^)(v)                       | |
| +----------------------------------+ |
| [12] (Lưu thứ tự)                    |
| [2] Đã lưu lúc 10:42 · web cập nhật  |
| [5] Danh sách: mỗi tuyến một thẻ     |
+--------------------------------------+
```

```yaml
screen: ADM-ROUT01
route: /routes
blocks:
  1:
    name: Sidebar
    type: nav
    content: >-
      Như ADM-SET01.1 đến .8, với các thay đổi của Epic này (AC38). Nhóm "Nội dung" hiện, cùng mục đầu tiên của nó như
      AC8 và AC10 của PCAR-8: "Tuyến xe" (icon tuyến đường), rồi "Địa điểm" (icon ghim) ngay dưới "Tuyến xe", vì bạn cần nhập địa điểm trước khi tạo tuyến và sẽ quay lại thường. Nhóm "Cài đặt" có "Theme dịp
      lễ" rồi "Tỷ giá" (icon tiền). Các mục chưa có trang (Tổng quan, Tour trong ngày, Đội xe, Bài viết, Đánh giá, Ảnh và
      video, và các mục khác của Cài đặt) vẫn chưa hiện, và thanh tab mobile ADM-SET01.21 cũng chưa hiện. Số đếm: chưa
      có mục nào cần. Ba icon mới vẽ cùng bộ nét 24px của component Icon. Mục đang xem là viên thuốc accent-grad như
      ADM-SET01.6; trang con (ADM-ROUT02 thuộc "Tuyến xe", ADM-ROUT04 thuộc "Địa điểm") giữ mục cha ở trạng thái đang xem.
      Rail 761px đến 1279px: chỉ icon, tên truy cập giữ nguyên. Dưới 761px: ngăn kéo, mở bằng nút của thanh trên.
      Đường dẫn gốc `/` của admin không đổi so với PCAR-8: vẫn chuyển tới Theme dịp lễ (ADM-SET01) cho tới khi có trang
      Tổng quan của F10; Tuyến xe là mục đầu của nhóm Nội dung nhưng không phải trang đầu.
    a11y: >-
      Mục đang xem có aria-current="page" ở trang của chính nó, và aria-current="true" khi đang ở trang con của nó.
    ac: [AC38]
  2:
    name: Thanh trên
    type: header
    content: >-
      Như ADM-SET01.9 đến .11: lời chào, dòng trạng thái lưu và nút "Xem trên web". Dòng trạng thái hiện sau khi lưu,
      "Đã lưu lúc 10:42 · web cập nhật sau vài giây". Dưới 761px: nút "Mở menu" và tên trang, còn dòng trạng thái hiện ngay
      dưới nút Lưu của trang, như ADM-SET01.10 và .17.
    ac: [AC38, AC39]
  3:
    name: Tiêu đề trang "Tuyến xe"
    type: heading
    content: >-
      H1 "Tuyến xe" như ADM-SET01.12 (clamp(28px, 2.6vw, 38px), 600), mô tả 14px muted rộng tối đa 70ch, cách H1 space-2:
      "Quản lý tuyến, giá và thứ tự hiện trên web. Tuyến Ẩn không có trên web ở mọi ngôn ngữ."
    ac: [AC38]
  4:
    name: Nút "Thêm tuyến"
    type: link
    content: >-
      Nút chính btn--primary cao 40px, icon dấu cộng 18px, ở góc phải của khối tiêu đề; dưới 761px xuống dưới mô tả và rộng
      hết khung.
    behavior: Mở ADM-ROUT02 ở /routes/new, với form trống.
    ac: [AC40]
  5:
    name: Danh sách tuyến
    type: list
    content: >-
      Thẻ .card kính có tiêu đề H2 "Danh sách tuyến" và mô tả "Thứ tự ở đây là thứ tự trên web." Một ul, mỗi tuyến một li
      ngăn nhau bằng vạch line. Gồm cả tuyến Ẩn.
    states:
      đang tải: Ba dòng khung xương (nền card-3, nhấp nháy; đứng yên khi giảm chuyển động), aria-busy="true".
      lỗi tải: >-
        .alert "Chưa tải được danh sách tuyến. Kiểm tra mạng rồi thử lại." kèm nút "Thử lại"; api trả 401 thì về
        ADM-AUTH01, đăng nhập xong quay lại trang này; api trả 403 thì ADM-ERR02.
      trống: Như [13].
    ac: [AC39]
  6:
    name: Dòng tuyến
    type: list item
    content: >-
      Một li, lưới [7] | [8] | [9] | [10] | [11], padding space-3 0. Từ 1280px một hàng. 761px đến 1279px (rail): [9] và [11]
      xuống hàng dưới [8]. Dưới 761px: mỗi tuyến một khối xếp dọc như hình mobile. Tuyến Ẩn: tên màu muted.
    behavior: >-
      Chỉ tên tuyến [8] là link; bấm mở ADM-ROUT02 của tuyến đó. Cả dòng không phải link, để nút [7] không lồng trong link.
    ac: [AC39]
  7:
    name: Nút Lên và Xuống
    type: button
    content: >-
      Hai .icon-btn--sm (34px, vùng bấm 44px), icon mũi tên lên và xuống, ở đầu dòng. "Lên" tắt ở dòng đầu và "Xuống" tắt ở
      dòng cuối: aria-disabled="true", mờ 45%.
    behavior: >-
      Đổi chỗ tuyến với dòng kế ngay trong danh sách, chưa lưu; focus ở lại nút của dòng vừa chuyển; [12] hiện. Đổi thứ tự
      bằng nút, không kéo thả, để dùng được bằng bàn phím và cảm ứng.
    a11y: >-
      aria-label "Chuyển tuyến Huế → Hội An lên" và "… xuống"; sau mỗi lần bấm một vùng role="status" đọc "Huế → Hội An: vị
      trí 2 trên 4".
    ac: [AC39]
  8:
    name: Ảnh nhỏ và tên tuyến
    type: link
    content: >-
      Ảnh bìa 56 × 42px, bo r-sm (ld-photo nhỏ khi chưa có ảnh, aria-hidden). Tên tuyến "Huế → Hội An" 14px 600 màu ink, là link,
      tên địa điểm viết ở ngôn ngữ của admin. Dưới tên: "120 km · 3 giờ" 12.5px muted.
    behavior: Mở ADM-ROUT02 của tuyến.
    ac: [AC39]
  9:
    name: Giá 4 chỗ và 7 chỗ
    type: text
    content: >-
      Hai dòng: nhãn "4 chỗ" 12.5px muted rồi giá "1.200.000 ₫" 14px 600; "7 chỗ" cũng vậy. Loại xe chưa có giá: "Chưa có" màu
      muted. Số viết theo quy ước của ngôn ngữ admin.
    ac: [AC39]
  10:
    name: Trạng thái Hiện hay Ẩn
    type: badge
    content: >-
      .pill cao 24px, chấm 6px: "Hiện" là pill--good, "Ẩn" là pill thường nền card-3. Có chữ, không chỉ màu.
    ac: [AC39]
  11:
    name: Các ngôn ngữ Đã đăng
    type: list
    content: >-
      Các mã EN, VI, KO, ZH, JA, FR của bản dịch Đã đăng, mỗi mã một .pill--info 12px; chỉ liệt kê bản Đã đăng. Chưa có bản nào:
      "Chưa đăng" màu muted.
    a11y: Cả nhóm có aria-label "Đã đăng ở English, Tiếng Việt, 한국어", tên đầy đủ của từng ngôn ngữ.
    ac: [AC39]
  12:
    name: Nút "Lưu thứ tự"
    type: button
    content: >-
      Nút chính btn--primary cao 40px dưới danh sách. Chỉ hiện khi thứ tự đã khác thứ tự đã lưu.
    behavior: >-
      Lưu thứ tự của mọi tuyến qua api bằng token của admin. Lưu xong thì [2] hiện "Đã lưu lúc <giờ> · web cập nhật sau vài giây",
      và trong 30 giây danh sách tuyến của web theo thứ tự mới (AC39).
    states:
      đang lưu: Chữ "Đang lưu…", nút bị khóa.
      lỗi: >-
        Như ADM-SET01.16: .alert dưới nút, "Chưa lưu được thứ tự. Kiểm tra mạng rồi bấm Lưu thứ tự lần nữa."; 401 về
        ADM-AUTH01; 403 "Tài khoản này không có quyền đổi thứ tự tuyến." Thứ tự trên màn hình giữ nguyên để bấm lại.
    ac: [AC39, AC44]
  13:
    name: Trạng thái chưa có tuyến
    type: empty
    content: >-
      Thay [5], trong thẻ .card: icon tuyến, H2 "Chưa có tuyến nào", mô tả "Thêm tuyến đầu tiên để khách thấy giá trên web.
      Mỗi tuyến cần hai địa điểm, nên thêm địa điểm trước nếu chưa có.", nút chính "Thêm tuyến", và link "Thêm địa điểm"
      tới ADM-ROUT03.
    behavior: Nút mở ADM-ROUT02 với form trống; link mở ADM-ROUT03.
    ac: [AC39]
```

### ADM-ROUT02 · Thêm hoặc sửa tuyến

Một form dài, chia thành các thẻ theo thứ tự bạn nghĩ khi nhập một tuyến: thông tin chung (không phụ thuộc ngôn ngữ), ảnh bìa, điểm dừng, rồi nội dung của từng ngôn ngữ trong 6 tab. Một nút Lưu ở cuối lưu tuyến và cả 6 bản dịch cùng lúc; nếu có lỗi thì không gì được lưu và đầu trang có tóm tắt lỗi.

Tuyến mới ở trạng thái Ẩn (AC40). Mỗi bản dịch ở Nháp cho tới khi bạn chuyển sang Đã đăng; chỉ bản Đã đăng có trên web.

```text
ADM-ROUT02 · Thêm hoặc sửa tuyến · desktop 1440 px, nửa trên
+--------------------------------------------------------------------------------------------------+
| +----------------------+  [2] Chào buổi sáng   Đã lưu lúc 10:42 · web cập nhật     (^)           |
| | [1] Sidebar          |  [3] < Tuyến xe                                                         |
| | Lantern Drivers      |  [4] Sửa tuyến: Huế -> Hội An                                           |
| | NỘI DUNG             |  [5] Có 2 lỗi, chưa lưu: Giá 4 chỗ ...; Tiếng Việt: Slug ...            |
| |  > Tuyến xe          |  +------------------------------------------------------------------+   |
| |    Địa điểm          |  | [6] Thông tin chung                                              |   |
| | CÀI ĐẶT              |  | [7] Điểm đi [Huế        v]    [8] Điểm đến [Hội An    v]         |   |
| |    Theme dịp lễ      |  | [9] Quãng đường [120__] km    [10] Thời gian [180__] phút        |   |
| |    Tỷ giá            |  | [11] Giá 4 chỗ [1.200.000] ₫  [12] Giá 7 chỗ [1.500.000] ₫       |   |
| |                      |  | [13] Hiện trên web  (o--)  Tuyến Ẩn không có trên web            |   |
| | (moon) Giao diện tối |  +------------------------------------------------------------------+   |
| | Tài khoản            |  +------------------------------------------------------------------+   |
| +----------------------+  | [14] Ảnh bìa   [ảnh xem trước]   (Chọn ảnh) (Xóa ảnh)            |   |
|                           |      JPEG hoặc PNG, tối đa 10 MB                                 |   |
|                           +------------------------------------------------------------------+   |
|                           +------------------------------------------------------------------+   |
|                           | [15] Điểm dừng                                                   |   |
|                           | 1 [Lăng Cô        v] (^)(v)(x)                                   |   |
|                           | 2 [Đèo Hải Vân    v] (^)(v)(x)                                   |   |
|                           | (+ Thêm điểm dừng)                                               |   |
|                           +------------------------------------------------------------------+   |
+--------------------------------------------------------------------------------------------------+
```

```text
ADM-ROUT02 · Thêm hoặc sửa tuyến · desktop 1440 px, nửa dưới
+--------------------------------------------------------------------------------------------------+
| (Thanh trên và sidebar    +------------------------------------------------------------------+   |
| như nửa trên)             | [16] Nội dung theo ngôn ngữ                                      |   |
|                           | (EN v) (VI *) (KO) (ZH) (JA) (FR)    v Đã đăng   * Có lỗi        |   |
|                           | [17] Bản dịch:  (Nháp) (Đã đăng)                                 |   |
|                           | [18] Slug   /vi/routes/ [hue-hoi-an________]                     |   |
|                           | [19] Tên tuyến (H1) [Huế -> Hội An_________]                     |   |
|                           | [20] Title [__________________________] 0/..                     |   |
|                           | [21] Meta description [_____________________] 0/..               |   |
|                           | [22] Đoạn giới thiệu [_________________________]                 |   |
|                           | [23] Giá gồm (mỗi dòng một mục)  [____________]                  |   |
|                           | [24] Giá không gồm (mỗi dòng một mục) [_______]                  |   |
|                           +------------------------------------------------------------------+   |
|                           [25] (Lưu)                                                             |
+--------------------------------------------------------------------------------------------------+
```

```text
ADM-ROUT02 · Thêm hoặc sửa tuyến · mobile 390 px
+--------------------------------------+
| (=) Sửa tuyến                (^)     |
| [3] < Tuyến xe                       |
| [4] Sửa tuyến: Huế -> Hội An         |
| [6] Thông tin chung, một cột         |
| [7] Điểm đi [Huế            v]       |
| [8] Điểm đến [Hội An        v]       |
| [9] km [120__]  [10] phút [180_]     |
| [11] Giá 4 chỗ [1.200.000] ₫         |
| [12] Giá 7 chỗ [1.500.000] ₫         |
| [13] Hiện trên web  (o--)            |
| [14] Ảnh bìa, [15] Điểm dừng:        |
|      mỗi thẻ một khối                |
| [16] (EN)(VI)(KO)(ZH)(JA)(FR) ->     |
|      vuốt ngang                      |
| [17] (Nháp) (Đã đăng)                |
| [18] Slug [_________________]        |
| [19] Tên [___________________]       |
| [20] Title [21] Meta [22] Giới thiệu |
| [23] Giá gồm  [24] Giá không gồm     |
| [25] (          Lưu          )       |
| [5] Tóm tắt lỗi ở đầu trang          |
+--------------------------------------+
```

```yaml
screen: ADM-ROUT02
route: /routes/:routeId
blocks:
  1:
    name: Sidebar
    type: nav
    content: Như ADM-ROUT01.1; mục "Tuyến xe" ở trạng thái đang xem.
    ac: [AC38]
  2:
    name: Thanh trên
    type: header
    content: Như ADM-ROUT01.2. Sau khi lưu tuyến mới, trang chuyển tới /routes/:routeId của nó và dòng trạng thái hiện ở đây.
    ac: [AC40]
  3:
    name: Link "Tuyến xe"
    type: link
    content: Icon mũi tên trái 16px và chữ "Tuyến xe" 13.5px 600 màu accent-text, trên H1; vùng bấm cao 44px.
    behavior: Về ADM-ROUT01. Chưa có xác nhận khi bỏ thay đổi chưa lưu (ngoài phạm vi Epic này).
  4:
    name: Tiêu đề trang
    type: heading
    content: >-
      H1 "Thêm tuyến" ở /routes/new; "Sửa tuyến: Huế → Hội An" khi sửa, tên theo ngôn ngữ của admin. Mô tả 14px muted: "Giá và
      điểm dừng dùng chung cho mọi ngôn ngữ; chữ nhập riêng cho từng ngôn ngữ ở thẻ cuối."
    ac: [AC40]
  5:
    name: Tóm tắt lỗi
    type: alert
    content: >-
      .alert role="alert" ở đầu form, chỉ hiện khi lưu không được: dòng đậm "Có 2 lỗi, chưa lưu." rồi danh sách, mỗi lỗi một link
      "Giá 4 chỗ: nhập giá từ 1.000 đến 100.000.000 ₫." hay "Tiếng Việt, Slug: slug này đã có ở tuyến khác."
    behavior: >-
      Lưu không được thì focus chuyển vào đây. Bấm một lỗi thì chuyển sang tab đúng (nếu lỗi nằm ở tab ngôn ngữ) và đưa focus
      về ô sai. Mỗi ô sai cũng có lỗi riêng ngay dưới nó.
    a11y: Mỗi tab có lỗi mang chấm lỗi ở [16]; ô sai có aria-invalid="true" và aria-describedby trỏ tới lỗi của nó.
    ac: [AC41]
  6:
    name: Thẻ "Thông tin chung"
    type: card
    content: >-
      Thẻ .card, H2 "Thông tin chung". Ô xếp lưới hai cột từ 761px (Điểm đi | Điểm đến, km | phút, giá 4 chỗ | giá 7 chỗ), một
      cột dưới 761px. Nhãn 12.5px 600 cách ô 6px, như .field.
    ac: [AC40]
  7:
    name: Ô Điểm đi
    type: select
    content: >-
      Nhãn "Điểm đi" và một select gốc kiểu .input (cao 42px). Các lựa chọn là mọi địa điểm, A đến Z theo tên ở ngôn ngữ của
      admin, sau lựa chọn đầu "Chọn địa điểm". Dưới ô có link "Thêm địa điểm" tới ADM-ROUT03; khi chưa có địa điểm nào, link đó là
      câu "Chưa có địa điểm. Thêm địa điểm trước."
    validation: Bắt buộc. "Chọn điểm đi."
    ac: [AC40, AC41]
  8:
    name: Ô Điểm đến
    type: select
    content: Như [7], nhãn "Điểm đến".
    validation: >-
      Bắt buộc. Trùng điểm đi thì lỗi nằm ở ô này: "Điểm đến phải khác điểm đi." (AC41)
    ac: [AC40, AC41]
  9:
    name: Ô Quãng đường
    type: input
    content: Nhãn "Quãng đường", ô .input số nguyên (inputmode="numeric"), hậu tố "km" bên phải trong ô.
    validation: Bắt buộc ở phần chung của tuyến (cùng điểm đi, điểm đến và thời gian), số nguyên dương. Lỗi "Nhập quãng đường bằng km."
    a11y: Hậu tố nằm trong nhãn truy cập của ô, "Quãng đường, km".
    ac: [AC40]
  10:
    name: Ô Thời gian
    type: input
    content: >-
      Nhãn "Thời gian", ô .input số nguyên, hậu tố "phút". Dưới ô, chữ muted 12.5px cho biết web hiện thế nào: "Web hiện ≈ 3 giờ".
    validation: Bắt buộc ở phần chung của tuyến (cùng điểm đi, điểm đến và quãng đường), số nguyên dương. Lỗi "Nhập thời gian bằng phút."
    ac: [AC40]
  11:
    name: Ô Giá xe 4 chỗ
    type: input
    content: >-
      Nhãn "Giá xe 4 chỗ", ô .input (inputmode="numeric"), hậu tố "₫". Nhận "1200000", "1.200.000" hay "1,200,000", rồi hiện
      "1.200.000" khi rời ô. Có thể để trống: loại xe này không hiện trên web.
    validation: >-
      Số nguyên từ 1.000 đến 100.000.000: "Nhập giá từ 1.000 đến 100.000.000 ₫." Không phải số: "Giá phải là một số." (AC41)
    ac: [AC40, AC41, AC42]
  12:
    name: Ô Giá xe 7 chỗ
    type: input
    content: Như [11], nhãn "Giá xe 7 chỗ".
    validation: Như [11].
    ac: [AC40, AC41, AC42]
  13:
    name: Công tắc "Hiện trên web"
    type: switch
    content: >-
      .switch 46 × 28px và nhãn "Hiện trên web", dòng mô tả 12.5px muted: "Tuyến Ẩn không có trên web ở mọi ngôn ngữ. Admin không xóa
      tuyến: muốn gỡ tuyến, chuyển sang Ẩn." Tuyến mới tắt (Ẩn).
    behavior: >-
      Bật rồi Lưu thì trong 30 giây tuyến có trên web, ở các ngôn ngữ có bản Đã đăng, trong danh sách, footer và gợi ý của
      thanh nhắn tin (AC40). Tắt rồi Lưu thì trang tuyến trả 404 ở mọi ngôn ngữ và tuyến ra khỏi mọi danh sách (AC43).
    validation: >-
      Bật mà cả hai giá trống: lỗi dưới công tắc, "Tuyến Hiện cần ít nhất một giá." (AC41)
    a11y: role="switch", aria-checked, tên "Hiện trên web".
    ac: [AC40, AC41, AC43]
  14:
    name: Thẻ "Ảnh bìa"
    type: upload
    content: >-
      Thẻ .card, H2 "Ảnh bìa". Ảnh xem trước 160 × 120px bo r-md (ld-photo khi chưa có ảnh, kèm chữ "Chưa có ảnh: web hiện dải
      màu thay ảnh"), nút "Chọn ảnh" (.btn; "Đổi ảnh" khi đã có) và nút "Xóa ảnh" (.btn dạng phẳng). Dòng hướng dẫn 12.5px muted,
      luôn hiện dưới các nút (NFR13): "JPEG hoặc PNG, tối đa 10 MB. Nên dùng ảnh có cạnh dài khoảng 3.000 px; hệ thống tự thu nhỏ
      về 2.048 px." Không có ô nhập chữ thay thế.
    behavior: >-
      Chọn file thì ảnh xem trước hiện ngay từ file đã chọn, và ảnh được tải lên ngay (mục "Ảnh" của plan, phần Tải lên ngay
      khi chọn): dưới các nút có dòng "Đang tải ảnh lên…", và nút Lưu khóa tới khi tải xong. Lưu chỉ gửi id của ảnh. Chọn ảnh
      khác trong lúc đang tải thì chỉ ảnh chọn sau cùng được dùng; "Xóa ảnh" dừng việc tải.
    validation: >-
      Kiểm ngay khi chọn, trước khi gửi: ô chọn file chỉ nhận JPEG và PNG; file khác kiểu thì cùng chữ với IMAGE_TYPE_UNSUPPORTED,
      để một lỗi chỉ có một chữ; lớn hơn 10 MB thì "Ảnh lớn hơn 10 MB.". api kiểm lại và có thể từ chối; chữ lỗi hiện dưới các nút,
      theo mã của api (NFR13): IMAGE_TYPE_UNSUPPORTED "Định dạng ảnh không hỗ trợ. Chỉ nhận JPEG và PNG. Hãy lưu lại ảnh dạng
      JPEG rồi tải lên."; IMAGE_DIMENSIONS_TOO_LARGE "Ảnh quá lớn. Hãy thu nhỏ ảnh còn cạnh dài khoảng 3.000 px rồi tải lên.";
      IMAGE_UNREADABLE "Không đọc được ảnh, file có thể bị hỏng. Hãy mở ảnh và lưu lại dạng JPEG rồi tải lên."; 413 của api hay
      Caddy "Ảnh lớn hơn 10 MB.". Ảnh sai không được nhận: form không lưu cho tới khi chọn ảnh khác hay bỏ ảnh đó, và tóm tắt
      lỗi có dòng "Ảnh bìa: <chữ lỗi>" (AC41). Ảnh bìa không bắt buộc, kể cả khi tuyến Hiện: tuyến chưa có ảnh vẫn lưu và đăng
      được, và web hiện dải màu ld-photo ở thẻ tuyến (USR-ROUT01.7) và ở đầu trang tuyến (USR-ROUT02.2).
    a11y: >-
      Nút "Chọn ảnh" mở hộp chọn file gốc (input type="file", accept="image/jpeg,image/png"); dòng hướng dẫn và lỗi nối với nút
      qua aria-describedby; dòng "Đang tải ảnh lên…" là role="status".
    ac: [AC40, AC41]
  15:
    name: Thẻ "Điểm dừng"
    type: list
    content: >-
      Thẻ .card, H2 "Điểm dừng", mô tả 12.5px muted "Theo thứ tự đi từ điểm đi tới điểm đến." Một ol; mỗi dòng: số thứ tự, select địa
      điểm (như [7]), nút Lên, Xuống (.icon-btn--sm) và Bỏ (icon dấu x). Cuối thẻ nút "Thêm điểm dừng" (.btn).
    behavior: >-
      "Thêm điểm dừng" thêm một dòng ở cuối với select trống. Lên, Xuống đổi chỗ như ADM-ROUT01.7. Bỏ bỏ dòng ngay, không hỏi,
      vì chưa lưu. Thứ tự của danh sách là thứ tự trên trang tuyến (AC19).
    states:
      chưa có điểm dừng: Chữ "Chưa có điểm dừng" màu muted; tuyến không có điểm dừng thì trang tuyến không có khối đó.
    a11y: aria-label của các nút nêu tên địa điểm, như "Chuyển Lăng Cô xuống".
    ac: [AC19, AC40]
  16:
    name: Thẻ "Nội dung theo ngôn ngữ" và các tab
    type: tabs
    content: >-
      Thẻ .card, H2 "Nội dung theo ngôn ngữ", rồi thanh tab sáu ngôn ngữ EN, VI, KO, ZH, JA, FR (mã 12.5px 700, tên đầy đủ trong tên
      truy cập). Mỗi tab có dấu trạng thái: dấu tick khi bản Đã đăng, vòng rỗng khi Nháp, chấm lỗi (icon dấu chấm than) khi có lỗi.
      Tab đang chọn nền surface đặc như nút đang chọn của .seg. Dưới 761px thanh tab cuộn ngang, không xuống dòng.
    behavior: >-
      Chuyển tab không làm mất chữ đã nhập: cả sáu bản nằm trong một form. Mở form thì tab đầu là EN. Một tab có lỗi thì tab đó mang
      chấm lỗi dù đang không chọn.
    a11y: >-
      role="tablist", mỗi tab role="tab" với aria-selected và aria-controls; mũi tên trái phải, Home và End chuyển tab; tên
      truy cập kiểu "Tiếng Việt, Đã đăng, có lỗi". Panel role="tabpanel" mang lang của ngôn ngữ đó (lang="ko"…), để font và trình đọc
      màn hình đúng.
    ac: [AC40, AC41]
  17:
    name: Trạng thái của bản dịch
    type: segmented control
    content: >-
      .seg hai nút "Nháp" và "Đã đăng", mô tả 12.5px muted "Chỉ bản Đã đăng có trên web." Bản dịch mới ở Nháp.
    behavior: >-
      Chuyển về Nháp rồi Lưu thì chỉ ngôn ngữ đó mất khỏi web; các ngôn ngữ khác giữ nguyên (AC43). Đã đăng thì các ô bắt buộc của tab
      này được kiểm.
    a11y: Mỗi nút có aria-pressed.
    ac: [AC40, AC41, AC43]
  18:
    name: Ô Slug
    type: input
    content: >-
      Nhãn "Slug". Trước ô là tiền tố cố định "/vi/routes/" theo ngôn ngữ của tab, màu muted. Dưới ô, chữ 12.5px muted: "Chữ thường không
      dấu, số và gạch ngang." Khi sửa slug của một bản Đã đăng, thêm: "Đổi slug thì URL cũ tự chuyển sang URL mới."
    validation: >-
      Chỉ chữ thường không dấu, số và gạch ngang; duy nhất trong cùng ngôn ngữ. Lỗi: "Slug chỉ có chữ thường không dấu, số và gạch ngang." hay "Slug
      này đã có ở tuyến khác." Bắt buộc khi Đã đăng. Kể cả ở ko, zh, ja, slug là chữ Latin (ADR-0005). (AC41)
    ac: [AC30, AC41]
  19:
    name: Ô Tên tuyến
    type: input
    content: >-
      Nhãn "Tên tuyến (tiêu đề H1 của trang)", ô .input; gợi ý "Ví dụ Huế → Hội An".
    validation: Bắt buộc khi Đã đăng, như slug, title và meta description. Lỗi "Nhập tên tuyến."
    ac: [AC41]
  20:
    name: Ô Title
    type: input
    content: >-
      Nhãn "Title (hiện trên Google)", ô .input, kèm bộ đếm ký tự "42/60" ở cuối nhãn. Giới hạn lấy từ mục SEO của SPEC (60 chỉ là ví
      dụ), vượt thì bộ đếm đổi màu bad và có chữ "Quá dài", nhưng không chặn lưu trừ khi seo nói khác.
    validation: Bắt buộc khi Đã đăng, như slug, tên tuyến và meta description.
    a11y: Bộ đếm là aria-live="polite" nhưng chỉ đọc khi vượt giới hạn, để không đọc từng ký tự.
    ac: [AC41]
  21:
    name: Ô Meta description
    type: textarea
    content: Nhãn "Meta description", textarea 3 dòng kiểu .input, bộ đếm như [20].
    validation: Bắt buộc khi Đã đăng, như slug, tên tuyến và title.
    ac: [AC41]
  22:
    name: Ô Đoạn giới thiệu
    type: textarea
    content: >-
      Nhãn "Đoạn giới thiệu", textarea 6 dòng. Dòng trống tách đoạn. Hiện ở trang tuyến dưới phần chip (USR-ROUT02.8).
    ac: [AC31, AC41]
  23:
    name: Ô Giá gồm
    type: textarea
    content: >-
      Nhãn "Giá đã gồm", textarea 5 dòng, gợi ý "Mỗi dòng một mục. Ví dụ: xăng và tài xế." Ghế trẻ em, nếu có, bạn ghi ở đây hay ở
      [24] (ngoài phạm vi của SPEC). Để trống thì phần này không hiện trên web.
    ac: [AC18, AC41]
  24:
    name: Ô Giá không gồm
    type: textarea
    content: Như [23], nhãn "Giá không gồm". Để trống thì phần này không hiện trên web.
    ac: [AC18, AC41]
  25:
    name: Nút "Lưu"
    type: button
    content: Nút chính btn--primary cao 40px cuối form; dưới 761px rộng hết khung.
    behavior: >-
      Kiểm toàn form, rồi lưu tuyến và cả 6 bản dịch qua api bằng token của admin. Thành công: [2] hiện "Đã lưu lúc <giờ> · web cập nhật sau
      vài giây"; tuyến mới ở trạng thái Ẩn và trang chuyển tới /routes/:routeId của nó. Web đổi trong 30 giây, không build lại, theo
      cách của theme dịp lễ (AC40, AC42).
    states:
      đang lưu: Chữ "Đang lưu…", nút bị khóa.
      lỗi kiểm dữ liệu: Không gì được lưu; hiện [5] và lỗi dưới từng ô sai (AC41).
      lỗi mạng: >-
        Như ADM-SET01.16: .alert dưới nút, "Chưa lưu được tuyến. Kiểm tra mạng rồi bấm Lưu lần nữa."; dữ liệu trong form giữ
        nguyên.
      không đăng nhập hay không có quyền: >-
        401 về ADM-AUTH01, đăng nhập xong quay lại trang này; 403 "Tài khoản này không có quyền sửa tuyến." Không gì đổi (AC44).
    ac: [AC40, AC41, AC42, AC44]
```

### ADM-ROUT03 · Địa điểm

Danh mục các nơi bạn dùng cho tuyến: thành phố, sân bay, điểm tham quan. Nhập mỗi địa điểm một lần, tên ở cả 6 ngôn ngữ, rồi chọn nó ở nhiều tuyến. Địa điểm không có trang riêng trên web.

Danh sách xếp A đến Z theo tên ở ngôn ngữ của admin, không có tìm kiếm hay phân trang vì số địa điểm còn nhỏ. Dưới 761px, mỗi dòng thành một khối xếp dọc, như ADM-ROUT01.

```text
ADM-ROUT03 · Địa điểm · desktop 1440 px
+--------------------------------------------------------------------------------------------------+
| +----------------------+  [2] Chào buổi sáng   Đã lưu lúc 10:42 · web cập nhật     (^)           |
| | [1] Sidebar          |                                                                         |
| | Lantern Drivers      |  [3] Địa điểm                               [4] (+ Thêm địa điểm)       |
| | NỘI DUNG             |      Thành phố, sân bay và điểm tham quan dùng cho các tuyến.           |
| |    Tuyến xe          |  +------------------------------------------------------------------+   |
| |  > Địa điểm          |  | [5] Danh sách địa điểm                                           |   |
| | CÀI ĐẶT              |  | [6] [img] Sân bay Đà Nẵng     [7] (Sân bay)   [8] Dùng ở 2 tuyến |   |
| |    Theme dịp lễ      |  |     [img] Đà Nẵng                              Dùng ở 3 tuyến    |   |
| |    Tỷ giá            |  |     [img] Đèo Hải Vân                          Chưa dùng         |   |
| |                      |  +------------------------------------------------------------------+   |
| | (moon) Giao diện tối |                                                                         |
| | Tài khoản            |  [9] Chưa có địa điểm nào. (+ Thêm địa điểm)   (khi danh sách trống)    |
| +----------------------+                                                                         |
+--------------------------------------------------------------------------------------------------+
```

```yaml
screen: ADM-ROUT03
route: /places
blocks:
  1:
    name: Sidebar
    type: nav
    content: Như ADM-ROUT01.1; mục "Địa điểm" ở trạng thái đang xem.
    ac: [AC38]
  2:
    name: Thanh trên
    type: header
    content: Như ADM-ROUT01.2.
  3:
    name: Tiêu đề trang "Địa điểm"
    type: heading
    content: >-
      H1 "Địa điểm" như ADM-SET01.12, mô tả 14px muted: "Thành phố, sân bay và điểm tham quan dùng cho các tuyến. Mỗi địa
      điểm nhập một lần, ở cả 6 ngôn ngữ."
    ac: [AC35]
  4:
    name: Nút "Thêm địa điểm"
    type: link
    content: Như ADM-ROUT01.4, chữ "Thêm địa điểm".
    behavior: Mở ADM-ROUT04 ở /places/new, với form trống.
    ac: [AC35]
  5:
    name: Danh sách địa điểm
    type: list
    content: >-
      Thẻ .card kính có H2 "Danh sách địa điểm". Một ul, mỗi địa điểm một li ngăn nhau bằng vạch line.
    states:
      đang tải: Như ADM-ROUT01.5.
      lỗi tải: Như ADM-ROUT01.5, chữ "Chưa tải được danh sách địa điểm."
      trống: Như [9].
    ac: [AC35]
  6:
    name: Tên địa điểm
    type: link
    content: >-
      Một li: ảnh nhỏ 48 × 36px bo r-sm (khi chưa có ảnh là icon ghim trên nền card-3, aria-hidden), tên địa điểm là link 14px 600 màu
      ink ở ngôn ngữ của admin, và dưới nó tên ở ngôn ngữ còn lại của admin (vi hay en) 12.5px muted.
    behavior: Bấm tên mở ADM-ROUT04 của địa điểm.
    ac: [AC35]
  7:
    name: Dấu "Sân bay"
    type: badge
    content: .pill--info cao 24px với icon máy bay 14px và chữ "Sân bay"; chỉ địa điểm có dấu sân bay.
    ac: [AC35]
  8:
    name: Số tuyến đang dùng
    type: text
    content: >-
      "Dùng ở 2 tuyến" hay "Chưa dùng", 12.5px muted, cuối dòng. Nói trước điều AC37 sẽ chặn: địa điểm đang dùng không xóa
      được.
    ac: [AC37]
  9:
    name: Trạng thái chưa có địa điểm
    type: empty
    content: >-
      Thay [5], trong thẻ .card: icon ghim, H2 "Chưa có địa điểm nào", mô tả "Thêm các thành phố, sân bay và điểm tham quan bạn đi
      qua; rồi tạo tuyến từ chúng.", nút chính "Thêm địa điểm".
    behavior: Mở ADM-ROUT04 với form trống.
    ac: [AC35]
```

### ADM-ROUT04 · Thêm hoặc sửa địa điểm

Form của một địa điểm. Phần dùng chung (dấu sân bay, ảnh) ở trên, rồi nội dung theo ngôn ngữ trong 6 tab: tên (bắt buộc ở cả 6), mô tả ngắn (không bắt buộc), và với sân bay, đoạn "Đón sân bay" gồm 3 mục. Tab và cách lưu như ADM-ROUT02.

Phần "Xóa địa điểm" ở cuối trang, chỉ khi sửa. Địa điểm đang là điểm đi, điểm đến hay điểm dừng của một tuyến thì không xóa được và trang nêu tên các tuyến đó (AC37).

```text
ADM-ROUT04 · Thêm hoặc sửa địa điểm · desktop 1440 px
+--------------------------------------------------------------------------------------------------+
| +----------------------+  [2] Thanh trên như ADM-ROUT01.2                                        |
| | [1] Sidebar          |  [3] < Địa điểm                                                         |
| | Lantern Drivers      |  [4] Sửa địa điểm: Sân bay Đà Nẵng                                      |
| | NỘI DUNG             |  [5] Có 1 lỗi, chưa lưu: Tiếng Hàn: thiếu tên                           |
| |    Tuyến xe          |  +------------------------------------------------------------------+   |
| |  > Địa điểm          |  | [6] Thông tin chung                                              |   |
| | CÀI ĐẶT              |  | [7] Đây là sân bay (o--)                                         |   |
| |    Theme dịp lễ      |  | [8] Ảnh  [xem trước] (Chọn ảnh) (Xóa ảnh)                        |   |
| |    Tỷ giá            |  +------------------------------------------------------------------+   |
| |                      |  +------------------------------------------------------------------+   |
| | (moon) Giao diện tối |  | [9] Nội dung theo ngôn ngữ                                       |   |
| | Tài khoản            |  | (EN v) (VI v) (KO *) (ZH) (JA) (FR)                              |   |
| +----------------------+  | [10] Tên [Sân bay Đà Nẵng_____________]                          |   |
|                           | [11] Mô tả ngắn [____________________]                           |   |
|                           | [12] ĐÓN SÂN BAY (chỉ khi là sân bay)                            |   |
|                           | [13] Tài xế đợi ở đâu [_____________]                            |   |
|                           | [14] Chờ bao lâu [____________________]                          |   |
|                           | [15] Chuyến bay trễ thì sao [__________]                         |   |
|                           +------------------------------------------------------------------+   |
|                           [16] (Lưu)                                                             |
|                           +------------------------------------------------------------------+   |
|                           | [17] Xóa địa điểm   (Xóa địa điểm)                               |   |
|                           | [18] Không xóa được: đang dùng ở Huế -> Hội An, ...              |   |
|                           +------------------------------------------------------------------+   |
+--------------------------------------------------------------------------------------------------+
```

```yaml
screen: ADM-ROUT04
route: /places/:placeId
blocks:
  1:
    name: Sidebar
    type: nav
    content: Như ADM-ROUT01.1; mục "Địa điểm" ở trạng thái đang xem.
    ac: [AC38]
  2:
    name: Thanh trên
    type: header
    content: Như ADM-ROUT01.2. Sau khi lưu địa điểm mới, trang chuyển tới /places/:placeId của nó và dòng trạng thái hiện ở đây.
    ac: [AC35]
  3:
    name: Link "Địa điểm"
    type: link
    content: Như ADM-ROUT02.3, chữ "Địa điểm".
    behavior: Về ADM-ROUT03.
  4:
    name: Tiêu đề trang
    type: heading
    content: >-
      H1 "Thêm địa điểm" ở /places/new; "Sửa địa điểm: Sân bay Đà Nẵng" khi sửa, tên theo ngôn ngữ của admin.
    ac: [AC35]
  5:
    name: Tóm tắt lỗi
    type: alert
    content: >-
      Như ADM-ROUT02.5, lỗi như "Tiếng Hàn, Tên: nhập tên tiếng Hàn."
    behavior: Như ADM-ROUT02.5.
    ac: [AC35, AC36]
  6:
    name: Thẻ "Thông tin chung"
    type: card
    content: Thẻ .card, H2 "Thông tin chung", chứa [7] và [8].
  7:
    name: Công tắc "Đây là sân bay"
    type: switch
    content: >-
      .switch và nhãn "Đây là sân bay", mô tả 12.5px muted: "Tuyến đi từ sân bay này có nhãn Đón sân bay, đoạn Đón sân bay, và
      thanh nhắn tin ở trang chủ hỏi số hiệu chuyến bay."
    behavior: >-
      Bật thì nhóm "Đón sân bay" [12] hiện trong mỗi tab. Tắt thì nhóm đó ẩn, chữ đã nhập giữ trong form tới khi lưu; sa chốt trong plan
      có giữ chữ đó trong dữ liệu hay không. Khi tắt dấu của một sân bay đang có tuyến, dưới công tắc hiện cảnh báo: "Các tuyến đi từ đây sẽ mất nhãn và đoạn Đón sân bay."
    a11y: role="switch", aria-checked, tên "Đây là sân bay".
    ac: [AC5, AC23]
  8:
    name: Ảnh của địa điểm
    type: upload
    content: >-
      Như ADM-ROUT02.14, nhãn "Ảnh", mô tả "Hiện ở điểm dừng của trang tuyến. Không bắt buộc." Không có ô chữ thay thế.
    behavior: Như ADM-ROUT02.14.
    validation: >-
      Như ADM-ROUT02.14 (JPEG hoặc PNG, tối đa 10 MB, chữ lỗi theo mã của api); dòng của tóm tắt lỗi là "Ảnh: <chữ lỗi>".
    ac: [AC19, AC35]
  9:
    name: Thẻ "Nội dung theo ngôn ngữ" và các tab
    type: tabs
    content: >-
      Như ADM-ROUT02.16: thẻ .card, sáu tab EN, VI, KO, ZH, JA, FR với dấu trạng thái. Ở đây dấu "đủ" là có tên, và dấu lỗi hiện khi thiếu
      tên hay khi đoạn Đón sân bay mới nhập 1 hay 2 trong 3 mục.
    a11y: Như ADM-ROUT02.16, mỗi panel có lang của ngôn ngữ đó.
    ac: [AC35, AC36]
  10:
    name: Ô Tên địa điểm
    type: input
    content: >-
      Nhãn "Tên địa điểm", ô .input, gợi ý "Ví dụ Sân bay Đà Nẵng".
    validation: >-
      Bắt buộc ở cả 6 ngôn ngữ. Thiếu một ngôn ngữ thì ô đó báo "Nhập tên tiếng Hàn." và không gì được lưu (AC35).
    ac: [AC35, AC37]
  11:
    name: Ô Mô tả ngắn
    type: textarea
    content: >-
      Nhãn "Mô tả ngắn (không bắt buộc)", textarea 3 dòng, gợi ý "Hiện dưới tên khi địa điểm là điểm dừng của một tuyến." Để trống
      thì điểm dừng chỉ có tên.
    ac: [AC19, AC35]
  12:
    name: Nhóm "Đón sân bay"
    type: fieldset
    content: >-
      Chỉ khi [7] bật. fieldset có legend "Đón sân bay", mô tả 12.5px muted: "Hiện ở trang của mọi tuyến đi từ sân bay này. Nhập đủ 3 mục,
      hay để trống cả 3." Chứa [13], [14], [15].
    validation: >-
      Chỉ 1 hay 2 trong 3 mục có chữ ở một ngôn ngữ thì mỗi ô còn trống báo "Nhập đủ cả 3 mục, hay xóa hết chữ của ngôn ngữ này." và không gì
      được lưu (AC36).
    ac: [AC23, AC36]
  13:
    name: Ô "Tài xế đợi ở đâu"
    type: textarea
    content: Nhãn "Tài xế đợi ở đâu", textarea 3 dòng. Chữ này là bước 1 của khối Đón sân bay ở trang tuyến.
    ac: [AC23, AC36]
  14:
    name: Ô "Chờ bao lâu"
    type: textarea
    content: >-
      Nhãn "Chờ bao lâu", textarea 3 dòng. Chờ miễn phí bao lâu là chính sách của bạn: nó nằm trong chữ bạn soạn, không nằm trong code.
    ac: [AC23, AC36]
  15:
    name: Ô "Chuyến bay trễ thì sao"
    type: textarea
    content: Nhãn "Chuyến bay trễ thì sao", textarea 3 dòng.
    ac: [AC23, AC36]
  16:
    name: Nút "Lưu"
    type: button
    content: Như ADM-ROUT02.25.
    behavior: >-
      Kiểm toàn form rồi lưu địa điểm và cả 6 ngôn ngữ. Thành công: "Đã lưu lúc <giờ> · web cập nhật sau vài giây". Trong 30 giây,
      trang của mọi tuyến đi từ sân bay này hiện chữ mới (AC36), và web hiện tên mới ở mọi chỗ dùng nó (AC37).
    states:
      đang lưu: Như ADM-ROUT02.25.
      lỗi kiểm dữ liệu: Không gì được lưu; hiện [5] và lỗi dưới từng ô sai.
      lỗi mạng: Như ADM-ROUT02.25, chữ "Chưa lưu được địa điểm."
      không đăng nhập hay không có quyền: Như ADM-ROUT02.25, 403 "Tài khoản này không có quyền sửa địa điểm."
    ac: [AC35, AC36, AC37, AC44]
  17:
    name: Vùng "Xóa địa điểm"
    type: card
    content: >-
      Thẻ .card cuối trang, chỉ khi sửa (không có ở /places/new). H2 "Xóa địa điểm", mô tả "Chỉ xóa được địa điểm không tuyến nào dùng.", và
      nút "Xóa địa điểm" (.btn kiểu nguy hiểm: nền bad-soft, chữ bad, viền bad).
    behavior: >-
      Địa điểm không tuyến nào dùng: mở hộp thoại xác nhận (dialog gốc) "Xóa "Đèo Hải Vân"? Không hoàn tác được." với "Hủy" (mặc định có focus) và
      "Xóa"; xóa xong về ADM-ROUT03 và dòng trạng thái hiện "Đã xóa địa điểm". Địa điểm đang dùng: không xóa, không mở hộp thoại, hiện [18].
    a11y: Hộp thoại role="dialog" (hay alertdialog), aria-modal="true", giữ focus bên trong, Esc đóng và focus về nút "Xóa địa điểm".
    ac: [AC37]
  18:
    name: Thông báo "không xóa được"
    type: alert
    content: >-
      .alert role="alert" dưới nút [17]: "Chưa xóa được "Sân bay Đà Nẵng" vì đang dùng ở: Huế → Hội An, Sân bay Đà Nẵng → Hội An." Mỗi tên tuyến là
      link mở ADM-ROUT02 của tuyến đó.
    behavior: Không gì bị xóa. Bấm tên tuyến thì sang ADM-ROUT02.
    ac: [AC37]
```

### ADM-SET02 · Tỷ giá

Trang nhỏ trong nhóm Cài đặt: một ô và một nút Lưu, theo kiểu của ADM-SET01. Tỷ giá là số đồng cho 1 USD, bạn tự cập nhật; web không gọi API tỷ giá. Để trống thì web chỉ hiện giá VND. Production bắt đầu với tỷ giá trống.

```text
ADM-SET02 · Tỷ giá · desktop 1440 px
+--------------------------------------------------------------------------------------------------+
| +----------------------+  [2] Chào buổi sáng   Đã lưu lúc 10:42 · web cập nhật     (^)           |
| | [1] Sidebar          |                                                                         |
| | Lantern Drivers      |  [3] Tỷ giá                                                             |
| | NỘI DUNG             |      Tỷ giá USD để web hiện giá khoảng bằng đô la.                      |
| |    Tuyến xe          |  +------------------------------------------------------------------+   |
| |    Địa điểm          |  | [4] Tỷ giá USD                                                   |   |
| | CÀI ĐẶT              |  | [5] 1 USD = [26.000____] ₫                                       |   |
| |    Theme dịp lễ      |  | [6] Ví dụ: 1.200.000 ₫ ~ $46                                     |   |
| |  > Tỷ giá            |  | [7] Số đồng cho 1 USD, từ 10.000 đến 100.000. Trống: chỉ VND.    |   |
| |                      |  | [8] Lỗi: nhập một số nguyên từ 10.000 đến 100.000                |   |
| | (moon) Giao diện tối |  | [9] (Lưu)                                                        |   |
| | Tài khoản            |  +------------------------------------------------------------------+   |
| +----------------------+                                                                         |
+--------------------------------------------------------------------------------------------------+
```

```yaml
screen: ADM-SET02
route: /settings/exchange-rate
blocks:
  1:
    name: Sidebar
    type: nav
    content: Như ADM-ROUT01.1; mục "Tỷ giá" ở trạng thái đang xem.
    ac: [AC38]
  2:
    name: Thanh trên
    type: header
    content: Như ADM-ROUT01.2.
    ac: [AC45]
  3:
    name: Tiêu đề trang "Tỷ giá"
    type: heading
    content: >-
      H1 "Tỷ giá" như ADM-SET01.12, mô tả 14px muted: "Đặt tỷ giá USD để web hiện giá khoảng bằng đô la cạnh giá VND. Web không gọi API tỷ giá;
      bạn tự cập nhật ở đây."
    ac: [AC45]
  4:
    name: Thẻ "Tỷ giá USD"
    type: card
    content: >-
      Thẻ .card kính rộng tối đa 760px như ADM-SET01.13, H2 "Tỷ giá USD" 15px 600, aria-labelledby trỏ tới H2. Chứa [5] đến [9].
    ac: [AC45]
  5:
    name: Ô tỷ giá
    type: input
    content: >-
      Nhãn "1 USD =" 12.5px 600, ô .input (inputmode="numeric") rộng tối đa 220px, hậu tố "₫". Nhận "26000" hay "26.000" và hiện "26.000"
      khi rời ô. Mở trang thì hiện tỷ giá đang dùng, hay trống khi chưa đặt.
    validation: >-
      Trống: hợp lệ, web chỉ hiện VND. Có chữ thì phải là số nguyên từ 10.000 đến 100.000, không thì báo [8].
    states:
      focus: Viền accent 1.5px và quầng accent-soft 4px.
    a11y: Nhãn gắn với ô; [7] nối qua aria-describedby; lỗi aria-invalid.
    ac: [AC45]
  6:
    name: Ví dụ xem trước
    type: text
    content: >-
      "Ví dụ: 1.200.000 ₫ ≈ ~$46", 13.5px muted, dưới ô; tính theo giá trị đang gõ, bằng cùng hàm đổi giá với web (làm tròn tới đô la,
      nửa đô la làm tròn lên). Trống hay không hợp lệ thì "Chưa có tỷ giá: web chỉ hiện giá VND."
    a11y: aria-live="polite", chỉ đọc khi ô rời focus, để không đọc theo từng phím.
    ac: [AC24, AC25, AC45]
  7:
    name: Ghi chú
    type: text
    content: >-
      Icon thông tin 17px và chữ 12.5px muted: "Số đồng cho 1 USD, số nguyên từ 10.000 đến 100.000. Để trống thì web chỉ hiện giá
      VND."
    ac: [AC45]
  8:
    name: Lỗi của ô tỷ giá
    type: text
    content: >-
      Dưới ô, chữ bad 12.5px có icon, ô có viền bad: "Nhập một số nguyên từ 10.000 đến 100.000." Tỷ giá cũ giữ nguyên trên web và trong
      trang.
    a11y: role="alert"; ô có aria-invalid="true".
    ac: [AC45]
  9:
    name: Nút "Lưu"
    type: button
    content: Nút chính btn--primary cao 40px, như ADM-SET01.16 với chữ "Lưu".
    behavior: >-
      Lưu tỷ giá qua api bằng token của admin. Thành công: [2] hiện "Đã lưu lúc <giờ> · web cập nhật sau vài giây", và trong 30 giây mọi giá USD
      trên web tính theo tỷ giá mới, hay chỉ còn VND khi ô trống (AC45).
    states:
      không đổi: Khi giá trị trùng tỷ giá đang dùng, nút mờ và không lưu (aria-disabled="true"), như ADM-SET01.16.
      đang lưu: Chữ "Đang lưu…", nút bị khóa.
      lỗi: >-
        Như ADM-SET01.16: .alert dưới nút, "Chưa lưu được tỷ giá. Kiểm tra mạng rồi bấm Lưu lần nữa."; 401 về ADM-AUTH01; 403 "Tài khoản
        này không có quyền đổi tỷ giá." Tỷ giá đang dùng giữ nguyên (AC44).
    ac: [AC44, AC45]
```

## Design System

Cả tám màn hình là khung chữ, không có ảnh, nên không có giá trị đọc từ ảnh: mục này ghi những gì fe-dev cần thêm vào design system để dựng các màn hình theo token, và so với [docs/design-system/web.md](../../design-system/web.md) và [docs/design-system/admin.md](../../design-system/admin.md): "có" khi file đã có, "mới" khi chưa. Mỗi mục "mới" là việc của Task "Design system của <app>" mà sa đặt đầu plan.

Giá trị kính lỏng ở bản sáng lấy từ prototype của thanh tìm chuyến PCAR-8 ([design/USR-HOME01.html](../PCAR-8/design/USR-HOME01.html)), nên là chính xác; giá trị ở bản tối và `photo-shade` do ux đề xuất và bạn đã đồng ý: fe-dev kiểm tương phản ở bốn tổ hợp theme bằng `design-system.test.ts` trước khi dùng, và bạn nhìn thanh nhắn tin ở chế độ tối trên Development trước khi lên Production.

**App:** web · **Design system của app:** docs/design-system/web.md

| Loại | Tên | Giá trị | Có hay mới |
|---|---|---|---|
| Màu | glass-liquid, liquid-sheen, rim | Sáng #ffffff66, #ffffff8c, #fffffff2. Tối (đề xuất): #121c2e99, #ffffff1a, #ffffff59. Kính của thanh nhắn tin; web.md ghi "design.md chưa có giá trị tối" | mới |
| Bóng, blur | blur-liquid, liquid-depth | Sáng: blur 12px, saturate 180%, brightness 1.08; viền trong inset 0 1px 0 #ffffffe6, inset 0 -1px 0 #ffffff66, inset 0 0 22px #ffffff2e, inset 0 -12px 20px -14px #ffffffa6. Tối (đề xuất): cùng blur và saturate, không brightness, alpha của viền trong giảm một nửa | mới |
| Màu | photo-shade | linear-gradient(to top, #0e1a2bd9 0%, #0e1a2bb8 40%, transparent 78%), giống ở sáng và tối. Lớp tối dần dưới chữ on-blue của thẻ tuyến; chữ phải đạt 4.5:1 kể cả trên ảnh trắng | mới |
| Màu | surface, bg, line, ink, ink-muted, ink-faint, blue, blue-hover, on-blue, blue-text, blue-strong, blue-tint, blue-bright, accent, accent-text | Như web.md. Dấu ✓ màu blue-text, dấu ✗ màu ink-muted; không thêm màu trạng thái nào | có |
| Font | h2, h2-sm, lead, body, body-sm, label, eyebrow, caption | Như web.md. Giá VND ở thẻ giá dùng h2-sm (26/32 800); tên tuyến ở trang tuyến dùng h2 (32/38 800) | có |
| Font | card-title | 18/24 800, tên tuyến trên thẻ tuyến và các tiêu đề H3 18/24 700 của trang tuyến | mới |
| Khoảng cách | space-1 đến space-20, gutter | Như web.md. Giữa các khối của trang tuyến: space-12 dưới 900px, space-20 từ 900px; giữa lưới thẻ và dải kêu gọi space-16 | có |
| Bo góc | radius-md, radius-lg, radius-xl, radius-full | Ảnh điểm dừng radius-md (16); thẻ giá và thẻ link radius-lg (22); thẻ tuyến, tấm nội dung, dải kêu gọi và thanh nhắn tin từ dưới 900px radius-xl (28); chip, nút, thanh nhắn tin từ 900px radius-full | có |
| Bóng | shadow-sm, shadow-lg, shadow-blue, focus-ring | Như web.md. Thẻ nổi của trang tuyến và thanh liên hệ cố định dùng shadow-lg | có |
| Kích thước | control-sm, control-md, control-lg, tap-min, chip-h | Như web.md. Nút nhắn tin control-lg (56) | có |
| Kích thước | stepper-btn, contactbar-h | 32px: nút tròn của ô Số khách và nút đổi chiều (vùng bấm nới ra tap-min); 64px cộng safe-area: thanh liên hệ cố định | mới |
| Điểm ngắt | 420, 600, 900, 1200 px | Như web.md. Thanh nhắn tin đổi bố cục ở 420, 600 và 900; trang tuyến ở 600 và 900 | có |
| Chuyển động | dur-base, dur-slow, ease-out | Như web.md. Rê chuột thẻ tuyến phóng 1.03 trong dur-base; xe chạy dọc nét đứt bằng CSS thuần, chỉ transform; giảm chuyển động thì tắt | có |
| Component | Kính lỏng ld-glass-liquid | Nền glass-liquid trên liquid-sheen, blur-liquid, viền sáng 1.5px ở ::before, nền surface đặc khi ld-solid hay giảm độ trong suốt; chỉ chữ ink trên nó | mới |
| Component | Thanh nhắn tin ld-search, ô ld-search__field, bộ tăng giảm ld-stepper, nút đổi chiều | Bốn ô và nút; từ 900px một hàng, Thời gian đón và Số khách rộng theo nội dung, Từ và Đến chia phần còn lại; 420 đến 899px lưới 2 × 2, Từ và Đến chia đều ở hàng 1, ở hàng 2 Số khách rộng theo nội dung và Thời gian đón lấy phần còn lại, icon tròn của ô ẩn ở 420 đến 599px, đệm ngang của Thời gian đón và Số khách hẹp hơn ở 420 đến 479px; dưới 420px một cột. Ô có rê chuột liquid-sheen, focus-ring | mới |
| Component | Thẻ tuyến ld-route-card | Ảnh 4:5 radius-xl, photo-shade, nhãn kính trên trái, tên, thời gian, hai cột giá; cả thẻ là một link phủ | mới |
| Component | Thẻ giá ld-price-card, chip giá | Thẻ surface viền line radius-lg; chip blue-tint cao 34px | mới |
| Component | Danh sách gồm và không gồm ld-checklist | Hai cột trong một thẻ, icon ✓ và ✗ SVG nội tuyến | mới |
| Component | Các bước ld-steps, dòng đường đi ld-timeline | Ba bước có vòng icon 44px; đường nét đứt dọc có mốc và ảnh vuông | mới |
| Component | Tấm nội dung ld-sheet | Dưới 900px nền bg bo radius-xl hai góc trên, đè ảnh 24px; từ 900px thẻ nổi surface đè 64px | mới |
| Component | Dải kêu gọi ld-cta | Băng blue radius-xl, chữ on-blue, ld-chat bên trong, đường nét đứt cong trang trí | mới |
| Component | Thanh liên hệ cố định ld-contactbar | Nền surface đặc, cuộn ngang, cố định ở đáy dưới 900px | mới |
| Component | Nhãn có gạch ld-eyebrow | Eyebrow với gạch accent 20 × 2px phía trước; web.md ghi chưa có | mới |
| Component | Chip ld-chip, Button ld-btn, Chat ld-chat, Glass thick ld-glass-thick, Header, Mobile menu, Footer | Như web.md. Header và menu mobile thêm mục Routes; footer thêm cột Popular routes | có |
| Icon | route, clock, ruler, users, plane, check, x, arrow-left, arrow-right, swap, minus, plus, car, calendar, flag, alert | SVG nội tuyến nét currentColor, aria-hidden. Ghim (pin) đã có ở chip của hero | mới |

**App:** admin · **Design system của app:** docs/design-system/admin.md

| Loại | Tên | Giá trị | Có hay mới |
|---|---|---|---|
| Màu | ink, muted, accent, accent-text, accent-soft, accent-grad, good, bad, bad-soft, card, card-2, card-3, line, line-2 | Như admin.md; không thêm token màu nào. Nút nguy hiểm dùng bad và bad-soft | có |
| Bố cục | side-w, side-rail, max, gap, điểm ngắt 761 và 1280 | Như admin.md; hai cột của form từ 761px | có |
| Component | Sidebar, nav-item, Top bar, Card, Page head, Drawer | Như admin.md; sidebar thêm mục "Tuyến xe", "Địa điểm" và "Tỷ giá"; page head thêm chỗ cho một nút ở góc phải | có |
| Component | Button .btn, icon button .icon-btn--sm, Pill .pill, Segmented .seg, Switch .switch, Input .input, Field .field, Alert .alert | Như admin.md; .icon-btn--sm (34px) cho nút Lên, Xuống, Bỏ | có |
| Component | Tab ngôn ngữ .tabs | Thanh tab sáu ngôn ngữ trên .card: tab đang chọn nền như .seg__option, dấu trạng thái (tick, vòng rỗng, lỗi), cuộn ngang dưới 761px; role="tablist" | mới |
| Component | Textarea .textarea, Select .select | Cùng chiều cao tối thiểu, bo r-field, focus và lỗi như .input | mới |
| Component | Hậu tố và bộ đếm của ô, .field__suffix, .field__counter | Hậu tố "km", "phút", "₫" trong ô; bộ đếm ký tự ở cuối nhãn | mới |
| Component | Ô tải ảnh .upload | Ảnh xem trước 160 × 120px r-md, nút chọn và xóa, dòng giới hạn | mới |
| Component | Danh sách dòng .rows | Một ul trong .card, mỗi dòng ngăn bằng line, lưới theo cột, thành khối dọc dưới 761px | mới |
| Component | Nút nguy hiểm .btn--danger | Nền bad-soft, chữ bad, viền bad; không dùng accent | mới |
| Component | Hộp thoại xác nhận .dialog | `<dialog>` gốc, mở bằng showModal(), cùng kiểu lớp mờ của .drawer | mới |
| Component | Khung xương .skeleton | Nền card-3, nhấp nháy; đứng yên khi giảm chuyển động | mới |
| Component | Tóm tắt lỗi .alert-summary | .alert có danh sách link tới ô sai, focus vào khi lưu không được | mới |
| Icon | route, mapPin, banknote, plus, arrowUp, arrowDown, arrowLeft, x, plane, image | Cùng bộ nét 24px của component Icon | mới |

## Open Questions

Không còn câu hỏi mở. Ngày 2026-12-12 bạn đồng ý mọi đề xuất của Q1–Q11, và Q9 đúng: giá tính theo xe, nên chữ "Price per car, not per person." của trang tuyến là đúng. Các quyết định đã ghi vào chỗ của chúng:

- Mục "Địa điểm" của sidebar admin, ngay dưới "Tuyến xe" ở nhóm Nội dung (Q1): ADM-ROUT01.1.
- Danh sách tuyến trên điện thoại là một cột xếp dọc; hàng vuốt ngang chỉ dùng cho "tuyến khác cùng điểm đi" (Q2): USR-ROUT01.5 và USR-ROUT02.18.
- Giữ dải kêu gọi ở cuối danh sách tuyến và hàng nút liên hệ dưới khối giá từ 900px (Q3): USR-ROUT01.13 và USR-ROUT02.12.
- Trường bắt buộc (Q4): bản Đã đăng cần slug, tên tuyến, title và meta description (ADM-ROUT02.18 đến .21); tuyến cần điểm đi, điểm đến, quãng đường và thời gian (ADM-ROUT02.9 và .10).
- Ảnh bìa không bắt buộc; tuyến chưa có ảnh thì web hiện dải màu `ld-photo` (Q5): ADM-ROUT02.14, USR-ROUT01.7 và USR-ROUT02.2.
- Giá trị kính lỏng ở chế độ tối của thanh nhắn tin, kiểm tương phản bằng `design-system.test.ts`, và bạn nhìn thanh ở chế độ tối trên Development trước khi lên Production (Q6): USR-HOME01.22 và mục Design System.
- Thanh liên hệ cố định cuộn ngang khi có hơn ba kênh, mép phải mờ dần (Q7): USR-ROUT02.21.
- Nút "Nhắn WhatsApp" dùng icon bong bóng chat, logo chính thức làm ở Epic 8 (Q8): USR-HOME01.29.
- Chữ giao diện là bản nháp; seo chốt chữ en và vi, bản ko, zh, ja, fr dịch từ en bằng AI và bạn duyệt (Q9): phần mở đầu của file này.
- Ô gốc `datetime-local` và `datalist`; bộ chọn tự dựng là Task riêng nếu bạn thấy chưa đẹp sau khi xem (Q10): USR-HOME01.26.
- `/` của admin vẫn chuyển tới Theme dịp lễ (ADM-SET01) cho tới khi có trang Tổng quan (Q11): ADM-ROUT01.1.

Các câu trả lời cho Q1, Q4 và Q5 thêm điều mà spec.md chưa nói (mục "Địa điểm" của sidebar, các trường bắt buộc, ảnh bìa không bắt buộc): ux đã nhờ ba cập nhật spec.md bằng comment `Cần ba:` trên PCAR-52. Q2, Q3 và Q6 đến Q11 không đổi điều gì trong spec.md.

Ghi chú về các quyết định của ux (không phải câu hỏi):

- Theo câu trả lời Q17 của mục SEO (bạn đồng ý ngày 2026-12-12), khối USR-ROUT02.8 mở đầu bằng câu tóm tắt web tự dựng và luôn hiện. Tên tuyến trên thẻ là H2 ở danh sách tuyến và H3 ở "More routes from …" (USR-ROUT01.9, USR-ROUT02.18).
- Thẻ tuyến hiện giá của cả hai loại xe ở hai cột dưới tên và thời gian, thay cho "một giá ở góc dưới phải" của ý tưởng Pinterest, vì AC13 đòi giá của từng loại xe.
- Thanh nhắn tin nằm trong dải ảnh ở đáy hero, không tràn xuống footer: dưới hero chưa có section nào (Epic 12), nên nửa tràn sẽ nằm trên nền phẳng và mất tác dụng của kính. Epic 12 có thể đẩy nó tràn xuống khi có section dưới hero.
- Khi chưa có tuyến hiện ở ngôn ngữ trang mà đã có số WhatsApp hợp lệ, thanh nhắn tin vẫn hiện với danh sách gợi ý trống: ô Từ và Đến vẫn gõ tự do (AC4, AC6).
- Giá thử và ảnh thử của Development (AC46) là dải màu và chữ "Ảnh thử": chữ trắng của thẻ tuyến trên `photo-shade` vẫn đọc được trên chúng.
- Thanh nhắn tin ở 420px đến 899px (PCAR-135, bạn chọn ngày 2026-12-23 trong ba cách fe-dev đã đo): giữ lưới 2 × 2 mà bạn xác nhận ngày 2026-12-22; hàng 2 cho Số khách rộng theo nội dung và Thời gian đón lấy phần còn lại, để ngày giờ đã chọn hiện đủ ở mọi trình duyệt và ngôn ngữ (AC12); bỏ icon tròn của cả bốn ô ở 420px đến 599px; đệm ngang của Thời gian đón và Số khách hẹp hơn ở 420px đến 479px (USR-HOME01.22, .23, .24, .26, .28). Đổi lại: mất icon ở 420px đến 599px, và ô Thời gian đón sát nút "−" của ô Số khách hơn. Hai cách không chọn đều bỏ lưới 2 × 2 và làm thanh cao thêm: Từ và Đến một hàng, mỗi ô còn lại một hàng (278px); một cột như dưới 420px (338px). Safari thật trên iPhone chưa kiểm, vì WebKit của Playwright trên Windows không có ô datetime-local: xem ô Thời gian đón ở 420px đến 479px khi có máy.
- Thanh liên hệ cố định và thanh trên không dùng kính cố định hay dính khi cuộn, để kính không phải blur lại ở mỗi khung hình (AC40 của PCAR-8).
