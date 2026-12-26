# Product: Lantern Drivers

> **Epic:** PCAR-8 · **Jira:** https://phunghuutung12b4.atlassian.net/browse/PCAR-8 · **Spec:** [spec.md](spec.md) · **Status:** Draft

Phụ lục nghiệp vụ của SPEC PCAR-8, cho cả sản phẩm: vấn đề và mục tiêu kinh doanh, người dùng, Product Scope, nghiên cứu ngành, Feature Breakdown, Business Flow, phạm vi MVP và user story của cả sản phẩm. Bạn duyệt file này cùng `spec.md` ở cổng ①. Các Epic MVP sau link tới đây; acceptance criteria của mỗi tính năng nằm trong SPEC của Epic làm tính năng đó, không nằm ở đây. Lộ trình các Epic MVP là của sa, trong plan của PCAR-8 ở cổng ②.

Lantern Drivers (`lanterndrivers`) là tên tạm: tên miền chưa mua, và khi bạn chốt thương hiệu, một Task riêng đổi tên. Đó là dịch vụ thuê xe riêng 4 và 7 chỗ có tài xế cho khách du lịch nước ngoài ở miền Trung (Đà Nẵng, Hội An, Huế, Quảng Trị, Quảng Bình), do bạn vận hành, ra mắt năm 2027. Website là bản nâng cấp của `hue-car-tours` (huecartours.com), bản bạn làm cho một khách hàng và đã có khách đặt thật.

## Business Problems

| Mã | Vấn đề của hue-car-tours | Hệ quả | Hướng của Lantern Drivers |
|---|---|---|---|
| P1 | SEO chưa lên top Google nếu không chạy Google Ads | Lượt liên hệ phụ thuộc Ads, tốn tiền cho mỗi lượt | Nền SEO kỹ thuật chặn trong CI (SEO 100, audit 10/10), mỗi tuyến và mỗi tour một trang đích ở từng ngôn ngữ, blog hướng dẫn du lịch |
| P2 | Thiếu app chat của Trung Quốc, Hàn Quốc, Nhật Bản | Khách Trung, Hàn, Nhật phải dùng WhatsApp hay Messenger, vốn ít quen, nên dễ bỏ đi | Thêm WeChat, KakaoTalk, LINE bên cạnh WhatsApp, Zalo, Messenger và gọi điện |
| P3 | Đánh giá Google phải chép tay | Tốn công, đánh giá trên web cũ dần | Lấy tự động qua Google Business Profile API, bản chép tay chỉ làm dự phòng |
| P4 | Giao diện thiếu khác biệt và thiếu animation, đã bị một web khác chép lại | Không nổi bật giữa các nhà xe, khó tạo tin cậy | Design system riêng theo phong cách Liquid Glass, trang chủ 3D và scroll storytelling, nhưng không đánh đổi tốc độ |
| P5 | Thiếu tiếng Nhật | Mất khách Nhật | 6 ngôn ngữ (en, vi, ko, zh, ja, fr), thêm được ngôn ngữ sau |

## Business Goals

Đo trong 6–12 tháng sau ra mắt.

| Mã | Mục tiêu | Cách đo |
|---|---|---|
| G1 | Top 3 Google tự nhiên (không tính Ads) cho các từ khóa tuyến chính, như "Da Nang to Hoi An private car", "Hue to Hoi An private car", "Da Nang airport transfer"; làm trước bằng tiếng Anh, tiếng Hàn và tiếng Pháp | Vị trí trung bình theo từ khóa và theo quốc gia trong Google Search Console |
| G2 | Hơn một nửa lượt liên hệ qua app chat đến từ tìm kiếm tự nhiên, không từ Ads | Sự kiện `generate_lead` của GA4 (đếm một lần mỗi phiên, như hue-car-tours đang làm), chia theo nhóm kênh mặc định của phiên: Organic Search so với Paid Search |
| G3 | Chưa đặt mục tiêu số chuyến mỗi tháng | Không đo trong MVP |

## Users

