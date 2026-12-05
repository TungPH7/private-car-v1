# ADR-0002: Web render lúc request, đọc cấu hình môi trường lúc chạy, dữ liệu của api nằm trong cache có tag

> **Epic:** PCAR-8 · **Jira:** [PCAR-8](https://phunghuutung12b4.atlassian.net/browse/PCAR-8)

## Status

Proposed with the plan of PCAR-8; it takes effect when you approve the plan at gate ②

## Date

2026-12-05

## Context

Deployer của kit dựng một image cho mỗi commit và chạy nó ở Development, Staging và Production. Lúc build không có api và không có biến của môi trường. Web lại cần các giá trị khác nhau theo môi trường và theo dữ liệu của api ngay trong HTML đầu tiên:

- URL công khai của môi trường cho canonical, hreflang, sitemap, Open Graph (AC32, AC33). Hiện `NEXT_PUBLIC_SITE_URL` được ghi vào lúc build và mặc định là host Production, nên Development trỏ canonical sang Production (NFR15).
- Cờ lập chỉ mục, mã GA4, Google Ads, Naver (AC34, AC36, NFR15).
- Tên thương hiệu, kênh liên hệ và theme dịp lễ của api, đổi trong 30 giây mà không build lại (AC22, AC30), và trang vẫn trả 200 khi api lỗi (AC25).

Thêm hai ràng buộc của Next 16.4 với Cache Components:

- Một trang prerender lúc build mang giá trị lúc build. NFR5 cấm phục vụ giá trị lấy lúc build.
- `notFound()` chạy sau khi stream bắt đầu thì response vẫn là 200 (tài liệu `streaming.md`, mục "The HTTP contract"). AC5, AC15 cần mã 404 thật.

## Decision

Route `[locale]` của web render lúc request, chặn tới khi có đủ `<head>`, còn dữ liệu của api nằm trong cache `'use cache'` có tag của chính web:

- Layout `[locale]` đặt `export const instant = false` và gọi `await connection()` trước khi đọc biến môi trường. Không route nào của `[locale]` prerender lúc build. `robots.ts`, `sitemap.ts` và `opengraph-image.tsx` cũng gọi `connection()`.
- Biến môi trường của server đọc qua `src/config/env/server.ts` lúc chạy. `NEXT_PUBLIC_SITE_URL` bị thay bằng `SITE_URL`. Không biến `NEXT_PUBLIC_*` nào khác giữa các môi trường.
- `getSiteSettings()` là hàm `'use cache'` có tag `brand` và `holiday-theme`. Nó gọi `GET /api/v1/site-settings` (ADR-0006) với timeout 2 giây, kiểm dữ liệu bằng zod, rồi giữ bản tốt cuối cùng trong bộ nhớ của tiến trình:
  - gọi được: `cacheLife` làm mới sau 900 giây;
  - lỗi: trả bản tốt cuối cùng, hay giá trị mặc định của `src/config/site-defaults.ts` khi chưa có bản nào, với `cacheLife` 60 giây.
- Api gọi `POST /api/revalidate` của web sau mỗi lần đổi, và mỗi lần khởi động. Web gọi `revalidateTag(tag, { expire: 0 })`, nên request kế tiếp lấy giá trị mới.
- Không `<Suspense>` nào bọc phần quyết định mã HTTP. `notFound()` của layout, hay của trang `[...rest]`, chạy trước khi gửi byte đầu tiên, nên ra 404 thật.
- `htmlLimitedBots: /.*/` trong `next.config.ts` tắt việc stream metadata vào `<body>`: metadata luôn nằm trong `<head>` của response, cho mọi trình duyệt và mọi bot.

## Alternatives Considered

### Prerender lúc build, làm mới bằng ISR sau khi deploy

- Pros: HTML có sẵn, TTFB thấp nhất.
- Cons: bản prerender mang URL, cờ lập chỉ mục và thương hiệu của lúc build. Sau mỗi deploy, khách nhận giá trị lúc build cho tới khi có lượt làm mới đầu tiên. Cần cách làm mới lúc khởi động mà Next không có sẵn.
- Rejected: trái NFR5 và NFR15.

### Static shell (PPR) và stream phần đọc cấu hình trong `<Suspense>`

- Pros: giữ static shell, đúng hướng mặc định của Cache Components.
- Cons: `<title>`, canonical và JSON-LD cần URL và tên thương hiệu lúc chạy, nên metadata bị stream sau shell. 404 sau khi stream bắt đầu thành 200 kèm `noindex` (soft 404). Phần đầu trang mang giá trị lúc build.
- Rejected: hỏng AC5, AC15, AC32.

### Gọi api mỗi request, không cache

- Pros: luôn tươi, ít code.
- Cons: mỗi lượt xem trang chờ api; api lỗi là trang chậm 2 giây hay lỗi.
- Rejected: trái NFR3 và AC25.

### Inject cấu hình vào HTML bằng script lúc khởi động container (thay chuỗi trong file build)

- Pros: giữ prerender.
- Cons: sửa file build lúc chạy là cách mong manh, không áp được cho dữ liệu của api đổi trong ngày.
- Rejected.

## Consequences

- Mọi trang của web là HTML dựng lúc request từ dữ liệu trong cache, không gọi api. Mục tiêu ≤ 200 ms ở p95 tại container (NFR3) là ngân sách của mọi Epic sau: trang nào cần dữ liệu khác của api thì đọc qua hàm `'use cache'` có tag, không fetch trong lúc render.
- Cache là của từng tiến trình web, giữ trong bộ nhớ. Mỗi môi trường chạy một container web, nên `revalidateTag` một nơi là đủ. Khi chạy nhiều bản web, phải có cache handler dùng chung, như ghi ở `self-hosting.md` của Next: một ADR mới.
- Mỗi Epic sau thêm tag của dữ liệu nó dùng vào danh sách cho phép của webhook, và api gọi webhook với tag đó sau khi ghi.
- Thêm biến môi trường của server là thêm vào `deploy.yaml` và file secrets, do bạn khai (NFR15), và vào `apps.web.env` của `project.yaml` cho E2E ở máy.
- Bỏ `generateStaticParams` của layout `[locale]`. `next build` không còn liệt kê trang tĩnh nào của `[locale]`, và điều đó là cố ý.
