# Spec: Lantern Drivers: yêu cầu kinh doanh, phạm vi MVP và nền móng dự án

> **Epic:** PCAR-8 · **Jira:** https://phunghuutung12b4.atlassian.net/browse/PCAR-8 · **Status:** Approved 2026-12-05

## Objective

Lantern Drivers là dịch vụ thuê xe riêng 4 và 7 chỗ có tài xế cho khách du lịch nước ngoài ở miền Trung, do bạn vận hành, ra mắt năm 2027. Tên Lantern Drivers (`lanterndrivers`) là tên tạm, và tên miền chưa mua (xem story Thương hiệu và kênh liên hệ từ cấu hình). Website nâng cấp từ `hue-car-tours` và khắc phục năm điểm yếu của bản đó: SEO chưa lên top khi không chạy Ads, thiếu app chat của Trung, Hàn, Nhật, đánh giá Google chép tay, giao diện thiếu khác biệt, thiếu tiếng Nhật.

Epic này là giai đoạn Customer Requirements và Project Foundation của cả sản phẩm. Nó làm ra ba thứ:

1. **Tài liệu duyệt ở cổng ①**, gồm SPEC này và:
   - [product.md](product.md), phụ lục nghiệp vụ của cả sản phẩm: Business Problems, Business Goals, người dùng, Product Scope, nghiên cứu ngành và đối thủ, Feature Breakdown (F01–F12), Business Flow, phạm vi MVP, user story của cả sản phẩm;
   - `design.md` do ux viết cạnh file này: USR-HOME01 Trang chủ (header, hero, footer) và ADM-SET01 Theme dịp lễ, có bản desktop và mobile, từ Claude Design "Lantern Drivers – Màn hình nền"; cùng các màn hình các story dưới đây cần mà chưa có thiết kế, như trang 404 của web. Mã màn hình có tiền tố `USR` cho web và `ADM` cho admin; ux đề xuất các vùng. Design system của web là "Lantern Drivers Web" (Liquid Glass riêng), của admin là "Lantern Drivers Admin" (giao diện `cirrel`);
   - mục SEO của SPEC này, do seo viết cho các màn hình của web;
   - yêu cầu phi chức năng, do sa viết dưới Objective.
2. **Tài liệu duyệt ở cổng ②**, do sa viết: `plan.md`, và `system-design.md` cạnh nó với System Architecture và System Design của cả hệ thống (sơ đồ tổng thể; hai luồng chính; cách render, cache và chạy khi api lỗi; mô hình dữ liệu 6 ngôn ngữ, slug theo ngôn ngữ, theme dịp lễ, cấu hình thương hiệu; API công khai và API có đăng nhập; đường đi của ảnh và model 3D; môi trường, tên miền, sao lưu, giám sát; cách dựng bản riêng cho nhà xe khác), Technology Stack, ADR cho mỗi quyết định khó đảo ngược, và lộ trình các Epic MVP theo phạm vi MVP của product.md.
3. **Nền móng chạy được**, là các item con của Epic, theo các user story dưới đây: chạy trên Development, rồi lên Production.

Thành công là khi bạn duyệt đủ tài liệu ở hai cổng, và nền móng chạy trên Development rồi Production, với ngưỡng Lighthouse và độ mượt chặn trong CI. Mục tiêu kinh doanh (top 3 Google tự nhiên, hơn nửa lượt liên hệ từ tìm kiếm tự nhiên) đo sau ra mắt, ở product.md.

Quyết định của bạn cho các câu hỏi của SPEC (trả lời ngày 2026-12-05) nằm dưới story liên quan, ở dòng "Quyết định".

### Story: Khung site của web

Là khách, tôi muốn trang Lantern Drivers có header, hero và footer gọn trên điện thoại để biết ngay dịch vụ là gì và liên hệ được. Màn hình: USR-HOME01.

Quyết định:

- Header, menu mobile và footer chỉ link tới trang đã có, để không có link chết làm hỏng audit SEO. Mục của trang chưa làm hiện cùng Epic làm trang đó.
- Vì mọi mục của menu chính (Routes, Day trips, Fleet, Reviews, Travel guide) chưa có trang, ở Epic này header desktop không có menu chính và menu mobile không có link: menu chính hiện cùng Epic làm trang đầu tiên của nó (Q2 của `design.md`).
- Chip đánh giá ở góc hero ("4.9 on Google", "1,200+ trips driven") là số mẫu: chưa hiện ở Epic này, và hiện ở Epic đánh giá Google (F07) với số thật. Không bao giờ hiện số giả.
- Thanh tìm chuyến kính trên hero (From, To, Pickup, Guests, See prices) cần dữ liệu tuyến, nên làm ở Epic tuyến và giá (F03).
- "Chat with us" mở WhatsApp, kênh chính. Footer có các kênh mở được bằng link: WhatsApp, Zalo, Messenger, KakaoTalk, LINE, gọi điện. WeChat (cần mã QR hay ID), bảng chọn kênh và tin nhắn soạn sẵn làm ở Epic đặt xe qua app chat (F05).
- Gỡ khỏi web các trang mẫu của template và phần đăng nhập của khách: web không có tài khoản khách.

Tiêu chí:

- AC1: Given điện thoại rộng 390 px, When mở `/en`, Then thấy header (wordmark chữ "Lantern Drivers", nút "Open menu", nút "Chat with us"), hero cao bằng màn hình có một H1, đoạn mô tả và ảnh giữ chỗ, rồi footer, theo USR-HOME01 bản mobile; chip đánh giá và thanh tìm chuyến của thiết kế chưa có ở Epic này.
- AC2: Given desktop rộng 1440 px, When mở `/en`, Then header có wordmark, nút sáng/tối, bộ chọn ngôn ngữ và nút "Chat with us", chưa có menu chính (AC6); hero tràn màn hình, nội dung nằm trong cột 1200 px; rồi footer, theo USR-HOME01 bản desktop.
- AC3: Given điện thoại, When bấm "Open menu", Then menu mở với bộ chọn ngôn ngữ, bộ chọn sáng/tối và nút "Chat with us", chưa có link nào (AC6); When bấm nút đóng hoặc phím Esc, Then menu đóng và focus về lại nút "Open menu".
- AC4: Given WhatsApp có giá trị trong cấu hình, When bấm "Chat with us" ở header, Then WhatsApp mở; khi WhatsApp chưa có giá trị, nút "Chat with us" không hiện (AC31).
- AC5: Given các trang mẫu của template (`/en/products`, `/en/login`, `/en/account`, `/en/caching`, `/en/error-demo`, `/en/forbidden`, `/en/about`), When mở, Then nhận trang 404 của Lantern Drivers: mã HTTP 404, có header, footer và link về trang chủ, ở ngôn ngữ của URL.
- AC6: Given header, menu mobile và footer, When trang render, Then mọi link nội bộ trỏ tới trang đã có và trả mã 200; mục của trang chưa làm (Routes, Day trips, Fleet, Reviews, Travel guide, Our drivers, How booking works, FAQ, Contact, Cancellation, Privacy, Terms, Popular routes) chưa hiện.
- AC7: Given Chromium, Firefox và WebKit (engine của Safari và mọi trình duyệt trên iPhone) bản mới nhất, When mở `/en` ở cỡ điện thoại và desktop, Then header, hero và footer hiện đủ và console không có lỗi.

### Story: Khung của admin

Là chủ dịch vụ, tôi muốn admin mang giao diện và khung của Lantern Drivers để quản lý nội dung ở một chỗ. Màn hình: khung của ADM-SET01.

Quyết định:

- Admin giữ tiếng Việt (mặc định) và tiếng Anh như hiện có, vì chỉ bạn dùng; 6 ngôn ngữ áp cho web và cho nội dung nhập trên admin.
- Gỡ khỏi admin các trang mẫu của template: trang sản phẩm mẫu, `/about`, `/profile` và trang chủ mẫu. `/` của admin chuyển tới Theme dịp lễ (`/settings/holiday-theme`) (Q9 của `design.md`). Ở api giữ nguyên các feature mẫu (catalog, order, payment, coupon…) và phần đăng nhập admin, chỉ đổi đường dẫn của đăng nhập như quyết định dưới đây; sa đưa việc gỡ feature mẫu, có migration xóa bảng, vào lộ trình.
- Đăng nhập admin giữ cả hai lớp: basic auth của VPS phía trước, và đăng nhập bằng token của api (PCAR-4). API đổi theme cần token của admin (AC26). Dòng "Đăng nhập qua VPS" ở khối tài khoản của ADM-SET01 không đúng với cách này: ux sửa dòng chữ đó trong `design.md`.
- Mọi endpoint của api nằm dưới `/api/v1/`, gồm các endpoint mới của Epic này (bạn chọn ngày 2026-12-05; ADR-0006 của plan). Đăng nhập và tài khoản của PCAR-4 (`/api/auth/...`, `/api/users/me`) giữ nguyên request, response và quyền, chỉ đổi đường dẫn, theo kiểu mở rộng rồi thu hẹp để admin không lúc nào mất đăng nhập, kể cả sau một lần rollback:
  - ở Epic này, api nhận cả đường dẫn mới (`/api/v1/auth/...`, `/api/v1/users/me`) và đường dẫn cũ, rồi admin đổi sang đường dẫn mới;
  - Epic "Gỡ feature mẫu của api, bước 1" của lộ trình gỡ đường dẫn cũ, cùng các feature mẫu.

Tiêu chí:

- AC8: Given chủ dịch vụ đã đăng nhập admin trên desktop 1440 px, When mở `/` của admin, Then chuyển tới trang Theme dịp lễ (`/settings/holiday-theme`), trang duy nhất của Epic này, trong khung của ADM-SET01: sidebar có wordmark "Lantern Drivers", dòng "Quản trị nội dung", chỉ nhóm Cài đặt (nhãn nhóm Nội dung ẩn cho tới khi có mục đầu tiên, AC10), công tắc "Giao diện tối" và khối tài khoản; thanh trên có lời chào theo giờ của máy ("Chào buổi sáng", "Chào buổi chiều", "Chào buổi tối") và, sau khi lưu, dòng trạng thái lưu (AC22); tiêu đề trang "Theme dịp lễ" là H1 ngay dưới thanh trên.
- AC9: Given điện thoại 390 px, When mở admin, Then khung theo ADM-SET01 bản mobile; bấm "Mở menu" thì sidebar mở, bấm phím Esc thì đóng.
- AC10: Given sidebar, When render, Then chỉ có mục của trang đã có; các trang mẫu của template (sản phẩm mẫu, `/about`, `/profile`, trang chủ mẫu) không còn, và đường dẫn cũ của chúng, như `/products`, `/admin`, `/about`, `/profile`, ra trang Không tìm thấy của admin.
- AC11: Given admin, When bấm "Xem trên web", Then trang chủ web của cùng môi trường mở ở tab mới.

### Story: Sáu ngôn ngữ trên web

Là khách, tôi muốn chọn 1 trong 6 ngôn ngữ trên mọi trang để đọc bằng tiếng của mình.

Quyết định:

- Ngôn ngữ mặc định là `en`. `/` luôn chuyển tới `/en`, không đoán theo trình duyệt, và giữ nguyên query để không mất `gclid`, `utm_*`.
- Tiếng Trung là giản thể, tiền tố `/zh`.
- Nội dung 6 ngôn ngữ dịch bằng AI từ bản tiếng Anh, bạn duyệt; người bản ngữ soát các trang chính khi có điều kiện. Ở Epic này chỉ có chuỗi của khung site.