- **Khách du lịch nước ngoài**, người dùng chính. Thuê xe riêng 4 hoặc 7 chỗ có tài xế ở Đà Nẵng, Hội An, Huế, Quảng Trị, Quảng Bình và miền Trung. Tìm dịch vụ trên Google bằng ngôn ngữ của mình, phần lớn trên điện thoại, và chốt chuyến qua app chat quen dùng. Theo hiểu biết chung về thói quen dùng app (chưa đo trên khách thật): khách Hàn quen KakaoTalk, khách Nhật quen LINE, khách Trung quen WeChat, khách Âu, Mỹ, Úc quen WhatsApp, khách Việt quen Zalo.
- **Bạn, chủ và người vận hành.** Quản lý nội dung trên admin (A2), đổi theme theo dịp lễ, theo dõi lượt liên hệ trên GA4, trả lời khách trên các app chat.
- **Về sau: các nhà xe khác** mua lại website, như khách hàng của `hue-car-tours`. Mỗi nhà xe một bản riêng, không chạy chung (không multi-tenant).

## Product Scope

Các phần của sản phẩm:

- **A1, web** (`apps/web`): trang công khai cho khách, có SEO. Trang chủ, tuyến và giá, tour trong ngày, đội xe và tài xế, đánh giá, blog (Travel guide), giới thiệu, liên hệ, các trang trợ giúp và pháp lý; đặt xe qua app chat.
- **A2, admin** (`apps/admin`): chỉ quản lý nội dung của A1 và các cài đặt của nó, cho bạn dùng.
- **A3, api** (`apps/api`): API công khai cho web đọc, API có đăng nhập cho admin, Postgres.

**In** (cả sản phẩm, qua PCAR-8 và các Epic MVP sau): mọi tính năng ở Feature Breakdown có cột MVP là "MVP".

**Out:**

- Thanh toán online.
- Quản lý đơn, xe, tài xế: admin chỉ quản lý nội dung. Đơn được chốt trên app chat.
- Hộp hỏi đồng ý cookie: GA4 chưa cần hỏi.
- Bản cho nhiều nhà xe cùng chạy (multi-tenant).
- Cài tool và MCP server cho máy dev: làm riêng ở user scope.

## Industry and Competitor Research

**Cách làm và giới hạn.** Phần này dựa trên hai nguồn: nghiên cứu đối thủ của hue-car-tours (`business-docs/seo/research.md`, ngoài repo), và hiểu biết chung về các nền tảng đặt xe và tour lớn. Phiên viết SPEC này không có trình duyệt, nên chưa mở lại từng site để kiểm: mỗi dòng bên dưới là điều cần kiểm, chưa phải số liệu đo. Bạn quyết (2026-12-05): seo kiểm lại các trang đứng đầu khi viết mục SEO của SPEC; chỉ làm một phiên có trình duyệt cùng bạn khi cần số liệu cụ thể của từng site.

| Nhóm | Ví dụ | Điểm đáng học | Nguồn |
|---|---|---|---|
| Nền tảng đặt tour và xe quốc tế | Klook, Viator, GetYourGuide | Giá cố định hiện ngay trên trang, đặt và trả tiền online, thường hủy miễn phí trước 24 giờ, rất nhiều đánh giá có ảnh | Hiểu biết chung |
| Xe riêng liên tỉnh có điểm dừng | Daytrip (mydaytrip.com) | Tuyến A→B giá theo xe, chọn thêm điểm dừng tham quan dọc đường (như đèo Hải Vân, Lăng Cô, Ngũ Hành Sơn trên tuyến Huế–Hội An), tài xế nói tiếng Anh | Hiểu biết chung |
| Đón và tiễn sân bay | Welcome Pickups, Kiwitaxi, GetTransfer | Theo dõi chuyến bay, chờ miễn phí một khoảng sau khi hạ cánh, tài xế cầm biển tên, liên lạc qua WhatsApp | Hiểu biết chung |
| Nhà xe địa phương cho khách nước ngoài | hueprivatecars.com, hueprivatedrivers.com, vietnamcarrental.com.vn | Tên miền chứa từ khóa, bảng giá theo tuyến và loại xe, đánh giá Google hay TripAdvisor (hueprivatedrivers.com dùng plugin WordPress), nút WhatsApp | research.md của hue-car-tours |
| Nhà xe cho khách Việt | xedulichhue.vn, huesmiletravel.com.vn, luckytravelcar.vn, saodieu.vn, zotour.vn | Schema markup đầy đủ, Zalo và hotline, nhấn mạnh giá rẻ | research.md của hue-car-tours |
| Nền tảng tổng hợp, đối thủ gián tiếp | Klook, TripAdvisor, Mioto (tự lái) | Khách so giá và đọc đánh giá ở đây trước khi tìm nhà xe | research.md của hue-car-tours |

