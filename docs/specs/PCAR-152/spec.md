# Spec: Trang thông tin và kênh liên hệ

> **Epic:** PCAR-152 · **Jira:** https://phunghuutung12b4.atlassian.net/browse/PCAR-152 · **Status:** Draft

## Objective

Web đã có trang tuyến, trang tour và trang thuê theo giờ, nhưng khách chưa đọc được dịch vụ là ai, đặt xe thế nào và hủy ra sao. Admin cũng chưa có chỗ sửa tên thương hiệu và các kênh liên hệ, nên chưa nhập được số WhatsApp thật khi lên Production. Epic này làm tính năng F09, phần còn lại của F05 và hai mục Cài đặt của F10 trong [product.md](../PCAR-8/product.md). Đây là Epic đầu tiên của đợt ra mắt MVP.

Người dùng:

- **Khách du lịch nước ngoài**, phần lớn dùng điện thoại: đọc cách đặt, chính sách hủy và FAQ trước khi tin dịch vụ, rồi nhắn qua app chat quen dùng.
- **Bạn, chủ nhà xe:** sửa nội dung trang, FAQ, tên thương hiệu, kênh liên hệ, mã QR WeChat và tin nhắn mở đầu trên admin.

Thành công là khi:

- khách mở được 7 trang ở 6 ngôn ngữ (en, vi, ko, zh, ja, fr), có SEO: About, Contact, How booking works, FAQ, Cancellation policy, Privacy policy, Terms;
- trang nào của web cũng có chỗ bấm để chọn app chat, kể cả WeChat qua mã QR, với tin nhắn mở đầu ở ngôn ngữ của trang;
- bạn sửa được các nội dung và kênh đó trên admin, và web đổi theo trong 30 giây, không cần deploy.

Tài liệu của Epic:

1. **Duyệt ở cổng ①:** SPEC này, có mục Non-functional requirements do sa viết dưới Objective và mục SEO do seo viết; và `design.md` do ux viết cạnh file này, từ 23 artboard của Epic trong design inbox.
2. **Duyệt ở cổng ②:** `plan.md` của sa, với khoảng 6–10 item. Mức heavy hay effort xhigh chỉ cho việc mà sai thì mất tiền, lộ bảo mật hay hỏng dữ liệu đang có, như phần tải lên mã QR.

### Phạm vi

**Trong Epic này:** mục Scope "In" của Epic, theo các màn hình sau.

| Màn hình | Tên |
|---|---|
| USR-INFO01 | Giới thiệu (About us) |
| USR-INFO02 | Liên hệ (Contact) |
| USR-INFO03 | Cách đặt xe (How booking works) |
| USR-INFO04 | FAQ |
| USR-INFO05 | Trang chính sách: một mẫu cho Cancellation policy, Privacy policy và Terms |
| USR-BOOK01 | Nút liên hệ nổi và bảng chọn app |
| ADM-INFO01 | Trang thông tin: danh sách 5 trang |
| ADM-INFO02 | Sửa một trang |
| ADM-INFO03 | Câu hỏi thường gặp: danh sách và hộp thoại sửa |
| ADM-SET03 | Cài đặt → Kênh liên hệ |
| ADM-SET04 | Cài đặt → Thương hiệu |

**Ngoài Epic này:** mục Scope "Out" của Epic, và các phần cắt bớt ghi ở mục "Để sau MVP" của [product.md](../PCAR-8/product.md), mỗi phần có lý do và điều kiện để làm.

### Quyết định chung

Ngày 2026-12-26 bạn giao làm theo đề xuất, và main session chốt Q1–Q13 theo đó, với một điều chỉnh vì bảo mật ở Q10. Mã câu hỏi ghi cạnh quyết định của nó.

- **Bản vẽ là chuẩn về bố cục, SPEC là chuẩn về nội dung và hành vi.** Chữ trong artboard là chữ mẫu; phần cam trong ngoặc vuông thay bằng các điều kiện ở mục Dữ liệu (Q1). Các chỗ SPEC khác bản vẽ nằm ở bảng "Chỗ khác bản vẽ" bên dưới.
- **Dùng lại nền đang có,** không thêm hạ tầng: bảng `app.site_settings`, `contact-links.ts`, API ảnh và S3 của PCAR-52, bảng bản dịch theo ADR-0005, `LanguageTabs` và mẫu form của admin, và cách làm mới web sau mỗi lần lưu.
- **Chữ cố định và chữ sửa được:**
  - Chữ giao diện nằm trong file ngôn ngữ của web, do seo và ux viết: tên trang ở footer và breadcrumb, H1 và câu dẫn của Contact và FAQ, tên nhóm FAQ, chữ của bảng chọn app và của dải kêu gọi.
  - Mọi điều kiện kinh doanh nằm ở nội dung bạn sửa trên admin: số giờ hủy, phí, số phút chờ, cách trả tiền. Chữ giao diện không hứa con số nào, kể cả thời gian trả lời tin.
- **Nội dung 5 trang và câu trả lời FAQ là Markdown rút gọn:** tiêu đề `##` và `###`, chữ đậm, danh sách, trích dẫn `>`, và link. HTML gõ vào thì hiện như chữ thường. Link chỉ nhận đường dẫn trong web như `/contact` (web tự thêm ngôn ngữ của trang), `https://…` và `mailto:…`.
- **`{brand}` trong nội dung** được thay bằng tên thương hiệu đang dùng: ở H1, mô tả cho Google, nội dung trang, câu hỏi, câu trả lời và tin nhắn mở đầu. Nhờ vậy khi bạn chốt thương hiệu thì chỉ sửa một ô, không sửa lại 30 bản nội dung.
- **Kênh hiện trên web** khi kênh đang bật và có giá trị đúng định dạng. Kênh không hiện thì không có ở đâu trên web.
- **Ngôn ngữ chưa có nội dung** (Q8): trang hiện bản tiếng Anh và có `noindex`. Riêng FAQ ẩn câu chưa dịch ở ngôn ngữ đó, và chỉ khi không còn câu nào mới hiện các câu tiếng Anh. Vì vậy admin không cho để trống bản tiếng Anh của trang hay của câu hỏi.
- **Loại tài khoản** (Q5): Kênh KakaoTalk, LINE Official Account và trang Facebook. LINE và Messenger chỉ nhận tin soạn sẵn với loại này. Bạn tạo các tài khoản này trước ngày ra mắt.
- **Đường dẫn của 7 trang** (Q12): seo chốt ở mục SEO trước cổng ①, giữ nguyên ở 6 ngôn ngữ như `/day-trips`. Mẫu trong bản vẽ: `/about`, `/contact`, `/how-booking-works`, `/faq`, `/cancellation-policy`, `/privacy-policy`, `/terms`.
- **Khi api lỗi,** các trang mới giữ dữ liệu cuối cùng web lấy được, như AC25 của PCAR-8.
- **Bản dịch:** AI dịch ko, zh, ja, fr từ bản en. Bạn xem các bản này trên Development, và sửa nội dung trang ngay trên admin; không PR nào chờ duyệt bản dịch.

**Việc để sa chốt trong plan:**

- cách đọc Markdown trên web mà không thêm JS cho khách;
- đo trang Contact với khung Google Maps. Nếu không đạt thì dùng OpenStreetMap (Q10), và plan ghi host được nhận thay cho luật ở story Kênh liên hệ trên admin;
- mẫu link của từng app: tài liệu của LINE và Meta xác nhận link có tin soạn sẵn cho LINE Official Account và cho trang Facebook; chưa kiểm được mẫu của KakaoTalk;
- số Zalo trong link: code dùng số có mã nước (`84…`), còn hue-car-tours ghi rằng Zalo chỉ nhận số bắt đầu bằng 0. Cần thử với một số thật;
- thứ tự với PCAR-153, Task chặn mọi đường dẫn api không khai báo: API mới phải được khai báo ở đó.