Tiêu chí:

- AC12: Given khách ở một trang, When chọn một ngôn ngữ ở bộ chọn ngôn ngữ, Then sang cùng trang đó ở ngôn ngữ đã chọn, URL có tiền tố `/en`, `/vi`, `/ko`, `/zh`, `/ja` hoặc `/fr`, và `<html lang>` đúng ngôn ngữ đó (tiếng Trung giản thể).
- AC13: Given bộ chọn ngôn ngữ, When mở, Then mỗi ngôn ngữ hiện bằng tên của chính nó (English, Tiếng Việt, 한국어, 简体中文, 日本語, Français) và ngôn ngữ đang xem được đánh dấu.
- AC14: Given khách mở `/`, kể cả có query như `?gclid=…&utm_source=…`, When trang tải, Then chuyển hướng tới `/en` và giữ nguyên query.
- AC15: Given URL có tiền tố không hỗ trợ, như `/de`, When mở, Then nhận 404.
- AC16: Given trang `/ko`, `/zh` hoặc `/ja`, When render, Then chữ dùng stack font CJK của design system web, là font của máy, trang không tải file font CJK nào, và không ký tự nào hiện thành ô vuông; trang `/en`, `/vi`, `/fr` dùng Zalando Sans.
- AC17: Given mọi trang của Epic ở cả 6 ngôn ngữ, When render, Then không chuỗi giao diện nào hiện thành tên khóa thô, hay bằng tiếng Anh thay cho ngôn ngữ của trang, trừ tên riêng.

### Story: Sáng và tối

Là khách, tôi muốn trang theo chế độ sáng hay tối của máy, và tự chuyển được.

- AC18: Given máy để chế độ tối và khách chưa chọn gì, When mở web, Then trang hiện theme tối ngay từ khung hình đầu, không chớp nền sáng; máy để chế độ sáng thì ngược lại.
- AC19: Given web, When khách chọn Light, Dark hoặc Same as device ở bộ chọn sáng/tối, rồi tải lại trang hay sang trang khác, Then trang giữ lựa chọn đó.
- AC20: Given admin mở lần đầu, When trang tải, Then admin theo chế độ của máy; When chủ dịch vụ bấm "Giao diện tối" rồi tải lại, Then admin giữ chế độ đã chọn.

### Story: Theme dịp lễ

Là chủ dịch vụ, tôi muốn chọn theme dịp lễ trên admin để web và admin đổi giao diện theo dịp. Màn hình: ADM-SET01.

Quyết định:

- Epic này làm cơ chế và 2 theme, Mặc định và Giáng sinh, chọn tay trên admin, chưa hẹn giờ. Các dịp lễ khác (như Tết Nguyên đán, Quốc khánh 2/9) mỗi theme một item nhỏ sau khi bạn thiết kế xong.
- Web đổi theme tối đa 30 giây sau khi lưu: api báo web làm mới ngay khi lưu. Thiết kế ghi "vài giây"; 30 giây là giới hạn để kiểm.

Tiêu chí:

- AC21: Given chủ dịch vụ ở trang Theme dịp lễ, When trang tải, Then thấy thẻ "Mặc định" (nhóm Quanh năm) và "Giáng sinh" (nhóm Dịp lễ), mỗi thẻ có ảnh xem trước và mô tả; thẻ của theme đang dùng có viền và nhãn "Đang dùng".
- AC22: Given theme đang là Mặc định, When chọn Giáng sinh và bấm "Áp dụng", Then admin hiện "Đã lưu lúc <giờ>" và đổi ngay sang theme Giáng sinh; trong vòng 30 giây, trang web mở mới hay tải lại hiện theme Giáng sinh ở cả sáng và tối, không build lại hay deploy.
- AC23: Given theme đang là Giáng sinh, When chọn Mặc định và bấm "Áp dụng", Then admin và web về theme Mặc định, cũng trong vòng 30 giây.
- AC24: Given theme Giáng sinh và máy bật giảm chuyển động (`prefers-reduced-motion: reduce`), When mở web, Then tuyết trên hero không chuyển động.
- AC25: Given api không trả lời, When khách mở web, Then trang vẫn trả 200, hiện với theme và cấu hình thương hiệu cuối cùng web đã lấy được, hoặc giá trị mặc định có sẵn khi chưa lấy được lần nào.
- AC26: Given yêu cầu đổi theme gửi tới api không có token đăng nhập của admin, When api nhận, Then trả 401 và theme không đổi; token hợp lệ nhưng thiếu quyền thì trả 403 và theme không đổi.
- AC27: Given từng tổ hợp Mặc định sáng, Mặc định tối, Giáng sinh sáng, Giáng sinh tối, When chạy kiểm accessibility (axe) trên trang chủ web và trang Theme dịp lễ của admin, Then không có lỗi tương phản màu.

### Story: Kính Liquid Glass của web

Là khách, tôi muốn bề mặt kính của trang vừa đẹp vừa dễ đọc trên mọi trình duyệt để thấy dịch vụ khác biệt mà không khó đọc.

Quyết định:

- Hiệu ứng bẻ cong nền của `vitrea` chỉ chạy trên Chromium; Safari, mọi trình duyệt trên iPhone và Firefox chỉ có blur. Vì vậy kính phải đẹp với blur và viền sáng thôi. Bẻ cong nền chỉ là phần thêm trên Chromium, không làm ở Epic này, và được xét ở Epic trang chủ.
- Kính chỉ ở vài bề mặt nhỏ: header, nút, thẻ nổi, vì blur tốn GPU khi cuộn.
- Máy bật giảm độ trong suốt hay giảm chuyển động thì dùng nền đặc. Máy yếu cũng dùng nền đặc, và được nhận ra theo NFR8: `deviceMemory` ≤ 2, `hardwareConcurrency` ≤ 2, hay trình duyệt không hỗ trợ `backdrop-filter`. Không đoán theo user agent, không đo FPS lúc chạy (đồng ý ngày 2026-12-05, Q28).
- Tương phản của chữ được kiểm ở sáng, tối và theme dịp lễ (AC27).

Tiêu chí:

- AC28: Given Chromium, Firefox hoặc WebKit, When xem header và các nút kính, Then bề mặt kính làm mờ nền phía sau và có viền sáng, chữ trên kính đạt tương phản tối thiểu 4.5:1 (chữ lớn 3:1); không có bẻ cong nền trong Epic này.
- AC29: Given máy bật giảm độ trong suốt (`prefers-reduced-transparency: reduce`) hoặc giảm chuyển động, When xem trang, Then mọi bề mặt kính thay bằng nền đặc theo màu của theme.

### Story: Thương hiệu và kênh liên hệ từ cấu hình

Là chủ dịch vụ, tôi muốn tên thương hiệu và kênh liên hệ nằm ở cấu hình, không viết cứng, để sau này đổi thương hiệu hay bán lại website được.

Quyết định:

- MVP chỉ chạy cho Lantern Drivers, nhưng không viết cứng: tên thương hiệu và kênh liên hệ nằm ở cấu hình của api, web đọc lúc chạy; wordmark là chữ của tên thương hiệu; màu nằm ở token của design system, một chỗ duy nhất.
- Ở Epic này cấu hình đổi qua migration hay seed. Trang Thương hiệu và Kênh liên hệ của admin làm ở Epic đặt xe qua app chat (F05).
- Lantern Drivers (`lanterndrivers`) là tên tạm, và tên miền `lanterndrivers.com` chưa mua. Trong lúc phát triển dùng tên tạm và các host `*.ao.t2g.io.vn`. Khi bạn chốt thương hiệu, một Task riêng đổi tên và gắn tên miền: nhờ cấu hình ở story này, Task đó đổi giá trị chứ không sửa code.
- Bạn chưa có số và ID thật của các kênh liên hệ. Development dùng giá trị thử; Production ẩn mọi kênh chưa có giá trị, kể cả nút "Chat with us", cho tới khi bạn cho giá trị (AC31).

Tiêu chí:

- AC30: Given cấu hình thương hiệu ở api (tên thương hiệu, giá trị của từng kênh liên hệ), When web render header, footer, `<title>`, Open Graph và JSON-LD, Then các giá trị đó lấy từ cấu hình; đổi cấu hình thì trong vòng 30 giây web hiện giá trị mới, không sửa code hay build lại.
- AC31: Given một kênh liên hệ không có giá trị trong cấu hình, When web render, Then kênh đó không hiện ở đâu, không có link chết.

### Story: Nền SEO

Là chủ dịch vụ, tôi muốn mọi trang có sẵn nền SEO để các Epic sau dùng chung. Nội dung cụ thể (title, description, JSON-LD của từng trang) theo mục SEO của SPEC này.

Quyết định:

- MVP tập trung Google. seo đánh giá các công cụ tìm kiếm khác, như Naver cho khách Hàn và Baidu cho khách Trung, trong mục SEO.
- Mỗi môi trường có một cờ lập chỉ mục, tắt ở mọi host cho tới ngày ra mắt trên tên miền chính thức: nền móng lên Production ở host tạm `private-car-v1.ao.t2g.io.vn`, còn ảnh giữ chỗ và chưa có nội dung. CI đo Lighthouse với cờ bật, để audit "không bị chặn lập chỉ mục" vẫn được kiểm.

Tiêu chí:

- AC32: Given một trang được lập chỉ mục, ở một ngôn ngữ, When đọc HTML của nó, Then có `<title>`, meta description, canonical trỏ chính nó, hreflang tới bản của cả 6 ngôn ngữ và `x-default` trỏ bản `en`, Open Graph (title, description, image, url, locale), Twitter card `summary_large_image`, và JSON-LD hợp lệ, ở trang chủ có ít nhất Organization và WebSite.
- AC33: Given host được phép lập chỉ mục, When đọc `/robots.txt` và `/sitemap.xml`, Then robots.txt hợp lệ, cho crawl và trỏ tới sitemap; sitemap liệt kê mọi trang được lập chỉ mục ở 6 ngôn ngữ, mỗi URL kèm các bản ngôn ngữ khác của nó, và không có trang 404 hay trang bị chặn.
- AC34: Given cờ lập chỉ mục của môi trường đang tắt, mặc định ở mọi host cho tới ngày ra mắt, When đọc robots.txt và các trang, Then robots.txt chặn mọi crawler và mỗi trang có `noindex`; When bật cờ, Then cả hai cho lập chỉ mục.
- AC35: Given host của admin và api, When đọc `/robots.txt` hay header của trang, Then mọi crawler bị chặn (`Disallow: /` hoặc `X-Robots-Tag: noindex`).

### Story: Đo lượt liên hệ với GA4 và Google Ads

Là chủ dịch vụ, tôi muốn đo lượt liên hệ theo kênh và theo nguồn trên GA4 để biết SEO có hiệu quả không.

Quyết định:

- Epic này không làm trang Privacy. Code GA4 và Google Ads làm xong và test bằng mã thử; mã thật của Production chỉ đặt khi trang Privacy của F09 đã lên, trước ngày ra mắt, vì điều khoản của Google Analytics đòi website có chính sách quyền riêng tư nói việc dùng GA.
- Hộp hỏi đồng ý cookie nằm ngoài phạm vi, theo quyết định ở intake. Để theo chính sách đồng ý của người dùng EU của Google khi không có hộp hỏi, loader của GA4 và Google Ads đặt Consent Mode v2 mặc định "denied" cho khách ở EEA, Anh và Thụy Sĩ, và "granted" ở nơi khác (NFR21; đồng ý ngày 2026-12-05, Q30). Số lượt liên hệ của khách EU, như khách Pháp, trên GA4 và Google Ads vì vậy là số ước lượng. Bạn xác nhận lại điểm này cùng trang Privacy của F09, trước khi đặt mã thật trên Production.

Tiêu chí:

- AC36: Given web có mã GA4 và Google Ads của môi trường, When khách bấm một kênh liên hệ ở bất kỳ vị trí nào (header, menu mobile, footer), Then web gửi một sự kiện `generate_lead` có `lead_source` là kênh (`whatsapp`, `zalo`, `messenger`, `kakaotalk`, `line`, `wechat`, `phone`) và `lead_location` là vị trí bấm, và kênh vẫn mở ngay, không chờ sự kiện gửi xong.
- AC37: Given môi trường không có mã GA4 và Google Ads, như máy dev và lúc chạy test, When mở trang và bấm kênh liên hệ, Then web không tải script nào của Google và không gửi sự kiện nào.
- AC38: Given web có mã GA4 và Google Ads, When trang tải, Then không có request nào tới Google trước sự kiện `load` của trang, và ngưỡng ở AC39 vẫn đạt.

### Story: CI chặn ngưỡng tốc độ và độ mượt

Là chủ dịch vụ, tôi muốn CI chặn mọi thay đổi làm trang tụt dưới ngưỡng Lighthouse và độ mượt để tốc độ không bị đánh đổi.

Quyết định:

- Ngưỡng lấy từ số liệu đã chép ở Constraints của Epic, vì ảnh trong `misc/` chưa commit nên agent có thể không đọc được. Ba ngưỡng nới ngày 2026-12-07, sau lần đo đầu trên CI: Performance và TBT của mobile, FCP của desktop. Cùng ngày, ngưỡng khung hình đúng hạn của độ mượt nới từ 100% xuống 95% mỗi lần đo (xem Open Questions). Ngày 2026-12-08, Performance của mobile hạ tiếp từ ≥ 95 xuống ≥ 90 (xem Open Questions). Ảnh tham khảo `misc/lp` đưa vào Claude Design.
- Accessibility chặn 100 ở cả mobile và desktop, dù ảnh ghi desktop 96: cùng một HTML, và design system nhắm tương phản đủ chuẩn.
- Trang đo là trang chủ `/en` và `/ja` (đại diện ba trang tiếng Hàn, Nhật, Trung), ở mobile và desktop. Mỗi Epic sau thêm trang đích chính của nó vào danh sách.
- sa chốt cách đo trong plan, vì điểm Lighthouse dao động giữa các lần chạy: điểm và chỉ số Lighthouse lấy trung vị của từng điểm, từng chỉ số qua 3 lần chạy (NFR1; bạn chọn ngày 2026-12-07, thay cho một lần chạy trung vị); độ mượt đo bằng trace của Chrome qua Playwright.

Tiêu chí:

- AC39: Given một PR, When CI đo Lighthouse các trang đo, Then check fail và nêu chỉ số tụt khi một chỉ số dưới ngưỡng: mobile (Moto G Power, 4G chậm) Performance ≥ 85, Accessibility 100, Best Practices 100, SEO 100, FCP ≤ 1,1 s, LCP ≤ 2,0 s, TBT ≤ 300 ms, CLS 0, Speed Index ≤ 1,1 s; desktop Performance 100, Accessibility 100, Best Practices 100, SEO 100, FCP ≤ 0,35 s, LCP ≤ 0,5 s, TBT ≤ 10 ms, CLS ≤ 0,001, Speed Index ≤ 0,4 s; và mọi audit Crawling & Indexing (6/6) và Content best practices (4/4) đều đạt. PR có check fail thì không merge được. Check còn hiện cảnh báo, không chặn merge, khi mobile Performance < 90 hay FCP > 0,9 s, hay desktop FCP > 0,3 s, là các ngưỡng trước ngày 2026-12-23 (bạn quyết ngày 2026-12-23, vì tốc độ máy CI dao động làm check đỏ dù trang không đổi).
- AC40: Given một PR, When CI đo độ mượt khi cuộn các trang đo trên Chrome thật, 3 lần (mobile: cuộn bánh xe, CPU chậm 4 lần, 4G, 390×844; desktop: cuộn chuột, Wi-Fi, 1440×900), Then check fail khi một trong 3 lần đo có dưới 95% khung hình đúng hạn 16,7 ms, hoặc có một lần khựng trên 100 ms hay giật trên 50 ms.
- AC41: Given các trang đo đạt mọi ngưỡng, When CI chạy, Then hai check xanh, và báo cáo Lighthouse cùng trace độ mượt được giữ làm artifact của lần chạy.

### Non-functional requirements

Phần của sa, áp cho mọi item của Epic. Mã NFR1, NFR2… để plan và item trỏ tới. Check chặn trong CI vẫn là AC39–AC41; các yêu cầu dưới đây là điều kiện để đạt chúng, và để nền móng an toàn khi lên Production. Plan và `system-design.md` (cổng ②) nói cách làm.

#### Performance

- NFR1. **Cách đo Lighthouse (AC39).** Lighthouse 13 qua Lighthouse CI, throttling mô phỏng như PageSpeed Insights, preset mobile (Moto G Power, 4G chậm) và desktop, trên bản build production (`next build` rồi `next start`) với cờ lập chỉ mục bật. Mỗi trang đo chạy 3 lần cho mỗi preset. Mỗi điểm và mỗi chỉ số lấy trung vị của riêng nó qua 3 lần chạy rồi so với ngưỡng (`aggregationMethod: 'median'` của Lighthouse CI), nên một chỉ số đạt khi ít nhất 2 trong 3 lần đạt; các trung vị có thể đến từ những lần chạy khác nhau. Không so với một lần chạy trung vị (`'median-run'`): Lighthouse CI chọn lần đó theo FCP và TTI, không theo điểm, nên có lúc nó chọn lần tệ nhất và check đỏ dù trang không đổi (bạn quyết ngày 2026-12-07). Các audit chỉ có đạt hay không (Crawling & Indexing, Content best practices, Accessibility) phải đạt ở cả 3 lần. CI đặt mã GA4 và Google Ads giả, đúng định dạng nhưng không thuộc property nào, để đo cả chi phí của script Google (AC38) mà không gửi số liệu vào đâu.
- NFR2. **Cách đo độ mượt (AC40).** Playwright điều khiển Google Chrome bản ổn định (không phải Chromium của Playwright) qua Chrome DevTools Protocol: ở mobile giả lập CPU chậm 4 lần và mạng 4G; ở cả mobile và desktop, trang cuộn bằng bánh xe chuột, vì cử chỉ chạm tổng hợp không cuộn được trang trên Chrome cho Windows; cuộn từ đầu tới cuối trang, ghi trace của Chrome, rồi đếm từ trace số khung hình trễ, số lần khựng và giật. Chạy 3 lần, lần nào cũng phải đạt: ít nhất 95% khung hình đúng hạn 16,7 ms, không lần khựng nào trên 100 ms, không lần giật nào trên 50 ms. Runner là `ubuntu-latest` của GitHub, không có GPU, nên blur được vẽ bằng CPU: đó là điều kiện xấu nhất, và là điều kiện chặn. Trên runner đó, 1 trong 38 khung hình mobile có lúc trễ dù trang không đổi, nên ngưỡng là 95% chứ không phải 100% (bạn quyết ngày 2026-12-07). Khi check fail rồi chạy lại xanh trên cùng commit, devops ghi lại lần đó; nếu lặp lại, đổi runner là việc bạn quyết.
- NFR3. **Trang không chờ api.** Khách mở một trang của web thì web không gọi api: HTML lấy từ cache của web, còn theme dịp lễ và cấu hình thương hiệu nằm trong cache có tag và được làm mới theo NFR5. HTML ra khỏi server trong ≤ 200 ms ở p95, đo tại container, không tính mạng.
- NFR4. **Ngân sách của trang.** Đây là mốc để dev tự kiểm trước khi CI đo; check chặn vẫn là AC39.
  - Trên `/en`, JS tải trước sự kiện `load` ≤ 150 KB và CSS ≤ 30 KB, tính sau khi nén. Chỉ một file font được preload: phần latin của Zalando Sans.
  - `/ko`, `/zh`, `/ja` không tải file font CJK nào: chữ Hàn, Nhật, Trung dùng font của máy (AC16). Font duy nhất các trang này tải vẫn là Zalando Sans, cho chữ Latin và số.
  - Đổi từ font dự phòng sang font thật không làm xê dịch bố cục (CLS 0): dùng font dự phòng có số đo khớp, hoặc `font-display: optional`; plan chọn cách cho từng font.
  - Màn hình đầu không có ảnh ở Epic này (ảnh giữ chỗ là dải màu CSS), nên LCP là H1.
  - Header, footer, bộ chọn ngôn ngữ và sáng/tối là HTML render ở server; JS phía khách chỉ cho phần cần bấm.
- NFR5. **Độ tươi của theme và cấu hình (AC22, AC23, AC30).**
  - API lưu theme trả về trong ≤ 500 ms ở p95, không chờ web.
  - Ngay sau khi lưu xong, api gọi webhook làm mới của web; lỗi thì thử lại, tối đa 3 lần trong vòng 30 giây. Hết lượt thì api ghi log mức ERROR, và cache của web tự hết hạn sau tối đa 15 phút làm lưới đỡ.
  - Mỗi lần khởi động, sau migration, api cũng gọi webhook đó, nên cấu hình đổi bằng migration hiện trên web trong ≤ 30 giây sau khi api sẵn sàng.
  - Sau khi web khởi động lại hay deploy, web hiện giá trị đang lưu trong ≤ 30 giây. Web không bao giờ phục vụ giá trị lấy lúc build, vì lúc build không có api.
- NFR6. **Khi api lỗi (AC25).** Web gọi api với timeout 2 giây, không thử lại trong lúc dựng trang. Lỗi thì web giữ giá trị cuối cùng đã lấy được: giá trị đó không hết hạn vì lỗi. Chưa lấy được lần nào thì web dùng giá trị mặc định: theme Mặc định, tên thương hiệu mặc định, không kênh liên hệ nào. Các giá trị mặc định nằm ở một file cấu hình của web. Web chỉ giữ giá trị mặc định ≤ 60 giây rồi hỏi lại api, để khi api có lại thì trang hiện giá trị thật mà không ai phải làm gì.
- NFR7. **Chuyển động và kính.** Chỉ animate `transform` và `opacity`, không animate thuộc tính làm tính lại bố cục. Tuyết của theme Giáng sinh là một lớp CSS chạy trên compositor, đứng yên khi máy giảm chuyển động (AC24). Kính chỉ ở các bề mặt mà story Kính Liquid Glass cho phép, và không bề mặt kính nào dính khi cuộn (USR-HOME01.1).
- NFR8. **Nhận ra máy yếu** (story Kính Liquid Glass; bạn đồng ý ngày 2026-12-05, Q28).
  - Một script nội tuyến trong `<head>`, chạy trước khung hình đầu và nhỏ hơn 1 KB, đặt class `ld-solid` trên `<html>` khi có một trong các dấu hiệu sau:
    - máy bật giảm độ trong suốt hay giảm chuyển động;
    - `navigator.deviceMemory` ≤ 2, chỉ Chromium báo giá trị này, chủ yếu trên Android giá rẻ;
    - `navigator.hardwareConcurrency` ≤ 2.
  - Trình duyệt không hỗ trợ `backdrop-filter` cũng dùng nền đặc, qua `@supports` của CSS.
  - Không đoán theo user agent. Không đo FPS lúc chạy: kết quả đổi giữa các lần xem, và giao diện sẽ đổi giữa chừng.
  - `ld-solid` chỉ đổi nền và filter, không đổi kích thước hay vị trí (CLS 0).
  - Máy của CI không có dấu hiệu nào, nên CI đo bản có kính, là bản nặng nhất.