**Chuẩn ngành**, những gì khách đã quen thấy ở các site trên, nên Lantern Drivers phải có:

1. Giá cố định theo xe (không theo người) cho từng tuyến, công khai trên trang, ghi rõ gồm những gì (xăng, phí cầu đường, đỗ xe, tài xế) và không gồm những gì.
2. Đón sân bay: số hiệu chuyến bay, giờ chờ miễn phí, tài xế cầm biển tên.
3. Tuyến liên tỉnh có điểm dừng tham quan, dừng theo ý khách.
4. Thuê xe theo ngày hay tour trong ngày (như Mỹ Sơn, Bà Nà, DMZ từ Huế, Phong Nha), giá theo xe.
5. Thông tin xe: loại xe, số ghế, số vali, ảnh thật; thông tin tài xế: ảnh, ngôn ngữ nói được.
6. Đánh giá thật từ Google hay TripAdvisor, có số sao và lời khách.
7. Chính sách hủy, cách thanh toán (như tiền mặt hay chuyển khoản sau chuyến), có cần đặt cọc không.
8. FAQ: ghế trẻ em, hành lý, thời gian đi, đổi giờ, thanh toán.
9. Một bước liên hệ tức thì từ mọi trang, như nút WhatsApp nổi.

**Khác biệt của Lantern Drivers**, so với các nhà xe địa phương trên (chưa kiểm từng site):

- App chat của từng thị trường (KakaoTalk, LINE, WeChat), không chỉ WhatsApp và Zalo.
- 6 ngôn ngữ có SEO riêng cho từng ngôn ngữ, không chỉ dịch giao diện.
- Đánh giá Google lấy tự động.
- Trang nhanh trên điện thoại, với design system riêng và scroll storytelling.

## Feature Breakdown

Mức sàn là những gì hue-car-tours đang có (đọc từ code và tài liệu của nó ngày 2026-11-29). Mỗi tính năng ghi phần thêm để khắc phục và đạt chuẩn ngành, phần admin, và có thuộc MVP không.

### F01 Nền móng (PCAR-8)

- **Mức sàn:** 5 ngôn ngữ (en, vi, ko, zh, fr); sáng/tối; GA4 đo lead theo kênh bằng `generate_lead` với `lead_source`; Google Ads nhận chuyển đổi từ GA4.
- **Thêm:** khung site Lantern Drivers ở web và admin; tiếng Nhật, thành 6 ngôn ngữ; theme dịp lễ chọn trên admin; design token của hai design system; nền SEO chung (robots.txt, sitemap.xml, canonical, hreflang, Open Graph, Twitter card, JSON-LD); thương hiệu và kênh liên hệ lấy từ cấu hình; ngưỡng Lighthouse và độ mượt chặn trong CI.
- **MVP:** MVP. Chi tiết ở [spec.md](spec.md).

### F02 Trang chủ

- **Mức sàn:** trang chủ landing, các section quản lý trên admin.
- **Thêm:** cảnh 3D có ánh sáng tính sẵn, scroll storytelling, ScrollTrigger, parallax, masking. Trên mobile, chữ và ảnh tĩnh hiện trước, cảnh 3D tải sau và nhẹ hơn; máy yếu thay bằng video hay chuỗi ảnh. Các section ngoài hero sẽ thiết kế sau buổi brainstorm với bạn.
- **Admin:** nội dung từng section ở 6 ngôn ngữ (mục Cài đặt → Trang chủ của ADM-SET01).
- **MVP:** MVP.

