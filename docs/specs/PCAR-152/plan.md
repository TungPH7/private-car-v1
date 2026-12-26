# Implementation Plan: Trang thông tin và kênh liên hệ

> **Epic:** PCAR-152 · **Jira:** https://phunghuutung12b4.atlassian.net/browse/PCAR-152 · **Spec:** [spec.md](spec.md) · **Design:** [design.md](design.md) · **Tasks:** tracked in Jira under PCAR-152

## Overview

Epic thêm 7 trang thông tin ở 6 ngôn ngữ, nút liên hệ nổi với bảng chọn app chat, và năm màn admin để bạn tự sửa nội dung, FAQ, kênh liên hệ và tên thương hiệu. Plan có 10 item:

1. **Nền** (Task 1, Task 2): design system của hai app cùng bộ đọc Markdown; lược đồ, quyền và cài đặt site mới.
2. **Web** (Story 3–6): trang chính sách và footer; Giới thiệu, Cách đặt xe và FAQ; trang Liên hệ và nút kênh có tin soạn sẵn; nút nổi và bảng chọn app.
3. **Admin** (Story 7–10): 5 trang, FAQ, kênh liên hệ, thương hiệu.

Số liệu và kết quả thử trong plan này là của ngày 2026-12-26.

## Architecture Decisions

### Chỗ plan khác chữ của SPEC hay `design.md`

| Chỗ | Trước | Plan | Vì sao |
|---|---|---|---|
| SPEC, Tech Stack và Project Structure | Migration từ V24 | Migration từ **V25** | V24 là `V24__drop_sample_modules.sql` của PCAR-153, đã vào `develop` |
| SPEC, AC14: LINE nhận tin soạn sẵn | Ở mọi thiết bị | Chỉ trên điện thoại và máy tính bảng; trên máy tính, nút LINE mở trang tài khoản có mã QR để khách quét bằng điện thoại, không kèm tin. Bạn đồng ý ngày 2026-12-26; ba ghi vào AC14 | Link có tin soạn sẵn của LINE không chạy trên máy tính |
| `design.md`, USR-INFO02.7 | Tạo khung bản đồ khi khách đã cuộn và khung trong tầm nhìn | Thêm: khi trang đã đứng yên 200 ms | Tạo khung giữa lúc cuộn thì có lần giật (mục Measuring speed and smoothness) |
| `design.md`, ADM-SET03.2, gợi ý của KakaoTalk | "ID của Kênh KakaoTalk." | "ID của Kênh KakaoTalk: phần sau pf.kakao.com/, thường bắt đầu bằng _." | ID tìm kiếm như `@ten` mở ra một trang trống |

Năm đường dẫn admin mà `design.md` đề xuất giữ nguyên: `/pages`, `/pages/:pageId`, `/pages/faq`, `/settings/contact-channels`, `/settings/brand`.

### Dữ liệu và code của api

- **Bảng riêng cho nội dung và kênh** (ADR-0010; mục Database Changes). Trang và FAQ là feature mới `feature/infopage`. Kênh, địa chỉ, giờ, tin nhắn và thương hiệu nằm ở `feature/site`.
- **PCAR-153 đã vào `develop`:** `SecurityConfig` từ chối mọi đường dẫn không khai báo. Task 2 khai báo mọi đường dẫn mới của Epic, nên các Story không sửa file đó.
- **Hai quyền mới,** gán cho vai trò `ADMIN`:

  | Quyền | Module trên admin | Đường dẫn, kể cả `GET` và mọi đường dẫn con |
  |---|---|---|
  | `info-page:manage` | `info-page` | `/api/v1/admin/info-pages`, `/api/v1/admin/faq-items`, `/api/v1/admin/faq-list` |
  | `site-settings:manage` | `site-settings` | `/api/v1/admin/contact-settings`, `/api/v1/admin/brand` |

  Đường dẫn công khai, chỉ `GET`: `/api/v1/info-pages/*`, `/api/v1/faq`. Tải ảnh vẫn dùng quyền `image:upload` có sẵn.
- **Bốn `version` tách nhau** (NFR7): mỗi trang, mỗi câu hỏi, `app.contact_settings.version` cho form kênh, `app.site_settings.brand_version` cho form thương hiệu. Lưu kênh hay thương hiệu không đụng `app.site_settings.version`, là số mà theme dịp lễ đang dùng.
- **`version = 0` nghĩa là chưa ai lưu trên admin** (NFR13). Chỉ lần Lưu trên admin tăng số này. Migration sau này và seed của Development chỉ được sửa dòng còn `version = 0`, và không tăng nó.
- **Ảnh** của trang Giới thiệu và mã QR gắn, thay và gỡ bằng `ImageService.replace` có sẵn, trong cùng transaction với lần lưu. Không đổi API ảnh.
- **Sáu cột kênh cũ là bản chép.** Mỗi lần lưu form kênh, cùng transaction, api ghi lại sáu cột của `app.site_settings` từ bảng kênh: kênh đang bật là giá trị của nó, kênh đang tắt là NULL. api mới không đọc sáu cột này nữa. Có một test so hai nơi sau mỗi kiểu lưu.

### Làm mới web

- **Kênh, tin nhắn, địa chỉ và thương hiệu** dùng tag `brand` đang có: web đọc chúng trong cùng một mục cache với tên thương hiệu.
- **Trang và FAQ** dùng một tag mới `info-pages`. api gửi nó trong một lần gọi riêng, cả sau khi lưu và lúc khởi động (`STARTUP_REQUESTS` thêm một dòng), vì web bản cũ trả 400 cho cả request có tag lạ.
- Web đọc trang và FAQ bằng hàm `'use cache'`, 15 phút mỗi lần, và giữ bản tốt cuối cùng bằng `LastGoodStore` có sẵn: 30 bản cho 5 trang × 6 ngôn ngữ, 6 bản cho FAQ. Chưa có bản nào thì trang trả 500 có `noindex` (NFR4).

### Markdown rút gọn

Không thêm thư viện. Web có một bộ đọc nhỏ trả về cây dữ liệu, và component server dựng cây đó thành phần tử React, nên khách không tải thêm JS. Admin có bản chép của bộ đọc để Xem trước, api có bản Java chỉ tìm và kiểm link. Repo chưa có package chung giữa các app, và thêm package phải sửa `pnpm-workspace.yaml`, file mà không agent nào được sửa. Vì vậy ba bản được giữ giống nhau bằng một bộ ví dụ chung.

