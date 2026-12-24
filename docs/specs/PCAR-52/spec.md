# Spec: Tuyến và giá: trang tuyến có SEO, giá xe 4 và 7 chỗ, thanh nhắn WhatsApp ở trang chủ

> **Epic:** PCAR-52 · **Jira:** https://phunghuutung12b4.atlassian.net/browse/PCAR-52 · **Status:** Approved 2026-12-12

## Objective

Lantern Drivers chưa có tuyến và giá trên web. Khách chưa biết đi được đâu và giá bao nhiêu, và web chưa có trang nào để Google xếp hạng cho từ khóa tuyến (mục tiêu G1 của [product.md](../PCAR-8/product.md)). Epic này là F03 "Tuyến và giá" cùng phần admin Tuyến xe, Epic 5 trong MVP Roadmap của [plan.md của PCAR-8](../PCAR-8/plan.md). Đây là tính năng thật đầu tiên, và là nền cho Tour, Đội xe, Đặt xe và Blog.

Người dùng:

- **Khách du lịch**, chủ yếu là người nước ngoài, ở Đà Nẵng, Hội An, Huế: tìm xe riêng giữa các thành phố và từ sân bay, đọc web ở 1 trong 6 ngôn ngữ (en, vi, ko, zh, ja, fr), chủ yếu trên điện thoại.
- **Bạn, chủ nhà xe:** nhập tuyến, giá và tỷ giá trong admin; nhận yêu cầu đặt xe qua WhatsApp.

Epic này làm ra:

1. **Tài liệu duyệt ở cổng ①:**
   - SPEC này. Yêu cầu phi chức năng do sa viết dưới Objective; các NFR của PCAR-8 vẫn áp cho mọi item. Mục SEO do seo viết cho các màn hình của web.
   - `design.md` do ux viết cạnh file này, gồm: thanh nhắn tin trên hero của USR-HOME01; menu chính và cột "Popular routes" của USR-HOME01; trang danh sách tuyến; trang tuyến; các trang Tuyến xe, Địa điểm và Tỷ giá của admin. ux lấy mã màn hình mới trong vùng ROUT và SET, theo `docs/design-system/screens.md`.
2. **Tài liệu duyệt ở cổng ②,** do sa viết: `plan.md`, có lược đồ dữ liệu theo ADR-0005 (`app.locales` và các bảng bản dịch đầu tiên) và ADR cho việc lưu ảnh trên AWS S3 (quyết định "Ảnh" của story Tuyến xe trong admin).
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
- **Ngôn ngữ chưa có tuyến hiện nào** (Q16; bạn đồng ý ngày 2026-12-12):
  - danh sách của ngôn ngữ đó vẫn trả 200, với câu báo chưa có tuyến (AC14);
  - trang có `noindex, follow`, không có trong sitemap, và không có trong hreflang của danh sách tuyến ở các ngôn ngữ khác, để Google không giữ một trang trống trong chỉ mục;
  - khi tuyến đầu tiên hiện ở ngôn ngữ đó, trong 30 giây trang theo cờ lập chỉ mục như mọi trang, và có trong sitemap và hreflang (AC29).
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
- AC14: Given không tuyến nào hiện ở ngôn ngữ trang, When mở `/{locale}/routes`, Then:
  - trang trả 200, có câu báo chưa có tuyến và các nút liên hệ đã có;
  - footer không có cột "Popular routes";
  - trang có `noindex, follow`, kể cả khi host được lập chỉ mục;
  - URL của trang không có trong sitemap, và không có trong hreflang của danh sách tuyến ở các ngôn ngữ khác.

  When tuyến đầu tiên hiện ở ngôn ngữ đó, Then trong 30 giây trang không còn `noindex` khi host được lập chỉ mục, và có trong sitemap và hreflang (AC29).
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
- **Câu tóm tắt** (Q17; bạn đồng ý ngày 2026-12-12):
  - web tự dựng một câu từ điểm đi, điểm đến, thời gian, quãng đường, giá "từ" và các loại xe có giá, theo chuỗi "Câu trả lời đầu trang" ở bảng chuỗi cố định của USR-ROUT02 trong mục SEO. Admin không có ô nhập cho câu này;
  - câu luôn có, kể cả khi đoạn giới thiệu trống, và nằm trong HTML của server, để Google và các công cụ trả lời bằng AI trích được;
  - câu đứng đầu khối giới thiệu USR-ROUT02.8: ngay dưới phần tên tuyến, tức tên, giá "từ", quãng đường, thời gian và chip, và trước đoạn giới thiệu của bạn;
  - câu không bắt buộc nằm trong màn hình đầu trên điện thoại (bạn chọn): màn hình đầu dành cho ảnh bìa, tên tuyến và giá. Google và các công cụ AI vẫn đọc được câu này dù nó nằm dưới màn hình đầu.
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

  Trang cũng có câu tóm tắt web tự dựng (quyết định "Câu tóm tắt"), trong HTML của server, ngay dưới phần tên tuyến và trước đoạn giới thiệu; câu này không bắt buộc nằm trong màn hình đầu. Ví dụ ở `/en`, với tuyến Huế → Hội An (tên tiếng Anh Hue và Hoi An), ≈ 3 giờ, 120 km, giá 4 chỗ 1.200.000 VND, giá 7 chỗ 1.500.000 VND và tỷ giá 26.000, câu là `Private car from Hue to Hoi An: ≈ 3 hours, 120 km. Fixed price from 1,200,000 VND (~$46) per car, in a 4- or 7-seat car.`. Given đoạn giới thiệu trống, Then câu vẫn có, và khối giới thiệu chỉ có câu này. Given tuyến chỉ có giá 4 chỗ, Then câu kết thúc bằng `in a 4-seat car.`.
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
- Số và tiền viết theo quy ước của ngôn ngữ trang, như `1.200.000 VND` ở `/vi` và `1,200,000 VND` ở `/en`.

Tiêu chí:

- AC24: Given tỷ giá 26.000 ₫ cho 1 USD, When xem giá 1.200.000 VND ở thẻ tuyến hay ở trang tuyến, Then:
  - giá VND viết theo quy ước của ngôn ngữ trang;
  - giá USD là khoảng 46 đô la, có dấu `~` và ký hiệu `$`;
  - giá 1.313.000 VND cho khoảng 51 đô la (50,5 làm tròn lên).

  Given tuyến không có giá của một loại xe, Then loại đó không hiện ở thẻ, ở khối giá hay ở giá "từ": không có dòng trống, "0 VND" hay "Liên hệ".
- AC25: Given chưa có tỷ giá trong admin, When xem giá, Then chỉ có giá VND, không có giá USD nào.

### Story: Trang tuyến trên Google

Là khách, tôi muốn tìm thấy trang của tuyến trên Google bằng ngôn ngữ của tôi. Chữ, từ khóa, title, mô tả và JSON-LD của từng trang theo mục SEO của SPEC này, do seo viết.

Quyết định:

- **Bản dịch thiếu:** trang tuyến chỉ có ở các ngôn ngữ có bản dịch Đã đăng (ADR-0005):
  - ngôn ngữ khác trả 404, và không có trong sitemap hay hreflang;
  - web không hiện bản tiếng Anh thay chỗ.
- **Bộ chọn ngôn ngữ** trên trang tuyến đưa tới trang của cùng tuyến ở ngôn ngữ đã chọn, theo slug của ngôn ngữ đó. Ngôn ngữ chưa có bản dịch thì đưa tới danh sách tuyến của ngôn ngữ đó, thay vì tới trang 404 (AC28; Q10).
- **Đổi slug:** đổi slug của một bản Đã đăng thì URL cũ chuyển 308 tới URL mới (ADR-0004). Epic này làm bảng chuyển hướng của tuyến.
- Danh sách tuyến có ở cả 6 ngôn ngữ. Ở ngôn ngữ chưa có tuyến hiện nào, nó có `noindex`, và không có trong sitemap hay hreflang (quyết định "Ngôn ngữ chưa có tuyến hiện nào" của story Danh sách tuyến; Q16).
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
  - danh sách tuyến ở các ngôn ngữ có tuyến hiện, và không có ở ngôn ngữ chưa có tuyến hiện nào (AC14);
  - mỗi trang tuyến ở các ngôn ngữ có bản dịch Đã đăng;
  - với mỗi URL, các bản ngôn ngữ khác của nó, chỉ những bản có trong sitemap.

  Tuyến Ẩn, bản Nháp và slug cũ không có trong sitemap.
- AC30: Given bản `en` Đã đăng có slug `da-nang-to-hoi-an`, When bạn đổi slug thành `da-nang-to-hoi-an-private-car` và lưu, Then trong 30 giây `/en/routes/da-nang-to-hoi-an` trả 308 tới `/en/routes/da-nang-to-hoi-an-private-car`, và sitemap chỉ có slug mới.
- AC31: Given trang tuyến, When đọc HTML của response mà không chạy JS, Then giá, giá gồm và không gồm, điểm dừng và đoạn đón sân bay đều có trong đó.
- AC32: Given một PR, When CI chạy check Lighthouse và check độ mượt của PCAR-8 (AC39, AC40 của PCAR-8), Then:
  - các trang đo có thêm một trang tuyến ở `/en`, với dữ liệu thử của stub api, ở mobile và desktop, cùng các ngưỡng đó, trừ LCP: ≤ 4 s ở mobile, với cảnh báo khi trên 3,5 s, và ≤ 1 s ở desktop (NFR8);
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
  - tải lên từ máy, dạng JPEG hay PNG, tối đa 10 MB (NFR13);
  - web hiện bản đã thu nhỏ và nén;
  - chữ thay thế của ảnh lấy từ tên tuyến và tên địa điểm ở ngôn ngữ trang; admin không có ô nhập riêng cho nó. seo có thể đề xuất cách khác ở mục SEO;
  - ảnh và file tải lên lưu ở AWS S3 (bạn quyết ngày 2026-12-12). Khóa truy cập S3 chỉ nằm trong biến môi trường, không nằm trong repo;
  - sa chọn cách nén và cách giữ an toàn cho ảnh trên S3, vì kit chỉ sao lưu database, và viết ADR trong plan (NFR19). Không giữ file gốc khi bản nén đã đủ dùng. Epic 7 dùng lại nơi lưu này;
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
  - ảnh không phải JPEG hay PNG, hoặc lớn hơn 10 MB, hoặc ảnh mà api từ chối vì quá lớn hay không đọc được (NFR13). Luật ảnh này áp cả cho ảnh của địa điểm, trên trang thêm hay sửa địa điểm: form không lưu cho tới khi bạn chọn ảnh khác hay bỏ ảnh đó.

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
  - chữ của 6 ngôn ngữ dịch bằng AI;
  - có tuyến "Sân bay Đà Nẵng → Đà Nẵng", trang giữ từ khóa "Da Nang airport transfer" (Q15; bạn đồng ý ngày 2026-12-12). Khi lên Production, bạn tự nhập tuyến này ở admin.

Tiêu chí:

- AC46: Given Development, When mở web và admin, Then có dữ liệu thử đủ để kiểm mọi tiêu chí của Epic:
  - các địa điểm Đà Nẵng, Hội An, Huế và Sân bay Đà Nẵng; Sân bay Đà Nẵng có dấu sân bay và đoạn "Đón sân bay" ở 6 ngôn ngữ;
  - vài điểm dừng có ảnh, như đèo Hải Vân và Lăng Cô;
  - các tuyến Đà Nẵng → Hội An, Hội An → Đà Nẵng, Huế → Hội An (có điểm dừng), Sân bay Đà Nẵng → Hội An và Sân bay Đà Nẵng → Đà Nẵng, Đã đăng ở 6 ngôn ngữ; tên tuyến, title và meta description theo bảng "Ví dụ" của USR-ROUT02 trong mục SEO, ở những ô bảng đó có;
  - tuyến Đà Nẵng → Huế, chỉ có giá 4 chỗ;
  - một tuyến Ẩn, và một tuyến chưa có bản dịch `vi`;
  - một tỷ giá thử.

### Non-functional requirements