**Việc để seo chốt trong mục SEO:** đường dẫn của 7 trang (Q12); menu chính có thêm mục nào không; dữ liệu cấu trúc cho FAQ có đáng làm không; và title của 5 trang nội dung, vì form admin chỉ có H1 và mô tả cho Google.

### Chỗ khác bản vẽ

ux đưa các chỗ này vào `design.md`.

| Bản vẽ | SPEC | Vì sao |
|---|---|---|
| ADM-SET03: "Thử mở" ở cả WeChat | WeChat không có "Thử mở" | WeChat không có link mở chat |
| ADM-SET03: mã QR là ảnh vuông, tối đa 2 MB | Luật ảnh của PCAR-52: JPEG hay PNG, tối đa 10 MB, không đòi vuông. Web hiện cả ảnh, không cắt | Ảnh mà WeChat lưu ra là ảnh dọc, có tên và ảnh đại diện; dùng lại API ảnh |
| ADM-SET03: gợi ý "ID tìm kiếm của tài khoản KakaoTalk" | ID của Kênh KakaoTalk (Q5) | ID cá nhân không có link mở chat |
| ADM-SET03: dán link "Chia sẻ" của Google Maps | Dán link nhúng, hay cả mã "Nhúng bản đồ" của Google Maps; form chỉ giữ link (Q10) | Link rút gọn không nhúng được, và mã HTML dán vào không được lưu |
| ADM-SET03: "Trang tuyến và tour thêm tên tuyến, ngày và số khách vào sau" | Chỉ thêm tên tuyến hay tên tour | Nút liên hệ không hỏi ngày và số khách; ba form nhắn WhatsApp đã có giữ tin riêng của chúng |
| ADM-SET04: email hiện trong trang Privacy policy | Email chỉ hiện ở trang Contact; Privacy có link tới Contact | Đổi email thì không phải sửa trang Privacy |
| ADM-INFO03: kéo để đổi thứ tự | Nút Lên và Xuống (Q11) | Như danh sách tuyến và tour |
| USR-BOOK01: "Your message opens ready in English" | Câu chỉ hứa tin soạn sẵn cho app làm được | Zalo, KakaoTalk và WeChat không nhận tin soạn sẵn |
| USR-INFO02: "Most messages get an answer within the hour" | Không hứa thời gian | Quyết định "Chữ cố định và chữ sửa được" |
| Ghi chú: trang thuê theo giờ có thanh liên hệ cố định | Trang đó không có thanh, nên có nút nổi | Code hiện nay chỉ có thanh ở trang tuyến và trang tour |

### Chỗ thay SPEC cũ

Khi SPEC này khác SPEC cũ, SPEC này thắng. E2E cũ của các chỗ này được sửa trong item làm thay đổi đó.

| Chỗ cũ | Trước | Từ Epic này |
|---|---|---|
| PCAR-8: AC3, AC4 | "Chat with us" mở WhatsApp, và ẩn khi WhatsApp trống | Mở bảng chọn app, và ẩn khi không kênh nào hiện (AC12, Q6) |
| PCAR-8: AC5 | `/en/about` trả 404 | Trả trang About, nếu seo chọn đường dẫn này (Q12) |
| PCAR-8: AC6, AC31 | Footer chưa có link các trang trợ giúp; kênh ẩn khi không có giá trị | Footer có các link đó (AC4); kênh ẩn khi không có giá trị hay đang tắt |
| PCAR-52: "Nút liên hệ đã có" | Mở app không có tin soạn sẵn | Mở với tin nhắn mở đầu, với app làm được (AC14) |
| PCAR-52: Q11 | Epic này thay thanh liên hệ cố định bằng nút nổi chung | Giữ thanh ở trang tuyến và trang tour, ẩn nút nổi ở đó (AC16, Q7) |

### Story: Trang chính sách và điều khoản

Là khách, tôi muốn đọc chính sách hủy, quyền riêng tư và điều khoản ở ngôn ngữ của mình, để biết trước điều kiện. Màn hình: USR-INFO05, footer của mọi trang.

Quyết định:

- **"Last updated"** là ngày bạn lưu trang đó lần cuối, ở bất kỳ ngôn ngữ nào, theo giờ Việt Nam.
- **Trang Privacy phải nói rõ:**
  - web dùng GA4 và Google Ads để đo lượt xem và lượt bấm kênh liên hệ;
  - khách ở EEA, Anh và Thụy Sĩ mặc định không bị đặt cookie đo lường (quyết định dưới đây);
  - bản đồ của Google ở trang Contact, và cookie mà nó đặt nếu có;
  - web không có tài khoản hay form gửi dữ liệu; tin nhắn của khách nằm ở app chat khách chọn.
- **Đo khách châu Âu** (Q13) giữ như PCAR-8 đã làm: khách ở EEA, Anh và Thụy Sĩ mặc định "denied", web không có hộp hỏi cookie, nên số lượt liên hệ của họ trên GA4 là số ước lượng. Đây là lần xác nhận lại mà SPEC của PCAR-8 hẹn, ở story Đo lượt liên hệ.

Tiêu chí:

- AC1: Given trang Cancellation policy có ba mục `##` ở ngôn ngữ trang, When mở ở 1440 px, Then thấy breadcrumb, một H1, "Last updated" viết theo quy ước của ngôn ngữ trang, nút chuyển giữa 3 trang chính sách có đánh dấu trang đang xem, mục lục "On this page" có ba mục đó theo thứ tự, nội dung, và link tới Contact. When bấm một dòng của mục lục, Then trang tới đúng mục đó. When mở ở 390 px, Then không có mục lục, và trang không cuộn ngang.
- AC2: Given nội dung có `##`, `###`, chữ đậm, danh sách, trích dẫn, link `/contact`, thẻ `<script>`, và link bắt đầu bằng `javascript:`, When mở bản `/ko`, Then các phần Markdown hiện đúng loại; link Contact mở bản `/ko` của trang Contact; thẻ `<script>` hiện như chữ và không chạy; `javascript:` không thành link. Nội dung có trong HTML của server khi tắt JS.
- AC3: Given bản nháp của Epic (mục Dữ liệu), When đọc trang Privacy ở mỗi ngôn ngữ, Then trang nói đủ bốn điều của quyết định trên, và có link tới Contact.
- AC4: Given bất kỳ trang nào của web, When xem footer, Then có cột "Help" với About us, How booking works, FAQ, Cancellation policy, Contact, và dòng cuối có Privacy policy, Terms, chữ theo ngôn ngữ trang; mọi link trả 200.
- AC5: Given một trong 5 trang nội dung chưa có bản `ja`, When mở nó ở `/ja`, Then trang trả 200, hiện nội dung tiếng Anh có `lang="en"` trong khung giao diện tiếng Nhật, có `noindex`, và không có trong sitemap hay hreflang. When bạn lưu bản `ja` trên admin, Then trong 30 giây trang hiện bản `ja`, bỏ `noindex` theo cờ lập chỉ mục, và có trong sitemap và hreflang.

### Story: Giới thiệu và Cách đặt xe

Là khách, tôi muốn biết dịch vụ là ai và đặt xe thế nào, để tin mà đặt. Màn hình: USR-INFO01, USR-INFO03.

Quyết định (Q3):

