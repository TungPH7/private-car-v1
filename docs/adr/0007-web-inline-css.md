# ADR-0007: Web bật `experimental.inlineCss` của Next, một ngoại lệ của luật "no experimental"

> **Epic:** PCAR-8 · **Jira:** [PCAR-32](https://phunghuutung12b4.atlassian.net/browse/PCAR-32), Task 22 của plan

## Status

Proposed with the plan of PCAR-8, changed on PR #42 of PCAR-32; it takes effect when PR #42 merges into `develop`. Bạn chọn ngoại lệ này ngày 2026-12-07 (Q2 của comment 10907 trên PCAR-32).

## Date

2026-12-07

## Context

- AC39 đòi FCP ≤ 0,9 s ở mobile và ≤ 0,3 s ở desktop, ở trung vị của FCP qua 3 lần đo (NFR1; tới ngày 2026-12-07 là FCP của lần trung vị mà Lighthouse CI chọn). Lúc chọn cờ này, ngưỡng của desktop là 0,2 s và bạn giữ nó. Ngày 2026-12-07, sau lần chạy đầu của check CI (PCAR-34, PR #47), bạn nới ngưỡng desktop lên 0,3 s và giữ 0,9 s của mobile.
- `perf:lighthouse` của PCAR-32 đo trang của Phase 2 với cấu hình mặc định của Next 16.4.6, ngày 2026-12-07:
  - mobile: FCP 912–918 ms, vượt ngưỡng 12–18 ms;
  - desktop: FCP 251–261 ms, vượt ngưỡng 0,2 s lúc đó 51–61 ms.
- Lighthouse chỉ ra 3 file CSS chặn render, tổng 8,9 KB sau nén, và ước bỏ chúng thì FCP ở mobile nhanh hơn 300 ms. Cái tốn là vòng request đi lấy CSS, không phải kích thước của CSS. Ở desktop, không bỏ được vòng request đó thì khó đạt 0,2 s, ngưỡng lúc đó.
- Với ngưỡng mới, cờ này vẫn cần cho mobile: không có cờ, FCP mobile là 912–918 ms, quá 0,9 s; có cờ, lần trung vị mà Lighthouse CI chọn (`'median-run'`) trên runner của CI là 796–808 ms. Ở desktop, cấu hình mặc định cho 251–261 ms ở máy, dưới 0,3 s, nhưng chưa đo không có cờ trên runner của CI; có cờ, CI cho 218–241 ms.
- Web viết CSS thuần, với token, CSS Modules và class `ld-*` (ADR-0003). Next gom chúng thành file CSS và chèn thẻ `<link rel="stylesheet">` vào `<head>`.
- Luật §0.5 [MUST] của `apps/web/docs/coding-conventions/v1/00-tech-stack.md` cấm mọi cờ `experimental.*` ảnh hưởng runtime, vì cờ experimental đổi hành vi giữa các bản patch. Hai ngoại lệ đã duyệt đều không vào runtime. Muốn dùng một cờ experimental thì phải bàn trước, ghi lý do và kế hoạch gỡ.
- Next 16.4.6 có `experimental.inlineCss`: mọi chỗ Next chèn `<link>` cho CSS thì nó viết thẻ `<style>` (`node_modules/next/dist/docs/01-app/03-api-reference/05-config/01-next-config-js/inlineCss.md`).

## Decision

`apps/web/next.config.ts` bật `experimental.inlineCss: true`. Đây là ngoại lệ thứ ba của luật §0.5, và là ngoại lệ đầu tiên vào runtime; luật vẫn cấm mọi cờ experimental khác. Gỡ cờ khi Next đưa tính năng lên bản ổn định, hay khi Next bỏ nó.

## Alternatives Considered

### Giữ `<link>` và nới ngưỡng FCP của AC39

- Pros: không cờ experimental, CSS được cache giữa các trang.
- Cons: đổi SPEC, và trang chậm hơn ở lần xem đầu, là lần Lighthouse đo.
- Rejected: bạn giữ ngưỡng của AC39. Ngày 2026-12-07 bạn nới ngưỡng FCP của desktop lên 0,3 s nhưng giữ 0,9 s của mobile, nên lý do vẫn đứng: không có cờ, FCP mobile là 912–918 ms.

### Gộp CSS thành một file, hay preload nó

- Pros: không cờ experimental.
- Cons: vẫn còn một vòng request chặn render trước khung hình đầu.
- Rejected: không bỏ được cái tốn chính.

### Tự chèn CSS vào `<head>`: đọc file CSS của bản build rồi render `<style>` ở layout

- Pros: không cờ experimental.
- Cons: phải tự tìm file CSS mà Next sinh ra cho từng route, giữ thứ tự `@layer` và tên class băm của CSS Modules, và tắt thẻ `<link>` của Next. Tên và đường dẫn file đổi theo bản Next, nên cách này vỡ dễ hơn chính cờ experimental.
- Rejected.

## Consequences

- Trang không còn chờ vòng request lấy CSS, nên FCP ở mobile và desktop có cơ hội đạt AC39. Task 22b của plan bật cờ, và Task 22a bỏ zod khỏi JS phía khách để TBT đạt.
- CSS đi theo mọi HTML, hai lần: trong thẻ `<style>` và trong payload RSC. Nó không cache được giữa các trang, nên khách quay lại tải lại CSS mỗi lần. Hôm nay đó là khoảng 9 KB nén.
- Ngân sách CSS ≤ 30 KB của NFR4 giữ nguyên. Mỗi item thêm CSS (tuyết của Story 26, kính của Story 27) giữ trong ngân sách đó. Một Epic làm CSS lớn lên nhiều, như trang chủ đầy đủ của lộ trình, xét lại ADR này.
- Cờ áp cho cả app, không chọn được theo trang.
- CSP phải giữ `style-src 'self' 'unsafe-inline'`. Siết CSP của style bằng nonce hay hash là một ADR mới thay ADR này.
- Cờ chỉ chạy ở bản build production. `next dev`, nơi E2E chạy, vẫn dùng `<link>`, nên E2E không kiểm được cờ. Kiểm trên server standalone của `perf:lighthouse`; Development, Staging và Production chạy bản build, nên thấy như nhau.
- Khi điều hướng tới một trang prerender, Next dùng `<link>` để không chép CSS hai lần. Trang của `[locale]` render lúc request (ADR-0002), nên không gặp trường hợp này.
- Mỗi item nâng Next chạy `perf:lighthouse` và kiểm HTML của `/en` không có `<link rel="stylesheet">`. Khi Next đưa tính năng lên bản ổn định, item đó đổi sang tên ổn định và bỏ cờ khỏi danh sách ngoại lệ của §0.5. Khi Next bỏ nó, một ADR mới thay ADR này.
