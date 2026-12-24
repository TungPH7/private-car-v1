# Spec: Tour trong ngày: trang tour có SEO, giá xe 4 và 7 chỗ, lịch trình, và trang thuê xe theo giờ

> **Epic:** PCAR-104 · **Jira:** https://phunghuutung12b4.atlassian.net/browse/PCAR-104 · **Status:** Approved 2026-12-19

## Objective

Web hiện chỉ có tuyến đi từ A tới B (PCAR-52). Khách nước ngoài ở miền Trung còn hay tìm tour trong ngày, như Huế City Tour hay DMZ từ Huế, và thuê xe theo giờ để tự đi. hue-car-tours để tour chung danh sách với tuyến, nên không tour nào có trang đích riêng trên Google. Epic này là tính năng F04 của [product.md](../PCAR-8/product.md), Epic 6 của lộ trình trong [plan.md của PCAR-8](../PCAR-8/plan.md).

Người dùng:

- **Khách du lịch nước ngoài**, phần lớn trên điện thoại: tìm tour trên Google bằng 1 trong 6 ngôn ngữ (en, vi, ko, zh, ja, fr), xem lịch trình và giá, rồi chốt qua WhatsApp.
- **Bạn, chủ nhà xe:** quản lý tour, lịch trình, giá, ảnh và các gói thuê theo giờ trên admin.

Thành công là khi:

- khách mở được danh sách tour, trang của từng tour và trang thuê xe theo giờ ở 6 ngôn ngữ, có SEO, thấy giá xe 4 và 7 chỗ bằng VND và USD, rồi nhắn WhatsApp với tin soạn sẵn;
- bạn thêm, sửa, ẩn, sắp thứ tự tour và sửa các gói thuê theo giờ trên admin, và web đổi theo trong 30 giây, không cần deploy.

Epic này làm ra:

1. **Tài liệu duyệt ở cổng ①:**
   - SPEC này. sa viết mục Non-functional requirements dưới Objective, và chỉ ghi điều khác PCAR-52: NFR của PCAR-8 và PCAR-52 vẫn áp cho mọi item. seo viết mục SEO cho các màn hình của web.
   - `design.md` do ux viết cạnh file này, dạng khung chữ dựa trên các màn hình đã có của PCAR-52: danh sách tour như danh sách tuyến (USR-ROUT01), trang tour như trang tuyến (USR-ROUT02) với lịch trình thay cho điểm dừng, trang thuê theo giờ là một trang bảng giá, và các trang admin như Tuyến xe (ADM-ROUT01, ADM-ROUT02). Không có Claude Design mới, và không chạy `/ao-design`. ux lấy mã màn hình mới trong vùng TRIP của `docs/design-system/screens.md`.
2. **Tài liệu duyệt ở cổng ②:** `plan.md` của sa.
3. **Khoảng 6–10 item:** mỗi trang hay mỗi màn hình admin một Story, gồm luôn SEO, ngôn ngữ, accessibility và menu của nó. Mức heavy hay effort xhigh chỉ cho việc mà sai thì mất tiền, lộ bảo mật hay hỏng dữ liệu đang có.

Ngoài phạm vi, theo Epic:

- đặt và trả tiền online, lịch còn chỗ, giá tính theo người;
- tour nhiều ngày, và công cụ cho khách tự ghép tour;
- vé tham quan và hướng dẫn viên: giá tour chỉ gồm xe và tài xế;
- đánh giá riêng của từng tour (Epic Đánh giá Google), và bài blog nối với tour (Epic Blog);
- WeChat, KakaoTalk, LINE và nút liên hệ nổi (Epic Đặt xe qua app chat, F05);
- tour trên thanh nhắn tin của trang chủ: thanh đó giữ nguyên, chỉ gợi ý tuyến;
- đội xe và tài xế (F06): Epic riêng.

Ngày 2026-12-19 bạn đồng ý mọi đề xuất của Q1–Q6 của SPEC, của Q1–Q6 của `design.md`, và của Q7–Q9 của seo. Các quyết định đó nằm dưới story liên quan và ở mục Quyết định chung, có ghi mã câu hỏi; mã của `design.md` ghi rõ "của `design.md`", và mã của seo ghi rõ "của seo".

### Thuật ngữ

- **Tour:** chuyến đi và về cùng một thành phố trong ngày, có lịch trình theo giờ và giá trọn gói theo xe 4 hoặc 7 chỗ.
- **Gói thuê theo giờ:** một số giờ dùng xe và tài xế, với giới hạn km; khách tự chọn đi đâu trong khu vực.
- **Tour hiện ở một ngôn ngữ:** tour ở trạng thái Hiện, bản dịch của ngôn ngữ đó ở trạng thái Đã đăng, và tour có ít nhất một giá, như tuyến của PCAR-52. Tour không hiện ở một ngôn ngữ thì không có ở đâu trên web của ngôn ngữ đó: danh sách, footer, sitemap.
- **Địa điểm** và **nút liên hệ đã có:** như mục Thuật ngữ của SPEC PCAR-52.

### Quyết định chung

- **Dùng lại nền của PCAR-52,** không thêm hạ tầng:
  - ảnh trên AWS S3 và đường dẫn ảnh của web;
  - danh mục Địa điểm của admin;
  - bảng bản dịch theo ADR-0005, và hai loại xe 4 và 7 chỗ của `app.vehicle_types`;
  - giá VND kèm USD theo tỷ giá của admin, như AC24 và AC25 của PCAR-52, với một ngoại lệ ở quyết định Giá;
  - làm mới web trong 30 giây sau mỗi lần lưu;
  - mẫu danh sách và form của admin Tuyến xe;
  - các khối của trang tuyến (thẻ giá, giá gồm và không gồm, điểm dừng, nút liên hệ), và hàm dựng tin của thanh nhắn tin.
- **Giá:** như tuyến, mỗi tour hay mỗi gói có tối đa hai giá, mỗi giá để trống được; loại xe nào không có giá thì web không hiện, không có "0 VND" hay "Liên hệ". "Hợp cho tối đa 3 khách" với xe 4 chỗ và "6 khách" với xe 7 chỗ, như trang tuyến.
  - **USD của giá mỗi km vượt** (Q4 của `design.md`; bạn đồng ý ngày 2026-12-19): dưới 10 đô thì có hai chữ số thập phân, làm tròn nửa lên, số viết theo quy ước của ngôn ngữ trang. Với tỷ giá 26.000 ₫ cho 1 USD, 8.000 VND mỗi km là `~$0.31` ở `/en` và `~$0,31` ở `/vi`, vì tròn tới đô thì thành 0 đô. Mọi giá khác, kể cả giá mỗi giờ vượt, tròn tới đô như AC24 của PCAR-52.
- **Đường dẫn** (Q3; bạn đồng ý ngày 2026-12-19):
  - `/{locale}/day-trips` cho danh sách, `/{locale}/day-trips/{slug}` cho trang tour, và `/{locale}/hourly-car-hire` cho trang thuê theo giờ; segment giữ nguyên ở 6 ngôn ngữ;
  - slug của tour theo quy tắc slug của tuyến (ADR-0005), duy nhất trong các tour cùng ngôn ngữ; đổi slug của một bản Đã đăng thì URL cũ chuyển 308 tới URL mới, như tuyến (ADR-0004);
  - seo vẫn xác nhận theo từ khóa ở mục SEO, trước cổng ①, như bạn đồng ý; khi seo đổi, mục SEO thắng, và seo ghi đường dẫn mới ở đó.
- **Tin soạn sẵn,** dựng như thanh nhắn tin của PCAR-52:
  - link `https://wa.me/<số>?text=<tin>`, với số của kênh WhatsApp trong cấu hình;
  - tin theo ngôn ngữ trang, không có giá hay link trang, và có dòng tóm tắt tiếng Anh ở mọi trang trừ `/en`;
  - không ô nào bắt buộc: ô Ngày trống thì dòng Ngày để trống sau dấu hai chấm, và dòng tóm tắt bỏ phần ngày cùng dấu phẩy của nó;
  - Số khách mặc định 2, từ 1 tới 20; ô Ngày không nhận ngày đã qua theo giờ Việt Nam;
  - chưa có số WhatsApp hợp lệ thì form không hiện, và trang chỉ có các nút liên hệ đã có, như AC10 của PCAR-52;
  - bấm nút thì web gửi `generate_lead` như AC11 của PCAR-52, với `lead_location` riêng của mỗi form; sa đặt tên trong plan.
- **Chuỗi của hai tin:** bảng dưới là bản cuối của vi và en. Bản ko, zh, ja, fr dịch từ bản en bằng AI và bạn duyệt, như PCAR-52. Chữ trên form (nhãn, nút "Message on WhatsApp") do ux và seo viết.

| Dòng | vi | en |
|---|---|---|
| Lời chào, form tour | `Xin chào {brand}, tôi muốn đặt tour trong ngày:` | `Hello {brand}, I'd like to book a day trip:` |
| Lời chào, form thuê theo giờ | `Xin chào {brand}, tôi muốn thuê xe theo giờ:` | `Hello {brand}, I'd like to hire a car by the hour:` |
| Tour | `• Tour: {tour}` | `• Tour: {tour}` |
| Gói | `• Gói: {hours} giờ, tối đa {km} km` | `• Package: {hours} hours, up to {km} km` |
| Ngày | `• Ngày: {date}` | `• Date: {date}` |
| Số khách | `• Số khách: {passengers}` | `• Passengers: {passengers}` |
| Loại xe | `• Loại xe: {car}` | `• Car: {car}` |
| Tóm tắt của form tour, mọi trang trừ `/en` | `Day trip request: {tourEn}, {dateEn}, {passengers} passengers, {carEn}.` | Không có |
| Tóm tắt của form thuê theo giờ, mọi trang trừ `/en` | `Hourly car hire request: {hours} hours up to {km} km, {dateEn}, {passengers} passengers, {carEn}.` | Không có |

  - `{car}` là "Xe 4 chỗ" hay "Xe 7 chỗ"; bản en là `4-seat car` hay `7-seat car`.
  - `{tourEn}` là tên tour ở bản `en` Đã đăng; tour chưa có bản đó thì dùng tên ở ngôn ngữ trang.
  - Ngày viết theo quy ước của ngôn ngữ trang, như `15/12/2026` ở `/vi`, và `15 Dec 2026` trong dòng tóm tắt; số ít và số nhiều theo ngôn ngữ, như `1 passenger`.
- **Ảnh:** mỗi tour có tối đa một ảnh bìa, không bắt buộc; chưa có thì web hiện dải màu `ld-photo`. Dòng lịch trình là một Địa điểm thì dùng ảnh của địa điểm đó. Không có bộ ảnh nhiều tấm. Luật tải ảnh như AC41 của PCAR-52.
- **Khi api lỗi,** danh sách tour, trang tour và trang thuê theo giờ giữ dữ liệu cuối cùng web lấy được, như AC22 và NFR3 của PCAR-52.
- **Dữ liệu thật** do bạn nhập qua admin sau khi Epic lên Production. Không giá nào của Lantern Drivers nằm trong code, migration hay seed; dữ liệu thử của Development dùng giá đang đăng của hue-car-tours, theo Epic (mục Dữ liệu thử).

### Story: Danh sách tour

Là khách, tôi muốn xem danh sách tour trong ngày với giá xe 4 và 7 chỗ, để chọn tour hợp với mình. Màn hình: danh sách tour (ux đặt mã trong vùng TRIP), menu chính và footer của mọi trang.

Quyết định:

- Tour xếp theo thứ tự bạn đặt trong admin; không có bộ lọc hay phân trang.
- Danh sách có link tới trang thuê xe theo giờ khi có ít nhất một gói, kể cả khi chưa có tour nào hiện: link đó nằm dưới câu báo chưa có tour (Q6 của `design.md`; bạn đồng ý ngày 2026-12-19).
- Ngôn ngữ chưa có tour hiện nào thì làm như danh sách tuyến ở AC14 của PCAR-52.
- **Menu và footer** (Q3; bạn đồng ý ngày 2026-12-19):
  - menu chính của header desktop và menu mobile có mục "Day trips", ngay sau "Routes";
  - footer có cột "Popular day trips" với tối đa 5 tour đầu, chữ link là tên tour ở ngôn ngữ trang;
  - seo có thể đổi các chữ này ở mục SEO.

Tiêu chí:

- AC1: Given có tour hiện ở ngôn ngữ trang, When mở `/{locale}/day-trips` ở điện thoại 390 px, Then mỗi tour có một thẻ, theo thứ tự của admin. Thẻ có:
  - ảnh bìa, hay dải màu `ld-photo` khi tour chưa có ảnh bìa;
  - tên tour;
  - thành phố xuất phát và thời lượng, như "Từ Huế · ≈ 8 giờ";
  - giá của từng loại xe có giá, bằng VND và USD.

  Bấm thẻ thì mở trang của tour. Given có ít nhất một gói thuê theo giờ, Then trang có link tới `/{locale}/hourly-car-hire`; không có gói nào thì không có link đó.
- AC2: Given không tour nào hiện ở ngôn ngữ trang, When mở `/{locale}/day-trips`, Then:
  - trang trả 200, có câu báo chưa có tour và các nút liên hệ đã có;
  - trang có `noindex, follow`, không có trong sitemap, và không có trong hreflang của danh sách tour ở các ngôn ngữ khác;
  - footer không có cột "Popular day trips".

  Given có ít nhất một gói thuê theo giờ, Then trang có link tới `/{locale}/hourly-car-hire` dưới câu báo chưa có tour; không có gói nào thì không có link đó. When tour đầu tiên hiện ở ngôn ngữ đó, Then trong 30 giây trang theo cờ lập chỉ mục như mọi trang, và có trong sitemap và hreflang.
- AC3: Given một trang bất kỳ của web, When trang render, Then:
  - menu chính của header desktop (từ 900 px) và menu mobile có mục "Day trips" ngay sau "Routes", chữ theo ngôn ngữ trang, trỏ `/{locale}/day-trips`;
  - mục đó có `aria-current="page"` ở danh sách tour, ở trang tour và ở trang thuê theo giờ;
  - khi có tour hiện ở ngôn ngữ trang, footer có cột "Popular day trips" với tối đa 5 tour đầu theo thứ tự của admin;
  - mọi link đó trả 200.

### Story: Trang của một tour

Là khách, tôi muốn mở trang của một tour để xem lịch trình, giá theo xe và giá gồm những gì, rồi nhắn WhatsApp để đặt. Màn hình: trang tour (ux đặt mã trong vùng TRIP).

Quyết định:

- **Nơi đón** (Q5; bạn đồng ý ngày 2026-12-19): mỗi tour có thành phố xuất phát, là một Địa điểm, và trang ghi "Đón tại khách sạn ở {thành phố xuất phát}". Đó là chuỗi giao diện cố định, với tên của địa điểm xuất phát ở ngôn ngữ trang; admin không có ô nhập nơi đón.
- **Lịch trình** (Q4; bạn đồng ý ngày 2026-12-19): các dòng theo thứ tự bạn đặt. Mỗi dòng có giờ, không bắt buộc, và một trong hai:
  - một Địa điểm: web hiện ảnh nhỏ, tên và mô tả ngắn của địa điểm ở ngôn ngữ trang, như điểm dừng của trang tuyến;
  - một dòng chữ tự do, như "Ăn trưa", bạn nhập ở từng ngôn ngữ.
- **Giá gồm và không gồm** soạn riêng cho từng tour ở từng ngôn ngữ, như tuyến.
- **Form WhatsApp:** ô Ngày, Số khách, Loại xe và nút "Message on WhatsApp". Ô Loại xe chỉ có các loại xe mà tour có giá, và chọn sẵn loại đầu tiên (4 chỗ trước 7 chỗ). ux đặt vị trí của form trên điện thoại và desktop.
- Trang vẫn có các nút liên hệ đã có, như trang tuyến.
- **Tour khác cùng thành phố** (Q7 của seo; bạn đồng ý ngày 2026-12-19): cuối nội dung, trước dải kêu gọi, trang có khối "More day trips from {city}" (vi "Các tour khác từ {thành phố}"), với tối đa 3 tour khác hiện ở ngôn ngữ trang và có cùng thành phố xuất phát, theo thứ tự của admin. Thẻ là thẻ của danh sách tour, với tên tour là H3. Không có tour nào như vậy thì không có khối, kể cả H2. Chữ và luật SEO của khối ở quyết định "Link ngang giữa các tour" của mục SEO; ux đặt khối ở `design.md`.
- **Đo trong CI** (Q6; bạn đồng ý ngày 2026-12-19): trang tour vào các trang đo của CI với ngưỡng của trang tuyến, LCP ≤ 4 s ở mobile (cảnh báo khi trên 3,5 s; bạn quyết ngày 2026-12-23) và ≤ 1 s ở desktop (NFR8 của PCAR-52), vì ảnh bìa cũng là LCP của trang tour. Mọi ngưỡng khác giữ như AC39 của PCAR-8 (AC10).

Tiêu chí:

- AC4: Given tour xuất phát từ Huế hiện ở ngôn ngữ trang, When mở trang của nó ở điện thoại 390 px, Then:
  - màn hình đầu có ảnh bìa hay dải màu `ld-photo`, tên tour là H1 duy nhất của trang, thời lượng, "Đón tại khách sạn ở Huế", và giá "từ" kèm USD;
  - khối giá có một thẻ cho mỗi loại xe có giá, với giá VND, giá USD, và "hợp cho tối đa 3 khách" hay "6 khách";
  - giá gồm và giá không gồm hiện thành hai phần, theo thứ tự bạn nhập, mỗi mục có ✓ hay ✗; phần trống thì không hiện.
- AC5: Given lịch trình của tour có ba dòng theo thứ tự: "08:00 · Đại Nội" (một Địa điểm có ảnh), "12:00 · Ăn trưa" (chữ tự do) và "Lăng Tự Đức" (một Địa điểm chưa có ảnh, không có giờ), When xem trang, Then:
  - các dòng hiện theo đúng thứ tự đó, và dòng có giờ thì hiện giờ;
  - dòng Địa điểm có ảnh nhỏ, hay dải màu `ld-photo` khi địa điểm chưa có ảnh, cùng tên và mô tả ngắn ở ngôn ngữ trang;
  - dòng chữ tự do chỉ có chữ.

  When đọc HTML của response mà không chạy JS, Then có giá, giá gồm và không gồm, và lịch trình.