Cú pháp là hợp đồng của ba app:

| Cú pháp | Thành |
|---|---|
| `## chữ`, `### chữ` | H2, H3. `#` hay `####` là đoạn văn thường |
| Dòng bắt đầu bằng `- ` hay `* ` | Danh sách chấm, một cấp |
| Dòng bắt đầu bằng `1. ` (1 tới 3 chữ số) | Danh sách số, một cấp |
| Dòng bắt đầu bằng `> ` | Trích dẫn; các dòng liền nhau là một trích dẫn |
| Các dòng khác liền nhau | Một đoạn; xuống dòng một lần thành dấu cách, dòng trống tách đoạn |
| `**chữ**` | Chữ đậm; bên trong có thể có link, không có chữ đậm khác |
| `[chữ](đích)` | Link; chữ của link là chữ thuần |

- Mọi thứ khác, như HTML, ảnh, bảng hay dấu không có cặp, hiện như chữ. Khoảng trắng đầu dòng bị bỏ.
- **Đích của link** thuộc một trong ba dạng:
  - `/đường-dẫn`, không bắt đầu bằng `//` hay `/\`. Web thêm ngôn ngữ của trang, trừ khi đoạn đầu đã là một ngôn ngữ;
  - `https://` có host, không có tên đăng nhập;
  - `mailto:` và đúng một địa chỉ.
- Đích có khoảng trắng, dấu nháy, `<`, `>` hay `\` là sai. api và admin báo lỗi ở ô nội dung; web hiện nó như chữ.
- `{brand}` được thay trong nút chữ sau khi đọc xong, không thay trong đích của link.
- Bộ đọc đi một lượt từ trái sang phải. Khi đã biết không còn dấu đóng thì không tìm lại, nên thời gian tăng tuyến tính (NFR8).
- Mục lục của trang chính sách link tới `#section-1`, `#section-2`… theo thứ tự của các `##`, vì tiêu đề tiếng Hàn, Trung, Nhật không thành slug gọn được.

### Bộ ví dụ chung

Hai file ở gốc repo, test của các app cùng đọc: `e2e/contract/markdown-examples.json` (Task 1 viết; web, admin, api đọc) và `e2e/contract/contact-examples.json` (Story 5 viết; web và admin đọc phần link, api đọc phần giá trị được nhận hay bị từ chối của kênh, email và link bản đồ). CI luôn chạy test của cả ba app, nên sửa một file là cả ba được kiểm lại.

Giá trị trong ví dụ là giả: số thuộc dải 555-01xx, số Việt Nam `84000000001`, miền `.test`.

### Link của từng app

Chỉ `contact-links.ts` của web và bản chép của nó trong admin ("Thử mở") biết các mẫu này:

| Kênh | Link | Tin soạn sẵn |
|---|---|---|
| WhatsApp | `https://wa.me/<số>?text=<tin>` | Có |
| Messenger | `https://m.me/<id>?text=<tin>` | Có |
| LINE, điện thoại và máy tính bảng | `https://line.me/R/oaMessage/%40<id>/?<tin>` | Có |
| LINE, máy tính | `https://line.me/R/ti/p/%40<id>` | Không |
| KakaoTalk | `https://pf.kakao.com/<id>/chat` | Không |
| Zalo | `https://zalo.me/<số>` | Không |
| Gọi điện | `tel:+<số>` | Không |
| WeChat | `/{locale}/contact` khi JS chưa tải; có JS thì mở bảng chọn app | Không |

Kết quả kiểm với tài liệu và với chính các link đó:

