# ADR-0003: CSS thuần với token, CSS Modules và hai thuộc tính theme trên `<html>`

> **Epic:** PCAR-8 · **Jira:** [PCAR-8](https://phunghuutung12b4.atlassian.net/browse/PCAR-8)

## Status

Proposed with the plan of PCAR-8; it takes effect when you approve the plan at gate ②

## Date

2026-12-05

## Context

Web và admin có design system riêng, "Lantern Drivers Web" và "Lantern Drivers Admin", với giá trị chính xác trong `design.md`, tên class `ld-*` ở web, và bốn tổ hợp theme: sáng, tối, Giáng sinh sáng, Giáng sinh tối. Cùng lúc:

- Mỗi KB JS và CSS trên web phải trả bằng điểm Lighthouse: Performance ≥ 90 ở mobile, TBT ≤ 300 ms, CSS ≤ 30 KB (AC39, NFR4). Lúc viết ADR này, ngưỡng mobile là Performance ≥ 99 và TBT ≤ 80 ms; bạn nới chúng ngày 2026-12-07 (PCAR-34) thành Performance ≥ 95 và TBT ≤ 300 ms, rồi hạ Performance mobile xuống ≥ 90 ngày 2026-12-08 (PCAR-42), và quyết định dưới đây không đổi.
- Màu nằm ở token, một chỗ duy nhất, để dựng bản cho nhà xe khác bằng cách đổi token (story Thương hiệu, F12).
- Sáng hay tối do từng người xem chọn, lưu ở trình duyệt; theme dịp lễ do chủ dịch vụ chọn, nằm ở api. Trang phải đúng theme ngay từ khung hình đầu (AC18).
- Mọi component mà Epic cần đều có sẵn trong HTML: `<dialog>`, popover, input radio, `role="switch"`.

## Decision

- **Style:** CSS thuần. Token là custom property trong `src/styles/tokens.css` của từng app. Component dùng CSS Modules, hay class `ld-*` dùng chung trong `src/styles/components.css` ở web. `@layer reset, tokens, base, components, utilities` xếp thứ tự. Không Tailwind, không CSS-in-JS.
- **Theme:** hai thuộc tính độc lập trên `<html>`:
  - `data-mode="light|dark"`, do next-themes đặt ở web (thuộc tính `data-mode`, script chống chớp có sẵn của thư viện) và do store theme có sẵn của admin đặt;
  - `data-holiday="default|christmas"`, do server render ở web và do admin đặt theo api.

  `tokens.css` có bốn khối: gốc (sáng, Mặc định), `[data-mode="dark"]`, `[data-holiday="christmas"]`, `[data-holiday="christmas"][data-mode="dark"]`. Theme dịp lễ chỉ đổi nhóm accent và các lớp trang trí (tuyết, quầng màu).
- **UI component:** không thư viện ở Epic này, như Tech Stack của SPEC.

## Alternatives Considered

### Tailwind CSS 4

- Pros: phổ biến, viết nhanh, purge tốt.
- Cons: thêm một hệ tên thứ hai cho cùng các token và class `ld-*` của design system; thêm bước build; class dài trong JSX khó đối chiếu với mã khối của `design.md`.
- Rejected.

### Một thuộc tính `data-theme` gộp (`christmas-dark`), như bảng Design System của `design.md`

- Pros: đúng chữ của `design.md`.
- Cons: sáng/tối biết ở trình duyệt, theme dịp lễ biết ở server. Gộp thì server không render được giá trị cuối, và script chống chớp của next-themes phải biết theme dịp lễ.
- Rejected: hai thuộc tính cho cùng bốn tổ hợp. `docs/design-system/web.md` và `admin.md` ghi tên thuộc tính thật.

### CSS-in-JS (styled-components, Emotion)

- Pros: style cạnh component.
- Cons: JS lúc chạy, xung đột với Server Components và CSP tĩnh.
- Rejected.

## Consequences

- Thêm một theme dịp lễ: một dòng migration (ADR này không đổi), một khối `[data-holiday="<mã>"]` ở `tokens.css` của mỗi app, chuỗi và ảnh xem trước ở admin.
- Bản cho nhà xe khác đổi màu bằng cách đổi `tokens.css`, không sửa component.
- Kiểm tương phản (AC27) chạy trên 4 tổ hợp của hai thuộc tính.
- Khi admin cần widget phức tạp (F10), thư viện không kèm style như React Aria Components vào qua New Libraries của Epic đó, và ADR này vẫn đứng.
