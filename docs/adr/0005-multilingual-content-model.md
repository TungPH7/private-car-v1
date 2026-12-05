# ADR-0005: Nội dung 6 ngôn ngữ nằm ở bảng bản dịch, mỗi bản dịch có slug riêng

> **Epic:** PCAR-8 · **Jira:** [PCAR-8](https://phunghuutung12b4.atlassian.net/browse/PCAR-8)

## Status

Proposed with the plan of PCAR-8; it takes effect when you approve the plan at gate ②

## Date

2026-12-05

## Context

Các Epic MVP sau (F02 tới F09) lưu nội dung nhập trên admin ở 6 ngôn ngữ: tuyến, tour, xe, tài xế, bài viết, trang thông tin. Mỗi trang có slug theo ngôn ngữ (ADR-0004), title và meta description riêng (mục SEO của SPEC), và có thể chưa dịch xong ở một ngôn ngữ. Đổi cách lưu sau khi đã có dữ liệu thật là migration lớn trên dữ liệu đang chạy, nên quyết một lần cho mọi Epic, ở System Design của PCAR-8. Epic PCAR-8 chưa có bảng nội dung nào: bảng đầu tiên do Epic F03 tạo, theo ADR này.

## Decision

- **Bảng gốc** giữ phần không dịch: id UUIDv7, trạng thái, giá, thứ tự, ảnh, các cột audit của `BaseEntity`.
- **Bảng bản dịch** `<thực thể>_translations`, một dòng cho mỗi (thực thể, ngôn ngữ):
  - khóa chính `(<thực thể>_id, locale)`;
  - `slug` với `UNIQUE (locale, slug)` và CHECK chữ thường, số, gạch ngang;
  - các cột chữ (tên, mô tả, `seo_title`, `seo_description`, nội dung);
  - `status` `DRAFT` hay `PUBLISHED`, và `published_at`.
- **Ngôn ngữ** là bảng tham chiếu `app.locales` (mã URL, thẻ BCP 47, thứ tự), khóa ngoại từ mọi bảng bản dịch. Epic F03 tạo nó, seed 6 dòng khớp `src/config/i18n.ts` của web.
- **Bản dịch thiếu:** trang chỉ có ở các ngôn ngữ có bản dịch `PUBLISHED`. Ngôn ngữ còn lại trả 404, không có trong sitemap hay hreflang. Web không hiện bản tiếng Anh thay chỗ (AC17).
- **API công khai** trả một ngôn ngữ mỗi lần (`?locale=ko`), kèm danh sách slug của mọi ngôn ngữ đã có để dựng hreflang. API của admin trả và nhận đủ các bản dịch.

## Alternatives Considered

### Cột JSONB theo ngôn ngữ (`name jsonb {"en": …, "ko": …}`)

- Pros: một bảng, thêm ngôn ngữ không cần migration.
- Cons: không có `UNIQUE (locale, slug)` thường; khó tìm theo slug bằng index đơn giản; không ràng buộc được bản dịch nào đã duyệt; Hibernate map JSONB thêm phức tạp.
- Rejected.

### Một cột cho mỗi ngôn ngữ (`name_en`, `name_ko`…)

- Pros: đơn giản nhất cho 6 ngôn ngữ.
- Cons: ngôn ngữ thứ 7 là thay đổi lược đồ của mọi bảng.
- Rejected: trái yêu cầu thêm ngôn ngữ sau.

### Bảng chuỗi chung (key, locale, value) cho mọi thực thể

- Pros: một cơ chế duy nhất.
- Cons: mất kiểu và ràng buộc của từng cột; truy vấn một trang phải ghép nhiều dòng.
- Rejected.

## Consequences

- Mỗi thực thể có nội dung dịch có hai bảng và một bộ test cho `UNIQUE (locale, slug)`.
- Thêm ngôn ngữ thứ 7: một dòng `app.locales`, một dòng ở `src/config/i18n.ts` của web, rồi bản dịch nhập trên admin.
- Đổi slug đã `PUBLISHED` ghi slug cũ vào bảng chuyển hướng của Epic đó (ADR-0004).
- Chuỗi giao diện (nút, nhãn) vẫn nằm ở file chuỗi của từng app, không ở DB.