- AC6: Given trang `/vi` của tour "Huế City Tour – 3 Điểm", có bản `en` tên "Hue City Tour – 3 Sites", và cấu hình có tên thương hiệu "Lantern Drivers" cùng số WhatsApp hợp lệ, When khách chọn ngày 15/12/2026, 2 khách và Xe 4 chỗ, rồi bấm nút, Then một tab mới mở `https://wa.me/<số WhatsApp của cấu hình>` với tham số `text` đúng bằng:

  ```
  Xin chào Lantern Drivers, tôi muốn đặt tour trong ngày:
  • Tour: Huế City Tour – 3 Điểm
  • Ngày: 15/12/2026
  • Số khách: 2
  • Loại xe: Xe 4 chỗ
  Day trip request: Hue City Tour – 3 Sites, 15 Dec 2026, 2 passengers, 4-seat car.
  ```

  When bấm ở `/en`, Then tin là bản en, không có dòng tóm tắt. When bấm ở `/ko`, `/zh`, `/ja` hay `/fr`, Then mọi dòng trước dòng cuối viết bằng ngôn ngữ trang, không có tên khóa thô, và dòng cuối là dòng tóm tắt tiếng Anh.
- AC7: Given form WhatsApp của trang tour, Then:
  - ô Ngày không cho chọn ngày trước hôm nay theo giờ Việt Nam. Khách nhập tay một ngày đã qua rồi bấm nút thì ô báo lỗi bằng ngôn ngữ trang, focus về ô đó, và WhatsApp không mở;
  - khách để trống ô Ngày rồi bấm thì WhatsApp vẫn mở, dòng Ngày để trống, và dòng tóm tắt không có phần ngày;
  - Số khách là 2 khi trang tải, và đổi được trong khoảng 1 tới 20;
  - ô Loại xe chỉ có các loại xe mà tour có giá;
  - khi WhatsApp mở, web gửi `generate_lead` có `lead_source` là `whatsapp` và `lead_location` của form tour, không mang chữ khách nhập; khi WhatsApp không mở, web không gửi.

  Given kênh WhatsApp không có số hợp lệ trong cấu hình, When mở trang tour, Then form không hiện, và trang vẫn có các nút liên hệ đã có.
- AC8: Given tour có bản dịch Đã đăng ở `en`, `ko` và `fr`, When đọc HTML của từng bản, Then có:
  - `<html lang>` của ngôn ngữ đó, title và meta description của bản dịch đó, và canonical trỏ chính nó;
  - hreflang chỉ tới 3 bản đó, cùng `x-default`, theo mục SEO;
  - Open Graph và JSON-LD theo mục SEO.

  When mở `/vi/day-trips/<slug>` khi tour chưa có bản `vi` Đã đăng, hay mở một slug không có, Then nhận trang 404 của Lantern Drivers (USR-ERR01), với mã 404 và `noindex`. When chọn 한국어 ở bộ chọn ngôn ngữ của bản `en`, Then sang `/ko/day-trips/<slug tiếng Hàn>`; chọn Tiếng Việt thì sang `/vi/day-trips`.
- AC9: Given host được lập chỉ mục, When đọc `/sitemap.xml`, Then sitemap có:
  - danh sách tour ở các ngôn ngữ có tour hiện;
  - mỗi trang tour ở các ngôn ngữ có bản dịch Đã đăng;
  - trang thuê theo giờ ở 6 ngôn ngữ, khi có ít nhất một gói;
  - với mỗi URL, các bản ngôn ngữ khác của nó có trong sitemap.

  Tour Ẩn, bản Nháp và slug cũ không có trong sitemap. Given bản `en` Đã đăng của một tour, When bạn đổi slug của nó và lưu, Then trong 30 giây URL cũ trả 308 tới URL mới, và sitemap chỉ có slug mới.
- AC10: Given một PR, When CI chạy check Lighthouse và check độ mượt của PCAR-8 (AC39, AC40 của PCAR-8), Then các trang đo có thêm một trang tour ở `/en`, với dữ liệu của stub api, ở mobile và desktop, với ngưỡng của trang tuyến: LCP ≤ 4 s ở mobile, với cảnh báo khi trên 3,5 s, và ≤ 1 s ở desktop (NFR8 của PCAR-52; quyết định "Đo trong CI"), và mọi ngưỡng khác như AC39 của PCAR-8.
- AC21: Given 5 tour xuất phát từ Huế hiện ở `/en`, theo thứ tự của admin: "Hue City Tour – 3 Sites", "Hue City Tour – 4 Sites", "Hue City Tour – 5 Sites", "DMZ Tour from Hue" và "Khe Sanh Combat Base Tour from Hue", When mở trang `/en` của "Hue City Tour – 3 Sites", Then cuối nội dung, trước dải kêu gọi, có khối với H2 "More day trips from Hue" và đúng 3 thẻ, theo thứ tự: "Hue City Tour – 4 Sites", "Hue City Tour – 5 Sites", "DMZ Tour from Hue". Mỗi thẻ:
  - có ảnh bìa hay dải màu `ld-photo`, tên tour, thành phố xuất phát và thời lượng, và giá của từng loại xe có giá, như thẻ của AC1;
  - có tên tour là H3, và là link tới trang tour đó ở ngôn ngữ trang, với chữ link là tên tour.

  When mở trang `/vi` của tour đó, Then H2 là "Các tour khác từ Huế". Khối có trong HTML của response mà không chạy JS. Given tour không có tour nào khác hiện ở ngôn ngữ trang và có cùng thành phố xuất phát, như tour Đà Nẵng duy nhất còn lại khi tour Đà Nẵng kia đang Ẩn, When mở trang của nó, Then trang không có khối đó, kể cả H2.

### Story: Trang thuê xe theo giờ

Là khách, tôi muốn xem bảng giá thuê xe theo giờ, để thuê xe đi tự do trong ngày. Màn hình: trang thuê theo giờ (ux đặt mã trong vùng TRIP).

Quyết định:

- **Một trang** cho mọi gói, không làm mỗi gói một trang.
- **Một bảng giá chung** cho Huế, Đà Nẵng và Hội An (Q1; bạn đồng ý ngày 2026-12-19). Gói không có khu vực, và trang không chia bảng theo khu vực.
- **Mỗi gói** có số giờ, giới hạn km, và với mỗi loại xe: giá trọn gói, giá mỗi giờ vượt và giá mỗi km vượt. Giá vượt không bắt buộc; trống thì web không hiện dòng đó. Tên gói ghép từ số giờ và km, như "4 giờ · tối đa 50 km", nên gói không có bản dịch.
- **Gói và giá thật** do bạn nhập trên admin, nên SPEC không chờ số thật; dữ liệu thử dùng số tạm của bảng "Gói thuê theo giờ thử" ở mục Dữ liệu thử (Q2; bạn đồng ý ngày 2026-12-19).
- **Chữ của trang**, gồm H1, đoạn giới thiệu, khu vực phục vụ, câu "khách tự chọn đi đâu trong khu vực", giá gồm và giá không gồm, là chuỗi giao diện cố định ở 6 ngôn ngữ, do seo và ux viết. Admin chỉ sửa các gói và giá; đổi chữ của trang cần một Task. Nội dung của giá gồm và không gồm (Q2; bạn đồng ý ngày 2026-12-19):
  - gồm: xe riêng, tài xế, xăng, phí cầu đường và bến bãi;
  - không gồm: vé tham quan, ăn uống, hướng dẫn viên, và phần vượt giờ hay vượt km.
- Trang có ở cả 6 ngôn ngữ. Khi chưa có gói nào, trang trả 200 với câu báo chưa có gói và các nút liên hệ đã có, có `noindex, follow`, và không có trong sitemap.
- **Form WhatsApp:** ô Gói, Ngày, Số khách, Loại xe và nút "Message on WhatsApp", theo mục Quyết định chung. Ô Gói chọn sẵn gói đầu tiên. Ô Loại xe chỉ có các loại xe mà gói đang chọn có giá; đổi gói thì ô này đổi theo.

Tiêu chí:

- AC11: Given có gói 4 giờ, 50 km, với giá 4 chỗ, giá 7 chỗ, giá vượt giờ và giá vượt km, và gói 8 giờ, 100 km, chỉ có giá 4 chỗ, When mở `/{locale}/hourly-car-hire` ở điện thoại 390 px, Then:
  - các gói hiện theo thứ tự của admin; mỗi gói có số giờ, giới hạn km, và với mỗi loại xe có giá: giá VND và USD, cùng giá mỗi giờ vượt và mỗi km vượt khi có;
  - gói 8 giờ không có ô hay dòng trống nào của xe 7 chỗ;
  - với tỷ giá 26.000 ₫ cho 1 USD, giá vượt km 8.000 VND hiện `~$0.31` ở `/en` và `~$0,31` ở `/vi`, còn giá vượt giờ 150.000 VND hiện `~$6`, tròn tới đô (quyết định Giá);
  - trang có khu vực phục vụ, câu "khách tự chọn đi đâu trong khu vực", giá gồm và giá không gồm;
  - tất cả có trong HTML của response mà không chạy JS;
  - HTML có `<html lang>`, title, meta description, canonical, và hreflang tới 6 ngôn ngữ cùng `x-default`, theo mục SEO.

  Given không có gói nào, Then trang như quyết định ở trên.
- AC12: Given trang `/vi` có hai gói trên, When khách chọn gói 4 giờ, ngày 15/12/2026, 2 khách và Xe 7 chỗ, rồi bấm nút, Then một tab mới mở `https://wa.me/<số WhatsApp của cấu hình>` với tham số `text` đúng bằng:

  ```
  Xin chào Lantern Drivers, tôi muốn thuê xe theo giờ:
  • Gói: 4 giờ, tối đa 50 km
  • Ngày: 15/12/2026
  • Số khách: 2
  • Loại xe: Xe 7 chỗ
  Hourly car hire request: 4 hours up to 50 km, 15 Dec 2026, 2 passengers, 7-seat car.
  ```

  When khách chọn gói 8 giờ, Then ô Loại xe chỉ còn Xe 4 chỗ. Các luật còn lại của form như AC6 và AC7, với `lead_location` của form thuê theo giờ.

### Chung cho các trang mới

Mỗi Story kiểm tiêu chí này trên các trang và màn hình của nó.

- AC13: Given các trang và khối mới của Epic ở cả 6 ngôn ngữ, When render, Then:
  - không chuỗi giao diện nào hiện thành tên khóa thô, hay bằng tiếng Anh thay cho ngôn ngữ trang, trừ tên riêng (như AC33 của PCAR-52);
  - các trang `/ko`, `/zh`, `/ja` không tải file font CJK nào;
  - axe không báo lỗi trên các trang mới của web ở 4 tổ hợp Mặc định sáng, Mặc định tối, Giáng sinh sáng, Giáng sinh tối, và trên các trang mới của admin ở sáng và tối;
  - mọi phần bấm được dùng được bằng chạm, chuột và bàn phím, có vòng focus thấy rõ, và vùng bấm ít nhất 44 px trên điện thoại;
  - hai form WhatsApp dùng được trên Chromium, Firefox và WebKit, ở cỡ điện thoại và desktop, và mỗi ô có nhãn mà trình đọc màn hình đọc được.

### Story: Tour trong admin

Là chủ nhà xe, tôi muốn thêm, sửa, ẩn và sắp thứ tự tour ở 6 ngôn ngữ trên admin, để cập nhật web mà không cần dev. Màn hình: danh sách tour, và trang thêm hay sửa tour (ux đặt mã trong vùng TRIP).

Quyết định:

- **Một tour có:**
  - thành phố xuất phát, là một Địa điểm, và thời lượng tính bằng phút; hai trường này bắt buộc, kể cả khi tour Ẩn;
  - giá xe 4 chỗ và giá xe 7 chỗ, bằng VND; mỗi giá để trống được, và tour Hiện cần ít nhất một giá;
  - ảnh bìa, không bắt buộc;
  - lịch trình: tối đa 20 dòng theo thứ tự; mỗi dòng có giờ dạng HH:MM, không bắt buộc, và một Địa điểm hay một dòng chữ tự do;
  - trạng thái Hiện hay Ẩn, và thứ tự trên web.
- **Mỗi ngôn ngữ có một bản dịch,** gồm slug, tên tour (H1 của trang), title, meta description, đoạn giới thiệu, giá gồm, giá không gồm, chữ của các dòng lịch trình tự do, và trạng thái Nháp hay Đã đăng.
  - Bản Đã đăng cần slug, tên tour, title, meta description, và chữ của mọi dòng tự do. Bản Nháp lưu được khi còn thiếu chúng.
  - **Dòng chữ tự do** (Q5 của `design.md`; bạn đồng ý ngày 2026-12-19) cần chữ ở ít nhất một ngôn ngữ, bản Nháp hay Đã đăng. Khi đã có, bản Nháp của ngôn ngữ khác lưu được mà thiếu chữ của dòng đó.
  - seo nêu giới hạn độ dài và hướng dẫn nhập ở mục SEO.
- Tour mới ở trạng thái Ẩn. Admin không xóa tour: bạn Ẩn tour thay cho xóa, như tuyến, để URL đã lập chỉ mục không mất bản ghi.
- Địa điểm đang là thành phố xuất phát hay một dòng lịch trình của tour thì không xóa được, như AC37 của PCAR-52 với tuyến.
- **Sidebar:** nhóm Nội dung có thêm mục "Tour trong ngày" và mục "Thuê theo giờ"; ux đặt vị trí của chúng ở `design.md`.
- Admin không có nút dịch tự động: bạn dịch bằng AI bên ngoài rồi dán vào, như PCAR-52.

Tiêu chí:

- AC14: Given bạn đã đăng nhập admin, When mở mục "Tour trong ngày" của sidebar, ở desktop 1440 px và ở điện thoại 390 px, Then mỗi tour một dòng, theo thứ tự trên web, với tên tour, thành phố xuất phát, giá 4 chỗ, giá 7 chỗ, trạng thái Hiện hay Ẩn, và các ngôn ngữ Đã đăng. When đổi thứ tự hai tour và lưu, Then trong 30 giây danh sách tour và cột "Popular day trips" của web theo thứ tự mới.
- AC15: Given trang thêm tour, When nhập đủ các trường bắt buộc, với lịch trình có một dòng Địa điểm và một dòng chữ tự do, và bản `en` Đã đăng, rồi lưu, Then admin hiện "Đã lưu lúc <giờ>", và tour mới ở trạng thái Ẩn. Sau đó:
  - When chuyển nó sang Hiện và lưu, Then trong 30 giây `/en/day-trips/<slug>` hiện trang của tour, và tour có trong danh sách và footer;
  - When đổi giá 7 chỗ và lưu, Then trong 30 giây thẻ tour, khối giá và giá "từ" hiện giá mới, không build lại hay deploy;
  - When chuyển lại Ẩn và lưu, Then trong 30 giây trang tour trả 404 ở mọi ngôn ngữ, và tour không còn trong danh sách, footer hay sitemap. Chuyển lại Hiện thì mọi thứ trở lại, với cùng URL.
- AC16: Given trang thêm hay sửa tour, When lưu với một trong các lỗi sau, Then ô sai báo lỗi bằng ngôn ngữ của admin, và không gì được lưu:
  - thiếu thành phố xuất phát hay thời lượng, hay thời lượng ngoài 1 tới 1.440 phút;
  - giá không phải số nguyên từ 1.000 tới 100.000.000 ₫, hay tour Hiện mà không có giá nào;
  - dòng lịch trình loại Địa điểm mà chưa chọn địa điểm, dòng loại chữ tự do mà không ngôn ngữ nào có chữ, kể cả các bản Nháp, hay giờ không đúng dạng HH:MM;
  - slug có ký tự khác chữ thường không dấu, số và gạch ngang, hay trùng slug của một tour khác ở cùng ngôn ngữ;
  - bản Đã đăng thiếu slug, tên tour, title, meta description, hay chữ của một dòng tự do;
  - ảnh bị từ chối theo luật ảnh của AC41 của PCAR-52.

  Given bản Đã đăng để trống đoạn giới thiệu, giá gồm và giá không gồm, và tour Hiện chưa có ảnh bìa, When lưu, Then admin lưu được, không ô nào báo lỗi. Given dòng chữ tự do có chữ ở bản `en` Đã đăng, và bản `vi` Nháp để trống chữ của dòng đó, When lưu, Then admin lưu được; When chuyển bản `vi` sang Đã đăng và lưu, Then ô chữ của dòng đó ở bản `vi` báo lỗi.
- AC17: Given một Địa điểm là thành phố xuất phát hay một dòng lịch trình của một tour, When bấm xóa nó ở trang Địa điểm, Then admin không xóa, và nêu tên các tour cùng các tuyến đang dùng nó. When bạn sửa tên địa điểm đó và lưu, Then trong 30 giây trang tour hiện tên mới.
- AC18: Given yêu cầu ghi tour hay gói thuê theo giờ gửi tới api, When api nhận, Then:
  - không có token đăng nhập của admin: trả 401, và không gì đổi;
  - token hợp lệ mà thiếu quyền: trả 403, và không gì đổi;

  như AC44 của PCAR-52.

### Story: Thuê theo giờ trong admin

Là chủ nhà xe, tôi muốn sửa các gói và giá thuê theo giờ trên admin, để web đổi theo mà không cần dev. Màn hình: trang Thuê theo giờ (ux đặt mã trong vùng TRIP).

Quyết định:

- Một trang có bảng các gói: thêm, sửa, xóa và đổi thứ tự gói, rồi một nút Lưu cho cả bảng. Gói không có trang riêng hay URL, nên xóa được.
- **Mỗi gói** có:
  - số giờ, từ 1 tới 24, và giới hạn km, từ 1 tới 1.000;
  - với mỗi loại xe: giá trọn gói, giá mỗi giờ vượt và giá mỗi km vượt. Mỗi giá là số nguyên từ 1.000 tới 100.000.000 ₫, và để trống được;
  - ít nhất một giá trọn gói. Giá vượt của một loại xe chỉ có khi loại xe đó có giá trọn gói.

Tiêu chí:

