# Spec: Tuyến và giá: trang tuyến có SEO, giá xe 4 và 7 chỗ, thanh nhắn WhatsApp ở trang chủ

> **Epic:** PCAR-52 · **Jira:** https://phunghuutung12b4.atlassian.net/browse/PCAR-52 · **Status:** Draft

## Objective

Lantern Drivers chưa có tuyến và giá trên web. Khách chưa biết đi được đâu và giá bao nhiêu, và web chưa có trang nào để Google xếp hạng cho từ khóa tuyến (mục tiêu G1 của [product.md](../PCAR-8/product.md)). Epic này là F03 "Tuyến và giá" cùng phần admin Tuyến xe, Epic 5 trong MVP Roadmap của [plan.md của PCAR-8](../PCAR-8/plan.md). Đây là tính năng thật đầu tiên, và là nền cho Tour, Đội xe, Đặt xe và Blog.

Người dùng:

- **Khách du lịch**, chủ yếu là người nước ngoài, ở Đà Nẵng, Hội An, Huế: tìm xe riêng giữa các thành phố và từ sân bay, đọc web ở 1 trong 6 ngôn ngữ (en, vi, ko, zh, ja, fr), chủ yếu trên điện thoại.
- **Bạn, chủ nhà xe:** nhập tuyến, giá và tỷ giá trong admin; nhận yêu cầu đặt xe qua WhatsApp.

Epic này làm ra:

1. **Tài liệu duyệt ở cổng ①:**
   - SPEC này. Yêu cầu phi chức năng do sa viết dưới Objective; các NFR của PCAR-8 vẫn áp cho mọi item. Mục SEO do seo viết cho các màn hình của web.
   - `design.md` do ux viết cạnh file này, gồm: thanh nhắn tin trên hero của USR-HOME01; menu chính và cột "Popular routes" của USR-HOME01; trang danh sách tuyến; trang tuyến; các trang Tuyến xe, Địa điểm và Tỷ giá của admin. ux lấy mã màn hình mới trong vùng ROUT và SET, theo `docs/design-system/screens.md`.
2. **Tài liệu duyệt ở cổng ②,** do sa viết: `plan.md`, có lược đồ dữ liệu theo ADR-0005 (`app.locales` và các bảng bản dịch đầu tiên) và ADR cho nơi lưu ảnh (quyết định "Ảnh" của story Tuyến xe trong admin).
3. **Các item con của Epic:** chạy trên Development với dữ liệu thử, rồi lên Production sau Epic 3 "Sao lưu và khôi phục DB của Production" (NFR23 của PCAR-8; mục Quyết định chung).

Thành công là khi:

- khách xem được danh sách tuyến và trang riêng của từng tuyến, ở 6 ngôn ngữ, với giá xe 4 và 7 chỗ;
- khách nhập chuyến ở thanh của trang chủ, bấm một nút, và WhatsApp mở ra với tin nhắn đã điền sẵn;
- bạn tự quản lý tuyến, giá và tỷ giá USD trong admin, và web đổi theo trong 30 giây.

Mục tiêu G1 (top 3 Google tự nhiên) đo sau ra mắt, như ở product.md.

Ngày 2026-12-12 bạn đồng ý mọi đề xuất của Q1–Q14 của SPEC. Các quyết định đó nằm dưới story liên quan, ở phần "Quyết định", và ở mục Quyết định chung.

Ý tưởng bố cục cho ux nằm ở mục Constraints › Thiết kế của Epic. Chúng lấy từ các mẫu bạn chọn trên Pinterest ngày 2026-12-12, và ux chỉ lấy cách bố cục: màu, chữ và kính theo design system Lantern Drivers Web, và admin theo giao diện `cirrel`. Khi một ý tưởng khác phạm vi của SPEC này, SPEC thắng:

- dải cam kết và hero đầy đủ là việc của Epic 12;
- chip "tuyến phổ biến" dưới thanh nhắn tin không làm ở Epic này (story Thanh nhắn WhatsApp ở trang chủ);
- thẻ tuyến hiện giá của cả hai loại xe (AC13), không chỉ giá "từ".

### Thuật ngữ

- **Địa điểm:** một nơi trong danh mục Địa điểm của admin (story Địa điểm trong admin), như thành phố, sân bay hay điểm tham quan. Một tuyến đi từ một địa điểm tới một địa điểm khác, và có thể dừng ở các địa điểm khác dọc đường.
- **Sân bay:** địa điểm có dấu "sân bay" trong admin.
- **Tuyến hiện ở một ngôn ngữ:** tuyến ở trạng thái Hiện, bản dịch của ngôn ngữ đó ở trạng thái Đã đăng, và tuyến có ít nhất một giá. Một tuyến không hiện ở một ngôn ngữ thì không có ở đâu trên web của ngôn ngữ đó: danh sách, footer, gợi ý của thanh nhắn tin, thẻ tuyến khác, sitemap.
- **Nút liên hệ đã có:** các kênh liên hệ của cấu hình thương hiệu (PCAR-8), mở bằng link theo mẫu cố định, không có tin soạn sẵn.

### Quyết định chung

Các quyết định bạn đã chốt ở intake, áp cho cả Epic:

- Hai loại xe cố định, 4 chỗ và 7 chỗ. Mỗi tuyến có tối đa hai giá; loại nào để trống thì web không hiện. Danh sách loại xe khác là việc của Epic 7.
- Giá nhập bằng VND. Giá USD tính theo tỷ giá bạn đặt trong admin; web không gọi API tỷ giá.
- Các việc của Epic khác:
  - tin soạn sẵn từ thẻ tuyến và từ trang tuyến, các app chat khác, nút liên hệ nổi và mẫu tin trong admin: Epic 8;
  - tour trong ngày: Epic 6.
- Ghế trẻ em và đặt cọc nằm ngoài phạm vi: khách chốt và đặt cọc qua chat. Ghế trẻ em, nếu có, bạn ghi trong giá gồm và không gồm.
- Tuyến và giá thật do bạn nhập qua admin sau khi Epic lên Production. Không giá thật nào nằm trong code, migration hay seed.
- Giữ nền của PCAR-8: URL và ngôn ngữ (ADR-0004), bản dịch mỗi ngôn ngữ một slug (ADR-0005), design system Liquid Glass của web, giao diện `cirrel` của admin, mobile-first, các NFR hiệu năng và các check chặn của CI.
- SEO làm trước bằng tiếng Anh, tiếng Hàn và tiếng Pháp, cho các từ khóa "Da Nang to Hoi An private car", "Hue to Hoi An private car" và "Da Nang airport transfer".
- **Epic 3 "Sao lưu và khôi phục DB của Production"** chưa có trên Jira: ngày 2026-12-12, space PCAR chỉ có hai Epic, PCAR-8 và PCAR-52. Bạn tạo Epic 3 bằng `/ao-intake` sau khi Epic này qua cổng ②, vì kit chỉ soạn một Epic một lúc. Epic 3 phải Done trước khi bản chứa Epic này tới cổng ⑤; Epic này không chờ Epic 3 ở các cổng trước đó (bạn đồng ý ngày 2026-12-12, Q14).

### Story: Thanh nhắn WhatsApp ở trang chủ

Là khách, tôi muốn nhập Từ, Đến, Thời gian đón và Số khách ở trang chủ rồi bấm "Nhắn WhatsApp", để gửi yêu cầu đặt xe mà không phải gõ lại. Màn hình: USR-HOME01, khối thanh nhắn tin, thay cho thanh tìm chuyến USR-HOME01.13 của PCAR-8.

Quyết định:

- Thanh này thay thanh tìm chuyến "See prices" của thiết kế PCAR-8: nút mở WhatsApp, không dẫn tới trang giá (bạn chỉnh ở câu 1 của phỏng vấn intake). Epic này chỉ thêm thanh vào hero hiện có; hero đầy đủ là Epic 12.
- **Khi chưa có số WhatsApp hợp lệ,** thanh không hiện, như kênh liên hệ trống ở AC31 của PCAR-8 (AC10). Vì vậy Production chưa có thanh này cho tới khi bạn cho số thật (Q3).
- **Gợi ý của ô Từ và ô Đến** là tên các địa điểm là điểm đi hay điểm đến của các tuyến hiện ở ngôn ngữ trang, viết ở ngôn ngữ đó (AC4). Không gợi ý điểm dừng hay nơi nào khác (Q1).
- **Ô trống:** không ô nào bắt buộc. Bấm nút luôn mở WhatsApp, và ô trống vẫn có dòng của nó trong tin, để trống cho khách điền trong chat (AC6; Q4).
- **Số khách** mặc định là 2, từ 1 tới 20; nhóm đông hơn thì khách nói trong chat (AC8; Q4).
- **Ô Thời gian đón** (Q5):
  - là ô chọn ngày và giờ của trình duyệt, không cho chọn hay gửi thời điểm đã qua (AC7);
  - giờ là giờ ở nơi đón, tức giờ Việt Nam. "Đã qua" tính theo giờ Việt Nam, không theo giờ của máy khách, vì khách ở Hàn hay ở Pháp đặt từ trước chuyến đi.
- **Không có chip "tuyến phổ biến"** dưới thanh ở Epic này (Q12). Trang chủ là trang đo của CI: ảnh nhỏ trong màn hình đầu thêm byte, và có thể thành LCP. Chip cũng cần thêm một lựa chọn "tuyến phổ biến" trong admin. Epic 12 xét chip này cùng hero đầy đủ.
- **Link:**
  - dựng theo mẫu `https://wa.me/<số>?text=<tin nhắn đã mã hóa URL>`;
  - số lấy từ kênh WhatsApp của cấu hình thương hiệu (NFR11 của PCAR-8);
  - web không lấy nguyên một URL từ cấu hình.
- **Tin nhắn:**
  - viết theo ngôn ngữ của trang khách đang xem;
  - tên thương hiệu lấy từ cấu hình;
  - không có giá, không có link trang;
  - thời gian đón viết theo quy ước ngày giờ của ngôn ngữ trang, đồng hồ 24 giờ, không ghi múi giờ.