#### Security

- NFR9. **API đổi theme.** Chỉ nhận access token của ADR-0001 có quyền mới `holiday-theme:update`. Quyền này thêm bằng migration và gán cho vai trò `ADMIN`. Thiếu hay sai token là 401, thiếu quyền là 403, đều trả problem+json như các endpoint khác (AC26). Mã theme phải là một theme có trong danh mục theme, không nhận chuỗi tự do. Mỗi lần đổi ghi một dòng lịch sử: tài khoản, thời điểm, theme cũ, theme mới.
- NFR10. **API đọc công khai.** Theme đang dùng và cấu hình thương hiệu đọc bằng `GET` dưới `/api/v1/` (ADR-0006), không cần token, và chỉ trả trường công khai. Ở Epic này cấu hình thương hiệu không có API ghi: đổi bằng migration hay seed.
- NFR11. **Kênh liên hệ an toàn khi thành link.**
  - DB kiểm định dạng của từng giá trị bằng CHECK:
    - số điện thoại chỉ gồm chữ số, theo E.164;
    - ID chỉ gồm chữ, số, `.`, `_`, `-`;
    - tên thương hiệu dài tối đa 60 ký tự.
  - Web dựng link theo mẫu cố định của từng kênh: `https://wa.me/<số>`, `tel:+<số>`, `https://zalo.me/<số>`, `https://m.me/<id>`; link của LINE và KakaoTalk nằm trên host của chính app.
  - Web không bao giờ lấy nguyên một URL từ cấu hình. Kênh có giá trị sai định dạng thì bị bỏ, như kênh trống (AC31).
  - Khi nhúng JSON-LD vào `<script>`, web thoát ký tự `<`.
- NFR12. **Webhook làm mới của web.** Webhook chỉ nhận `POST` có secret chung dài ít nhất 32 byte, so sánh trong thời gian hằng. Nó chỉ làm mới các tag trong danh sách cho phép, là theme dịp lễ và cấu hình thương hiệu. Sai secret thì trả 401, tag lạ thì trả 400. Secret nằm trong file secrets của môi trường, như `APP_AUTH_JWT_SECRET`. Route `/api/revalidate` mẫu, hiện mở cho mọi người, bị gỡ cùng các trang mẫu.
- NFR13. **Header bảo mật.**
  - Web giữ CSP tĩnh hiện có, chỉ thêm đúng các host mà Google Tag cần cho GA4 và Google Ads theo hướng dẫn CSP của Google, không wildcard nào rộng hơn.
  - Admin hiện không gửi header bảo mật nào. Caddyfile của admin thêm: CSP `default-src 'self'` (cùng các nguồn mà bundle cần), `frame-ancestors 'none'`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, và `X-Robots-Tag: noindex` của AC35. Lý do: token của admin nằm ở localStorage (ADR-0001), nên chặn XSS là chặn đường chiếm quyền đổi theme.
- NFR14. **Basic auth và đăng nhập admin.** Epic này không đổi basic auth của VPS ở host nào. Trước khi bỏ basic auth của host admin hay api trên Production, phải làm đủ các việc ở Consequences của ADR-0001: đóng `/api/v1/**` bằng quyền, và giới hạn số lần đăng nhập sai. Từ ADR-0006, việc đóng `/api/v1/**` chỉ nói tới các endpoint của feature mẫu; endpoint công khai của sản phẩm, như `GET /api/v1/site-settings`, vẫn mở (NFR10). ADM-AUTH01 đã có chỗ cho thông báo 429.
- NFR15. **Cấu hình theo môi trường đọc lúc chạy.**
  - Deployer dựng một image cho mọi môi trường. Vì vậy URL công khai của web, cờ lập chỉ mục, mã GA4 và Google Ads, URL và secret của webhook đều là biến môi trường của server, đọc lúc chạy.
  - Không dùng `NEXT_PUBLIC_*` hay `VITE_*` cho giá trị khác nhau giữa các môi trường. `NEXT_PUBLIC_SITE_URL` hiện được ghi vào lúc build, mặc định là host Production. Epic này sửa điều đó, vì nếu không thì canonical, sitemap và hreflang của Development trỏ sang Production.
  - Cờ lập chỉ mục thiếu hay có giá trị lạ thì coi là tắt.
  - Biến mới phải khai trong `.ai-orchestrator/deploy.yaml`, đường dẫn không agent nào được sửa, nên bạn tự thêm (đồng ý ngày 2026-12-05, Q29). Plan liệt kê tên chính xác của từng biến và đánh dấu item cần nó. Trước khi item đó lên Development, bạn thêm tên biến vào `deploy.yaml` và giá trị vào `/etc/ao/secrets/private-car-v1/<môi trường>.env` của cả ba môi trường. Sau bản gỡ đăng nhập của web, `AUTH_SECRET` của web không còn cần, và bạn bỏ nó cùng lúc.
- NFR16. **Thư viện.** Thư viện mới chỉ vào qua New Libraries của plan, ở bản chính xác. `pnpm audit --audit-level high` không báo gì.

#### Data and retention

- NFR17. **Dữ liệu mới**, ở schema `app` của Postgres, bằng migration Flyway tiếp sau V20:
  - danh mục theme (`default`, `christmas`);
  - theme đang dùng, một dòng;
  - lịch sử đổi theme;
  - cấu hình thương hiệu: tên thương hiệu và giá trị của từng kênh liên hệ;
  - quyền `holiday-theme:update`.

  Tên và mô tả của theme là chuỗi giao diện của admin (vi, en), không nằm trong DB. Thêm một theme dịp lễ là một migration thêm dòng, cùng token và chuỗi. Plan chốt lược đồ.
- NFR18. **Migration chỉ thêm.** Epic này chỉ tạo bảng, thêm dòng và thêm quyền; không đổi hay xóa cột, bảng nào có sẵn. Nhờ vậy bản trước vẫn chạy được trên schema mới, trong lúc deployer chuyển bản và sau một lần rollback. Bảng của các feature mẫu (catalog, order, payment, coupon…) giữ nguyên. Việc xóa chúng là một Epic trong lộ trình: code thôi dùng bảng ở một bản release, rồi migration xóa bảng ở bản release sau.
- NFR19. **Giá trị theo môi trường.** Development có giá trị thử cho mọi kênh liên hệ, bằng seed chỉ chạy trên Development. Staging và Production để trống mọi kênh tới khi bạn cho giá trị (AC31).
- NFR20. **Không dữ liệu cá nhân của khách.**
  - Web không có tài khoản, form hay cookie của chính nó. Vì `/` luôn chuyển tới `/en`, web tắt việc nhận diện ngôn ngữ và cookie ngôn ngữ của next-intl.
  - Lựa chọn sáng/tối nằm ở localStorage của trình duyệt.
  - Sự kiện `generate_lead` chỉ mang `lead_source` và `lead_location`: không có số điện thoại, tên hay nội dung tin nhắn.
  - Khi tạo property GA4 thật, bạn đặt thời hạn giữ dữ liệu sự kiện là 14 tháng, mức cao nhất của bản miễn phí, để so được mục tiêu G2 trong 6–12 tháng sau ra mắt.
- NFR21. **Đồng ý của người dùng EU** (story Đo lượt liên hệ; bạn đồng ý ngày 2026-12-05, Q30).
  - Trước mọi lệnh khác của `gtag`, loader đặt Consent Mode v2 mặc định "denied" cho `ad_storage`, `ad_user_data`, `ad_personalization` và `analytics_storage`, với tham số `region` là các nước EEA, Anh (`GB`) và Thụy Sĩ (`CH`); ở các nơi khác, mặc định là "granted".
  - Không có hộp hỏi đồng ý, nên với khách ở các nước đó, trạng thái "denied" giữ suốt phiên: Google chỉ nhận ping không cookie, và GA4, Google Ads ước lượng số liệu.
  - Sự kiện `generate_lead` vẫn gửi với mọi khách, như AC36.
  - Bạn xác nhận lại điểm này cùng trang Privacy của F09, trước khi đặt mã thật trên Production.
- NFR22. **Thời hạn lưu giữ.**
  - Lịch sử đổi theme giữ vô thời hạn: vài chục dòng mỗi năm, chỉ có id của tài khoản quản trị.
  - Log của ứng dụng không chứa token, mật khẩu, secret hay body của request, và ghi correlation id có sẵn của api.
  - Log có địa chỉ IP của khách, như log truy cập của Caddy, giữ ≤ 30 ngày.
- NFR23. **Sao lưu** (bạn đồng ý ngày 2026-12-05, Q31).
  - Database của Production sao lưu mỗi ngày và giữ 30 ngày, có một bản nằm ngoài VPS.
  - RPO ≤ 24 giờ, RTO ≤ 4 giờ; thử khôi phục một lần trước ngày ra mắt.
  - Cần có trước khi Epic đầu tiên có nội dung nhập trên admin lên Production. Ở Epic này, dữ liệu của Production dựng lại được từ migration.
  - `system-design.md` đề xuất nơi lưu bản ngoài VPS và chi phí của nó ở cổng ②.

#### Compatibility and accessibility

- NFR24. **Trình duyệt.** Đủ chức năng và giao diện trên 2 bản chính mới nhất của Chrome, Edge, Firefox, Safari macOS và Safari iOS; Playwright kiểm bằng Chromium, Firefox và WebKit, như AC7. Trên bản cũ hơn, khách vẫn đọc được nội dung và bấm được kênh liên hệ: kính thành nền đặc (NFR8), và trang đọc được khi chưa có JS vì HTML render ở server.
- NFR25. **Accessibility.** Web và admin đạt WCAG 2.2 mức AA:
  - tương phản đủ (AC27, AC28);
  - vùng bấm tối thiểu 44 px trên mobile;
  - dùng được bằng bàn phím, có vòng focus thấy rõ;
  - menu và ngăn kéo giữ focus bên trong.

  axe không báo lỗi nào trên các trang của Epic.

## Tech Stack

Giữ nền ba app như README và các `package.json`, `pom.xml`: web Next.js 16.4 (next-intl 4.13, next-themes 0.4), admin React 19.2 + Vite 8 (i18next 26), api Spring Boot 4.0 + Java 21 + Postgres 17, E2E Playwright 1.61. Epic này thêm hay đổi:

| Phần | Chọn | Phiên bản | Cài ở | Lý do |
|---|---|---|---|---|
| Font của web | Zalando Sans (variable) qua `next/font/google`, tự host lúc build; chữ Hàn, Nhật, Trung dùng font của máy | Của Next 16.4.6, không thêm gói | Task design system của web | Thay Inter của template. Không có request tới Google lúc chạy, CSP `font-src 'self'` giữ nguyên. Không tải font Noto nào (bạn chọn ngày 2026-12-06): CSS của chúng vượt ngân sách CSS của NFR4 |
| Font của admin | Zalando Sans variable: ba file woff2 (latin, latin-ext, vietnamese) của Google Fonts, tự host trong `src/` của admin, kèm `OFL.txt` | Bản `v3` của Google Fonts, OFL-1.1 | Task design system của admin | Không thêm gói npm (bạn chọn ngày 2026-12-06). Vite không có `next/font`; Vite đưa các file vào bundle, nên trình duyệt không gọi Google. Nguồn và bản ghi ở `docs/design-system/admin.md` |
| Style | CSS thuần: token là custom property ở `tokens.css` của từng app, CSS Modules cho component, `@layer` để xếp thứ tự | Có sẵn trong Next và Vite | Không cài gì | Không có JS lúc chạy, không thêm công cụ build. Design system đã cho giá trị chính xác và tên class `ld-*`; Tailwind sẽ thêm một hệ tên thứ hai cho cùng các token |
| UI component | Không dùng thư viện ở Epic này. Phần tử HTML gốc: `<dialog>` cho menu mobile và ngăn kéo, `popover` hay nút disclosure cho danh sách ngôn ngữ, input radio thật cho thẻ theme, `role="switch"` cho công tắc | Không có | Không cài gì | Mọi widget của Epic có sẵn trong HTML ở cả ba engine, gồm cả giữ focus và phím Esc. Mỗi KB JS trên web phải trả bằng TBT (AC39). Khi admin cần widget phức tạp ở F10 (combobox, chọn ngày, bảng), đề xuất React Aria Components (1.23.0 lúc viết, Apache-2.0): thư viện không kèm style nên không đụng giao diện `cirrel`. Epic đó quyết ở New Libraries của nó |
| Animation | GSAP và ScrollTrigger | `gsap` 3.15.1, giấy phép Standard "no charge" | Epic trang chủ (F02); không cài ở Epic này | Từ bản 3.13, mọi plugin của GSAP, gồm ScrollTrigger, miễn phí cho site thương mại. Tải sau LCP bằng import động, chỉ ở trang dùng nó. Đọc lại điều khoản giấy phép khi cài |
| 3D | Three.js dùng trực tiếp, không qua React Three Fiber | `three` và `@types/three` 0.187.0, MIT | Epic trang chủ (F02) | Một cảnh hero không cần reconciler của React, nên ít JS hơn. Epic F02 xét lại |
| Đo Lighthouse | Lighthouse CI (`@lhci/cli`) | 0.16.1, Apache-2.0, chạy Lighthouse 13.6.0 | Item check tốc độ của Epic này, devDependency của web | Cùng bản chính Lighthouse 13 với PageSpeed Insights, nơi ngưỡng được chép. Có sẵn chạy nhiều lần và assert trung vị của từng chỉ số qua các lần chạy (NFR1) |
| Đo độ mượt | Playwright điều khiển Google Chrome bản ổn định qua CDP, bằng một script của web | Playwright 1.61.1 đã có, không thêm gói | Item check độ mượt của Epic này | Trace của Chrome đủ để đếm khung hình trễ, khựng và giật (NFR2). Nếu plan cần một bộ đọc trace có sẵn, bộ đó vào New Libraries |
| Accessibility trong E2E | `@axe-core/playwright` | 4.12.1, như web đang dùng | Thêm vào admin ở item cần nó | AC27 chạy axe trên admin |
| GA4 và Google Ads | `gtag.js` tải từ Google lúc chạy, bằng loader của web, sau sự kiện `load` | Không có gói npm | Item đo lượt liên hệ | Component `GoogleAnalytics` của `@next/third-parties` tải script sau khi hydrate, có thể trước `load`, trái AC38 |
| Báo web làm mới từ api | `RestClient` và `RetryTemplate` có sẵn của Spring Framework 7 | Theo Spring Boot 4.0.10 | Item theme dịp lễ | Không thêm thư viện cho một lời gọi có thử lại (NFR5) |

Thư viện nào chưa có trong `dependencies.approved` của `.ai-orchestrator/project.yaml` thì vào New Libraries của plan ở cổng ②, và chỉ được cài ở item dùng nó. Technology Stack của `system-design.md` lặp lại bảng này cho cả sản phẩm. Lựa chọn khó đảo ngược, như cách style và cách web đọc cấu hình theo môi trường, có ADR viết cùng plan.

## Commands

Không đổi so với README. Lệnh đo Lighthouse và độ mượt khi cuộn do sa đặt trong plan, dưới dạng script của app để chạy ở máy bằng `node .ai-orchestrator/scripts/run.mjs web <script>` và trong CI.

## Project Structure

- `docs/specs/PCAR-8/`: `spec.md`, `product.md`, `design.md` và `design/` (ux), `plan.md` và `system-design.md` (sa).
- `docs/adr/NNNN-<slug>.md`: ADR của Epic (sa).
- `docs/design-system/`: `screens.md`, danh sách mã màn hình (ux); `web.md`, `admin.md`, design system của từng app (Task design system của fe-dev).
- `apps/web/src/app/[locale]/`: trang của web; `apps/web/messages/{en,vi,ko,zh,ja,fr}.json`: chuỗi 6 ngôn ngữ; `apps/web/src/config/i18n.ts`: danh sách ngôn ngữ duy nhất; `apps/web/src/styles/`: token; `apps/web/e2e/`: E2E của web.
- `apps/admin/src/`: khung và trang Theme dịp lễ; `apps/admin/src/lib/i18n/locales/`: chuỗi của admin; `apps/admin/e2e/`: E2E của admin.
- `apps/api/`: API theme dịp lễ và cấu hình thương hiệu, cùng migration; sa đặt tên package trong plan.
- `e2e/` ở gốc: E2E đi qua hai app, như đổi theme trên admin rồi xem trên web (AC22, AC23).
- `.github/workflows/`: check Lighthouse và độ mượt, chỉ devops sửa.

## Code Style

Theo quy ước của từng app (`apps/web/AGENTS.md`, `apps/web/docs/conventions.md`, quy ước của admin và api). Mã màn hình và mã AC nằm trong comment và tên test, không nằm trong tên file, component hay route:

```ts
// USR-HOME01: header, hero and footer of the home page
test('AC14 redirects / to /en and keeps the query', async ({ page }) => {
  await page.goto('/?gclid=test&utm_source=google');
  await expect(page).toHaveURL('/en?gclid=test&utm_source=google');
});
```

## Testing Strategy

- **Unit và integration test**, viết theo TDD cho mỗi Story: Vitest ở web và admin, cạnh file code; test của api ở `apps/api/src/test/`, gồm integration test của API theme và cấu hình thương hiệu với Postgres, và test quyền cho AC26.
- **E2E**, Playwright, một test cho mỗi AC, tên bắt đầu bằng mã AC: web ở `apps/web/e2e/`, admin ở `apps/admin/e2e/`, luồng qua hai app ở `e2e/`. AC7 và AC28 chạy trên Chromium, Firefox và WebKit; các AC còn lại trên Chromium, trừ khi sa mở rộng trong plan.
- **Accessibility:** axe qua `@axe-core/playwright`, ở 4 tổ hợp theme (AC27).
- **SEO:** E2E đọc `<head>`, `robots.txt`, `sitemap.xml` (AC32–AC35); unit test kiểm JSON-LD theo kiểu của schema.org.
- **Analytics:** E2E chặn và đọc request tới Google hay `dataLayer`; không test nào gửi sự kiện thật lên GA4 hay Google Ads.
- **Tốc độ và độ mượt:** hai check của CI (AC39–AC41), chạy được ở máy bằng script của app.

## Boundaries

- **Always:** làm và kiểm ở 390 px trước; khi animation hay hiệu ứng xung đột với tốc độ, tốc độ và SEO thắng; mọi chuỗi giao diện nằm ở file chuỗi của đủ 6 ngôn ngữ, và ngôn ngữ của route, sitemap, hreflang lấy từ một danh sách duy nhất, để thêm ngôn ngữ chỉ cần thêm vào danh sách và thêm file chuỗi; tên thương hiệu và kênh liên hệ lấy từ cấu hình; kiểm tương phản ở cả 4 tổ hợp theme; menu và footer chỉ link tới trang đã có.
- **Ask first:** thêm thư viện (qua New Libraries của plan); đổi lược đồ DB ngoài plan, hay gỡ feature mẫu của api; đổi ngưỡng Lighthouse hay độ mượt; đổi cấu trúc URL hay ngôn ngữ mặc định, vì khó đảo ngược với SEO; bật cờ lập chỉ mục trên một host.
- **Never:** chép code, icon, logo hay texture gốc của `vitrea`, `cirrel`; dùng lại ảnh, video, model 3D hay font của `iphone`, `gsap_macbook_landing`, vì từ hai trang đó chỉ học kỹ thuật (GSAP, ScrollTrigger, Three.js); hiện số giả (điểm đánh giá, số chuyến, `aggregateRating`); để Development hay Staging được lập chỉ mục; viết cứng tên thương hiệu, số điện thoại hay ID app chat; gửi sự kiện thật lên GA4 hay Google Ads từ test hay máy dev; tải script của Google trước khi trang hiện xong.

## Success Criteria

- Cổng ①: bạn duyệt `spec.md` (có yêu cầu phi chức năng của sa và mục SEO của seo), `product.md` và `design.md`.
- Cổng ②: bạn duyệt `plan.md`, `system-design.md` đủ các mục ở Objective, Technology Stack, các ADR và lộ trình các Epic MVP.
- Mọi Story và Task con của Epic Done theo DoD; E2E của AC1–AC41 pass.
- Trên Development: web chạy 6 ngôn ngữ, sáng và tối; đổi sang Giáng sinh trên admin thì web đổi theo trong 30 giây; check Lighthouse và độ mượt là check bắt buộc của PR vào `develop`.
- Bản chứa nền móng lên Production qua cổng ⑤ và smoke test pass, với cờ lập chỉ mục tắt cho tới ngày ra mắt.
- Web và admin không còn trang, route hay lời gọi API mẫu nào của template.

## SEO

Phần của seo, cho các màn hình của web, app duy nhất có `seo: true`: USR-HOME01 và USR-ERR01. Các màn hình của admin không có ở đây, vì admin không bao giờ được lập chỉ mục (AC35).

Chuỗi trong các bảng dưới đây là bản cuối: fe-dev đặt nguyên văn vào `apps/web/messages/en.json` và `vi.json`, lưu tiếng Việt ở dạng Unicode NFC. Bản ko, zh, ja, fr dịch từ bản en, theo story Sáu ngôn ngữ, và dùng từ khóa ở mục "Từ khóa cho bản ko, zh, ja, fr". Số lượt tìm kiếm của mọi từ khóa là "chưa có số liệu": Epic chưa có số của Google Keyword Planner hay Search Console.

### Chung cho mọi trang của web