- AC19: Given bạn đã đăng nhập admin, When mở "Thuê theo giờ", thêm gói 4 giờ, 50 km, với giá 4 chỗ và 7 chỗ, rồi lưu, Then admin hiện "Đã lưu lúc <giờ>", và trong 30 giây trang thuê theo giờ của web hiện gói đó ở 6 ngôn ngữ. When đổi thứ tự hay xóa một gói rồi lưu, Then trong 30 giây web theo đó. When lưu với một trong các lỗi sau, Then ô sai báo lỗi bằng ngôn ngữ của admin, và không gì được lưu:
  - số giờ hay giới hạn km ngoài khoảng;
  - một giá không phải số nguyên từ 1.000 tới 100.000.000 ₫;
  - gói không có giá trọn gói nào;
  - giá vượt của một loại xe không có giá trọn gói.

### Dữ liệu thử

Phần này để QA kiểm mọi tiêu chí trên Development, trước khi bạn nhập dữ liệu thật.

Quyết định:

- Chỉ chạy trên Development, bằng seed như NFR21 của PCAR-52. Staging và Production không có tour hay gói nào cho tới khi bạn nhập.
- Ảnh thử là ảnh giữ chỗ tự tạo, như PCAR-52; không dùng ảnh của hue-car-tours hay ảnh có bản quyền của ai. Chữ của 6 ngôn ngữ dịch bằng AI.
- Giá của 5 tour Huế lấy từ `scripts/content/seed-tours.ts` của hue-car-tours, commit ngày 2026-10-07. Giá trên huecartours.com có thể đã đổi sau đó trong CMS của nó; bạn sửa trên admin của Development nếu cần. Giá của tour Đà Nẵng, Hội An và của các gói theo giờ là giá tạm, số tròn, để bạn sửa sau.
- Lịch trình của mỗi tour theo mẫu: "08:00 · Đón tại khách sạn" (chữ tự do), các Địa điểm của bảng dưới, "Ăn trưa" (chữ tự do) với tour cả ngày, rồi giờ về khách sạn (chữ tự do). Các Địa điểm mới đi vào danh mục Địa điểm; một số có ảnh thử, một số không.
- Tour xếp trên web theo thứ tự của bảng dưới.
- **Tên tour** (Q8 của seo; bạn đồng ý ngày 2026-12-19): theo bảng "Ví dụ" của USR-TRIP02 ở mục SEO. Hai tour DMZ và Khe Sanh dùng tên mới, "Tour DMZ từ Huế" và "Tour căn cứ Khe Sanh từ Huế", không dùng tên của hue-car-tours, vì tên tour là H1 và là chữ link ở footer, và khách tìm "DMZ tour from Hue". Ba tour Huế City Tour giữ tên như AC6. Tên thật do bạn đặt ở admin khi nhập.

| Tour | Xuất phát | Địa điểm của lịch trình | Giá 4 chỗ | Giá 7 chỗ | Ghi chú |
|---|---|---|---|---|---|
| Huế City Tour – 3 điểm | Huế | Đại Nội, chùa Thiên Mụ, lăng Khải Định | 700.000 ₫ | 800.000 ₫ | |
| Huế City Tour – 4 điểm | Huế | thêm lăng Tự Đức | 850.000 ₫ | 950.000 ₫ | |
| Huế City Tour – 5 điểm | Huế | thêm lăng Minh Mạng | 1.000.000 ₫ | 1.100.000 ₫ | |
| Tour DMZ từ Huế (en: DMZ Tour from Hue) | Huế | cầu Hiền Lương, địa đạo Vịnh Mốc | 1.750.000 ₫ | 1.950.000 ₫ | tên trên hue-car-tours: Huế – DMZ – Huế |
| Tour căn cứ Khe Sanh từ Huế (en: Khe Sanh Combat Base Tour from Hue) | Huế | cầu Hiền Lương, địa đạo Vịnh Mốc, căn cứ Khe Sanh | 2.150.000 ₫ | 2.350.000 ₫ | tên trên hue-car-tours: Huế – Khe Sanh – Huế |
| Thánh địa Mỹ Sơn | Hội An | thánh địa Mỹ Sơn | 1.000.000 ₫ | 1.200.000 ₫ | bản `vi` là Nháp |
| Bà Nà Hills | Đà Nẵng | Bà Nà Hills | 1.000.000 ₫ | 1.200.000 ₫ | Ẩn |
| Ngũ Hành Sơn | Đà Nẵng | Ngũ Hành Sơn (đã có) | 600.000 ₫ | không có | |

Gói thuê theo giờ thử (Q2):

| Gói | Giá 4 chỗ | Giá 7 chỗ | Vượt giờ, 4 chỗ / 7 chỗ | Vượt km, 4 chỗ / 7 chỗ |
|---|---|---|---|---|
| 4 giờ, 50 km | 800.000 ₫ | 1.000.000 ₫ | 150.000 ₫ / 200.000 ₫ mỗi giờ | 8.000 ₫ / 10.000 ₫ mỗi km |
| 8 giờ, 100 km | 1.300.000 ₫ | không có | không có | không có |

Tiêu chí:

- AC20: Given Development, When mở web và admin, Then có dữ liệu thử của hai bảng trên, Đã đăng ở 6 ngôn ngữ trừ chỗ bảng ghi khác, đủ để kiểm mọi tiêu chí của Epic: dòng lịch trình là Địa điểm có ảnh, Địa điểm chưa có ảnh và chữ tự do; tour chỉ có giá 4 chỗ; tour Ẩn; tour chưa có bản `vi` Đã đăng; thành phố có hơn 3 tour khác cùng xuất phát (Huế) và tour không có tour hiện nào khác cùng thành phố (AC21); và hai gói thuê theo giờ. Tên tour theo quyết định "Tên tour" ở trên: trang tour DMZ có H1 "DMZ Tour from Hue" ở `/en` và "Tour DMZ từ Huế" ở `/vi`, trang tour Khe Sanh có H1 "Khe Sanh Combat Base Tour from Hue" ở `/en` và "Tour căn cứ Khe Sanh từ Huế" ở `/vi`. Staging và Production không có tour hay gói nào.

### Non-functional requirements

Phần của sa, áp cho mọi item của Epic. Mã NFR1, NFR2… là của Epic này. Mục này chỉ ghi điều khác hay điều thêm so với PCAR-52; NFR của PCAR-8 và của PCAR-52 vẫn áp cho mọi item, và ghi rõ "của PCAR-8" hay "của PCAR-52" khi được nhắc. Check chặn trong CI vẫn là AC39–AC41 của PCAR-8, với trang tour mới của AC10. Plan nói cách làm ở cổng ②.

#### Performance

- NFR1. **Trang không chờ api** (NFR1 của PCAR-52).
  - Danh sách tour, trang tour, trang thuê theo giờ, sitemap, và phần tour của mọi trang (cột "Popular day trips" của footer, link tới trang thuê theo giờ) đọc dữ liệu qua hàm `'use cache'` có tag, như tuyến. HTML ra khỏi server trong ≤ 200 ms ở p95, đo tại container. Cache tự hết sau 15 phút làm lưới đỡ.
  - Footer của mọi trang đọc cùng danh sách tour đã cache của ngôn ngữ trang mà danh sách tour dùng, nên không trang nào gọi api thêm cho footer.
  - Trang tour lấy đủ dữ liệu của nó trong một lần gọi api, như trang tuyến: tour, giá, lịch trình cùng tên, mô tả ngắn và ảnh của các Địa điểm, tên tiếng Anh cho dòng tóm tắt, và slug của các ngôn ngữ khác.
  - **Khối "More day trips from {city}"** của trang tour (AC21) đọc cùng danh sách tour đã cache của ngôn ngữ trang mà footer đọc, rồi lọc trong bộ nhớ, như khối "More routes from…" của trang tuyến. Khối không thêm lần gọi api nào, và api của một tour không trả các tour khác.
    - Khối so tour đang xem và thành phố xuất phát bằng id, không bằng tên hay slug, vì slug của URL có thể là slug cũ.
    - Link của thẻ dùng slug đang dùng mà danh sách trả, nên không đi qua 308.
  - Mục "Day trips" của menu, cột "Popular day trips", và khối "More day trips from {city}" cùng hàng thẻ vuốt ngang của nó là HTML và CSS của server. Vì vậy không trang nào thêm JS, và các trang đo đã có giữ mọi ngưỡng.
- NFR2. **Web đổi trong 30 giây** (AC2, AC9, AC14, AC15, AC17, AC19, AC21; NFR2 của PCAR-52).
  - Mỗi API ghi của tour, thứ tự tour và gói thuê theo giờ, sau khi transaction commit, nhờ web làm mới như API ghi của tuyến.
  - Lưu một Địa điểm hay tỷ giá cũng làm mới mọi trang có tour hay gói: trang tour hiện tên, mô tả và ảnh của địa điểm (AC17), và mọi giá USD của tour và gói tính theo tỷ giá mới.
  - **Khối "More day trips from {city}"** (AC21) đổi trong 30 giây ở mọi trang tour, khi bạn lưu:
    - một tour: tên, slug, giá, ảnh bìa, thời lượng, trạng thái Hiện hay Ẩn, bản dịch, hay thành phố xuất phát. Đổi thành phố xuất phát thì tour rời khối của các tour ở thành phố cũ, và vào khối của các tour ở thành phố mới;
    - thứ tự tour;
    - một Địa điểm: tên thành phố trong H2 và trên thẻ;
    - tỷ giá: USD của thẻ.

    Lần làm mới chạm cả danh sách tour, không chỉ trang của tour vừa lưu: lưu tour B thì thẻ của B ở trang của tour A đổi theo.
  - Plan chọn dùng lại tag `routes` hay thêm tag. Tag mới thì có trong danh sách cho phép của cả api và web (NFR12 của PCAR-8), và api gửi nó trong một lần gọi riêng, không chung với `routes`, cả lúc khởi động: webhook của web trả 400 cho cả request khi có một tag lạ, nên một bản web cũ, như sau rollback, vẫn làm mới tuyến.
  - API ghi trả lời trong ≤ 1 giây ở p95, không tính xử lý ảnh của NFR7 của PCAR-52.
- NFR3. **Khi api lỗi** (quyết định "Khi api lỗi"; NFR3 của PCAR-52).
  - Web giữ bản tốt cuối cùng của danh sách tour mỗi ngôn ngữ, của từng trang tour và của các gói thuê theo giờ, như tuyến. Bản đó không hết hạn vì lỗi, và web hỏi lại api sau ≤ 60 giây. Bộ nhớ giữ tối đa 2.000 trang tour, như trang tuyến.
  - Chưa lấy được bản nào, như ngay sau khi deploy web mà api đang tắt: danh sách tour, trang tour, trang thuê theo giờ và sitemap trả 500 có `noindex`, như danh sách tuyến.
    - Trang thuê theo giờ không hiện trạng thái "chưa có gói" (USR-TRIP03.13) với mã 200 trong trường hợp này. Trạng thái đó có `noindex`, nên Google bỏ trang khỏi chỉ mục, còn một lỗi server ngắn thì Google giữ trang. Đây là chỗ USR-TRIP03.7 của `design.md` để sa chốt.
  - Các trang khác vẫn trả 200, như AC25 của PCAR-8. Footer không có cột "Popular day trips" khi chưa có bản nào của danh sách tour. Danh sách tour không có link tới trang thuê theo giờ khi chưa có bản nào của các gói. Mục "Day trips" của menu luôn có, vì nó là link cố định (AC3).
  - **Khối "More day trips from {city}"** theo danh sách tour, không theo dữ liệu riêng của trang tour, như khối "More routes from…" của trang tuyến:
    - trang tour có dữ liệu của nó mà chưa có bản nào của danh sách tour thì vẫn trả 200, không có khối, kể cả H2, như cột footer;
    - api lỗi mà web đã có bản tốt cuối cùng của danh sách thì khối dùng bản đó.
- NFR4. **Hai form WhatsApp không làm chậm trang** (AC6, AC10, AC12).
  - Trang là HTML của server; chỉ form là client component. Không thêm thư viện. JS mà form thêm vào trang ≤ 10 KB sau nén, như thanh nhắn tin (NFR4 của PCAR-52). Hai form dùng chung code dựng tin, ô Ngày, ô Số khách và ô Loại xe, và dùng lại các hàm của `features/message-bar/model`.
  - Client chỉ nhận chuỗi của tin ở ngôn ngữ trang, cộng chuỗi của dòng tóm tắt tiếng Anh, không nhận đủ 6 ngôn ngữ.
  - Tên tour, `{tourEn}`, các gói và các loại xe có giá của từng gói đi cùng HTML. Trình duyệt không gọi api hay web nào để dựng tin.
  - Ảnh bìa vẫn là LCP của trang tour. CLS vẫn 0: dòng lỗi của ô Ngày chỉ hiện sau khi bấm.
- NFR5. **Ảnh trên web** (AC1, AC4, AC5, AC21; NFR5 của PCAR-52).
  - Mỗi trang chỉ một ảnh có `fetchpriority="high"`: ảnh bìa của trang tour, hay ảnh của thẻ đầu ở danh sách tour.
  - Ảnh của các dòng lịch trình lazy, với `sizes` theo cỡ hiện của chúng (96 px, và 72 px dưới 600 px), nên trình duyệt chỉ tải bản nhỏ.
  - Ảnh của các thẻ trong khối "More day trips from {city}" lazy, không có `fetchpriority`, kể cả thẻ đầu. `sizes` theo cỡ thẻ, như khối "More routes from…" của trang tuyến: 384 px từ 1.200 px, 33vw từ 900 px, 78vw dưới 900 px.
  - Ảnh LCP ≤ 120 KB ở bản mà Lighthouse mobile tải, như trang tuyến. Trang thuê theo giờ không có ảnh.
- NFR6. **Số lượng.**
  - Danh sách tour không phân trang vẫn đạt mọi ngưỡng với 60 tour, như danh sách tuyến (NFR6 của PCAR-52). Quá số đó, một Epic sau thêm phân trang.
  - Xe chạy dọc lịch trình là CSS thuần, chỉ animate `transform`, và đứng yên khi máy giảm chuyển động (NFR7 của PCAR-8).
- NFR7. **Đo trong CI** (AC10; NFR8 của PCAR-52).
  - Stub api có một tour đủ các khối: hai giá, đoạn giới thiệu, giá gồm và không gồm, và lịch trình có dòng Địa điểm có ảnh, dòng Địa điểm chưa có ảnh và dòng chữ tự do. Stub đã có số WhatsApp, nên trang được đo cùng form.
  - Ảnh bìa của tour đó là ảnh tự tạo, có độ chi tiết như ảnh chụp, như ảnh bìa của tuyến được đo. Không dùng ảnh có bản quyền.
  - **Danh sách tour của stub** (AC21), như danh sách tuyến của stub:
    - ở `/en`, danh sách có tour đó và 3 tour khác cùng thành phố xuất phát. Nhờ vậy trang tour được đo với khối "More day trips from {city}" đủ 3 thẻ, và các trang `/en` khác được đo với cột "Popular day trips";
    - thẻ của 3 tour đó dùng lại ảnh thử đã có của stub;
    - các ngôn ngữ khác nhận danh sách trống.
  - Ngưỡng LCP của `/en/day-trips/<slug>` là ≤ 4 s ở mobile (cảnh báo khi trên 3,5 s) và ≤ 1 s ở desktop, trên trung vị của 3 lần đo, trong `PAGE_THRESHOLDS` của `apps/web/scripts/perf/lighthouse-config.cjs`, như trang tuyến. Mọi ngưỡng khác của AC39 của PCAR-8 áp cho trang tour như mọi trang, kể cả Performance 100 ở desktop.

#### Security

- NFR8. **API đọc công khai** (NFR9 của PCAR-52).
  - `GET` dưới `/api/v1/`, không cần token. Tour: một ngôn ngữ mỗi lần. Gói: không theo ngôn ngữ, vì gói không có bản dịch.
  - Chỉ trả tour Hiện có ít nhất một giá, và bản dịch Đã đăng; chữ của các dòng lịch trình tự do cũng chỉ của bản Đã đăng. Danh sách slug của các ngôn ngữ khác chỉ có bản Đã đăng.
  - **Tên tiếng Anh của dòng tóm tắt** (`{tourEn}`) chỉ lấy từ bản `en` Đã đăng; không có bản đó thì api không trả tên tiếng Anh, và web dùng tên ở ngôn ngữ trang. Tên của bản `en` Nháp không rời api theo đường nào, kể cả qua trang `/vi`.
  - Không trả trường của admin: trạng thái Nháp, tour Ẩn, `version`, `updated_by`.
  - Slug và mã ngôn ngữ được kiểm định dạng trước khi truy vấn; ngôn ngữ phải có trong `app.locales`.