- **Dòng tóm tắt tiếng Anh:**
  - có ở cuối tin trên mọi trang trừ `/en`, để bạn đọc nhanh dù khách viết bằng tiếng gì;
  - trang `/en` không có dòng này, vì cả tin đã là tiếng Anh (AC3; Q4);
  - dùng tên tiếng Anh của địa điểm khi ô khớp tên một địa điểm; không khớp thì giữ nguyên chữ khách gõ;
  - viết `{fromEn} → {toEn}` khi có cả Từ và Đến, `from {fromEn}` khi chỉ có Từ, `to {toEn}` khi chỉ có Đến;
  - phần nào trống thì bỏ cùng dấu phẩy của nó;
  - 1 khách viết `1 passenger`.
- **Sân bay:**
  - ô Từ khớp một sân bay khi chữ trong ô trùng tên của sân bay đó ở ngôn ngữ trang hay ở tiếng Anh, sau khi bỏ khoảng trắng đầu và cuối, không phân biệt hoa thường và dấu;
  - khi đó tin có dòng số hiệu chuyến bay, để trống cho khách điền.
- **Chuỗi của tin:** bảng dưới là bản cuối của vi và en. Bản ko, zh, ja, fr dịch từ bản en bằng AI, và bạn duyệt, theo quyết định của PCAR-8. Chữ trên thanh (nhãn, nút) do ux và seo viết; nút của bản vi là "Nhắn WhatsApp".

| Dòng | vi | en |
|---|---|---|
| Lời chào | `Xin chào {brand}, tôi muốn đặt xe riêng:` | `Hello {brand}, I'd like to book a private car:` |
| Từ | `• Từ: {from}` | `• From: {from}` |
| Đến | `• Đến: {to}` | `• To: {to}` |
| Thời gian đón | `• Thời gian đón: {pickup}` | `• Pickup time: {pickup}` |
| Số hiệu chuyến bay, chỉ khi Từ là sân bay | `• Số hiệu chuyến bay: ` | `• Flight number: ` |
| Số khách | `• Số khách: {passengers}` | `• Passengers: {passengers}` |
| Tóm tắt tiếng Anh, mọi trang trừ `/en` | `Private car request: {fromEn} → {toEn}, {pickupEn}, {passengers} passengers.` | Không có |

Ví dụ ở trang `/vi`, với Huế và Hội An là địa điểm có tên tiếng Anh Hue và Hoi An:

```
Xin chào Lantern Drivers, tôi muốn đặt xe riêng:
• Từ: Huế
• Đến: Hội An
• Thời gian đón: 15/12/2026 08:00
• Số khách: 2
Private car request: Hue → Hoi An, 15 Dec 2026 08:00, 2 passengers.
```

Tiêu chí:

- AC1: Given kênh WhatsApp có số hợp lệ trong cấu hình, When mở `/en` ở điện thoại 390 px và ở desktop 1440 px, Then hero có thanh nhắn tin theo `design.md`:
  - có ô Từ, Đến, Thời gian đón, Số khách và nút "Nhắn WhatsApp", chữ theo ngôn ngữ trang;
  - thanh có trong HTML của server, và bố cục không xê dịch khi trang tải xong (CLS 0);
  - kính của thanh theo AC28 và AC29 của PCAR-8: thành nền đặc khi máy giảm độ trong suốt, giảm chuyển động, hay là máy yếu.
- AC2: Given trang `/vi` và cấu hình có tên thương hiệu "Lantern Drivers", When khách nhập Từ "Huế", Đến "Hội An", Thời gian đón 15/12/2026 08:00 và Số khách 2, rồi bấm "Nhắn WhatsApp", Then một tab mới mở `https://wa.me/<số WhatsApp của cấu hình>` với tham số `text` đúng bằng tin của ví dụ trên.
- AC3: Given cùng chuyến đó, When bấm ở `/en`, Then tin là bản en của bảng và không có dòng tóm tắt. When bấm ở `/ko`, `/zh`, `/ja` hay `/fr`, Then mọi dòng trước dòng cuối viết bằng ngôn ngữ của trang và không có tên khóa thô; dòng cuối là dòng tóm tắt tiếng Anh.
- AC4: Given có tuyến hiện ở ngôn ngữ trang, When khách gõ vào ô Từ hay ô Đến, Then ô gợi ý tên các địa điểm là điểm đi hay điểm đến của các tuyến đó, viết ở ngôn ngữ trang và khớp chữ đã gõ; ví dụ gõ "Hoi" ở `/en` thì có "Hoi An". Khách vẫn gõ được một nơi không có trong gợi ý, và tin dùng nguyên chữ đó.
- AC5: Given ô Từ khớp một sân bay, như "Sân bay Đà Nẵng" ở `/vi` hay "da nang airport" ở `/en`, When bấm, Then tin có dòng số hiệu chuyến bay để trống, ngay sau dòng thời gian đón. Given ô Từ không khớp sân bay nào, Then tin không có dòng đó.
- AC6: Given khách để trống ô Từ, ô Đến hay ô Thời gian đón, When bấm, Then WhatsApp vẫn mở:
  - dòng của ô trống vẫn có trong tin, để trống sau dấu hai chấm;
  - dòng tóm tắt bỏ phần đó. Ví dụ chỉ có Đến "Hội An" và 2 khách thì dòng tóm tắt là `Private car request: to Hoi An, 2 passengers.`.
- AC7: Given ô Thời gian đón, When khách mở bộ chọn ngày giờ, Then không chọn được thời điểm trước lúc này theo giờ Việt Nam. When khách nhập tay một thời điểm đã qua rồi bấm nút, Then ô báo lỗi bằng ngôn ngữ trang, focus về ô đó, và WhatsApp không mở.
- AC8: Given ô Số khách, When trang tải, Then giá trị là 2. When bấm "−" hay "+", Then số đổi trong khoảng 1 tới 20; nút "−" tắt ở 1, và nút "+" tắt ở 20.
- AC9: Given ô Từ là "Huế" và ô Đến là "Hội An", When bấm nút đổi chiều ⇄, Then ô Từ là "Hội An" và ô Đến là "Huế".
- AC10: Given kênh WhatsApp không có giá trị hợp lệ trong cấu hình, When mở trang chủ, Then thanh nhắn tin không hiện, và hero như trước Epic này (AC31 của PCAR-8).
- AC11: Given web có mã GA4 và Google Ads, When bấm "Nhắn WhatsApp" và WhatsApp mở, Then:
  - web gửi một sự kiện `generate_lead` có `lead_source` là `whatsapp` và `lead_location` riêng của thanh nhắn tin; sa đặt tên giá trị này trong plan;
  - sự kiện không mang chữ khách nhập hay nội dung tin (NFR20 của PCAR-8);
  - WhatsApp mở ngay, không chờ sự kiện gửi xong.

  Khi WhatsApp không mở (AC7), web không gửi sự kiện.
- AC12: Given Chromium, Firefox và WebKit, ở cỡ điện thoại và desktop, When khách dùng thanh bằng chạm, chuột hay bàn phím (Tab, phím mũi tên trong gợi ý, Enter), Then:
  - khách điền được mọi ô và mở được WhatsApp;
  - mỗi ô có nhãn mà trình đọc màn hình đọc được;
  - vùng bấm ít nhất 44 px trên điện thoại.

### Story: Danh sách tuyến

Là khách, tôi muốn xem danh sách tuyến với giá xe 4 và 7 chỗ, để biết trước chi phí. Màn hình: trang danh sách tuyến (ux đặt mã trong vùng ROUT), và USR-HOME01.3, USR-HOME01.7, USR-HOME01.16.

Quyết định:

- **Đường dẫn** (Q9):
  - `/{locale}/routes` cho danh sách, và `/{locale}/routes/{slug}` cho trang tuyến; segment `routes` giữ nguyên ở mọi ngôn ngữ;
  - slug do bạn nhập cho từng ngôn ngữ, chỉ gồm chữ Latin thường không dấu, số và gạch ngang (ADR-0005), kể cả ở bản ko, zh, ja;
  - seo xác nhận ở mục SEO trước cổng ①, hay đề xuất cách khác ở đó, như dịch segment ở `vi` và `fr`, vì đổi sau khi trang đã lập chỉ mục là khó.
- Tuyến xếp theo thứ tự bạn đặt trong admin. Ở Epic này danh sách không có bộ lọc hay phân trang, vì số tuyến còn nhỏ.
- **Menu và footer:** PCAR-8 quyết header, menu và footer chỉ link tới trang đã có, và menu chính hiện cùng Epic làm trang đầu tiên của nó. Epic này làm trang đó, nên:
  - menu chính của header desktop và menu mobile hiện mục "Routes";
  - footer hiện cột "Popular routes", với tối đa 5 tuyến đầu theo thứ tự của admin. Chữ link là "điểm đi → điểm đến" ở ngôn ngữ trang; seo có thể đổi chữ link ở mục SEO;
  - các mục khác của menu và footer vẫn chờ Epic của chúng (AC6 của PCAR-8).
- Thời gian của tuyến hiện theo giờ và phút, như "≈ 3 giờ" hay "≈ 2 giờ 30 phút".
- Trang chủ chưa có section tuyến: các section của trang chủ là việc của Epic 12.

Tiêu chí:

- AC13: Given có tuyến hiện ở ngôn ngữ trang, When mở `/{locale}/routes` ở điện thoại 390 px, Then mỗi tuyến có một thẻ, theo thứ tự của admin. Thẻ có:
  - ảnh bìa của tuyến, hay dải màu `ld-photo` khi tuyến chưa có ảnh bìa, không có ảnh vỡ và trang không lỗi (quyết định "Ảnh" của story Trang của một tuyến);
  - "điểm đi → điểm đến";
  - thời gian và quãng đường, như "≈ 3 giờ · 120 km";
  - nhãn "Đón sân bay" khi điểm đi là sân bay;
  - giá của từng loại xe có giá (story Giá bằng VND và USD).

  Bấm thẻ thì mở trang của tuyến.
- AC14: Given không tuyến nào hiện ở ngôn ngữ trang, When mở `/{locale}/routes`, Then trang trả 200, có câu báo chưa có tuyến và các nút liên hệ đã có; footer không có cột "Popular routes".
- AC15: Given một trang bất kỳ của web, When trang render, Then:
  - menu chính của header desktop (từ 900 px) và menu mobile có mục "Routes", chữ theo ngôn ngữ trang, trỏ `/{locale}/routes`;
  - mục đó có `aria-current="page"` khi khách đang ở danh sách tuyến hay ở một trang tuyến;
  - khi có tuyến hiện ở ngôn ngữ trang, footer có cột "Popular routes" với tối đa 5 tuyến đầu;
  - mọi link đó trả 200.

