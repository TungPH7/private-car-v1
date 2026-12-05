# Spec: Lantern Drivers: yêu cầu kinh doanh, phạm vi MVP và nền móng dự án

> **Epic:** PCAR-8 · **Jira:** https://phunghuutung12b4.atlassian.net/browse/PCAR-8 · **Status:** Draft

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
- Gỡ khỏi admin các trang mẫu của template: trang sản phẩm mẫu, `/about`, `/profile` và trang chủ mẫu. `/` của admin chuyển tới Theme dịp lễ (`/settings/holiday-theme`) (Q9 của `design.md`). Ở api giữ nguyên các feature mẫu (catalog, order, payment, coupon…) và phần đăng nhập admin; sa đưa việc gỡ feature mẫu, có migration xóa bảng, vào lộ trình.
- Đăng nhập admin giữ cả hai lớp: basic auth của VPS phía trước, và đăng nhập bằng token của api (PCAR-4). API đổi theme cần token của admin (AC26). Dòng "Đăng nhập qua VPS" ở khối tài khoản của ADM-SET01 không đúng với cách này: ux sửa dòng chữ đó trong `design.md`.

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
- AC16: Given trang `/ko`, `/zh` hoặc `/ja`, When render, Then chữ dùng font CJK của design system web (Noto Sans KR, SC, JP) và không ký tự nào hiện thành ô vuông; trang `/en`, `/vi`, `/fr` dùng Zalando Sans.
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
- Máy bật giảm độ trong suốt hay giảm chuyển động thì dùng nền đặc; sa đề xuất cách nhận ra máy yếu để máy yếu cũng dùng nền đặc.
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
- Hộp hỏi đồng ý cookie nằm ngoài phạm vi, theo quyết định ở intake. Google có chính sách riêng về đồng ý của người dùng EU khi chạy Google Ads cho khách ở EU, như khách Pháp: sa xem lại điểm này trước khi đặt mã thật của Google Ads trên Production.

Tiêu chí:

- AC36: Given web có mã GA4 và Google Ads của môi trường, When khách bấm một kênh liên hệ ở bất kỳ vị trí nào (header, menu mobile, footer), Then web gửi một sự kiện `generate_lead` có `lead_source` là kênh (`whatsapp`, `zalo`, `messenger`, `kakaotalk`, `line`, `wechat`, `phone`) và `lead_location` là vị trí bấm, và kênh vẫn mở ngay, không chờ sự kiện gửi xong.
- AC37: Given môi trường không có mã GA4 và Google Ads, như máy dev và lúc chạy test, When mở trang và bấm kênh liên hệ, Then web không tải script nào của Google và không gửi sự kiện nào.
- AC38: Given web có mã GA4 và Google Ads, When trang tải, Then không có request nào tới Google trước sự kiện `load` của trang, và ngưỡng ở AC39 vẫn đạt.

### Story: CI chặn ngưỡng tốc độ và độ mượt

Là chủ dịch vụ, tôi muốn CI chặn mọi thay đổi làm trang tụt dưới ngưỡng Lighthouse và độ mượt để tốc độ không bị đánh đổi.

Quyết định:

- Ngưỡng lấy từ số liệu đã chép ở Constraints của Epic, vì ảnh trong `misc/` chưa commit nên agent có thể không đọc được. Ảnh tham khảo `misc/lp` đưa vào Claude Design.
- Accessibility chặn 100 ở cả mobile và desktop, dù ảnh ghi desktop 96: cùng một HTML, và design system nhắm tương phản đủ chuẩn.
- Trang đo là trang chủ `/en` và `/ja` (tiếng Nhật có font CJK nặng nhất), ở mobile và desktop. Mỗi Epic sau thêm trang đích chính của nó vào danh sách.
- sa chốt cách đo trong plan, vì điểm Lighthouse dao động giữa các lần chạy: như trung vị của 3 lần chạy; độ mượt đo bằng trace của Chrome qua Playwright.

Tiêu chí:

- AC39: Given một PR, When CI đo Lighthouse các trang đo, Then check fail và nêu chỉ số tụt khi một chỉ số dưới ngưỡng: mobile (Moto G Power, 4G chậm) Performance ≥ 99, Accessibility 100, Best Practices 100, SEO 100, FCP ≤ 0,9 s, LCP ≤ 2,0 s, TBT ≤ 80 ms, CLS 0, Speed Index ≤ 1,1 s; desktop Performance 100, Accessibility 100, Best Practices 100, SEO 100, FCP ≤ 0,2 s, LCP ≤ 0,5 s, TBT ≤ 10 ms, CLS ≤ 0,001, Speed Index ≤ 0,4 s; và mọi audit Crawling & Indexing (6/6) và Content best practices (4/4) đều đạt. PR có check fail thì không merge được.
- AC40: Given một PR, When CI đo độ mượt khi cuộn các trang đo trên Chrome thật, 3 lần (mobile: cuộn chạm, CPU chậm 4 lần, 4G, 390×844; desktop: cuộn chuột, Wi-Fi, 1440×900), Then check fail khi chưa đủ 100% khung hình đúng hạn 16,7 ms, hoặc có một lần khựng trên 100 ms hay giật trên 50 ms.
- AC41: Given các trang đo đạt mọi ngưỡng, When CI chạy, Then hai check xanh, và báo cáo Lighthouse cùng trace độ mượt được giữ làm artifact của lần chạy.

## Tech Stack

Giữ nền ba app như README và các `package.json`, `pom.xml`: web Next.js 16.4 (next-intl 4.13, next-themes 0.4), admin React 19.2 + Vite 8 (i18next 26), api Spring Boot 4 + Java 21 + Postgres. Epic này chỉ bàn phần thêm vào: GSAP và ScrollTrigger, Three.js và WebGL, thư viện style, thư viện UI component không xung đột với hai design system, và công cụ đo Lighthouse và độ mượt trong CI. sa chốt lựa chọn, phiên bản và lý do ở đây, trong Technology Stack của `system-design.md` và ADR; mỗi thư viện vào New Libraries của plan, và chỉ được cài ở item dùng nó: GSAP và Three.js chờ Epic trang chủ.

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

## Open Questions

Không còn câu hỏi mở. Ngày 2026-12-05 bạn đồng ý mọi đề xuất của Q1–Q27; với tên miền, bạn thêm là chưa mua và dùng tạm tên `lanterndrivers`, một Task đổi tên khi chốt thương hiệu; với kênh liên hệ, bạn chưa có số và ID thật. Các quyết định đã ghi vào story liên quan và vào product.md.

Cùng ngày bạn đồng ý mọi đề xuất của các câu hỏi trong `design.md`. Theo câu trả lời cho Q2, Q3, Q4 và Q9 của `design.md`, AC2, AC3, AC8 và AC10 đã sửa cho khớp thiết kế, giữ nguyên số, và quyết định của story Khung site của web và Khung của admin ghi thêm các điểm đó.