### F03 Tuyến và giá

- **Mức sàn:** trang tuyến và giá; bộ soạn tuyến riêng; tin nhắn đặt xe soạn sẵn từ mỗi thẻ tuyến. Ở hue-car-tours, tuyến và tour nằm chung một danh sách (`Tour`).
- **Thêm:** mỗi tuyến một trang đích có SEO ở từng ngôn ngữ (như Đà Nẵng → Hội An, Huế → Hội An, sân bay Đà Nẵng); giá xe 4 và 7 chỗ; giá gồm và không gồm những gì; điểm dừng tham quan; thông tin đón sân bay; thanh tìm chuyến ở hero của trang chủ (Từ, Đến, Giờ đón, Số khách) dẫn tới giá.
- **Admin:** tuyến, giá theo loại xe, điểm dừng, ảnh, ở 6 ngôn ngữ.
- **MVP:** MVP.

### F04 Tour trong ngày (Day trips)

- **Mức sàn:** nằm chung danh sách tuyến của hue-car-tours.
- **Thêm:** trang riêng cho tour trong ngày và thuê xe theo giờ, mỗi tour một trang đích, giá theo xe, lịch trình.
- **Admin:** tour, lịch trình, giá, ảnh.
- **MVP:** MVP.

### F05 Đặt xe qua app chat

- **Mức sàn:** trang đặt xe chọn xe 4 hoặc 7 chỗ rồi chọn app chat (WhatsApp có tin nhắn soạn sẵn, Zalo, Messenger, gọi điện).
- **Thêm:** WeChat, KakaoTalk, LINE; tin nhắn soạn sẵn ở ngôn ngữ của khách cho mọi app cho phép; với app không mở được bằng link soạn sẵn (như WeChat), hiện mã QR hay ID để quét và chép; nút liên hệ nổi trên mọi trang; gợi ý app theo ngôn ngữ trang. Cách đặt giữ nhanh, tiện, dễ chốt.
- **Admin:** kênh liên hệ (số, ID, link, mã QR), mẫu tin nhắn ở 6 ngôn ngữ (mục Cài đặt → Kênh liên hệ của ADM-SET01).
- **MVP:** MVP.

### F06 Đội xe và tài xế

- **Mức sàn:** chưa có trang riêng.
- **Thêm:** trang đội xe (loại xe, số ghế, số vali, tiện nghi, ảnh thật) và trang tài xế (ảnh, ngôn ngữ nói được, kinh nghiệm), vì khách nước ngoài cần biết ai đón mình.
- **Admin:** xe và tài xế, chỉ là nội dung để hiện, không quản lý lịch xe.
- **MVP:** MVP.

### F07 Đánh giá Google

- **Mức sàn:** đánh giá Google thật chép tay vào file cấu hình; đã thử lấy qua Google Business Profile API (Places API bị loại vì Việt Nam nằm trong danh sách lãnh thổ bị cấm của Google Maps Platform).
- **Thêm:** lấy tự động qua Google Business Profile API, làm mới định kỳ, bản chép tay làm dự phòng khi Google lỗi; số sao và số chuyến trên trang chỉ là số thật.
- **Admin:** trạng thái đồng bộ, bản chép tay dự phòng.
- **MVP:** MVP.

### F08 Blog (Travel guide)

- **Mức sàn:** blog 5 ngôn ngữ, danh mục, thẻ, quản lý trên admin.
- **Thêm:** tiếng Nhật; bài nháp chỉ admin thấy; link xem trước mà người ngoài không mở được; công cụ đăng bài qua API của admin (như `scripts/post-publish.mjs`), review một lần; bài nối với trang tuyến và tour để kéo SEO.
- **Admin:** bài, danh mục, thẻ, ở 6 ngôn ngữ.
- **MVP:** MVP.

### F09 Trang giới thiệu, liên hệ, trợ giúp và pháp lý