### Story: Trang của một tuyến

Là khách, tôi muốn mở trang của một tuyến, để xem giá theo loại xe bằng VND và USD, giá gồm và không gồm gì, các điểm dừng và ảnh. Màn hình: trang tuyến (ux đặt mã trong vùng ROUT).

Quyết định:

- Đường dẫn là `/{locale}/routes/{slug}`, với slug của ngôn ngữ đó (ADR-0004, ADR-0005; quyết định "Đường dẫn" của story Danh sách tuyến).
- **Ảnh:**
  - mỗi tuyến có tối đa một ảnh bìa, dùng ở thẻ và ở đầu trang;
  - ảnh bìa không bắt buộc, kể cả khi tuyến Hiện: tuyến chưa có ảnh bìa vẫn lưu và đăng được, và thẻ tuyến cùng đầu trang tuyến hiện dải màu `ld-photo` của design system thay ảnh (bạn đồng ý câu Q5 của `design.md` ngày 2026-12-12);
  - mỗi điểm dừng dùng ảnh của địa điểm đó; ảnh của địa điểm không bắt buộc (story Địa điểm trong admin), nên điểm dừng chưa có ảnh cũng hiện dải màu `ld-photo`;
  - Epic này không có bộ ảnh nhiều tấm (Q6).
- "Hợp cho tối đa N khách" là 3 khách với xe 4 chỗ và 6 khách với xe 7 chỗ, để còn chỗ cho hành lý (Q8). Số nằm trong chuỗi giao diện, không chỉnh trong admin; Epic 7 (đội xe) có thể chuyển nó vào admin.
- **Liên hệ:**
  - trang có các nút liên hệ đã có, mở kênh như ở header, không có tin soạn sẵn: tin soạn sẵn từ trang tuyến là việc của Epic 8;
  - trên điện thoại, một thanh cố định ở đáy màn hình giữ các nút đó, chỉ ở trang tuyến (Q11). Thiết kế của intake có thanh này, còn "nút liên hệ nổi" của cả site là việc của Epic 8: Epic 8 thay thanh này bằng nút nổi chung.
- **Cuối trang:**
  - có tối đa 3 thẻ tuyến khác cùng điểm đi, theo thứ tự của admin;
  - có link tới tuyến chiều ngược lại, khi tuyến đó có.

Tiêu chí:

- AC16: Given tuyến hiện ở ngôn ngữ trang, When mở trang của nó ở điện thoại 390 px, Then màn hình đầu có:
  - ảnh bìa, hay dải màu `ld-photo` khi tuyến chưa có ảnh bìa, không có ảnh vỡ và trang không lỗi;
  - tên tuyến, là H1 duy nhất của trang;
  - quãng đường và thời gian;
  - giá "từ", là giá thấp nhất trong các loại xe có giá, kèm USD (story Giá bằng VND và USD).
- AC17: Given cùng trang, When xem khối giá, Then có một thẻ cho mỗi loại xe có giá. Mỗi thẻ có:
  - tên loại xe (4 chỗ, 7 chỗ);
  - giá VND và giá USD;
  - "hợp cho tối đa 3 khách" với xe 4 chỗ, hay "6 khách" với xe 7 chỗ.
- AC18: Given tuyến có giá gồm và giá không gồm ở ngôn ngữ trang, When xem, Then hai danh sách hiện thành hai phần, theo thứ tự bạn nhập; mỗi mục có dấu ✓ (gồm) hay ✗ (không gồm). Danh sách nào trống thì phần đó không hiện.
- AC19: Given tuyến có điểm dừng, When xem, Then các điểm dừng hiện theo thứ tự bạn đặt, mỗi điểm có ảnh nhỏ (dải màu `ld-photo` khi địa điểm chưa có ảnh), tên và mô tả ngắn của địa điểm ở ngôn ngữ trang; mô tả trống thì chỉ có tên. Given tuyến không có điểm dừng, Then trang không có khối này.
- AC20: Given trang tuyến, When cuộn tới cuối, Then có:
  - link tới tuyến chiều ngược lại, khi tuyến đó hiện ở ngôn ngữ trang;
  - tối đa 3 thẻ tuyến khác cùng điểm đi;
  - dải kêu gọi với các nút liên hệ đã có.
- AC21: Given điện thoại 390 px, When cuộn trang tuyến, Then thanh cố định ở đáy với các nút liên hệ đã có luôn thấy, và không che nội dung cuối trang. When bấm một nút liên hệ ở trang tuyến, Then kênh mở ngay, và web gửi `generate_lead` như AC36 của PCAR-8, với `lead_location` riêng cho mỗi vị trí mới; sa đặt tên các giá trị này trong plan.
- AC22: Given web đã hiện danh sách tuyến và trang của một tuyến, When api không trả lời, Then hai trang đó vẫn trả 200 với dữ liệu cuối cùng web lấy được, như AC25 của PCAR-8.

### Story: Đón sân bay

Là khách đến bằng máy bay, tôi muốn biết tài xế đón ở đâu, chờ bao lâu và chuyến bay trễ thì sao, để yên tâm đặt xe. Màn hình: khối đón sân bay của trang tuyến.

Quyết định:

- **Đoạn "Đón sân bay":**
  - bạn soạn một lần cho mỗi sân bay, trong admin Địa điểm, ở từng ngôn ngữ (Q2);
  - đoạn có 3 mục: tài xế đợi ở đâu, chờ bao lâu, chuyến bay trễ thì sao;
  - mọi tuyến đi từ sân bay đó hiện cùng đoạn này.
- Chờ miễn phí bao lâu là chính sách của bạn: nó nằm trong chữ bạn soạn, không nằm trong code.
- Tuyến tới sân bay (tiễn sân bay) không có khối này ở Epic này.

Tiêu chí:

- AC23: Given tuyến có điểm đi là một sân bay, và sân bay đó có đoạn "Đón sân bay" ở ngôn ngữ trang, When mở trang tuyến, Then có khối "Đón sân bay" với 3 bước theo thứ tự trên, chữ của bạn. Given điểm đi không phải sân bay, hay sân bay chưa có đoạn này ở ngôn ngữ đó, Then trang không có khối này.

### Story: Giá bằng VND và USD

Là khách, tôi muốn thấy giá bằng VND kèm giá USD khoảng, để hiểu chi phí bằng tiền quen thuộc.

Quyết định:

- **Giá USD:**
  - bằng giá VND chia cho tỷ giá, làm tròn tới đô la; nửa đô la làm tròn lên;
  - viết sau giá VND, có dấu `~` phía trước để ghi là giá khoảng.
- Số và tiền viết theo quy ước của ngôn ngữ trang, như `1.200.000 ₫` ở `/vi` và `₫1,200,000` ở `/en`.

Tiêu chí:

- AC24: Given tỷ giá 26.000 ₫ cho 1 USD, When xem giá 1.200.000 ₫ ở thẻ tuyến hay ở trang tuyến, Then:
  - giá VND viết theo quy ước của ngôn ngữ trang;
  - giá USD là khoảng 46 đô la, có dấu `~` và ký hiệu `$`;
  - giá 1.313.000 ₫ cho khoảng 51 đô la (50,5 làm tròn lên).

  Given tuyến không có giá của một loại xe, Then loại đó không hiện ở thẻ, ở khối giá hay ở giá "từ": không có dòng trống, "0 ₫" hay "Liên hệ".
- AC25: Given chưa có tỷ giá trong admin, When xem giá, Then chỉ có giá VND, không có giá USD nào.

### Story: Trang tuyến trên Google

Là khách, tôi muốn tìm thấy trang của tuyến trên Google bằng ngôn ngữ của tôi. Chữ, từ khóa, title, mô tả và JSON-LD của từng trang theo mục SEO của SPEC này, do seo viết.

Quyết định:

- **Bản dịch thiếu:** trang tuyến chỉ có ở các ngôn ngữ có bản dịch Đã đăng (ADR-0005):
  - ngôn ngữ khác trả 404, và không có trong sitemap hay hreflang;
  - web không hiện bản tiếng Anh thay chỗ.
- **Bộ chọn ngôn ngữ** trên trang tuyến đưa tới trang của cùng tuyến ở ngôn ngữ đã chọn, theo slug của ngôn ngữ đó. Ngôn ngữ chưa có bản dịch thì đưa tới danh sách tuyến của ngôn ngữ đó, thay vì tới trang 404 (AC28; Q10).
- **Đổi slug:** đổi slug của một bản Đã đăng thì URL cũ chuyển 308 tới URL mới (ADR-0004). Epic này làm bảng chuyển hướng của tuyến.
- Danh sách tuyến có ở cả 6 ngôn ngữ.
- Theo quyết định của story CI chặn ngưỡng của PCAR-8, mỗi Epic thêm trang đích chính của nó vào các trang đo của CI; ở Epic này là trang tuyến.

Tiêu chí:

- AC26: Given tuyến có bản dịch Đã đăng ở `en`, `ko` và `fr`, When đọc HTML của từng bản, Then có:
  - `<html lang>` của ngôn ngữ đó;
  - title và meta description của bản dịch đó;
  - canonical trỏ chính nó;
  - hreflang chỉ tới 3 bản đó, cùng `x-default` theo mục SEO;
  - Open Graph và JSON-LD theo mục SEO.
- AC27: Given cùng tuyến chưa có bản dịch `vi` Đã đăng, When mở `/vi/routes/<slug>`, hay mở một slug không có, Then nhận trang 404 của Lantern Drivers (USR-ERR01), với mã 404 trong response và `noindex`.
- AC28: Given trang của tuyến đó ở `/en`, When chọn 한국어 ở bộ chọn ngôn ngữ, Then sang `/ko/routes/<slug tiếng Hàn>`. When chọn Tiếng Việt, Then sang `/vi/routes`.
- AC29: Given host được lập chỉ mục, When đọc `/sitemap.xml`, Then sitemap có:
  - danh sách tuyến ở 6 ngôn ngữ;
  - mỗi trang tuyến ở các ngôn ngữ có bản dịch Đã đăng;
  - với mỗi URL, các bản ngôn ngữ khác của nó.

  Tuyến Ẩn, bản Nháp và slug cũ không có trong sitemap.