Phần của sa, áp cho mọi item của Epic. Mã NFR1, NFR2… là của Epic này; NFR của PCAR-8 ghi rõ "của PCAR-8", và vẫn áp cho mọi item. Check chặn trong CI vẫn là AC39–AC41 của PCAR-8, với trang đo mới của AC32, trừ ngưỡng LCP của trang tuyến ở NFR8. Plan nói cách làm ở cổng ②.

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
  - **URL của ảnh** (mục SEO, phần "Ảnh lưu ở AWS S3"):
    - là một đường dẫn cố định trên host của web, mang key của ảnh, như `/media/<key>.jpg`; plan đặt tên đường dẫn;
    - key đổi khi ảnh đổi (NFR19), nên đường dẫn đó trả `Cache-Control: public, max-age=31536000, immutable`, và trình duyệt cache ảnh lâu mà không hiện ảnh cũ;
    - HTML, `og:image` và JSON-LD chỉ có URL này, tuyệt đối ở `og:image` và JSON-LD. Không có URL của bucket, URL ký tạm của S3, hay URL nội bộ của api;
    - `og:image` và `ImageObject` của JSON-LD trỏ thẳng bản chuẩn hóa ở đường dẫn đó, không qua `/_next/image`, với rộng và cao thật mà api lưu cùng ảnh;
    - trên Production, đường dẫn đó mở được không cần đăng nhập, robots.txt không chặn, và không có `X-Robots-Tag: noindex`.
  - Cache ảnh đã tối ưu nằm ở `.next/cache` của container và mất khi deploy: lần đầu mỗi cỡ ảnh sau deploy tốn CPU của VPS và một lần đọc ảnh từ S3 qua api. Chấp nhận ở MVP, như `system-design.md`.
- NFR6. **Danh sách và trang tuyến.**
  - Không thêm JS phía khách ngoài các component đã có, như bộ chọn ngôn ngữ và nút liên hệ có sự kiện `generate_lead`.
  - Hàng vuốt ngang và xe chạy dọc điểm dừng là CSS thuần, chỉ animate `transform`, và đứng yên khi máy giảm chuyển động (NFR7 của PCAR-8). Thanh liên hệ cố định có nền đặc, không blur.
  - Danh sách tuyến không phân trang vẫn đạt mọi ngưỡng với 60 tuyến. Quá số đó, một Epic sau thêm phân trang.
