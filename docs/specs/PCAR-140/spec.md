# Spec: Vẽ lại trang tuyến USR-ROUT02 theo bản vẽ Claude Design đã duyệt

> **Epic:** PCAR-140 · **Jira:** https://phunghuutung12b4.atlassian.net/browse/PCAR-140 · **Status:** Approved 2026-12-24

## Objective

Trang tuyến `/{locale}/routes/{slug}` (USR-ROUT02) đã chạy đủ 21 khối của [PCAR-52](../PCAR-52/spec.md). Bạn muốn trang đẹp hơn, vẫn trong Design System "Lantern Drivers Web". Ngày 2026-12-24 bạn đã duyệt bản vẽ lại theo kiểu tạp chí du lịch trên Claude Design, và duyệt bàn giao cho FE. Epic này đưa bản vẽ đó lên web, và đổi cách ghi giá từ "₫" sang "VND" ở mọi trang có giá của web.

Người dùng: khách du lịch, chủ yếu là người nước ngoài, xem trang tuyến trước khi nhắn đặt xe, phần lớn trên điện thoại.

Thành công là khi:

- trang tuyến trên Development giống bản vẽ ở 1440 px và 390 px, ở cả 6 ngôn ngữ (en, vi, fr, ja, ko, zh);
- mọi tiêu chí của PCAR-52 vẫn đạt, trừ các chỗ ghi ở mục "Chỗ thay SPEC cũ";
- mọi giá trên web ghi "VND", và các trang khác không đổi gì ngoài chỗ ghi giá.

Tài liệu của Epic:

1. **Duyệt ở cổng ①:** SPEC này, có mục Non-functional requirements do sa viết dưới Objective và mục SEO do seo viết; và `design.md` do ux viết cạnh file này, từ 5 artboard USR-ROUT02 trong design inbox.
2. **Duyệt ở cổng ②:** `plan.md` của sa.

### Phạm vi

**Trong Epic này:**

- giao diện mới của trang tuyến, theo 5 artboard:

| Artboard | Cỡ | Dùng để xem |
|---|---|---|
| USR-ROUT02 | 1440 | Đủ dữ liệu, tiếng Anh, bố cục desktop |
| USR-ROUT02-mobile | 390 | Đủ dữ liệu, tiếng Anh |
| USR-ROUT02-mobile-first | 390 × 844 | Màn hình đầu |
| USR-ROUT02-mobile-fr | 390 | Tiếng Pháp, ngôn ngữ dài nhất |
| USR-ROUT02-mobile-sparse | 390 | Ít dữ liệu, các khối trống ẩn hẳn |

- cách ghi giá "VND" ở danh sách tuyến, trang tuyến, danh sách tour, trang tour và trang thuê xe theo giờ;
- chuyển động của khối điểm dừng;
- chuỗi giao diện mới ở 6 ngôn ngữ.

**Ngoài Epic này:**

- giao diện của trang tour USR-TRIP02 và của mọi trang khác dùng chung component với trang tuyến, trừ chỗ ghi giá;
- USR-HOME01 và ADM-SET01: nằm trên cùng canvas nhưng thuộc PCAR-8;
- dữ liệu, api, admin, title và meta description, JSON-LD, trang 404 và chuyển hướng 308 của trang tuyến;
- header (.1) và thanh liên hệ cố định (.21) của trang tuyến;
- bản vẽ riêng cho theme tối và theme dịp lễ;
- admin giữ "₫": admin có hàm định dạng và Design System riêng.

### Quyết định chung

- **Bản vẽ là chuẩn về bố cục, SPEC là chuẩn về nội dung.** Chữ trong artboard là dữ liệu mẫu. Các chỗ sau theo SPEC, không chép từ artboard:
  - H1 là tên tuyến bạn nhập ở admin, như "Da Nang Airport to Hoi An private transfer", không phải "Hue Airport → Hoi An" (mục SEO của PCAR-52);
  - tên ở thẻ chiều ngược lại là tên của tuyến đó, như "Hoi An to Hue private car";
  - thời gian viết như code hiện nay, "≈ 2 hours 30 minutes", không phải "≈ 2 h 30 min";
  - thẻ "More routes" có thêm dòng USD mà bản vẽ thiếu (story Cuối trang tuyến);
  - header, footer và danh sách kênh liên hệ là của cấu hình thật;
  - nhãn trên ảnh, như "Ảnh bìa: cung đường ven biển", là ghi chú của bản vẽ, không hiện trên web.
- **Bản canvas đã duyệt** (Q1) là version `1798113950-b363` trong design inbox. Nó giống từng byte bản `1798113557-908c` mà Epic ghi: sha256 của cả 12 file nguồn trùng nhau, chỉ khác số version. ux dựng `design.md` từ bản này.
- **Theme tối và theme Giáng sinh** (Q7) không có bản vẽ riêng: mọi màu là token nên tự theo theme. Cặp màu nào test tương phản hay axe báo không đạt (AC23) thì đổi sang token khác của Design System.
- **Khối không có dữ liệu thì ẩn hẳn,** không để lại khoảng trống, và không có dòng nào trong mục lục.
- **Mọi khối có trong HTML của server.** Không thêm JS phía khách: dải cung đường, mục lục và chuyển động chỉ là HTML và CSS.
- **Component dùng chung:** trang tuyến có biến thể riêng, và giao diện mặc định giữ nguyên. Các component này, ngoài trang tour, còn có ở danh sách tuyến, danh sách tour và trang thuê xe theo giờ.
- **Hai chỗ để ux chốt trong `design.md`,** vì artboard chỉ vẽ 3 điểm dừng và tên ngắn:
  - dải cung đường khi tuyến có nhiều điểm dừng (admin cho tối đa 20) hay khi tên hai đầu dài, ở 390 px. Dải luôn là một hàng và không tràn ngang;
  - bố cục từ 600 px tới 899 px, theo các mốc của khối CSS "USR-ROUT02 · Route page (this design)" trong artboard.

### Chỗ thay SPEC cũ

Khi SPEC này khác SPEC cũ, SPEC này thắng. Plan có một Task tài liệu sửa các ví dụ "₫" của web trong SPEC và `design.md` của PCAR-52 và PCAR-104, như PCAR-139 đã làm; ví dụ của admin giữ "₫" (Q4). PR tài liệu của Epic này không sửa được các file đó, vì nó chỉ được chứa file của PCAR-140 và ADR.

| Chỗ cũ | Trước | Từ Epic này |
|---|---|---|
| PCAR-52: quyết định của story Giá bằng VND và USD, AC24, và câu mẫu của AC16 | `1.200.000 ₫`, `₫1,200,000` | `1.200.000 VND`, `1,200,000 VND` (AC1, AC2) |
| PCAR-52: AC19 | Mỗi điểm dừng có ảnh nhỏ | Mỗi điểm dừng có ảnh lớn 3:2 (AC15) |
| PCAR-52: bảng chuỗi cố định của USR-ROUT02, dòng "Eyebrow bước" | "Step 1", "Step 2", "Step 3" | Vòng tròn có số 1, 2, 3; bỏ chữ "Step n" (AC14) |
| PCAR-52: NFR6, chuyển động của điểm dừng | Chỉ animate `transform` | Ảnh điểm dừng animate cả `opacity`, vẫn trong NFR7 của PCAR-8 (AC18) |
| PCAR-52: USR-ROUT02 của `design.md` | Thiết kế cũ | USR-ROUT02 của `design.md` cạnh file này |
| PCAR-104: câu tóm tắt mẫu của trang tour, và các giá mẫu của trang thuê theo giờ | `700.000 ₫ (~$27)` | `700,000 VND (~$27)` ở `/en`, `700.000 VND (~$27)` ở `/vi` (AC1, AC2) |

### Story: Giá ghi bằng "VND" ở mọi trang của web

Là khách, tôi muốn giá ghi "1,300,000 VND" giống nhau ở mọi trang, để không phải đoán ký hiệu tiền.

Quyết định:

- **Lý do:** font Zalando Sans không có ký hiệu ₫, nên Design System ghi "VND".
- **Cách ghi:** số theo quy ước của ngôn ngữ trang, một khoảng trắng không ngắt (U+00A0), rồi "VND". Thứ tự này như nhau ở 6 ngôn ngữ.
- **USD** giữ cách ghi hiện nay, `~$50` ở mọi ngôn ngữ. Cách làm tròn theo AC24 của PCAR-52, và giá mỗi km vượt theo AC11 của PCAR-104.
- **Thẻ hẹp** (Q3): "VND" xuống dòng riêng, cỡ nhỏ, như thẻ trong bản vẽ, ở thẻ của danh sách tuyến, thẻ của danh sách tour, khối "More day trips" của trang tour, và giá trọn gói của trang thuê theo giờ. Giá mỗi giờ vượt và mỗi km vượt vẫn ở một dòng khi vừa cột. Khi cả giá không vừa cột, như giá 7 chữ số ở 900 px, chỉ phần "(~$…)" xuống dòng; số và "VND" luôn đi cùng nhau. Các chỗ xuống dòng này là thay đổi giao diện duy nhất ở các trang đó; ux ghi cỡ chữ trong `design.md` và kiểm lại ở 900 px với giá thật.
- **Vì sao phải xuống dòng:** "VND" dài hơn "₫", nên giá không còn vừa một dòng ở các thẻ đó. Theo ước tính từ số đo của font dự phòng, giá 7 chữ số cỡ 26 px cần khoảng 187 px, mà cột giá của thẻ gói thuê theo giờ chỉ rộng 152 px khi màn hình rộng 900 px. Ở thẻ tuyến, giá cỡ 16 px cần khoảng 115 px, mà cột rộng 107 px ở cùng cỡ màn hình.

Tiêu chí:

- AC1: Given tỷ giá 26.000 và một giá 1.300.000, When xem giá đó ở danh sách tuyến, trang tuyến, danh sách tour, trang tour và trang thuê xe theo giờ, Then giá viết như bảng dưới, với khoảng trắng không ngắt trước "VND", trừ các thẻ đặt "VND" ở dòng riêng; và chữ của các trang này không còn ký hiệu "₫" nào:

| Ngôn ngữ | VND | USD |
|---|---|---|
| en, ja, ko, zh | `1,300,000 VND` | `~$50` |
| vi | `1.300.000 VND` | `~$50` |
| fr | `1 300 000 VND`, nhóm số cách nhau bằng khoảng trắng hẹp không ngắt (U+202F) | `~$50` |

- AC2: Given tỷ giá 26.000, When đọc câu tóm tắt trong HTML của server, Then câu là:
  - `/en`, tuyến Huế → Hội An: `Private car from Hue to Hoi An: ≈ 3 hours, 120 km. Fixed price from 1,200,000 VND (~$46) per car, in a 4- or 7-seat car.`;
  - `/vi`, cùng tuyến: `Xe riêng từ Huế đến Hội An: ≈ 3 giờ, 120 km. Giá cố định từ 1.200.000 VND (~$46) cho cả xe, chọn xe 4 chỗ hoặc 7 chỗ.`;
  - `/en`, tour Huế City Tour 3 điểm: `Private day trip from Hue: ≈ 8 hours, including Imperial City, Thien Mu Pagoda and Khai Dinh Tomb. Fixed price from 700,000 VND (~$27) per car, in a 4- or 7-seat car.`.

  Given chưa có tỷ giá, Then câu chỉ có giá VND, như `from 1,200,000 VND per car`.
- AC3: Given giá 7 chữ số và giá 8 chữ số, như 1.300.000 và 12.500.000, When xem 5 trang của AC1 ở màn hình rộng 390, 600, 900, 1024 và 1440 px, Then không giá nào bị cắt, tràn khỏi thẻ hay đè lên cột bên cạnh, và trang không cuộn ngang. Số không bao giờ bị ngắt giữa chừng; "VND" chỉ ở dòng riêng tại bốn chỗ của quyết định "Thẻ hẹp" và thẻ "More routes" của trang tuyến (AC20).
- AC4: Given giá đã đổi cách ghi trên web, When xem admin, Then admin vẫn ghi "₫" như trước. When đọc JSON-LD của trang tuyến, trang tour và trang thuê theo giờ, Then `price` vẫn là số trơn và `priceCurrency` vẫn là `VND`.

### Story: Đầu trang tuyến

Là khách mở trang tuyến trên điện thoại, tôi muốn thấy ngay ảnh lớn, tên tuyến, cung đường, thời gian, quãng đường và giá "from" trong màn đầu, để biết tuyến có hợp không. Khối: USR-ROUT02.2 đến .7.

Quyết định:

- **Ảnh bìa** cao 340 px dưới 900 px, và 560 px từ 900 px. Chiều cao cố định, ảnh vẫn tải ưu tiên, và không có chữ nào trên ảnh.
- **Dải cung đường** là cách trình bày mới của khối .6: tên điểm đi, nét đứt có một chấm cho mỗi điểm dừng, tên điểm đến. Dải chỉ để trang trí, nên trình đọc màn hình bỏ qua: H1 và câu tóm tắt đã nói đủ. Tuyến không có điểm dừng thì nét đứt không có chấm.
- **Giá "from"** thêm chữ "per car", luôn hiện kể cả khi chưa có tỷ giá. USD ở đây không có ngoặc; USD trong câu tóm tắt vẫn có ngoặc.

Tiêu chí:

- AC5: Given tuyến hiện ở ngôn ngữ trang, When mở trang của nó ở 390 × 844 px, Then màn hình đầu có đủ, theo thứ tự này, và không gì bị thanh liên hệ cố định che:
  - ảnh bìa cao 340 px, với tấm nội dung bo hai góc trên đè lên ảnh 24 px;
  - link "All routes";
  - tên tuyến, là H1 duy nhất của trang;
  - chip giá "from" với giá thấp nhất, USD và "per car";
  - dải cung đường, rồi thời gian và quãng đường.
- AC6: Given cùng tuyến, When mở ở 1440 px, Then ảnh bìa cao 560 px, và tấm tiêu đề là một thẻ nổi đè lên ảnh 120 px, trong cột nội dung tối đa 1200 px. Bên trái có link "All routes", H1, dải cung đường, thời gian và quãng đường, các chip; bên phải có "from", giá VND, và dòng "~$50 per car".
- AC7: Given tuyến có 3 điểm dừng, When xem dải cung đường, Then dải có tên điểm đi, 3 chấm và tên điểm đến, trên một hàng, và ẩn với trình đọc màn hình. Given tuyến không có điểm dừng, Then dải không có chấm nào. Given tuyến có 20 điểm dừng, hay tên hai đầu dài ở bất kỳ ngôn ngữ nào, Then dải không làm trang 390 px cuộn ngang.
- AC8: Given chưa có tỷ giá, When xem giá "from", Then thấy như "from 1,100,000 VND per car", không có USD. Given tuyến chưa có ảnh bìa, Then dải màu `ld-photo` đứng vào chỗ ảnh, cùng chiều cao, và trang không có ảnh vỡ.

### Story: Giới thiệu và mục lục

Là khách trên máy tính, tôi muốn có mục lục cạnh phần giới thiệu, để nhảy tới giá, điểm dừng hay đón sân bay. Khối: USR-ROUT02.8 và mục lục mới, ux đặt số khối.

Quyết định:

- **Mục lục** "On this page" chỉ có từ 900 px. Tên trong mục lục là tên ngắn, không phải nguyên văn H2.
- Các dòng, theo thứ tự trên trang: Prices (`#prices`), What's included (`#included`), Airport pickup (`#airport`), Stops along the way (`#stops`), More routes (`#more`). Khối giá luôn có, nên mục lục luôn có ít nhất một dòng. Thẻ chiều ngược lại không có dòng riêng.

Tiêu chí:

- AC9: Given tuyến có đủ mọi khối, When mở trang ở 1440 px, Then bên phải phần giới thiệu có mục lục với 5 dòng trên, là một vùng điều hướng tên "On this page". When bấm một dòng, bằng chuột hay phím Enter, Then trang tới đúng khối đó, tiêu đề của khối nằm trong màn hình, và URL có phần `#` của khối. Mục lục có trong HTML của server, và dùng được khi tắt JS.
- AC10: Given tuyến không có điểm dừng, và điểm đi không phải sân bay, When mở ở 1440 px, Then mục lục chỉ có Prices, What's included và More routes. When mở bất kỳ tuyến nào ở màn hình hẹp hơn 900 px, Then không có mục lục, cả với trình đọc màn hình.
- AC11: Given tuyến có đoạn giới thiệu, When xem, Then câu tóm tắt cỡ lead đứng trước, rồi tới đoạn giới thiệu, và dòng chữ rộng tối đa 68ch. Given đoạn giới thiệu trống, Then chỉ có câu tóm tắt.

### Story: Giá, gồm và không gồm, đón sân bay

Là khách, tôi muốn so giá hai loại xe và thấy rõ giá đã gồm gì, để biết mình trả tiền cho điều gì. Khối: USR-ROUT02.9 đến .15.

Tiêu chí:

- AC12: Given tuyến có giá cả hai loại xe, When xem khối giá, Then:
  - "Price per car, not per person." là một chip ngay dưới H2;
  - có hai thẻ, mỗi thẻ rộng tối đa 380 px: cạnh nhau từ 600 px, một cột dưới 600 px;
  - mỗi thẻ có loại xe, giá VND, USD ở dòng dưới, rồi "Fits up to 3 passengers" hay "Fits up to 6 passengers" sau một đường kẻ;
  - góc trên của thẻ có 3 hay 6 icon người, ẩn với trình đọc màn hình;
  - "Book by chat" và các nút liên hệ chỉ có từ 900 px.

  Given tuyến chỉ có một giá, Then chỉ có một thẻ, không có chỗ trống cho thẻ kia. Given chưa có tỷ giá, Then thẻ không có dòng USD.
- AC13: Given tuyến có cả hai danh sách gồm và không gồm, When xem, Then hai danh sách nằm trong một khung, cách nhau bằng một đường kẻ: hai cột từ 600 px, xếp dọc dưới 600 px. Mỗi dòng có dấu ✓ hay ✕. Given một danh sách trống, Then khung chỉ còn một cột. Given cả hai trống, Then không có khối này.
- AC14: Given điểm đi là sân bay có đoạn "Đón sân bay" ở ngôn ngữ trang, When xem, Then dưới H2 "Pickup at {airport}" có 3 bước theo thứ tự, mỗi bước có vòng tròn số 1, 2, 3, tiêu đề H3 và chữ của bạn. Vòng số ẩn với trình đọc màn hình, và không còn chữ "Step n". Các trường hợp không có khối này giữ như AC23 của PCAR-52.

### Story: Điểm dừng như một hành trình

Là khách, tôi muốn xem các điểm dừng như một hành trình theo thứ tự đi qua, mỗi điểm một ảnh lớn, để hình dung chuyến đi. Khối: USR-ROUT02.16.

Quyết định:

- **Biến thể riêng:** trang tuyến có khối "hành trình" mới. Lịch trình của trang tour giữ `ld-timeline` như cũ.
- **Xe chạy theo cuộn** được tính trên cả khối hành trình, không phải trên chính chiếc xe như code hiện nay.
- Các chuyển động chỉ dùng CSS, trong `@supports (animation-timeline: view())` và `prefers-reduced-motion: no-preference`.

Tiêu chí:

- AC15: Given tuyến có 3 điểm dừng, When xem khối này, Then khối là một dải nền tràn hết bề ngang màn hình, có theo thứ tự:
  - H2 "Stops along the way", rồi câu "In the order you pass them, from {from} to {to}.";
  - tên điểm đi, với chữ "Start";
  - 3 điểm dừng theo thứ tự bạn đặt, mỗi điểm có nhãn "Stop 1 of 3" đến "Stop 3 of 3", tên là H3, mô tả và ảnh 3:2;
  - tên điểm đến, với chữ "Arrive".

  Từ 900 px, chữ bên trái và ảnh bên phải, hai cột bằng nhau. Dưới 900 px, ảnh nằm trên chữ.
- AC16: Given một điểm dừng chưa có ảnh, When xem, Then dải màu `ld-photo` đứng vào chỗ ảnh, cùng tỉ lệ 3:2, ẩn với trình đọc màn hình. Given điểm dừng chưa có mô tả, Then chỉ có nhãn và tên. Given tuyến không có điểm dừng, Then không có dải nền này.
- AC17: Given trình duyệt hỗ trợ `animation-timeline: view()` và máy không giảm chuyển động, When cuộn qua khối, Then chiếc xe đi từ tên điểm đi, khi khối ở mốc `cover 25%`, tới tên điểm đến, khi khối ở mốc `cover 75%`. Cuộn ngược lên thì xe đi ngược lại.
- AC18: Given cùng điều kiện, When một ảnh điểm dừng cuộn vào màn hình, Then ảnh rõ dần từ độ mờ 0,35 tới 1 và nâng lên 24 px, trong khoảng `entry 0%` tới `entry 70%`. Given máy bật giảm chuyển động, hay trình duyệt không hỗ trợ, Then mọi ảnh hiện rõ ngay, và xe đứng yên ở điểm đi.

### Story: Cuối trang tuyến

Là khách đã đọc hết trang, tôi muốn thấy chiều ngược lại, tuyến khác và cách nhắn tin, để đi tiếp mà không phải quay về danh sách. Khối: USR-ROUT02.17 đến .21.

Quyết định:

- **Thẻ "More routes"** (Q2) trên trang tuyến theo bản vẽ: thẻ trắng, ảnh ở trên, chữ ở dưới. Thẻ có thêm USD dưới "VND", vì AC24 của PCAR-52 đòi USD ở thẻ tuyến. Thẻ không có nhãn "Airport pickup", vì mọi thẻ ở đây cùng một điểm đi. Danh sách tuyến giữ thẻ đang có, chữ trắng trên ảnh.

Tiêu chí:

- AC19: Given tuyến chiều ngược lại hiện ở ngôn ngữ trang, When xem, Then có một thẻ với "Return trip", tên của tuyến đó và mũi tên. Bấm chỗ nào trên thẻ cũng mở trang tuyến đó, và thẻ chỉ có một điểm dừng khi bấm Tab. Rê chuột thì viền đổi màu; focus thì có vòng focus. Given không có tuyến chiều ngược lại, Then không có thẻ.
- AC20: Given có tuyến khác cùng điểm đi, When xem, Then có tối đa 3 thẻ: lưới 3 cột từ 900 px; dưới 900 px là một hàng vuốt ngang, mỗi thẻ rộng 78% khung và dừng đúng mép. Mỗi thẻ là thẻ trắng có ảnh ở trên, rồi tên là H3, thời gian, quãng đường, và giá của từng loại xe có giá: số tiền, "VND" ở dòng riêng cỡ nhỏ, rồi USD như "~$50". Thẻ không có nhãn "Airport pickup". Given chưa có tỷ giá, Then thẻ không có dòng USD. Given không có tuyến nào khác, Then không có khối này.
- AC21: Given trang tuyến, When cuộn tới cuối, Then dải kêu gọi có các nút liên hệ đã có, gói trong tối đa 420 px và căn phải từ 900 px. Ở 390 px, thanh liên hệ cố định không che dòng cuối của footer. When bấm một nút liên hệ, Then kênh mở ngay và web gửi `generate_lead` với các `lead_location` đang có.

### Story: Ngôn ngữ, accessibility và các trang dùng chung

Là khách, tôi muốn đọc trang mới bằng ngôn ngữ của tôi và bằng mọi cách nhập, và các trang khác vẫn như tôi quen.

Quyết định:

- **Chuỗi đã chốt của PCAR-52 giữ nguyên,** trừ các chuỗi tiếng Pháp ở bảng thứ hai dưới đây.
- **Chuỗi mới** ở bảng dưới. Bản en theo Epic, bản fr theo artboard tiếng Pháp. Bản vi, ja, ko, zh là bản nháp của ba.
- **Duyệt bản dịch** (Q6; bạn quyết cách duyệt ngày 2026-12-25): bạn duyệt hai bảng chuỗi dưới đây cùng plan ở cổng ②, nên không PR nào chờ duyệt bản dịch. Cần xem kỹ nhất là "per car" ở ja, ko và zh, vì nó đứng sau giá. PR đổi một chuỗi khác với bảng thì hỏi lại bạn.
- **Tên địa điểm trong câu tiếng Pháp** (Q5): web chỉ có tên địa điểm, nên chuỗi ghép "de {from}" ra "de Aéroport de Da Nang", sai ngữ pháp. Các chuỗi đó viết lại để tên đứng riêng, thay cho chữ "de l’aéroport de Hué" của artboard. seo xác nhận chúng ở mục SEO, vì trong đó có H2 và câu tóm tắt.
- **Dấu câu tiếng Pháp:** chuỗi hiện trên trang tuyến có khoảng trắng hẹp không ngắt (U+202F) trước "?" và ":". Hiện `fr.json` dùng khoảng trắng thường ở hầu hết các chỗ này. Chuỗi của trang khác không sửa ở Epic này.

| Chuỗi | en | vi | fr | ja | ko | zh |
|---|---|---|---|---|---|---|
| Sau giá "from" | per car | mỗi xe | par voiture | 1台あたり | 차량당 | 每车 |
| Tên mục lục | On this page | Trong trang này | Sur cette page | このページの内容 | 이 페이지의 내용 | 本页内容 |
| Mục lục: giá | Prices | Giá xe | Tarifs | 料金 | 요금 | 价格 |
| Mục lục: gồm và không gồm | What's included | Giá đã gồm gì | Ce qui est inclus | 料金に含まれるもの | 요금 포함 사항 | 价格包含什么 |
| Mục lục: đón sân bay | Airport pickup | Đón sân bay | Accueil à l’aéroport | 空港お出迎え | 공항 픽업 | 机场接机 |
| Mục lục: điểm dừng | Stops along the way | Điểm dừng dọc đường | Arrêts en chemin | 途中の立ち寄り先 | 가는 길의 정차 지점 | 沿途停靠点 |
| Mục lục: tuyến khác | More routes | Các tuyến khác | Autres trajets | その他のルート | 다른 노선 | 更多路线 |
| Câu dẫn điểm dừng | In the order you pass them, from {from} to {to}. | Theo thứ tự xe đi qua, từ {from} đến {to}. | Dans l’ordre de votre passage ({from} – {to}). | {from}から{to}まで、通過する順にご案内します。 | {from}에서 {to}까지, 지나가는 순서대로입니다. | 从{from}到{to}，按途经顺序排列。 |
| Hàng đầu | Start | Điểm đi | Départ | 出発 | 출발 | 出发 |
| Hàng cuối | Arrive | Điểm đến | Arrivée | 到着 | 도착 | 到达 |
| Nhãn điểm dừng | Stop {n} of {total} | Điểm dừng {n}/{total} | Arrêt {n} sur {total} | 立ち寄り先 {n}/{total} | 정차 지점 {n}/{total} | 第{n}站，共{total}站 |

Chuỗi tiếng Pháp viết lại:

| Chuỗi | Trước | Từ Epic này |
|---|---|---|
| H2 giá | Prix : de {from} à {to} | Prix : {from} – {to} |
| Câu tóm tắt, phần đầu; phần sau giữ nguyên | Voiture privée de {from} à {to} : {duration}, {distance} km. | Voiture privée, trajet {from} – {to} : {duration}, {distance} km. |
| Alt ảnh bìa | Trajet en voiture privée de {from} à {to} | Trajet en voiture privée {from} – {to} |
| H2 tuyến khác | Autres trajets depuis {from} | Autres trajets, départ {from} |
| Chip đón sân bay, dùng chung với nhãn ở danh sách tuyến | Accueil aéroport | Accueil à l’aéroport |

Tiêu chí:

- AC22: Given trang tuyến ở cả 6 ngôn ngữ, When render, Then các chuỗi đúng như hai bảng trên, không chuỗi nào hiện thành tên khóa hay bằng tiếng Anh thay cho ngôn ngữ trang, trừ tên riêng. Ở 390 px, không ngôn ngữ nào làm trang cuộn ngang. Given tuyến đi từ sân bay Đà Nẵng tới Hội An, When mở ở `/fr`, Then H2 giá là "Prix : Aéroport de Da Nang – Hoi An", và không chuỗi giao diện nào có "de Aéroport".
- AC23: Given trang tuyến đủ dữ liệu và trang tuyến ít dữ liệu, ở 4 tổ hợp Mặc định sáng, Mặc định tối, Giáng sinh sáng, Giáng sinh tối, When chạy axe, Then không có lỗi nào, và:
  - trang có một H1, và không nhảy cấp tiêu đề;
  - mọi cặp màu chữ và nền mới có trong test tương phản của design system, và đạt WCAG AA;
  - mọi link và nút dùng được bằng bàn phím, có vòng focus thấy rõ, và vùng chạm ít nhất 44 px ở 390 px.
- AC24: Given danh sách tuyến, danh sách tour, trang tour và trang thuê xe theo giờ, When so với trước Epic này ở 390 px và 1440 px, Then chỉ chỗ ghi giá khác đi, kể cả "VND" ở dòng riêng tại các thẻ hẹp, và nhãn "Accueil à l’aéroport" ở danh sách tuyến tiếng Pháp. Bố cục, khối, chuyển động và chuỗi khác giữ nguyên.
- AC25: Given một PR, When CI chạy check Lighthouse và check độ mượt, Then trang tuyến đo được đạt các ngưỡng hiện tại của nó: LCP ≤ 4 s ở mobile và ≤ 1 s ở desktop, và các ngưỡng khác như AC32 của PCAR-52. CLS của trang vẫn đạt ngưỡng khi ảnh bìa cao hơn.

### Non-functional requirements

Phần của sa, áp cho mọi item của Epic. Mã NFR1, NFR2… là của Epic này. Mục này chỉ ghi điều khác hay điều thêm; NFR của PCAR-8, PCAR-52 và PCAR-104 vẫn áp cho mọi item, và ghi rõ "của PCAR-8"… khi được nhắc. Epic chỉ đổi giao diện của web, nên các mục về api, admin, ảnh tải lên và lược đồ của các Epic đó không đổi gì. Plan nói cách làm ở cổng ②.

#### Performance

- NFR1. **Ngưỡng của trang tuyến** (AC25). Giữ mọi ngưỡng đang có trong `lighthouserc.cjs`, `lighthouserc.desktop.cjs` và `PAGE_THRESHOLDS`.
  - Mốc để so, đo ngày 2026-12-24 ở máy của sa, không phải trên CI: bản build của nhánh này với stub api, trung vị 3 lần đo của trang tuyến. Cột "Ảnh cao" là cùng bản đó, chỉ đổi chiều cao ảnh bìa thành 340 và 560 px.

    | Chỉ số | Mobile hôm nay | Mobile, ảnh cao | Ngưỡng mobile | Desktop hôm nay | Desktop, ảnh cao | Ngưỡng desktop |
    |---|---|---|---|---|---|---|
    | Performance | 0,90 | 0,90 | ≥ 0,85 (cảnh báo dưới 0,90) | 1 | 1 | 1 |
    | LCP | 3.532 ms | 3.502 ms | ≤ 4.000 ms (cảnh báo trên 3.500) | 746 ms | 745 ms | ≤ 1.000 ms |
    | FCP | 895 ms | 845 ms | ≤ 1.100 ms (cảnh báo trên 900) | 241 ms | 248 ms | ≤ 350 ms (cảnh báo trên 300) |
    | Speed Index | 1.037 ms | 924 ms | ≤ 1.100 ms | 310 ms | 320 ms | ≤ 400 ms |
    | TBT | 110 ms | 111 ms | ≤ 300 ms | 0 ms | 0 ms | ≤ 10 ms |
    | CLS | 0 | 0 | 0 | 0 | 0 | ≤ 0,001 |

  - Ảnh bìa cao hơn không làm trang chậm đi: chênh lệch nằm trong dao động giữa các lần đo. Các khối khác của bản vẽ chưa có trong phép đo này.
  - LCP mobile đã sát mức cảnh báo từ trước Epic này, nên phần dư là nhỏ. Mỗi item đổi trang tuyến chạy `perf:lighthouse` trước khi mở PR và so với bảng trên. Trang chậm đi thì sửa trang, không đổi ngưỡng.