- **Cả hai trang:** đoạn chữ trước tiêu đề `##` đầu tiên là câu dẫn dưới H1.
- **Giới thiệu:** các mục `##` của bạn, như "Our story", nằm giữa dải 4 điểm mạnh và khối "Where we drive". Dải 4 điểm mạnh, khối "Where we drive" với 5 nơi và dải kêu gọi là chữ cố định trong file ngôn ngữ của web. Trang có một ảnh thật, tải lên ở form của riêng trang này bằng ô ảnh của tuyến (Q4); chưa có ảnh thì web hiện dải màu.
- **Cách đặt xe:** mục `##` đầu tiên là dải các bước, mỗi `###` trong đó là một bước. Mỗi mục `##` sau là một thẻ, mỗi `###` trong đó là một dòng của thẻ. Nhờ vậy bạn sửa được mọi chữ của trang trong một ô Markdown. Vì dòng thêm bớt được, ux chọn icon không phụ thuộc vị trí của dòng.

Tiêu chí:

- AC6: Given trang Giới thiệu có câu dẫn, một mục `##` có trích dẫn, và một ảnh, When mở, Then thứ tự là: breadcrumb, H1, câu dẫn và ảnh; 4 điểm mạnh; mục của bạn; "Where we drive" với 5 nơi, mỗi nơi link tới danh sách tuyến; dải kêu gọi có các kênh đang hiện. Ảnh có tỉ lệ 4:5 bên phải từ 900 px, và 4:3 dưới chữ khi hẹp hơn. Given chưa có ảnh, Then chỗ đó là dải màu `ld-photo`, không có ảnh vỡ.
- AC7: Given trang Cách đặt xe có một mục `##` với ba `###`, rồi hai mục `##` với bốn `###` mỗi mục, When mở, Then thấy ba bước đánh số 1 tới 3, rồi hai thẻ có bốn dòng mỗi thẻ, rồi dải kêu gọi. Given một mục `##` không có `###` nào, Then chữ của mục đó hiện như đoạn văn thường, không chữ nào bị mất.

### Story: FAQ

Là khách, tôi muốn đọc câu hỏi thường gặp, để không phải hỏi lại. Màn hình: USR-INFO04.

Quyết định:

- Bốn nhóm cố định, theo thứ tự: Booking, Prices and payment, Airport pickup, Cancellation and changes.
- Một câu hỏi hiện ở một ngôn ngữ khi câu đang bật và có cả câu hỏi lẫn câu trả lời ở ngôn ngữ đó.

Tiêu chí:

- AC8: Given có câu hỏi hiện ở ngôn ngữ trang, When mở FAQ, Then các nhóm theo thứ tự trên, câu trong nhóm theo thứ tự của admin, và câu đầu trang mở sẵn. Bấm chip thì tới đúng nhóm. Nhóm không có câu nào hiện thì ẩn, cả chip của nó. Ô "Still have a question?" có các kênh đang hiện. When tắt JS, Then vẫn mở và đóng được từng câu, bằng chuột và bàn phím.
- AC9: Given một câu đang tắt, và một câu chỉ có bản tiếng Anh, When mở FAQ ở `/fr`, Then không có hai câu đó. Given không câu nào hiện ở `/fr`, Then trang hiện các câu tiếng Anh và theo AC5: `noindex`, không có trong sitemap hay hreflang.

### Story: Liên hệ

Là khách, tôi muốn thấy mọi cách liên hệ, địa chỉ và giờ trả lời ở một trang, để chọn cách tiện nhất. Màn hình: USR-INFO02.

Quyết định:

- **Bản đồ** (Q10) là khung nhúng của Google Maps, không cần khóa API. Web tự dựng khung từ link nhúng đã lưu, và không hiện mã HTML nào lấy từ admin.
- Nút "Open in Google Maps" mở Google Maps theo địa chỉ. Vì vậy khung và nút chỉ hiện khi có cả địa chỉ và link nhúng.

Tiêu chí:

- AC10: Given mọi kênh đang hiện, và có địa chỉ, giờ trả lời, email, When mở Contact, Then:
  - mỗi kênh có một thẻ, theo thứ tự của bản vẽ, có số hay ID của kênh; bấm thì mở app hay cuộc gọi;
  - thẻ WeChat có mã QR, ID và nút Copy ID; bấm nút thì ID vào clipboard, và trang báo đã chép, cả với trình đọc màn hình;
  - địa chỉ hiện nguyên văn ở mọi ngôn ngữ; giờ viết theo ngôn ngữ trang, kèm GMT+7; email là link `mailto:`.

  Given một phần chưa có giá trị, như email hay mã QR, Then chỉ phần đó không hiện. Given không kênh nào hiện, Then không có mục kênh và dải kêu gọi.
- AC11: Given đã có địa chỉ và link nhúng bản đồ, When trang tải ở màn hình đầu, Then chưa có request nào tới Google Maps. When cuộn tới bản đồ, Then khung bản đồ tải ở đúng vị trí, từ đúng link đã lưu, và có tên cho trình đọc màn hình; nút "Open in Google Maps" có sẵn trong HTML và mở đúng địa chỉ, kể cả khi khung bị chặn. Given thiếu địa chỉ hay link nhúng, Then không có khung và nút đó.

### Story: Nút liên hệ nổi và bảng chọn app

Là khách, tôi muốn ở trang nào cũng bấm được nút liên hệ và chọn app chat quen dùng, kể cả WeChat, để chốt chuyến nhanh. Màn hình: USR-BOOK01, header và menu mobile, footer, thanh liên hệ của USR-ROUT02 và USR-TRIP02.

Quyết định:

- **"Chat with us"** ở header và menu mobile mở cùng bảng chọn app với nút nổi, thay cho mở WhatsApp (Q6).
- **Nút nổi ẩn** ở hai chỗ (Q7); ux chốt chi tiết ở `design.md`:
  - trang tuyến và trang tour dưới 900 px, nơi đã có thanh liên hệ cố định;
  - trong lúc nút gửi của một form nhắn WhatsApp đang hiện trên màn hình, để hai nút không chồng nhau.
- **Thứ tự app** trong bảng và trong thanh liên hệ cố định theo ngôn ngữ trang, cố định trong code (Q9). App đầu tiên đang hiện là app gợi ý:

| Ngôn ngữ | Thứ tự |
|---|---|
| en, fr | WhatsApp, Messenger, KakaoTalk, LINE, WeChat, Zalo, gọi điện |
| vi | Zalo, Messenger, WhatsApp, KakaoTalk, LINE, WeChat, gọi điện |
| ko | KakaoTalk, WhatsApp, LINE, Messenger, WeChat, Zalo, gọi điện |
| ja | LINE, WhatsApp, Messenger, KakaoTalk, WeChat, Zalo, gọi điện |
| zh | WeChat, WhatsApp, LINE, Messenger, KakaoTalk, Zalo, gọi điện |

- **Tin nhắn mở đầu** dùng cho mọi nút kênh trên web, không chỉ bảng chọn app. WhatsApp, Messenger và LINE mở với tin đã viết sẵn. Zalo, KakaoTalk và gọi điện mở không có tin.
- **Trên trang tuyến và trang tour,** tin của bảng chọn, của thanh liên hệ và của các nút trong trang có thêm tên tuyến hay tên tour. Ở trang khác `/en`, tin có thêm dòng tóm tắt tiếng Anh để bạn đọc được. Các dòng này dùng lại chuỗi đã có của thanh nhắn tin và form tour. Nút của footer chỉ có tin nhắn mở đầu.
- **Ba form nhắn WhatsApp đã có** (trang chủ, trang tour, thuê theo giờ) giữ nguyên tin của chúng.
- **Khi JS chưa tải,** nút nổi, nút "Chat with us" và mọi nút WeChat là link tới trang Contact.

Tiêu chí:

- AC12: Given có ít nhất một kênh hiện, When mở bất kỳ trang nào, kể cả trang 404, Then có nút nổi ở góc dưới phải, trừ chỗ ở AC16. When bấm nút nổi, hay "Chat with us" ở header hoặc menu mobile, Then bảng chọn app mở, với app gợi ý rồi các app khác, theo bảng thứ tự của ngôn ngữ trang; kênh không hiện thì không có trong bảng, và app kế tiếp thành app gợi ý. Từ 900 px, bảng rộng 380 px mở phía trên nút; hẹp hơn thì bảng trượt từ đáy, có lớp tối phía sau. Given không kênh nào hiện, Then không có nút nổi và "Chat with us".
- AC13: Given bảng đang mở, When bấm Esc, nút × hay lớp tối, Then bảng đóng và focus về nút đã mở nó. Given bảng trượt từ đáy đang mở, When bấm Tab, Then focus ở trong bảng, và trang phía sau không cuộn.
- AC14: Given tên thương hiệu "Lantern Drivers", When khách ở `/ko` chọn WhatsApp, Then tab mới mở `https://wa.me/<số của cấu hình>` với `text` là tin nhắn mở đầu tiếng Hàn, `{brand}` đã thay bằng tên thương hiệu; Messenger và LINE cũng nhận đúng tin đó. When khách ở `/vi`, trên trang tuyến Huế → Hội An, chọn WhatsApp trong bảng, Then `text` đúng bằng:

  ```
  Xin chào Lantern Drivers, tôi muốn đặt xe riêng.
  • Từ: Huế
  • Đến: Hội An
  Private car request: Hue → Hoi An.
  ```

  When khách ở `/en`, trên trang tour "Hue City Tour – 3 Sites", Then `text` có tin tiếng Anh rồi `• Tour: Hue City Tour – 3 Sites`, không có dòng tóm tắt.
- AC15: Given WeChat đang hiện, When bấm WeChat trong bảng, footer, dải kêu gọi hay thanh liên hệ, Then bảng mở ở mục WeChat, với mã QR (nếu có), ID, Copy ID và câu chỉ cách quét. Trước lần bấm đó, web không tải ảnh mã QR cho bảng.
- AC16: Given trang tuyến hay trang tour hẹp hơn 900 px, Then thanh liên hệ cố định vẫn có, có cả WeChat, theo thứ tự app của ngôn ngữ trang, và không có nút nổi. Given trang chủ, trang tour từ 900 px, hay trang thuê theo giờ, When nút gửi của form nhắn WhatsApp đang hiện trên màn hình, Then nút nổi ẩn; cuộn qua nút đó thì nút nổi hiện lại.
- AC17: Given web có mã GA4, When khách chọn một app trong bảng, Then web gửi một `generate_lead` có `lead_source` là app đó và `lead_location` nói bảng được mở từ đâu: nút nổi, header hay menu mobile; mở bảng thôi thì không gửi. WeChat gửi khi khách mở mục WeChat trong bảng, hay bấm Copy ID ở trang Contact; bấm Copy ID trong bảng không gửi thêm. Sự kiện không mang nội dung tin. sa đặt tên các `lead_location` mới trong plan.

### Story: Sửa trang thông tin trên admin

Là chủ nhà xe, tôi muốn sửa nội dung 5 trang ở 6 ngôn ngữ trên admin, để cập nhật web mà không cần dev. Màn hình: ADM-INFO01, ADM-INFO02.

Quyết định:

- Mỗi ngôn ngữ của một trang có tiêu đề H1, mô tả cho Google và nội dung. Bản tiếng Anh cần đủ cả ba; ngôn ngữ khác có đủ cả ba, hoặc trống cả ba.
- Lưu là lên web ngay: không có bản nháp. Nút Xem trước cho xem nội dung trước khi lưu.
- Form của trang Giới thiệu có thêm ô ảnh, theo luật ảnh của PCAR-52.

Tiêu chí:

- AC18: Given bạn đã đăng nhập admin, ở 1440 px và 390 px, When mở "Trang thông tin" trong nhóm Nội dung của sidebar, Then thấy tab Trang với 5 trang, mỗi trang có đường dẫn, các ngôn ngữ đã có nội dung và lần sửa cuối. When sửa bản `vi` của Cancellation policy và lưu, Then admin báo "Đã lưu lúc <giờ>", và trong 30 giây web hiện nội dung mới và "Last updated" mới. When sửa mà chưa lưu, Then thanh Lưu báo có thay đổi chưa lưu, và "Hủy thay đổi" trả lại bản đang lưu.
- AC19: Given form sửa trang, When lưu với bản tiếng Anh thiếu một ô, một ngôn ngữ khác chỉ có một phần, hay một link không thuộc ba dạng của Quyết định chung, Then ô sai báo lỗi, và không gì được lưu. When bấm Xem trước, Then thấy nội dung với đúng định dạng web sẽ hiện, và HTML gõ vào không chạy trong admin.

### Story: Sửa FAQ trên admin

Là chủ nhà xe, tôi muốn thêm, sửa, tắt và sắp thứ tự câu hỏi trên admin, để khách thấy câu trả lời mới. Màn hình: ADM-INFO03.

Quyết định:

- Đổi thứ tự câu hỏi bằng nút Lên và Xuống, như danh sách tuyến và tour (Q11). Kéo thả đã ghi vào "Để sau MVP" của [product.md](../PCAR-8/product.md).

Tiêu chí:

- AC20: Given tab Câu hỏi thường gặp, When thêm một câu có nhóm, câu hỏi và câu trả lời tiếng Anh, sửa một câu, tắt một câu, đổi thứ tự hai câu trong một nhóm, hay xóa một câu sau khi xác nhận, rồi lưu, Then trong 30 giây FAQ trên web đổi theo. Danh sách lọc được theo nhóm, và mỗi câu có dấu các ngôn ngữ đã có nội dung.
- AC21: Given hộp thoại sửa câu hỏi, When lưu mà thiếu nhóm, thiếu câu hỏi hay câu trả lời tiếng Anh, hay một ngôn ngữ khác chỉ có một trong hai, Then ô sai báo lỗi, và không gì được lưu. When đóng hộp thoại xác nhận xóa mà không đồng ý, Then câu hỏi còn nguyên.

### Story: Kênh liên hệ trên admin

Là chủ nhà xe, tôi muốn sửa số, ID, mã QR, tin nhắn mở đầu, địa chỉ và giờ trên admin, để lên Production với thông tin thật mà không cần dev. Màn hình: ADM-SET03.

Quyết định:

- Tắt một kênh thì giá trị của nó vẫn giữ, để bật lại được.
- WeChat bật được khi có ID; mã QR không bắt buộc.
- **Vị trí bản đồ** (Q10): ô nhận link nhúng, hay cả mã nhúng của Google Maps rồi chỉ lấy giá trị `src` của nó. Không nơi nào lưu mã HTML. api chỉ nhận một URL `https` có host `www.google.com` và đường dẫn bắt đầu bằng `/maps/embed`.
- Tin nhắn mở đầu có ở cả 6 ngôn ngữ, mỗi tin 1 tới 300 ký tự. Bản có sẵn, từ câu chào đã duyệt của thanh nhắn tin:

| Ngôn ngữ | Tin nhắn mở đầu |
|---|---|
| en | Hello {brand}, I'd like to book a private car. |
| vi | Xin chào {brand}, tôi muốn đặt xe riêng. |
| ko | 안녕하세요 {brand}, 전용 차량을 예약하고 싶습니다. |
| zh | 您好 {brand}，我想预订包车。 |
| ja | こんにちは {brand}、専用車を予約したいです。 |
| fr | Bonjour {brand}, je souhaite réserver une voiture privée. |

Tiêu chí:

- AC22: Given "Kênh liên hệ" trong nhóm Cài đặt, When đổi số WhatsApp, tắt Zalo, bật WeChat và lưu, Then trong 30 giây mọi chỗ của web theo đó: bảng chọn app, footer, dải kêu gọi, thanh liên hệ, trang Contact, ba form nhắn WhatsApp và JSON-LD. When bật lại Zalo, Then số cũ còn trong ô. When bấm "Thử mở" ở một kênh, Then mở đúng link web sẽ dùng với giá trị đang có trong ô, dù chưa lưu; WeChat không có nút này.
- AC23: Given form này, When lưu với một trong các lỗi sau, Then ô sai báo lỗi, và không gì được lưu: kênh đang bật mà ô trống; số không phải mã nước rồi số, 7 tới 15 chữ số; ID có ký tự ngoài định dạng của kênh; tin nhắn trống hay quá 300 ký tự; giờ kết thúc không sau giờ bắt đầu; vị trí bản đồ không phải link nhúng hay mã nhúng của Google Maps.
- AC24: Given ảnh mã QR mà WeChat lưu ra, dạng JPEG hay PNG, When tải lên và lưu, Then web hiện cả ảnh, không cắt, và mã trên web khi quét cho đúng nội dung của ảnh gốc. When chọn một file không theo luật ảnh của AC41 của PCAR-52, Then admin báo lỗi, và ảnh đang dùng không đổi. When gỡ ảnh và lưu, Then web chỉ còn ID và Copy ID.
- AC25: Given ô tin nhắn mở đầu, When sửa bản `fr` và lưu, Then trong 30 giây các nút kênh ở `/fr` mở app với tin mới. Bản xem trước trong form hiện tên thương hiệu thay cho `{brand}`.
- AC32: Given ô vị trí bản đồ, When dán cả mã nhúng `<iframe src="https://www.google.com/maps/embed?…">` và lưu, Then giá trị được lưu chỉ là URL trong `src`, và form hiện URL đó. When gửi thẳng tới api một giá trị khác, như mã HTML, `javascript:`, `http://www.google.com/maps/embed`, `https://www.google.com.example.test/maps/embed` hay `https://www.google.com/search`, Then api trả lỗi 400, và giá trị đang lưu không đổi.

### Story: Thương hiệu trên admin

Là chủ nhà xe, tôi muốn sửa tên thương hiệu và email liên hệ trên admin, để đổi tên khi chốt thương hiệu mà không sửa code. Màn hình: ADM-SET04.

Tiêu chí:

- AC26: Given "Thương hiệu" trong nhóm Cài đặt, When đổi tên và lưu, Then trong 30 giây web hiện tên mới ở header, footer, `<title>`, Open Graph, JSON-LD, nội dung có `{brand}` và tin nhắn mở đầu. When đổi hay xóa email và lưu, Then trang Contact theo đó. When tên trống hay quá 60 ký tự, hay email sai định dạng, Then ô sai báo lỗi, và không gì được lưu.

### Chung cho mọi màn hình mới

- AC27: Given mọi màn hình của Epic, ở theme sáng, tối và Giáng sinh, When chạy axe, Then không có lỗi. When mở ở 390 px ở cả 6 ngôn ngữ, Then trang không cuộn ngang, không chữ nào bị cắt, và vùng bấm ít nhất 44 px.
- AC28: Given 7 trang mới, When đọc HTML ở từng ngôn ngữ, Then title, meta description, canonical, hreflang, Open Graph và JSON-LD theo mục SEO; sitemap có các bản được lập chỉ mục.
- AC29: Given một PR, When CI chạy check Lighthouse và check độ mượt, Then các trang đo đang có giữ nguyên ngưỡng khi có nút nổi, và trang Contact ở `/en` có trong các trang đo. Ngưỡng của Contact là ngưỡng chung, trừ khi sa đo thấy bản đồ cần nới và ghi ngưỡng mới cùng lý do trong plan, như bạn cho phép ngày 2026-12-26.
- AC30: Given yêu cầu ghi trang, FAQ, kênh liên hệ hay thương hiệu gửi tới api, When không có token của admin, Then trả 401; When token thiếu quyền, Then trả 403. Cả hai trường hợp không gì đổi.

### Dữ liệu

Quyết định:

- **Bản nháp của 5 trang và FAQ, ở 6 ngôn ngữ,** do AI viết theo bảng điều kiện dưới đây và chữ của bản vẽ. FAQ có 9 câu của bản vẽ. Migration nạp bản nháp ở mọi môi trường (Q2): Production chặn Google lập chỉ mục tới ngày ra mắt (AC34 của PCAR-8), và bạn sửa thẳng trên admin của Production trước ngày đó.
- **Điều kiện kinh doanh của bản nháp** (Q1). Đây là bản nháp: bạn sửa trên admin trước ngày ra mắt.

| Điều kiện | Bản nháp ghi |
|---|---|
| Hủy hay đổi chuyến | Miễn phí tới 24 giờ trước giờ đón |
| Hủy muộn hơn | Xin khách báo ngay; không thu phí |
| Khách không đến | Tài xế chờ 30 phút ở khách sạn, hay 60 phút sau khi máy bay hạ cánh, rồi chuyến coi như hủy; không thu phí |
| Trả tiền | Tiền mặt VND hoặc USD cho tài xế sau chuyến đi; không đặt cọc |
| Đặt trước bao lâu | Nên đặt trước 1–2 ngày; đặt trong ngày được nếu còn xe |

- **Bản nháp không bịa:** không có câu chuyện thành lập, năm, tên người, lời trích, tên pháp lý, số chuyến hay số sao. Phần đó bạn thêm trên admin.
- **Kênh, địa chỉ, giờ, email, bản đồ và mã QR giả chỉ có trên Development.** Staging và Production để trống tới khi bạn nhập. Giờ trả lời trên Development là 06:00–22:00, giờ Việt Nam, như giờ bạn định dùng (Q1). Giá trị giả không thuộc ai: số thuộc dải 555-01xx và miền `.test` như seed hiện nay, mã QR tự tạo, và vị trí bản đồ là một điểm tham quan ở Huế.

Tiêu chí:

- AC31: Given Development sau khi deploy, When mở web, Then 7 trang có nội dung ở 6 ngôn ngữ, mọi trang và câu FAQ nhắc tới một điều kiện của bảng trên đều ghi đúng bảng đó, đủ 7 kênh hiện, và có một câu FAQ đang tắt và một câu chỉ có bản tiếng Anh để kiểm AC9. Given Staging hay Production, Then 5 trang và FAQ có bản nháp, không kênh nào hiện, và Contact không có địa chỉ, giờ, email hay bản đồ.

### Non-functional requirements

Phần của sa, áp cho mọi item của Epic. Mã NFR1, NFR2… là của Epic này. Mục này chỉ ghi điều khác hay điều thêm; NFR của PCAR-8, PCAR-52, PCAR-104 và PCAR-140 vẫn áp cho mọi item, và ghi rõ "của PCAR-8"… khi được nhắc. Plan nói cách làm ở cổng ②.

#### Performance