- **Mức sàn:** trang giới thiệu; trang liên hệ có bản đồ.
- **Thêm:** các trang ở footer của USR-HOME01: How booking works, FAQ, Cancellation, Privacy, Terms. Privacy phải có trước khi bật GA4 trên Production, vì điều khoản của Google Analytics đòi website công bố việc dùng nó: PCAR-8 làm xong code GA4 và test bằng mã thử, mã thật của Production chỉ đặt khi trang Privacy đã lên.
- **Admin:** nội dung các trang này.
- **MVP:** MVP.

### F10 Admin nội dung

- **Mức sàn:** admin quản lý landing, tuyến, blog (danh mục, thẻ) và media.
- **Thêm:** giao diện `cirrel`; nhóm Nội dung (Tổng quan, Tuyến xe, Tour trong ngày, Đội xe, Bài viết, Đánh giá, Ảnh và video) và Cài đặt (Trang chủ, Theme dịp lễ, Thương hiệu, Kênh liên hệ, Ngôn ngữ) như sidebar của ADM-SET01; sửa nội dung thì web cập nhật mà không build lại. Mỗi mục làm cùng Epic của tính năng đó; PCAR-8 làm khung và Theme dịp lễ.
- **MVP:** MVP.

### F11 Đo lường và quảng cáo

- **Mức sàn:** GA4, Google Ads nhận chuyển đổi `generate_lead`, Google Search Console.
- **Thêm:** đo theo kênh và vị trí bấm; so tự nhiên với Ads cho mục tiêu G2. MVP tập trung Google; công cụ tìm kiếm khác (Naver, Baidu) do seo đánh giá trong mục SEO của SPEC.
- **MVP:** MVP, phần nền ở PCAR-8.

### F12 Bản riêng cho nhà xe khác

- **Thêm:** dựng một bản riêng (tên, logo, màu, kênh liên hệ, tên miền) mà không sửa code; System Design của PCAR-8 tả cách dựng. Mua license `cirrel` trước khi bán web cho nhà xe khác, vì admin đi kèm bản bán, và gói trích xuất cũng khuyên mua khi dùng giao diện cho sản phẩm thật.
- **MVP:** sau MVP. Trong MVP chỉ giữ điều kiện: không viết cứng thương hiệu.

**Phụ thuộc giữa các tính năng**, cho lộ trình của sa: F01 trước mọi tính năng; mỗi tính năng có phần admin của nó trong cùng Epic, trên khung F10 của PCAR-8; F05 cần F03 và F04 cho tin nhắn soạn sẵn từ thẻ tuyến và tour; F02 cần buổi brainstorm các section; F07 cần Google duyệt quyền API của hồ sơ doanh nghiệp.

## Business Flow

**Khách: từ lúc tìm trên Google tới lúc chốt chuyến qua app chat.**

```mermaid
%%{init: {"themeVariables": {"lineColor": "#8b95a7", "signalColor": "#8b95a7", "actorLineColor": "#8b95a7"}}}%%
flowchart TD
  A[Khách tìm trên Google bằng ngôn ngữ của mình] --> B{Kết quả}
  B -->|Tự nhiên| C[Trang đích: tuyến, tour, bài blog hay trang chủ]
  B -->|Quảng cáo| C
  C --> D[Xem giá xe 4 hoặc 7 chỗ, điểm dừng, đánh giá Google]
  D --> E[Bấm đặt xe, chọn app chat quen dùng]
  E -->|"generate_lead: kênh, vị trí"| F[App chat mở với tin nhắn soạn sẵn: tuyến, ngày giờ, số khách, loại xe]
  F --> G[Bạn trả lời, chốt giá và giờ đón]
  G --> H[Chuyến đi]
  H --> I[Nhắc khách đánh giá trên Google]
  I --> J[Đánh giá hiện tự động trên web]
  J -.->|Tăng tin cậy cho khách sau| D
```

**Bạn: sửa nội dung trên admin tới lúc web cập nhật mà không build lại.**

```mermaid
%%{init: {"themeVariables": {"lineColor": "#8b95a7", "signalColor": "#8b95a7", "actorLineColor": "#8b95a7"}}}%%
flowchart LR
  A[Bạn sửa nội dung hay chọn theme trên admin] --> B[api lưu vào Postgres]
  B --> C[api báo web làm mới các trang liên quan]
  C --> D[Khách mở trang thấy bản mới]
```