- **Title:** template `%s · <tên thương hiệu>`, tên lấy từ cấu hình (AC30). Với "Lantern Drivers" (15 ký tự), phần `%s` dài tối đa 42 ký tự để cả title không quá 60. Từ khóa đứng đầu, thương hiệu đứng cuối.
- **`lang`, hreflang và `og:locale`**, lấy từ danh sách ngôn ngữ duy nhất của web:

  | Tiền tố | `<html lang>` và `hreflang` | `og:locale` |
  |---|---|---|
  | `/en` | `en` | `en_US` |
  | `/vi` | `vi` | `vi_VN` |
  | `/ko` | `ko` | `ko_KR` |
  | `/zh` | `zh-Hans` | `zh_CN` |
  | `/ja` | `ja` | `ja_JP` |
  | `/fr` | `fr` | `fr_FR` |

  - Tiếng Trung dùng `zh-Hans` (Google nhận mã chữ viết ISO 15924), không dùng `zh` trơn: khi thêm tiếng Trung phồn thể, không phải đổi mã của các trang đã lập chỉ mục. Tiền tố URL vẫn là `/zh`.
  - Không thêm mã vùng (như `en-US`): mỗi ngôn ngữ nhắm mọi nước.
  - Mỗi trang được lập chỉ mục liệt kê chính nó, 5 bản còn lại và `x-default` trỏ bản `/en` (AC32). Sitemap ghi cùng bộ đó.
  - Mỗi dòng của bộ chọn ngôn ngữ (USR-HOME01.5) là thẻ `a` có `hreflang` và `lang` theo bảng này.
- **Canonical:** URL tuyệt đối của chính trang, dựng từ URL công khai của môi trường đọc lúc chạy (NFR15), không có `/` cuối (`/en`, không `/en/`) và không có query: `gclid`, `utm_*` không vào canonical.
- **`/`:** chuyển tới `/en` bằng mã 308 (vĩnh viễn) và giữ query (AC14). Quyết định là không đoán ngôn ngữ, nên chuyển vĩnh viễn gom tín hiệu về `/en`. `/` không có trong sitemap hay hreflang.
- **robots.txt**, khi cờ lập chỉ mục bật: một nhóm `User-agent: *` cho crawl mọi đường dẫn của web, và dòng `Sitemap:` với URL tuyệt đối của sitemap. Khi cờ tắt, như AC34.
  - Quyết định (bạn đồng ý ngày 2026-12-05, Q33): không chặn riêng bot nào, kể cả bot AI. Cả bot của công cụ tìm kiếm AI lẫn bot thu dữ liệu để huấn luyện mô hình (như GPTBot, Google-Extended, CCBot) đều được crawl, để trang được trích dẫn trong câu trả lời của AI và đến được nhiều khách nhất. robots.txt không có nhóm riêng cho bot nào.
- **sitemap.xml:** chỉ các trang trả 200 và được lập chỉ mục; ở Epic này là 6 bản của trang chủ. Mỗi `<url>` có `xhtml:link` tới 6 bản và `x-default`. Gỡ `/about` và `/products` của template. Không ghi `lastmod` cho tới khi trang có mốc sửa nội dung thật; `changefreq` và `priority` bỏ được, vì Google không dùng.
- **Open Graph và Twitter card** của trang được lập chỉ mục:
  - `og:type` `website`; `og:site_name` là tên thương hiệu; `og:title` là phần `%s` của title, không kèm thương hiệu; `og:description` là meta description; `og:url` là canonical; `og:locale` theo bảng trên, và `og:locale:alternate` là 5 ngôn ngữ còn lại;
  - `og:image` PNG 1200 × 630 theo từng ngôn ngữ, kèm `og:image:alt`; `twitter:card` `summary_large_image` (AC32);
  - nội dung ảnh: nền dải màu trời và biển như ảnh giữ chỗ của hero, wordmark, H1 của ngôn ngữ đó, chip "Da Nang · Hoi An · Hue" của ngôn ngữ đó. Không có số đánh giá hay số chuyến, và không còn chữ kỹ thuật của ảnh mẫu template;
  - tên thương hiệu trong ảnh lấy từ cấu hình như title (AC30), nên ảnh không đóng cứng lúc build với tên mặc định;
  - ảnh của `/ko`, `/zh`, `/ja` dùng font Noto của ngôn ngữ đó, để không ký tự nào thành ô vuông (AC16);
  - Epic trang chủ (F02) thay nền bằng ảnh thật.
- **JSON-LD:**
  - mỗi trang một thẻ `<script type="application/ld+json">` duy nhất, chứa một `@graph`; mỗi thực thể có `@id` tuyệt đối, cố định, để trỏ nhau;
  - giá trị chỉ lấy từ thứ trang hiện hay cấu hình có; thoát ký tự `<` khi nhúng (NFR11);
  - hai thẻ JSON-LD riêng hiện có của layout (Organization, WebSite) gộp vào graph này.
- **Core Web Vitals:** yêu cầu của mọi trang web, đo ở phân vị 75 trên dữ liệu thật sau ra mắt: LCP dưới 2,5 s, INP dưới 200 ms, CLS dưới 0,1. Check chặn trong CI vẫn là AC39 và AC40, chặt hơn và đo trong lab; Lighthouse không đo được INP thật.
- **Tên địa danh:** chuỗi dùng tên mà khách du lịch tìm (Hoi An, Quang Binh, Phong Nha…), dù sau đợt sáp nhập tỉnh năm 2025 Hội An thuộc thành phố Đà Nẵng và Quảng Bình thuộc tỉnh Quảng Trị.

### USR-HOME01 · Trang chủ (`/{locale}`)

- **Intent:** mua hay đặt dịch vụ. Trang đứng đầu là trang sản phẩm của các nền tảng bán lại, có giá "từ", gói theo giờ và nút đặt.
- **Cluster:** pillar của chủ đề "xe riêng có tài xế ở miền Trung". Các trang vệ tinh, khi có, gồm:
  - tuyến (F03) và tour trong ngày (F04);
  - đội xe và tài xế (F06), đánh giá (F07);
  - bài Travel guide (F08), link về trang tuyến hay tour của nó.

  Trang chủ link tới từng trang vệ tinh khi trang đó có (AC6).
- **Keywords:**
  - en: primary `private car with driver Central Vietnam` (chưa có số liệu); secondary `private driver Central Vietnam`, `car hire with driver Da Nang Hoi An Hue`, `4 or 7 seat car with driver`.
  - vi: primary `thuê xe riêng có tài xế miền Trung` (chưa có số liệu); secondary `thuê xe có tài xế Đà Nẵng Hội An Huế`, `thuê xe 4 chỗ 7 chỗ có tài xế`.
- **Không tranh từ khóa:** web chưa có trang nào khác của Lantern Drivers; các trang mẫu của template bị gỡ (AC5). Các từ khóa sau giữ cho trang của Epic sau. Trang chủ không đặt chúng vào title hay H1, chỉ link tới trang đó, với chữ link khác nhau:

  | Từ khóa | Trang giữ nó | Epic |
  |---|---|---|
  | `Da Nang to Hoi An private car` | Tuyến Đà Nẵng → Hội An | F03 |
  | `Hue to Hoi An private car` (qua đèo Hải Vân) | Tuyến Huế → Hội An | F03 |
  | `Da Nang airport transfer` | Đón và tiễn sân bay Đà Nẵng | F03 |
  | `Da Nang private car with driver` (theo giờ, theo ngày) | Thuê xe theo ngày | F04 |
  | `private driver` kèm tên tài xế hay ngôn ngữ nói | Tài xế | F06 |

- **Ranking pages:** tìm ngày 2026-12-05 bằng tiếng Anh, tiếng Việt, tiếng Hàn và tiếng Pháp.
  - Đứng đầu là trang sản phẩm của Klook, Trip.com, KKday, Headout, Expedia, Daytrip, cùng Waug và Interpark ở kết quả tiếng Hàn. Title theo một mẫu, như "Da Nang Private Car with Driver – Da Nang City, Hoi An and Hue" hay "Hoi An Car Rental With Driver - Hoi An, Hue and Da Nang".
  - Các trang đó có: giá "từ", gói 4, 8 hay 12 giờ, cái gì đã gồm (xăng, phí cầu đường, đỗ xe), ngôn ngữ của tài xế (Anh, Trung, Hàn), giờ chờ miễn phí ở sân bay, hủy miễn phí, đánh giá.
  - Các trang đó thiếu: ai vận hành và ai lái (đều là nền tảng bán lại); app chat của từng thị trường; tài xế là ai.
  - Ở Epic này trang chủ chỉ có hero và footer, không có giá, nên chưa khớp dạng trang đang đứng đầu. Epic trang chủ (F02) và tuyến (F03) cần thêm giá "từ" theo tuyến, cái gì đã gồm, và link tới trang tuyến.
- **Slug:** `/en`, `/vi`, `/ko`, `/zh`, `/ja`, `/fr`.

| Text | vi | en |
|---|---|---|
| Title (phần `%s`) | Thuê xe riêng có tài xế ở miền Trung | Private car with driver in Central Vietnam |
| Title đầy đủ | Thuê xe riêng có tài xế ở miền Trung · Lantern Drivers (54 ký tự) | Private car with driver in Central Vietnam · Lantern Drivers (60 ký tự) |
| Meta description | Thuê xe riêng có tài xế miền Trung: Đà Nẵng, Hội An, Huế. Đón tiễn sân bay, đèo Hải Vân, tour trong ngày, xe 4, 7 chỗ, giá cố định theo xe. Nhắn tin để đặt xe. (159 ký tự) | Private car with driver in Central Vietnam: Da Nang, Hoi An, Hue. Airport transfers, Hai Van Pass, day trips, fixed price per car. Chat with us to book. (152 ký tự) |
| Chip USR-HOME01.9 | Đà Nẵng · Hội An · Huế | Da Nang · Hoi An · Hue |
| H1 USR-HOME01.10 (cụm nhấn in đậm) | Thuê xe riêng có tài xế khắp **miền Trung** | Private car with driver across **Central Vietnam** |
| Đoạn mở đầu USR-HOME01.11 | Đón tiễn sân bay, qua đèo Hải Vân và tour trong ngày bằng xe 4 hoặc 7 chỗ, giá cố định theo xe và dừng ở bất cứ đâu bạn muốn. | Airport transfers, the Hai Van Pass and day trips in a 4- or 7-seat car, with a fixed price per car and stops wherever you like. |
| Nút USR-HOME01.6 (chữ, và aria-label dưới 900px) | Chat với chúng tôi | Chat with us |
| Nút USR-HOME01.7 | Mở menu | Open menu |
| Nút đóng của menu mobile | Đóng menu | Close menu |
| Footer USR-HOME01.14 | Xe riêng cùng tài xế địa phương ở Đà Nẵng, Hội An, Huế, Quảng Trị và Quảng Bình. | Private cars with local drivers in Da Nang, Hoi An, Hue, Quang Tri and Quang Binh. |
| Nút gọi điện của USR-HOME01.15 | Gọi điện | Call |
| Alt USR-HOME01.12 | Không có: ảnh giữ chỗ chỉ để trang trí, `aria-hidden` | Không có, như bản vi |
| Alt ảnh chia sẻ (`og:image:alt`) | Lantern Drivers: thuê xe riêng có tài xế khắp miền Trung | Lantern Drivers: private car with driver across Central Vietnam |