- AC30: Given bản `en` Đã đăng có slug `da-nang-to-hoi-an`, When bạn đổi slug thành `da-nang-to-hoi-an-private-car` và lưu, Then trong 30 giây `/en/routes/da-nang-to-hoi-an` trả 308 tới `/en/routes/da-nang-to-hoi-an-private-car`, và sitemap chỉ có slug mới.
- AC31: Given trang tuyến, When đọc HTML của response mà không chạy JS, Then giá, giá gồm và không gồm, điểm dừng và đoạn đón sân bay đều có trong đó.
- AC32: Given một PR, When CI chạy check Lighthouse và check độ mượt của PCAR-8 (AC39, AC40 của PCAR-8), Then:
  - các trang đo có thêm một trang tuyến ở `/en`, với dữ liệu thử của stub api, ở mobile và desktop, cùng các ngưỡng đó;
  - trang chủ `/en` và `/ja`, nay có thanh nhắn tin, vẫn đạt mọi ngưỡng.

### Story: Ngôn ngữ và accessibility của các trang mới

Là khách, tôi muốn đọc và dùng các trang mới ở ngôn ngữ của tôi, bằng mọi cách nhập, như các trang đã có.

Tiêu chí:

- AC33: Given các trang và khối mới của Epic ở cả 6 ngôn ngữ, When render, Then:
  - không chuỗi giao diện nào hiện thành tên khóa thô, hay bằng tiếng Anh thay cho ngôn ngữ trang, trừ tên riêng (như AC17 của PCAR-8);
  - các trang `/ko`, `/zh`, `/ja` không tải file font CJK nào (AC16 của PCAR-8).
- AC34: Given các trang sau, When chạy axe, Then không có lỗi nào:
  - trang danh sách tuyến, trang tuyến và trang chủ có thanh nhắn tin, ở 4 tổ hợp Mặc định sáng, Mặc định tối, Giáng sinh sáng, Giáng sinh tối;
  - các trang mới của admin, ở sáng và tối.

  Mọi phần bấm được dùng được bằng bàn phím và có vòng focus thấy rõ; vùng bấm ít nhất 44 px trên điện thoại.

### Story: Địa điểm trong admin

Là chủ nhà xe, tôi muốn nhập mỗi địa điểm một lần, như thành phố, sân bay hay điểm tham quan, để dùng cho nhiều tuyến mà không phải gõ lại tên ở 6 ngôn ngữ. Màn hình: trang Địa điểm của admin (ux đặt mã trong vùng ROUT); mục "Địa điểm" của sidebar nằm ngay dưới "Tuyến xe" ở nhóm Nội dung (quyết định "Sidebar" của story Tuyến xe trong admin).

Quyết định:

- **Địa điểm là một danh mục riêng của admin** (Q2). Tuyến chọn điểm đi, điểm đến và điểm dừng từ danh mục này. Nhờ vậy:
  - gợi ý của thanh nhắn tin, việc nhận ra sân bay, link chiều ngược lại và thẻ cùng điểm đi dựa trên cùng một địa điểm;
  - đoạn "Đón sân bay" soạn một lần cho mỗi sân bay, không phải cho mỗi tuyến;
  - tên không phải gõ lại ở 6 ngôn ngữ cho mỗi tuyến.
- **Một địa điểm có:**
  - tên ở cả 6 ngôn ngữ, bắt buộc;
  - dấu "sân bay";
  - một ảnh, và mô tả ngắn ở từng ngôn ngữ, không bắt buộc; web dùng chúng khi địa điểm là điểm dừng;
  - với sân bay: đoạn "Đón sân bay" ở từng ngôn ngữ, gồm đủ 3 mục hay để trống cả 3.
- Giao diện của admin giữ tiếng Việt và tiếng Anh như PCAR-8; 6 ngôn ngữ là của nội dung. Admin không có nút dịch tự động: bạn dịch bằng AI bên ngoài rồi dán vào, như quyết định của PCAR-8 (Q13).
- Địa điểm không có trang riêng trên web.

Tiêu chí:

- AC35: Given bạn đã đăng nhập admin, When mở Địa điểm, Then thấy danh sách địa điểm, với tên và dấu sân bay của từng địa điểm. When thêm một địa điểm với tên ở 6 ngôn ngữ, dấu sân bay, ảnh và mô tả ngắn, rồi lưu, Then admin hiện "Đã lưu lúc <giờ>", và địa điểm có trong danh sách. Khi thiếu tên ở một ngôn ngữ, ô đó báo lỗi và không gì được lưu.
- AC36: Given một sân bay, When nhập đủ 3 mục của đoạn "Đón sân bay" ở một ngôn ngữ và lưu, Then trong 30 giây, trang của mọi tuyến đi từ sân bay đó ở ngôn ngữ đó hiện chữ mới (AC23). Khi chỉ nhập 1 hay 2 trong 3 mục ở một ngôn ngữ, admin báo lỗi và không gì được lưu.
- AC37: Given địa điểm đang là điểm đi, điểm đến hay điểm dừng của một tuyến, When bấm xóa, Then admin không xóa, và nêu tên các tuyến đó. Địa điểm không tuyến nào dùng thì xóa được. Khi bạn sửa tên một địa điểm, trong 30 giây web hiện tên mới ở mọi chỗ dùng nó.

### Story: Tuyến xe trong admin

Là chủ nhà xe, tôi muốn thêm, sửa, ẩn tuyến ở 6 ngôn ngữ trong admin, với giá, điểm dừng, ảnh và nội dung, để cập nhật web mà không cần dev. Màn hình: các trang Tuyến xe của admin (ux đặt mã trong vùng ROUT).

Quyết định:

- **Một tuyến có:**
  - điểm đi và điểm đến, là hai địa điểm khác nhau;
  - quãng đường (km) và thời gian (phút);
  - giá xe 4 chỗ và giá xe 7 chỗ, bằng VND; mỗi giá để trống được;
  - ảnh bìa, không bắt buộc (quyết định "Ảnh" dưới đây);
  - các điểm dừng, theo thứ tự;
  - trạng thái Hiện hay Ẩn;
  - thứ tự trên web.
- **Mỗi ngôn ngữ có một bản dịch, gồm:**
  - slug;
  - tên tuyến, là H1 của trang;
  - title và meta description;
  - đoạn giới thiệu;
  - giá gồm và giá không gồm, mỗi dòng một mục;
  - trạng thái Nháp hay Đã đăng.

  seo nêu giới hạn độ dài và hướng dẫn nhập ở mục SEO.
- **Trường bắt buộc** (bạn đồng ý câu Q4 của `design.md` ngày 2026-12-12):
  - phần chung của tuyến: điểm đi, điểm đến, quãng đường và thời gian bắt buộc, kể cả khi tuyến Ẩn;
  - bản dịch Đã đăng: slug, tên tuyến, title và meta description bắt buộc; bản Nháp lưu được khi còn thiếu chúng, và chúng được kiểm khi bản chuyển sang Đã đăng;
  - không bắt buộc: đoạn giới thiệu, giá gồm và giá không gồm (phần trống không hiện, AC18), và ảnh bìa (quyết định "Ảnh");
  - tuyến Hiện cần ít nhất một giá (AC41).
- **Giá gồm và giá không gồm** soạn riêng cho từng tuyến, không có danh sách chung cho mọi tuyến, vì phí cầu đường, vé tham quan và ghế trẻ em khác nhau theo tuyến (Q13). Nếu việc nhập lặp lại quá nhiều, một item sau thêm nút "chép từ tuyến khác".
- Tuyến mới ở trạng thái Ẩn. Admin không xóa tuyến: bạn Ẩn tuyến thay cho xóa, để URL đã lập chỉ mục không mất bản ghi.
- **Ảnh (Q6):**
  - mỗi tuyến tối đa một ảnh bìa, và mỗi địa điểm tối đa một ảnh, dùng khi nó là điểm dừng; không có bộ ảnh nhiều tấm ở Epic này;
  - cả hai không bắt buộc, kể cả khi tuyến Hiện: chưa có ảnh thì web hiện dải màu `ld-photo` thay ảnh (quyết định "Ảnh" của story Trang của một tuyến);
  - tải lên từ máy, dạng JPEG, PNG hay WebP, tối đa 10 MB;
  - web hiện bản đã thu nhỏ và nén;
  - chữ thay thế của ảnh lấy từ tên tuyến và tên địa điểm ở ngôn ngữ trang; admin không có ô nhập riêng cho nó. seo có thể đề xuất cách khác ở mục SEO;
  - sa chọn nơi lưu và cách nén, và viết ADR trong plan. ADR tính tới đĩa VPS (ngày 2026-12-11 còn khoảng 8,4 GB trống, đã dùng 78%) và ước lượng dung lượng của MVP; không giữ file gốc khi bản nén đã đủ dùng. Epic 7 dùng lại nơi lưu này;
  - trang Ảnh và video của admin (F10) vẫn chưa làm.
- Mỗi lần lưu, web đổi theo trong 30 giây, không build lại, theo cách của theme dịp lễ ở PCAR-8.
- **Sidebar:** nhãn nhóm Nội dung hiện cùng mục đầu tiên của nhóm (AC8, AC10 của PCAR-8). Epic này:
  - thêm vào nhóm Nội dung mục "Tuyến xe", rồi mục "Địa điểm" ngay dưới nó, vì bạn nhập địa điểm trước khi tạo tuyến (bạn đồng ý câu Q1 của `design.md` ngày 2026-12-12);
  - thêm mục "Tỷ giá" vào nhóm Cài đặt.

Tiêu chí:

- AC38: Given bạn đã đăng nhập admin, ở desktop 1440 px và ở điện thoại 390 px, When xem sidebar, Then:
  - nhóm Nội dung hiện, với mục "Tuyến xe" rồi mục "Địa điểm" ngay dưới nó;
  - nhóm Cài đặt có thêm mục "Tỷ giá";
  - bấm mục "Địa điểm" thì mở trang Địa điểm, ở cả desktop 1440 px và điện thoại 390 px;
  - các mục chưa có trang vẫn chưa hiện.