- NFR1. **Nút nổi và cột Help không làm chậm trang nào** (AC4, AC12, AC29). Mọi ngưỡng đang có giữ nguyên.
  - Mốc để so: trung vị 3 lần đo mobile của CI trên `develop` ngày 2026-12-25 (run 51783029226).

    | Trang đo | Performance | FCP | LCP | TBT |
    |---|---|---|---|---|
    | `/en` | 0,99 | 812 ms | 812 ms | 140 ms |
    | `/ja` | 0,98 | 810 ms | 810 ms | 178 ms |
    | Trang tuyến | 0,90 | 952 ms | 3.528 ms | 122 ms |
    | Trang tour | 0,90 | 966 ms | 3.431 ms | 135 ms |
    | Ngưỡng | ≥ 0,85 | ≤ 1.100 ms | ≤ 2.000 ms; tuyến và tour ≤ 4.000 ms | ≤ 300 ms |

  - Trang tuyến và trang tour chỉ còn dư khoảng 140 ms FCP, và CSS nằm trong HTML (ADR-0007). Vì vậy HTML và CSS thêm vào mỗi trang đang có ≤ 4 KB nén. CSS của nút và bảng trong bản vẽ là 1,1 KB nén.
  - JS tải trước sự kiện `load` tăng ≤ 3 KB nén (JS của các trang đo hôm nay là 205–217 KB). Phần còn lại của bảng chọn app ≤ 10 KB nén, tải sau `load` hay khi khách chạm vào nút. Phần đó tải lỗi thì nút mở trang Contact, như khi JS chưa tải.
  - Nút nổi có nền đặc, không blur, chỉ animate `transform` và `opacity`. Việc ẩn và hiện nút không nghe sự kiện cuộn. CLS vẫn 0.
- NFR2. **Bản đồ của trang Contact** (AC11, AC29).
  - Đo thử ngày 2026-12-26 trên Chrome: khung nhúng tải khoảng 35 request và 750 KB, từ 5 host của Google, gần gấp ba cả trang `/en`. Vì vậy trước khi khách cuộn tới hay bấm "Show map", trang không tải gì của bản đồ. Khung giữ chỗ có tỉ lệ cố định, nên CLS 0.
  - Lighthouse không cuộn trang, nên nó đo Contact không có bản đồ. LCP của trang là chữ, như `/en`, nên Contact giữ ngưỡng Lighthouse chung.
  - Check độ mượt có cuộn trang. Trong CI, request tới Google Maps nhận một trang tĩnh của test, để kết quả không phụ thuộc mạng của Google. sa đo độ mượt với bản đồ thật một lần khi viết plan; chỉ khi lần đo đó không đạt, plan mới đề xuất nới ngưỡng của Contact.
- NFR3. **Trang không chờ api, và web đổi trong 30 giây** (NFR1 và NFR2 của PCAR-52).
  - 5 trang nội dung và FAQ đọc qua hàm `'use cache'` có tag, HTML ra khỏi server trong ≤ 200 ms ở p95. Kênh, địa chỉ, giờ, email và tin nhắn mở đầu đi cùng cài đặt site đã cache, nên không trang nào thêm lần gọi api cho nút nổi.
  - API ghi trả lời trong ≤ 1 giây ở p95. Sau khi transaction commit, api nhờ web làm mới. Tag mới có ở danh sách cho phép của cả api và web, và api gửi nó trong một lần gọi riêng: web bản cũ trả 400 cho cả request có tag lạ.
- NFR4. **Khi api lỗi** (NFR3 của PCAR-104).
  - Web giữ bản tốt cuối cùng của từng trang và của FAQ ở mỗi ngôn ngữ. Chưa có bản nào thì trang đó trả 500 có `noindex`, không trả trang trống với mã 200.
  - Contact và mọi trang khác vẫn trả 200. Khi web chưa lấy được cài đặt site lần nào thì không kênh nào hiện, và web hỏi lại sau ≤ 60 giây (NFR6 của PCAR-8).
- NFR5. **Ảnh** (AC6, AC10, AC15).
  - Ảnh của trang Giới thiệu là ảnh duy nhất có `fetchpriority="high"` của trang đó, không lazy, ≤ 120 KB ở bản mà điện thoại tải.
  - Ảnh mã QR lazy ở Contact, và chỉ tải trong bảng khi khách mở mục WeChat. AC24 giải mã đúng bản mà trình duyệt đã tải, ở màn hình DPR 1, vì đó là bản nhỏ nhất.

#### Security

- NFR6. **API đọc công khai** (NFR9 của PCAR-52): `GET` dưới `/api/v1/`, không cần token, nội dung trang và FAQ một ngôn ngữ mỗi lần, kèm danh sách ngôn ngữ đã có nội dung.
  - Không trả kênh đang tắt hay giá trị của nó, câu FAQ đang tắt, `version` hay `updated_by`.
  - API cài đặt site đang có chỉ thêm trường, không đổi hay bỏ trường nào.
- NFR7. **API ghi của admin** (AC19, AC21, AC23, AC30; NFR10 của PCAR-52).
  - Dưới `/api/v1/admin/`, quyền mới thêm bằng migration và gán cho vai trò `ADMIN`. `GET` cũng đòi quyền, vì nó trả cả kênh đang tắt. Mỗi đường dẫn được khai báo riêng trong `SecurityConfig`, nên đúng cả trước và sau PCAR-153. Plan đặt tên quyền.
  - Access token sống 15 phút, nên admin đang đăng nhập lúc deploy có thể nhận 403 ở màn mới tới lần làm mới token kế tiếp.
  - api kiểm mọi trường ở biên, dù admin đã kiểm; DB có CHECK làm lớp thứ hai. Giới hạn, ngoài các giới hạn đã có trong tiêu chí:

    | Trường | Tối đa |
    |---|---|
    | Tiêu đề H1 | 120 ký tự |
    | Mô tả cho Google | 160 ký tự |
    | Nội dung của một trang, mỗi ngôn ngữ | 20.000 ký tự |
    | Câu hỏi; câu trả lời | 200; 2.000 ký tự |
    | Số câu hỏi | 60; đủ thì nút "Thêm câu hỏi" khóa, kèm chữ "Đã đủ 60 câu hỏi" |
    | ID của kênh | 64 ký tự, chỉ gồm chữ, số, `.`, `_`, `-` |
    | Địa chỉ | 200 ký tự |
    | Email | 254 ký tự |
    | Link nhúng bản đồ | 2.000 ký tự |

  - **Lưu đè:** mỗi trang, mỗi câu hỏi, form kênh và form thương hiệu có `version` riêng. Bản ghi đã được lưu ở tab khác thì api trả 409 và không ghi gì; admin báo "Nội dung này đã được sửa ở nơi khác. Tải lại trang rồi sửa lại."
    - Đổi thương hiệu hay theme dịp lễ không làm form kênh nhận 409, dù cả ba cùng thuộc cài đặt site.
    - Lưu thứ tự và bật tắt FAQ gửi đủ tập câu hỏi. Tập đó khác tập trong DB thì api trả 409. Lưu hay xóa một câu trong hộp thoại của chính tab đó không làm lần lưu danh sách sau bị 409.
- NFR8. **Markdown không thành HTML tùy ý** (AC2, AC7, AC19).
  - Web dựng Markdown thành phần tử React ở server, không `dangerouslySetInnerHTML`, không thêm JS cho khách. Xem trước của admin cũng không gán HTML. Cú pháp ngoài danh sách của Quyết định chung, như ảnh, bảng hay HTML, hiện như chữ.
  - Web, api và admin cùng qua một bộ ví dụ trong test: đầu vào, kết quả, link được nhận hay không. Nhờ vậy Xem trước giống web, và api không nhận link mà web bỏ.
  - **Link:** `/đường-dẫn` không bắt đầu bằng `//` hay `/\`; `https://` có host; `mailto:` với đúng một địa chỉ, không có `?`. Web kiểm lại lúc hiện, nên một link sai có sẵn trong DB cũng chỉ là chữ.
  - `{brand}` được thay sau khi phân tích Markdown, như chữ thuần. Ký tự Markdown trong tên thương hiệu không tạo được định dạng hay link.
  - Thời gian phân tích tăng tuyến tính theo độ dài: nội dung 20.000 ký tự xấu nhất, như một chuỗi dài `[` hay `*`, xong trong ≤ 50 ms ở api và ở web.