- NFR9. **API ghi của admin** (AC18; NFR10 của PCAR-52).
  - Dưới `/api/v1/admin/`, token như ADR-0001. Hai quyền mới, một cho tour và thứ tự tour, một cho gói thuê theo giờ, thêm bằng migration và gán cho vai trò `ADMIN`. Matcher của chúng đứng trước `/api/**`. Thiếu token là 401, thiếu quyền là 403, đều trả problem+json, và không gì đổi. Ảnh bìa tải lên qua API ảnh đã có, với quyền tải ảnh đã có. Plan đặt tên quyền.
  - api kiểm mọi trường ở biên theo đúng luật của AC16 và AC19, dù admin đã kiểm, kể cả hai luật của dòng chữ tự do: có chữ ở ít nhất một ngôn ngữ, và có chữ ở mọi bản Đã đăng.
  - Mỗi trường có giới hạn cứng. Admin đặt `maxlength` theo đó, nên bạn không gặp lỗi này khi nhập bình thường:

    | Trường | Tối đa |
    |---|---|
    | Slug | 100 ký tự |
    | Tên tour, title | 120 ký tự |
    | Meta description | 320 ký tự |
    | Đoạn giới thiệu | 5.000 ký tự |
    | Giá gồm, giá không gồm | 30 dòng mỗi danh sách, 200 ký tự mỗi dòng |
    | Chữ của một dòng lịch trình tự do | 120 ký tự mỗi ngôn ngữ (đề xuất của ADM-TRIP02.24) |
    | Dòng lịch trình | 20 mỗi tour |
    | Gói thuê theo giờ | 30 gói |

    Khi đã có 30 gói, nút "Thêm gói" của ADM-TRIP03.5 khóa, kèm chữ "Đã đủ 30 gói", như "Đã đủ 20 dòng" của lịch trình (ADM-TRIP02.13). Số này cao hơn nhiều số gói thật, và giữ mỗi lần lưu cả bảng trong một cỡ có hạn.
  - DB giữ lớp chặn thứ hai bằng CHECK: định dạng slug; khoảng của giá, thời lượng, số giờ và km; vị trí của dòng lịch trình từ 1 tới 20; mỗi dòng lịch trình có đúng một trong hai, một Địa điểm hay chữ tự do. Giá vượt nằm cùng dòng với giá trọn gói của cùng loại xe, và giá trọn gói `NOT NULL`, nên DB không giữ được giá vượt nào mà không có giá trọn gói.
  - **Lưu đè** (NFR10 của PCAR-52):
    - tour có `version`. Tour đã được lưu ở tab khác từ lúc bạn mở form thì api trả 409 và không ghi gì; admin báo "Tour này đã được sửa ở nơi khác. Tải lại trang rồi sửa lại.";
    - bảng gói lưu cả bảng một lần, nên cả bảng có một `version`. Bảng đã được lưu ở tab khác thì api trả 409, và không gói nào đổi; admin báo "Các gói đã được sửa ở nơi khác. Tải lại trang rồi sửa lại." Nhờ vậy một lần lưu không xóa mất gói vừa thêm ở tab khác;
    - đổi thứ tự tour như đổi thứ tự tuyến: tập tour gửi lên khác tập trong DB, như khi một tour vừa được thêm ở tab khác, thì api trả 409.
- NFR10. **Nội dung là chữ thuần** (NFR11 của PCAR-52): tên tour, đoạn giới thiệu, giá gồm và không gồm, và chữ của các dòng lịch trình hiện qua React như chữ thuần, không HTML hay Markdown, không `dangerouslySetInnerHTML`. JSON-LD của trang tour thoát ký tự `<`.
- NFR11. **Link WhatsApp của hai form** (AC6, AC7, AC12; NFR12 của PCAR-52).
  - Số lấy từ kênh WhatsApp của cấu hình, đã có CHECK E.164. Link là `https://wa.me/<số>?text=<tin>`, với tin qua `encodeURIComponent`. Tab mới mở bằng `window.open` với `noopener,noreferrer`, gọi ngay trong lần bấm, để trình duyệt không chặn nó.
  - Form không có ô chữ tự do: mọi giá trị là lựa chọn (ngày, số khách từ 1 tới 20, loại xe, gói) hay dữ liệu của api (tên tour tối đa 120 ký tự). Link dài nhất, với tên tour CJK ở hai ngôn ngữ, vì vậy dưới 8 KB.
  - **Form không bao giờ gửi tới server.** Form không có `action` tới web hay api. Trước khi JS tải, nút "Message on WhatsApp" là link tới `https://wa.me/<số>`, không có tin và không gửi sự kiện, như nút của thanh nhắn tin (NFR23 của PCAR-52). Nhờ vậy ngày và số khách không vào URL của trang hay log của server.
  - Lựa chọn của khách không rời trình duyệt theo đường nào khác: không tới web, api, log, GA4 hay Google Ads (NFR20 của PCAR-8). `generate_lead` chỉ mang `lead_source` và `lead_location`. Plan đặt tên `lead_location` của hai form, và của các nút liên hệ mới của USR-TRIP01, USR-TRIP02 và USR-TRIP03.
- NFR12. **Ảnh bìa của tour** (AC16; NFR13, NFR14 và NFR19 của PCAR-52): tải lên, kiểm, chuẩn hóa, lưu trên S3 và phục vụ qua đường dẫn ảnh của web như ảnh bìa của tuyến. Epic không thêm loại ảnh, giới hạn, bucket, biến môi trường hay nguồn nào của CSP.

#### Data and retention

- NFR13. **Lược đồ** (ADR-0005; NFR15 của PCAR-52). Plan chốt lược đồ.
  - Gồm: bảng gốc và bảng bản dịch của tour; giá của tour theo mã loại xe; dòng lịch trình có thứ tự, và chữ của dòng tự do theo ngôn ngữ; bảng chuyển hướng slug của tour; gói thuê theo giờ có thứ tự; giá của gói theo mã loại xe, mỗi dòng có giá trọn gói, giá mỗi giờ vượt và giá mỗi km vượt; và `version` của bảng gói (NFR9).
  - Giá theo mã loại xe của `app.vehicle_types`, như tuyến, để Epic 7 thêm loại xe mà không đổi hay xóa cột có sẵn.
  - Tiền là số nguyên đồng, thời lượng là số phút. Giờ của dòng lịch trình là giờ treo tường ở Việt Nam, không có múi giờ, và không bị đổi ở api, web hay admin.
  - Thành phố xuất phát và Địa điểm của dòng lịch trình trỏ tới `app.places` bằng khóa ngoại `ON DELETE RESTRICT`, lớp chặn thứ hai của AC17. Ảnh bìa trỏ tới `app.images` bằng khóa ngoại `ON DELETE RESTRICT`, như `routes.cover_image_id`, nên việc dọn ảnh không xóa được ảnh bìa đang dùng.
  - Slug của tour duy nhất trong các tour cùng ngôn ngữ, tính cả slug cũ của tour (NFR18 của PCAR-52). Tour và tuyến nằm dưới hai đường dẫn khác nhau, nên một tour và một tuyến có thể cùng slug.
- NFR14. **Migration chỉ thêm** (NFR16 của PCAR-52). Flyway từ V23: tạo bảng, thêm quyền; không đổi hay xóa bảng, cột, CHECK hay dòng nào có sẵn. Epic không bỏ gì, nên không có bước contract nào cho release sau. Bản trước vẫn chạy trên lược đồ mới trong lúc deployer chuyển bản, và sau một lần rollback:
  - các bảng mới nằm yên, và web cũ không có trang tour;
  - api cũ không biết tour. Xóa một Địa điểm mà chỉ tour dùng bị khóa ngoại chặn, và transaction rollback, nên không gì mất. Nhưng api cũ chỉ biết khóa ngoại của tuyến, nên nó trả 409 `DATA_INTEGRITY_VIOLATION` chung, không phải `PLACE_IN_USE`, và admin báo lỗi chung "Chưa xóa được địa điểm", không nói địa điểm đang được dùng. Địa điểm mà một tuyến dùng vẫn được báo là đang được dùng, với các tuyến;
  - việc dọn ảnh của bản cũ không xóa ảnh bìa của tour: ảnh đó đã gắn, chưa thôi dùng, và khóa ngoại chặn xóa dòng của nó.

  Không tour, gói hay giá nào nằm trong migration (Boundaries).
- NFR15. **Một lần lưu là một transaction** (AC15, AC16, AC19; NFR17 của PCAR-52).
  - Tour, 6 bản dịch, giá, lịch trình cùng chữ của nó, và ảnh bìa đã chọn lưu cùng lúc; lỗi thì không gì đổi. Đổi slug của một bản Đã đăng thì slug cũ vào bảng chuyển hướng trong cùng transaction.
  - Bảng gói lưu cả bảng trong một transaction: gói thêm, gói sửa, gói xóa và thứ tự mới cùng có hay cùng không.
  - Ảnh bìa mới được gắn, và ảnh cũ thôi dùng, trong transaction đó; S3 nằm ngoài transaction như NFR17 của PCAR-52.
- NFR16. **Thời hạn lưu giữ** (NFR18 và NFR20 của PCAR-52).
  - Tour không bị xóa: bạn Ẩn tour thay cho xóa. Bản dịch Nháp được giữ.
  - Slug cũ giữ vô thời hạn, và chuyển 308 một bước tới slug đang dùng. Tour Ẩn hay bản Nháp: slug cũ của nó trả 404, như slug đang dùng.
  - Gói thuê theo giờ không có URL, nên xóa là mất hẳn khỏi DB khi lưu. Dòng lịch trình bỏ đi khi lưu thì mất cùng chữ của nó ở mọi ngôn ngữ. Không có lịch sử giá: bản sao lưu DB 30 ngày của Production (NFR23 của PCAR-8) là đường lấy lại duy nhất.
  - Ảnh bìa của tour theo việc dọn của NFR20 của PCAR-52. Test của việc dọn có ảnh bìa của tour: không bị xóa khi còn gắn, và bị dọn sau 30 ngày khi bị thay. Lần thử khôi phục của NFR19 của PCAR-52 kiểm cả ảnh mà tour trỏ tới.
  - Mọi dòng có `updated_at` và `updated_by`. Log của api ghi tài khoản, hành động và id của bản ghi, không ghi chữ nội dung (NFR22 của PCAR-8).
  - Không có dữ liệu cá nhân của khách: hai form không gửi gì tới server (NFR11).
- NFR17. **Dữ liệu thử** (AC20; NFR21 của PCAR-52).
  - Chỉ chạy trên Development, qua location `db/seed/dev` của Flyway. Staging và Production không có tour, gói, hay địa điểm nào của seed này.
  - Id cố định và `ON CONFLICT DO NOTHING`, như seed của tuyến, nên seed chạy lại được mà không tạo dòng trùng. Seed của tour dùng địa điểm của seed tuyến, như Huế và Ngũ Hành Sơn, nên tên file của nó xếp sau `R__seed_dev_routes.sql`: Flyway chạy migration lặp lại theo thứ tự tên.
  - Ảnh thử tự tạo, mỗi ảnh ≤ 50 KB, với key cố định, như ảnh thử của PCAR-52.
  - Giá của 5 tour Huế là giá đang đăng của hue-car-tours, theo mục Dữ liệu thử; các giá khác là số tròn. Không giá nào của Lantern Drivers.
- NFR18. **Tiền và ngày** (NFR22 của PCAR-52).
  - **USD tròn tới đô** theo công thức của NFR22 của PCAR-52, cho mọi giá trừ giá mỗi km vượt.
  - **USD của giá mỗi km vượt** (quyết định Giá). Số cent tính bằng số nguyên, làm tròn nửa lên: `floor((200 × vnd + tỷ giá) / (2 × tỷ giá))`.
    - Dưới 1.000 cent, tức dưới 10 đô: hiện với đúng hai chữ số thập phân. Từ 1.000 cent: tròn tới đô theo công thức của NFR22 của PCAR-52. Kết quả 0 cent thì web không hiện USD cho giá đó.
    - Với tỷ giá 26.000: 8.000 VND cho `~$0.31`, 10.000 VND cho `~$0.38`, 259.000 VND cho `~$9.96`, và 260.000 VND cho `~$10`. Web và test dùng cùng bộ ví dụ. Số viết theo quy ước của ngôn ngữ trang, như `~$0,31` ở `/vi`.
    - 200 × 100.000.000 vượt giới hạn của số nguyên 32 bit, nên phép tính dùng `number` của JS, chính xác tới 2^53, hay số nguyên 64 bit; không dùng số thực hay số nguyên 32 bit.
  - **Ngày của form** là ngày lịch ở Việt Nam (AC7).
    - Giá trị `YYYY-MM-DD` của ô Ngày vào tin đúng như khách chọn. Web viết ngày đó mà không đổi qua múi giờ của máy khách, nên ngày không lệch một ngày ở máy có múi giờ khác.
    - "Đã qua" là trước hôm nay theo `Asia/Ho_Chi_Minh`, tính lúc bấm, không lúc tải trang, nên trang để mở qua đêm vẫn kiểm đúng. `min` của ô đặt lúc hydrate, vì HTML nằm trong cache.
    - Test chạy với đồng hồ cố định gần nửa đêm ở Việt Nam, và máy ở múi giờ khác, như `America/Los_Angeles` và `Asia/Seoul` (`timezoneId` của Playwright).

#### Compatibility and accessibility

- NFR19. **Trình duyệt** (NFR23 của PCAR-52).
  - `input type="date"`, `select` và radio gốc có ở mọi trình duyệt trong danh sách. Ô Ngày hiện ngày theo cách của trình duyệt; tin luôn viết ngày theo ngôn ngữ trang (NFR18).
  - **Trước khi JS tải, hay khi JS lỗi:** danh sách tour, trang tour và trang thuê theo giờ đọc được đủ, vì là HTML của server; nút "Message on WhatsApp" như NFR11.
  - Xe chạy theo cuộn dọc lịch trình chỉ có ở trình duyệt hỗ trợ `animation-timeline: view()`, qua `@supports`; nơi khác xe đứng yên.
- NFR20. **Accessibility:** web và admin đạt WCAG 2.2 mức AA như NFR25 của PCAR-8, và axe không báo lỗi (AC13).
  - Lỗi của ô Ngày được đọc ngay, và focus về ô đó. Khi đổi gói, một vùng `role="status"` báo ô Loại xe đã đổi (USR-TRIP03.15).
  - Dòng lịch trình và gói đổi thứ tự bằng nút Lên, Xuống theo mẫu của ADM-ROUT02, không kéo thả; sau mỗi lần bấm, focus ở lại nút của dòng vừa chuyển.

## Tech Stack

Không thêm thư viện hay hạ tầng. Giữ nền như README và Tech Stack của SPEC PCAR-52: web Next.js 16.4.6 với next-intl 4.13.0, admin React 19.2.7 với Vite 8.3.8 và i18next 26.3.4, api Spring Boot 4.0.10 với Java 21 và Postgres 17, ảnh trên AWS S3 qua api và `next/image` của web, E2E Playwright 1.61.1 với `@axe-core/playwright` 4.12.1. Ô Ngày của hai form là `input type="date"` của trình duyệt, như ô Thời gian đón của thanh nhắn tin. Thư viện nào cần thêm thì vào New Libraries của plan, ở bản chính xác, để bạn duyệt ở cổng ②.

Epic này dùng thêm, không cài gì:

| Phần | Chọn | Phiên bản | Lý do |
|---|---|---|---|
| Hai form WhatsApp của web | `input type="date"`, `select` và radio gốc; `Intl.DateTimeFormat` với `timeZone: 'Asia/Ho_Chi_Minh'` cho hôm nay ở Việt Nam; số, tiền và ngày qua formatter của next-intl; hàm dựng tin của `features/message-bar/model` | Có sẵn trong trình duyệt và next-intl 4.13.0 | Không thêm JS ngoài ≤ 10 KB của form (NFR4), và ngày không lệch theo múi giờ của máy (NFR18) |
| USD hai chữ số thập phân | Số nguyên trong `number` của JS | Có sẵn | Không dùng số thực cho tiền (NFR18) |
| Widget của admin | `select` gốc, nút Lên và Xuống, tab 6 ngôn ngữ và ô tải ảnh của `features/routes` | Có sẵn trong admin | Không có kéo thả hay combobox (NFR20) |
| Ảnh bìa của tour | API ảnh, S3 và đường dẫn ảnh của web từ PCAR-52, với TwelveMonkeys `imageio-jpeg` và AWS SDK for Java v2 đã có | 3.15.3; 2.59.11 | Không thêm loại ảnh, bucket hay khóa (NFR12) |
| Làm mới web | `WebRevalidationClient` của api và webhook `/api/revalidate` của web, thêm tag nếu plan chọn | Có sẵn | NFR2 |
| Lược đồ | Postgres 17, Flyway từ V23 | Có sẵn | NFR13, NFR14 |

## Commands

Không đổi so với README. Danh sách trang đo ở `apps/web/scripts/perf/lighthouse-config.cjs` và dữ liệu của stub api ở `apps/web/scripts/perf/stub-api.mjs` thêm trang tour (AC10). Ở máy, đo bằng `node .ai-orchestrator/scripts/run.mjs web perf:lighthouse`.

## Project Structure

- `docs/specs/PCAR-104/`: `spec.md`; `design.md` (ux); `plan.md` (sa).
- `docs/design-system/screens.md`: mã các màn hình mới trong vùng TRIP (ux).
- **web:**
  - `apps/web/src/app/[locale]/day-trips/` và `apps/web/src/app/[locale]/hourly-car-hire/`, theo đường dẫn mà seo chốt (Q3);
  - `apps/web/src/features/`: thẻ tour, lịch trình, bảng giá theo giờ và hai form WhatsApp, dùng lại các khối của `features/routes` và các hàm của `features/message-bar/model`;
  - `apps/web/messages/{en,vi,ko,zh,ja,fr}.json`: chuỗi 6 ngôn ngữ, gồm mẫu của hai tin;
  - `apps/web/e2e/`: E2E của web.
- **admin:** `apps/admin/src/features/` cho tour và gói thuê theo giờ, cạnh `routes` và `places`; chuỗi ở `apps/admin/src/lib/i18n/locales/`; E2E ở `apps/admin/e2e/`.
- **api** (`apps/api/`): package của tour và của gói thuê theo giờ cạnh `feature/route`, sa đặt tên trong plan; migration Flyway sau V22; seed của Development ở `src/main/resources/db/seed/dev/`.
- `e2e/` ở gốc: E2E của luồng qua hai app, sửa trên admin rồi xem trên web (AC9, AC14, AC15, AC17, AC19).

## Code Style

Theo quy ước của từng app, như PCAR-52. Mã màn hình và mã AC nằm trong comment và tên test, không nằm trong tên file, component hay route. Số AC của Epic này trùng số AC của PCAR-8 và PCAR-52, nên mỗi file test mới ghi Epic PCAR-104 ở comment đầu file:

```ts
// The WhatsApp form of the tour page (Epic PCAR-104): the button opens WhatsApp with the tour, the date, the passengers and the car.
test('AC6 opens WhatsApp with the Vietnamese day trip message and its English summary', async ({ page }) => {
  await page.goto('/vi/day-trips/hue-city-tour-3-diem');
  // …
});
```

## Testing Strategy

- **Unit test,** viết theo TDD cho mỗi Story:
  - hàm dựng hai tin: mỗi ngôn ngữ, ô Ngày trống, 1 khách, tour chưa có bản `en` Đã đăng;
  - các loại xe của ô Loại xe theo giá của tour hay của gói;
  - cách viết thời lượng, tên gói và giá theo ngôn ngữ, gồm USD hai chữ số thập phân của giá vượt km, với cùng bộ ví dụ ở web và test (quyết định Giá);
  - các tour của khối "More day trips from {city}" (AC21): cùng thành phố xuất phát, bỏ tour đang xem, tối đa 3, theo thứ tự của admin; không còn tour nào thì không có khối.