- **Ghi chú về chuỗi:**
  - Tên các app chat (WhatsApp, KakaoTalk, LINE, Zalo, Messenger) là tên riêng, giữ nguyên ở mọi ngôn ngữ.
  - "Lantern Drivers" trong alt của ảnh chia sẻ là tên thương hiệu từ cấu hình.
  - Đoạn mở đầu của bản en thêm "in a 4- or 7-seat car" vào câu của `design.md`, để trang nói rõ loại xe, một từ khóa phụ.
- **Outline:**
  - Trang có một H1, là USR-HOME01.10. H1 chứa primary của từng bản, với chữ "khắp" trước "miền Trung" ở bản vi và "across" thay "in" ở bản en, cho tự nhiên; title giữ primary nguyên cụm.
  - Đoạn mở đầu ngay dưới H1 nói ba loại chuyến, loại xe và giá theo xe: từ khóa nằm trong 100 chữ đầu.
  - Footer nhắc lại vùng phục vụ.
  - Ở Epic này trang không có H2: các section của trang chủ được thiết kế sau buổi brainstorm của F02, và seo viết H2 cùng chuỗi của chúng ở Epic đó.
- **Information gain:** ở Epic này chưa có, vì trang chỉ có hero và footer. Khi có trang chủ đầy đủ (F02) và các trang tuyến, Lantern Drivers có những thứ các trang đứng đầu không có:
  - nhà xe tự vận hành, nói rõ ai lái, với tài xế thật (F06);
  - đặt xe qua app chat của từng thị trường: KakaoTalk, LINE, WeChat;
  - nội dung viết cho từng ngôn ngữ, không chỉ là bản dịch của trang sản phẩm;
  - đánh giá Google thật lấy tự động (F07).
- **E-E-A-T:**
  - Ở Epic này: tên thương hiệu ở header và footer; kênh liên hệ thật, và kênh chưa có giá trị thì ẩn (AC31); không số giả nào.
  - Trước ngày ra mắt:
    - trang Giới thiệu nói ai vận hành dịch vụ, và Liên hệ có địa chỉ, số điện thoại trùng với hồ sơ Google Business (F09);
    - tài xế có ảnh và ngôn ngữ nói được (F06);
    - đánh giá Google thật (F07);
    - chính sách hủy và cách thanh toán (F09).
- **Internal links:** ở Epic này chỉ có:
  - wordmark → `/{locale}`;
  - sáu dòng của bộ chọn ngôn ngữ → `/en`, `/vi`, `/ko`, `/zh`, `/ja`, `/fr`, chữ link là tên của chính ngôn ngữ đó;
  - menu và footer chưa có link nào (AC6).

  Khi các trang vệ tinh có, trang chủ link tới chúng bằng chữ link khác nhau, như "Da Nang to Hoi An by private car" và "airport pickup in Da Nang"; seo viết chữ link ở SPEC của Epic đó.
- **Technical:**
  - JSON-LD: một `@graph` gồm Organization, WebSite và WebPage, theo mẫu dưới đây.
  - Canonical là chính nó; hreflang của 6 ngôn ngữ và `x-default` → `/en`; `lang` theo bảng ở mục chung; có trong sitemap; `index, follow` khi cờ lập chỉ mục bật, `noindex` khi cờ tắt (AC34).
  - Ảnh chia sẻ theo mục chung.

  Mẫu `@graph` của bản `/en`. `{origin}` là URL công khai của môi trường, đọc lúc chạy. Bản `/vi` chỉ khác ở WebPage: `@id` và `url` là `{origin}/vi`, `name` và `description` là title và meta description của bản vi, `inLanguage` là `vi`.

  ```json
  {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": "{origin}/#organization",
        "name": "Lantern Drivers",
        "url": "{origin}/",
        "telephone": "+84…"
      },
      {
        "@type": "WebSite",
        "@id": "{origin}/#website",
        "name": "Lantern Drivers",
        "url": "{origin}/",
        "inLanguage": ["en", "vi", "ko", "zh-Hans", "ja", "fr"],
        "publisher": { "@id": "{origin}/#organization" }
      },
      {
        "@type": "WebPage",
        "@id": "{origin}/en#webpage",
        "url": "{origin}/en",
        "name": "Private car with driver in Central Vietnam",
        "description": "Private car with driver in Central Vietnam: Da Nang, Hoi An, Hue. Airport transfers, Hai Van Pass, day trips, fixed price per car. Chat with us to book.",
        "inLanguage": "en",
        "isPartOf": { "@id": "{origin}/#website" },
        "about": { "@id": "{origin}/#organization" }
      }
    ]
  }
  ```

  - `name` của Organization và WebSite là tên thương hiệu từ cấu hình (AC30).
  - `telephone` chỉ có khi kênh gọi điện có giá trị trong cấu hình (AC31), dạng E.164.
  - WebSite có `url` là `{origin}/`, gốc của tên miền. Google chỉ nhận tên site ở cấp tên miền, và theo `/` chuyển tới `/en` để đọc graph.
  - Chưa có `logo`: wordmark là chữ, và `/icon.svg` của template không phải logo của Lantern Drivers. Thêm `logo` khi có ảnh logo thật, vuông, tối thiểu 112 px.
  - Chưa có `sameAs`: thêm link hồ sơ Google Business và mạng xã hội khi chúng có thật và trang hiện chúng.
  - Không bao giờ có `aggregateRating` hay `review` trên Organization: Google không hiện sao cho đánh giá mà doanh nghiệp tự đăng về chính mình, kể cả khi số là thật ở F07.
  - Khi F09 có địa chỉ thật, Organization có thể thành một loại LocalBusiness có địa chỉ. seo xét ở Epic đó.
- **Core Web Vitals:** LCP dưới 2,5 s, INP dưới 200 ms, CLS dưới 0,1. LCP của trang là H1 (NFR4), nên H1 phải nằm trong HTML từ server, không chờ JS hay font.
- **Cờ lập chỉ mục:** ở nội dung của Epic này (hero và footer), trang chủ mỏng. Khi bạn quyết bật cờ trên tên miền chính thức (Ask first), nên bật khi trang chủ đã có các section của F02 và đã có trang tuyến của F03.

### USR-ERR01 · Không tìm thấy trang (404) (`/{locale}/*`)

- **Intent:** không có: trang không được lập chỉ mục.
- **Technical:**
  - Mã HTTP 404 trong response thật, không chỉ trên trình duyệt (AC5, AC15).
    - Tài liệu của Next.js ghi: với Cache Components, `notFound()` chạy sau khi shell đã gửi thì response vẫn là 200, chỉ kèm thẻ `noindex`, và Google có thể coi đó là "soft 404".
    - Vì vậy URL có tiền tố không hỗ trợ (`/de`) và đường dẫn không có trang phải ra 404 trước khi stream bắt đầu, như kiểm ở Proxy. sa chốt cách làm trong plan.
  - Có `<meta name="robots" content="noindex">`.
  - Không canonical, không hreflang, không có trong sitemap, không có WebPage trong JSON-LD.
  - `lang` theo ngôn ngữ của URL; URL như `/de` dùng `en`.
  - Trang lỗi khi render hỏng (`error.tsx`, mã 500) cũng như vậy.
- **Internal links:** wordmark và nút "Back to home" → `/{locale}` (với `/de` là `/en`); footer như USR-HOME01.

| Text | vi | en |
|---|---|---|
| Title (phần `%s`) | Không tìm thấy trang | Page not found |
| Nhãn USR-ERR01.2 | Lỗi 404 | Error 404 |
| H1 USR-ERR01.3 | Không tìm thấy trang | Page not found |
| Mô tả USR-ERR01.4 | Trang bạn mở không tồn tại hoặc đã được chuyển đi. | The page you opened does not exist or has moved. |
| Nút USR-ERR01.5 | Về trang chủ | Back to home |
| Title của trang lỗi 500 | Đã có lỗi | Something went wrong |
| H1 của trang lỗi 500 | Đã có lỗi | Something went wrong |
| Mô tả của trang lỗi 500 | Vui lòng thử lại sau giây lát. | Please try again in a moment. |
| Nút của trang lỗi 500 | Thử lại | Try again |

Trang lỗi không cần meta description, vì không được lập chỉ mục. Các chuỗi này thay `NotFound` và `Error` của template ("404 — Page not found", và lời nhắc về backend demo).

### Từ khóa cho bản ko, zh, ja, fr

Người dịch dùng primary dưới đây trong title, H1 và meta description của trang chủ, thay cho việc dịch sát từng chữ của bản en. Mọi số lượt tìm là "chưa có số liệu".

- Kết quả tìm tiếng Hàn và tiếng Pháp đã xem ngày 2026-12-05: các trang đứng đầu viết "기사 포함 렌트카", "단독 차량" và "voiture privée avec chauffeur".
- Bản zh và ja chưa kiểm kết quả tìm. Người bản ngữ soát khi có điều kiện, như story Sáu ngôn ngữ.

| Ngôn ngữ | Primary | Secondary |
|---|---|---|
| ko | `베트남 중부 기사 포함 차량` | `다낭 기사 포함 렌트카`, `호이안 후에 단독 차량` |
| zh | `越南中部包车` | `岘港包车`, `会安 顺化 包车司机` |
| ja | `ベトナム中部 運転手付き専用車` | `ダナン 専用車 チャーター`, `ホイアン フエ 専用車` |
| fr | `voiture privée avec chauffeur au centre du Vietnam` | `chauffeur privé Da Nang`, `voiture avec chauffeur Hoi An Hué` |

Độ dài:
- Title và meta description của bản fr theo cùng giới hạn của bản en: title tối đa 60 ký tự, meta description 150 đến 160.
- Chữ Hàn, Trung, Nhật rộng gần gấp đôi chữ Latin, mà Google cắt theo bề rộng: title khoảng 30 ký tự và meta description khoảng 80 ký tự, kể cả tên thương hiệu.

### Công cụ tìm kiếm ngoài Google

Đánh giá theo quyết định của story Nền SEO. MVP vẫn tập trung Google; các việc dưới đây không cần code ngoài một thẻ meta.

| Công cụ | Thị trường | Đánh giá | Đề xuất |
|---|---|---|---|
| Naver | Hàn | Naver chiếm khoảng 63% lượt tìm ở Hàn năm 2025 theo InternetTrend, Google khoảng 30%. StatCounter, đo theo lượt dẫn tới site, lại cho Google đứng đầu. Khách Hàn lên kế hoạch du lịch nhiều trên Naver | Ngày ra mắt: đăng ký site ở Naver Search Advisor, xác minh bằng thẻ meta `naver-site-verification`, gửi sitemap. robots.txt đã cho bot Yeti của Naver crawl, vì không chặn bot nào. Viết bài trên Naver Blog là việc marketing, ngoài website |
| Baidu | Trung (đại lục) | Google bị chặn ở Trung Quốc đại lục. Theo các nguồn tư vấn, site đặt ngoài Trung Quốc vẫn có thể lên Baidu mà không cần giấy phép ICP, nhưng Baidu crawl chậm và hiếm, và trang tải chậm với khách ở đại lục | Ngoài MVP: không làm gì riêng; robots.txt vẫn cho Baiduspider crawl. Xét lại khi số lượt liên hệ từ khách Trung đủ lớn |
| Bing | Mọi thị trường | Khoảng 3% ở Hàn; kết quả của Bing còn dùng cho DuckDuckGo và một số trợ lý AI | Ngày ra mắt: thêm site vào Bing Webmaster Tools bằng cách nhập từ Google Search Console, không cần code |
| Yahoo! Japan | Nhật | Dùng kết quả của Google, theo hiểu biết chung (chưa kiểm lại) | Không làm gì riêng: SEO cho Google áp cho cả Yahoo! Japan |