- AC39: Given có tuyến, When mở Tuyến xe, Then mỗi tuyến một dòng, theo thứ tự trên web, với "điểm đi → điểm đến", giá 4 chỗ, giá 7 chỗ, trạng thái Hiện hay Ẩn, và các ngôn ngữ Đã đăng. When đổi thứ tự hai tuyến và lưu, Then trong 30 giây danh sách tuyến của web theo thứ tự mới.
- AC40: Given trang thêm tuyến, When nhập đủ các trường ở Quyết định, với bản `en` Đã đăng, rồi lưu, Then admin hiện "Đã lưu lúc <giờ>", và tuyến mới ở trạng thái Ẩn. When chuyển nó sang Hiện, Then trong 30 giây:
  - `/en/routes/<slug>` hiện trang của tuyến;
  - tuyến có trong danh sách, footer và gợi ý của thanh nhắn tin.
- AC41: Given trang thêm hay sửa tuyến, When lưu với một trong các lỗi sau, Then ô sai báo lỗi bằng ngôn ngữ của admin, và không gì được lưu:
  - điểm đi trùng điểm đến;
  - giá không phải số nguyên từ 1.000 tới 100.000.000 ₫;
  - tuyến Hiện mà không có giá nào;
  - slug có ký tự khác chữ thường không dấu, số và gạch ngang;
  - slug trùng slug của một tuyến khác ở cùng ngôn ngữ;
  - tuyến thiếu điểm đi, điểm đến, quãng đường hay thời gian;
  - bản Đã đăng thiếu slug, tên tuyến, title hay meta description;
  - ảnh không phải JPEG, PNG hay WebP, hoặc lớn hơn 10 MB.

  Given bản Đã đăng để trống đoạn giới thiệu, giá gồm và giá không gồm, và tuyến Hiện chưa có ảnh bìa, When lưu, Then admin lưu được, không ô nào báo lỗi.
- AC42: Given tuyến hiện ở `/en`, When đổi giá 7 chỗ và lưu, Then trong 30 giây thẻ tuyến, khối giá và giá "từ" hiện giá mới, không build lại hay deploy.
- AC43: Given tuyến đang Hiện, When chuyển sang Ẩn và lưu, Then trong 30 giây:
  - trang của tuyến trả 404 ở mọi ngôn ngữ;
  - tuyến không còn trong danh sách, footer, gợi ý của thanh nhắn tin, thẻ tuyến khác và sitemap.

  Chuyển lại Hiện thì mọi thứ trở lại, với cùng URL. Đổi bản dịch của một ngôn ngữ về Nháp thì chỉ ngôn ngữ đó như vậy.
- AC44: Given yêu cầu ghi tuyến, địa điểm, ảnh hay tỷ giá gửi tới api, When api nhận, Then:
  - không có token đăng nhập của admin: trả 401, và không gì đổi;
  - token hợp lệ mà thiếu quyền: trả 403, và không gì đổi;

  như AC26 của PCAR-8.

### Story: Tỷ giá USD trong admin

Là chủ nhà xe, tôi muốn đặt tỷ giá USD trong admin, để giá USD trên web theo đúng tỷ giá tôi chọn. Màn hình: trang Tỷ giá của nhóm Cài đặt (ux đặt mã trong vùng SET).

Quyết định:

- Tỷ giá có một trang riêng "Tỷ giá" trong nhóm Cài đặt, với một ô và nút lưu (Q7). Intake đề xuất đặt ở ADM-SET01, nhưng ADM-SET01 là trang Theme dịp lễ, nên tỷ giá không nằm trên trang đó.
- Tỷ giá là số đồng cho 1 USD, một số nguyên. Bạn tự cập nhật; web không gọi API tỷ giá.
- Để trống thì web chỉ hiện VND (AC25). Production bắt đầu với tỷ giá trống, cho tới khi bạn đặt.

Tiêu chí:

- AC45: Given trang Tỷ giá, When nhập 26.000 và lưu, Then admin hiện "Đã lưu lúc <giờ>", và trong 30 giây mọi giá USD trên web tính theo 26.000. When xóa trống ô và lưu, Then trong 30 giây web chỉ hiện VND. When nhập một số không phải số nguyên từ 10.000 tới 100.000, Then ô báo lỗi, và tỷ giá cũ giữ nguyên.

### Nền dữ liệu và dữ liệu thử

Phần này để QA kiểm được mọi tiêu chí trên Development, trước khi bạn nhập dữ liệu thật.

Quyết định:

- Epic này tạo `app.locales` (6 dòng, khớp `src/config/i18n.ts` của web) và các bảng bản dịch đầu tiên, theo ADR-0005. sa chốt lược đồ trong plan.
- **Dữ liệu thử:**
  - chỉ chạy trên Development, bằng seed như kênh liên hệ thử của PCAR-8 (NFR19 của PCAR-8). Staging và Production không có tuyến, địa điểm hay tỷ giá nào cho tới khi bạn nhập;
  - ảnh thử là ảnh giữ chỗ tự tạo, như dải màu có chữ "Ảnh thử"; không dùng ảnh có bản quyền của ai;
  - giá thử là số tròn, không phải giá thật của bạn;
  - chữ của 6 ngôn ngữ dịch bằng AI.

Tiêu chí:

- AC46: Given Development, When mở web và admin, Then có dữ liệu thử đủ để kiểm mọi tiêu chí của Epic:
  - các địa điểm Đà Nẵng, Hội An, Huế và Sân bay Đà Nẵng; Sân bay Đà Nẵng có dấu sân bay và đoạn "Đón sân bay" ở 6 ngôn ngữ;
  - vài điểm dừng có ảnh, như đèo Hải Vân và Lăng Cô;
  - các tuyến Đà Nẵng → Hội An, Hội An → Đà Nẵng, Huế → Hội An (có điểm dừng) và Sân bay Đà Nẵng → Hội An, Đã đăng ở 6 ngôn ngữ;
  - tuyến Đà Nẵng → Huế, chỉ có giá 4 chỗ;
  - một tuyến Ẩn, và một tuyến chưa có bản dịch `vi`;
  - một tỷ giá thử.

### Non-functional requirements

Phần của sa, áp cho mọi item của Epic. Mã NFR1, NFR2… là của Epic này; NFR của PCAR-8 ghi rõ "của PCAR-8", và vẫn áp cho mọi item. Check chặn trong CI vẫn là AC39–AC41 của PCAR-8, với trang đo mới của AC32. Plan nói cách làm ở cổng ②.

#### Performance

- NFR1. **Trang không chờ api** (NFR3 của PCAR-8). Danh sách tuyến, trang tuyến, sitemap, và phần tuyến của mọi trang (gợi ý của thanh nhắn tin, cột "Popular routes") đọc dữ liệu qua hàm `'use cache'` có tag, như cấu hình thương hiệu. HTML ra khỏi server trong ≤ 200 ms ở p95, đo tại container. Cache tự hết sau 15 phút làm lưới đỡ.
- NFR2. **Web đổi trong 30 giây** (AC30, AC36, AC37, AC39, AC40, AC42, AC43, AC45).
  - Mỗi API ghi của admin, sau khi transaction commit, gọi webhook làm mới của web như NFR5 của PCAR-8: thử lại tối đa 3 lần trong 30 giây, không bắt admin chờ.
  - Tag là tên cố định, có trong danh sách cho phép của cả api và web (NFR12 của PCAR-8), không mang id hay chữ của request. Ở quy mô MVP, dưới 100 tuyến, một lần lưu làm mới mọi trang có tuyến là đủ. Plan đặt tên tag.
  - Lúc api khởi động, webhook làm mới cả các tag mới, như tag của PCAR-8.
  - API ghi trả lời trong ≤ 1 giây ở p95, không tính xử lý ảnh (NFR7).
- NFR3. **Khi api lỗi** (AC22; mục Rendering and Caching của `system-design.md` PCAR-8).
  - Web gọi api với timeout 2 giây, không thử lại khi dựng trang (NFR6 của PCAR-8). Web giữ bản tốt cuối cùng của danh sách tuyến và của từng trang tuyến; bản đó không hết hạn vì lỗi, và web hỏi lại api sau ≤ 60 giây.
  - Chưa lấy được bản nào, như ngay sau khi deploy web mà api đang tắt: danh sách tuyến, trang tuyến và sitemap trả mã 5xx, như trang lỗi của PCAR-8 (500, `noindex`). Không trả 404, và không trả trang "chưa có tuyến" với mã 200: Google giữ trang đã lập chỉ mục qua một lỗi server ngắn, nhưng bỏ trang 404. `system-design.md` đề xuất 503 có `Retry-After`; App Router không có hàm nào đặt mã 503 cho một trang, như `notFound()` đặt mã 404, nên 500 là đủ.
  - Các trang khác, như trang chủ, vẫn trả 200 như AC25 của PCAR-8: thanh nhắn tin có gợi ý trống, và footer không có cột "Popular routes".
- NFR4. **Thanh nhắn tin không làm chậm trang chủ** (AC1, AC32).
  - Thanh là HTML của server; chỉ phần cần bấm là client component. Không thêm thư viện. JS mà thanh thêm vào `/en` ≤ 10 KB sau nén, và trang vẫn trong ngân sách NFR4 của PCAR-8.
  - Client chỉ nhận chuỗi của tin ở ngôn ngữ trang, cộng chuỗi của dòng tóm tắt tiếng Anh, không nhận đủ 6 ngôn ngữ.
  - Gợi ý là một `datalist` trong HTML. Tên tiếng Anh của các địa điểm đó, cho dòng tóm tắt, và tên các sân bay, cho AC5, đi cùng HTML; chỉ địa điểm của tuyến hiện ở ngôn ngữ trang.
  - H1 vẫn là LCP. CLS vẫn 0: dòng lỗi của ô Thời gian đón chỉ hiện sau khi bấm.
- NFR5. **Ảnh trên web** (AC13, AC16, AC19, AC32).
  - Trình duyệt nhận ảnh qua `next/image` của web: WebP, hay AVIF nếu plan chọn sau khi đo CPU của VPS, theo `sizes` và `srcset`. Ảnh nào cũng có `width` và `height`, hay `aspect-ratio`, để CLS 0.
  - Ảnh trong màn hình đầu không lazy; mọi ảnh khác lazy. Mỗi trang chỉ một ảnh có `fetchpriority="high"`: ảnh bìa của trang tuyến, hay ảnh của thẻ đầu ở danh sách tuyến.
  - Ảnh LCP ≤ 120 KB ở bản mà Lighthouse mobile tải, như mục Media Pipeline của `system-design.md` PCAR-8.
  - URL của ảnh đổi khi ảnh đổi, nên ảnh đã tối ưu được cache lâu ở trình duyệt mà không hiện ảnh cũ.
  - Cache ảnh đã tối ưu nằm ở `.next/cache` của container và mất khi deploy: lần đầu mỗi cỡ ảnh sau deploy tốn CPU của VPS. Chấp nhận ở MVP, như `system-design.md`.