- **Integration test của api,** với Postgres:
  - thêm, sửa, ẩn và sắp thứ tự tour; lưu bảng gói thuê theo giờ;
  - `UNIQUE (locale, slug)` của tour, và 308 của slug cũ;
  - kiểm dữ liệu của AC16 và AC19;
  - chặn xóa Địa điểm mà tour dùng (AC17);
  - quyền của AC18;
  - API công khai chỉ trả tour hiện và bản dịch Đã đăng.
- **E2E,** Playwright, một test cho mỗi AC, tên bắt đầu bằng mã AC:
  - hai form WhatsApp của AC13 chạy trên Chromium, Firefox và WebKit; các AC khác chạy trên Chromium, trừ khi sa mở rộng trong plan;
  - test mở WhatsApp bắt tab mới và đọc URL của nó, không mở wa.me thật;
  - test SEO đọc HTML của response (AC8, AC9, AC11, AC21);
  - AC21 dùng dữ liệu thử của AC20: trang tour Huế City Tour 3 điểm có 3 thẻ ở `/en` và `/vi`; trang tour Mỹ Sơn, tour hiện duy nhất từ Hội An, và trang tour Ngũ Hành Sơn, khi tour Bà Nà Hills Ẩn, không có khối;
  - test analytics chặn và đọc request tới Google như PCAR-52 (AC7, AC12).
- **E2E của PCAR-52 mà Epic này đổi hành vi** được sửa trong item làm thay đổi đó: menu chính chỉ có "Routes" (AC15 của PCAR-52), sidebar của admin (AC38 của PCAR-52), xóa địa điểm (AC37 của PCAR-52), và sitemap (AC29 của PCAR-52).
- **Accessibility:** axe qua `@axe-core/playwright` (AC13).
- **Tốc độ và độ mượt:** hai check của CI, với trang tour trong các trang đo (AC10).

## Boundaries

- **Always:**
  - làm và kiểm ở 390 px trước;
  - dùng lại component, API và bảng của PCAR-52 trước khi viết mới;
  - giá, tên và nội dung của tour và gói lấy từ api;
  - link WhatsApp dựng theo mẫu cố định, với số của cấu hình, và chữ khách chọn chỉ đi vào tham số `text`, đã mã hóa URL;
  - mọi chuỗi giao diện có ở đủ 6 ngôn ngữ.
- **Ask first:**
  - thêm thư viện hay hạ tầng, qua New Libraries của plan;
  - đổi đường dẫn hay quy tắc slug sau khi trang đã được lập chỉ mục;
  - thêm loại xe;
  - đổi ngưỡng Lighthouse hay độ mượt;
  - đổi lược đồ của tuyến hay địa điểm ngoài plan.
- **Never:**
  - đặt giá thật của Lantern Drivers trong code, migration hay seed;
  - dùng ảnh của hue-car-tours hay ảnh có bản quyền của ai trong dữ liệu thử;
  - đưa giá, link trang hay dữ liệu cá nhân vào tin soạn sẵn;
  - gửi chữ khách chọn hay nội dung tin vào GA4, Google Ads hay log;
  - xóa một tour đã có URL;
  - đổi thanh nhắn tin của trang chủ.

## Success Criteria

- **Cổng ①:** bạn duyệt `spec.md`, có mục Non-functional requirements của sa và mục SEO của seo, cùng `design.md`.
- **Cổng ②:** bạn duyệt `plan.md`, với khoảng 6–10 item, và mức heavy hay effort xhigh chỉ ở việc mà sai thì mất tiền, lộ bảo mật hay hỏng dữ liệu đang có.
- Mọi Story và Task của Epic Done theo DoD, và E2E của AC1–AC21 pass.
- **Trên Development, với dữ liệu thử:**
  - danh sách tour, trang tour và trang thuê theo giờ hiện ở 6 ngôn ngữ, và hai form mở WhatsApp với tin đúng;
  - bạn đổi giá, ẩn một tour hay sửa một gói trên admin, và web đổi theo trong 30 giây.
- Check Lighthouse và check độ mượt xanh, với trang tour trong các trang đo.
- **Production:** bạn nhập tour và gói thật qua admin, không bước nào cần dev.

## SEO

Phần của seo, cho các màn hình của web, app duy nhất có `seo: true`: USR-HOME01 (phần Epic này thêm), USR-TRIP01, USR-TRIP02 và USR-TRIP03. Các màn hình của admin (ADM-ROUT01, ADM-ROUT03, ADM-ROUT04, ADM-TRIP01 đến ADM-TRIP03) không có ở đây, vì admin không bao giờ được lập chỉ mục. USR-ERR01 không đổi so với PCAR-8.

Chuỗi trong các bảng dưới đây là bản cuối của vi và en: fe-dev đặt nguyên văn vào `apps/web/messages/en.json` và `vi.json`, tiếng Việt lưu ở dạng Unicode NFC. Bản ko, zh, ja, fr dịch từ bản en bằng AI và bạn duyệt, như PCAR-8 và PCAR-52, với từ khóa ở bảng "Từ khóa cho bản ko, zh, ja, fr" dưới đây. Chữ trong `{ngoặc nhọn}` là chỗ web điền dữ liệu. Số lượt tìm kiếm của mọi từ khóa là "chưa có số liệu": Epic chưa có số của Google Keyword Planner hay Search Console.

Quy ước chung của PCAR-8 và PCAR-52 (template title `%s · <thương hiệu>`, bảng `lang`, hreflang và `og:locale`, tiếng Trung là `zh-Hans`, canonical không có `/` cuối và không query, robots.txt, `x-default` về `/en`, một `@graph` JSON-LD mỗi trang, thoát `<`, không `lastmod`) vẫn áp cho mọi trang dưới đây. Mục này chỉ nói thêm điều Epic này đổi.

### Chung cho các trang của Epic này

- **Kết quả tìm ngày 2026-12-19**, bằng tiếng Anh, Hàn và Việt. Đây là tóm tắt kết quả tìm, không phải bản đọc từng trang: Klook (403) và Expedia (429) không cho mở trang để đọc kỹ.
  - **Tour trong ngày từ Huế** ("Hue private day tour by car with driver", "Hue DMZ tour private car", "Hue city tour private car one day"): đứng đầu là trang sản phẩm của các sàn và nhà tổng hợp: Booking.com (mục trải nghiệm), Expedia, KKday, Viator, Trip.com, Musement, Daytrip, GoWithGuide, ToursByLocals; và trang của nhà xe nhỏ như Vietnamdrive. Kết quả tiếng Hàn là Myrealtrip, Interpark và Booking.com. Định dạng là trang sản phẩm của một tour, có thời lượng, điểm đón khách sạn, các điểm dừng, điều gồm và không gồm, giá "từ".
  - Các trang đó thiếu hay lẫn lộn, theo tóm tắt kết quả: khách không biết giá gồm **hướng dẫn viên** hay chỉ **tài xế** (Viator, GoWithGuide có hướng dẫn viên; Expedia, Booking.com chỉ xe và tài xế; nhiều trang trộn hai loại); giá ghi theo người ở trang này, theo nhóm ở trang kia; vé tham quan gồm hay không khác nhau từng trang.
  - **Thuê xe theo giờ** ("Da Nang car with driver hourly hire 4 hours 8 hours"; "thuê xe theo giờ có tài xế Đà Nẵng Huế Hội An"): đứng đầu là Klook ("Da Nang Private Car Charter with Driver: 4-8-12 Hours"), KKday, Pelago ("Da Nang Car Rental With Driver | 4/6/8/10 Hours"), Expedia, Booking.com, Raynatours, Lokalee, Vietnamdrive; kết quả tiếng Việt là Trip.com, Grab và các trang nhà xe. Các gói là 4 và 8 giờ, kèm giới hạn km.
  - Giới hạn km và phụ phí **khác nhau giữa các nơi**, theo tóm tắt: Klook 4 giờ 30 km và 8 giờ 70 km; KKday 4 giờ 50 km và 8 giờ 100 km, giờ và km vượt tính riêng. Trang thường ghi một giá cho một cỡ xe, hay "từ", và giá vượt nằm sâu trong phần điều khoản.
- **Cách mỗi trang trả lời người tìm:**
  - Trang danh sách tour là trang chuyên mục, intent mua hay so sánh: khách muốn thấy các tour và giá cả xe.
  - Trang tour là trang sản phẩm của một tour, intent mua.
  - Trang thuê theo giờ là trang bảng giá của một dịch vụ, intent mua.
  - Câu trả lời đi trước: ngay dưới H1, một hai câu mà công cụ trả lời bằng AI trích được (tour: thành phố, thời lượng, các điểm, giá "từ"; thuê theo giờ: khu vực, loại xe, cách chọn gói). Chi tiết đi sau.
  - Không viết giá vào title hay meta description: giá do bạn sửa, và một giá cũ nằm trên Google làm khách hiểu sai.
- **Xác nhận Q3 của SPEC** (menu và đường dẫn): giữ "Day trips" và `/{locale}/day-trips`, `/{locale}/day-trips/{slug}`, `/{locale}/hourly-car-hire`, segment không dịch ở cả 6 ngôn ngữ, như `routes` của PCAR-52 (cùng lý do: từ khóa của khách nằm trong title và slug, không trong segment; dịch segment thêm cấu hình và một bảng chuyển hướng nữa, mà đổi segment sau khi đã lập chỉ mục là khó). "Day trip" là cách gọi của trang chuyên về tour riêng (Daytrip) và của Trip.com; các sàn lớn còn dùng "day tour". Chữ "tour" nằm trong tên tour, trong title và meta, nên trang đứng được cho cả hai cách gọi. Chưa có số liệu để chọn giữa hai chữ; sau ra mắt xem Search Console, và nếu "day tour" hơn thì đổi chữ của menu và H1, không đổi đường dẫn.
- **Slug của tour** (một quy tắc cho mọi tour, ADR-0005):
  - Tên thành phố xuất phát, rồi nơi hay chủ đề của tour, rồi `tour`; chữ Latin thường không dấu, nối bằng gạch ngang; không thêm "private", năm hay giá. Tour city tour ở Huế thêm số điểm: `hue-city-tour-3-sites`.
  - Cả 6 ngôn ngữ dùng cùng slug tiếng Anh, trừ chữ "sites": `vi` viết `diem` (`hue-city-tour-3-diem`, khớp ví dụ ở Code Style).
  - Ví dụ cho dữ liệu thử: `hue-city-tour-3-sites`, `hue-city-tour-4-sites`, `hue-city-tour-5-sites`, `hue-dmz-tour`, `hue-khe-sanh-tour`, `hoi-an-my-son-tour`, `da-nang-ba-na-hills-tour`, `da-nang-marble-mountains-tour`.
  - Đổi slug của trang đã lập chỉ mục là việc Ask first, và đã có bảng chuyển hướng 308 (AC9).
- **Không tranh từ khóa.** Mỗi từ khóa chính chỉ thuộc một trang:

  | Từ khóa chính (en) | Trang giữ nó | Chữ phân biệt |
  |---|---|---|
  | `private car with driver Central Vietnam` | USR-HOME01 | "with driver", cả miền |
  | `private car routes Da Nang Hoi An Hue` | USR-ROUT01 | "routes" |
  | `private day trips Hue Da Nang Hoi An` | USR-TRIP01 | "day trips" |
  | `hourly car hire Da Nang Hoi An Hue` | USR-TRIP03 | "hourly" |
  | `Hue city tour 3 sites private car` | USR-TRIP02, Huế City Tour – 3 điểm | số điểm, 3 |
  | `Hue city tour 4 sites Tu Duc tomb` | USR-TRIP02, Huế City Tour – 4 điểm | 4 điểm, lăng Tự Đức |
  | `Hue city tour 5 sites Minh Mang tomb` | USR-TRIP02, Huế City Tour – 5 điểm | 5 điểm, lăng Minh Mạng |
  | `DMZ tour from Hue private car` | USR-TRIP02, Huế – DMZ – Huế | "DMZ" |
  | `Khe Sanh tour from Hue` | USR-TRIP02, Huế – Khe Sanh – Huế | "Khe Sanh" |
  | `My Son tour from Hoi An private car` | USR-TRIP02, Thánh địa Mỹ Sơn | "My Son" |
  | `Ba Na Hills tour from Da Nang` | USR-TRIP02, Bà Nà Hills | "Ba Na Hills" |
  | `Marble Mountains tour from Da Nang` | USR-TRIP02, Ngũ Hành Sơn | "Marble Mountains" |

  - PCAR-8 giữ `Da Nang private car with driver` (theo giờ, theo ngày) cho F04. Epic này chia nó: "theo giờ" là USR-TRIP03, "theo ngày" là USR-TRIP01.
  - Trang chủ giữ `car hire with driver Da Nang Hoi An Hue` làm từ khóa phụ, không có trong title hay H1; USR-TRIP03 khác nó ở chữ "hourly" trong title, H1 và đoạn mở đầu.
  - Ba tour Huế City Tour có lịch trình gần nhau: 3 điểm, rồi thêm lăng Tự Đức, rồi thêm lăng Minh Mạng. Để Google không coi chúng là một trang, mỗi trang có từ khóa chính khác nhau (số điểm, và lăng thêm vào), title và meta khác nhau như ví dụ dưới đây, và đoạn giới thiệu bạn nhập nói trang này khác hai trang kia ở đâu. Các tour cùng thành phố link tới nhau bằng khối "More day trips from {city}" ở trang tour (quyết định bạn đồng ý ngày 2026-12-19, ở USR-TRIP02 dưới đây).
- **hreflang và sitemap theo bản dịch có thật,** như PCAR-52: một trang chỉ liệt kê ngôn ngữ nào mà trang đó trả 200 và được lập chỉ mục ở ngôn ngữ ấy; `x-default` trỏ bản `/en` khi có, không có bản `en` thì không có `x-default`; mọi bản tự liệt kê chính nó; `og:locale:alternate` theo cùng tập, trừ ngôn ngữ của trang. Không `lastmod`.
- **Ảnh chia sẻ (Open Graph).** Danh sách tour và trang thuê theo giờ dùng ảnh chia sẻ theo ngôn ngữ của PCAR-8. Trang tour dùng ảnh bìa của tour khi có: URL tuyệt đối trên host của web (NFR12), công khai, JPEG hay WebP rộng ít nhất 1200 px, `og:image:alt` là chữ thay thế của ảnh bìa; tour chưa có ảnh bìa dùng ảnh chia sẻ của PCAR-8. `og:title` là phần `%s` của title, `og:description` là meta description, `og:type` là `website`.
- **Giới hạn độ dài** (cho chữ bạn nhập ở admin; giới hạn cứng của NFR9 cao hơn):
  - en, vi, fr: phần title `%s` tối đa 42 ký tự, để cả title với thương hiệu "Lantern Drivers" không quá 60; meta description 150 đến 160.
  - ko, zh, ja: phần title khoảng 20 ký tự, meta description khoảng 80.
- **Cờ lập chỉ mục:** như PCAR-8: `index, follow` khi cờ bật, `noindex` khi tắt (AC34 của PCAR-8). Trang không có dữ liệu (xem từng trang) luôn `noindex, follow`.
- **Link ngang giữa các tour** (bạn đồng ý ngày 2026-12-19):
  - USR-TRIP02 có thêm một khối cuối nội dung, trước dải kêu gọi: H2 "More day trips from {city}" (vi "Các tour khác từ {thành phố}"), tối đa 3 thẻ tour hiện cùng thành phố xuất phát, theo thứ tự của admin, bỏ tour đang xem. Thẻ dùng lại thẻ của danh sách tour (USR-TRIP01.6), với tên tour là H3 và chữ link là tên tour. Không có tour nào khác cùng thành phố thì không có khối, kể cả H2. `{city}` là tên Địa điểm xuất phát ở ngôn ngữ trang.
  - Khối này là HTML của server, đọc cùng dữ liệu đã cache của danh sách tour, nên không thêm lần gọi api (NFR1). Nó không có ảnh `fetchpriority="high"`; ảnh của thẻ lazy.
  - Việc còn lại là của role khác: ux thêm khối vào `design.md` (USR-TRIP02), ba thêm một AC và sửa Testing Strategy. Tới khi sửa xong, quyết định ở đây thắng chữ cũ.
- **Tên tour của dữ liệu thử** (bạn đồng ý ngày 2026-12-19): dữ liệu thử của AC20 dùng tên ở bảng "Ví dụ" của USR-TRIP02 ("Tour DMZ từ Huế" và "DMZ Tour from Hue", "Tour căn cứ Khe Sanh từ Huế" và "Khe Sanh Combat Base Tour from Hue"), vì tên là H1 và là chữ link ở footer, và khách tìm "DMZ tour from Hue", không tìm "Hue – DMZ – Hue". Ba tour Huế City Tour giữ tên như AC6. Bảng "Dữ liệu thử" của SPEC giữ tên hiện có của hue-car-tours ở cột "Tour" để chỉ tour nào; ba sửa chữ khi cần. Tên thật bạn đặt ở admin khi nhập.
- **Số lượt tìm kiếm** (bạn đồng ý ngày 2026-12-19): mọi từ khóa vẫn là "chưa có số liệu" tới khi bạn có số của Google Keyword Planner hay Search Console, như "Hue day tour", "DMZ tour from Hue" và "hourly car hire Da Nang". Khi có, bạn gửi số, và seo chọn lại giữa "day trip" và "day tour" và giữa các từ khóa phụ ở một lần sửa mục này; việc đó không đổi AC nào.

### USR-HOME01 · Trang chủ (`/{locale}`)

Epic này không đổi title, meta description, H1, đoạn mở đầu, từ khóa hay JSON-LD của trang chủ; chỉ thêm menu và cột footer. Trang chủ vẫn là pillar của chủ đề "xe riêng có tài xế ở miền Trung"; từ nay link vào thêm một vệ tinh, USR-TRIP01 (menu "Day trips" và cột "Popular day trips").

| Text | vi | en |
|---|---|---|
| Mục menu [3] và [30] | Tour trong ngày | Day trips |
| Nhãn cột footer [31] | Tour phổ biến | Popular day trips |
| Chữ link của cột [31] | {tên tour ở ngôn ngữ trang} | {tour name in the page language} |