- NFR2. **Ảnh bìa** (AC5, AC6; NFR5 của PCAR-52).
  - Là ảnh duy nhất của trang có `fetchpriority="high"`. Ảnh LCP ≤ 120 KB: hôm nay là 49 KB ở Lighthouse mobile và 85 KB ở desktop.
  - Giữ `sizes` hiện có: 80vw từ 900 px, 100vw dưới đó. Chiều cao mới không đổi cỡ ảnh mà trình duyệt chọn.
  - Ở 390 px, ảnh 3:2 cao 340 px được vẽ rộng 510 px rồi cắt hai bên, nên ảnh bị phóng tới 1,3 lần. Chấp nhận: `sizes` lớn hơn làm điện thoại nét (DPR 3) tải bản 1.920 px nặng 215 KB, thay cho bản 1.200 px nặng 101 KB.
- NFR3. **Ảnh điểm dừng và ảnh "More routes"** (AC15, AC20).
  - Ảnh điểm dừng lớn lên nhiều, từ 72 và 96 px tới khoảng 314 px ở 390 px và 544 px ở 1440 px, nên `sizes` của nó phải đổi theo. Không đổi thì ảnh mờ.
  - Mọi ảnh này lazy, không có `fetchpriority`, kể cả ở tuyến 20 điểm dừng. Bản mà trình duyệt chọn ≤ 120 KB: hai ảnh điểm dừng thử của stub nặng 30–35 KB ở bản 640 px, và 85–98 KB ở bản 1.200 px.
  - Mỗi ô ảnh có tỷ lệ cố định trước khi ảnh tải, kể cả ô `ld-photo`, nên CLS 0.
- NFR4. **CSS, HTML và JS.** CSS nằm trong HTML của từng trang (ADR-0007), nên mỗi KB CSS mới cộng vào mọi lần tải trang.
  - Hôm nay CSS nén của trang tuyến là 9,8 KB, của các trang tour và thuê theo giờ là 10,5 KB, của trang chủ là 7,4 KB. Khối CSS của bản vẽ là 2,9 KB nén.
  - Các trang tuyến, tour và thuê theo giờ: CSS ≤ 14 KB nén. Next gộp CSS của các trang này, nên CSS mới của trang tuyến có thể đi theo cả các trang kia; ngân sách tính sẵn điều đó. Gỡ CSS cũ mà không trang nào còn dùng.
  - Trang chủ chỉ nhận thêm token, không nhận class mới nào.
  - Trang tuyến không có client component nào mới, và JS của nó không tăng so với hôm nay (214 KB nén, gần hết là của Next và React). Không trang nào tải thêm file font.
- NFR5. **Chuyển động** (AC17, AC18; NFR7 của PCAR-8).
  - Chuyển động theo cuộn chỉ đổi `transform` và `opacity`, để trình duyệt chạy nó ngoài luồng chính. Đổi màu viền và bóng chỉ có khi rê chuột.
  - Kiểu mặc định là trạng thái cuối: ảnh rõ, xe đứng yên ở điểm đi. Chỉ CSS trong khối `@supports` và `prefers-reduced-motion: no-preference` mới làm mờ ảnh. Nhờ vậy không trình duyệt nào để lại một ảnh mờ.
- NFR6. **Đo trong CI** (AC25; NFR8 của PCAR-52). Tuyến được đo của stub api hiện có 2 điểm dừng, 2 tuyến khác, và không có chiều ngược lại.
  - Epic này thêm vào stub cho đủ các khối mới: 3 điểm dừng có ảnh, 3 thẻ "More routes", và thẻ chiều ngược lại. Nhờ vậy check Lighthouse và check độ mượt đo trang có đủ mọi khối.
  - Các mục thêm dùng lại ảnh thử đã có, không thêm file ảnh. `/en`, `/ja` và trang tour được đo cùng stub này, và vẫn đạt mọi ngưỡng của chúng.

#### Security

- NFR7. **Không mở đường vào mới.**
  - Không thêm API, biến môi trường, cookie, host nào trong CSP, hay thư viện. `pnpm audit --audit-level high` không báo gì.
  - Tên tuyến, tên địa điểm, mô tả điểm dừng và mọi chữ khác nhập ở admin hiện qua React như chữ thuần, không `dangerouslySetInnerHTML` (NFR11 của PCAR-52), kể cả tên hai đầu trong dải cung đường.
  - Năm id của mục lục (`prices`, `included`, `airport`, `stops`, `more`) là chữ cố định, giống nhau ở 6 ngôn ngữ, không dựng từ dữ liệu của admin. Khách có thể lưu hay gửi link có phần `#`, nên sau khi lên Production, các id này không đổi tên.

#### Data and retention

- NFR8. **Không đổi dữ liệu.**
  - Không có migration, không đổi API, seed hay tag làm mới. Giá trong DB và API vẫn là số nguyên đồng; "VND" chỉ thêm vào lúc web render.
  - Cache của web giữ số của api, không giữ chữ đã định dạng. Vì vậy cách ghi giá đổi ngay khi bản web mới chạy, và trở lại như cũ ngay sau một lần rollback, không phải làm mới gì. Chỉ image của web đổi: bản web cũ và mới đều chạy với api đang có.
  - Web không sửa chữ bạn nhập ở admin. Nếu một đoạn giới thiệu, một dòng gồm hay không gồm, hay một meta description có sẵn ký hiệu "₫" do bạn gõ, thì nó vẫn còn trên trang, và bạn sửa ở admin. Seed của Development không có chữ nào như vậy.
  - Không có dữ liệu cá nhân nào của khách, và không có sự kiện đo nào mới: bấm mục lục không gửi `generate_lead`. Thời hạn lưu giữ của các Epic trước không đổi.
- NFR9. **Một cách ghi giá** (AC1, AC3).
  - Mọi giá của web đi qua một hàm định dạng ở `lib/routes`. Hàm trả được cả chuỗi liền lẫn số và đơn vị tách nhau, để không nơi nào tự ghép "VND" hay tự cắt chuỗi.
  - Số theo formatter của next-intl ở ngôn ngữ trang, không có phần thập phân. "VND" là hằng số, không phải chuỗi dịch.
  - HTML luôn có số, khoảng trắng U+00A0 rồi "VND" trong cùng một phần tử (`dd`, `p`…), kể cả ở thẻ đặt "VND" ở dòng riêng: xuống dòng là việc của CSS. Nhờ vậy trình đọc màn hình, chữ được chép và Google đều nhận "1,300,000 VND".

#### Compatibility and accessibility

- NFR10. **Trình duyệt** (NFR24 của PCAR-8, NFR23 của PCAR-52). Xe chạy và ảnh rõ dần chỉ có ở trình duyệt hỗ trợ `animation-timeline: view()`; nơi khác theo AC18. Trình duyệt chưa có `text-wrap: balance` thì tiêu đề xuống dòng bình thường. Tắt JS thì trang vẫn đọc được đủ, và mục lục vẫn dùng được.
- NFR11. **Accessibility:** trang tuyến đạt WCAG 2.2 mức AA như NFR25 của PCAR-8 (AC23). Thêm hai điều mà axe không kiểm được:
  - **Phóng to:** ở bề ngang 320 px, bằng màn hình 1280 px phóng to 400%, trang tuyến không cuộn ngang; chỉ hàng "More routes" cuộn trong khung của nó.
  - **Chữ lớn:** không ô nào có chữ có chiều cao cố định. Chip, thẻ và dòng mục lục dùng chiều cao tối thiểu, nên chữ phóng to 200% không bị cắt.