Quyết định (bạn đồng ý ngày 2026-12-05, Q32): mã xác minh Naver là một biến môi trường của web, đọc lúc chạy (NFR15), chỉ đặt trên Production vào ngày ra mắt. Khi biến không có giá trị, web không in thẻ `naver-site-verification`. sa đặt tên biến trong plan và đánh dấu item cần nó; bạn khai tên biến trong `deploy.yaml` như các biến mới khác.

Google Search Console xác minh tên miền bằng bản ghi DNS, không cần code. Bing nhập site từ Search Console, nên hai công cụ đó không cần biến nào. Hồ sơ Google Business, dạng doanh nghiệp có vùng phục vụ, quyết định vị trí trên Google Maps cho các từ khóa như `Da Nang airport transfer`. Hồ sơ đó cần trước F07, và tên, số điện thoại trên hồ sơ phải trùng với cấu hình thương hiệu.

### Dữ liệu nhập ngoài code

Ở Epic này chỉ có cấu hình thương hiệu, đổi bằng migration hay seed. Hướng dẫn cho người nhập, để đưa vào hướng dẫn dùng:

- **Tên thương hiệu:** nên dài tối đa 15 ký tự (giới hạn kỹ thuật là 60, NFR11). Tên đứng cuối mọi title, nên tên dài hơn làm Google cắt title, dù từ khóa đứng đầu vẫn còn.
- **Tên, số điện thoại:** viết giống hệt nhau ở cấu hình, hồ sơ Google Business và mọi nơi khác có tên doanh nghiệp.

### Kiểm

Thêm vào E2E của AC32 đến AC35, đọc trên HTML của response, không đọc DOM sau khi hydrate:

1. `/en` có title "Private car with driver in Central Vietnam · Lantern Drivers"; `/vi` có "Thuê xe riêng có tài xế ở miền Trung · Lantern Drivers"; meta description đúng nguyên văn bảng trên.
2. Mỗi trang chủ có đúng một `h1`, với chữ của bảng trên.
3. `/zh` có `<html lang="zh-Hans">`, và mọi trang chủ có `hreflang="zh-Hans"` trỏ `/zh`. `og:locale` theo bảng của mục chung.
4. `/` trả 308 tới `/en`, giữ query.
5. Mỗi trang chủ có đúng một `application/ld+json`, có `@graph` với Organization, WebSite và WebPage. Mọi `@id` được trỏ tới đều có trong graph. `inLanguage` của WebPage bằng `lang` của trang. Graph không có `aggregateRating`, và không có `logo` trỏ `/icon.svg`.
6. `og:image` trả ảnh PNG 1200 × 630 ở cả 6 ngôn ngữ, ảnh không có chữ kỹ thuật của template, và có `og:image:alt`.
7. `/en/khong-co` và `/de` trả mã 404 trong response, có `noindex`, không có canonical hay hreflang.
8. `sitemap.xml` có đúng 6 URL trang chủ, không có `/about` hay `/products`.

## Open Questions

Không còn câu hỏi mở. Ngày 2026-12-05 bạn đồng ý mọi đề xuất của Q1–Q27; với tên miền, bạn thêm là chưa mua và dùng tạm tên `lanterndrivers`, một Task đổi tên khi chốt thương hiệu; với kênh liên hệ, bạn chưa có số và ID thật. Các quyết định đã ghi vào story liên quan và vào product.md.

Cùng ngày bạn đồng ý cả bốn đề xuất của sa, Q28–Q31: cách nhận ra máy yếu ở NFR8 và story Kính Liquid Glass; biến môi trường mới do bạn khai trong `deploy.yaml` ở NFR15; Consent Mode v2 cho khách EU ở NFR21 và story Đo lượt liên hệ; mức sao lưu ở NFR23.

Cùng ngày bạn đồng ý mọi đề xuất của các câu hỏi trong `design.md`. Theo câu trả lời cho Q2, Q3, Q4 và Q9 của `design.md`, AC2, AC3, AC8 và AC10 đã sửa cho khớp thiết kế, giữ nguyên số, và quyết định của story Khung site của web và Khung của admin ghi thêm các điểm đó.

Cùng ngày bạn đồng ý cả hai đề xuất của seo, Q32 và Q33: mã xác minh Naver là biến môi trường của web, ở mục "Công cụ tìm kiếm ngoài Google" của mục SEO; robots.txt không chặn bot nào, kể cả bot AI, ở mục "Chung cho mọi trang của web".

Cùng ngày, ở plan, bạn chọn đặt version của api trong URL, `/api/v1/` (ADR-0006). Story Khung của admin ghi thêm quyết định về đường dẫn của đăng nhập và tài khoản; NFR10 và NFR14 ghi theo ADR-0006. Không AC nào đổi.

Ngày 2026-12-06, ở plan, bạn bỏ gói `@fontsource-variable/zalando-sans`: admin tự host ba file woff2 của Zalando Sans trong `src/`, kèm `OFL.txt`. Dòng "Font của admin" của Tech Stack ghi theo. Không AC hay NFR nào đổi.

Cùng ngày, ở PR của Task design system của web (PCAR-9), bạn chọn để chữ Hàn, Nhật, Trung dùng font của máy, không tải font Noto nào: next/font đưa CSS của mọi font vào mọi trang nạp module khai font, và nạp riêng font Noto ở trang của ngôn ngữ đó thì `/ja` chặn render thêm khoảng 30 KB CSS, rủi ro cho FCP ≤ 0,9 s của AC39. AC16 (giữ số), dòng thứ hai của NFR4, lý do chọn `/ja` làm trang đo của story CI chặn ngưỡng, và dòng "Font của web" của Tech Stack ghi theo. Ảnh chia sẻ vẫn dùng font Noto ở server, như mục SEO.

Ngày 2026-12-07, ở PR của Task check Lighthouse và độ mượt trong CI (PCAR-34, PR #47), sau lần chạy đầu trên runner `ubuntu-latest` (comment 10925 và 10926 trên PCAR-34), bạn nới ba ngưỡng của AC39 và giữ check chặn thật: mobile Performance ≥ 95 thay cho ≥ 99, TBT ≤ 300 ms thay cho ≤ 80 ms; desktop FCP ≤ 0,3 s thay cho ≤ 0,2 s. Các ngưỡng khác của AC39 giữ nguyên. Lý do: sau PCAR-47 và PCAR-48, mobile `/en` có Performance 99, TBT 121 ms, mobile `/ja` Performance 96, TBT 224 ms, desktop FCP 232–241 ms; các ngưỡng cũ chặt hơn mức Lighthouse cho điểm gần tối đa, TBT dao động 101–224 ms trên CI (93–399 ms ở máy) nên ngưỡng 80 ms làm check đỏ ngẫu nhiên, và đạt chúng phải đổi ADR-0002 hay bỏ React ở client. Cùng lúc, AC40 sửa cho khớp code đã merge của PCAR-33 (bạn chọn trên PR #43): mobile cuộn bằng bánh xe chuột, không còn cuộn chạm, vì cử chỉ chạm tổng hợp không cuộn được trang trên Chrome cho Windows. AC39 và AC40 giữ số; câu về cách cuộn của NFR2 và quyết định đầu của story CI chặn ngưỡng tốc độ và độ mượt ghi theo.

Cùng ngày, trên PR #47 (comment 10933 trên PCAR-34), check độ mượt đỏ 3 trong 6 lần CI dù không trang nào đổi: lần nào cũng chỉ 1 trong 38 khung hình mobile trễ (97,4% đúng hạn), khoảng cách dài nhất giữa hai khung hình 42–50 ms, trên runner `ubuntu-latest` không có GPU. Bạn chọn đổi quy tắc, thay cho chạy lại tay khi đỏ hay đổi runner: mỗi lần đo cần ít nhất 95% khung hình đúng hạn 16,7 ms, thay cho 100%; quy tắc khựng trên 100 ms và giật trên 50 ms giữ nguyên; vẫn đo 3 lần và lần nào cũng phải đạt; check vẫn chặn. Với 38 khung hình, như trang đo ở mobile hiện giờ, một lần đo đạt khi có 1 khung hình trễ (97,4%) và trượt khi có 2 (94,7%). AC40 giữ số; câu về quy tắc đạt của NFR2 và quyết định đầu của story CI chặn ngưỡng tốc độ và độ mượt ghi theo.

Cùng ngày, trên PR #47 (comment 10937 trên PCAR-34), check Lighthouse đỏ ở CI của 1e7a385 dù không trang nào đổi từ 3609fa2: ba lần mobile `/ja` cho Performance 91, 97 và 99, và `aggregationMethod: 'median-run'` chọn lần 91 (TBT 370 ms, Speed Index 1,57 s), vì Lighthouse CI chọn lần trung vị theo FCP và TTI, không theo điểm. Bạn chọn so trung vị của từng điểm, từng chỉ số qua 3 lần chạy (`aggregationMethod: 'median'`), thay cho một lần chạy trung vị. Vẫn 3 lần mỗi trang, mỗi preset; ngưỡng của AC39 giữ nguyên; các audit đang so ở cả 3 lần (`'pessimistic'`: Accessibility, Crawling & Indexing, Content best practices) giữ nguyên; check vẫn chặn. Với 3 lần, một chỉ số đạt khi ít nhất 2 trong 3 lần đạt. AC39 giữ số và giữ chữ; NFR1, câu về cách đo của story CI chặn ngưỡng tốc độ và độ mượt, và dòng "Đo Lighthouse" của Tech Stack ghi theo.

Ngày 2026-12-08, trên PR #51 của Story Kính Liquid Glass của web (PCAR-42), check Lighthouse đỏ ở run 48041316152 của 7937c00: ba lần mobile `/en` cho Performance 85, 94 và 99, trung vị 94, dưới ngưỡng 95, trong khi mọi chỉ số con đều đạt. Bạn chạy lại job đó trên cùng commit và nó xanh; fe-dev đo ở máy thấy develop cũng có lần 94. Bạn hạ ngưỡng Performance mobile của AC39 từ ≥ 95 xuống ≥ 90: điểm là tổng có trọng số của các chỉ số con, mà chỉ số con nào cũng đã có ngưỡng riêng, và trên runner `ubuntu-latest` điểm dao động quanh 95 dù trang không đổi. Mọi ngưỡng khác của AC39 giữ nguyên: mobile FCP ≤ 0,9 s, LCP ≤ 2,0 s, TBT ≤ 300 ms, CLS 0, Speed Index ≤ 1,1 s, Accessibility, Best Practices và SEO 100; desktop không đổi. Vẫn so trung vị của từng chỉ số qua 3 lần chạy (NFR1); check vẫn chặn. AC39 giữ số; quyết định đầu của story CI chặn ngưỡng tốc độ và độ mượt ghi theo. PCAR-34 đã Done nên thay đổi ghi ở comment 10964 trên PCAR-8.