- Chữ link của cột [31] là tên tour (H1 của tour), nên mỗi link có chữ khác nhau và mang từ khóa của tour (xem USR-TRIP02). Cột bắt đầu ngay sau "Popular routes".
- Mục menu ở 4 ngôn ngữ còn lại (dịch từ en, theo từ khóa của chúng): ko `당일 투어`, zh `一日游`, ja `日帰りツアー`, fr `Excursions d'une journée`. Nhãn cột footer: ko `인기 당일 투어`, zh `热门一日游`, ja `人気の日帰りツアー`, fr `Excursions populaires`.
- **Technical, Core Web Vitals:** không đổi; menu và cột là HTML của server, không thêm JS (NFR1).

### USR-TRIP01 · Danh sách tour (`/{locale}/day-trips`)

- **Intent:** mua hay so sánh. Dạng trang: chuyên mục, như danh sách tour của Daytrip hay của Trip.com cho một thành phố.
- **Cluster:** pillar của các trang tour, và vệ tinh của trang chủ. Link sang trang thuê theo giờ (USR-TRIP03) khi có gói.
- **Keywords:**
  - en: primary `private day trips Hue Da Nang Hoi An` (chưa có số liệu); secondary `Hue day tour by private car`, `day tour with driver Central Vietnam`, `private day tours Da Nang Hoi An`.
  - vi: primary `tour trong ngày Huế Đà Nẵng Hội An` (chưa có số liệu); secondary `tour riêng trong ngày miền Trung`, `tour Huế 1 ngày xe riêng`, `tour Đà Nẵng Hội An 1 ngày xe riêng`.
- **Ranking pages:** như mục chung: trang chuyên mục của các sàn, mỗi tour một thẻ; giá theo người hay "từ", không so được xe 4 và 7 chỗ.
- **Slug:** `/{locale}/day-trips`, như nhau ở 6 ngôn ngữ.

| Text | vi | en |
|---|---|---|
| Title (phần `%s`) | Tour trong ngày: Huế, Đà Nẵng, Hội An | Private day trips: Hue, Da Nang, Hoi An |
| Title đầy đủ | Tour trong ngày: Huế, Đà Nẵng, Hội An · Lantern Drivers (55 ký tự) | Private day trips: Hue, Da Nang, Hoi An · Lantern Drivers (57 ký tự) |
| Meta description | Tour riêng trong ngày từ Huế, Đà Nẵng và Hội An bằng xe có tài xế. Giá cố định theo xe 4 chỗ hoặc 7 chỗ, có lịch trình. Nhắn tin để đặt tour trong ngày. (153 ký tự) | Private day trips from Hue, Da Nang and Hoi An by car and driver. Fixed price per car in 4- or 7-seat cars, with itineraries. Message us to book your day tour. (159 ký tự) |
| Nhãn [2] | Tour trong ngày | Day trips |
| H1 [3] (cụm nhấn in đậm) | Tour riêng trong ngày ở **miền Trung** Việt Nam | Private day trips in **Central Vietnam** |
| Đoạn mô tả [4] | Tour trong ngày từ Huế, Đà Nẵng và Hội An với tài xế địa phương: giá cố định theo xe, xe 4 chỗ hoặc 7 chỗ. Chọn một tour để xem lịch trình và giá gồm những gì. | Day trips from Hue, Da Nang and Hoi An with a local driver: a fixed price per car, in a 4-seat or 7-seat car. Choose a trip to see its itinerary and what the price includes. |
| H2 mỗi thẻ [8] | {tên tour} | {tour name} |
| Xuất phát và thời lượng [9] | Từ {thành phố} · ≈ {thời lượng} | From {city} · ≈ {duration} |
| Nhãn loại xe [10] | Xe 4 chỗ · Xe 7 chỗ | 4 seats · 7 seats |
| Nhãn link [11] | Thuê xe theo giờ | Hourly car hire |
| Dòng link [11] | Thuê xe có tài xế và tự chọn nơi muốn đi | Hire a car with a driver and choose where to go |
| H2 chưa có tour [12] | Chưa có tour nào | No day trips yet |
| Mô tả chưa có tour [12] | Các tour sẽ sớm có. Hãy nhắn cho chúng tôi nơi bạn muốn đi. | Day trips are coming soon. Message us with where you want to go. |
| H2 dải kêu gọi [13] | Chưa thấy tour bạn cần? | Can't find your day trip? |
| Mô tả dải kêu gọi [13] | Nhắn cho chúng tôi nơi bạn muốn đến. | Message us with where you want to go. |
| Alt ảnh bìa của thẻ [7] | Rỗng | Rỗng |

- **Outline:** một H1; mỗi tour một H2 là tên thẻ; một H2 của dải kêu gọi. Đoạn mô tả có ba thành phố, loại xe và "giá cố định theo xe" trong 100 chữ đầu. H1 có `private day trips` (en) và `tour riêng trong ngày` (vi); title mang tên ba thành phố, vì khách tìm theo thành phố.
- **Alt của ảnh bìa trong thẻ:** rỗng, vì thẻ là một link có tên tour (như thẻ tuyến của PCAR-52).
- **Information gain:** trang đặt giá cả xe của xe 4 chỗ và xe 7 chỗ cạnh nhau cho mỗi tour, cả VND và USD, tính theo xe không theo người. Các sàn ghi giá theo người hay "từ". Đó là dữ liệu của chính Lantern Drivers.
- **E-E-A-T:** kênh liên hệ thật của cấu hình, kênh trống thì ẩn; không điểm đánh giá, số chuyến hay "tốt nhất" nào (Never của PCAR-52). Giá do bạn nhập, nên cập nhật khi đổi.
- **Internal links:** mỗi thẻ → trang tour, chữ link là tên tour; link [11] → `/{locale}/hourly-car-hire`, chữ link là nhãn "Hourly car hire" cùng dòng mô tả; footer → "Popular routes" và "Popular day trips"; menu → `/{locale}/day-trips`.
- **Technical:**
  - JSON-LD: một `@graph` gồm Organization, WebSite, `CollectionPage` (`@id` `{origin}/en/day-trips#webpage`, `name`, `description`, `inLanguage`, `breadcrumb`) và BreadcrumbList (Home → Day trips). Không `ItemList`.
  - Canonical chính nó, không query. hreflang theo quy tắc "bản dịch có thật" ở mục chung, trỏ `/en/day-trips` làm `x-default`.
  - **Ngôn ngữ chưa có tour hiện nào** (AC2): 200 với `noindex, follow`, không có trong sitemap, không có trong hreflang của các ngôn ngữ khác, không có canonical, và không có CollectionPage trong JSON-LD (chỉ Organization và WebSite), như danh sách tuyến. Khi có tour đầu tiên, trang thành `index, follow` trong 30 giây.
  - Khi api lỗi và chưa có bản nào: 5xx với `noindex` (NFR3).
  - Ảnh chia sẻ theo mục chung.
- **Core Web Vitals:** LCP dưới 2,5 s, INP dưới 200 ms, CLS dưới 0,1. LCP là ảnh của thẻ đầu (hay H1 khi thẻ đầu chưa có ảnh); chỉ một ảnh `fetchpriority="high"` (NFR5); mọi ảnh có `width` và `height`.

### USR-TRIP02 · Trang tour (`/{locale}/day-trips/{slug}`)

Phần lớn chữ của trang là chữ bạn nhập ở admin cho từng tour: tên tour (H1), title, meta description, đoạn giới thiệu, giá gồm và không gồm, chữ của các dòng lịch trình tự do. Mục này không viết chúng cho tour thật. Nó đưa ra bốn thứ: chuỗi giao diện cố định (bản cuối), công thức và ví dụ cho chữ bạn nhập, hướng dẫn nhập cho hướng dẫn dùng, và phần kỹ thuật.

- **Intent:** mua. Dạng trang: trang sản phẩm của một tour riêng, với thời lượng, điểm đón, lịch trình, giá theo xe, điều gồm và không gồm, và nút đặt.
- **Cluster:** vệ tinh của USR-TRIP01 (link "All day trips") và của trang chủ. Link ngang tới tối đa 3 tour cùng thành phố xuất phát (quyết định "Link ngang giữa các tour" dưới đây).
- **Keywords:** mỗi tour một primary riêng, theo bảng "Không tranh từ khóa" ở mục chung và công thức dưới đây. Mọi số lượt tìm là "chưa có số liệu".
- **Ranking pages:** như mục chung. Trang của Lantern Drivers khác ở chỗ nói rõ **giá tính theo xe, gồm xe và tài xế, không gồm vé và hướng dẫn viên**, và ghi giá cả hai loại xe.
- **Slug:** theo quy tắc ở mục chung.

**Chuỗi giao diện cố định** (bản cuối; điền `{...}` từ dữ liệu):

| Text | vi | en |
|---|---|---|
| Câu tóm tắt đầu trang, đứng đầu USR-TRIP02.8 | Tour riêng trong ngày từ {city}: {duration}, gồm {sites}. Giá cố định từ {price} cho cả xe, chọn xe {vehicles, select, both {4 chỗ hoặc 7 chỗ} four {4 chỗ} other {7 chỗ}}. | Private day trip from {city}: {duration}, including {sites}. Fixed price from {price} per car, in {vehicles, select, both {a 4- or 7-seat car} four {a 4-seat car} other {a 7-seat car}}. |
| Link [3] | Tất cả tour trong ngày | All day trips |
| Chữ "từ" của giá [5] | từ | from |
| Thời lượng [6] | ≈ {duration} | ≈ {duration} |
| Nơi đón [6] | Đón tại khách sạn ở {city} | Hotel pickup in {city} |
| Chip loại xe [7] | Xe 4 chỗ · Xe 7 chỗ | 4 seats · 7 seats |
| H2 lịch trình [9] | Lịch trình | Itinerary |
| H2 giá [12] | Giá theo xe | Prices by car |
| Thẻ giá [13], [14] | Xe 4 chỗ · Xe 7 chỗ | 4 seats · 7 seats |
| Sức chứa [13] | Hợp cho tối đa 3 khách | Fits up to 3 passengers |
| Sức chứa [14] | Hợp cho tối đa 6 khách | Fits up to 6 passengers |
| Ghi chú giá, thay cho dòng của `design.md` [12] | Giá tính theo xe, không tính theo người. Giá gồm xe và tài xế; vé tham quan và hướng dẫn viên không gồm. | Price per car, not per person. The price covers the car and driver; entrance tickets and a tour guide are not included. |
| H3 form [15] | Đặt tour này | Book this day trip |
| Nhãn ô Ngày [16] | Ngày (không bắt buộc) | Date (optional) |
| Lỗi ô Ngày [17] | Ngày này đã qua. Hãy chọn hôm nay hoặc ngày muộn hơn (giờ Việt Nam). | This date has passed. Choose today or a later date (Vietnam time). |
| Nhãn ô Số khách [18] | Số khách | Passengers |
| Nút "−", aria-label [18] | Bớt một khách | Fewer passengers |
| Nút "+", aria-label [18] | Thêm một khách | More passengers |
| Legend ô Loại xe [19] | Loại xe | Car |
| Nút [20] | Nhắn WhatsApp | Message on WhatsApp |
| Chữ ẩn của nút [20] | (mở trong tab mới) | (opens in a new tab) |
| H2 giá gồm, giá không gồm [21], [22] | Giá đã gồm gì | What's included |
| H3 [21], [22] | Đã gồm · Chưa gồm | Included · Not included |
| H2 tour cùng thành phố (khối mới, trước [23]) | Các tour khác từ {city} | More day trips from {city} |
| H2 dải kêu gọi [23] | Sẵn sàng đặt tour? Nhắn cho chúng tôi. | Ready to book? Message us. |
| Mô tả dải kêu gọi [23] | Cho chúng tôi biết ngày đi và số khách. | Tell us the date and the number of passengers. |
| Nhãn thanh liên hệ [25], aria-label | Liên hệ | Contact |
| Alt ảnh bìa [2] | {tên tour} | {tour name} |
| Alt ảnh Địa điểm của dòng lịch trình [10] | Rỗng (tên địa điểm đứng ngay cạnh) | Rỗng |

- **Câu tóm tắt đầu trang** (USR-TRIP02.8): web tự dựng, ở HTML của server, luôn có, kể cả khi đoạn giới thiệu trống (như câu tóm tắt của trang tuyến, PCAR-52): khối [8] luôn hiện, và đoạn giới thiệu của bạn nối sau câu này. Cách điền:
  - `{duration}` và `{price}` viết theo bộ định dạng của [6] và [5] (`≈ 8 giờ`, `700.000 VND (~$27)`); `{price}` là giá thấp nhất; chỉ một loại xe có giá thì `{vehicles}` là `four` hay `seven`;
  - `{sites}` là tên của tối đa 4 dòng Địa điểm đầu của lịch trình, theo thứ tự của lịch trình, nối bằng `Intl.ListFormat` của ngôn ngữ trang ("A, B and C"); tour không có dòng Địa điểm nào thì bỏ cụm ", including {sites}" (vi ", gồm {sites}");
  - ví dụ en: "Private day trip from Hue: ≈ 8 hours, including Imperial City, Thien Mu Pagoda and Khai Dinh Tomb. Fixed price from 700,000 VND (~$27) per car, in a 4- or 7-seat car."; ví dụ vi: "Tour riêng trong ngày từ Huế: ≈ 8 giờ, gồm Đại Nội, chùa Thiên Mụ và lăng Khải Định. Giá cố định từ 700.000 VND (~$27) cho cả xe, chọn xe 4 chỗ hoặc 7 chỗ."
  - Câu này mang thành phố, "private day trip" (hay "tour riêng trong ngày") và tên các điểm, trong 100 chữ đầu.
- **Cấp tiêu đề:** một H1 (tên tour). H2: lịch trình, giá theo xe, giá gồm, dải kêu gọi. H3: "Book this day trip" (form), tên mỗi dòng Địa điểm của lịch trình, "Included" và "Not included". Không trang nào nhảy từ H1 sang H3.

**Công thức cho chữ bạn nhập** (cho từng ngôn ngữ; web thêm ` · <thương hiệu>` vào title, nên đừng gõ thương hiệu):

| Trường | Công thức en | Công thức vi |
|---|---|---|
| Tên tour (H1) | Tour thành phố: `{City} City Tour – {n} Sites`. Tour khác: `{Place} Tour from {City}` | `{Thành phố} City Tour – {n} Điểm`; tour khác: `Tour {nơi} từ {thành phố}` |
| Title | `{tên tour hay từ khóa} by Private Car` khi vừa 42 ký tự, không thì `by Car`; tour city tour thêm lăng đặc trưng | `{từ khóa} bằng xe riêng`, tối đa 42 ký tự |
| Meta description | `{Tour} by private car and driver: {các điểm}. Fixed price per car, 4- or 7-seat. Message us to book your day trip.` | `{Tour} bằng xe riêng có tài xế: {các điểm}. Giá cố định theo xe 4 chỗ hoặc 7 chỗ. Nhắn tin để đặt tour.` |

Tên tour nhắm tới cụm khách tìm; title khác tên tour ở chữ "by Private Car" (vi "bằng xe riêng"); meta nói các điểm thật của lịch trình, giá cố định theo xe, rồi lời mời nhắn tin. Không giá.

**Ví dụ** (cho dữ liệu thử của AC20 và cho bạn; tên và điểm lấy theo bảng "Dữ liệu thử" của SPEC. Tên của hai tour DMZ và Khe Sanh khác tên hiện có của hue-car-tours: bạn đồng ý ngày 2026-12-19 cho dữ liệu thử dùng tên ở bảng này, xem quyết định "Tên tour của dữ liệu thử" dưới đây). Số ký tự trong ngoặc là của bản Latin, đếm cả dấu cách.