## Tech Stack

Không thêm thư viện, dịch vụ hay hạ tầng; không đổi api, admin hay lược đồ. Code của Epic chỉ nằm ở `apps/web` và ở E2E của `e2e/`, với bản đang có của mỗi phần:

| Phần | Dùng | Phiên bản |
|---|---|---|
| Trang và component | Next.js, React, server component | 16.4.6; 19.2.7 |
| Số trong giá | Formatter của next-intl, dữ liệu ngôn ngữ của Node | 4.13.0; Node 24 (image `node:24-bookworm-slim`, máy của sa 24.17.0) |
| Ảnh | `next/image` với ảnh trên host của web, WebP | Có sẵn trong Next |
| Chuyển động | CSS scroll-driven animations: `view-timeline`, `animation-timeline: view()` | Có sẵn trong trình duyệt |
| Kiểm | Vitest; Playwright với `@axe-core/playwright`; Lighthouse CI | 4.1.12; 1.65.0 với 4.12.1; 0.16.1 |

Bốn điều của code hiện có mà plan phải tính tới:

- **Hàm định dạng tiền:** web có một hàm, `formatVnd` ở `apps/web/src/lib/routes/money.ts`. Các thẻ đặt "VND" ở dòng riêng cần số và đơn vị tách nhau.
- **Component của bản vẽ chưa có trong code:** `ld-step` (vòng số), `ld-card` và `ld-fare` (thẻ tuyến khác) có trong Design System nhưng chưa có trong `apps/web/src/styles/`. Code hiện có `ld-steps` với vòng icon, và `ld-route-card`.
- **Token:** bàn giao FE ghi "không cần token mới", nhưng bản vẽ dùng hai thứ của Design System mà `tokens.css` chưa có: màu trang trí `--sky` (nét đứt giữa các bước đón sân bay) và kiểu chữ h3 22/28 (tên điểm dừng trên desktop). Lấy đúng tên và giá trị của Design System; không đặt token ngoài Design System.
- **CSS nội tuyến** (ADR-0007): CSS mới của trang tuyến nằm cùng chỗ với CSS của tuyến, để trang chủ không mang nó.

## Commands

Không đổi so với README. Chạy script của web bằng `node .ai-orchestrator/scripts/run.mjs web <script>`; đo tốc độ và độ mượt bằng `perf:lighthouse` và `perf:smoothness`.

## Project Structure

- `docs/specs/PCAR-140/`: `spec.md`; `design.md` và `design/` (ux); `plan.md` (sa).
- `docs/design-system/`: `screens.md` thêm PCAR-140 vào USR-ROUT02 (ux); `web.md` thêm component mới, và đổi 3 ví dụ giá đang ghi "₫".
- `apps/web/src/features/routes/`: các khối của trang tuyến.
- `apps/web/src/lib/routes/money.ts`: cách ghi giá.
- `apps/web/src/styles/`: class, token và test tương phản.
- `apps/web/messages/{en,vi,fr,ja,ko,zh}.json`: chuỗi mới.
- `apps/web/e2e/` và `e2e/`: E2E của web, và E2E đi qua hai app.

## Code Style

Theo quy ước hiện có của web. Mã màn hình và mã AC chỉ nằm trong comment và tên test. Số AC của Epic này trùng số AC của PCAR-52 và PCAR-104, nên test của Epic này nằm ở file mới, có mã Epic ở comment đầu file. File cũ giữ mã AC của Epic cũ:

```ts
// Epic PCAR-140. The redesigned route page (USR-ROUT02): the list of sections beside the introduction, from 900px.
test('AC10 lists only the sections the route has', async ({ page }) => {
  // …
});
```

## Testing Strategy

- **Unit test,** viết theo TDD:
  - cách ghi giá ở 6 ngôn ngữ, với khoảng trắng không ngắt, có và không có tỷ giá;
  - số chấm của dải cung đường, các dòng của mục lục, nhãn "Stop n of N";
  - mỗi khối khi thiếu dữ liệu;
  - test tương phản cho các cặp màu mới, ở cả 4 tổ hợp theme.
- **E2E,** Playwright, ít nhất một test cho mỗi AC, tên bắt đầu bằng mã AC:
  - AC17 và AC18 chạy thêm với máy bật giảm chuyển động;
  - AC9 chạy thêm với JS tắt.
- **Dữ liệu:** không tuyến thử nào trên Development có đủ mọi khối, và dữ liệu nằm ngoài phạm vi. Vì vậy:
  - test cần đủ khối, 20 điểm dừng, giá 8 chữ số hay chưa có tỷ giá dùng stub api;
  - QA trên Development xem `/en/routes/hue-to-hoi-an` (3 điểm dừng, một điểm không ảnh và không mô tả, có chiều ngược lại), `/en/routes/da-nang-airport-to-hoi-an` (đón sân bay, tuyến khác) và `/en/routes/da-nang-to-hue` (ít dữ liệu).
- **Test cũ phải sửa vì giá:** 21 file. Ngoài 18 file của `apps/web` mà Epic liệt kê, ba E2E ở `e2e/` cũng đọc giá của web: `exchange-rate`, `route-edit`, `tour-edit`. Trong các file đó, phần kiểm admin giữ "₫".
- **Test cũ phải sửa vì bố cục:** các test của trang tuyến dựa vào class hay chữ cũ, như `ld-timeline`, `ld-price-chip` và "Step 1". Test của trang tour chỉ đổi chỗ ghi giá; phải sửa gì khác là dấu hiệu AC24 đã hỏng.

## Boundaries

- **Always:**
  - làm và kiểm ở 390 px trước;
  - giữ mọi AC của PCAR-52 và PCAR-104, trừ các chỗ ở mục "Chỗ thay SPEC cũ";
  - khi hiệu ứng xung đột với tốc độ, tốc độ thắng;
  - chuỗi mới có ở đủ 6 ngôn ngữ.
- **Ask first:**
  - lệch khỏi bản vẽ ở chỗ cả SPEC này và `design.md` đều không nêu;
  - đổi ngưỡng Lighthouse hay độ mượt;
  - thêm thư viện, hay thêm JS phía khách;
  - sửa dữ liệu thử của Development.
- **Never:**
  - đổi giao diện mặc định của component dùng chung, trừ chỗ ghi giá;
  - đặt màu hay cỡ ngoài token của Design System;
  - đặt chữ lên ảnh bìa;
  - đổi URL, title, meta description hay JSON-LD của trang tuyến;
  - đổi cách ghi giá của admin.

## Success Criteria

- **Cổng ①:** bạn duyệt `spec.md`, có mục của sa và seo, cùng `design.md`.
- Mọi Story và Task con Done theo DoD; E2E của AC1–AC25 pass, và E2E của PCAR-52 và PCAR-104 vẫn pass.
- **Giống bản vẽ:** QA chụp trang tuyến trên Development ở 1440 px và 390 px, rồi so với bản vẽ:
  - 2000 px đầu: đặt cạnh ảnh artboard trong `design.md`. Các ảnh đó chỉ có phần này, và không xuất thêm ảnh;
  - phần dưới của bản chính: so với `docs/specs/PCAR-140/design/USR-ROUT02.html`, mở ở 1440 px và 390 px;
  - chỉ được khác ở dữ liệu, header, footer, kênh liên hệ, và các chỗ SPEC này hay `design.md` ghi khác bản vẽ. Các chỗ `design.md` ghi thêm là: giá ở thẻ xe cỡ 26/32 dưới 900 px; nền dải kêu gọi giữ `--blue` đặc thay cho dải màu; tên dài xuống dòng trong dải cung đường; chip được xuống dòng.