- NFR7. **Xử lý ảnh tải lên.**
  - Trên VPS, api xử lý xong một ảnh 10 MB trong ≤ 5 giây, trong cùng request lưu, tính cả lần đưa bản chuẩn hóa lên S3.
  - api giải mã ảnh ở độ phân giải thu nhỏ, như source subsampling của ImageIO, để một ảnh không chiếm quá 150 MB bộ nhớ. Container của api có 768 MB, và heap tối đa 75% của nó (`apps/api/Dockerfile`).
  - 150 MB đó là bộ nhớ của cả process: heap, cộng bộ nhớ native mà decoder cấp ngoài heap, như bộ đệm hệ số của libjpeg. Test đo cả hai (bạn chọn ngày 2026-12-14, trên PR #63).
- NFR8. **Đo trong CI** (AC32).
  - Stub api có một tuyến đủ các khối: hai giá, giá gồm và không gồm, đón sân bay, hai điểm dừng có ảnh.
  - Ảnh bìa của tuyến đó là ảnh tự tạo, có độ chi tiết như ảnh chụp, không phải dải màu phẳng, để Lighthouse đo LCP với ảnh nặng như thật. Không dùng ảnh có bản quyền.
  - Stub đã có số WhatsApp, nên trang chủ `/en` và `/ja` được đo cùng thanh nhắn tin.
  - **Ngưỡng LCP của trang tuyến** (khác AC39 của PCAR-8). Riêng trang tuyến được đo, `/en/routes/<slug>`, có LCP ≤ 4 s ở mobile (cảnh báo, không chặn merge, khi trên 3,5 s; bạn quyết ngày 2026-12-23) và ≤ 1 s ở desktop, trên trung vị của 3 lần đo, thay cho 2 s và 0,5 s. `/en`, `/ja` và mọi trang khác giữ 2 s và 0,5 s. Mọi ngưỡng khác của AC39 áp cho trang tuyến như mọi trang.
    - Lý do: ảnh bìa là LCP của trang tuyến. Throttling mô phỏng của Lighthouse (Lantern) tính khoảng 240 KB JS của Next và React, tải và chạy trước một LCP là ảnh, còn `/en` và `/ja` có LCP là chữ, vẽ cùng lúc với FCP. Trong trace quan sát được, ảnh bìa vẽ ở khoảng 125 ms. Trên CI, 3 lần đo cho 2,71–3,22 s ở mobile và 0,77–0,90 s ở desktop.
    - Bạn quyết ngày 2026-12-17, trên PCAR-69 (comment 11092). PR #73 đặt ngưỡng này trong `PAGE_THRESHOLDS` của `apps/web/scripts/perf/lighthouse-config.cjs`, kèm lý do.
    - Xem lại với số CrUX khi site đã lên Production. Mục tiêu với khách thật vẫn là LCP dưới 2,5 s của mục SEO.
    - Điểm Performance của trang tuyến ở desktop vẫn là 1, không có ngưỡng thấp hơn. Bạn quyết ngày 2026-12-17, trên PR #80 của PCAR-73, thay cho 0,97 của comment 11107 trên PCAR-73: commit 088b1fe của PR #80 thu nhỏ `sizes` của ảnh bìa trên desktop, và trang tuyến đạt 1 lại, với LCP desktop 713–765 ms trên CI.

#### Security

- NFR9. **API đọc công khai** (NFR10 của PCAR-8, ADR-0005, ADR-0006).
  - `GET` dưới `/api/v1/`, không cần token, một ngôn ngữ mỗi lần.
  - Chỉ trả tuyến Hiện có ít nhất một giá, và bản dịch Đã đăng. Danh sách slug của các ngôn ngữ khác, cho hreflang và bộ chọn ngôn ngữ, chỉ có bản Đã đăng.
  - Không trả trường của admin: trạng thái Nháp, tuyến Ẩn, `updated_by`.
  - Slug và mã ngôn ngữ được kiểm định dạng trước khi truy vấn; ngôn ngữ phải có trong `app.locales`.
  - **Ảnh** (NFR19): `GET` một ảnh theo key, không cần token, vì ảnh nào trên web cũng công khai, và admin đọc ảnh qua cùng đường. api chỉ nhận key đúng định dạng mà plan đặt, chỉ đọc bucket của môi trường mình, và trả 404 khi key sai hay không có. Đường dẫn có `..`, `%2F` hay `%2E` bị chặn với 400 trước khi tới phần đọc ảnh, nên nơi lưu ảnh không được gọi. Ảnh của tuyến Ẩn vẫn đọc được khi biết key: ảnh không phải dữ liệu riêng, và key không đoán được.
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
  - Chỉ nhận JPEG và PNG, nhận ra theo các byte đầu của file, không theo đuôi file hay `Content-Type`. Mọi loại khác bị từ chối trước khi api gọi reader nào: WebP ở mọi dạng (lossy, lossless, có alpha, động), SVG, GIF, HEIC.
    - Bạn bỏ WebP ngày 2026-12-15, trên PR #63 của PCAR-57, sau review vòng 2. Lý do: reader WebP của TwelveMonkeys giải mã mọi chunk ảnh có trong file, theo cỡ ghi trong chính chunk đó, và không dừng được giữa chừng. Vì vậy giới hạn đọc từ cấu trúc không chặn được hết việc của nó, và mỗi vòng review tìm thêm một cách lách.
  - Tối đa 10 MB, ở multipart của Spring và ở Caddy của admin.
  - Mọi giới hạn dưới đây được kiểm từ header hay cấu trúc của file, trước khi giải mã. Nhờ vậy một file nhỏ không làm api hết bộ nhớ hay chiếm CPU lâu (NFR7). Bạn chọn các giới hạn này ngày 2026-12-14 và 2026-12-15, trên PR #63 của PCAR-57, sau review của reviewer và security. Giới hạn chunk của PNG, và phần file mà reader PNG nhận, bạn chọn ngày 2026-12-16, trên PR #65 của PCAR-97.
    - **Mọi ảnh:** tối đa 50 megapixel và cạnh dài 10.000 px.
    - **JPEG:** chỉ nhận SOF0, SOF1 và SOF2 (baseline, extended và progressive, mã Huffman). Mọi SOFn khác bị từ chối, như JPEG lossless.
      - JPEG có hơn 64 scan bị từ chối.
      - Số marker segment có giới hạn, cả trước scan đầu tiên và giữa các scan; quá thì bị từ chối như JPEG quá 64 scan. Plan đặt con số.
      - JPEG progressive bị từ chối khi bộ đệm hệ số của nó, tính từ SOF, vượt 64 MB. Plan nói cách tính. JPEG tuần tự nhiều scan cũng tính như vậy; bạn giữ điều này ngày 2026-12-15.
      - JPEG baseline một scan: tới 50 megapixel.
    - **PNG:** tối đa 64 chunk trước IDAT đầu tiên, kể cả IHDR; quá thì bị từ chối với `IMAGE_TYPE_UNSUPPORTED`, như JPEG quá 64 scan. Ảnh giải mã không quá 64 MB: PNG 16 bit được giải mã ở độ phân giải nhỏ hơn PNG 8 bit cùng cỡ.
      - Lớp chặn thứ hai: reader PNG bỏ qua metadata, và chỉ nhận phần file tới hết dữ liệu ảnh, tức tới cuối dãy IDAT, rồi một IEND. Chunk sau đó không tới reader nào, nên không ảnh nào bị từ chối thêm vì chúng. EXIF và profile ICC vẫn được đọc từ file gốc, như trước.
  - Giải mã có hạn giờ, lớn hơn 5 giây của NFR7, làm lớp chặn thứ hai sau các giới hạn trên. Quá hạn thì api dừng giải mã và trả lỗi của ô ảnh. Plan đặt con số.
  - Ảnh có profile ICC hỏng không làm api trả 500. api giữ màu như với profile không phải ICC, hay trả lỗi "không đọc được" của ô ảnh.
  - Profile ICC có tag kiểu multiProcessElements (`mpet`), hay tag `D2B0`–`D2B3` hoặc `B2D0`–`B2D3`, không được dùng. LCMS đổi màu theo các tag này trong code native, mà hạn giờ giải mã không dừng được: với một profile 32.000 phần tử, PNG 64 × 64 giữ một lõi CPU 29,7 giây, JPEG 64 × 64 giữ 42 giây. Bạn chọn ngày 2026-12-16, trên PR #65 của PCAR-97.
    - PNG giữ màu như ảnh không có profile.
    - JPEG bị từ chối với `IMAGE_TYPE_UNSUPPORTED` trước khi api lấy chỗ xử lý, như JPEG quá 64 scan.
  - Ảnh bị từ chối thì api trả 400 với mã lỗi của ô ảnh (API Contract "Ảnh" của plan). Admin hiện các chữ sau, bạn chọn ngày 2026-12-15:
    - dòng hướng dẫn, luôn hiện dưới ô chọn ảnh: "JPEG hoặc PNG, tối đa 10 MB. Nên dùng ảnh có cạnh dài khoảng 3.000 px; hệ thống tự thu nhỏ về 2.048 px.";
    - loại ảnh không được nhận (`IMAGE_TYPE_UNSUPPORTED`): "Định dạng ảnh không hỗ trợ. Chỉ nhận JPEG và PNG. Hãy lưu lại ảnh dạng JPEG rồi tải lên.";
    - ảnh vượt một giới hạn kích thước (`IMAGE_DIMENSIONS_TOO_LARGE`): "Ảnh quá lớn. Hãy thu nhỏ ảnh còn cạnh dài khoảng 3.000 px rồi tải lên.";
    - ảnh không đọc được (`IMAGE_UNREADABLE`): "Không đọc được ảnh, file có thể bị hỏng. Hãy mở ảnh và lưu lại dạng JPEG rồi tải lên.".

    Chữ lỗi không ghi con số như "tối đa 50 MP": một mã gồm nhiều giới hạn, và JPEG progressive có thể bị từ chối dưới 50 MP.
  - api giải mã rồi mã hóa lại mọi ảnh: xoay theo EXIF, chuyển về sRGB, rồi bỏ mọi metadata (EXIF, GPS, XMP). Ảnh chụp bằng điện thoại vì vậy không mang vị trí chụp, và file lạ giả dạng ảnh không đi qua.
  - Ảnh phục vụ với `Content-Type` của bản đã mã hóa và `X-Content-Type-Options: nosniff`, ở api và ở đường dẫn ảnh của web.
- NFR14. **Web chỉ tối ưu ảnh của chính nó.**
  - `next/image` chỉ nhận đường dẫn ảnh trên host của chính web (NFR5), qua `images.localPatterns`, và không nhận SVG.
  - `images.remotePatterns` trống: plan gỡ `picsum.photos` của template, và không thêm host của bucket, của S3 hay của api. Next 16 cũng mặc định không tối ưu ảnh từ địa chỉ IP nội bộ, nên URL nội bộ của api không dùng được làm nguồn ảnh.
  - Đường dẫn ảnh của web lấy byte ảnh từ api (NFR9, NFR19). Nó chỉ nhận key đúng định dạng, trả 404 cho key khác, và không chuyển tiếp tới api đường dẫn, query hay header nào khác của request. Web không giữ khóa S3 nào.
  - CSP `img-src` của web giữ nguyên, vì trình duyệt chỉ thấy ảnh trên host của web.
  - CSP của admin chỉ thêm `blob:` vào `img-src`, cho ảnh xem trước của file vừa chọn. Ảnh đã lưu, admin đọc qua `/api` của chính nó, như mọi request tới api, nên `'self'` là đủ.

#### Data and retention

- NFR15. **Lược đồ** (ADR-0005). Plan chốt lược đồ.
  - Gồm: `app.locales` (6 dòng khớp `src/config/i18n.ts` của web); bảng gốc và bảng bản dịch của tuyến và của địa điểm; điểm dừng có thứ tự; bảng chuyển hướng slug; bảng ảnh, với key của object trên S3, rộng, cao, kiểu và lúc thôi dùng, không có byte ảnh (NFR19); tỷ giá.
  - Giá theo loại xe lưu sao cho Epic 7 thêm loại xe mà không đổi hay xóa cột có sẵn, như một bảng giá theo mã loại xe, thay cho hai cột cố định.
  - Tiền là số nguyên: VND tính bằng đồng, tỷ giá là số đồng cho 1 USD. Không dùng số thực ở DB, api hay web.
  - Điểm đi, điểm đến và điểm dừng trỏ tới địa điểm bằng khóa ngoại `ON DELETE RESTRICT`, lớp chặn thứ hai của AC37.
- NFR16. **Migration chỉ thêm** (NFR18 của PCAR-8). Flyway từ V22: tạo bảng, thêm dòng, thêm quyền, thêm cột cho phép NULL; không đổi hay xóa gì có sẵn. Bản trước vẫn chạy trên lược đồ mới trong lúc deployer chuyển bản và sau một lần rollback, khi các bảng mới nằm yên. 6 dòng `app.locales` nằm trong migration, giống ở mọi môi trường. Tuyến, địa điểm, giá và tỷ giá không nằm trong migration (Boundaries).
- NFR17. **Một lần lưu là một transaction** (AC36, AC41). Tuyến, 6 bản dịch, điểm dừng và ảnh bìa đã chọn lưu cùng lúc; lỗi thì không gì đổi. Địa điểm cũng vậy. Đổi slug của một bản Đã đăng thì slug cũ vào bảng chuyển hướng trong cùng transaction.
  - S3 không nằm trong transaction của Postgres. api đưa ảnh mới lên S3 trước, với key mới, rồi mới mở transaction. S3 lỗi thì api trả lỗi và không gì được lưu. Transaction lỗi thì object vừa đưa lên là ảnh không được lưu, và bị dọn theo NFR20.
  - Ảnh cũ chỉ được đánh dấu thôi dùng trong transaction. Object của nó chỉ bị xóa bởi việc dọn của NFR20, sau khi transaction đã commit, nên không lần lưu lỗi nào làm mất ảnh đang hiện.
- NFR18. **Chuyển hướng slug** (AC30, ADR-0004).
  - Một bước: slug cũ chuyển 308 thẳng tới slug đang dùng, kể cả khi đổi slug nhiều lần.
  - Slug cũ giữ vô thời hạn. Một slug là duy nhất trong một ngôn ngữ, tính cả slug cũ: khi một tuyến khác lấy lại một slug cũ, dòng chuyển hướng của nó bị bỏ, và slug đang dùng thắng.
  - Tuyến Ẩn, hay bản Nháp: slug cũ của nó trả 404, như slug đang dùng (AC43).
- NFR19. **Nơi lưu ảnh: AWS S3** (bạn quyết ngày 2026-12-12; quyết định "Ảnh" của story Tuyến xe trong admin; ADR ở cổng ②).
  - Deployer của kit chạy mỗi bản app trong một container mới, không có volume. Ảnh vì vậy nằm trên S3, không nằm trong filesystem của container, và còn nguyên qua mỗi lần deploy và rollback. Epic 7 dùng lại nơi lưu này.
  - **Bản lưu:** mỗi ảnh giữ một bản đã chuẩn hóa: cạnh dài ≤ 2.048 px, JPEG chất lượng khoảng 82, sRGB, không metadata, thường 300–600 KB. Không giữ file gốc. Web tạo các cỡ nhỏ hơn từ bản này (NFR5). DB giữ key, rộng, cao và kiểu của ảnh, không giữ byte ảnh (NFR15).
  - **Key:**
    - ngẫu nhiên hay hash của nội dung, ít nhất 128 bit, nên không đoán được;
    - không mang tên file hay chữ của người tải lên;
    - không object nào bị ghi đè: ảnh mới là key mới (NFR5).
  - **Bucket:**
    - mỗi môi trường một bucket riêng: Development, Staging, Production;
    - cả ba ở một region gần VPS, như `ap-southeast-1` (Singapore). Plan chốt tên bucket và region;
    - bucket riêng tư: bật Block Public Access, mã hóa mặc định SSE-S3, và policy chỉ nhận request qua TLS;
    - không bật website hosting, và không có URL công khai nào của bucket: khách chỉ thấy ảnh trên host của web (NFR5, NFR14).
  - **Chỉ api giữ khóa.** Web lấy ảnh qua api, và không có khóa nào.
    - Mỗi môi trường một IAM user cho api.
    - Nó chỉ được `s3:GetObject`, `s3:PutObject`, `s3:DeleteObject` và `s3:ListBucket`, trên bucket của môi trường đó.
    - Nó không được xóa phiên bản (`s3:DeleteObjectVersion`), và không được đổi cấu hình hay policy của bucket. Khóa của Development không đọc được bucket của Production.
  - **Khóa chỉ nằm ở biến môi trường** (Boundaries, Never):
    - khai trong `.ai-orchestrator/deploy.yaml` và `/etc/ao/secrets/private-car-v1/<môi trường>.env`, như NFR15 của PCAR-8;
    - không nằm trong code, `application*.yml`, `.env.example`, seed, log, PR hay comment;
    - plan liệt kê tên chính xác của từng biến: bucket, region, access key id, secret access key, và biến chọn nơi lưu ở dưới;
    - log của api không ghi khóa, chữ ký hay header xác thực của request tới S3.
  - **Giữ an toàn cho ảnh, vì kit chỉ sao lưu database.** Các điểm dưới đây thay cho yêu cầu ảnh nằm trong bản sao lưu của Production (NFR23 của PCAR-8):
    - bật versioning của bucket. Lifecycle rule xóa phiên bản cũ và dấu xóa sau 30 ngày, bằng thời hạn giữ bản sao lưu DB. Ghi đè hay xóa nhầm, do lỗi code hay do khóa bị lộ, vì vậy khôi phục được trong 30 ngày, và khóa của api không xóa được phiên bản cũ;
    - ảnh bị thay hay bị xóa còn ở S3 ít nhất 30 ngày (NFR20). Khôi phục bất kỳ bản sao lưu DB nào còn giữ thì mọi ảnh nó trỏ tới vẫn mở được, không phải khôi phục gì ở S3;
    - S3 tự giữ nhiều bản sao trong một region, nên MVP không nhân bản sang region khác;
    - lần thử khôi phục trước ngày ra mắt (NFR23 của PCAR-8, Epic 3) kiểm cả ảnh. Sau khi khôi phục DB, mọi ảnh mà tuyến và địa điểm trỏ tới mở được. Một phiên bản cũ của một ảnh được khôi phục trên S3. Runbook ghi các bước.
  - **Bạn tạo tài nguyên AWS** của ba môi trường: bucket, versioning, lifecycle rule, IAM user và khóa. Bạn làm theo hướng dẫn từng bước trong plan, trước khi item đầu tiên lưu ảnh lên Development. Agent không vào tài khoản AWS.
  - **Chi phí:** dưới 100 ảnh, khoảng 50 MB mỗi môi trường, cộng phiên bản cũ của 30 ngày. Lưu trữ và request dưới 1 USD mỗi tháng (theo trang giá của AWS lúc viết; kiểm lại khi đăng ký). Ảnh có cache lâu ở trình duyệt và ở web (NFR5), nên S3 ít khi bị đọc.
  - **Khi S3 hay api lỗi:** HTML của mọi trang vẫn như NFR3, vì trang không chờ ảnh. Ảnh đã có trong cache của web vẫn hiện; ảnh chưa có thì ô ảnh giữ kích thước, nên CLS vẫn 0. Admin lưu tuyến hay địa điểm có ảnh mới thì nhận lỗi, và không gì được lưu (NFR17).
  - **Ở máy, ở CI và trong E2E, không cần tài khoản AWS.**
    - api chọn nơi lưu bằng một biến môi trường: S3, hay một thư mục ở máy.
    - Development, Staging và Production luôn dùng S3. Profile `staging` và `prod` không khởi động khi biến đó chọn nơi khác S3, hay khi thiếu biến của S3.
    - Development chạy profile `dev`, như ở máy, nên biến đó trong file secrets của Development chọn S3.
    - Code nói với S3 có integration test với S3Mock chạy bằng Testcontainers (Tech Stack).
- NFR20. **Thời hạn lưu giữ.**
  - Tuyến không bị xóa: bạn Ẩn tuyến thay cho xóa. Bản dịch Nháp được giữ.
  - Slug cũ giữ vô thời hạn (NFR18).
  - Địa điểm xóa được khi không tuyến nào dùng. Bản dịch của nó bị xóa cùng, và ảnh của nó thôi dùng, như dưới đây.
  - **Ảnh trên S3** (NFR19). Một việc dọn chạy theo lịch ở api, chỉ trong bucket của môi trường mình:
    - ảnh đã lên S3 mà không được lưu vào tuyến hay địa điểm nào: object bị xóa trong ≤ 24 giờ;
    - ảnh bị thay, bị xóa, hay của địa điểm đã xóa: object được giữ 30 ngày, bằng thời hạn giữ bản sao lưu DB của Production, rồi mới bị xóa. Sau đó versioning còn giữ phiên bản cũ thêm 30 ngày;
    - trang web đang phục vụ không có ảnh vỡ trong lúc đó.
  - Tỷ giá là một giá trị, không có lịch sử. Mọi dòng có `updated_at` và `updated_by`, là id tài khoản quản trị; Epic này không có bảng lịch sử giá.
  - Log của api ghi tài khoản, hành động và id của bản ghi, không ghi chữ nội dung hay byte ảnh (NFR22 của PCAR-8).
  - Không có dữ liệu cá nhân của khách: thanh nhắn tin không gửi gì tới server (NFR12).
- NFR21. **Dữ liệu thử** (AC46; NFR19 của PCAR-8).
  - Chỉ chạy trên Development, qua location `db/seed/dev` của Flyway. Staging và Production không có dòng nào của tuyến, địa điểm hay tỷ giá.
  - Id cố định, nên seed chạy lại được mà không tạo dòng trùng.
  - Ảnh thử tự tạo, mỗi ảnh ≤ 50 KB; không dùng ảnh có bản quyền. Giá thử là số tròn.
  - Byte của ảnh thử nằm trong resource của seed ở api. Khi một ảnh thử chưa có ở nơi lưu, là bucket của Development hay thư mục ở máy, api đưa nó lên với key cố định, nên chạy lại không tạo bản trùng. Việc này chỉ chạy khi có seed của Development: Staging và Production không có ảnh thử.
- NFR22. **Tiền, giờ và cách khớp tên.**
  - **USD:** làm tròn nửa lên của VND chia tỷ giá, tính bằng số nguyên: `floor((2 × vnd + tỷ giá) / (2 × tỷ giá))`. Với tỷ giá 26.000: 1.200.000 VND cho 46, và 1.313.000 VND cho 51 (AC24). Web và ô xem trước của admin (ADM-SET02.6) dùng cùng công thức và cùng bộ ví dụ trong test. Kết quả là 0, khi giá rất nhỏ so với tỷ giá, thì web không hiện USD cho giá đó.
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
| Đọc và thu nhỏ ảnh ở api | ImageIO của JDK 21 (đọc JPEG, PNG; ghi JPEG), cộng TwelveMonkeys ImageIO: `com.twelvemonkeys.imageio:imageio-jpeg` | 3.15.3, giấy phép BSD | `apps/api`, ở item đầu tiên tải ảnh; vào New Libraries của plan | ImageIO đọc lỗi một số JPEG của điện thoại (CMYK, ICC hỏng). TwelveMonkeys là Java thuần, không thêm thư viện native vào image Alpine của api. Không chọn libvips qua JNI, vì cần thư viện native. api không nhận WebP (NFR13), nên không cài `imageio-webp`; bạn bỏ nó ngày 2026-12-15 |
| Nơi lưu ảnh | AWS S3, một bucket mỗi môi trường, qua AWS SDK for Java v2: BOM `software.amazon.awssdk:bom` và module `software.amazon.awssdk:s3`. Client đồng bộ, với `apache5-client` mặc định của SDK; bỏ `netty-nio-client`, chỉ client async cần, khỏi dependency | 2.59.11, phát hành ngày 2026-11-27; giấy phép Apache-2.0. Không dùng bản mới nhất 2.60.4: nó mới phát hành được 1 ngày, mà `dep-check` đòi ít nhất 14 ngày. Bạn chọn bản này ở cổng ② | `apps/api`, ở item đầu tiên lưu ảnh; vào New Libraries của plan | Bạn chọn S3 ngày 2026-12-12 (NFR19). Dùng SDK chính thức của AWS. Không dùng Spring Cloud AWS: api chỉ cần vài lệnh S3, và nó thêm một lớp cấu hình |
| Nơi lưu ảnh ở máy, CI và E2E | Một thư mục ở máy, chọn bằng biến môi trường (NFR19) | Không gói | Không cài gì | Lane và E2E chạy không cần tài khoản AWS, và không thêm cổng nào cho lane |
| Kho S3 giả cho test của api | S3Mock của Adobe, image Docker `adobe/s3mock`, chạy bằng `GenericContainer` của Testcontainers 2.0.5 có sẵn | 5.2.3; giấy phép Apache-2.0 | Chỉ trong test của `apps/api`; vào New Libraries của plan, để bạn duyệt cùng SDK | Integration test của code S3 không cần tài khoản AWS. Testcontainers chọn cổng ngẫu nhiên, nên các lane chạy song song không đụng nhau |
| Tải ảnh lên | Multipart của Spring MVC | Theo Spring Boot 4.0.10 | Không cài gì | Giới hạn 10 MB ở Spring và ở Caddy của admin (NFR13) |
| Lưu đè | `@Version` của `BaseEntity` | Có sẵn | Không cài gì | NFR10 |
| Làm mới web | `WebRevalidationClient` của api và webhook `/api/revalidate` của web, từ PCAR-8, thêm tag mới | Có sẵn | Không cài gì | NFR2 |
| Lược đồ | Postgres 17, Flyway từ V22 | Có sẵn | Không cài gì | NFR15, NFR16 |
| E2E và accessibility | Playwright với Chromium, Firefox, WebKit; `@axe-core/playwright` | 1.61.1, 4.12.1 | Có sẵn | AC12, AC34 |

Thư viện nào chưa có trong `dependencies.approved` của `.ai-orchestrator/project.yaml` thì vào New Libraries của plan, ở bản chính xác, và chỉ được cài ở item dùng nó. Ở Epic này, đó là hai gói TwelveMonkeys, BOM và module `s3` của AWS SDK for Java v2, và image `adobe/s3mock` chỉ dùng trong test.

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
  - đổi VND sang USD và làm tròn: 1.200.000 VND thành 46, 1.313.000 VND thành 51, với tỷ giá 26.000;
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
  - lưu ảnh ở nơi khác ngoài AWS S3 mà bạn đã chọn, hay dùng thêm dịch vụ trả phí khác;
  - đổi ngưỡng Lighthouse hay độ mượt;
  - đổi lược đồ DB ngoài plan.
- **Never:**
  - đặt giá thật hay tỷ giá thật trong code, migration hay seed;
  - chép ảnh, chữ, logo hay màu của các mẫu Pinterest hay của trang đối thủ;
  - đưa giá, link trang hay dữ liệu cá nhân vào tin soạn sẵn;
  - gửi chữ khách nhập hay nội dung tin vào GA4, Google Ads hay log;
  - làm tin soạn sẵn từ thẻ tuyến hay trang tuyến (Epic 8);
  - xóa một tuyến đã có URL;
  - hiện số giả, như điểm đánh giá hay số chuyến;
  - đặt khóa truy cập AWS S3 trong code, file cấu hình hay repo: khóa chỉ nằm trong biến môi trường.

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

## SEO

Phần của seo, cho các màn hình của web, app duy nhất có `seo: true`: USR-HOME01 (phần Epic này thêm), USR-ROUT01 và USR-ROUT02. Các màn hình của admin (ADM-ROUT01 đến ADM-ROUT04, ADM-SET02) không có ở đây, vì admin không bao giờ được lập chỉ mục. USR-ERR01 không đổi so với PCAR-8.

Chuỗi trong các bảng dưới đây là bản cuối của vi và en: fe-dev đặt nguyên văn vào `apps/web/messages/en.json` và `vi.json`, tiếng Việt lưu ở dạng Unicode NFC. Bản ko, zh, ja, fr dịch từ bản en bằng AI và bạn duyệt, như quyết định của PCAR-8, với từ khóa ở bảng "Từ khóa cho bản ko, zh, ja, fr" dưới đây. Chữ trong `{ngoặc nhọn}` là chỗ web điền dữ liệu. Số lượt tìm kiếm của mọi từ khóa là "chưa có số liệu": Epic chưa có số của Google Keyword Planner hay Search Console (bạn xác nhận ngày 2026-12-12).

Quy ước chung của PCAR-8 (template title `%s · <thương hiệu>`, bảng `lang`, hreflang và `og:locale`, tiếng Trung là `zh-Hans`, canonical không có `/` cuối và không query, robots.txt, `x-default` về `/en`) vẫn áp cho mọi trang dưới đây. Mục này chỉ nói thêm điều Epic này đổi.

### Chung cho các trang của Epic này

- **Kết quả tìm ngày 2026-12-12**, bằng tiếng Anh, Hàn, Pháp và Việt:
  - Đứng đầu cho "Da Nang to Hoi An private car" và "Hue to Hoi An private car" là trang sản phẩm của các sàn bán lại: Daytrip, Klook, Headout, Booking (mục trải nghiệm), KKday, Trip.com, và trang hoạt động của Marriott. Cùng với đó là một trang so sánh giá, vietnamtourism.com, ghi giá theo xe. "Da Nang airport transfer" cũng vậy, với Klook, Headout, Civitatis. Kết quả tiếng Hàn là Interpark và Waug; tiếng Pháp là Daytrip, Headout và Lokalee.
  - Các trang đó có: thời gian và quãng đường, loại xe, giá "từ", điều kiện hủy, chờ chuyến bay.
  - Các trang đó thiếu hay lẫn lộn: giá ghi theo người ("từ 6 USD mỗi người" của Daytrip) và theo xe lẫn nhau, nên khách không biết cả xe giá bao nhiêu; giờ chờ miễn phí ở sân bay khác nhau giữa các sàn (30 phút, 1 giờ, phụ phí tiền mặt cho tài xế); không nói ai vận hành và ai lái, vì là sàn bán lại.
- **Cách mỗi trang trả lời người tìm** (intent là mua hay đặt xe, định dạng trang là trang sản phẩm của một tuyến, và trang danh sách là trang chuyên mục):
  - Câu trả lời trước, ngay dưới H1: tuyến, thời gian, quãng đường và giá "từ" theo xe, trong một hai câu mà công cụ trả lời bằng AI trích được. Chi tiết (giá từng loại xe, giá gồm, điểm dừng) đi sau.
  - Không viết giá vào title hay meta description: giá do bạn sửa, và một giá cũ nằm trên Google làm khách hiểu sai.
- **Slug và đường dẫn** (xác nhận Q9):
  - Giữ `/{locale}/routes` và `/{locale}/routes/{slug}`, segment `routes` không dịch ở cả 6 ngôn ngữ. Lý do: từ khóa của khách nằm trong slug và title, không trong segment; dịch segment (ADR-0004 cho phép) thêm cấu hình `pathnames` và một bảng chuyển hướng nữa, mà đổi segment sau khi đã lập chỉ mục là khó.
  - Quy tắc slug, một cho mọi tuyến: tên điểm đi, rồi từ nối, rồi tên điểm đến, chữ Latin thường không dấu, nối bằng gạch ngang, không thêm "private-car" hay năm. `en`, `ko`, `zh`, `ja` dùng cùng slug tiếng Anh `da-nang-to-hoi-an`; `vi` là `da-nang-di-hoi-an`; `fr` là `da-nang-a-hoi-an`. Tuyến từ sân bay: `da-nang-airport-to-hoi-an`, `san-bay-da-nang-di-hoi-an`, `aeroport-da-nang-a-hoi-an`. Hai chiều của một cặp điểm có slug khác nhau ở thứ tự tên.
  - Ví dụ `da-nang-to-hoi-an-private-car` ở AC30 chỉ là ví dụ của việc đổi slug; quy tắc trên không thêm "private-car".
  - Đổi slug của trang đã lập chỉ mục là việc Ask first, và đã có bảng chuyển hướng 308 (AC30).
- **Không tranh từ khóa.** Mỗi từ khóa chính chỉ thuộc một trang. Trang chủ giữ `private car with driver Central Vietnam` (PCAR-8); danh sách tuyến giữ `private car routes Da Nang Hoi An Hue`; mỗi trang tuyến giữ tên cặp điểm của nó. Hai tuyến cùng điểm đi, như Đà Nẵng → Hội An và Sân bay Đà Nẵng → Hội An, khác nhau bằng chữ "airport" ở đầu title và H1.

  | Từ khóa chính (en) | Trang giữ nó | Chữ phân biệt |
  |---|---|---|
  | `private car with driver Central Vietnam` | USR-HOME01 | "with driver", cả miền |
  | `private car routes Da Nang Hoi An Hue` | USR-ROUT01 | "routes", cả ba thành phố |
  | `Da Nang to Hoi An private car` | USR-ROUT02, tuyến Đà Nẵng → Hội An | không có "airport" |
  | `Hue to Hoi An private car` | USR-ROUT02, tuyến Huế → Hội An | "Hue", có đèo Hải Vân |
  | `Da Nang airport to Hoi An transfer` | USR-ROUT02, tuyến Sân bay Đà Nẵng → Hội An | "airport … transfer" |
  | `Da Nang airport transfer` | USR-ROUT02, tuyến Sân bay Đà Nẵng → Đà Nẵng | không có "to Hoi An" |

  Quyết định (bạn đồng ý ngày 2026-12-12): tuyến "Sân bay Đà Nẵng → Đà Nẵng" là trang giữ `Da Nang airport transfer`. Tuyến này có trong dữ liệu thử của Development, và bạn tự nhập nó ở admin khi lên Production. Tên tuyến và title của nó theo hàng cuối của bảng "Ví dụ" ở USR-ROUT02, không theo công thức "{From} to {To}"; slug vẫn theo quy tắc: `da-nang-airport-to-da-nang`, `san-bay-da-nang-di-da-nang`, `aeroport-da-nang-a-da-nang`.

  Trang chủ link tới các trang này bằng menu "Routes" và cột "Popular routes". Mỗi trang tuyến link về danh sách bằng chữ "All routes" và tới trang tuyến khác bằng chữ khác nhau, như dưới đây.
- **hreflang và sitemap theo bản dịch có thật.** Một trang chỉ liệt kê trong hreflang và sitemap ngôn ngữ nào mà trang đó trả 200 và được lập chỉ mục ở ngôn ngữ ấy. `x-default` trỏ bản `/en` khi bản `en` có; không có bản `en` thì không có `x-default`. Mọi bản của trang tự liệt kê chính nó. `og:locale:alternate` theo cùng tập ngôn ngữ trong hreflang của trang, trừ ngôn ngữ của trang (bạn quyết ở Q1 của comment 11128 trên PCAR-52). Không `lastmod` ở Epic này, như PCAR-8: nội dung trang còn phụ thuộc tên địa điểm và tỷ giá, nên ngày sửa của bản dịch không phải ngày đổi nội dung của trang.
- **Ảnh chia sẻ (Open Graph).** Danh sách tuyến dùng ảnh chia sẻ theo ngôn ngữ của PCAR-8. Trang tuyến dùng ảnh bìa của tuyến, khi tuyến có ảnh bìa: URL tuyệt đối, công khai không cần đăng nhập, JPEG hay WebP rộng ít nhất 1200 px, `og:image:alt` là chữ thay thế của ảnh bìa dưới đây. Tuyến chưa có ảnh bìa thì dùng ảnh chia sẻ của PCAR-8. `og:title` là phần `%s` của title, `og:description` là meta description, `og:type` là `website`.
- **Ảnh lưu ở AWS S3** (bạn quyết ngày 2026-12-12). Nơi lưu không làm đổi URL mà khách và công cụ tìm kiếm thấy:
  - URL ảnh trong HTML, `og:image` và JSON-LD là URL trên host của web (NFR14), không phải URL của bucket;
  - URL đó cố định, chỉ đổi khi ảnh đổi (NFR5). Không dùng URL ký tạm của S3: nó hết hạn, làm vỡ ảnh chia sẻ và ảnh đã được lập chỉ mục;
  - trên Production, URL đó mở được không cần đăng nhập, không bị robots.txt chặn và không có `X-Robots-Tag: noindex`.
- **JSON-LD:** một thẻ `application/ld+json` mỗi trang, chứa một `@graph`, `@id` tuyệt đối, như PCAR-8 và blog-schema. Thoát ký tự `<` (NFR11). Mọi graph có Organization và WebSite của PCAR-8.
- **Giới hạn độ dài** (cho chuỗi do bạn nhập ở admin; giới hạn cứng của NFR10 cao hơn):
  - en, vi, fr: phần title `%s` tối đa 42 ký tự, để cả title với thương hiệu "Lantern Drivers" không quá 60; meta description 150 đến 160.
  - ko, zh, ja: chữ rộng gần gấp đôi, nên phần title `%s` khoảng 20 ký tự và meta description khoảng 80 ký tự.

### USR-HOME01 · Trang chủ (`/{locale}`)

Epic này không đổi title, meta description, H1, đoạn mở đầu, `Intent`, `Cluster`, từ khóa hay JSON-LD của trang chủ: tất cả vẫn như mục SEO của PCAR-8. Thanh nhắn tin không thêm H2 hay đoạn văn cho trang; nó là một form. Epic này chỉ thêm các chuỗi dưới đây.

- **Intent:** mua hay đặt dịch vụ. **Cluster:** pillar của chủ đề "xe riêng có tài xế ở miền Trung". Từ nay có hai link vào các trang vệ tinh: menu "Routes" và cột "Popular routes".
- **Từ khóa:** giữ `private car with driver Central Vietnam` (en) và `thuê xe riêng có tài xế miền Trung` (vi), chưa có số liệu.
- **Không tranh từ khóa:** chữ trên thanh nhắn tin không có "private car with driver Central Vietnam". "Routes" ở menu là nhãn của trang danh sách, không phải từ khóa của trang chủ.
- **Chữ của thanh nhắn tin** (USR-HOME01.22 đến .29, nhãn viết cho người dùng, không nhồi từ khóa):

| Text | vi | en |
|---|---|---|
| Form, aria-label [22] | Đặt xe riêng qua WhatsApp | Book a private car on WhatsApp |
| Nhãn ô Từ [23] | Từ | From |
| Nhãn ô Đến [25] | Đến | To |
| Placeholder [23], [25] | Thành phố, sân bay hoặc khách sạn | City, airport or hotel |
| Nút đổi chiều, aria-label [24] | Đổi chỗ Từ và Đến | Swap From and To |
| Nhãn ô Thời gian đón [26] | Thời gian đón (giờ VN) | Pickup time (VN time) |
| Lỗi giờ đón [27] | Thời gian đón đã qua. Hãy chọn thời gian muộn hơn (giờ Việt Nam). | Pickup time has passed. Choose a later time (Vietnam time). |
| Nhãn ô Số khách [28] | Số khách | Passengers |
| Nút "−", aria-label [28] | Bớt một khách | Fewer passengers |
| Nút "+", aria-label [28] | Thêm một khách | More passengers |
| Nút [29] | Nhắn WhatsApp | Message on WhatsApp |
| Chữ ẩn của nút [29] | (mở trong tab mới) | (opens in a new tab) |
| Mục menu [3], [30] | Tuyến xe | Routes |
| Menu chính, aria-label [3], [30] | Menu chính | Main |
| Nhãn cột footer [16] | Tuyến phổ biến | Popular routes |
| Chữ link của cột footer [16] | {from} đi {to} | {from} to {to} |

- **Chữ link của cột "Popular routes"** (seo đổi chữ, theo quyết định của story Danh sách tuyến): bằng chữ, không bằng mũi tên, vì "Da Nang to Hoi An" là cụm khách tìm và trình đọc màn hình đọc được. `{from}` và `{to}` là tên địa điểm ở ngôn ngữ trang. Mẫu của từng ngôn ngữ: en `{from} to {to}`, vi `{from} đi {to}`, fr `{from} à {to}`, ko `{from}에서 {to}`, ja `{from}から{to}`, zh `{from}到{to}`. Nhãn nút [29] của bản ko, zh, ja, fr dịch từ bản en, và giữ "WhatsApp" nguyên.
- **Alt:** thanh không có ảnh. Ảnh hero vẫn trang trí, `aria-hidden`, như PCAR-8.
- **Technical:** không đổi so với PCAR-8: canonical chính nó, hreflang 6 ngôn ngữ và `x-default` → `/en`, có trong sitemap. Thanh có trong HTML của server (AC1).
- **Core Web Vitals:** LCP dưới 2,5 s, INP dưới 200 ms, CLS dưới 0,1. H1 vẫn là LCP; thanh không thêm ảnh; dòng lỗi [27] chỉ hiện sau khi bấm nên không tính vào CLS (NFR4).

### USR-ROUT01 · Danh sách tuyến (`/{locale}/routes`)

- **Intent:** mua hay so sánh: khách muốn thấy các tuyến và giá của cả xe. Dạng trang: chuyên mục của sàn, như danh sách "Da Nang International Airport Transfers" của Klook, hay danh sách chuyển xe theo tuyến của Daytrip.
- **Cluster:** pillar của các trang tuyến, và vệ tinh của trang chủ. Danh sách link tới mọi tuyến hiện ở ngôn ngữ trang, mỗi tuyến một thẻ.
- **Keywords:**
  - en: primary `private car routes Da Nang Hoi An Hue` (chưa có số liệu); secondary `private car prices Da Nang Hoi An Hue`, `fixed price private car Central Vietnam`, `4 seat 7 seat private car Vietnam`.
  - vi: primary `tuyến xe riêng Đà Nẵng Hội An Huế` (chưa có số liệu); secondary `giá xe riêng Đà Nẵng Hội An Huế`, `xe riêng 4 chỗ 7 chỗ giá cố định`.
- **Ranking pages:** các trang chuyên mục của sàn bán lại, hiện giá theo người hoặc "từ". Đều thiếu: giá cả xe của cả xe 4 chỗ và 7 chỗ cạnh nhau, và người vận hành.
- **Slug:** `/{locale}/routes`, như nhau ở 6 ngôn ngữ.

| Text | vi | en |
|---|---|---|
| Title (phần `%s`) | Tuyến xe riêng: Đà Nẵng, Hội An, Huế | Private car routes: Da Nang, Hoi An, Hue |
| Title đầy đủ | Tuyến xe riêng: Đà Nẵng, Hội An, Huế · Lantern Drivers (54 ký tự) | Private car routes: Da Nang, Hoi An, Hue · Lantern Drivers (58 ký tự) |
| Meta description | Giá cố định theo xe cho xe riêng 4 chỗ và 7 chỗ giữa Đà Nẵng, Hội An và Huế, có đón sân bay. Xem giá VND kèm USD của từng tuyến rồi nhắn tin để đặt xe. (151 ký tự) | Fixed price per car on every route between Da Nang, Hoi An and Hue, in 4- or 7-seat cars. See prices in VND and USD, then message us to book your ride. (151 ký tự) |
| Nhãn USR-ROUT01.2 | Tuyến xe | Routes |
| H1 USR-ROUT01.3 (cụm nhấn in đậm) | Tuyến xe riêng khắp **miền Trung** Việt Nam | Private car routes across **Central Vietnam** |
| Đoạn mô tả USR-ROUT01.4 | Giá cố định theo xe cho các chuyến xe riêng quanh Đà Nẵng, Hội An và Huế, xe 4 chỗ hoặc 7 chỗ. Chọn một tuyến để xem giá đã gồm những gì. | Fixed prices per car for private rides around Da Nang, Hoi An and Hue, in 4-seat and 7-seat cars. Choose a route to see what the price includes. |
| H2 mỗi thẻ [9] | {from} → {to} | {from} → {to} |
| Nhãn thẻ [8] | Đón sân bay | Airport pickup |
| Nhãn loại xe [11] | Xe 4 chỗ · Xe 7 chỗ | 4 seats · 7 seats |
| Thời gian và quãng đường [10] | ≈ 3 giờ · 120 km | ≈ 3 hours · 120 km |
| H2 chưa có tuyến [12] | Chưa có tuyến nào | No routes yet |
| Mô tả chưa có tuyến [12] | Các tuyến sẽ sớm có. Hãy nhắn cho chúng tôi chuyến đi của bạn. | Routes are coming soon. Message us with your trip. |
| H2 dải kêu gọi [13] | Chưa thấy tuyến bạn cần? | Can't find your route? |
| Mô tả dải kêu gọi [13] | Nhắn cho chúng tôi nơi bạn muốn đến. | Message us with where you want to go. |
| Alt ảnh bìa của thẻ [7] | Rỗng | Rỗng |

- **Outline:** một H1; mỗi tuyến một H2 là tên thẻ; một H2 của dải kêu gọi. Đoạn mô tả có mặt ba thành phố, loại xe và "giá cố định theo xe" trong 100 chữ đầu; H1 có primary "private car routes" (en) và "tuyến xe riêng" (vi). Title mang tên ba thành phố, vì khách tìm theo thành phố.
- **Alt của ảnh bìa trong thẻ:** rỗng, vì thẻ là một link có tên tuyến (đồng ý với ux).
- **Information gain:** trang đặt giá của xe 4 chỗ và xe 7 chỗ cạnh nhau cho mỗi tuyến, cả VND và USD, tính theo xe, không theo người; các trang sàn thường ghi theo người hay chỉ một loại xe. Đó là dữ liệu của chính Lantern Drivers, nên đúng dạng trang này.
- **E-E-A-T:** kênh liên hệ thật của cấu hình; kênh trống thì ẩn (AC31 của PCAR-8); không số đánh giá, số chuyến hay "tốt nhất" nào. Giá do bạn nhập, nên cập nhật khi đổi.
- **Internal links:** mỗi thẻ → trang tuyến, với chữ link là tên "{from} → {to}"; footer → "Popular routes"; wordmark → `/{locale}`.
- **Technical:**
  - JSON-LD: `@graph` gồm Organization, WebSite, `CollectionPage` (`@id` `{origin}/en/routes#webpage`, `name`, `description`, `inLanguage`, `breadcrumb`) và BreadcrumbList (Home → Routes). Không `ItemList`: Google không hiện rich result cho nó ở loại trang này.
  - Canonical chính nó, không query. hreflang theo quy tắc "bản dịch có thật" ở mục chung, trỏ `/en/routes` làm `x-default`.
  - **Ngôn ngữ chưa có tuyến hiện nào** (AC14): trang trả 200 với `noindex, follow`, không có trong sitemap, và không có trong hreflang của các ngôn ngữ khác, để Google không giữ một trang "chưa có tuyến" trong chỉ mục. Khi có tuyến đầu tiên, trang thành `index, follow` trong 30 giây như mọi thay đổi khác. Quyết định này bạn đồng ý ngày 2026-12-12: khi AC14 hay AC29 ghi khác, theo mục này.
  - Khi api lỗi và chưa có bản nào: mã 5xx với `noindex`, như NFR3.
  - Ảnh chia sẻ theo mục chung.
- **Core Web Vitals:** LCP dưới 2,5 s, INP dưới 200 ms, CLS dưới 0,1. LCP là ảnh của thẻ đầu (hay H1 khi thẻ đầu chưa có ảnh); chỉ một ảnh `fetchpriority="high"`, thẻ thứ ba trở đi lazy; mọi ảnh có `width` và `height` (NFR5).

### USR-ROUT02 · Trang tuyến (`/{locale}/routes/{slug}`)

Phần lớn chữ của trang là chữ bạn nhập ở admin cho từng tuyến: tên tuyến (H1), title, meta description, đoạn giới thiệu, giá gồm và không gồm. Mục này không viết chúng cho tuyến thật. Nó đưa ra bốn thứ: chuỗi giao diện cố định (bản cuối), công thức và ví dụ cho chữ bạn nhập, hướng dẫn nhập cho hướng dẫn dùng, và phần kỹ thuật.

- **Intent:** mua hay đặt xe cho một tuyến cụ thể. Dạng trang: trang sản phẩm của một tuyến, với giá "từ", loại xe, điều kiện gồm và không gồm, và nút đặt.
- **Cluster:** vệ tinh của USR-ROUT01 (link "All routes") và của trang chủ. Link ngang tới tuyến chiều ngược lại và tới tối đa 3 tuyến cùng điểm đi.
- **Keywords:** mỗi tuyến một primary riêng, theo công thức "{điểm đi} to {điểm đến} private car" (en). Các primary của ba từ khóa mục tiêu của G1 nằm ở bảng "Không tranh từ khóa" của mục chung và bảng "Ví dụ" dưới đây. Mọi số lượt tìm là "chưa có số liệu".
- **Ranking pages:** như mục chung. Trang của Lantern Drivers khác ở chỗ ghi giá cả xe, cả hai loại xe, và nói rõ giá gồm gì.
- **Slug:** theo quy tắc ở mục chung.

**Chuỗi giao diện cố định** (bản cuối; điền `{...}` từ dữ liệu):

| Text | vi | en |
|---|---|---|
| Câu trả lời đầu trang, đứng đầu USR-ROUT02.8 | Xe riêng từ {from} đến {to}: {duration}, {distance} km. Giá cố định từ {price} cho cả xe, chọn xe {vehicles, select, both {4 chỗ hoặc 7 chỗ} four {4 chỗ} other {7 chỗ}}. | Private car from {from} to {to}: {duration}, {distance} km. Fixed price from {price} per car, in {vehicles, select, both {a 4- or 7-seat car} four {a 4-seat car} other {a 7-seat car}}. |
| Link [3] | Tất cả tuyến | All routes |
| Chữ "từ" của giá [5] | từ | from |
| H2 giá [9] | Giá xe {from} đi {to} | Prices: {from} to {to} |
| Ghi chú giá [9] | Giá tính theo xe, không tính theo người. | Price per car, not per person. |
| Loại xe [7], [10], [11] | Xe 4 chỗ · Xe 7 chỗ | 4 seats · 7 seats |
| Sức chứa [10] | Hợp cho tối đa 3 khách | Fits up to 3 passengers |
| Sức chứa [11] | Hợp cho tối đa 6 khách | Fits up to 6 passengers |
| Chữ dẫn [12] | Đặt xe qua chat | Book by chat |
| H2 giá gồm, giá không gồm [13], [14] | Giá đã gồm gì | What's included |
| H3 [13], [14] | Đã gồm · Chưa gồm | Included · Not included |
| H2 đón sân bay [15] | Đón tại {airport} | Pickup at {airport} |
| H3 bước 1 đến 3 [15] | Tài xế đợi ở đâu · Chờ bao lâu · Nếu chuyến bay trễ | Where your driver waits · How long we wait · If your flight is late |
| Eyebrow bước [15] | Bước 1 · Bước 2 · Bước 3 | Step 1 · Step 2 · Step 3 |
| H2 điểm dừng [16] | Điểm dừng dọc đường | Stops along the way |
| Eyebrow chiều ngược lại [17] | Chiều ngược lại | Return trip |
| H2 tuyến khác [18] | Các tuyến khác từ {from} | More routes from {from} |
| H2 dải kêu gọi [19] | Sẵn sàng đặt xe? Nhắn cho chúng tôi. | Ready to book? Message us. |
| Mô tả dải kêu gọi [19] | Cho chúng tôi biết ngày đi và số khách. | Tell us the date and the number of passengers. |
| Nhãn thanh liên hệ [21], aria-label | Liên hệ | Contact |
| Alt ảnh bìa [2] | Tuyến xe riêng từ {from} đến {to} | Private car route from {from} to {to} |
| Alt ảnh điểm dừng [16] | Rỗng (tên địa điểm đứng ngay cạnh) | Rỗng |
| Alt ảnh xem trước ở thẻ khác [18] | Rỗng | Rỗng |

- Chữ "airport" trong H2 đón sân bay lấy từ tên địa điểm (như "Sân bay Đà Nẵng", "Da Nang Airport"), nên H2 đọc "Pickup at Da Nang Airport".
- **Cấp tiêu đề:** một H1 (tên tuyến). H2: giá, giá gồm, đón sân bay, điểm dừng, tuyến khác, dải kêu gọi. H3: loại xe ở khối giá không cần (là thẻ); "Included" và "Not included"; ba bước đón sân bay; mỗi điểm dừng; và tên mỗi thẻ ở "More routes from {from}", vì thẻ ở đó nằm dưới H2, khác danh sách tuyến nơi tên thẻ là H2. Thẻ tuyến cần nhận cấp tiêu đề qua tham số.
- **Câu trả lời đầu trang:** `{duration}` và `{price}` viết theo cùng bộ định dạng của USR-ROUT02.5 và .6 (`≈ 3 giờ`, `1.200.000 VND (~$46)`), và `{price}` là giá thấp nhất, như giá "từ". Với chỉ một loại xe có giá, `{vehicles}` là `four` hay `seven`. Câu này luôn có, kể cả khi đoạn giới thiệu trống (bạn đồng ý ngày 2026-12-12): web tự dựng nó từ dữ liệu của tuyến, ở HTML của server. Nó mang tên tuyến và thông tin một công cụ trả lời bằng AI có thể trích nguyên câu. Vì vậy khối USR-ROUT02.8 luôn hiện; đoạn giới thiệu trống thì khối chỉ có câu này.

**Công thức cho chữ bạn nhập** (cho từng ngôn ngữ; web thêm ` · <thương hiệu>` vào title, nên đừng gõ thương hiệu):

| Trường | Công thức en | Công thức vi |
|---|---|---|
| Tên tuyến (H1) | `{From} to {To} private car` | `Xe riêng {Từ} đi {Đến}` |
| Title | `{From} to {To} Private Car with Driver`, tối đa 42 ký tự | `Xe riêng {Từ} đi {Đến} có tài xế`, tối đa 42 ký tự |
| Meta description | `{From} to {To} by private car: about {thời gian}, {km} km. Fixed price per car, 4- or 7-seat, {một điều có thật của tuyến}. Message us to book your ride today.` | `Xe riêng {Từ} đi {Đến}: khoảng {thời gian}, {km} km. Giá cố định theo xe, chọn xe 4 chỗ hoặc 7 chỗ, {một điều có thật}. Nhắn tin cho chúng tôi để đặt xe hôm nay.` |

Tên tuyến chứa cụm khách tìm; title thêm "with Driver" (hay "có tài xế") để khác tên tuyến. Tuyến từ sân bay thay "private car" bằng "private transfer" (en) và "xe đưa đón" (vi), như hàng "Sân bay Đà Nẵng → Hội An" dưới đây.

**Ví dụ** (cho dữ liệu thử của AC46 và cho bạn; số thời gian và km là số của ví dụ, bạn thay bằng số thật của tuyến). Tên tuyến, title và meta description của bản en và vi; tên tuyến và title của bản ko và fr, vì SEO làm trước bằng en, ko, fr; zh và ja dịch từ en, với từ khóa ở bảng dưới.

| Tuyến | Ngôn ngữ | Tên tuyến (H1) | Title (phần `%s`) | Meta description |
|---|---|---|---|---|
| Đà Nẵng → Hội An | en | Da Nang to Hoi An private car | Da Nang to Hoi An Private Car with Driver (41) | Da Nang to Hoi An by private car: about 1 hour, 30 km. Fixed price per car in a 4- or 7-seat car, with a local driver. Message us to book your ride today. (154) |
| | vi | Xe riêng Đà Nẵng đi Hội An | Xe riêng Đà Nẵng đi Hội An có tài xế (36) | Xe riêng Đà Nẵng đi Hội An: khoảng 1 giờ, 30 km. Giá cố định theo xe, chọn xe 4 chỗ hoặc 7 chỗ, tài xế địa phương. Nhắn tin cho chúng tôi để đặt xe hôm nay. (156) |
| | ko | 다낭에서 호이안까지 단독 차량 | 다낭 호이안 단독 차량, 기사 포함 | AI dịch từ bản en |
| | fr | Voiture privée de Da Nang à Hoi An | Transfert privé de Da Nang à Hoi An (35) | AI dịch từ bản en |
| Huế → Hội An | en | Hue to Hoi An private car | Hue to Hoi An Private Car with Driver (37) | Hue to Hoi An by private car over the Hai Van Pass: about 3 hours, 120 km. Fixed price per car, 4- or 7-seat, with stops. Message us to book your ride today. (158) |
| | vi | Xe riêng Huế đi Hội An | Xe riêng Huế đi Hội An qua đèo Hải Vân (38) | Xe riêng Huế đi Hội An qua đèo Hải Vân: khoảng 3 giờ, 120 km. Giá cố định theo xe 4 chỗ hoặc 7 chỗ, có điểm dừng ngắm cảnh. Nhắn tin để đặt xe hôm nay. (151) |
| | ko | 후에에서 호이안까지 단독 차량 | 후에 호이안 단독 차량, 기사 포함 | AI dịch từ bản en |
| | fr | Voiture privée de Hué à Hoi An | Transfert privé de Hué à Hoi An (31) | AI dịch từ bản en |
| Sân bay Đà Nẵng → Hội An | en | Da Nang Airport to Hoi An private transfer | Da Nang Airport to Hoi An Private Transfer (42) | Da Nang Airport to Hoi An private transfer, with pickup after you land. Fixed price per car, 4- or 7-seat, local driver. Message us to book your ride today. (156) |
| | vi | Xe đưa đón sân bay Đà Nẵng đi Hội An | Xe sân bay Đà Nẵng đi Hội An có tài xế (38) | Xe đưa đón từ sân bay Đà Nẵng đi Hội An, tài xế đón bạn sau khi hạ cánh. Giá cố định theo xe 4 chỗ hoặc 7 chỗ. Nhắn tin cho chúng tôi để đặt xe hôm nay. (152) |
| | ko | 다낭공항에서 호이안까지 픽업 차량 | 다낭공항 호이안 픽업 차량 | AI dịch từ bản en |
| | fr | Transfert privé de l'aéroport de Da Nang à Hoi An | Transfert aéroport Da Nang à Hoi An (35) | AI dịch từ bản en |
| Sân bay Đà Nẵng → Đà Nẵng | en | Da Nang airport transfer | Da Nang Airport Transfer, Private Car (37) | Da Nang airport transfer by private car: about 20 minutes to the city, fixed price per car in a 4- or 7-seat car. Message us to book your pickup today. (151) |
| | vi | Xe đưa đón sân bay Đà Nẵng | Xe đưa đón sân bay Đà Nẵng, xe riêng (36) | Xe đưa đón sân bay Đà Nẵng về trung tâm thành phố bằng xe riêng: khoảng 20 phút, giá cố định theo xe 4 chỗ hoặc 7 chỗ. Nhắn tin để đặt xe đón bạn hôm nay. (153) |
| | ko | 다낭공항 픽업 샌딩 | 다낭공항 픽업 샌딩 단독 차량 | AI dịch từ bản en |
| | fr | Transfert privé depuis l'aéroport de Da Nang | Transfert aéroport de Da Nang (29) | AI dịch từ bản en |

Số ký tự trong ngoặc là của bản Latin, đếm cả dấu cách. Bản vi của hàng Sân bay Đà Nẵng → Hội An và Sân bay Đà Nẵng → Đà Nẵng dùng "sân bay Đà Nẵng" nguyên vẹn để khớp từ khóa của khách.

**Từ khóa chính của bản ko, zh, ja, fr** (người dịch dùng chúng trong title, tên tuyến và meta, thay cho dịch sát từng chữ). Kết quả tiếng Hàn và Pháp đã xem ngày 2026-12-12: các trang đứng đầu viết "다낭 호이안 단독 차량 기사 포함", "다낭공항 픽업 샌딩" và "transfert privé Da Nang Hoi An". Bản zh và ja chưa kiểm kết quả tìm; người bản ngữ soát khi có điều kiện.

| Tuyến | ko | zh | ja | fr |
|---|---|---|---|---|
| Đà Nẵng → Hội An | `다낭 호이안 단독 차량` | `岘港到会安包车` | `ダナン ホイアン 専用車` | `transfert privé Da Nang Hoi An` |
| Huế → Hội An | `후에 호이안 단독 차량` | `顺化到会安包车` | `フエ ホイアン 専用車` | `transfert privé Hué Hoi An` |
| Sân bay Đà Nẵng → Hội An | `다낭공항 호이안 픽업` | `岘港机场到会安接送` | `ダナン空港 ホイアン 送迎` | `transfert aéroport Da Nang Hoi An` |
| Sân bay Đà Nẵng → Đà Nẵng | `다낭공항 픽업 샌딩` | `岘港机场接送` | `ダナン空港 送迎` | `transfert aéroport Da Nang` |
| Danh sách tuyến | `다낭 호이안 후에 단독 차량` | `岘港 会安 顺化 包车` | `ダナン ホイアン フエ 専用車` | `trajets en voiture privée Da Nang Hoi An Hué` |

Số lượt tìm của mọi từ khóa: chưa có số liệu.

- **Outline và nơi từ khóa đứng:**
  - H1 là tên tuyến: có primary nguyên cụm, gần đầu.
  - Câu trả lời đầu trang (USR-ROUT02.8) mang điểm đi, điểm đến, "private car" hay "xe riêng" trong 100 chữ đầu, rồi đến đoạn giới thiệu của bạn.
  - H2 "Prices: {from} to {to}" lặp tên tuyến một lần, đó là H2 duy nhất mang nó; các H2 khác dùng chữ thường của giao diện. Không nhắc primary trong mọi đoạn.
  - Đoạn giới thiệu: xem hướng dẫn nhập.
- **Information gain:** giá cả xe cho từng loại xe, VND kèm USD; "Giá đã gồm gì" riêng từng tuyến (cầu đường, vé, ghế trẻ em khác nhau theo tuyến); đoạn đón sân bay với giờ chờ miễn phí là chính sách của chính bạn, trong khi các sàn mỗi nơi một kiểu; điểm dừng với mô tả của bạn. Không bịa số nào: mọi số đến từ admin.
- **E-E-A-T:**
  - **Trust:** giá và điều kiện đúng với điều bạn cam kết; kênh liên hệ thật ở header, thanh đáy và dải kêu gọi; không điểm đánh giá, số chuyến hay "tốt nhất" nào (Never của SPEC).
  - **Experience:** mô tả điểm dừng và đoạn đón sân bay do bạn, người chạy tuyến, viết bằng điều bạn đã thấy và đã làm.
  - **Authority và Expertise:** trang Giới thiệu và tài xế (F09, F06) chưa có; khi có, trang tuyến link tới chúng. Ở Epic này, thương hiệu và kênh liên hệ là tín hiệu duy nhất, đừng thêm tên người hay năm kinh nghiệm không có thật.
- **Internal links** (chữ link khác nhau):
  - đầu trang: "All routes" → `/{locale}/routes`;
  - chiều ngược lại: eyebrow "Return trip", chữ link là tên tuyến của chiều đó (H1 của nó, như "Hoi An to Da Nang private car");
  - cuối trang: H2 "More routes from {from}" với tối đa 3 thẻ, chữ link là "{from} → {to}" của từng thẻ;
  - footer: cột "Popular routes" với chữ `{from} to {to}`; wordmark → `/{locale}`.
- **Technical:**
  - **JSON-LD:** một `@graph`: Organization và WebSite như PCAR-8; WebPage có `mainEntity` → Product, `breadcrumb` → BreadcrumbList và `primaryImageOfPage` → ImageObject (nếu có ảnh bìa); BreadcrumbList Home → Routes → tên tuyến; Product với một Offer cho mỗi loại xe có giá. Không FAQPage (Google bỏ), không `aggregateRating` hay `review`, không giá USD trong Offer (một Offer một đơn vị tiền). Không `availability`: dịch vụ này không có tồn kho, còn xe trống theo ngày khách đặt. Mọi giá trị bằng đúng chữ hiện trên trang. Mẫu của bản `/en` của tuyến Đà Nẵng → Hội An:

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
          "@id": "{origin}/en/routes/da-nang-to-hoi-an#webpage",
          "url": "{origin}/en/routes/da-nang-to-hoi-an",
          "name": "Da Nang to Hoi An Private Car with Driver",
          "description": "Da Nang to Hoi An by private car: about 1 hour, 30 km. Fixed price per car in a 4- or 7-seat car, with a local driver. Message us to book your ride today.",
          "inLanguage": "en",
          "isPartOf": { "@id": "{origin}/#website" },
          "breadcrumb": { "@id": "{origin}/en/routes/da-nang-to-hoi-an#breadcrumb" },
          "mainEntity": { "@id": "{origin}/en/routes/da-nang-to-hoi-an#product" },
          "primaryImageOfPage": { "@id": "{origin}/en/routes/da-nang-to-hoi-an#primaryimage" }
        },
        {
          "@type": "BreadcrumbList",
          "@id": "{origin}/en/routes/da-nang-to-hoi-an#breadcrumb",
          "itemListElement": [
            { "@type": "ListItem", "position": 1, "name": "Home", "item": "{origin}/en" },
            { "@type": "ListItem", "position": 2, "name": "Routes", "item": "{origin}/en/routes" },
            { "@type": "ListItem", "position": 3, "name": "Da Nang to Hoi An private car", "item": "{origin}/en/routes/da-nang-to-hoi-an" }
          ]
        },
        { "@type": "ImageObject", "@id": "{origin}/en/routes/da-nang-to-hoi-an#primaryimage", "url": "{coverUrl}", "width": 1200, "height": 630 },
        {
          "@type": "Product",
          "@id": "{origin}/en/routes/da-nang-to-hoi-an#product",
          "name": "Da Nang to Hoi An private car",
          "description": "Da Nang to Hoi An by private car: about 1 hour, 30 km. Fixed price per car in a 4- or 7-seat car, with a local driver. Message us to book your ride today.",
          "image": "{coverUrl}",
          "brand": { "@type": "Brand", "name": "Lantern Drivers" },
          "offers": [
            { "@type": "Offer", "name": "4-seat car", "description": "Price per car. Fits up to 3 passengers.", "price": "1200000", "priceCurrency": "VND", "url": "{origin}/en/routes/da-nang-to-hoi-an", "seller": { "@id": "{origin}/#organization" } },
            { "@type": "Offer", "name": "7-seat car", "description": "Price per car. Fits up to 6 passengers.", "price": "1500000", "priceCurrency": "VND", "url": "{origin}/en/routes/da-nang-to-hoi-an", "seller": { "@id": "{origin}/#organization" } }
          ]
        }
      ]
    }
    ```

    Giá `1200000` và `1500000` là số của ví dụ, không phải giá thật. `ImageObject` và `image` chỉ có khi tuyến có ảnh bìa, với kích thước thật của ảnh; không có thì bỏ cả hai và bỏ `primaryImageOfPage`. Tuyến chỉ có một giá thì chỉ một Offer. `name` của WebPage là phần `%s` của title, như trang chủ của PCAR-8. Bản ngôn ngữ khác có `@id`, `url`, `inLanguage`, chữ và `item` của riêng nó. Google có thể không hiện rich result cho một dịch vụ đặt xe: markup vô hại, và không thay chữ trên trang.
  - **Canonical** chính nó; **hreflang** theo bản dịch Đã đăng ở mục chung; **`lang`** theo ngôn ngữ trang; có trong sitemap với `xhtml:link` của các bản đó; `index, follow` khi cờ lập chỉ mục bật, `noindex` khi tắt (AC34 của PCAR-8).
  - Slug không có, tuyến Ẩn, hay ngôn ngữ chưa có bản Đã đăng: 404 `noindex` (AC27), không canonical, không hreflang. Slug cũ: 308 (AC30), không có trong sitemap.
  - Ảnh chia sẻ theo mục chung.
- **Core Web Vitals:** LCP dưới 2,5 s, INP dưới 200 ms, CLS dưới 0,1.
  - LCP là ảnh bìa: nằm trong HTML của server, `fetchpriority="high"`, không lazy, có kích thước cố định, tối đa 120 KB ở bản Lighthouse mobile tải (NFR5). Tuyến chưa có ảnh thì LCP là H1.
  - Thanh liên hệ cố định ở đáy có nền đặc và không đổi chiều cao, nên không làm CLS.
  - Mọi chữ, giá và danh sách có trong HTML của server (AC31).

**Hướng dẫn nhập cho hướng dẫn dùng** (admin; seo không viết dữ liệu này):

- **Tên tuyến (H1):** theo công thức, ví dụ "Da Nang to Hoi An private car". Ngắn, một dòng, không có dấu "→", không có thương hiệu. Tối đa 60 ký tự cho dễ đọc; giới hạn cứng là 120.
- **Title:** khoảng 35 đến 42 ký tự ở en, vi, fr; khoảng 20 ở ko, zh, ja. Từ khóa của tuyến đứng đầu. Không thương hiệu (web tự thêm cuối), không giá, không "tốt nhất" hay "rẻ nhất".
- **Meta description:** 150 đến 160 ký tự ở en, vi, fr; khoảng 80 ở ko, zh, ja. Nói tên hai nơi, thời gian và quãng đường thật, "giá cố định theo xe", một điều có thật của tuyến (điểm dừng, đón sân bay, qua đèo), rồi lời mời nhắn tin. Không giá: giá đổi mà chữ này nằm lại trên Google.
- **Đoạn giới thiệu** (không bắt buộc, nên có): 60 đến 120 chữ. Mở bằng điều khách cần nhất: đi đường nào, mất bao lâu, dừng ở đâu. Đoạn này hiện sau câu tóm tắt tự động của web, nên đừng lặp lại thời gian, quãng đường hay giá. Viết bằng điều bạn đã thấy trên đường, không văn quảng cáo, không nhồi tên tuyến.
- **Giá gồm và giá không gồm:** mỗi dòng một mục ngắn ("Xăng và tài xế", "Phí cầu đường", "Vé tham quan"). Ghế trẻ em, nếu có, ghi ở đây. Chỉ ghi điều bạn thực làm.
- **Slug:** theo quy tắc ở mục chung; đổi sau khi trang đã đăng thì thêm một lần chuyển hướng, nên chọn kỹ ngay từ đầu.
- **Ảnh bìa:** ảnh ngang, chụp đúng tuyến (đèo, biển, phố), chủ thể ở giữa, vì web cắt ảnh dọc 4:5 ở thẻ và ngang 1,91:1 khi chia sẻ. Ít nhất 1600 px chiều rộng. Chữ thay thế web tự lấy từ tên địa điểm, nên ảnh phải hợp với "tuyến từ A đến B".
- **Mô tả điểm dừng** (ở trang Địa điểm): một câu, 15 đến 30 chữ, nói khách thấy gì ở đó. **Đoạn "Đón sân bay":** mỗi mục một đến ba câu, giờ chờ miễn phí ghi bằng con số ("chờ miễn phí tối đa 60 phút sau khi hạ cánh"); đó là cam kết.
- Mọi bản dịch ở 6 ngôn ngữ viết cho khách ở ngôn ngữ đó: cùng ý, không dịch từng chữ, và dùng từ khóa của ngôn ngữ ở bảng trên.

### Chuyên mục, tag và blog

Epic này không có trang blog, chuyên mục hay tag. Trang tác giả, ngày đăng và ngày sửa của blog là việc của Epic Blog.

### Kiểm

Thêm vào E2E của AC26 đến AC31, đọc trên HTML của response, không đọc DOM sau khi hydrate:

1. `/en/routes` có title "Private car routes: Da Nang, Hoi An, Hue · Lantern Drivers" và `/vi/routes` có "Tuyến xe riêng: Đà Nẵng, Hội An, Huế · Lantern Drivers"; meta description đúng nguyên văn bảng USR-ROUT01; một H1; một `application/ld+json` có `CollectionPage` và BreadcrumbList.
2. Trang `/{locale}/routes` của một ngôn ngữ không có tuyến hiện: 200, `noindex`, không trong sitemap, không trong hreflang của trang khác.
3. Mỗi trang tuyến có đúng một H1 bằng tên tuyến của bản dịch; title bằng `title` của bản dịch cộng ` · Lantern Drivers`; meta description bằng bản dịch; không có "http" thừa hay `undefined` trong chúng.
4. Câu trả lời đầu trang có trong HTML, có `{from}`, `{to}`, thời gian, quãng đường và giá thấp nhất, cùng định dạng với giá "từ".
5. `application/ld+json` của trang tuyến: đúng một thẻ; `@graph` có Organization, WebSite, WebPage, BreadcrumbList và Product; mọi `@id` được trỏ tới có trong graph; `name` của Product là H1; `inLanguage` bằng `lang`; số Offer bằng số loại xe có giá; `price` bằng giá VND hiện trên trang; vị trí breadcrumb là 1, 2, 3; không `aggregateRating`, `review` hay FAQPage; không có `<` trong script; mọi URL tuyệt đối.
6. Canonical là chính trang; hreflang chỉ có các ngôn ngữ có bản Đã đăng, mỗi bản trỏ đúng slug của ngôn ngữ đó, kèm `x-default` → bản `en` khi có; `zh` hiện là `zh-Hans`.
7. `og:image` của tuyến có ảnh bìa là URL tuyệt đối của ảnh, trả 200 không cần đăng nhập; tuyến không có ảnh bìa dùng ảnh chia sẻ của ngôn ngữ; `og:image:alt` có mặt.
8. Alt của ảnh bìa trang tuyến là chữ ở bảng trên; ảnh điểm dừng và ảnh thẻ có `alt=""`; không có ảnh nào thiếu `width` và `height`.
9. Trang tuyến có một ảnh `fetchpriority="high"` và không lazy; các ảnh khác lazy.
10. `sitemap.xml` có danh sách tuyến ở các ngôn ngữ có tuyến, và mỗi trang tuyến ở các ngôn ngữ có bản Đã đăng, với `xhtml:link` của các bản đó; không có tuyến Ẩn, bản Nháp, slug cũ, hay `lastmod`.
11. Thẻ H3 của "More routes from {from}" là H3; thẻ của danh sách là H2; không trang nào nhảy từ H1 sang H3.
12. Cột "Popular routes" có chữ link dạng `{from} to {to}` ở en, `{from} đi {to}` ở vi, và nhãn của menu là "Routes" và "Tuyến xe".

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

Mục đó cũng thêm hai điều mà SPEC và `design.md` chưa nói, để bạn xem ở cổng ①: admin báo lỗi khi tuyến hay địa điểm đã được lưu ở tab khác (NFR10), và web không hiện giá USD làm tròn ra 0 (NFR22). Các lựa chọn còn lại chốt trong plan ở cổng ②: ADR lưu ảnh trên S3 (NFR19), tên tag, tên quyền, giá trị `lead_location`, ảnh gửi cùng lần Lưu hay ngay khi chọn (ADM-ROUT02.14), và có giữ đoạn "Đón sân bay" khi tắt dấu sân bay hay không (ADM-ROUT04.7).

Ngày 2026-12-12 seo viết mục SEO, và xác nhận Q9: giữ `/{locale}/routes` ở cả 6 ngôn ngữ, với quy tắc slug ở mục "Chung cho các trang của Epic này". Cùng ngày bạn trả lời các câu hỏi của seo (đồng ý mọi đề xuất; số lượt tìm thì chưa có) và quyết nơi lưu ảnh. Mục SEO đã ghi theo, và ba đã ghi các quyết định vào story của chúng. Phần "Còn phải sửa" là chỗ của ux và sa mà chưa sửa; tới khi sửa xong, quyết định ở đây thắng chữ cũ:

- **Tuyến từ sân bay vào thành phố** (câu Q15): tuyến "Sân bay Đà Nẵng → Đà Nẵng" giữ từ khóa "Da Nang airport transfer". Đã ghi: quyết định "Dữ liệu thử" và AC46.
- **Danh sách tuyến của ngôn ngữ chưa có tuyến hiện** (câu Q16): `noindex`, không có trong sitemap và hreflang. Đã ghi: quyết định "Ngôn ngữ chưa có tuyến hiện nào" và AC14 của story Danh sách tuyến; quyết định về danh sách tuyến và AC29 của story Trang tuyến trên Google.
- **Câu tóm tắt đầu trang tuyến** (câu Q17): web tự dựng từ điểm đi, điểm đến, thời gian, quãng đường, giá "từ" và loại xe; luôn có, kể cả khi đoạn giới thiệu trống. Đã ghi: quyết định "Câu tóm tắt" và AC16 của story Trang của một tuyến. Câu nằm ngay dưới phần tên tuyến, ở đầu USR-ROUT02.8, và không bắt buộc nằm trong màn hình đầu trên điện thoại: bạn chọn vậy, để màn hình đầu dành cho ảnh, tên tuyến và giá. Còn phải sửa, do ux:
  - vẽ câu này ở đầu USR-ROUT02.8; `design.md` đang ghi khối đó không hiện khi đoạn giới thiệu trống;
  - ghi tên tuyến trên thẻ là H2 ở danh sách tuyến (USR-ROUT01) và H3 ở "More routes from …" (USR-ROUT02.18), như cấp tiêu đề của mục SEO.
- **Số lượt tìm kiếm** (câu Q18): chưa có. Mục SEO ghi "chưa có số liệu"; khi bạn lấy được số trong Google Keyword Planner thì bổ sung.
- **Nơi lưu ảnh:** ảnh và file tải lên lưu ở AWS S3. Quyết định này không còn chờ cổng ②, và là sự đồng ý của bạn cho việc lưu ngoài VPS bằng dịch vụ trả phí. Đã ghi: quyết định "Ảnh" của story Tuyến xe trong admin, và Boundaries (Ask first, Never). sa đã ghi theo ngày 2026-12-12:
  - NFR19: S3, mỗi môi trường một bucket riêng tư, chỉ api giữ khóa, khóa chỉ ở biến môi trường. Versioning, cùng việc giữ ảnh cũ 30 ngày, thay cho yêu cầu ảnh nằm trong bản sao lưu của Production;
  - NFR5 và NFR14: URL ảnh là đường dẫn cố định trên host của web, như mục SEO đòi; NFR9: api đọc ảnh theo key;
  - Tech Stack: dòng "Nơi lưu ảnh" ghi AWS SDK for Java v2 2.60.4, mà bạn đổi sang 2.59.11 ở cổng ②, và câu dưới bảng đưa SDK cùng S3Mock vào New Libraries.

  Còn lại cho plan ở cổng ②: ADR ghi S3, New Libraries, tên các biến môi trường, và hướng dẫn tạo tài nguyên AWS cho bạn.

  Khi ghi S3, sa đổi thêm mấy điều. Bạn xem chúng ở cổng ①:
  - NFR20: ảnh bị thay hay bị xóa nay còn trên S3 30 ngày, thay cho ≤ 24 giờ. Nhờ vậy mọi bản sao lưu DB còn giữ vẫn có ảnh của nó. Ảnh đã lên mà không được lưu vẫn bị xóa trong ≤ 24 giờ;
  - NFR19: Development cũng dùng S3, với bucket riêng, để QA kiểm đúng đường của Production, và ảnh không mất khi deploy. Bạn tạo bucket, IAM user và khóa của ba môi trường, theo hướng dẫn của plan, trước khi item đầu tiên lưu ảnh lên Development;
  - NFR17: ảnh lên S3 trước transaction, và ảnh cũ chỉ bị xóa sau khi transaction đã commit;
  - NFR21: api đưa ảnh thử của seed lên bucket của Development;
  - NFR9: ai biết key thì đọc được ảnh, kể cả ảnh của tuyến Ẩn; key không đoán được.

Không AC nào đổi số. Các AC đổi nội dung theo câu Q15–Q17:

- AC14: thêm `noindex, follow`, không có trong sitemap và hreflang; khi có tuyến đầu tiên, trang trở lại như mọi trang trong 30 giây;
- AC16: thêm câu tóm tắt web tự dựng, có ví dụ; câu này không bắt buộc nằm trong màn hình đầu;
- AC29: sitemap có danh sách tuyến ở các ngôn ngữ có tuyến hiện, thay cho 6 ngôn ngữ;
- AC46: thêm tuyến "Sân bay Đà Nẵng → Đà Nẵng", và chữ của các tuyến thử theo bảng "Ví dụ" của mục SEO.

Ngày 2026-12-14, trên PR #63 của PCAR-57, bạn chọn cách sửa 4 finding High của security và các finding của reviewer, và gộp hai yêu cầu cũ trên PCAR-57 (comment 11021 gửi sa, 11022 gửi ba) vào đó. sa đã ghi theo:
- NFR13: các giới hạn đọc từ header hay cấu trúc của file trước khi giải mã (WebP chỉ lossy, 24 megapixel khi có alpha hay động; JPEG chỉ SOF0–SOF2, tối đa 64 scan, bộ đệm hệ số tối đa 64 MB; PNG 16 bit giải mã nhỏ hơn), hạn giờ giải mã, profile ICC hỏng, và chữ lỗi chung của admin;
- NFR7: 150 MB là bộ nhớ của cả process, không chỉ heap;
- plan: mục "Ảnh", phần Chuẩn hóa, API Contract "Ảnh", Testing, Task 5 và dòng rủi ro về bộ nhớ.

Không AC nào đổi.

Ngày 2026-12-15, trên PR #63 của PCAR-57, sau review vòng 2, bạn bỏ WebP, thêm giới hạn số marker segment của JPEG, và chọn chữ của admin cho ảnh bị từ chối. sa đã ghi theo:
- NFR13: chỉ JPEG và PNG; giới hạn marker segment; dòng hướng dẫn dưới ô chọn ảnh và chữ của ba mã lỗi. WebP chỉ lossy và 24 megapixel của ngày 2026-12-14 không còn;
- Tech Stack: dòng "Đọc và thu nhỏ ảnh ở api" bỏ `imageio-webp`;
- plan: mục "Ảnh", phần Chuẩn hóa, API Contract "Ảnh", Testing, Task 5, New Libraries, dòng rủi ro về bộ nhớ, và Open Questions (câu Q2 đã trả lời).

Còn ghi WebP, ở phần không phải của sa: quyết định "Ảnh" và AC41 của story Tuyến xe trong admin, và ADM-ROUT02.14, ADM-ROUT04.8 của `design.md`. Comment của sa trên PCAR-52 nêu chúng, để bạn quyết từng chỗ. Tới khi sửa, NFR13 thắng chữ cũ.

Ngày 2026-12-16, trên PR #65 của PCAR-97, bạn chọn cách (b) cho chunk nằm sau IDAT của PNG (comment 11042 trên PCAR-97): reader PNG chỉ nhận phần file tới hết dãy IDAT, rồi một IEND. Cùng lúc, bạn cho ghi vào SPEC và plan những gì PR #65 làm, theo comment 11043: giới hạn 64 chunk trước IDAT đầu tiên của PNG (bạn nêu ngày 2026-12-15, comment 11038 trên PCAR-97), và profile ICC có tag kiểu `mpet` (comment 11030 trên PCAR-52). sa đã ghi theo:
- NFR13: ý PNG (giới hạn chunk; reader PNG bỏ qua metadata và chỉ nhận phần file tới hết dãy IDAT), và ý về profile ICC có tag kiểu `mpet`;
- plan: mục "Ảnh", phần Chuẩn hóa (bước 2, 4 và 5), API Contract "Ảnh" (dòng 400 `IMAGE_TYPE_UNSUPPORTED`), Testing, Task List (dòng PCAR-97), dòng rủi ro về bộ nhớ, và Open Questions.

Không AC nào đổi.

Ngày 2026-12-16, trên PR #66 của PCAR-59 (Task 7), bạn giữ những gì PR #66 làm và cho ghi vào SPEC và plan (comment 11050 trên PCAR-59; ba ghi vào PCAR-59 ở comment 11051):
- quyền `image:upload` áp cho mọi method của `/api/v1/admin/images` và các path dưới nó, như quyền của tuyến và địa điểm, nên `GET` hay `PUT` không token cũng trả 401;
- đường dẫn đọc ảnh có `..`, `%2F` hay `%2E` bị Spring Security chặn với 400 trước khi tới controller, không gọi nơi lưu ảnh; key sai định dạng tới được controller vẫn trả 404.

sa đã ghi theo:
- NFR9: ý "Ảnh" thêm 400 cho đường dẫn có `..`, `%2F` hay `%2E`;
- plan: bảng "Quyền của admin" (dòng `image:upload`), API Contract "Ảnh" (câu của `GET /api/v1/media/{key}.jpg`), Task List (dòng PCAR-59), và Open Questions.

Không AC nào đổi: AC44 vẫn là 401 và 403.

Ngày 2026-12-17, trên PCAR-69 (comment 11092), bạn nới ngưỡng LCP của riêng trang tuyến: mobile ≤ 3,5 s, desktop ≤ 1 s, thay cho 2 s và 0,5 s; PR #73 đã áp ngưỡng đó. Cùng ngày, trên PR #80 của PCAR-73, bạn giữ điểm Performance 1 ở desktop cho trang tuyến, thay cho 0,97 của comment 11107 trên PCAR-73, vì commit 088b1fe của PR #80 đưa điểm về 1. sa đã ghi theo:
- câu đầu mục Non-functional requirements, và NFR8: ý "Ngưỡng LCP của trang tuyến";
- plan: mục "Measuring speed and smoothness", Task List (dòng PCAR-69), dòng rủi ro về ảnh bìa của trang tuyến, và Open Questions.

Ngày 2026-12-18, trên PR #94 của PCAR-96, AC32 đã sửa theo NFR8: trang tuyến được đo cùng các ngưỡng đó, trừ LCP ≤ 3,5 s ở mobile và ≤ 1 s ở desktop, và không AC nào đổi số.

Ngày 2026-12-17, trên PR của PCAR-84, theo quyết định của bạn ngày 2026-12-15 (comment 11030 trên PCAR-52, comment 11031 trên PCAR-84), chỗ còn ghi WebP được sửa theo NFR13:
- quyết định "Ảnh" của story Tuyến xe trong admin: chỉ JPEG hay PNG;
- AC41: ảnh không phải JPEG hay PNG, lớn hơn 10 MB, hay bị api từ chối vì quá lớn hay không đọc được; luật ảnh áp cả cho form địa điểm;
- `design.md`: ADM-ROUT02.14 và ADM-ROUT04.8 có dòng hướng dẫn, chữ lỗi theo mã của api, và việc tải lên ngay khi chọn.

AC41 đổi chữ như trên; không AC nào đổi số.