- NFR9. **Kênh, email và bản đồ an toàn khi thành link** (AC14, AC22, AC32; NFR11 của PCAR-8).
  - Link của WhatsApp, Zalo, Messenger, KakaoTalk, LINE và gọi điện theo mẫu cố định; "Thử mở" của admin dùng cùng mẫu, kiểm bằng cùng bộ ví dụ với web. Tin nhắn chỉ đi vào tham số chữ của link, qua `encodeURIComponent`. Link dài nhất, với chữ CJK và một `{brand}`, dưới 8 KB.
  - Email là đúng một địa chỉ, không có khoảng trắng, `?`, `&` hay `%`, nên không thêm được gì vào link `mailto:`.
  - **Bản đồ** chỉ nhận dạng mà nút "Nhúng bản đồ" của Google Maps cho: `https://www.google.com/maps/embed?pb=…`, không có tên đăng nhập, cổng hay `#`. Đường dẫn phải đúng bằng `/maps/embed`: `/maps/embed/../search` cũng bắt đầu như vậy, nhưng trình duyệt mở trang khác. api và CHECK của DB cùng kiểm; web kiểm lại trước khi dựng khung.
  - CSP của web chỉ thêm `https://www.google.com/maps/embed` vào `frame-src`; đo thử cho thấy bản đồ chạy đủ với đúng nguồn này. CSP của admin giữ nguyên.
  - Trong trình duyệt sạch, khung bản đồ không đặt cookie nào (đo thử ở NFR2). Google vẫn nhận địa chỉ IP của khách, và có thể đọc cookie Google đã có trong trình duyệt. Trang Privacy ghi đúng như vậy (AC3).
- NFR10. **Tin nhắn không tới GA4, Google Ads hay log** (AC17; NFR20 của PCAR-8).
  - Từ Epic này, link của kênh mang tin trong URL. Mục "Outbound clicks" của Enhanced measurement trong GA4 gửi URL của link được bấm, nên sẽ gửi cả tin, và code không chặn được. Khi tạo property GA4 cho Production, bạn tắt mục này; `generate_lead` đã đếm các lượt bấm đó.
  - Log của api ghi tài khoản, hành động và id của bản ghi, không ghi số, ID, địa chỉ, email hay chữ nội dung.
- NFR11. **Ảnh mã QR và ảnh trang Giới thiệu** (AC24; NFR13, NFR14 và NFR19 của PCAR-52) đi qua API ảnh đang có, với cùng quyền, giới hạn, cách chuẩn hóa, S3 và đường dẫn trên web. Không thêm loại ảnh, bucket hay biến môi trường. Ảnh mã QR sau khi chuẩn hóa không bị cắt, phần trong suốt thành nền trắng, và vẫn giải mã được.

#### Data and retention

- NFR12. **Migration chỉ thêm, và bản trước chạy đúng trên lược đồ mới** (NFR16 của PCAR-52), trong lúc deployer chuyển bản và sau một lần rollback.
  - api bản trước đọc sáu cột kênh của `app.site_settings`, và không biết kênh nào đang tắt. Vì vậy sáu cột đó luôn chỉ giữ kênh đang hiện: kênh đang tắt là NULL ở đó, còn giá trị của nó nằm ở cấu trúc mới. Nhờ vậy rollback không làm hiện lại một kênh bạn đã tắt.
  - Migration giữ nguyên tên thương hiệu và mọi giá trị kênh đang có; kênh có giá trị thành kênh đang bật.
  - Web mới đọc được cài đặt site của api bản trước: trường chưa có thì coi như trống. Web bản trước bỏ qua kênh `wechat` và các trường mới.
  - Plan nói cột nào, nếu có, bị bỏ ở bản release nào.
- NFR13. **Bản nháp và dữ liệu thử không đè nội dung của bạn** (AC31; quyết định của mục Dữ liệu).
  - Migration nạp bản nháp một lần. Migration sau này chỉ được sửa một trang hay câu hỏi mà chưa ai lưu trên admin.
  - Seed của Development chạy lại khi file của nó đổi, nên nó chỉ ghi khi cài đặt chưa ai lưu trên admin.
  - Ngày "Last updated" có cột riêng, chỉ đổi khi bạn bấm Lưu; trước đó nó là ngày nạp bản nháp. Một migration sửa dòng đó không đổi ngày.
- NFR14. **Một lần lưu là một transaction** (AC19, AC21, AC23; NFR17 của PCAR-52): một trang cùng 6 ngôn ngữ và ảnh; một câu hỏi cùng các bản dịch; cả danh sách khi đổi thứ tự và bật tắt; cả form kênh cùng ảnh mã QR và 6 tin nhắn.
- NFR15. **Thời hạn lưu giữ.**
  - Trang, câu hỏi và cài đặt không có lịch sử sửa, và xóa một câu hỏi là mất hẳn. Bản sao lưu DB 30 ngày của Production (NFR23 của PCAR-8) là đường lấy lại duy nhất, nên nó phải chạy trước khi bạn nhập nội dung thật trên Production.
  - Ảnh bị thay hay gỡ được giữ 30 ngày rồi bị dọn (NFR20 của PCAR-52). Trang Giới thiệu và ảnh mã QR trỏ tới `app.images` bằng khóa ngoại `ON DELETE RESTRICT`, nên việc dọn, kể cả của api bản trước, không xóa ảnh đang dùng.
  - Không có dữ liệu cá nhân của khách. Số, ID, email và địa chỉ là thông tin công khai của nhà xe; giá trị thật chỉ nằm trong DB và bản sao lưu.

#### Compatibility and accessibility

- NFR16. **Trình duyệt** (NFR24 của PCAR-8). FAQ, mục lục, nội dung và mọi link của kênh dùng được khi tắt JS, trừ WeChat, dẫn tới Contact. Trình duyệt không cho ghi clipboard thì khách vẫn chọn được ID bằng tay (USR-BOOK01.7).
- NFR17. **Accessibility:** web và admin đạt WCAG 2.2 mức AA (AC27). Thêm hai điều mà axe không kiểm được:
  - phần tử đang focus không nằm hẳn sau nút nổi, như đã làm với thanh liên hệ cố định;
  - ở bề ngang 320 px, bằng màn hình 1280 px phóng to 400%, trang và bảng chọn app không cuộn ngang, và mọi app trong bảng vẫn tới được bằng cuộn dọc.

## Tech Stack

Không thêm dịch vụ, hạ tầng hay biến môi trường. Epic này dùng lại các phần sau, ở bản đang có trong repo:

| Phần | Dùng | Phiên bản |
|---|---|---|
| Trang và nút nổi của web | Next.js, React, next-intl; `details`/`summary`, `IntersectionObserver` và Clipboard API của trình duyệt | 16.4.6; 19.2.7; 4.13.0 |
| Form của admin | React, react-hook-form, zod; `LanguageTabs`, `ImageUpload`, `ConfirmDialog` đang có | 19.2.7; 7.80.0; 4.6.7 |
| API và lược đồ | Spring Boot, Java, Postgres, Flyway từ V24 | 4.0.11; 21; 17 |
| Ảnh | API ảnh và S3 của PCAR-52, `next/image` | Có sẵn |
| Bản đồ | Khung nhúng của Google Maps, không khóa API, không SDK | Không gói |
| Đọc Markdown | Bộ đọc nhỏ viết riêng cho cú pháp rút gọn. Thư viện Markdown đầy đủ nhận nhiều cú pháp hơn SPEC cho phép, và ba app vẫn phải thống nhất luật link (NFR8) | Không gói |
| Kiểm | Vitest; Playwright với `@axe-core/playwright`; Lighthouse CI | 4.1.12; 1.65.0 với 4.12.1; 0.16.1 |
| Giải mã QR trong test (AC24) | `jsqr`, giấy phép Apache-2.0, chỉ là devDependency; bạn duyệt trong New Libraries của plan | 1.4.0 |