**Đo lường:** web gửi `generate_lead` lên GA4 khi khách bấm một kênh liên hệ; GA4 chia theo nguồn của phiên (tự nhiên, quảng cáo); Google Ads nhận chuyển đổi từ GA4; Search Console cho vị trí từ khóa (mục tiêu G1).

## MVP Scope

MVP để ra mắt năm 2027 gồm F01 tới F11. F12 (bản riêng cho nhà xe khác) để sau MVP.

Để sau MVP, hoặc chờ quyết định ở Epic của nó:

- Hẹn giờ cho theme dịp lễ, và các theme ngoài Mặc định và Giáng sinh, như Tết Nguyên đán và Quốc khánh 2/9: mỗi theme một item nhỏ sau khi bạn thiết kế xong.
- Bẻ cong nền qua kính Liquid Glass trên Chromium: xét ở Epic trang chủ.
- Thêm ngôn ngữ thứ 7 trở đi.
- Công cụ tìm kiếm ngoài Google, theo đánh giá của seo.

Các phần cắt khỏi Epic PCAR-152 (trang thông tin và kênh liên hệ), để ra MVP sớm:

| Phần | Vì sao chưa làm | Khi nào làm |
|---|---|---|
| Cài đặt → Ngôn ngữ: bật, tắt hay thêm ngôn ngữ trên admin (F10) | MVP giữ cố định 6 ngôn ngữ | Khi cần ngôn ngữ thứ 7, hay muốn tắt một ngôn ngữ |
| Sửa thứ tự app gợi ý theo ngôn ngữ trên admin (F05) | Chưa có số liệu nói thứ tự cố định trong code là sai | Khi GA4 sau ra mắt cho thấy khách của một ngôn ngữ chọn app khác nhiều hơn app gợi ý |
| Tin soạn sẵn từ thẻ tuyến ở danh sách tuyến (F05) | Bấm thẻ thì mở trang tuyến, nơi tin nhắn đã có tên tuyến | Khi GA4 cho thấy nhiều khách nhắn ngay từ danh sách tuyến |
| Bản nháp và lịch sử sửa của trang thông tin và FAQ (F10) | Chỉ một người sửa, và form có nút Xem trước | Khi có người thứ hai sửa nội dung, hay cần khôi phục một bản cũ |
| Thêm hay đổi tên nhóm FAQ, và kéo thả để đổi thứ tự câu hỏi (F09) | Bốn nhóm đủ cho 9 câu đầu; nút Lên và Xuống đủ cho danh sách ngắn | Khi có câu hỏi không hợp nhóm nào, hay một nhóm dài hơn 10 câu |
| Sửa dải 4 điểm mạnh và 5 nơi phục vụ của trang Giới thiệu trên admin (F09) | Các phần này ít đổi | Khi mở thêm vùng phục vụ |
| Đổi tên miền và Search Console (F11) | Chưa mua tên miền | Khi bạn mua tên miền, trước ngày ra mắt |
| Form gửi yêu cầu đặt xe, đặt và trả tiền online | Khách chốt chuyến qua app chat; thanh toán online nằm ngoài Product Scope | Khi lượng khách qua chat nhiều hơn mức bạn trả lời kịp |

Trang chủ (F02), Đội xe và tài xế (F06), Đánh giá Google (F07) và Blog (F08) cũng không nằm trong PCAR-152: mỗi tính năng một Epic riêng.

Các phần cắt khỏi Epic PCAR-154 (đội xe và tài xế):

