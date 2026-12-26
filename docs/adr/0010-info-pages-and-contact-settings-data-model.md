# ADR-0010: Trang thông tin lưu Markdown rút gọn, và kênh liên hệ có bảng riêng

> **Epic:** PCAR-152 · **Jira:** [PCAR-152](https://phunghuutung12b4.atlassian.net/browse/PCAR-152)

## Status

Proposed with the plan of PCAR-152; it takes effect when you approve the plan at gate ②

## Date

2026-12-26

## Context

Epic PCAR-152 cho chủ nhà xe sửa trên admin nội dung 5 trang thông tin, FAQ, 7 kênh liên hệ, địa chỉ, giờ trả lời, tin nhắn mở đầu và tên thương hiệu. Hôm nay tên thương hiệu và sáu kênh là cột của dòng duy nhất trong `app.site_settings` (PCAR-8), và chưa có chỗ nào giữ nội dung trang.

Các ràng buộc:

- Tắt một kênh vẫn phải giữ giá trị của nó. api bản trước đọc sáu cột cũ và không biết kênh nào đang tắt, nên sau một lần rollback nó không được hiện lại kênh đã tắt (NFR12 của SPEC).
- Đổi theme dịp lễ, kênh hay thương hiệu không được làm hai form kia báo "đã sửa ở nơi khác" (NFR7).
- Nội dung có tiêu đề, danh sách, trích dẫn và link, sửa trong một ô chữ, ở 6 ngôn ngữ. Web không được chạy HTML mà admin gõ, và không tải thêm JS cho khách (NFR8).
- Từ ngày lên Production, nội dung và số thật nằm trong các bảng này. Đổi cách lưu sau đó là chuyển dữ liệu thật.

## Decision

- **Nội dung lưu nguyên văn dạng Markdown rút gọn** trong `app.info_page_translations.body` và `app.faq_translations.answer`. Mỗi ngôn ngữ có nội dung là một dòng, theo mẫu bảng bản dịch của ADR-0005. DB và API không giữ hay trả HTML. Mỗi app đọc Markdown bằng bộ đọc nhỏ của nó; cú pháp là hợp đồng ghi trong plan của PCAR-152, và một bộ ví dụ chung giữ các bộ đọc giống nhau.
- **`{brand}` được lưu như chữ,** và web thay bằng tên thương hiệu lúc hiện.
- **Mỗi kênh là một dòng** của `app.contact_channels`: tên kênh, giá trị, đang bật hay tắt. Địa chỉ, giờ, link bản đồ và ảnh mã QR nằm ở `app.contact_settings` (một dòng, có `version` riêng). Tin nhắn mở đầu nằm ở `app.contact_opening_messages`, một dòng mỗi ngôn ngữ.
- **Tên thương hiệu ở nguyên `app.site_settings`,** thêm email và `brand_version` riêng.
- **Sáu cột kênh cũ của `app.site_settings` thành bản chép của kênh đang bật,** được ghi trong cùng transaction với mỗi lần lưu. Chúng bị bỏ sớm nhất ở bản release thứ hai có code của Epic này.
- **`version = 0` nghĩa là chưa ai lưu trên admin.** Migration và seed chỉ được sửa dòng còn `version = 0`.

## Alternatives Considered

### Thêm cột "đang bật" cạnh sáu cột cũ của `app.site_settings`
- Pros: ít bảng hơn, không phải chép.
- Cons: api bản trước vẫn đọc giá trị của kênh đã tắt và hiện nó lại sau rollback. Mọi form chung một dòng và một `version`, nên lưu theme làm form kênh báo xung đột.
- Rejected: vi phạm NFR7 và NFR12.

### Một cột JSONB cho cả cài đặt liên hệ
- Pros: thêm kênh không cần migration.
- Cons: DB không kiểm được định dạng từng kênh bằng CHECK dễ đọc, và ảnh mã QR không có khóa ngoại, nên việc dọn ảnh có thể xóa ảnh đang dùng.
- Rejected: mất lớp chặn thứ hai của DB ở chỗ mà giá trị sai làm mất khách.

### Lưu HTML từ một trình soạn thảo trực quan
- Pros: chủ nhà xe thấy ngay định dạng.
- Cons: phải thêm trình soạn thảo và thư viện lọc HTML, và một lỗi lọc là lỗ hổng XSS. Bản vẽ và SPEC chọn ô Markdown.
- Rejected: rủi ro bảo mật và nhiều JS hơn cho cùng nhu cầu.

### Một thư viện Markdown đầy đủ
- Pros: không phải viết bộ đọc.
- Cons: nhận nhiều cú pháp hơn SPEC cho phép (HTML, ảnh, bảng, link tự động), nên phải tắt từng thứ ở web và admin, và api viết bằng Java vẫn cần luật link riêng cho khớp.
- Rejected: phần cần giữ giống nhau là luật, không phải code; bộ ví dụ chung làm việc đó.

### Mỗi khối của trang là một dòng trong DB
- Pros: form có thể có ô riêng cho từng khối.
- Cons: cần nhiều bảng và một form phức tạp cho 5 trang ít khi sửa. SPEC đã chọn chia khối theo tiêu đề `##` và `###` (Q3 của SPEC).
- Rejected: nhiều code hơn mà không thêm giá trị cho khách.

## Consequences

- Thêm một kênh mới là thêm một giá trị vào CHECK của `app.contact_channels` và một mẫu link ở web và admin. Không thêm cột nào.
- Tới khi sáu cột cũ được bỏ, code lưu kênh phải ghi hai nơi, và một test so hai nơi đó.
- Thêm một cú pháp Markdown phải sửa ba bộ đọc và bộ ví dụ chung trong cùng một thay đổi. Nội dung đã lưu có thể đổi cách hiện, nên cú pháp mới phải là chữ hiếm gặp trong nội dung cũ.
- Đổi tên thương hiệu không phải sửa nội dung nào.
- Migration sửa bản nháp phải lọc `version = 0`, nếu không sẽ đè nội dung thật.
- Không có lịch sử sửa. Lấy lại nội dung cũ là lấy từ bản sao lưu DB (NFR15 của SPEC).