- NFR6. **Danh sách và trang tuyến.**
  - Không thêm JS phía khách ngoài các component đã có, như bộ chọn ngôn ngữ và nút liên hệ có sự kiện `generate_lead`.
  - Hàng vuốt ngang và xe chạy dọc điểm dừng là CSS thuần, chỉ animate `transform`, và đứng yên khi máy giảm chuyển động (NFR7 của PCAR-8). Thanh liên hệ cố định có nền đặc, không blur.
  - Danh sách tuyến không phân trang vẫn đạt mọi ngưỡng với 60 tuyến. Quá số đó, một Epic sau thêm phân trang.
- NFR7. **Xử lý ảnh tải lên.**
  - Trên VPS, api xử lý xong một ảnh 10 MB trong ≤ 5 giây, trong cùng request lưu.
  - api giải mã ảnh ở độ phân giải thu nhỏ, như source subsampling của ImageIO, để một ảnh không chiếm quá 150 MB bộ nhớ. Container của api có 768 MB, và heap tối đa 75% của nó (`apps/api/Dockerfile`).
- NFR8. **Đo trong CI** (AC32).
  - Stub api có một tuyến đủ các khối: hai giá, giá gồm và không gồm, đón sân bay, hai điểm dừng có ảnh.
  - Ảnh bìa của tuyến đó là ảnh tự tạo, có độ chi tiết như ảnh chụp, không phải dải màu phẳng, để Lighthouse đo LCP với ảnh nặng như thật. Không dùng ảnh có bản quyền.
  - Stub đã có số WhatsApp, nên trang chủ `/en` và `/ja` được đo cùng thanh nhắn tin.

#### Security

- NFR9. **API đọc công khai** (NFR10 của PCAR-8, ADR-0005, ADR-0006).
  - `GET` dưới `/api/v1/`, không cần token, một ngôn ngữ mỗi lần.
  - Chỉ trả tuyến Hiện có ít nhất một giá, và bản dịch Đã đăng. Danh sách slug của các ngôn ngữ khác, cho hreflang và bộ chọn ngôn ngữ, chỉ có bản Đã đăng.
  - Không trả trường của admin: trạng thái Nháp, tuyến Ẩn, `updated_by`.
  - Slug và mã ngôn ngữ được kiểm định dạng trước khi truy vấn; ngôn ngữ phải có trong `app.locales`.
- NFR10. **API ghi của admin** (AC44).
  - Dưới `/api/v1/admin/`, token như ADR-0001. Mỗi nhóm việc có một quyền riêng (tuyến, địa điểm, ảnh, tỷ giá), thêm bằng migration và gán cho vai trò `ADMIN`. Matcher của chúng đứng trước `/api/**`. Thiếu token là 401, thiếu quyền là 403, đều trả problem+json, và không gì đổi. Plan đặt tên quyền.
  - api kiểm mọi trường ở biên, theo đúng luật của AC41 và AC45, dù admin đã kiểm.
  - Mỗi trường chữ có giới hạn cứng, cao hơn hướng dẫn của seo. Admin đặt `maxlength` theo đó, nên bạn không gặp lỗi này khi nhập bình thường:

    | Trường | Tối đa |
    |---|---|
    | Slug | 100 ký tự |
    | Tên tuyến, title | 120 ký tự |
    | Meta description | 320 ký tự |
    | Đoạn giới thiệu | 5.000 ký tự |
    | Giá gồm, giá không gồm | 30 dòng mỗi danh sách, 200 ký tự mỗi dòng |
    | Tên địa điểm | 100 ký tự |
    | Mô tả ngắn của địa điểm | 300 ký tự |
    | Mỗi mục của đoạn "Đón sân bay" | 1.000 ký tự |
    | Điểm dừng | 20 mỗi tuyến |
    | Quãng đường, thời gian | 1 tới 2.000 km, 1 tới 2.880 phút |

  - DB giữ lớp chặn thứ hai bằng CHECK: định dạng slug, khoảng của giá, tỷ giá, quãng đường và thời gian, điểm đi khác điểm đến.
  - **Lưu đè:** mỗi bản ghi có `version` (`@Version` của `BaseEntity`). Khi tuyến hay địa điểm đã được lưu ở tab khác từ lúc bạn mở form, api trả 409 và không ghi gì; admin báo "Tuyến này đã được sửa ở nơi khác. Tải lại trang rồi sửa lại." (với địa điểm, chữ "Địa điểm này"). Nhờ vậy một lần lưu không xóa mất bản dịch vừa nhập ở tab khác.
- NFR11. **Nội dung là chữ thuần.** Mọi chữ nhập ở admin lưu và hiện như chữ thuần, không HTML hay Markdown. Web hiện chúng qua React, tự thoát ký tự, và tách đoạn ở dòng trống; không dùng `dangerouslySetInnerHTML`. JSON-LD thoát ký tự `<` (NFR11 của PCAR-8).
- NFR12. **Link WhatsApp của thanh nhắn tin** (AC2, AC11).
  - Số lấy từ kênh WhatsApp của cấu hình, đã có CHECK E.164 (NFR11 của PCAR-8). Link là `https://wa.me/<số>?text=<tin>`, với tin qua `encodeURIComponent`. Chữ khách nhập chỉ đi vào tham số `text`.
  - Tab mới mở bằng `window.open` với `noopener,noreferrer`.
  - Ô Từ và ô Đến tối đa 100 ký tự (`maxlength`), nên link dài nhất, với chữ CJK, dưới 8 KB, trong giới hạn của mọi trình duyệt.
  - Chữ khách nhập không rời trình duyệt theo đường nào khác: không gửi tới web, api, log, GA4 hay Google Ads (NFR20 của PCAR-8).
- NFR13. **Ảnh tải lên** (AC41).
  - Chỉ nhận JPEG, PNG và WebP, nhận ra theo các byte đầu của file, không theo đuôi file hay `Content-Type`. Không nhận SVG, GIF hay HEIC.
  - Tối đa 10 MB, ở multipart của Spring và ở Caddy của admin.
  - Tối đa 50 megapixel và cạnh dài 10.000 px, đọc từ header trước khi giải mã, để một file nhỏ có kích thước khổng lồ không làm api hết bộ nhớ. Ảnh vượt thì api trả lỗi của ô ảnh, và admin hiện nó như lỗi 10 MB.
  - api giải mã rồi mã hóa lại mọi ảnh: xoay theo EXIF, chuyển về sRGB, rồi bỏ mọi metadata (EXIF, GPS, XMP). Ảnh chụp bằng điện thoại vì vậy không mang vị trí chụp, và file lạ giả dạng ảnh không đi qua.
  - Ảnh phục vụ với `Content-Type` của bản đã mã hóa và `X-Content-Type-Options: nosniff`.
- NFR14. **Web chỉ tối ưu ảnh của chính nó.**
  - `next/image` chỉ nhận đường dẫn ảnh của sản phẩm, do plan đặt. Plan gỡ `picsum.photos` của template khỏi `images.remotePatterns`, và `next/image` không nhận SVG.
  - CSP `img-src` của web giữ nguyên, vì trình duyệt chỉ thấy ảnh trên host của web.
  - CSP của admin chỉ thêm `blob:` vào `img-src`, cho ảnh xem trước của file vừa chọn.

#### Data and retention

- NFR15. **Lược đồ** (ADR-0005). Plan chốt lược đồ.
  - Gồm: `app.locales` (6 dòng khớp `src/config/i18n.ts` của web); bảng gốc và bảng bản dịch của tuyến và của địa điểm; điểm dừng có thứ tự; bảng chuyển hướng slug; nơi lưu ảnh; tỷ giá.
  - Giá theo loại xe lưu sao cho Epic 7 thêm loại xe mà không đổi hay xóa cột có sẵn, như một bảng giá theo mã loại xe, thay cho hai cột cố định.
  - Tiền là số nguyên: VND tính bằng đồng, tỷ giá là số đồng cho 1 USD. Không dùng số thực ở DB, api hay web.
  - Điểm đi, điểm đến và điểm dừng trỏ tới địa điểm bằng khóa ngoại `ON DELETE RESTRICT`, lớp chặn thứ hai của AC37.
- NFR16. **Migration chỉ thêm** (NFR18 của PCAR-8). Flyway từ V22: tạo bảng, thêm dòng, thêm quyền, thêm cột cho phép NULL; không đổi hay xóa gì có sẵn. Bản trước vẫn chạy trên lược đồ mới trong lúc deployer chuyển bản và sau một lần rollback, khi các bảng mới nằm yên. 6 dòng `app.locales` nằm trong migration, giống ở mọi môi trường. Tuyến, địa điểm, giá và tỷ giá không nằm trong migration (Boundaries).
- NFR17. **Một lần lưu là một transaction** (AC36, AC41). Tuyến, 6 bản dịch, điểm dừng và ảnh bìa đã chọn lưu cùng lúc; lỗi thì không gì đổi. Địa điểm cũng vậy. Đổi slug của một bản Đã đăng thì slug cũ vào bảng chuyển hướng trong cùng transaction.
- NFR18. **Chuyển hướng slug** (AC30, ADR-0004).
  - Một bước: slug cũ chuyển 308 thẳng tới slug đang dùng, kể cả khi đổi slug nhiều lần.
  - Slug cũ giữ vô thời hạn. Một slug là duy nhất trong một ngôn ngữ, tính cả slug cũ: khi một tuyến khác lấy lại một slug cũ, dòng chuyển hướng của nó bị bỏ, và slug đang dùng thắng.
  - Tuyến Ẩn, hay bản Nháp: slug cũ của nó trả 404, như slug đang dùng (AC43).