| Phần | Vì sao chưa làm | Khi nào làm |
|---|---|---|
| Từng chiếc xe với biển số, lịch xe, phân công tài xế cho chuyến (F06) | Admin chỉ quản lý nội dung; bạn xếp xe và tài xế khi chốt chuyến qua chat | Khi số xe hay số chuyến nhiều hơn mức bạn tự nhớ và xếp kịp |
| Đánh giá riêng của từng tài xế (F06, F07) | Chưa có đánh giá thật trên web để gắn với tài xế | Ở Epic Đánh giá Google, khi đánh giá thật có nhắc tên tài xế |
| Thêm loại xe mới, như xe 16 chỗ (F06) | Bảng loại xe đã sẵn, nhưng web và form giá trên admin đang cố định hai loại | Khi bạn có xe loại đó và muốn hiện giá |
| Khối tài xế trên trang chủ (F02, F06) | Các khối của trang chủ thuộc Epic Trang chủ | Ở Epic Trang chủ, khi đã có tài xế thật |
| Sửa tên loại xe và số khách tối đa trên admin (F06) | Trang tuyến, tour, thuê theo giờ, JSON-LD và tin nhắn dùng cùng tên và số cố định này; sửa riêng ở trang Đội xe thì các trang nói khác nhau | Khi thêm loại xe mới, hay khi số khách của một loại xe thay đổi |
| Nút "Xóa hẳn" tài xế, có hỏi lại (F06) | Tắt tài xế là đủ khi họ nghỉ; khi họ rút lại đồng ý, bạn gỡ ảnh, xóa lời giới thiệu và đổi tên gọi được trên form | Khi có tài xế yêu cầu xóa dữ liệu của mình |

Các điểm Epic sau tự quyết, không cần quyết ở cổng ① này: hiện giá bằng USD bên cạnh VND không; khách gửi số hiệu chuyến bay ở đâu; ghế trẻ em; cách đặt cọc.

## Product User Stories

User story của cả sản phẩm, đầu vào cho các Epic sau; mỗi Epic viết acceptance criteria của mình. Story của chính PCAR-8 nằm ở [spec.md](spec.md).

- **F02:** Là khách, tôi muốn trang tải nhanh và mượt trên điện thoại, có hiệu ứng ấn tượng, để thấy dịch vụ khác biệt và đáng tin.
- **F03, F11:** Là khách du lịch nước ngoài, tôi muốn tìm thấy Lantern Drivers trên Google bằng ngôn ngữ của mình để thuê xe riêng có tài xế.
- **F03:** Là khách, tôi muốn xem các tuyến và giá xe 4, 7 chỗ để biết chi phí trước khi đặt.
- **F03:** Là khách vừa hạ cánh, tôi muốn biết tài xế đón ở đâu và chờ bao lâu để yên tâm đặt xe sân bay.
- **F04:** Là khách, tôi muốn xem các tour trong ngày với lịch trình và giá theo xe để chọn chuyến đi chơi.
- **F05:** Là khách, tôi muốn gửi yêu cầu đặt xe qua app chat quen dùng (WhatsApp, Zalo, Messenger, WeChat, KakaoTalk, LINE) hoặc gọi điện để chốt chuyến nhanh.
- **F06:** Là khách, tôi muốn xem xe và tài xế sẽ đón mình để tin dịch vụ.
- **F07:** Là khách, tôi muốn đọc đánh giá Google thật của khách trước để tin dịch vụ.
- **F08:** Là khách, tôi muốn đọc hướng dẫn du lịch miền Trung bằng ngôn ngữ của mình để lên kế hoạch chuyến đi.
- **F09:** Là khách, tôi muốn đọc cách đặt, chính sách hủy và câu hỏi thường gặp để biết trước điều kiện.
- **F10:** Là chủ dịch vụ, tôi muốn quản lý nội dung trang (tuyến, giá, xe, bài viết, ảnh) trên admin để cập nhật mà không cần dev.
- **F08:** Là chủ dịch vụ, tôi muốn viết bài nháp, xem trước bằng link riêng và đăng bài qua API để đăng blog nhanh mà người ngoài không thấy bản nháp.
- **F11:** Là chủ dịch vụ, tôi muốn đo lượt liên hệ theo kênh và theo nguồn (tự nhiên hay Ads) trên GA4 để biết SEO có hiệu quả không.
- **F12:** Là nhà xe khác, tôi muốn có website riêng mang thương hiệu của mình mà không phải làm lại từ đầu.
