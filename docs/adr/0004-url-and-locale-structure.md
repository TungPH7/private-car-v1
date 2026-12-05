# ADR-0004: Mọi trang của web có tiền tố ngôn ngữ, `/` chuyển vĩnh viễn tới `/en`

> **Epic:** PCAR-8 · **Jira:** [PCAR-8](https://phunghuutung12b4.atlassian.net/browse/PCAR-8)

## Status

Proposed with the plan of PCAR-8; it takes effect when you approve the plan at gate ②

## Date

2026-12-05

## Context

Web có 6 ngôn ngữ (en, vi, ko, zh, ja, fr) và sẽ thêm ngôn ngữ sau. SPEC đã quyết ở cổng ①: ngôn ngữ mặc định `en`, `/` luôn chuyển tới `/en` mà không đoán theo trình duyệt, giữ query; tiếng Trung giản thể ở `/zh` với `hreflang="zh-Hans"`; URL có tiền tố không hỗ trợ ra 404. Đổi cấu trúc URL sau khi Google đã lập chỉ mục làm mất thứ hạng, nên đây là quyết định khó đảo ngược (Ask first của SPEC). ADR này ghi lại cấu trúc cho mọi Epic sau, kể cả slug theo ngôn ngữ mà ADR-0005 lưu.

## Decision

- **Dạng URL:** `/{locale}` rồi slug của ngôn ngữ đó: `/en`, `/en/routes/da-nang-to-hoi-an`, `/ko/routes/<slug tiếng Hàn>`. Segment cố định như `routes` cũng dịch theo ngôn ngữ khi Epic của nó quyết, qua `pathnames` của next-intl. Không dấu `/` cuối, không query trong canonical.
- **Danh sách ngôn ngữ duy nhất:** `src/config/i18n.ts` giữ mã URL, thẻ BCP 47 cho `lang` và `hreflang` (`zh` → `zh-Hans`), `og:locale`, tên của chính ngôn ngữ và font. Route, sitemap, hreflang, bộ chọn ngôn ngữ và ảnh chia sẻ đều đọc từ đây.
- **`/`:** proxy trả 308 tới `/en`, giữ nguyên query. Next-intl tắt nhận diện ngôn ngữ và cookie ngôn ngữ (`localeDetection: false`, `localeCookie: false`, NFR20), và tắt header `Link` alternate vì hreflang nằm trong `<head>`.
- **Đường dẫn khác:** segment đầu không phải ngôn ngữ hỗ trợ, như `/de`, thì proxy rewrite sang `/en/<đường dẫn>` để trang 404 của tiếng Anh trả mã 404. Đường dẫn trong `/{locale}` không có trang thì vào `[locale]/[...rest]`, gọi `notFound()` trước khi stream (ADR-0002).

## Alternatives Considered

### Ngôn ngữ mặc định không có tiền tố (`/` là tiếng Anh)

- Pros: URL tiếng Anh ngắn hơn.
- Cons: hai dạng URL; thêm hay đổi ngôn ngữ mặc định là đổi URL của cả site.
- Rejected: SPEC đã chọn tiền tố cho mọi ngôn ngữ.

### Tên miền con hay tên miền riêng theo ngôn ngữ (`ko.lanterndrivers.com`)

- Pros: nhắm thị trường theo tên miền.
- Cons: mỗi tên miền một chứng chỉ, một property Search Console; tín hiệu SEO chia nhỏ.
- Rejected.

### `/` đoán ngôn ngữ theo `Accept-Language` (302)

- Pros: khách vào thẳng ngôn ngữ của mình.
- Cons: Googlebot chủ yếu gửi tiếng Anh; chuyển hướng thay đổi theo người xem nên không cache được; trái quyết định của SPEC.
- Rejected.

## Consequences

- Thêm ngôn ngữ thứ 7: một dòng trong `src/config/i18n.ts`, một file chuỗi, font nếu cần; sitemap và hreflang tự có.
- Mỗi Epic có trang dịch slug ghi slug theo ngôn ngữ (ADR-0005) và kiểm hreflang trỏ đúng slug của từng ngôn ngữ.
- Đổi tên một slug đã lập chỉ mục cần chuyển hướng 308 từ slug cũ: Epic có slug do admin sửa (F03, F08) làm bảng chuyển hướng.