- NFR19. **Nơi lưu ảnh** (quyết định "Ảnh" của story Tuyến xe trong admin; ADR ở cổng ②).
  - Deployer của kit chạy mỗi bản app trong một container mới, không có volume, và chỉ sao lưu database. Vì vậy ảnh không nằm trong filesystem của container app. Nơi lưu giữ ảnh qua mỗi lần deploy và rollback, và nằm trong bản sao lưu của Production (NFR23 của PCAR-8, Epic 3).
  - Mỗi ảnh giữ một bản đã chuẩn hóa: cạnh dài ≤ 2.048 px, JPEG chất lượng khoảng 82, sRGB, không metadata, thường 300–600 KB. Không giữ file gốc. Web tạo các cỡ nhỏ hơn từ bản này (NFR5).
  - Ước lượng của MVP: khoảng 30 ảnh bìa tuyến và 40 ảnh địa điểm, cộng ảnh của Epic 7, dưới 100 ảnh, khoảng 50 MB. Nếu ảnh nằm trong Postgres, mỗi bản dump mang theo chúng: khoảng 10 bản mà kit giữ trên VPS là khoảng 0,5 GB, trong 8,4 GB còn trống ngày 2026-12-11. ADR kiểm lại số này, và nêu ngưỡng phải đổi nơi lưu.
  - Lưu ảnh ngoài VPS, hay dùng dịch vụ trả phí, vẫn là Ask first.
- NFR20. **Thời hạn lưu giữ.**
  - Tuyến không bị xóa: bạn Ẩn tuyến thay cho xóa. Bản dịch Nháp được giữ.
  - Slug cũ giữ vô thời hạn (NFR18).
  - Địa điểm xóa được khi không tuyến nào dùng; bản dịch và ảnh của nó bị xóa cùng.
  - Ảnh bị thay, bị xóa, hay tải lên mà không được lưu: bị xóa khỏi nơi lưu trong ≤ 24 giờ. Trang web đang phục vụ không có ảnh vỡ trong lúc đó.
  - Tỷ giá là một giá trị, không có lịch sử. Mọi dòng có `updated_at` và `updated_by`, là id tài khoản quản trị; Epic này không có bảng lịch sử giá.
  - Log của api ghi tài khoản, hành động và id của bản ghi, không ghi chữ nội dung hay byte ảnh (NFR22 của PCAR-8).
  - Không có dữ liệu cá nhân của khách: thanh nhắn tin không gửi gì tới server (NFR12).
- NFR21. **Dữ liệu thử** (AC46; NFR19 của PCAR-8).
  - Chỉ chạy trên Development, qua location `db/seed/dev` của Flyway. Staging và Production không có dòng nào của tuyến, địa điểm hay tỷ giá.
  - Id cố định, nên seed chạy lại được mà không tạo dòng trùng.
  - Ảnh thử tự tạo, mỗi ảnh ≤ 50 KB; không dùng ảnh có bản quyền. Giá thử là số tròn.
- NFR22. **Tiền, giờ và cách khớp tên.**
  - **USD:** làm tròn nửa lên của VND chia tỷ giá, tính bằng số nguyên: `floor((2 × vnd + tỷ giá) / (2 × tỷ giá))`. Với tỷ giá 26.000: 1.200.000 ₫ cho 46, và 1.313.000 ₫ cho 51 (AC24). Web và ô xem trước của admin (ADM-SET02.6) dùng cùng công thức và cùng bộ ví dụ trong test. Kết quả là 0, khi giá rất nhỏ so với tỷ giá, thì web không hiện USD cho giá đó.
  - **Giờ đón** là giờ treo tường ở Việt Nam (AC7). Giá trị của ô `datetime-local` vào tin đúng như khách chọn, không đổi theo múi giờ của máy khách. "Đã qua" so giá trị đó, hiểu theo UTC+7, với lúc này; Việt Nam không có giờ mùa hè. Test chạy với máy ở múi giờ khác, như `Asia/Seoul` và `Europe/Paris` (`timezoneId` của Playwright).
  - **Khớp sân bay** (AC5): chuẩn hóa NFC; bỏ khoảng trắng đầu và cuối, gộp khoảng trắng giữa, kể cả khoảng trắng toàn khổ U+3000; chữ thường; bỏ dấu (NFD rồi bỏ dấu kết hợp), và đổi `đ`, `Đ` thành `d`, vì `đ` không tách ra dấu trong Unicode.

#### Compatibility and accessibility

- NFR23. **Trình duyệt** (NFR24 của PCAR-8).
  - `datetime-local` và `datalist` có ở mọi trình duyệt trong danh sách. Trình duyệt nào không hiện gợi ý của `datalist` thì ô vẫn cho gõ tự do (AC4).
  - Xe chạy theo cuộn (`animation-timeline: view()`) chỉ có ở trình duyệt hỗ trợ nó, qua `@supports`; nơi khác xe đứng yên.
  - **Trước khi JS tải, hay khi JS lỗi:** danh sách và trang tuyến đọc được đủ, vì là HTML của server. Nút "Nhắn WhatsApp" là link tới `https://wa.me/<số>`, không có tin và không gửi sự kiện (đề xuất của USR-HOME01.29), nên khách bấm sớm vẫn mở được WhatsApp.
- NFR24. **Accessibility:** web và admin đạt WCAG 2.2 mức AA như NFR25 của PCAR-8, và axe không báo lỗi (AC34).
  - Chữ trắng trên ảnh của thẻ tuyến đạt 4.5:1 nhờ `photo-shade`, kiểm trên cả ảnh trắng.
  - Tab 6 ngôn ngữ của admin theo mẫu Tabs của ARIA, với phím mũi tên, Home và End.
  - Hộp thoại xóa địa điểm giữ focus bên trong.

## Tech Stack

Giữ nền như README và Tech Stack của SPEC PCAR-8: web Next.js 16.4.6 (next-intl 4.13.0), admin React 19.2.7 + Vite 8 (i18next 26.3.1), api Spring Boot 4.0.10 + Java 21 + Postgres 17, E2E Playwright 1.61.1. Epic này thêm hay đổi:

| Phần | Chọn | Phiên bản | Cài ở | Lý do |
|---|---|---|---|---|
| Thanh nhắn tin của web | `input type="datetime-local"`, `datalist`, `Intl.DateTimeFormat` với `timeZone: 'Asia/Ho_Chi_Minh'`; số và tiền qua formatter của next-intl | Có sẵn trong trình duyệt và next-intl 4.13.0 | Không cài gì | Không thêm JS cho trang đo (NFR4). Bộ chọn ngày giờ tự dựng là Task riêng, nếu bạn thấy ô gốc chưa đẹp (câu Q10 của `design.md`) |
| Ảnh trên web | `next/image`, với sharp mà Next kéo vào lockfile như optional dependency | Next 16.4.6, sharp 0.35.5 | Không cài gì | Item đầu tiên phục vụ ảnh kiểm image Docker của web có sharp; thiếu thì sharp 0.35.5 vào New Libraries |
| Widget của admin | HTML gốc: `select`, `<dialog>`, `input type="file"`, `URL.createObjectURL` cho ảnh xem trước. Tab 6 ngôn ngữ và nút Lên, Xuống viết trong admin theo mẫu của ARIA | Không gói | Không cài gì | `design.md` chọn select gốc, và nút Lên, Xuống thay kéo thả, nên Epic này không có combobox, bộ chọn ngày hay kéo thả để cần React Aria Components (1.23.0). Nó vẫn là đề xuất của SPEC PCAR-8 cho widget phức tạp sau này |
| Đọc và thu nhỏ ảnh ở api | ImageIO của JDK 21 (đọc JPEG, PNG; ghi JPEG), cộng TwelveMonkeys ImageIO: `com.twelvemonkeys.imageio:imageio-webp` và `com.twelvemonkeys.imageio:imageio-jpeg` | 3.15.3, giấy phép BSD | `apps/api`, ở item đầu tiên tải ảnh; vào New Libraries của plan | ImageIO không đọc được WebP, và đọc lỗi một số JPEG của điện thoại (CMYK, ICC hỏng). TwelveMonkeys là Java thuần, không thêm thư viện native vào image Alpine của api. Không chọn libvips hay libwebp qua JNI, vì cần thư viện native |
| Nơi lưu ảnh | ADR ở cổng ②. Hai hướng: bảng trong Postgres, nằm trong bản sao lưu database của kit và không cần tài khoản nào; hay kho S3-compatible như Cloudflare R2, ngoài VPS (Ask first) | Postgres 17 có sẵn; R2 cần thêm SDK nếu được chọn | Item đầu tiên tải ảnh | NFR19 |
| Tải ảnh lên | Multipart của Spring MVC | Theo Spring Boot 4.0.10 | Không cài gì | Giới hạn 10 MB ở Spring và ở Caddy của admin (NFR13) |
| Lưu đè | `@Version` của `BaseEntity` | Có sẵn | Không cài gì | NFR10 |
| Làm mới web | `WebRevalidationClient` của api và webhook `/api/revalidate` của web, từ PCAR-8, thêm tag mới | Có sẵn | Không cài gì | NFR2 |
| Lược đồ | Postgres 17, Flyway từ V22 | Có sẵn | Không cài gì | NFR15, NFR16 |
| E2E và accessibility | Playwright với Chromium, Firefox, WebKit; `@axe-core/playwright` | 1.61.1, 4.12.1 | Có sẵn | AC12, AC34 |

Thư viện nào chưa có trong `dependencies.approved` của `.ai-orchestrator/project.yaml` thì vào New Libraries của plan, ở bản chính xác, và chỉ được cài ở item dùng nó. Ở Epic này, đó là hai gói TwelveMonkeys, và gói SDK của kho ảnh nếu ADR chọn lưu ngoài VPS.

## Commands

Không đổi so với README. Danh sách trang đo ở `apps/web/scripts/perf/lighthouse-config.cjs` và dữ liệu của stub api ở `apps/web/scripts/perf/stub-api.mjs` thêm trang tuyến (AC32). Ở máy, đo bằng `node .ai-orchestrator/scripts/run.mjs web perf:lighthouse`.

## Project Structure

- `docs/specs/PCAR-52/`: `spec.md`; `design.md` và `design/` (ux); `plan.md` (sa).
- `docs/adr/NNNN-<slug>.md`: ADR nơi lưu ảnh, và các ADR khác của plan (sa).
- `docs/design-system/screens.md`: mã các màn hình mới (ux).
- **web:**
  - `apps/web/src/app/[locale]/routes/`: danh sách tuyến và trang tuyến;
  - `apps/web/src/features/`: thanh nhắn tin, thẻ tuyến và các khối của trang tuyến;
  - `apps/web/messages/{en,vi,ko,zh,ja,fr}.json`: chuỗi 6 ngôn ngữ, gồm mẫu tin nhắn;
  - `apps/web/e2e/`: E2E của web.