| Tour | Ngôn ngữ | Tên tour (H1) | Title (phần `%s`) | Meta description |
|---|---|---|---|---|
| Huế City Tour – 3 điểm | en | Hue City Tour – 3 Sites | Hue City Tour, 3 Sites by Private Car (37) | Hue City Tour by private car and driver: Imperial City, Thien Mu Pagoda and Khai Dinh Tomb. Fixed price per car, 4- or 7-seat. Message us to book your day trip. (160) |
| | vi | Huế City Tour – 3 Điểm | City tour Huế 3 điểm bằng xe riêng (34) | Tour Huế 1 ngày bằng xe riêng có tài xế: Đại Nội, chùa Thiên Mụ và lăng Khải Định. Giá cố định theo xe 4 chỗ hoặc 7 chỗ. Nhắn tin cho chúng tôi để đặt tour. (158) |
| Huế City Tour – 4 điểm | en | Hue City Tour – 4 Sites | Hue City Tour with Tu Duc Tomb, 4 Sites (39) | Hue City Tour, 4 sites, by private car: Imperial City, Thien Mu Pagoda, Khai Dinh and Tu Duc tombs. Fixed price per car, 4- or 7-seat. Message us to book. (154) |
| | vi | Huế City Tour – 4 Điểm | City tour Huế 4 điểm, có lăng Tự Đức (38) | City tour Huế 4 điểm bằng xe riêng: Đại Nội, chùa Thiên Mụ, lăng Khải Định và lăng Tự Đức. Giá cố định theo xe 4 chỗ hoặc 7 chỗ. Nhắn tin để đặt tour. (151) |
| Huế City Tour – 5 điểm | en | Hue City Tour – 5 Sites | Hue City Tour with Minh Mang Tomb, 5 Sites (42) | Hue City Tour, 5 sites, by private car: Imperial City, Thien Mu Pagoda and tombs of Khai Dinh, Tu Duc and Minh Mang. Fixed price per car. Message us to book. (157) |
| | vi | Huế City Tour – 5 Điểm | City tour Huế 5 điểm, có lăng Minh Mạng (42) | City tour Huế 5 điểm bằng xe riêng: Đại Nội, chùa Thiên Mụ và lăng Khải Định, Tự Đức, Minh Mạng. Giá cố định theo xe 4 chỗ hoặc 7 chỗ. Nhắn tin để đặt tour. (157) |
| Huế – DMZ – Huế | en | DMZ Tour from Hue | DMZ Tour from Hue by Private Car (32) | DMZ tour from Hue by private car: Hien Luong Bridge and Vinh Moc Tunnels, with hotel pickup. Fixed price per car, 4- or 7-seat. Message us to book your trip. (157) |
| | vi | Tour DMZ từ Huế | Tour DMZ từ Huế bằng xe riêng (29) | Tour DMZ từ Huế bằng xe riêng: cầu Hiền Lương và địa đạo Vịnh Mốc, có đón tại khách sạn. Giá cố định theo xe 4 chỗ hoặc 7 chỗ. Nhắn tin để đặt tour. (151) |
| Huế – Khe Sanh – Huế | en | Khe Sanh Combat Base Tour from Hue | Khe Sanh Tour from Hue by Private Car (37) | Khe Sanh tour from Hue by private car: Hien Luong Bridge, Vinh Moc Tunnels and Khe Sanh Combat Base. Fixed price per car, 4- or 7-seat. Message us to book. (155) |
| | vi | Tour căn cứ Khe Sanh từ Huế | Tour Khe Sanh từ Huế bằng xe riêng (34) | Tour Khe Sanh từ Huế bằng xe riêng: cầu Hiền Lương, địa đạo Vịnh Mốc và căn cứ Khe Sanh. Giá cố định theo xe 4 chỗ hoặc 7 chỗ. Nhắn tin để đặt tour. (154) |
| Thánh địa Mỹ Sơn | en | My Son Sanctuary Tour from Hoi An | My Son Tour from Hoi An by Private Car (38) | My Son tour from Hoi An by private car: the Cham ruins of My Son Sanctuary, with hotel pickup. Fixed price per car, 4- or 7-seat. Message us to book your trip. (159) |
| | vi | Tour Thánh địa Mỹ Sơn từ Hội An | Tour Mỹ Sơn từ Hội An bằng xe riêng (35) | Tour Mỹ Sơn từ Hội An bằng xe riêng: tham quan thánh địa Mỹ Sơn, có đón tại khách sạn. Giá cố định theo xe 4 chỗ hoặc 7 chỗ. Nhắn tin để đặt tour hôm nay. (156) |
| Bà Nà Hills | en | Ba Na Hills Tour from Da Nang | Ba Na Hills Tour from Da Nang by Car (36) | Ba Na Hills tour from Da Nang by private car, with hotel pickup. Fixed price per car in a 4- or 7-seat car. Tickets not included. Message us to book your trip. (159) |
| | vi | Tour Bà Nà Hills từ Đà Nẵng | Tour Bà Nà Hills từ Đà Nẵng bằng xe riêng (42) | Tour Bà Nà Hills từ Đà Nẵng bằng xe riêng, có đón tại khách sạn. Giá cố định theo xe 4 chỗ hoặc 7 chỗ, chưa gồm vé vào cổng. Nhắn tin để đặt tour hôm nay. (155) |
| Ngũ Hành Sơn | en | Marble Mountains Tour from Da Nang | Marble Mountains Tour from Da Nang by Car (41) | Marble Mountains tour from Da Nang by private car: explore the caves and pagodas with hotel pickup. Fixed price per car. Message us to book your day trip. (154) |
| | vi | Tour Ngũ Hành Sơn từ Đà Nẵng | Tour Ngũ Hành Sơn từ Đà Nẵng, xe riêng (39) | Tour Ngũ Hành Sơn từ Đà Nẵng bằng xe riêng: tham quan hang động và chùa trên núi, có đón tại khách sạn. Giá cố định theo xe. Nhắn tin để đặt tour hôm nay. (155) |

Bản ko, zh, ja, fr của các hàng này dịch từ bản en bằng AI, với từ khóa ở bảng dưới. Số ký tự là đếm bằng tay: fe-dev kiểm bằng script và đặt nguyên văn; lệch một hai ký tự không đổi ý nghĩa.

**Từ khóa chính của bản ko, zh, ja, fr** (người dịch dùng chúng trong title, tên tour và meta, thay cho dịch sát từng chữ). Hàng ko của "Huế City Tour" đã xem kết quả tìm ngày 2026-12-19 (Myrealtrip: "후에 럭셔리 시티투어 & 하이반 고개 일일 단독 투어"; Interpark và Booking.com cho "후에 시티투어 단독 차량 기사 포함"). Các ô còn lại chưa kiểm kết quả tìm; người bản ngữ soát khi có điều kiện.

| Trang | ko | zh | ja | fr |
|---|---|---|---|---|
| Danh sách tour | `후에 다낭 호이안 당일 투어 단독 차량` | `顺化 岘港 会安 包车一日游` | `フエ ダナン ホイアン 専用車 日帰りツアー` | `excursions privées d'une journée Hué Da Nang Hoi An` |
| Huế City Tour | `후에 시티투어 단독 차량` | `顺化一日游包车` | `フエ 市内観光 専用車` | `visite de Hué en voiture privée` |
| DMZ từ Huế | `후에 DMZ 투어 단독 차량` | `顺化 非军事区 DMZ 一日游` | `フエ DMZ ツアー 専用車` | `excursion DMZ depuis Hué` |
| Khe Sanh từ Huế | `후에 케산 투어` | `顺化 溪山 一日游` | `フエ ケサン ツアー` | `excursion Khe Sanh depuis Hué` |
| Mỹ Sơn từ Hội An | `호이안 미선 투어 단독 차량` | `会安 美山圣地 包车` | `ホイアン ミーソン遺跡 専用車` | `excursion My Son depuis Hoi An` |
| Bà Nà Hills | `다낭 바나힐 투어 단독 차량` | `岘港 巴拿山 包车` | `ダナン バナヒル 専用車` | `excursion Ba Na Hills depuis Da Nang` |
| Ngũ Hành Sơn | `다낭 오행산 투어` | `岘港 五行山 一日游` | `ダナン 五行山 ツアー` | `excursion Montagnes de Marbre depuis Da Nang` |
| Thuê theo giờ | `다낭 호이안 후에 차량 대절 시간제` | `岘港 会安 顺化 包车 按小时` | `ダナン ホイアン フエ チャーター 時間貸し` | `location de voiture avec chauffeur à l'heure Da Nang Hoi An Hué` |

Số lượt tìm của mọi từ khóa: chưa có số liệu.

- **Outline và nơi từ khóa đứng:**
  - H1 là tên tour, có primary nguyên cụm hay gần nguyên cụm, gần đầu.
  - Câu tóm tắt đầu trang mang thành phố xuất phát, "private day trip" và tên các điểm trong 100 chữ đầu, rồi đến đoạn giới thiệu của bạn.
  - H2 là chữ thường của giao diện ("Itinerary", "Prices by car", "What's included"); không nhắc primary trong mọi H2 hay mọi đoạn. Mỗi dòng Địa điểm của lịch trình là một H3 với tên địa điểm.
- **Information gain:** giá cả xe cho từng loại xe, VND kèm USD; câu nói rõ giá gồm xe và tài xế, không gồm vé và hướng dẫn viên, và tính theo xe; "Giá đã gồm gì" riêng từng tour; lịch trình theo giờ với ảnh và mô tả từng điểm do bạn viết. Không số nào bịa: mọi số đến từ admin.
- **E-E-A-T:**
  - **Trust:** giá và điều kiện đúng với điều bạn cam kết; kênh liên hệ thật ở header, thanh đáy và dải kêu gọi; không điểm đánh giá, số chuyến hay "tốt nhất" nào; đánh giá riêng của tour là việc của Epic Đánh giá Google.
  - **Experience:** mô tả địa điểm và dòng lịch trình tự do (giờ đón, ăn trưa, giờ về) là điều bạn, người chạy tuyến, đã làm; viết bằng điều bạn đã thấy, không văn quảng cáo.
  - **Authority và Expertise:** trang Giới thiệu và tài xế (F09, F06) chưa có; khi có, trang tour link tới chúng. Ở Epic này, thương hiệu và kênh liên hệ là tín hiệu duy nhất; đừng thêm tên người hay năm kinh nghiệm không có thật.
- **Internal links** (chữ link khác nhau):
  - đầu trang: "All day trips" → `/{locale}/day-trips`;
  - menu: "Day trips"; footer: "Popular day trips" với chữ link là tên tour, wordmark → `/{locale}`;
  - H2 "More day trips from {city}" (vi "Các tour khác từ {thành phố}") ở cuối nội dung, trước dải kêu gọi, tối đa 3 thẻ tour cùng thành phố xuất phát, chữ link là tên mỗi tour; xem quyết định ngay dưới.
- **Technical:**
  - **JSON-LD:** một `@graph`: Organization và WebSite như PCAR-8; WebPage có `mainEntity` → Product, `breadcrumb` → BreadcrumbList và `primaryImageOfPage` → ImageObject (nếu có ảnh bìa); BreadcrumbList Home → Day trips → tên tour; Product với một Offer cho mỗi loại xe có giá. Không FAQPage, không `aggregateRating` hay `review`, không giá USD trong Offer, không `availability`, không `TouristTrip` (Google không hiện rich result cho nó). Mọi giá trị bằng đúng chữ hiện trên trang. Mẫu của bản `/en` của tour "Huế City Tour – 3 điểm":

    ```json
    {
      "@context": "https://schema.org",
      "@graph": [
        { "@type": "Organization", "@id": "{origin}/#organization", "name": "Lantern Drivers", "url": "{origin}/" },
        {
          "@type": "WebSite", "@id": "{origin}/#website", "name": "Lantern Drivers", "url": "{origin}/",
          "inLanguage": ["en", "vi", "ko", "zh-Hans", "ja", "fr"], "publisher": { "@id": "{origin}/#organization" }
        },
        {
          "@type": "WebPage",
          "@id": "{origin}/en/day-trips/hue-city-tour-3-sites#webpage",
          "url": "{origin}/en/day-trips/hue-city-tour-3-sites",
          "name": "Hue City Tour, 3 Sites by Private Car",
          "description": "Hue City Tour by private car and driver: Imperial City, Thien Mu Pagoda and Khai Dinh Tomb. Fixed price per car, 4- or 7-seat. Message us to book your day trip.",
          "inLanguage": "en",
          "isPartOf": { "@id": "{origin}/#website" },
          "breadcrumb": { "@id": "{origin}/en/day-trips/hue-city-tour-3-sites#breadcrumb" },
          "mainEntity": { "@id": "{origin}/en/day-trips/hue-city-tour-3-sites#product" },
          "primaryImageOfPage": { "@id": "{origin}/en/day-trips/hue-city-tour-3-sites#primaryimage" }
        },
        {
          "@type": "BreadcrumbList",
          "@id": "{origin}/en/day-trips/hue-city-tour-3-sites#breadcrumb",
          "itemListElement": [
            { "@type": "ListItem", "position": 1, "name": "Home", "item": "{origin}/en" },
            { "@type": "ListItem", "position": 2, "name": "Day trips", "item": "{origin}/en/day-trips" },
            { "@type": "ListItem", "position": 3, "name": "Hue City Tour – 3 Sites", "item": "{origin}/en/day-trips/hue-city-tour-3-sites" }
          ]
        },
        { "@type": "ImageObject", "@id": "{origin}/en/day-trips/hue-city-tour-3-sites#primaryimage", "url": "{coverUrl}", "width": 1200, "height": 630 },
        {
          "@type": "Product",
          "@id": "{origin}/en/day-trips/hue-city-tour-3-sites#product",
          "name": "Hue City Tour – 3 Sites",
          "description": "Hue City Tour by private car and driver: Imperial City, Thien Mu Pagoda and Khai Dinh Tomb. Fixed price per car, 4- or 7-seat. Message us to book your day trip.",
          "image": "{coverUrl}",
          "brand": { "@type": "Brand", "name": "Lantern Drivers" },
          "offers": [
            { "@type": "Offer", "name": "4-seat car", "description": "Price per car. Fits up to 3 passengers.", "price": "700000", "priceCurrency": "VND", "url": "{origin}/en/day-trips/hue-city-tour-3-sites", "seller": { "@id": "{origin}/#organization" } },
            { "@type": "Offer", "name": "7-seat car", "description": "Price per car. Fits up to 6 passengers.", "price": "800000", "priceCurrency": "VND", "url": "{origin}/en/day-trips/hue-city-tour-3-sites", "seller": { "@id": "{origin}/#organization" } }
          ]
        }
      ]
    }
    ```

    Giá `700000` và `800000` là số của dữ liệu thử, không phải giá thật. `ImageObject`, `image` và `primaryImageOfPage` chỉ có khi tour có ảnh bìa, với kích thước thật của ảnh. Tour chỉ có một giá thì chỉ một Offer. `name` của WebPage là phần `%s` của title. Bản ngôn ngữ khác có `@id`, `url`, `inLanguage`, chữ và `item` của riêng nó. Google có thể không hiện rich result cho một dịch vụ đặt xe: markup vô hại, và không thay chữ trên trang.
  - **Canonical** chính nó; **hreflang** theo bản dịch Đã đăng ở mục chung; **`lang`** theo ngôn ngữ trang; có trong sitemap với `xhtml:link` của các bản đó; `index, follow` khi cờ bật.
  - Slug không có, tour Ẩn, tour không có giá, hay ngôn ngữ chưa có bản Đã đăng: 404 `noindex` (AC8), không canonical, không hreflang. Slug cũ: 308 (AC9), không có trong sitemap.
  - Ảnh chia sẻ theo mục chung.
- **Core Web Vitals:** LCP dưới 2,5 s, INP dưới 200 ms, CLS dưới 0,1.
  - LCP là ảnh bìa: nằm trong HTML của server, `fetchpriority="high"`, không lazy, kích thước cố định, tối đa 120 KB ở bản Lighthouse mobile tải (NFR5). Tour chưa có ảnh bìa thì LCP là H1.
  - Ảnh của dòng lịch trình lazy và có kích thước cố định. Form WhatsApp không đổi chiều cao khi tải; dòng lỗi của ô Ngày chỉ hiện sau khi bấm (NFR4). Thanh liên hệ cố định ở đáy có nền đặc và không đổi chiều cao.
  - Mọi chữ, giá và lịch trình có trong HTML của server (AC5).

**Hướng dẫn nhập cho hướng dẫn dùng** (admin; seo không viết dữ liệu này):

- **Tên tour (H1):** theo công thức, ví dụ "DMZ Tour from Hue". Ngắn, một dòng, không thương hiệu, không giá. Tối đa 60 ký tự cho dễ đọc; giới hạn cứng là 120.
- **Title:** khoảng 30 đến 42 ký tự ở en, vi, fr; khoảng 20 ở ko, zh, ja. Từ khóa của tour đứng đầu, rồi "by Private Car" (vi "bằng xe riêng"). Không thương hiệu (web tự thêm cuối), không giá, không "tốt nhất" hay "rẻ nhất". Ba tour city tour ở Huế: title khác nhau ở số điểm và lăng thêm vào.
- **Meta description:** 150 đến 160 ký tự ở en, vi, fr; khoảng 80 ở ko, zh, ja. Nói tên tour, 2 đến 4 điểm thật của lịch trình, "giá cố định theo xe", rồi lời mời nhắn tin. Không giá.
- **Đoạn giới thiệu** (không bắt buộc, nên có): 60 đến 120 chữ, hiện sau câu tóm tắt tự động của web, nên đừng lặp lại thời lượng, giá hay danh sách điểm. Viết điều khách không đoán được: nên đi sớm vì sao, tour này khác hai tour cùng thành phố ở đâu (ví dụ "thêm lăng Tự Đức, hợp khách muốn xem nhiều lăng"), đi bộ nhiều hay ít. Chữ thuần, không HTML hay Markdown.
- **Giá gồm và giá không gồm:** mỗi dòng một mục ngắn. Dòng đầu của "không gồm" nên là vé tham quan và hướng dẫn viên, vì giá chỉ gồm xe và tài xế. Chỉ ghi điều bạn thực làm.
- **Chữ của dòng lịch trình tự do:** ngắn, như "Đón tại khách sạn", "Ăn trưa", "Về khách sạn", tối đa 120 ký tự. **Mô tả Địa điểm** (ở trang Địa điểm): một câu, 15 đến 30 chữ, nói khách thấy gì ở đó; nó hiện dưới tên địa điểm ở mọi tour dùng nó.
- **Slug:** theo quy tắc ở mục chung; đổi sau khi đã đăng thì thêm một lần chuyển hướng, nên chọn kỹ ngay từ đầu.
- **Ảnh bìa:** ảnh ngang, chụp đúng tour (một điểm đặc trưng, không ảnh tổng hợp), chủ thể ở giữa, vì web cắt ảnh dọc 4:5 ở thẻ và ngang 1,91:1 khi chia sẻ; ít nhất 1600 px chiều rộng. Chữ thay thế của ảnh là tên tour, nên chọn ảnh hợp với tên.
- Mọi bản dịch ở 6 ngôn ngữ viết cho khách ở ngôn ngữ đó: cùng ý, không dịch từng chữ, dùng từ khóa của ngôn ngữ ở bảng trên.

### USR-TRIP03 · Thuê xe theo giờ (`/{locale}/hourly-car-hire`)

- **Intent:** mua. Dạng trang: trang bảng giá của một dịch vụ thuê xe có tài xế theo gói giờ, như trang "Private Car Charter with Driver: 4-8-12 Hours" của Klook.
- **Cluster:** vệ tinh của trang chủ và của USR-TRIP01 (đứng cạnh các tour). Từ trang chủ đến trang này đi hai bước: menu "Day trips", rồi link [11] của danh sách tour. Epic này không thêm link nào khác (menu giữ "Routes" và "Day trips").
- **Keywords:**
  - en: primary `hourly car hire Da Nang Hoi An Hue` (chưa có số liệu); secondary `car with driver by the hour Vietnam`, `private car charter with driver Da Nang`, `4 hour 8 hour car hire Da Nang`.
  - vi: primary `thuê xe theo giờ Đà Nẵng Hội An Huế` (chưa có số liệu); secondary `thuê xe có tài xế theo giờ`, `thuê xe 4 chỗ 7 chỗ theo giờ`, `thuê xe tự chọn lịch trình Đà Nẵng`.
- **Ranking pages:** như mục chung. Trang của Lantern Drivers đặt cạnh nhau giá trọn gói, giá giờ vượt và giá km vượt của cả hai loại xe; các trang sàn ghi một hai số.
- **Slug:** `/{locale}/hourly-car-hire`, như nhau ở 6 ngôn ngữ.

