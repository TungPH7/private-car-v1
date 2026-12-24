# Spec: Vẽ lại trang tuyến USR-ROUT02 theo bản vẽ Claude Design đã duyệt

> **Epic:** PCAR-140 · **Jira:** https://phunghuutung12b4.atlassian.net/browse/PCAR-140 · **Status:** Draft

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
- **Duyệt bản dịch** (Q6): người dịch duyệt các chuỗi mới trước khi merge PR của trang tuyến; không có người dịch thì bạn duyệt. Cần xem kỹ nhất là "per car" ở ja, ko và zh, vì nó đứng sau giá.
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
| Câu dẫn điểm dừng | In the order you pass them, from {from} to {to}. | Theo thứ tự xe đi qua, từ {from} đến {to}. | Dans l’ordre où vous les passez ({from} – {to}). | {from}から{to}まで、通過する順にご案内します。 | {from}에서 {to}까지, 지나가는 순서대로입니다. | 从{from}到{to}，按途经顺序排列。 |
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

## Tech Stack

Không thêm thư viện, không đổi api hay lược đồ. Bốn điều sa cần biết khi viết plan:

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

## Open Questions

Không còn câu hỏi mở. Ngày 2026-12-24 bạn đồng ý mọi đề xuất của Q1–Q7. Các quyết định nằm ở:

- Câu Q1 (bản canvas đã duyệt) và câu Q7 (theme tối và Giáng sinh): mục Quyết định chung.
- Câu Q2 (thẻ "More routes"): story Cuối trang tuyến, và AC20.
- Câu Q3 ("VND" ở thẻ hẹp): story Giá ghi bằng "VND", AC1, AC3 và AC24.
- Câu Q4 (ví dụ "₫" trong SPEC cũ): mục "Chỗ thay SPEC cũ". sa thêm Task tài liệu vào plan.
- Câu Q5 (chuỗi tiếng Pháp) và câu Q6 (duyệt bản dịch): story Ngôn ngữ, accessibility và các trang dùng chung, AC22 và AC24.

Các AC trên đổi chữ, giữ số. Không AC nào được thêm hay bỏ.