- **admin:**
  - `apps/admin/src/features/`: Tuyến xe, Địa điểm, Tỷ giá;
  - `apps/admin/src/lib/i18n/locales/`: chuỗi của admin;
  - `apps/admin/e2e/`: E2E của admin.
- **api** (`apps/api/`):
  - API công khai và API của admin cho tuyến, địa điểm, ảnh và tỷ giá; sa đặt tên package trong plan;
  - migration Flyway tiếp sau V21;
  - seed của Development ở `src/main/resources/db/seed/dev/`.
- `e2e/` ở gốc: E2E của luồng qua hai app, như sửa trên admin rồi xem trên web (AC30, AC36, AC37, AC39, AC40, AC42, AC43, AC45).

## Code Style

Theo quy ước của từng app, như ở PCAR-8. Mã màn hình và mã AC nằm trong comment và tên test, không nằm trong tên file, component hay route. Số AC của Epic này trùng số AC của PCAR-8, nên mỗi file test mới ghi Epic PCAR-52 ở comment đầu file:

```ts
// The message bar of the hero, USR-HOME01 (Epic PCAR-52): the button opens WhatsApp with the trip the visitor typed.
test('AC2 opens WhatsApp with the Vietnamese message and its English summary', async ({ page }) => {
  await page.goto('/vi');
  // …
});
```

## Testing Strategy

- **Unit test**, viết theo TDD cho mỗi Story:
  - hàm dựng tin nhắn: mỗi ngôn ngữ, Từ là sân bay, ô trống, 1 khách, tên tiếng Anh ở dòng tóm tắt;
  - hàm khớp sân bay;
  - đổi VND sang USD và làm tròn: 1.200.000 ₫ thành 46, 1.313.000 ₫ thành 51, với tỷ giá 26.000;
  - cách viết giá và thời gian theo ngôn ngữ.
- **Integration test của api,** với Postgres:
  - thêm, sửa, ẩn tuyến và địa điểm;
  - `UNIQUE (locale, slug)` và chuyển hướng slug;
  - kiểm dữ liệu của AC41 và AC45;
  - quyền của AC44;
  - xóa địa điểm đang dùng (AC37).
- **E2E,** Playwright, một test cho mỗi AC, tên bắt đầu bằng mã AC:
  - AC12 chạy trên Chromium, Firefox và WebKit; các AC khác chạy trên Chromium, trừ khi sa mở rộng trong plan;
  - luồng qua hai app nằm ở `e2e/`;
  - test mở WhatsApp bắt tab mới và đọc URL của nó, không mở wa.me thật;
  - test SEO đọc HTML của response (AC26 đến AC31);
  - test analytics chặn và đọc request tới Google như ở PCAR-8 (AC11, AC21).
- **E2E của PCAR-8 mà Epic này đổi hành vi** được sửa trong item làm thay đổi đó:
  - thanh tìm chuyến chưa có (AC1 của PCAR-8);
  - menu chính chưa có (AC2, AC3 và AC6 của PCAR-8);
  - cột "Popular routes" chưa có (AC6 của PCAR-8);
  - nhóm Nội dung của admin chưa có (AC8 và AC10 của PCAR-8).
- **Accessibility:** axe qua `@axe-core/playwright` (AC34).
- **Tốc độ và độ mượt:** hai check của CI, với trang tuyến trong các trang đo (AC32).

## Boundaries

- **Always:**
  - làm và kiểm ở 390 px trước;
  - khi hiệu ứng, như kính hay đường nét đứt có xe chạy, xung đột với tốc độ, tốc độ thắng; chuyển động tắt khi máy giảm chuyển động;
  - giá, tỷ giá, tên và nội dung của tuyến lấy từ api;
  - link liên hệ và link WhatsApp dựng theo mẫu cố định, với số của cấu hình;
  - chữ khách nhập chỉ đi vào tham số `text`, đã mã hóa URL;
  - mọi chuỗi giao diện có ở đủ 6 ngôn ngữ.
- **Ask first:**
  - thêm thư viện, qua New Libraries của plan;
  - đổi đường dẫn `/routes` hay quy tắc slug sau khi trang đã được lập chỉ mục;
  - thêm loại xe;
  - gọi API tỷ giá;
  - lưu ảnh ngoài VPS, hay dùng dịch vụ trả phí;
  - đổi ngưỡng Lighthouse hay độ mượt;
  - đổi lược đồ DB ngoài plan.
- **Never:**
  - đặt giá thật hay tỷ giá thật trong code, migration hay seed;
  - chép ảnh, chữ, logo hay màu của các mẫu Pinterest hay của trang đối thủ;
  - đưa giá, link trang hay dữ liệu cá nhân vào tin soạn sẵn;
  - gửi chữ khách nhập hay nội dung tin vào GA4, Google Ads hay log;
  - làm tin soạn sẵn từ thẻ tuyến hay trang tuyến (Epic 8);
  - xóa một tuyến đã có URL;
  - hiện số giả, như điểm đánh giá hay số chuyến.

## Success Criteria

- **Cổng ①:** bạn duyệt `spec.md`, có yêu cầu phi chức năng của sa và mục SEO của seo, cùng `design.md`.
- **Cổng ②:** bạn duyệt `plan.md`, với lược đồ theo ADR-0005 và ADR nơi lưu ảnh.
- Mọi Story và Task con của Epic Done theo DoD, và E2E của AC1–AC46 pass.
- **Trên Development, với dữ liệu thử:**
  - thanh nhắn tin mở WhatsApp với tin đúng ở 6 ngôn ngữ;
  - danh sách tuyến và trang tuyến hiện ở 6 ngôn ngữ;
  - bạn đổi giá, tỷ giá, hay ẩn một tuyến trong admin, và web đổi theo trong 30 giây.
- Check Lighthouse và check độ mượt xanh, với trang tuyến trong các trang đo.
- **Production:**
  - Epic 3 Done trước khi bản chứa Epic này qua cổng ⑤;
  - sau khi lên, smoke test pass, chưa có tuyến cho tới khi bạn nhập, và cờ lập chỉ mục vẫn tắt tới ngày ra mắt;
  - bạn nhập tuyến, giá và tỷ giá thật qua admin, không bước nào cần dev.

## Open Questions

Không còn câu hỏi mở. Ngày 2026-12-12 bạn đồng ý mọi đề xuất của Q1–Q14. Các quyết định đã ghi vào chỗ của chúng:

- Q1 (gợi ý của ô Từ, Đến), Q3 (chưa có số WhatsApp), Q4 (ô trống, số khách, dòng tóm tắt ở `/en`), Q5 (ô Thời gian đón) và Q12 (không có chip "tuyến phổ biến"): story Thanh nhắn WhatsApp ở trang chủ.
- Q2 (danh mục Địa điểm): story Địa điểm trong admin và story Đón sân bay.
- Q6 (ảnh) và Q13 (giá gồm, không gồm soạn riêng cho từng tuyến): story Tuyến xe trong admin; nút dịch tự động của Q13: story Địa điểm trong admin.
- Q7 (trang Tỷ giá riêng): story Tỷ giá USD trong admin.
- Q8 (số khách tối đa của mỗi loại xe) và Q11 (thanh liên hệ cố định ở đáy trang tuyến): story Trang của một tuyến.
- Q9 (đường dẫn và slug): story Danh sách tuyến. seo vẫn xác nhận ở mục SEO trước cổng ①.
- Q10 (ngôn ngữ chưa có bản dịch): story Trang tuyến trên Google.
- Q14 (Epic 3 chưa có trên Jira): mục Quyết định chung.

Ngày 2026-12-12 bạn cũng đồng ý mọi đề xuất của ux cho các câu hỏi của `design.md`. Ba câu trong đó thêm điều mà SPEC chưa nói, và đã ghi vào chỗ của chúng:

- câu Q1 của `design.md` (mục "Địa điểm" ngay dưới "Tuyến xe" ở nhóm Nội dung của sidebar): quyết định "Sidebar" và AC38 của story Tuyến xe trong admin;
- câu Q4 của `design.md` (trường bắt buộc): quyết định "Trường bắt buộc" và AC41 của story Tuyến xe trong admin;
- câu Q5 của `design.md` (ảnh bìa không bắt buộc, web hiện dải màu `ld-photo`): quyết định "Ảnh" của story Trang của một tuyến và của story Tuyến xe trong admin, AC13 và AC16.

Không AC nào đổi số. Các AC đổi nội dung:

- AC13 và AC16: thẻ tuyến và đầu trang tuyến hiện dải màu `ld-photo` khi tuyến chưa có ảnh bìa;
- AC19: điểm dừng hiện dải màu `ld-photo` khi địa điểm chưa có ảnh, vì ảnh của địa điểm vốn không bắt buộc;
- AC38: mục "Địa điểm" ngay dưới "Tuyến xe", và mở trang Địa điểm ở desktop 1440 px và điện thoại 390 px;
- AC41: nêu tên các trường bắt buộc, thay cho "một trường bắt buộc", và thêm trường hợp lưu được khi để trống các trường không bắt buộc.

sa không thêm câu hỏi nào. Ba trong các điểm `design.md` để sa chốt đã có câu trả lời ở mục Non-functional requirements, và một trong ba khác đề xuất của ux:

- ô Từ và ô Đến tối đa 100 ký tự (USR-HOME01.23): NFR12;
- trước khi JS tải, nút "Nhắn WhatsApp" là link tới `wa.me/<số>` không có tin (USR-HOME01.29): NFR23;
- danh sách tuyến khi web chưa từng lấy được dữ liệu (USR-ROUT01.5): NFR3 trả mã 5xx, không hiện trạng thái "chưa có tuyến" như ux đề xuất, vì trang 200 không có tuyến nào làm Google tưởng danh sách đã trống.

Mục đó cũng thêm hai điều mà SPEC và `design.md` chưa nói, để bạn xem ở cổng ①: admin báo lỗi khi tuyến hay địa điểm đã được lưu ở tab khác (NFR10), và web không hiện giá USD làm tròn ra 0 (NFR22). Các lựa chọn còn lại chốt trong plan ở cổng ②: nơi lưu ảnh, tên tag, tên quyền, giá trị `lead_location`, ảnh gửi cùng lần Lưu hay ngay khi chọn (ADM-ROUT02.14), và có giữ đoạn "Đón sân bay" khi tắt dấu sân bay hay không (ADM-ROUT04.7).