Nếu khi viết plan sa thấy cần thêm thư viện, như cho Markdown, nó vào New Libraries ở bản chính xác, để bạn duyệt ở cổng ②.

Bốn điều của code hiện có mà plan phải tính tới:

- **Chỗ của nút nổi ở máy dev:** `next.config.ts` đặt nút dev tools của Next ở góc dưới phải, đúng chỗ của nút nổi. E2E ở máy chạy trên `next dev`, nên cú bấm vào nút nổi có thể trúng nút của Next. Item làm nút nổi phải dời nút đó.
- **Số migration:** PCAR-153 cũng thêm một migration sau V23. Item lên sau lấy số kế tiếp.
- **Link của kênh:** mọi nút kênh, trừ ba form nhắn WhatsApp, đi qua component `ContactLink`. WeChat không có link, nên nó không theo được kiểu dữ liệu hiện nay.
- **Trang đo:** danh sách nằm ở `apps/web/scripts/perf/measured-pages.cjs`, dùng chung cho Lighthouse và độ mượt. `lighthouse-config.cjs` chỉ giữ ngưỡng riêng của từng trang.

## Commands

Không đổi so với README. Danh sách trang đo ở `apps/web/scripts/perf/measured-pages.cjs` có thêm trang Contact (AC29).

## Project Structure

- `docs/specs/PCAR-152/`: `spec.md`; `design.md` và `design/` (ux); `plan.md` (sa). `docs/design-system/screens.md`: mã các màn hình mới (ux). `docs/specs/PCAR-8/product.md`: các dòng "Để sau MVP" (ba).
- **web:** trang mới ở `apps/web/src/app/[locale]/`, theo đường dẫn mà seo chốt; component ở `apps/web/src/features/`; link của kênh ở `apps/web/src/lib/site-settings/contact-links.ts`; chuỗi ở `apps/web/messages/`; E2E ở `apps/web/e2e/`.
- **admin:** `apps/admin/src/features/` cho trang thông tin, FAQ, kênh liên hệ và thương hiệu; E2E ở `apps/admin/e2e/`.
- **api:** nội dung trang và FAQ là feature mới cạnh `feature/site`; kênh và thương hiệu ở `feature/site`; migration Flyway sau V23; giá trị giả của Development ở `src/main/resources/db/seed/dev/`.
- `e2e/` ở gốc: E2E của luồng sửa trên admin rồi xem trên web.

## Code Style

Theo quy ước của từng app. Số AC của Epic này trùng số AC của các Epic trước, nên mỗi file test mới ghi Epic PCAR-152 ở comment đầu file:

```ts
// The sheet of the chat apps (Epic PCAR-152): the order of the apps, the opening message and the WeChat code.
test('AC14 opens WhatsApp with the Korean opening message', async ({ page }) => {
  await page.goto('/ko');
  // …
});
```

## Testing Strategy

- **Unit test,** viết theo TDD:
  - Markdown rút gọn: từng loại định dạng, HTML và link không hợp lệ (AC2), và cách chia mục của trang Cách đặt xe (AC7);
  - link và tin của từng kênh: 6 ngôn ngữ, có và không có tên tuyến hay tour (AC14);
  - thứ tự app khi có kênh tắt (AC12), và các câu FAQ hiện ở một ngôn ngữ (AC9).
- **Integration test của api,** với Postgres: kiểm dữ liệu của AC19, AC21, AC23, AC26 và AC32; quyền của AC30; API công khai không trả kênh đang tắt hay câu FAQ đang tắt.
- **E2E,** Playwright, một test cho mỗi AC, tên bắt đầu bằng mã AC:
  - AC12–AC16 chạy trên Chromium, Firefox và WebKit, ở cỡ điện thoại và desktop; các AC khác chạy trên Chromium;
  - test mở app chat đọc URL của tab mới, không mở app thật; test bản đồ chặn request tới Google Maps;
  - AC24 giải mã ảnh QR mà web trả, rồi so với nội dung của ảnh đã tải lên.
- **Accessibility:** axe (AC27).

## Boundaries

- **Always:**
  - làm và kiểm ở 390 px trước;
  - dựng link của kênh theo mẫu cố định, với giá trị đã kiểm định dạng; tin nhắn mã hóa URL;
  - coi nội dung từ admin là dữ liệu không tin cậy khi hiện trên web và trong admin;
  - ghi mỗi phần cắt khỏi MVP vào mục "Để sau MVP" của `docs/specs/PCAR-8/product.md`, kèm lý do và điều kiện để làm.
- **Ask first:**
  - thêm thư viện, qua New Libraries của plan;
  - nới ngưỡng của trang nào ngoài Contact;
  - thêm kênh liên hệ mới, hay đổi đường dẫn của 7 trang sau khi seo chốt.
- **Never:**
  - đưa số, ID, email hay địa chỉ thật của Production vào repo, SPEC, migration, seed, test hay log;
  - viết điều kiện kinh doanh (giờ hủy, phí, cách trả tiền, thời gian trả lời) vào chữ giao diện cố định;
  - gửi nội dung tin nhắn vào GA4, Google Ads hay log;
  - lưu hay hiện mã HTML mà admin gửi lên, kể cả mã nhúng bản đồ;
  - đặt mã GA4 thật trên Production trước khi trang Privacy ở đó đã được bạn duyệt.

## Success Criteria

- **Cổng ①:** bạn duyệt `spec.md`, có mục của sa và seo, cùng `design.md`. **Cổng ②:** bạn duyệt `plan.md`.
- Mọi Story và Task của Epic Done theo DoD; E2E của AC1–AC32 pass, và E2E của các Epic trước vẫn pass.
- **Giống bản vẽ:** QA so 23 artboard với Development ở 1440 px và 390 px; chỉ được khác ở dữ liệu, ở bảng "Chỗ khác bản vẽ", và ở các chỗ `design.md` ghi khác.
- **Trên Development:** bạn sửa một trang, một câu FAQ, một số điện thoại và tên thương hiệu trên admin, và web đổi theo trong 30 giây.
- **Trên Production, sau bản release và trước ngày ra mắt:** bạn nhập kênh thật, mã QR WeChat và sửa bản nháp qua admin, không bước nào cần dev.

## Open Questions

Không còn câu hỏi mở. Ngày 2026-12-26 bạn giao làm theo đề xuất, và main session chốt Q1–Q13 theo đó, với một điều chỉnh vì bảo mật ở câu Q10. Các quyết định nằm ở:

- Câu Q1 (điều kiện kinh doanh) và câu Q2 (bản nháp ở mọi môi trường): mục Dữ liệu, và AC31.
- Câu Q3 (chia khối theo tiêu đề) và câu Q4 (ô ảnh của trang Giới thiệu): story Giới thiệu và Cách đặt xe.
- Câu Q5 (loại tài khoản), câu Q8 (ngôn ngữ chưa có nội dung) và câu Q12 (seo chốt đường dẫn): mục Quyết định chung.
- Câu Q6 ("Chat with us" mở bảng chọn), câu Q7 (chỗ ẩn nút nổi) và câu Q9 (thứ tự app): story Nút liên hệ nổi và bảng chọn app.
- Câu Q10 (bản đồ nhúng): story Liên hệ, story Kênh liên hệ trên admin, AC11, AC23 và AC32. Điều chỉnh: chỉ lưu link nhúng của Google Maps, không lưu mã HTML.
- Câu Q11 (nút Lên và Xuống): story Sửa FAQ trên admin, và mục "Để sau MVP" của [product.md](../PCAR-8/product.md).
- Câu Q13 (đo khách châu Âu): story Trang chính sách và điều khoản.

AC11, AC23 và AC31 đổi chữ, giữ số. AC32 là AC mới. Không AC nào bị bỏ.