| Text | vi | en |
|---|---|---|
| Title (phần `%s`) | Thuê xe theo giờ: Đà Nẵng, Hội An, Huế | Hourly car hire: Da Nang, Hoi An, Hue |
| Title đầy đủ | Thuê xe theo giờ: Đà Nẵng, Hội An, Huế · Lantern Drivers (56 ký tự) | Hourly car hire: Da Nang, Hoi An, Hue · Lantern Drivers (55 ký tự) |
| Meta description | Thuê xe có tài xế theo giờ ở Đà Nẵng, Hội An và Huế. Chọn gói giờ và km, xe 4 chỗ hoặc 7 chỗ, rồi tự chọn nơi muốn đi. Nhắn tin cho chúng tôi để đặt xe. (159 ký tự) | Hire a car with a driver by the hour in Da Nang, Hoi An and Hue. Pick hours and km, choose a 4- or 7-seat car, and go where you like. Message us to book. (155 ký tự) |
| Nhãn [2] | Thuê xe theo giờ | Hourly car hire |
| H1 [3] (cụm nhấn in đậm) | Thuê xe theo giờ **có tài xế** | Hourly car hire **with a driver** |
| Đoạn mô tả [4] | Chọn một gói giờ và km ở Đà Nẵng, Hội An hay Huế, rồi tự chọn nơi muốn đi trong khu vực. Giá cố định theo xe, xe 4 chỗ hoặc 7 chỗ, có tài xế địa phương. | Choose a package of hours and kilometres in Da Nang, Hoi An or Hue, then go wherever you like in the area. The price is fixed per car, in a 4-seat or 7-seat car, with a local driver. |
| Nhãn khu vực [5] | Khu vực phục vụ | Service area |
| Chip khu vực [5] | Huế · Đà Nẵng · Hội An | Hue · Da Nang · Hoi An |
| H2 [6] | Gói và giá | Packages and prices |
| H3 tên gói [9] | {hours} giờ · tối đa {km} km | {hours} hours · up to {km} km |
| Nhãn loại xe [10] | Xe 4 chỗ · Xe 7 chỗ | 4 seats · 7 seats |
| Sức chứa [10] | Hợp cho tối đa 3 khách · tối đa 6 khách | Fits up to 3 passengers · 6 passengers |
| Giá vượt [11] | Mỗi giờ vượt · Mỗi km vượt | Extra hour · Extra km |
| Ghi chú giá [12] | Giá tính theo xe, không tính theo người. | Price per car, not per person. |
| H2 chưa có gói [13] | Chưa có gói nào | No packages yet |
| Mô tả chưa có gói [13] | Các gói thuê theo giờ sẽ sớm có. Hãy nhắn cho chúng tôi kế hoạch của bạn. | Hourly packages are coming soon. Message us with your plans. |
| H3 form [14] | Đặt một gói | Book a package |
| Nhãn ô Gói [15] | Gói | Package |
| Chữ ẩn đọc khi đổi gói [15] | Đã cập nhật các loại xe | Car options updated |
| Nhãn các ô Ngày, Số khách, Loại xe, nút [16] đến [20] | như USR-TRIP02 | như USR-TRIP02 |
| H2 giá gồm, không gồm [21] | Giá đã gồm gì | What's included |
| H3 [21] | Đã gồm · Chưa gồm | Included · Not included |
| Mục đã gồm [21] | Xe riêng và tài xế · Xăng · Phí cầu đường và bến bãi | Private car and driver · Fuel · Tolls and parking fees |
| Mục chưa gồm [21] | Vé tham quan · Ăn uống · Hướng dẫn viên · Phần vượt giờ hoặc vượt km | Entrance tickets · Meals and drinks · Tour guide · Extra hours or extra kilometres |
| H2 dải kêu gọi [22] | Sẵn sàng đặt xe? Nhắn cho chúng tôi. | Ready to book? Message us. |
| Mô tả dải kêu gọi [22] | Cho chúng tôi biết ngày đi và số khách. | Tell us the date and the number of passengers. |

- **Chữ ghép của gói:** `{hours}` và `{km}` là số viết theo ngôn ngữ trang; "1 hour" (en) dùng số ít khi `{hours}` là 1 (ICU plural).
- **Outline:** một H1; H2 "Packages and prices", mỗi gói một H3 là tên gói; H2 "What's included"; H2 của dải kêu gọi; "Book a package" là H3 của form. H1 có primary "hourly car hire" (en) và "thuê xe theo giờ" (vi); title thêm tên ba thành phố. Đoạn mô tả trả lời ngay: ở đâu, gói gì, tự chọn nơi đi, giá theo xe.
- **Alt:** trang không có ảnh nội dung; icon trang trí `aria-hidden`.
- **Information gain:** giá trọn gói, giá giờ vượt và giá km vượt của cả xe 4 và 7 chỗ trong một thẻ; các trang sàn thường giấu phụ phí ở điều khoản và ghi giới hạn km khác nhau từng nơi. Đó là dữ liệu của chính Lantern Drivers.
- **E-E-A-T:** kênh liên hệ thật; điều gồm và không gồm rõ ràng, kể cả phần vượt giờ và vượt km; không điểm đánh giá hay "rẻ nhất". Giá do bạn nhập.
- **Internal links:** menu "Day trips" → `/{locale}/day-trips`; wordmark → `/{locale}`; footer → "Popular routes", "Popular day trips". Trang không có link tới trang tour hay tuyến: cuối trang là các nút liên hệ.
- **Technical:**
  - **JSON-LD:** một `@graph`: Organization và WebSite; WebPage (`mainEntity` → Product, `breadcrumb`); BreadcrumbList Home → Hourly car hire; Product có `name` là H1 và một Offer cho mỗi cặp gói và loại xe có giá, với `name` như "4 hours, up to 50 km, 4-seat car" và `price` là giá VND hiện trên trang. Không có `availability`, giá USD, hay giá vượt trong Offer. Không FAQPage, không `aggregateRating`. Mẫu:

    ```json
    {
      "@context": "https://schema.org",
      "@graph": [
        { "@type": "Organization", "@id": "{origin}/#organization", "name": "Lantern Drivers", "url": "{origin}/" },
        {
          "@type": "WebPage",
          "@id": "{origin}/en/hourly-car-hire#webpage",
          "url": "{origin}/en/hourly-car-hire",
          "name": "Hourly car hire: Da Nang, Hoi An, Hue",
          "description": "Hire a car with a driver by the hour in Da Nang, Hoi An and Hue. Pick hours and km, choose a 4- or 7-seat car, and go where you like. Message us to book.",
          "inLanguage": "en",
          "isPartOf": { "@id": "{origin}/#website" },
          "breadcrumb": { "@id": "{origin}/en/hourly-car-hire#breadcrumb" },
          "mainEntity": { "@id": "{origin}/en/hourly-car-hire#product" }
        },
        {
          "@type": "BreadcrumbList",
          "@id": "{origin}/en/hourly-car-hire#breadcrumb",
          "itemListElement": [
            { "@type": "ListItem", "position": 1, "name": "Home", "item": "{origin}/en" },
            { "@type": "ListItem", "position": 2, "name": "Hourly car hire", "item": "{origin}/en/hourly-car-hire" }
          ]
        },
        {
          "@type": "Product",
          "@id": "{origin}/en/hourly-car-hire#product",
          "name": "Hourly car hire with a driver",
          "brand": { "@type": "Brand", "name": "Lantern Drivers" },
          "offers": [
            { "@type": "Offer", "name": "4 hours, up to 50 km, 4-seat car", "price": "800000", "priceCurrency": "VND", "url": "{origin}/en/hourly-car-hire", "seller": { "@id": "{origin}/#organization" } },
            { "@type": "Offer", "name": "4 hours, up to 50 km, 7-seat car", "price": "1000000", "priceCurrency": "VND", "url": "{origin}/en/hourly-car-hire", "seller": { "@id": "{origin}/#organization" } }
          ]
        }
      ]
    }
    ```

    Mẫu rút gọn (thiếu WebSite và gói 8 giờ); bản thật có đủ như mẫu của trang tour. Giá là số của dữ liệu thử, không phải giá thật. Bản ngôn ngữ khác có `@id`, `url`, `inLanguage` và chữ của riêng nó.
  - **Canonical** chính nó; **hreflang** tới 6 ngôn ngữ và `x-default` → `/en/hourly-car-hire` khi có gói; có trong sitemap với `xhtml:link` của 6 bản; `index, follow` khi cờ bật.
  - **Chưa có gói nào** (AC11): trang 200 với `noindex, follow`, không có trong sitemap, không canonical, không hreflang, và JSON-LD chỉ có Organization và WebSite. Gói không theo ngôn ngữ, nên cả 6 ngôn ngữ cùng trạng thái. Khi có gói đầu tiên, trang thành `index, follow` trong 30 giây.
  - Khi api lỗi và chưa có bản nào: 5xx với `noindex` (NFR3), không hiện trạng thái "chưa có gói" với mã 200. Đây là câu trả lời của seo cho USR-TRIP03.7.
  - Ảnh chia sẻ theo mục chung, ảnh của ngôn ngữ.
- **Core Web Vitals:** LCP dưới 2,5 s, INP dưới 200 ms, CLS dưới 0,1. Trang không có ảnh nội dung, nên LCP là H1 hay đoạn mô tả, từ HTML của server. Form không đổi chiều cao khi tải; ô Loại xe đổi theo gói, nên dòng của nó có chiều cao cố định (một hàng) cho cả hai trường hợp, để không làm CLS.

**Hướng dẫn nhập cho hướng dẫn dùng** (admin, mục "Thuê theo giờ"):

- Gói theo số giờ phổ biến và giới hạn km thật mà bạn chạy; ghi giá vượt giờ và vượt km cho mọi gói đã có giá, vì khách tìm chúng. Trang tự ghép tên gói từ số giờ và km, nên không có ô tên.
- Thứ tự gói là thứ tự trên web: gói ngắn trước. Gói đầu tiên là gói chọn sẵn trong form.
- Chữ của trang (H1, mô tả, điều gồm và không gồm) cố định; muốn đổi thì cần một Task.

### Chuyên mục, tag và blog

Epic này không có trang blog, chuyên mục hay tag. Trang tác giả, ngày đăng và ngày sửa của blog là việc của Epic Blog.

### Kiểm

Thêm vào E2E của AC8, AC9 và AC11, đọc trên HTML của response, không đọc DOM sau khi hydrate:

1. `/en/day-trips` có title "Private day trips: Hue, Da Nang, Hoi An · Lantern Drivers" và `/vi/day-trips` có "Tour trong ngày: Huế, Đà Nẵng, Hội An · Lantern Drivers"; meta description đúng nguyên văn bảng USR-TRIP01; một H1; một `application/ld+json` có `CollectionPage` và BreadcrumbList.
2. `/{locale}/day-trips` của ngôn ngữ không có tour hiện: 200, `noindex`, không trong sitemap, không trong hreflang của trang khác, và JSON-LD không có CollectionPage.
3. `/en/hourly-car-hire` có title "Hourly car hire: Da Nang, Hoi An, Hue · Lantern Drivers" và `/vi/hourly-car-hire` có "Thuê xe theo giờ: Đà Nẵng, Hội An, Huế · Lantern Drivers"; meta description đúng nguyên văn; một H1; mỗi gói là một H3; một `application/ld+json` có Product với số Offer bằng số cặp gói và loại xe có giá.
4. Không có gói nào: `/en/hourly-car-hire` 200, `noindex`, không trong sitemap, không canonical, không hreflang.
5. Mỗi trang tour có đúng một H1 bằng tên tour của bản dịch; title bằng `title` của bản dịch cộng ` · Lantern Drivers`; meta description bằng bản dịch; không có "http" thừa hay `undefined` trong chúng.
6. Câu tóm tắt đầu trang tour có trong HTML, có thành phố xuất phát, thời lượng, tên các điểm Địa điểm (tối đa 4) và giá thấp nhất, cùng định dạng với giá "từ"; ghi chú giá có câu "giá gồm xe và tài xế".
7. `application/ld+json` của trang tour: đúng một thẻ; `@graph` có Organization, WebSite, WebPage, BreadcrumbList và Product; mọi `@id` được trỏ tới có trong graph; `name` của Product là H1; `inLanguage` bằng `lang`; số Offer bằng số loại xe có giá; `price` bằng giá VND hiện trên trang; vị trí breadcrumb là 1, 2, 3; không `aggregateRating`, `review` hay FAQPage; không có `<` trong script; mọi URL tuyệt đối.
8. Canonical là chính trang; hreflang chỉ có các ngôn ngữ có bản Đã đăng, mỗi bản trỏ đúng slug của ngôn ngữ đó, kèm `x-default` → bản `en` khi có; `zh` hiện là `zh-Hans`.
9. `og:image` của tour có ảnh bìa là URL tuyệt đối của ảnh, trả 200 không cần đăng nhập; tour không có ảnh bìa dùng ảnh chia sẻ của ngôn ngữ; `og:image:alt` có mặt.
10. Alt của ảnh bìa trang tour là tên tour; ảnh của dòng lịch trình và ảnh thẻ có `alt=""`; không ảnh nào thiếu `width` và `height`.
11. Trang tour có một ảnh `fetchpriority="high"` và không lazy; các ảnh khác lazy.
12. `sitemap.xml` có danh sách tour ở các ngôn ngữ có tour, mỗi trang tour ở các ngôn ngữ có bản Đã đăng, và trang thuê theo giờ ở 6 ngôn ngữ khi có gói, mỗi URL với `xhtml:link` của các bản đó; không có tour Ẩn, bản Nháp, slug cũ hay `lastmod`.
13. Tên mỗi dòng Địa điểm ở lịch trình là H3, tên thẻ ở danh sách tour là H2, và tên thẻ trong "More day trips from {city}" là H3; không trang nào nhảy từ H1 sang H3. Trang của Huế City Tour 3 điểm có H2 "More day trips from Hue" với 3 thẻ (dữ liệu thử có 5 tour Huế, bỏ tour đang xem, lấy 3 tour đầu theo thứ tự); trang `/en` của tour Mỹ Sơn, tour hiện duy nhất xuất phát từ Hội An, không có khối đó. Đây là một mục của E2E của AC8.
14. Menu có "Day trips" ở en và "Tour trong ngày" ở vi; cột footer có nhãn "Popular day trips" và "Tour phổ biến", với chữ link là tên tour.
15. Ba tour Huế City Tour có ba title khác nhau, ba meta description khác nhau và ba primary khác nhau (theo bảng "Không tranh từ khóa").

## Open Questions

Không còn câu hỏi mở. Ngày 2026-12-19 bạn đồng ý mọi đề xuất của Q1–Q6 của SPEC; câu Q1–Q5 là các Open Points của Epic. Các quyết định đã ghi vào chỗ của chúng, và các câu đó không đổi AC nào:

- Câu Q1 (một bảng giá thuê theo giờ chung cho ba thành phố) và câu Q2 (gói và giá nhập trên admin, số tạm cho dữ liệu thử, chữ giá gồm và không gồm của trang): story Trang thuê xe theo giờ, và bảng "Gói thuê theo giờ thử" của mục Dữ liệu thử.
- Câu Q3 (mục menu "Day trips" và các đường dẫn): quyết định "Đường dẫn" của mục Quyết định chung, và quyết định "Menu và footer" của story Danh sách tour. seo vẫn xác nhận theo từ khóa ở mục SEO trước cổng ①.
- Câu Q4 (dòng lịch trình là một Địa điểm hay chữ tự do, giờ không bắt buộc) và câu Q5 (thành phố xuất phát, "Đón tại khách sạn ở {thành phố}"): story Trang của một tour, và story Tour trong admin.
- Câu Q6 (ngưỡng LCP của trang tuyến cho trang tour trong CI): quyết định "Đo trong CI" của story Trang của một tour, và AC10.

Cũng ngày đó, bạn đồng ý mọi đề xuất của Q1–Q6 của `design.md`. Câu Q1–Q3 của nó chỉ đổi thiết kế. Theo comment `Cần ba:` của ux trên PCAR-104, ba câu còn lại thêm điều SPEC chưa nói, nên ba AC đổi chữ, giữ số:

- Câu Q4 của `design.md` (USD của giá mỗi km vượt có hai chữ số thập phân khi dưới 10 đô): quyết định Giá của mục Quyết định chung, AC11, và unit test của Testing Strategy.
- Câu Q5 của `design.md` (dòng chữ tự do cần chữ ở ít nhất một ngôn ngữ, kể cả bản Nháp; bản Đã đăng cần chữ ở ngôn ngữ của nó): quyết định "Dòng chữ tự do" của story Tour trong admin, và AC16.
- Câu Q6 của `design.md` (link thuê theo giờ vẫn có ở danh sách tour trống khi đã có gói): story Danh sách tour, và AC2.

Cũng ngày 2026-12-19, bạn đồng ý mọi đề xuất của Q7–Q9 của seo. Các quyết định nằm ở mục SEO, phần "Chung cho các trang của Epic này", và ở các chỗ dưới đây:

- Câu Q7 của seo (link ngang giữa các tour cùng thành phố): quyết định "Tour khác cùng thành phố" của story Trang của một tour, AC21 mới, unit test và E2E của Testing Strategy. ux thêm khối vào USR-TRIP02 của `design.md` (USR-TRIP02.26), và sa ghi NFR của khối ở NFR1, NFR2, NFR3, NFR5 và NFR7, theo comment `Cần ux:` và `Cần sa:` của ba trên PCAR-104.
- Câu Q8 của seo (tên tour của dữ liệu thử): quyết định "Tên tour" của mục Dữ liệu thử, bảng của mục đó, và AC20. Các bảng của mục SEO vẫn gọi hai tour này bằng tên của hue-car-tours, ghi ở cột Ghi chú của bảng Dữ liệu thử.
- Câu Q9 của seo (số lượt tìm kiếm): vẫn "chưa có số liệu"; bạn gửi số khi có, và seo sửa mục SEO. Câu này không đổi AC nào.

AC20 đổi chữ, giữ số. AC21 là AC mới, số kế tiếp của Epic; không AC nào đổi số hay bị bỏ.