- Trang tuyến được xem ở cả 6 ngôn ngữ, ở theme sáng và tối.
- Bản dịch của các chuỗi mới đã được duyệt trước khi merge PR của trang tuyến.
- Check Lighthouse và check độ mượt xanh.
- Không còn "₫" ở trang nào của web.

## SEO

Phần của seo, cho 5 màn hình của web (app duy nhất có `seo: true`): USR-ROUT02 được vẽ lại, còn USR-ROUT01, USR-TRIP01, USR-TRIP02 và USR-TRIP03 chỉ đổi chỗ ghi giá.

### Chung

- **Không đổi:** title, meta description, H1, URL, slug, từ khóa chính, canonical, hreflang, `x-default`, `lang`, sitemap, robots, JSON-LD, trang 404 và chuyển hướng 308. Mục SEO của PCAR-52 và PCAR-104 (và quy ước chung của PCAR-8) vẫn áp; mục này chỉ ghi điều Epic này đụng tới.
- **Đổi trên trang:** cách ghi giá, chuỗi mới của trang tuyến, vài chuỗi tiếng Pháp, thứ tự khối ở đầu trang, mục lục và ảnh điểm dừng lớn. Epic không thêm trang, và không trang nào nhận từ khóa mới.
- **Giá "VND":** số và "VND" là chữ thật trong một phần tử, như NFR9, kể cả khi CSS đặt "VND" ở dòng riêng. Nhờ vậy người, Google và công cụ trả lời bằng AI đọc được "1,300,000 VND" kèm đơn vị. JSON-LD giữ `price` là số trơn và `priceCurrency` là `VND` (AC4), khớp chữ hiện trên trang.
- **Không tranh từ khóa:** giữ nguyên bảng của PCAR-52 và PCAR-104. Chữ mới (mục lục, "per car", "Start", "Arrive", "Stop n of N") là nhãn giao diện, không mang từ khóa nào.
- **Số lượt tìm kiếm:** chưa có số liệu cho mọi từ khóa.
- **Core Web Vitals:** yêu cầu của mọi trang dưới đây là LCP dưới 2,5 s, INP dưới 200 ms, CLS dưới 0,1, đo ở người dùng thật (mức 75%) trên Production. Số của Lighthouse trong NFR1 là số giả lập trong CI, không cùng phép đo: ngưỡng của PR vẫn theo NFR1 và AC25, và Epic này không làm LCP xấu đi. Sau khi lên Production, xem báo cáo Core Web Vitals của Search Console khi đã có đủ lượt xem.

### USR-ROUT02 · Trang tuyến (`/{locale}/routes/{slug}`)

- **Intent:** đặt xe cho một tuyến cụ thể (mua); dạng trang đứng đầu là trang sản phẩm của một tuyến.
- **Cluster:** vệ tinh của USR-ROUT01 (link "All routes") và của trang chủ; link ngang tới chiều ngược lại và tối đa 3 tuyến cùng điểm đi.
- **Keywords:** mỗi tuyến một primary riêng, như PCAR-52; tất cả chưa có số liệu.

  | Tuyến thử trên Development | Primary en | Primary vi |
  |---|---|---|
  | Huế → Hội An | `Hue to Hoi An private car` | `xe riêng Huế đi Hội An` |
  | Sân bay Đà Nẵng → Hội An | `Da Nang airport to Hoi An transfer` | `xe đưa đón sân bay Đà Nẵng đi Hội An` |
  | Đà Nẵng → Huế | `Da Nang to Hue private car` | `xe riêng Đà Nẵng đi Huế` |

  Secondary của mọi tuyến: `{From} to {To} car with driver`, `{From} to {To} private car price` (en); `xe {Từ} đi {Đến} có tài xế`, `giá xe {Từ} đi {Đến}` (vi). Các cụm này đã có ý trong title, câu tóm tắt và H2 giá; không chèn thêm vào chữ giao diện.
- **Ranking pages** (tìm ngày 2026-12-24, "Hue to Hoi An private car" và "transfert privé Da Nang Hoi An"; chỉ xem danh sách và bản tóm tắt kết quả, không đọc từng trang): trang sản phẩm của sàn bán lại (Daytrip, Trip.com, KKday, Expedia, Headout, Lokalee), trang của nhà xe nhỏ, và trang so sánh giá. Giá theo người và giá theo xe lẫn nhau. Chữ "per car" cạnh giá "from" của bản vẽ trả lời đúng chỗ đó.
- **Slug:** không đổi.

**Chữ của trang** (chữ giao diện đặt nguyên văn trong `messages/vi.json` và `en.json`; chuỗi mới theo bảng của story Ngôn ngữ):

| Text | vi | en |
|---|---|---|
| Title, meta description, H1 [4] | Chữ bạn nhập ở admin, không đổi | Chữ bạn nhập ở admin, không đổi |
| Câu mở đầu [8], ví dụ Huế → Hội An | Xe riêng từ Huế đến Hội An: ≈ 3 giờ, 120 km. Giá cố định từ 1.200.000 VND (~$46) cho cả xe, chọn xe 4 chỗ hoặc 7 chỗ. | Private car from Hue to Hoi An: ≈ 3 hours, 120 km. Fixed price from 1,200,000 VND (~$46) per car, in a 4- or 7-seat car. |
| H2 [9] | Giá xe {from} đi {to} | Prices: {from} to {to} |
| H2 [13], [14] | Giá đã gồm gì | What's included |
| H3 [13], [14] | Đã gồm · Chưa gồm | Included · Not included |
| H2 [15] | Đón tại {airport} | Pickup at {airport} |
| H3 [15] | Tài xế đợi ở đâu · Chờ bao lâu · Nếu chuyến bay trễ | Where your driver waits · How long we wait · If your flight is late |
| H2 [16] | Điểm dừng dọc đường | Stops along the way |
| Câu dẫn [16] | Theo thứ tự xe đi qua, từ {from} đến {to}. | In the order you pass them, from {from} to {to}. |
| H3 [16] | {tên điểm dừng} | {stop name} |
| H2 [18] | Các tuyến khác từ {from} | More routes from {from} |
| H3 [18] | {from} → {to} | {from} → {to} |
| H2 [19] | Sẵn sàng đặt xe? Nhắn cho chúng tôi. | Ready to book? Message us. |
| Chữ dẫn các nút [12] | Đặt xe qua chat | Book by chat |
| Alt ảnh bìa [2] | Tuyến xe riêng từ {from} đến {to} | Private car route from {from} to {to} |
| Alt ảnh điểm dừng [16], ảnh thẻ [18] | Rỗng | Rỗng |

- **Outline:** một H1, rồi các H2 và H3 như bảng trên, theo thứ tự đó. Không phải heading: "On this page" [22], "Start" và "Arrive" cùng tên hai đầu [16], thẻ chiều ngược lại [17], nhãn loại xe của thẻ giá. H2 giá là H2 duy nhất mang cả tên tuyến. Câu mở đầu đứng ngay sau tấm tiêu đề, trước mục lục trong HTML.
- **Chuỗi tiếng Pháp viết lại** (xác nhận câu Q5): năm chuỗi của bảng "Chuỗi tiếng Pháp viết lại" và câu dẫn điểm dừng đạt về SEO. Tên địa điểm đứng nguyên, H2 giá và câu mở đầu vẫn có đủ hai nơi, và câu mở đầu vẫn có "Voiture privée". Không đổi chữ nào.
  - Trên trang tuyến, bốn chuỗi có dấu cần khoảng trắng U+202F: câu tóm tắt, H2 giá, "Prise en charge : {airport}" và "Prêt à réserver ? Écrivez-nous.".
  - Câu dẫn điểm dừng đã đổi theo đề xuất của seo (bạn đồng ý ngày 2026-12-25): "Dans l’ordre de votre passage ({from} – {to}).", thay "Dans l’ordre où vous les passez ({from} – {to})." nghe hơi lạ.