- **LINE:** [tài liệu của LINE](https://developers.line.biz/en/docs/messaging-api/using-line-url-scheme/) xác nhận mẫu `oaMessage` cho LINE Official Account, và ghi rằng LINE trên máy tính không nhận các link này. Mở thử từ máy tính, link `oaMessage` về trang chủ line.me, còn link `ti/p` mở trang của tài khoản có mã QR để quét. Vì vậy (bạn đồng ý ngày 2026-12-26) HTML luôn mang link `oaMessage`; khi khách bấm trên máy tính, web đổi sang link `ti/p`. iPad tự nhận là máy Mac, nên web nhận ra nó qua số điểm chạm của màn hình.
- **KakaoTalk:** ID đúng là phần sau `pf.kakao.com/`. Mẫu `/chat` mở đúng Kênh; ID kiểu tìm kiếm trả một trang trống.
- **Zalo:** zalo.me trả trang mở app cho cả số bắt đầu bằng `0` lẫn `84`, và chuyển nguyên số đã gõ vào app, nên không tự đổi dạng. Link của web đổi `84` ở đầu thành `0`, là dạng hue-car-tours ghi đã chạy; mã nước khác giữ nguyên. Tôi không thử với số của người thật. Bạn bấm "Thử mở" với số Zalo thật trước ngày ra mắt.
- **Tin nhắn:** Story 5 thay `{brand}`, thêm dòng tuyến hay tour, rồi `encodeURIComponent`. Chữ của các dòng đó dùng lại chuỗi có sẵn: `MessageBar.message.from`, `.to`, `MessageBar.summary.request`; `TripBooking.message.tour`, `TripBooking.summary.tourRequest`. Tour không có tên tiếng Anh thì không có dòng tóm tắt.

### Nút nổi và bảng chọn app

- **Hai phần JS.** Nút nổi và chỗ giữ trạng thái "bảng đang mở" tải cùng trang, ≤ 3 KB nén. Bảng chọn app là một chunk riêng, ≤ 10 KB nén, tải sau `load` hay khi khách chạm vào nút. Chunk tải lỗi thì nút mở trang Contact (NFR1).
- **Một chỗ giữ trạng thái** ở layout. Nút nổi, "Chat with us" và mọi nút WeChat cùng gọi một hàm mở bảng, gửi kèm `lead_location` và nút đã bấm, để bảng trả focus đúng chỗ và GA4 biết bảng được mở từ đâu.
- **Tin của trang tuyến và tour:** trang tính sẵn tin ở server rồi trao cho bảng qua một component nhỏ. Rời trang thì bảng trở lại tin mở đầu.
- **Ẩn nút nổi** không cần nghe sự kiện cuộn:
  - trang có thanh liên hệ cố định, dưới 900 px: CSS `:has(.ld-contactbar)`;
  - nút gửi của form WhatsApp đang hiện: mỗi form theo dõi nút gửi của mình bằng `IntersectionObserver` và đặt một thuộc tính trên `<html>`; CSS đọc thuộc tính đó. Nút ẩn thì không focus được.
- **Nút dev tools của Next** chuyển sang góc dưới trái (`devIndicators.position: 'bottom-left'`), vì E2E ở máy chạy trên `next dev`.

`lead_location` mới (AC17):

| Mã | Ở đâu |
|---|---|
| `floating_button` | Bảng mở từ nút nổi, USR-BOOK01.1 |
| `about_cta` | Dải kêu gọi của Giới thiệu, USR-INFO01.8 |
| `how_booking_cta` | Dải kêu gọi của Cách đặt xe, USR-INFO03.5 |
| `faq_contact` | Ô "Still have a question?", USR-INFO04.4 |
| `contact_channels` | Thẻ kênh và Copy ID ở Contact, USR-INFO02.4, USR-INFO02.5 |
| `contact_cta` | Dải kêu gọi của Contact, USR-INFO02.8 |

Bảng mở từ header hay menu mobile giữ `header` và `mobile_menu`. Bảng mở từ một nút WeChat giữ mã của chỗ đặt nút đó, như `footer` hay `route_cta`.

### Bản đồ và ảnh mã QR

- Link nhúng phải khớp `^https://www\.google\.com/maps/embed\?pb=[^\s"'<>\\#]+$`, dài tối đa 2.000 ký tự. api, CHECK của DB và web dùng cùng một mẫu. Admin lấy `src` từ mã `<iframe>` bằng `DOMParser`, là cách đọc không tải và không chạy gì.
- "Open in Google Maps" là `https://www.google.com/maps/search/?api=1&query=<địa chỉ>`.
- CSP của web thêm đúng `https://www.google.com/maps/embed` vào `frame-src`.
- Ảnh mã QR hiện rộng 120–160 px, nhưng `next/image` xin `sizes="320px"`: ở màn hình DPR 1 trình duyệt tải bản 384 px, đủ điểm ảnh để giải mã. Test AC24 giải mã đúng bản đó.

### Database Changes

| Migration | Item | Việc |
|---|---|---|
| `V25__create_info_pages_and_contact_settings.sql` | Task 2 | Tạo bảng, thêm cột, chép kênh, thêm quyền |
| `V26__seed_info_page_drafts.sql` | Story 3 | Bản nháp 5 trang × 6 ngôn ngữ |
| `V27__seed_faq_drafts.sql` | Story 4 | Bản nháp 9 câu FAQ × 6 ngôn ngữ |

Epic khác lên trước thì item sau lấy số kế tiếp.

V25, chỉ thêm:

| Bảng hay cột | Nội dung |
|---|---|
| `app.contact_channels` | Khóa `channel` (7 kênh), `value`, `is_enabled`. CHECK định dạng theo loại kênh, và kênh đang bật phải có giá trị |
| `app.contact_settings` | Một dòng: `address`, `map_embed_url`, `reply_from`, `reply_to`, `wechat_qr_image_id`, `version`, `saved_at`. CHECK: giờ có đủ cả hai hay trống cả hai, `reply_to > reply_from`; mẫu link nhúng |
| `app.contact_opening_messages` | Một dòng mỗi ngôn ngữ, 1–300 ký tự; nạp 6 câu của SPEC ở mọi môi trường |
| `app.site_settings` | Thêm `contact_email`, `brand_version` (mặc định 0), `brand_saved_at` |
| `app.info_pages` | Khóa `code` (5 trang), `image_id` (chỉ trang Giới thiệu), `content_updated_at`, `version` |
| `app.info_page_translations` | Khóa (`page_code`, `locale`), `title` ≤ 120, `seo_description` ≤ 160, `body` ≤ 20.000. Cả ba `NOT NULL`: ngôn ngữ chưa có nội dung thì không có dòng |
| `app.faq_items` | `group_code` (4 nhóm), `position`, `is_visible`, `version` |
| `app.faq_translations` | Khóa (`item_id`, `locale`), `question` ≤ 200, `answer` ≤ 2.000; xóa theo câu hỏi |

- Khóa ngoại tới `app.images` là `ON DELETE RESTRICT`. Cột audit, trigger và dòng nhật ký theo mẫu V22 và V23.
- **Chép kênh:** mỗi cột kênh cũ có giá trị thành một kênh đang bật; cột NULL thành kênh tắt không có giá trị. Tên thương hiệu không đổi.
- **Bản trước chạy trên lược đồ mới:** api bản trước đọc `app.site_settings` theo tên cột, và chỉ ghi các cột theme. Nó không thấy bảng mới. Sáu cột kênh cũ vẫn đúng nhờ bản chép ở trên, nên rollback không làm hiện lại kênh bạn đã tắt.
- **Không cột nào bị bỏ trong Epic này.** Sớm nhất là bản release thứ hai có code của Epic này, một Task riêng bỏ sáu cột `whatsapp_number`, `zalo_number`, `phone_number`, `messenger_id`, `kakaotalk_id`, `line_id` và đoạn code chép sang chúng. Bỏ sớm hơn thì rollback về bản trước Epic sẽ lỗi.

Seed của Development, chỉ ghi khi `version = 0`:

- `R__seed_dev_contact_channels.sql` (Task 2): 7 kênh giả, địa chỉ và bản đồ ở Đại Nội Huế, giờ 06:00–22:00, email `.test`, ảnh mã QR. Ảnh mã QR (`db/seed/dev/images/`, key kế tiếp `5eed…0020`) là ảnh dọc như WeChat lưu ra, tạo một lần bằng script không commit, và mã trỏ tới miền `.test`.
- `R__seed_dev_faq.sql` (Story 4): thêm một câu đang tắt và một câu chỉ có tiếng Anh (AC31), id cố định, `ON CONFLICT DO NOTHING`.

### Bản nháp nội dung

- H1, mô tả cho Google, câu dẫn và tiêu đề `##` bản vi và en lấy nguyên văn từ mục SEO của SPEC. Phần còn lại viết theo bảng Điều kiện kinh doanh và chữ của bản vẽ. AI dịch ko, zh, ja, fr từ bản en.
- Test của api đọc DB sau migration và kiểm ở cả 6 ngôn ngữ: đủ 5 trang và 9 câu; số 24 giờ, 30 phút, 60 phút và "không đặt cọc" có ở những trang nhắc tới chúng; mọi link đúng luật và trỏ tới trang có thật; không có số điện thoại, email hay năm.
- PR ghi bảng "điều kiện → trang và câu có nhắc" để reviewer và bạn soát nhanh.

### Testing

- Mỗi AC có một E2E, tên bắt đầu bằng mã AC, và comment đầu file ghi Epic PCAR-152. AC12–AC16 chạy trên Chromium, Firefox và WebKit ở cỡ điện thoại và desktop.
- Test mở app chat chỉ đọc URL của tab mới. Test có bản đồ trả một trang tĩnh cho mọi request tới Google Maps.
- E2E web cần api giả lấy cặp cổng riêng trong `STUB_SITE_PORTS`. Cặp cổng mới bắt đầu từ 3040, vì 3100 và 3101 là cổng của lane kế bên:

  | Cặp | File | Item |
  |---|---|---|
  | 3040 | `info-pages.spec.ts` | Story 3 |
  | 3042 | `faq.spec.ts` | Story 4 |
  | 3044 | `contact.spec.ts` | Story 5 |
  | 3046 | `chat-chooser.spec.ts` | Story 6 |

- Luồng sửa trên admin rồi xem trên web nằm ở `e2e/` gốc: `info-pages.spec.ts`, `faq.spec.ts`, `contact-channels.spec.ts`, `brand.spec.ts`. Mỗi test trả dữ liệu về như cũ.
- AC24 giải mã ảnh mà trình duyệt đã tải bằng `jsqr`, rồi so với nội dung của ảnh tải lên. qa quét thử thêm một ảnh thật mà WeChat lưu ra.

### Measuring speed and smoothness

Tôi đo trang Contact với bản đồ thật một lần, như NFR2 giao: bản build của web, phần chính thay bằng bản vẽ USR-INFO02, Chrome, cùng kiểu cuộn, CPU và mạng như check của CI.

| Cách tạo khung bản đồ | Lần cuộn | Kết quả |
|---|---|---|
| Ngay khi khung vào tầm nhìn, giữa lúc cuộn | 6 | 2 lần không đạt: một lần khung hình 447 ms trên mobile, một lần 94,7% khung hình đúng hạn trên desktop |
| Sau khi trang đứng yên 200 ms | 13 | 12 lần đạt. Lần còn lại có một khung hình 62,5 ms, trước khi bản đồ được tạo |
| Cuộn lại khi bản đồ đã tải xong | 9 | 8 lần đạt; một lần trên mobile còn 88,9% khung hình đúng hạn |

- **Contact giữ ngưỡng chung,** và dùng Google Maps. Khung chỉ được tạo khi trang đứng yên 200 ms, hay khi khách bấm "Show map". Khách lướt qua thì bản đồ không tải.
- **Phần còn lại phải chấp nhận:** trên điện thoại chậm (CPU giảm 4 lần), khách cuộn tiếp đúng lúc bản đồ đang tải thì 4 trên 5 lần trang khựng 0,1–0,5 giây. Chuyện này xảy ra tối đa một lần mỗi lượt xem trang. Muốn hết hẳn thì chỉ tải khi khách bấm "Show map", nhưng AC11 đòi khung tự tải khi cuộn tới.
- Trong CI, `/en/contact` vào `MEASURED_PATHS`; script độ mượt trả trang tĩnh cho Google Maps; stub api trả đủ 7 kênh, địa chỉ, giờ và link nhúng.
- Story 3 và Story 6 thêm chữ và JS vào mọi trang. PR của hai Story ghi số KB nén thêm vào HTML và JS của `/en`, trang tuyến và trang tour, so với NFR1.

## API Contract

Kiểu dưới đây là hợp đồng: api viết record Java theo nó, web parse bằng zod, admin khai kiểu TypeScript trong `api/` của từng feature. Lỗi là problem+json có sẵn, với `code`; lỗi dữ liệu là 400 `VALIDATION_FAILED` với `errors: [{ field, rejectedValue, message }]`, trả mọi lỗi cùng lúc. Admin hiện chữ của chính nó theo `field`.

Kiểu có sẵn dùng lại: `Locale`, `Localized<T>` (đủ 6 ngôn ngữ), `ImageRef` (`key`, `width`, `height`).

```ts
type InfoPageCode = 'about' | 'how-booking-works' | 'cancellation-policy' | 'privacy-policy' | 'terms';
type FaqGroup = 'booking' | 'prices' | 'airport' | 'changes';
type ContactChannel = 'whatsapp' | 'zalo' | 'messenger' | 'kakaotalk' | 'line' | 'wechat' | 'phone';
```

### Cài đặt site công khai, phần thêm (Task 2; web đọc ở Story 5)

`GET /api/v1/site-settings`, chỉ thêm trường. Bốn trường cũ giữ nguyên; `contactChannels` có thêm khóa `wechat`, và chỉ có kênh đang bật:

```ts
interface SiteSettingsAdditions {
  wechatQr: ImageRef | null;               // null khi kênh WeChat đang tắt
  openingMessages: Localized<string>;      // còn nguyên {brand}
  contactInfo: {
    address: string | null;
    mapEmbedUrl: string | null;
    replyHours: { from: string; to: string } | null;   // "HH:mm", giờ Việt Nam
    email: string | null;
  };
}
```

Web coi trường không có là trống, vì api bản trước không trả chúng: không có tin mở đầu thì link mở app không kèm tin.

### Trang thông tin công khai (Story 3)

`GET /api/v1/info-pages/{page}?locale={locale}`

```ts
interface InfoPageResponse {
  page: InfoPageCode;
  locale: Locale;                  // ngôn ngữ được hỏi
  contentLocale: Locale;           // 'en' khi ngôn ngữ được hỏi chưa có nội dung
  locales: Locale[];               // các ngôn ngữ đã có nội dung: hreflang, sitemap
  title: string;                   // title, seoDescription, body còn nguyên {brand}
  seoDescription: string;
  body: string;                    // Markdown rút gọn
  contentUpdatedAt: string;        // ISO 8601
  image: ImageRef | null;          // chỉ trang about
}
```

400 `VALIDATION_FAILED` khi `locale` lạ; 404 `RESOURCE_NOT_FOUND` khi `page` lạ.

### FAQ công khai (Story 4)

`GET /api/v1/faq?locale={locale}`

```ts
interface FaqResponse {
  locale: Locale;
  contentLocale: Locale;           // 'en' khi không câu nào hiện ở ngôn ngữ được hỏi
  locales: Locale[];               // ngôn ngữ có ít nhất một câu đang hiện
  items: { id: string; group: FaqGroup; question: string; answer: string }[];
                                   // chỉ câu đang bật; theo thứ tự nhóm, rồi thứ tự của admin
}
```

Không câu nào đang bật ở cả tiếng Anh thì `items` và `locales` là `[]`; web hiện trang không có câu hỏi, với `noindex`.

### Trang thông tin của admin (Story 7), quyền `info-page:manage`

```ts
interface InfoPageTranslation { title: string; seoDescription: string; body: string }

interface AdminInfoPage {
  page: InfoPageCode;
  image: (ImageRef & { id: string }) | null;
  translations: Localized<InfoPageTranslation | null>;   // null: chưa có nội dung
  contentUpdatedAt: string;
  version: number;
}

interface UpdateInfoPageInput {
  imageId: string | null;          // trang khác about: phải là null
  translations: Localized<InfoPageTranslation | null>;   // en không được null
  version: number;
}
```

| Endpoint | Thành công | Lỗi riêng |
|---|---|---|
| `GET /api/v1/admin/info-pages` | 200 `{ pages: { page; locales: Locale[]; contentUpdatedAt }[]; faqItemCount: number }` | |
| `GET /api/v1/admin/info-pages/{page}` | 200 `AdminInfoPage` | 404 |
| `PUT /api/v1/admin/info-pages/{page}` | 200 `AdminInfoPage` | 400; 404; 409 `OPTIMISTIC_LOCK_CONFLICT` |

`field` là `translations.vi.title`, `translations.vi.seoDescription`, `translations.vi.body` hay `imageId`. Một ngôn ngữ chỉ có một phần thì mỗi ô trống là một lỗi. Mọi lần Lưu được nhận đều đặt lại `contentUpdatedAt`.

### FAQ của admin (Story 8), quyền `info-page:manage`

```ts
interface FaqItemInput {
  group: FaqGroup;
  isVisible: boolean;
  translations: Localized<{ question: string; answer: string } | null>;   // en không được null
}
interface AdminFaqItem extends FaqItemInput { id: string; version: number }
```

| Endpoint | Thành công | Lỗi riêng |
|---|---|---|
| `GET /api/v1/admin/faq-items` | 200 `{ items: AdminFaqItem[] }`, theo thứ tự nhóm rồi thứ tự trong nhóm | |
| `POST /api/v1/admin/faq-items` | 201 `AdminFaqItem`, cuối nhóm | 400; 409 `FAQ_LIMIT_REACHED` khi đã có 60 câu |
| `PUT /api/v1/admin/faq-items/{itemId}` | 200 `AdminFaqItem`; đổi nhóm thì câu về cuối nhóm mới | body thêm `version`; 400; 404; 409 `OPTIMISTIC_LOCK_CONFLICT` |
| `DELETE /api/v1/admin/faq-items/{itemId}` | 204 | 404 |
| `PUT /api/v1/admin/faq-list` | 204 | body `{ items: { id: string; isVisible: boolean }[] }`, đủ mọi câu, mỗi câu một lần; 409 `FAQ_LIST_STALE` khi tập câu khác tập trong DB |

- Thêm, xóa và lưu danh sách khóa cùng một dòng trong DB, nên không vượt 60 câu khi hai tab lưu cùng lúc.
- Lưu danh sách chỉ tăng `version` của câu có `isVisible` đổi. Admin đọc lại danh sách sau mỗi lần lưu.

### Kênh liên hệ của admin (Story 9), quyền `site-settings:manage`

```ts
interface ContactSettingsInput {
  channels: Record<ContactChannel, { value: string | null; isEnabled: boolean }>;
  wechatQrImageId: string | null;
  openingMessages: Localized<string>;
  address: string | null;
  mapEmbedUrl: string | null;      // chỉ URL; admin đã lấy src từ mã iframe
  replyHours: { from: string; to: string } | null;   // bước 30 phút
  version: number;
}
interface AdminContactSettings extends Omit<ContactSettingsInput, 'wechatQrImageId'> {
  wechatQr: (ImageRef & { id: string }) | null;
  savedAt: string | null;          // null khi chưa ai lưu trên admin
}
```

`GET` và `PUT /api/v1/admin/contact-settings`: 200 `AdminContactSettings`; 400; 409 `OPTIMISTIC_LOCK_CONFLICT`. Kênh đang tắt mà có giá trị thì giá trị vẫn phải đúng định dạng. api từ chối mã HTML, không tự lấy `src` ra (AC32).

### Thương hiệu của admin (Story 10), quyền `site-settings:manage`

`GET` và `PUT /api/v1/admin/brand`: 200 `{ brandName: string; email: string | null; version: number; savedAt: string | null }`; body của `PUT` là ba trường đầu; 400; 409 `OPTIMISTIC_LOCK_CONFLICT`. Email là đúng một địa chỉ, không có khoảng trắng, `?`, `&` hay `%`.

### Webhook làm mới của web

`POST /api/revalidate` nhận thêm tag `info-pages`. Dạng request và mã trả về không đổi.

## Task List

Thứ tự build từ trên xuống. "Task n" và "Story n" là số của plan; ba thêm key Jira trước mỗi dòng khi tạo item. Đường dẫn file tính từ `apps/web/` với web, `apps/admin/` với admin, và package `com.tungph7.learnpostgres` với api. Không kể test, CSS module, file ngôn ngữ và các dòng đăng ký route.

- **Số item: 10,** đúng mức "khoảng 6–10" của Epic. Để vậy, Story 4 gộp ba trang chỉ đọc, và Story 5 gộp trang Liên hệ với tin soạn sẵn. Đổi lại, FE của Story 4, 5, 7 và 9 có 7–8 file thay cho mức khoảng 5; phần lớn là component chỉ hiện dữ liệu.
- **Mức:** Task 2 và Story 9 là heavy. Không item nào có effort xhigh hay max: Epic dùng lại API ảnh, không viết phần tải lên mới.
- **Lane:** `runs.agents_per_role` là be-dev 4 và fe-dev 4, và một lần chạy có tối đa 4 lane (`lanes_max`). Các item không chờ nhau build cùng lúc.

### Phase 1: Nền

- [ ] PCAR-155 Task 1: Design system của web và admin, và bộ đọc Markdown · fe-dev · level standard · task: nền dùng chung cho USR-INFO*, USR-BOOK01 và ADM-INFO*, ADM-SET03, ADM-SET04; chưa trang nào dùng tới
  - Các mục "mới" ở Design System của `design.md`:
    - web: `src/styles/tokens.css` (`--chat-wechat`), `src/styles/components.css` (chấm WeChat, nút nổi và bảng chọn app), `src/styles/info.css` (chỉ 7 trang mới import), `src/components/icon.tsx`, `src/components/breadcrumb.tsx`;
    - web, Markdown: `src/lib/markdown/parse-markdown.ts`, `src/components/markdown.tsx`; `e2e/contract/markdown-examples.json` (AC2, NFR8);
    - admin: `src/components/icon/icon.tsx`, `src/components/form/save-bar.tsx` (thanh Lưu dính đáy), `src/components/form/use-unsaved-guard.ts` (hỏi khi rời trang chưa lưu).
  - Component mà chỉ một màn dùng thì làm ở Story của màn đó: tab cấp trang và thanh công cụ Markdown ở Story 7; chip lọc và hộp thoại sửa ở Story 8; ô có tiền tố và bong bóng tin ở Story 9; xem trước header và Google ở Story 10.
  - Cập nhật `docs/design-system/web.md` và `docs/design-system/admin.md`. `design-system.test.ts` kiểm tương phản của chỗ mới ở 4 tổ hợp theme.
  - Test Markdown: mọi ví dụ của bộ chung; 20.000 ký tự `[` và 20.000 ký tự `*` xong trong ≤ 50 ms; `{brand}` có ký tự Markdown không tạo định dạng.
- [ ] PCAR-156 Task 2: Lược đồ, quyền và cài đặt site mới · be-dev · level heavy: quyền và đường dẫn của mọi API mới, và chuyển dữ liệu kênh đang có; sai thì người lạ sửa được số liên hệ, hay kênh bạn đã tắt lại hiện · task: nền dùng chung cho mọi Story; `GET /api/v1/site-settings` chỉ thêm trường, chưa trang nào hiện chúng
  - NFR6, NFR7, NFR12, NFR13; AC30; AC31 (kênh). Mục Database Changes; API Contract "Cài đặt site công khai".
    - `V25__create_info_pages_and_contact_settings.sql`; `R__seed_dev_contact_channels.sql` và ảnh mã QR thử;
    - `common/security/SecurityConfig.java`: hai quyền, năm đường dẫn admin cùng dạng `/**`, hai đường dẫn công khai;
    - `feature/site/repository/SiteSettingsRepository.java`, `feature/site/domain/SiteSettings.java`, `feature/site/dto/SiteSettingsResponse.java`: đọc từ bảng mới.
  - Test:
    - V25 trên DB trống và trên DB ở V24 có kênh; mỗi CHECK từ chối giá trị sai; `RESTRICT` chặn xóa ảnh đang dùng;
    - truy vấn của api bản trước (sáu cột cũ) chạy đúng trên lược đồ mới; seed chạy lại không đè khi `version > 0`;
    - API công khai không có kênh đang tắt, giá trị của nó, hay mã QR khi WeChat tắt;
    - AC30: mọi method của mọi đường dẫn admin mới trả 401 khi không có token, 403 khi thiếu quyền, kể cả `GET` và đường dẫn con.

Task 1 và Task 2 build cùng lúc.

### Checkpoint: Nền

- [ ] `lint`, `typecheck`, `test:coverage`, `build` xanh ở cả ba app.
- [ ] V25 đã chạy trên Development, và footer ở đó vẫn có 6 kênh như cũ.

### Phase 2: Web

- [ ] PCAR-157 Story 3: Trang chính sách và điều khoản, và cột Help ở footer · be-dev, fe-dev (Sub-task) · level standard · seo: USR-INFO05, USR-HOME01
  - AC1, AC2, AC3, AC4 (các link đã có trang), AC5, AC27, AC28, AC31 (5 trang); USR-INFO05.1–USR-INFO05.6, USR-HOME01.18, USR-HOME01.21. API Contract "Trang thông tin công khai".
  - BE:
    - `V26__seed_info_page_drafts.sql`: đủ 5 trang, theo mục "Bản nháp nội dung";
    - `feature/infopage/controller/PublicInfoPageController.java`, `feature/infopage/repository/PublicInfoPageRepository.java`, `feature/infopage/dto/InfoPageResponse.java`;
    - `infrastructure/web/RevalidationTag.java`, `WebRevalidationClient.java`: tag `info-pages`.
  - FE:
    - `src/lib/info-pages/info-page-schema.ts`, `src/lib/info-pages/get-info-page.ts`, `src/lib/site-settings/revalidation.ts`;
    - `src/features/info-pages/components/policy-page.tsx`, và ba `page.tsx` vài dòng ở `src/app/[locale]/`;
    - `src/features/site/model/help-links.ts`, `src/features/site/components/site-footer.tsx`; `src/app/sitemap.ts`.
  - Footer chỉ link tới trang đã có. Mỗi Story sau thêm dòng của trang mình vào `help-links.ts`.
- [ ] PCAR-158 Story 4: Giới thiệu, Cách đặt xe và FAQ · be-dev, fe-dev (Sub-task) · level standard · seo: USR-INFO01, USR-INFO03, USR-INFO04
  - AC4, AC5, AC6, AC7, AC8, AC9, AC27, AC28, AC31 (FAQ); USR-INFO01.1–USR-INFO01.8, USR-INFO03.1–USR-INFO03.5, USR-INFO04.1–USR-INFO04.4. API Contract "FAQ công khai".
  - BE: `V27__seed_faq_drafts.sql`, `R__seed_dev_faq.sql`; `feature/infopage/controller/PublicFaqController.java`, `feature/infopage/repository/PublicFaqRepository.java`, `feature/infopage/dto/FaqResponse.java`.
  - FE:
    - `src/features/info-pages/model/info-sections.ts`: chia nội dung theo `##` và `###` (AC7);
    - `src/features/info-pages/components/about-page.tsx`, `how-booking-page.tsx`, `faq-page.tsx`; `src/lib/info-pages/get-faq.ts`; ba `page.tsx`;
    - `src/lib/seo/structured-data.ts`: `AboutPage`, `primaryImageOfPage`; `src/lib/analytics/lead.ts`; `src/app/sitemap.ts`.
- [ ] PCAR-159 Story 5: Trang Liên hệ, và nút kênh có tin soạn sẵn ở mọi trang · fe-dev · level standard · seo: USR-INFO02, USR-HOME01, USR-ROUT02, USR-TRIP02, USR-TRIP03
  - AC10, AC11, AC14 (nút kênh ngoài bảng chọn app), AC16 (thứ tự và WeChat trong thanh liên hệ), AC17 (Copy ID ở Contact), AC4 (đủ 7 link), AC27, AC28, AC29 (Contact); USR-INFO02.1–USR-INFO02.8, USR-HOME01.15, USR-ROUT02.12, USR-ROUT02.19, USR-ROUT02.21, USR-TRIP02.23, USR-TRIP02.25, USR-TRIP03.22.
    - `src/lib/site-settings/site-settings-schema.ts`, `src/lib/site-settings/contact-links.ts`: mẫu link, ba thứ tự (footer, trang Contact, theo ngôn ngữ), WeChat; `e2e/contract/contact-examples.json`;
    - `src/lib/chat/opening-message.ts`: tin mở đầu, dòng tuyến và tour, dòng tóm tắt tiếng Anh;
    - `src/features/site/components/contact-link.tsx`: WeChat là link tới Contact; LINE trên máy tính;
    - `src/features/contact/components/contact-page.tsx`, `contact-map.tsx`, `copy-id.tsx`; `src/app/[locale]/contact/page.tsx`;
    - sửa nhỏ: `src/config/security-headers.ts`, `src/lib/seo/structured-data.ts` (`ContactPage`), `src/lib/analytics/lead.ts`, các trang gọi `buildContactLinks`; `scripts/perf/measured-pages.cjs`, `smoothness.mjs`, `stub-api.mjs`.
  - Sửa E2E cũ đọc link kênh không có tin (PCAR-8, PCAR-52, PCAR-104). Ba form nhắn WhatsApp giữ nguyên tin.
  - Kiểm: `perf:lighthouse` và `perf:smoothness` đạt ngưỡng chung ở mọi trang đo, cả `/en/contact`.
- [ ] PCAR-160 Story 6: Nút liên hệ nổi và bảng chọn app · fe-dev · level standard · seo: USR-BOOK01, USR-HOME01, USR-ROUT02, USR-TRIP02, USR-TRIP03
  - AC12, AC13, AC14 (trong bảng), AC15, AC16, AC17, AC27, AC29; USR-BOOK01.1–USR-BOOK01.8, USR-HOME01.6, USR-HOME01.30, USR-TRIP02.20, USR-TRIP03.20; NFR1, NFR16, NFR17.
    - `src/features/chat-chooser/model/chat-chooser.ts`: trạng thái chung và hàm mở bảng;
    - `src/features/chat-chooser/components/chat-fab.tsx`, `chat-sheet.tsx`, `page-chat-message.tsx`; `use-hide-chat-fab.ts` cho ba form;
    - sửa nhỏ: `site-header.tsx`, `mobile-menu.tsx`, `contact-link.tsx`, `src/app/[locale]/layout.tsx`, trang tuyến và trang tour, `next.config.ts`.
  - Sửa E2E AC3, AC4, AC6 và AC31 của PCAR-8 theo bảng "Chỗ thay SPEC cũ" của SPEC.
  - Kiểm: số KB thêm theo NFR1; `perf:lighthouse` và `perf:smoothness` đạt ở mọi trang đo.

Story 3 chờ Task 1 và Task 2. Story 4 và Story 5 chờ Story 3, vì cần footer và cách đọc trang của nó, rồi build cùng lúc: hai Story chỉ thêm dòng vào vài file chung (`help-links.ts`, `structured-data.ts`, `sitemap.ts`, `lead.ts`), nên lane vào `develop` sau gộp được ngay. Story 6 chờ Story 5, vì cùng sửa `contact-link.tsx`.

### Checkpoint: Web

- [ ] E2E của AC1–AC17, AC28 và AC29 pass; E2E của các Epic trước vẫn pass.
- [ ] Trên Development, 7 trang trả 200 ở 6 ngôn ngữ, footer có đủ 7 link, và cả 7 kênh hiện.
- [ ] Bạn đọc 5 trang và FAQ ở vi và en, so với bảng Điều kiện kinh doanh của SPEC.

### Phase 3: Admin

- [ ] PCAR-161 Story 7: Sửa trang thông tin trên admin · be-dev, fe-dev (Sub-task) · level standard
  - AC18, AC19, AC5 (lưu bản `ja` rồi web đổi), AC27, AC30; ADM-INFO01.1–ADM-INFO01.5, ADM-INFO02.1–ADM-INFO02.9. API Contract "Trang thông tin của admin".
  - BE: `feature/infopage/controller/AdminInfoPageController.java`; `service/InfoPageService.java`, `service/InfoPageInputRules.java`, `service/MarkdownLinks.java` (đọc bộ ví dụ chung); `repository/InfoPageRepository.java`; dto. Sự kiện sau commit gửi tag `info-pages`.
  - FE, `src/features/info-pages/`: `api/info-pages.ts`; `model/parse-markdown.ts`, `model/info-page-rules.ts`; `components/info-page-list.tsx`, `components/info-page-form.tsx`, `components/markdown-field.tsx` (thanh công cụ, Soạn và Xem trước).
  - `e2e/info-pages.spec.ts` ở gốc: sửa trên admin rồi xem web trong 30 giây.
- [ ] PCAR-162 Story 8: Sửa FAQ trên admin · be-dev, fe-dev (Sub-task) · level standard
  - AC20, AC21, AC27, AC30; ADM-INFO03.1–ADM-INFO03.6. API Contract "FAQ của admin".
  - BE: `feature/infopage/controller/AdminFaqController.java`, `service/FaqService.java`, `service/FaqInputRules.java`, `repository/FaqRepository.java`; dto; hai `ErrorCode` mới.
  - FE, `src/features/faq/`: `api/faq.ts`, `model/faq-rules.ts`, `components/faq-list.tsx` (chip lọc, Lên và Xuống, switch), `components/faq-dialog.tsx`, `components/use-faq-list.ts`.
- [ ] PCAR-163 Story 9: Kênh liên hệ trên admin · be-dev, fe-dev (Sub-task) · level heavy: số sai hay một kênh đã tắt lại hiện thì mất khách, và lần lưu ghi cả hai nơi giữ kênh cùng ảnh mã QR
  - AC22, AC23, AC24, AC25, AC32, AC27, AC30; ADM-SET03.1–ADM-SET03.8. API Contract "Kênh liên hệ của admin".
  - BE: `feature/site/controller/AdminContactSettingsController.java`, `service/ContactSettingsService.java`, `service/ContactSettingsInputRules.java`, `repository/ContactSettingsRepository.java`; dto. Một transaction: bảng kênh, bản chép sáu cột cũ, tin nhắn, địa chỉ, ảnh mã QR (NFR14).
  - FE, `src/features/contact-settings/`: `api/contact-settings.ts`; `model/contact-links.ts`, `model/contact-settings-rules.ts`; `components/contact-settings-form.tsx`, `components/channel-rows.tsx`, `components/opening-message-card.tsx`, `components/address-card.tsx`. Mã QR dùng `ImageUpload` có sẵn, hiện cả ảnh.
  - Test:
    - lưu rồi so bảng kênh với sáu cột cũ; tắt rồi bật lại giữ giá trị; đổi theme dịp lễ và thương hiệu không làm form này nhận 409; một ô sai thì không gì được ghi, cả ảnh;
    - mọi giá trị của AC32 và của `contact-examples.json`; log không có số, ID, địa chỉ hay tin nhắn;
    - AC24 ở `e2e/contact-channels.spec.ts`: tải lên ảnh dọc JPEG và PNG có nền trong suốt, rồi giải mã ảnh web trả.
- [ ] PCAR-164 Story 10: Thương hiệu trên admin · be-dev, fe-dev (Sub-task) · level standard
  - AC26, AC27, AC30; ADM-SET04.1–ADM-SET04.6. API Contract "Thương hiệu của admin".
  - BE: `feature/site/controller/AdminBrandController.java`, `service/BrandService.java`, `repository/BrandRepository.java`; dto.
  - FE, `src/features/brand/`: `api/brand.ts`, `components/brand-form.tsx`, `components/brand-preview.tsx`.

Story 7 chờ Story 3, để E2E có trang web mà xem. Story 8 chờ Story 4 và Story 7: nó dùng tab và `MarkdownLinks` của Story 7. Story 9 và Story 10 chờ Story 5: một bên chép mẫu link và đọc `contact-examples.json`, một bên cần trang Contact để kiểm email. Vì vậy sau Story 3, ba lane chạy Story 4, 5 và 7 cùng lúc; sau Story 5, tới lượt Story 6, 9 và 10.

### Checkpoint: Admin

- [ ] E2E của AC1–AC32 pass; E2E của các Epic trước vẫn pass.
- [ ] Trên Development, bạn sửa một trang, một câu FAQ, một số điện thoại và tên thương hiệu, và web đổi trong 30 giây.
- [ ] qa so 23 artboard với Development ở 1440 px và 390 px.

## New Libraries

- npm jsqr@1.4.0: giải mã ảnh mã QR trong E2E của AC24; devDependency ở gốc repo, không vào app nào. Chưa thư viện nào trong danh sách đã duyệt đọc được mã QR, và `BarcodeDetector` của trình duyệt không có trên Chrome của Windows và Linux.

## Risks and Mitigations

| Risk | Impact | Mitigation |
|---|---|---|
| Rollback làm hiện lại kênh đã tắt | High | Sáu cột cũ chỉ giữ kênh đang bật, ghi cùng transaction; test của Task 2 và Story 9 |
| API mới quên khai báo quyền | High | PCAR-153 chặn đường dẫn không khai báo; test AC30 của Task 2 đi qua mọi đường dẫn và method |
| Link kênh sai mà chỉ biết khi có khách | High | "Thử mở" dùng đúng mẫu link của web. Trước ngày ra mắt bạn bấm thử từng kênh với tài khoản thật, trên một điện thoại và một máy tính |
| GA4 gửi cả tin nhắn khi bật đo "Outbound clicks" (NFR10) | Medium | Bạn tắt mục đó khi tạo property GA4 của Production; ghi vào danh sách việc trước ngày ra mắt |
| Bản nháp ghi sai điều kiện kinh doanh ở một ngôn ngữ | Medium | Test đọc số ở cả 6 ngôn ngữ; bảng điều kiện trong PR; bạn sửa được trên admin trước ngày ra mắt |
| Ba bộ đọc Markdown lệch nhau | Medium | Một bộ ví dụ chung, chạy ở CI của cả ba app |
| Nút nổi hay footer dài thêm làm trang tuyến vượt FCP 1.100 ms (mốc 952 ms) | Medium | Mức KB của NFR1; đo mọi trang ở Story 5 và Story 6 trước khi mở PR |
| Google đổi mẫu link nhúng hay chặn khung | Low | "Open in Google Maps" là link thường; mẫu link nằm ở một chỗ trong mỗi app |
| Story 5 sửa nhiều trang cùng lúc với Story khác | Low | Chỉ Story 4 và Story 7 chạy cùng lúc với nó, và cả hai không sửa các trang cũ |

## Open Questions

Không còn câu hỏi mở. Ngày 2026-12-26 bạn giao làm theo đề xuất, và main session chốt câu Q1 (nút LINE trên máy tính) theo đó. Quyết định nằm ở mục "Link của từng app" và bảng "Chỗ plan khác chữ của SPEC hay `design.md`".