- **Information gain:** như PCAR-52: giá cả xe của hai loại xe, VND kèm USD, điều gồm và không gồm của từng tuyến, giờ chờ ở sân bay của chính bạn. Epic này làm rõ thêm các điểm dừng theo thứ tự đi qua, kèm ảnh và mô tả của bạn.
- **E-E-A-T:** ảnh điểm dừng và ảnh bìa là ảnh thật của đúng nơi đó. Không nhãn ghi chú của bản vẽ, không điểm đánh giá, số chuyến hay "tốt nhất".
- **Internal links:**
  - "All routes" → `/{locale}/routes`;
  - thẻ chiều ngược lại: chữ link có tên tuyến chiều ngược lại;
  - thẻ "More routes": link đặt ở tên H3 và phủ cả thẻ, như thẻ tuyến hiện nay, nên chữ link là "{from} → {to}", không phải cả chữ và giá của thẻ;
  - footer "Popular routes" không đổi.
- **Mục lục** [22]: link thường tới `#prices`, `#included`, `#airport`, `#stops`, `#more`, có trong HTML của server, id giống nhau ở 6 ngôn ngữ (NFR7). Phần `#` không vào canonical, hreflang hay sitemap. Ẩn dưới 900 px không mất nội dung nào: mọi khối vẫn nằm trên trang.
- **Ảnh:** ảnh bìa và ảnh điểm dừng là phần tử `img`, không phải ảnh nền CSS, để Google Images thấy. Alt của ảnh điểm dừng giữ rỗng vì tên H3 đứng ngay cạnh. Chỉ ảnh bìa có `fetchpriority="high"`; ảnh khác lazy (NFR2, NFR3).
- **Technical:** JSON-LD (`@graph` của PCAR-52), canonical, hreflang, `lang`, sitemap, robots và Open Graph không đổi. Riêng `og:image:alt` của `/fr` đổi theo chuỗi alt ảnh bìa mới, vì dùng chung một chuỗi.
- **Core Web Vitals:** theo mục Chung. LCP vẫn là ảnh bìa (H1 khi tuyến chưa có ảnh); ô ảnh có chiều cao hay tỷ lệ cố định trước khi ảnh tải (NFR3).

**Hướng dẫn nhập cho hướng dẫn dùng** (thêm vào hướng dẫn của PCAR-52):

- **Ảnh địa điểm** nay hiện lớn ở điểm dừng: chọn ảnh ngang, rộng ít nhất 1200 px, chủ thể ở giữa, vì web cắt theo tỷ lệ 3:2.
- **Ảnh bìa:** giữ chủ thể ở giữa, vì điện thoại cắt hai bên và desktop cắt trên dưới.
- **Mô tả điểm dừng:** một câu, 15 đến 30 chữ, nói khách thấy gì ở đó.
- **Không gõ "₫"** trong đoạn giới thiệu, dòng gồm và không gồm, title hay meta description; web không sửa chữ bạn gõ (NFR8). Title và meta vẫn không ghi giá.

**Kiểm** (đọc HTML của response):

1. Title, meta description, canonical, hreflang và JSON-LD của trang tuyến không đổi; một H1.
2. Câu mở đầu đúng mẫu của AC2; chữ hiện trên trang không còn "₫", trừ chữ bạn tự gõ ở admin (NFR8); `price` trong JSON-LD bằng giá VND hiện trên trang.
3. Cấp và thứ tự heading như Outline.
4. Mỗi link của mục lục trỏ tới một id có trên trang; sitemap và canonical không có `#`.
5. Mục lục, mọi điểm dừng và thẻ cuối trang có trong HTML; một ảnh `fetchpriority="high"`; ảnh điểm dừng có `alt=""` và lazy.
6. Chữ link của thẻ "More routes" là tên tuyến.
7. `/fr`: chuỗi viết lại đúng nguyên văn, không chuỗi giao diện nào có "de Aéroport", `og:image:alt` theo alt mới.

### USR-ROUT01 · Danh sách tuyến (`/{locale}/routes`)

- **Intent:** mua hay so sánh. **Cluster:** pillar của các trang tuyến.
- **Keywords:** primary `private car routes Da Nang Hoi An Hue`, `tuyến xe riêng Đà Nẵng Hội An Huế` (chưa có số liệu); secondary giữ như PCAR-52.

| Text | vi | en |
|---|---|---|
| Title (phần `%s`) | Tuyến xe riêng: Đà Nẵng, Hội An, Huế | Private car routes: Da Nang, Hoi An, Hue |
| H1 | Tuyến xe riêng khắp miền Trung Việt Nam | Private car routes across Central Vietnam |

- **Đổi:** giá trên thẻ ghi "VND", và nhãn đón sân bay của `/fr` là "Accueil à l’aéroport". Meta description đã ghi "VND" và USD nên không sửa.
- **Technical, Core Web Vitals:** không đổi; theo mục Chung.

### USR-TRIP01 · Danh sách tour (`/{locale}/day-trips`)

- **Intent:** mua hay so sánh. **Cluster:** pillar của các trang tour.
- **Keywords:** primary `private day trips Hue Da Nang Hoi An`, `tour trong ngày Huế Đà Nẵng Hội An` (chưa có số liệu); secondary giữ như PCAR-104.

| Text | vi | en |
|---|---|---|
| Title (phần `%s`) | Tour trong ngày: Huế, Đà Nẵng, Hội An | Private day trips: Hue, Da Nang, Hoi An |
| H1 | Tour riêng trong ngày ở miền Trung Việt Nam | Private day trips in Central Vietnam |

- **Đổi:** chỉ cách ghi giá trên thẻ.
- **Technical, Core Web Vitals:** không đổi; theo mục Chung.

### USR-TRIP02 · Trang tour (`/{locale}/day-trips/{slug}`)

- **Intent:** mua. **Cluster:** vệ tinh của USR-TRIP01.
- **Keywords:** mỗi tour một primary riêng theo bảng "Không tranh từ khóa" của PCAR-104 (chưa có số liệu).
- **Chữ:** title, meta description và H1 là chữ bạn nhập, không đổi. Câu mở đầu và giá ghi "VND" như AC2; chữ của mẫu câu không đổi.
- **Technical, Core Web Vitals:** không đổi; theo mục Chung.

### USR-TRIP03 · Thuê xe theo giờ (`/{locale}/hourly-car-hire`)

- **Intent:** mua. **Cluster:** vệ tinh của trang chủ và của USR-TRIP01.
- **Keywords:** primary `hourly car hire Da Nang Hoi An Hue`, `thuê xe theo giờ Đà Nẵng Hội An Huế` (chưa có số liệu); secondary giữ như PCAR-104.

| Text | vi | en |
|---|---|---|
| Title (phần `%s`) | Thuê xe theo giờ: Đà Nẵng, Hội An, Huế | Hourly car hire: Da Nang, Hoi An, Hue |
| H1 | Thuê xe theo giờ có tài xế | Hourly car hire with a driver |

- **Đổi:** chỉ cách ghi giá của gói, giá vượt giờ và vượt km.
- **Technical, Core Web Vitals:** không đổi; theo mục Chung.

## Open Questions

Không còn câu hỏi mở. Ngày 2026-12-24 bạn đồng ý mọi đề xuất của Q1–Q7. Các quyết định nằm ở:

- Câu Q1 (bản canvas đã duyệt) và câu Q7 (theme tối và Giáng sinh): mục Quyết định chung.
- Câu Q2 (thẻ "More routes"): story Cuối trang tuyến, và AC20.
- Câu Q3 ("VND" ở thẻ hẹp): story Giá ghi bằng "VND", AC1, AC3 và AC24.
- Câu Q4 (ví dụ "₫" trong SPEC cũ): mục "Chỗ thay SPEC cũ". sa thêm Task tài liệu vào plan.
- Câu Q5 (chuỗi tiếng Pháp) và câu Q6 (duyệt bản dịch): story Ngôn ngữ, accessibility và các trang dùng chung, AC22 và AC24.

Các AC trên đổi chữ, giữ số. Không AC nào được thêm hay bỏ.
