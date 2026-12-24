# Implementation Plan: Lantern Drivers: nền móng dự án

> **Epic:** PCAR-8 · **Jira:** https://phunghuutung12b4.atlassian.net/browse/PCAR-8 · **Spec:** [spec.md](spec.md) · **System design:** [system-design.md](system-design.md) · **Tasks:** tracked in Jira under PCAR-8

## Overview

Nền móng làm theo bốn phase. Phase 1 dọn hai app mẫu, đặt design system của web và admin, tạo lược đồ của Epic, chuyển đăng nhập của api sang `/api/v1/` và cho web đọc cấu hình lúc chạy. Phase 2 dựng khung web (6 ngôn ngữ, cấu hình thương hiệu từ api, header, sáng/tối, menu mobile, hero, 404), nền SEO, và khung admin. Phase 3 bật hai check chặn của CI, Lighthouse và độ mượt, trên trang đã có đủ head SEO, sau hai Task đưa trang của Phase 2 về dưới ngưỡng tốc độ của AC39. Phase 4, đã nằm dưới hai check đó, làm webhook làm mới, theme dịp lễ, kính và đo lượt liên hệ, là những phần dễ làm tụt tốc độ nhất. Kiến trúc của cả sản phẩm, môi trường, sao lưu, giám sát và Technology Stack ở [system-design.md](system-design.md); lộ trình các Epic MVP ở mục MVP Roadmap dưới đây.

## Architecture Decisions

- **Web render lúc request, dữ liệu api trong cache có tag** (ADR-0002).
  - Layout `[locale]` có `export const instant = false` và gọi `await connection()` trước khi đọc biến môi trường; bỏ `generateStaticParams`.
  - `getSiteSettings()` là hàm `'use cache'`:
    - tag `brand` và `holiday-theme`;
    - timeout 2 giây, kiểm bằng zod;
    - thành công: `cacheLife({ revalidate: 900 })`;
    - lỗi: bản tốt cuối cùng trong bộ nhớ, hay `src/config/site-defaults.ts` khi chưa có bản nào, với `cacheLife({ revalidate: 60, expire: 60 })`.
  - Không `<Suspense>` nào bọc phần quyết định mã HTTP, nên `notFound()` ra 404 thật (AC5, AC15).
  - `next.config.ts` đặt `htmlLimitedBots: /.*/`. Mặc định, Next 16.4 stream metadata vào cuối `<body>` cho mọi trình duyệt trừ bot chỉ đọc HTML; với giá trị này, `<title>`, canonical, hreflang và Open Graph luôn nằm trong `<head>` của response (mục Kiểm của SEO), cho cả Naver và Baidu. Trang đã render chặn, nên không mất gì.
- **Webhook làm mới.**
  - Api gọi `POST {APP_WEB_REVALIDATE_URL}`:
    - sau khi transaction đổi theme commit, bằng `@TransactionalEventListener(AFTER_COMMIT)` chạy bất đồng bộ;
    - và lúc `ApplicationReadyEvent`.
  - Thử lại bằng `RetryTemplate` của Spring Framework 7: tối đa 3 lần trong 30 giây (NFR5). Hết lượt thì log ERROR.
  - Web so secret bằng `crypto.timingSafeEqual`, chỉ nhận tag trong danh sách cho phép, rồi gọi `revalidateTag(tag, { expire: 0 })` để request kế tiếp lấy giá trị mới (NFR12).
- **Định tuyến** (ADR-0004).
  - `proxy.ts`:
    - `/` trả 308 tới `/en` và giữ query;
    - segment đầu không phải ngôn ngữ hỗ trợ thì rewrite sang `/en/<đường dẫn>`;
    - đường dẫn có ngôn ngữ thì đi tiếp.
  - Next-intl: `localeDetection: false`, `localeCookie: false`, `alternateLinks: false`.
  - `[locale]/[...rest]/page.tsx` gọi `notFound()`.
  - Danh sách ngôn ngữ duy nhất ở `src/config/i18n.ts`: mã URL, thẻ BCP 47 (`zh` → `zh-Hans`), `og:locale`, tên tự gọi.
- **Theme** (ADR-0003). `<html>` có `data-mode` (next-themes, `attribute="data-mode"`, `enableSystem`) và `data-holiday` (server render từ `getSiteSettings()`). Admin đặt `data-mode` từ store theme có sẵn và `data-holiday` từ `GET /api/v1/site-settings`. `tokens.css` của mỗi app có bốn khối cho bốn tổ hợp.
- **Font** (NFR4).
  - Zalando Sans variable qua `next/font/google`:
    - `subsets: ['latin']` nên chỉ file latin được preload;
    - latin-ext và vietnamese vẫn tải theo `unicode-range`;
    - `display: 'swap'` với font dự phòng có số đo khớp, khai tay trong `base.css`, vì Next 16.4.6 không có số đo của Zalando Sans: face `'Zalando Sans Fallback'` trên `local('Arial')`, và `fonts.ts` tắt `adjustFontFallback`. Bốn giá trị và cách tính ở `docs/design-system/web.md`;
    - Lighthouse thấy CLS lớn hơn 0 vì đổi font thì đổi sang `display: 'optional'`.
  - Chữ Hàn, Nhật, Trung dùng font của máy; web không tải file font CJK nào (AC16, bạn chọn ngày 2026-12-06):
    - lý do: next/font đưa CSS của mọi font một module khai vào CSS của mọi trang nạp module đó, và CSS của mỗi font Noto khoảng 60 KB sau nén. Nạp ở layout thì vượt ngân sách CSS của NFR4; nạp riêng ở trang của ngôn ngữ đó thì `/ja` chặn render thêm khoảng 30 KB CSS, rủi ro cho FCP ≤ 0,9 s của AC39;
    - chồng font ở `tokens.css`, mỗi chồng mở đầu bằng `var(--font-zalando-sans, 'Zalando Sans'), 'Zalando Sans Fallback'` cho chữ Latin và số:
      - `--font-sans-ko`: `'Apple SD Gothic Neo', 'Malgun Gothic', 'Noto Sans CJK KR', 'Noto Sans KR', sans-serif`;
      - `--font-sans-ja`: `'Hiragino Sans', 'Hiragino Kaku Gothic ProN', 'Yu Gothic', Meiryo, 'Noto Sans CJK JP', 'Noto Sans JP', sans-serif`;
      - `--font-sans-zh`: `'PingFang SC', 'Hiragino Sans GB', 'Microsoft YaHei', 'Noto Sans CJK SC', 'Noto Sans SC', sans-serif`;
    - iOS và macOS có Apple SD Gothic Neo, Hiragino, PingFang; Windows có Malgun Gothic, Yu Gothic, Meiryo, Microsoft YaHei; Android có Noto Sans CJK;
    - `base.css` chọn chồng theo `:lang()`, như Task 1 đã làm; không trang nào gắn class font theo ngôn ngữ;
    - kiểm AC16: E2E đọc `font-family` tính ra ở `/ko`, `/zh`, `/ja`, `/en`, và thấy trang không tải file font nào ngoài Zalando Sans. Runner Linux có thể thiếu font CJK, nên E2E không chụp ảnh để tìm ô vuông; QA xem bằng mắt trên trình duyệt có font CJK của hệ điều hành;
    - ảnh chia sẻ vẫn dùng font Noto, tải ở server (mục Ảnh chia sẻ).
  - Admin tự host Zalando Sans variable, không qua gói npm:
    - ba file woff2 của Google Fonts, latin, latin-ext và vietnamese, ở `apps/admin/src/assets/fonts/zalando-sans/`, kèm `OFL.txt` của font;
    - nguồn: CSS2 API `https://fonts.googleapis.com/css2?family=Zalando+Sans:wght@400..800` (file bản `v3`, khoảng 38, 19 và 9 KB) và `ofl/zalandosans/OFL.txt` của repo `google/fonts`. Giữ nguyên file như Google phát hành, không tự cắt subset hay sửa: "Zalando" là Reserved Font Name của OFL, nên bản tự sửa không được mang tên đó;
    - ba `@font-face` trong `src/styles/global.css` chép `unicode-range` mà CSS2 API trả, với `font-weight: 400 800`, `font-display: swap` và `url()` tương đối. Vite băm tên file và đưa vào `dist/assets/`, nên trình duyệt không gọi Google, và CSP `default-src 'self'` của Task 19 không cần host nào cho font;
    - `docs/design-system/admin.md` ghi URL nguồn, bản `v3` và ngày lấy file, thay cho phiên bản của gói. Đổi bản font là chép lại cả bốn file.
- **CSS và JS phía khách của web** (AC39, NFR4; bạn chọn ngày 2026-12-07).
  - CSS nội tuyến (ADR-0007): `next.config.ts` bật `experimental.inlineCss`. Next viết CSS vào thẻ `<style>` trong `<head>` thay cho `<link rel="stylesheet">`, nên trang không chờ một vòng request lấy CSS chặn render (FCP ≤ 0,9 s ở mobile và ≤ 0,3 s ở desktop của AC39; không có cờ, FCP mobile là 912–918 ms).
    - Đây là ngoại lệ thứ ba của luật "no experimental" §0.5 [MUST] trong `apps/web/docs/coding-conventions/v1/00-tech-stack.md`, và là ngoại lệ đầu tiên vào runtime. Gỡ cờ khi Next đưa tính năng lên bản ổn định, hay khi Next bỏ nó.
    - CSS đi theo mọi HTML, hai lần (trong `<style>` và trong payload RSC), và không cache được giữa các trang. Ngân sách CSS ≤ 30 KB của NFR4 giữ nguyên; item nào thêm CSS (tuyết, kính) giữ trong ngân sách đó.
    - CSP giữ `style-src 'self' 'unsafe-inline'`: item nào sửa CSP (Story 28) không bỏ nó.
    - Cờ chỉ chạy ở bản build production; `next dev`, nơi E2E chạy, vẫn dùng `<link>`. Kiểm CSS nội tuyến trên server standalone của `perf:lighthouse`.
  - Không chunk JS phía khách nào chứa zod. Ở web, zod chỉ chạy ở server: kiểm response của api và biến môi trường.
    - File mà client component nạp lấy kiểu từ file có zod bằng `import type { … }`. Tsconfig bật `verbatimModuleSyntax`, nên `import { type … }` vẫn chạy module, kéo cả zod theo.
    - Code chạy ở client đọc `process.env.NODE_ENV`, không đọc `clientEnv` (t3-env dùng zod).
    - Kiểm bằng `node .ai-orchestrator/scripts/run.mjs web analyze:output`: không chunk client nào có zod.
- **Máy yếu và kính** (NFR8). Một script nội tuyến < 1 KB trong `<head>` đặt `ld-solid` trên `<html>`. CSS của kính có `@supports not (backdrop-filter: blur(1px))` và `@media (prefers-reduced-transparency: reduce), (prefers-reduced-motion: reduce)` cho nền đặc.
- **Kênh liên hệ** (NFR11). Web dựng link theo mẫu cố định trong `src/lib/site-settings/contact-links.ts`:

  | Kênh | Mẫu link |
  |---|---|
  | `whatsapp` | `https://wa.me/<số>` |
  | `zalo` | `https://zalo.me/<số>` |
  | `messenger` | `https://m.me/<id>` |
  | `kakaotalk` | `https://pf.kakao.com/<id>` |
  | `line` | `https://line.me/R/ti/p/@<id>` |
  | `phone` | `tel:+<số>` |

  Giá trị sai định dạng thì bỏ kênh đó. F05 xét lại mẫu của KakaoTalk và LINE khi có tài khoản thật.
- **GA4 và Google Ads** (AC36–AC38, NFR21).
  - Loader là client component, chỉ render khi server có mã. Sau sự kiện `load` và `requestIdleCallback`, nó:
    - đặt `gtag('consent', 'default', …)` "denied" cho các nước EEA, `GB`, `CH`, và "granted" ở nơi khác;
    - rồi chèn `gtag.js`.
  - Nếu `perf:lighthouse` cho thấy `gtag.js` làm trang tụt dưới ngưỡng mobile của AC39 (Performance ≥ 85, TBT ≤ 300 ms; xem dòng rủi ro đầu tiên của Risks and Mitigations) dù đã chờ `load` và lúc trình duyệt rảnh, loader tải `gtag.js` ở tương tác đầu tiên (chạm, cuộn, phím) hay 5 giây sau `load`, cái nào đến trước (bạn đồng ý ngày 2026-12-05). Bấm kênh liên hệ là một tương tác, nên `generate_lead` không mất. `page_view` của khách rời trang trong 5 giây đầu mà không chạm gì thì mất, nên số phiên trên GA4 thấp hơn thật một chút.
  - `generate_lead` đi qua `track()` của `src/lib/analytics`. Link kênh mở ngay; sự kiện vào `dataLayer` và gửi bằng beacon.
  - CSP thêm đúng các host của hướng dẫn CSP của Google cho GA4 và Google Ads.
- **Ảnh chia sẻ.** `[locale]/opengraph-image.tsx` dựng PNG 1200 × 630 lúc request bằng `ImageResponse`, tên thương hiệu từ `getSiteSettings()`.
  - Font của ảnh tải từ Google Fonts CSS2 API với tham số `text=` (chỉ các ký tự của ảnh), ở server, trong hàm `'use cache'` theo ngôn ngữ.
  - Tải font lỗi thì trả 503 không cache, để crawler hỏi lại. Đây là request duy nhất tới Google từ server; trình duyệt không gọi Google để lấy font.
- **Admin cấu hình lúc chạy** (NFR15). Caddyfile của admin trả `GET /runtime-config.json` `{ "webUrl": "{$WEB_PUBLIC_URL}" }` cho nút "Xem trên web" (AC11). Caddyfile cũng thêm header bảo mật của NFR13, `X-Robots-Tag: noindex` và `/robots.txt` chặn mọi crawler (AC35).
- **Package của api.**
  - `com.tungph7.learnpostgres.feature.site` gồm `controller`, `service`, `repository` (JDBC như bảng tham chiếu của V20) và `dto`.
  - `com.tungph7.learnpostgres.infrastructure.web` giữ client gọi webhook của web.
- **Version của api trong URL** (ADR-0006).
  - Mọi endpoint của api nằm dưới `/api/v1/`, viết thẳng trong `@RequestMapping` của controller. Chưa bật `spring.mvc.apiversion` khi mới có một bản. `/robots.txt` của api, `/actuator/**` và Route Handler `/api/revalidate` của web không có version.
  - `SecurityConfig`: matcher của endpoint PCAR-8 và của đăng nhập đứng trước matcher `/api/**`, vì matcher đó còn mở cho các feature mẫu. Đặt sau nó thì `PUT /api/v1/site-settings/holiday-theme` mở cho mọi người.
  - Đăng nhập và tài khoản của PCAR-4 đổi theo kiểu mở rộng rồi thu hẹp, nên admin đăng nhập được ở mọi thời điểm, kể cả giữa hai lần merge và sau một lần rollback:
    - Task 4 cho api nhận cả đường dẫn mới và đường dẫn cũ;
    - Task 6 đổi admin sang đường dẫn mới;
    - Epic "Gỡ feature mẫu của api, bước 1" của lộ trình gỡ đường dẫn cũ (mục MVP Roadmap).
  - Admin giữ `VITE_API_URL` là `/api`; mỗi đường dẫn trong `src/lib/api/endpoints.ts` bắt đầu bằng `/v1/`. Web gọi `${API_URL}/api/v1/...`.
- **Kiểu dữ liệu giữa api và client.** Repo không có gói kiểu dùng chung giữa Java và TypeScript.
  - Api giữ record Java; integration test của api kiểm JSON đúng hình của API Contract.
  - Web và admin kiểm response bằng schema zod viết theo API Contract, coi đó là dữ liệu chưa tin. Lệch hình thì test của bên đó đỏ.

### Database Changes

Một migration chỉ thêm, `apps/api/src/main/resources/db/migration/V21__create_site_settings_and_holiday_themes.sql` (Task 3):

| Đối tượng | Nội dung |
|---|---|
| `app.holiday_themes` | `code VARCHAR(32) PK` (CHECK `^[a-z][a-z0-9-]*$`), `theme_group VARCHAR(16)` (CHECK `YEAR_ROUND`, `HOLIDAY`), `position SMALLINT UNIQUE`. Seed `('default','YEAR_ROUND',1)`, `('christmas','HOLIDAY',2)` |
| `app.site_settings` | `id SMALLINT PK DEFAULT 1 CHECK (id = 1)`; `brand_name VARCHAR(60) NOT NULL` (CHECK không trống); `holiday_theme_code VARCHAR(32) NOT NULL REFERENCES app.holiday_themes`; `holiday_theme_changed_at TIMESTAMPTZ NOT NULL DEFAULT now()`; `whatsapp_number`, `zalo_number`, `phone_number VARCHAR(15) NULL` (CHECK `^[1-9][0-9]{6,14}$`); `messenger_id`, `kakaotalk_id`, `line_id VARCHAR(64) NULL` (CHECK `^[A-Za-z0-9._-]+$`); `updated_at`, `updated_by`, `version`. Seed một dòng `(1, 'Lantern Drivers', 'default')`, không kênh nào |
| `app.holiday_theme_changes` | `id UUID PK DEFAULT app.gen_uuid_v7()`, `changed_by UUID NOT NULL REFERENCES app.users`, `changed_at TIMESTAMPTZ NOT NULL DEFAULT now()`, `from_code`, `to_code VARCHAR(32) NOT NULL REFERENCES app.holiday_themes`; index `(changed_at DESC)` |
| `app.permissions` | Dòng `('holiday-theme:update', 'holiday-theme', 'PUT', '/api/v1/site-settings/holiday-theme', 'Đổi theme dịp lễ')` |
| `app.role_permissions` | Dòng `('ADMIN', 'holiday-theme:update')` |
| `app._app_migration_log` | Một dòng ghi chú, như V20 |

- **Seed của Development** (NFR19): `apps/api/src/main/resources/db/seed/dev/R__seed_dev_contact_channels.sql`, một repeatable migration chỉ chạy khi `application-dev.yml` thêm `classpath:db/seed/dev` vào `spring.flyway.locations`. Giá trị là số và ID hư cấu, không thuộc ai:
  - WhatsApp, Zalo và gọi điện: `15555550100`, `15555550101`, `15555550102` (dải 555-01xx dành cho phim ảnh);
  - Messenger, KakaoTalk, LINE: `lanterndrivers.test`.

  Staging và Production không có location đó, nên mọi kênh trống (AC31). Seed chạy trên Development vì file secrets của Development đặt `SPRING_PROFILES_ACTIVE=dev`, của Staging `staging`, của Production `prod` (bạn đồng ý ngày 2026-12-05; dòng `SPRING_PROFILES_ACTIVE` ở mục Environment Variables).
- **Tương thích với bản trước** (NFR18). V21 chỉ tạo bảng và thêm dòng:
  - bản trước chạy trên lược đồ mới không biết tới các bảng đó;
  - sau một lần rollback, các bảng nằm yên, và token mới có thêm authority `holiday-theme:update` mà bản cũ không dùng.

  Lược đồ của Epic này không có bước contract; đường dẫn cũ của đăng nhập có bước thu hẹp riêng (ADR-0006). Xóa bảng của feature mẫu là Epic "Gỡ feature mẫu của api" trong lộ trình: bản release R1 gỡ code và endpoint, bản R2 sau đó mới có migration xóa bảng.

### Environment Variables

Đọc lúc chạy (NFR15). Trước khi item ghi ở cột "Item" lên Development, bạn khai tên biến ở `env:` của app trong `.ai-orchestrator/deploy.yaml` và đặt giá trị trong `/etc/ao/secrets/private-car-v1/<môi trường>.env` của cả ba môi trường. E2E ở máy và lane đọc biến từ `apps.<app>.env` của `.ai-orchestrator/project.yaml`, cũng do bạn sửa (agent không được sửa `.ai-orchestrator/**`).

| Biến | App | Development / Staging / Production | `project.yaml` (máy dev, E2E) | Item |
|---|---|---|---|---|
| `SITE_URL` | web | `https://private-car-v1-dev.ao.t2g.io.vn`, `https://private-car-v1-staging.ao.t2g.io.vn`, `https://private-car-v1.ao.t2g.io.vn` | `http://localhost:3000`, thay `NEXT_PUBLIC_SITE_URL` | Task 7 |
| `NEXT_PUBLIC_SITE_URL` | web | Bỏ | Bỏ, thay bằng `SITE_URL` | Task 7 |
| `AUTH_SECRET` | web | Bỏ khỏi `deploy.yaml` và file secrets | Không có | Task 5 |
| `SITE_INDEXING` | web | Không đặt ở cả ba tới ngày ra mắt; chỉ đúng `true` mới bật | `true` | Story 16 |
| `NAVER_SITE_VERIFICATION` | web | Chỉ Production, ngày ra mắt | Không có | Story 15 |
| `REVALIDATE_SECRET` | web, api | Chuỗi ngẫu nhiên ≥ 32 byte, một giá trị cho cả web và api của một môi trường | Một giá trị chỉ dùng ở máy, ≥ 32 ký tự, ở cả `apps.web.env` và `apps.api.env` | Story 25 |
| `APP_WEB_REVALIDATE_URL` | api | `http://web:3000/api/revalidate` (alias mạng của deployer, như `api:3001` mà Caddyfile của admin dùng) | `http://localhost:3000/api/revalidate` | Story 25 |
| `GA4_MEASUREMENT_ID` | web | Trống ở Development và Staging; Production chỉ khi trang Privacy (F09) đã lên | `G-TEST000000` | Story 28 |
| `GOOGLE_ADS_ID` | web | Như `GA4_MEASUREMENT_ID` | `AW-000000000` | Story 28 |
| `WEB_PUBLIC_URL` | admin | URL công khai của web cùng môi trường, như `SITE_URL` | `http://localhost:3000` | Task 19 |
| `SPRING_PROFILES_ACTIVE` | api | Đã có ở `deploy.yaml`. Giá trị `dev`, `staging`, `prod`; nếu Development đang dùng profile khác, bạn đổi thành `dev` | Không có: api chạy profile `dev` khi biến không đặt (`application.yml`) | Task 3 |

- **Biến thiếu hay sai định dạng:**
  - `SITE_URL` thiếu: web không khởi động, deployer thấy ngay qua smoke test;
  - `SITE_INDEXING` lạ: coi là tắt;
  - mã GA4 hay Google Ads sai định dạng: coi như không có, và log WARN;
  - `REVALIDATE_SECRET` thiếu hay dưới 32 byte: web trả 503 cho mọi lần gọi webhook, api không gọi; cả hai log ERROR lúc khởi động. Trang vẫn chạy và tự làm mới sau 15 phút.

### Testing

- Mỗi item viết test theo TDD (Vitest ở web và admin, JUnit và Testcontainers ở api), và một E2E cho mỗi AC nó nhận, tên bắt đầu bằng mã AC (Testing Strategy của SPEC).
- **Trình duyệt:** spec E2E của AC7 và AC28 đặt `test.use({ browserName })` cho Chromium, Firefox và WebKit. Máy chạy E2E cần `pnpm exec playwright install firefox webkit`.
- **E2E ở máy và E2E trên môi trường:** ở máy, `project.yaml` bật cờ lập chỉ mục và đặt mã GA4 giả, còn Development thì tắt cờ và không có mã. Vì vậy:
  - AC32, AC33, AC36 và luồng qua hai app (AC22, AC23) có tag `@local`;
  - AC34 và AC37 chỉ chạy trên môi trường, bỏ qua khi không có `E2E_BASE_URL`;
  - unit test của web phủ cả hai nhánh của cờ và của mã GA4;
  - E2E chặn mọi request tới host của Google bằng `page.route` và đọc `dataLayer`, nên không test nào gửi số liệu thật (Boundaries của SPEC).
- **Theme qua hai app** (AC22, AC23): `e2e/holiday-theme.spec.ts` ở gốc đăng nhập admin bằng tài khoản quản trị đầu tiên của ADR-0001, đổi theme, rồi chờ tối đa 30 giây cho web.

### Measuring speed and smoothness

Hai script của web, chạy ở máy bằng `node .ai-orchestrator/scripts/run.mjs web perf:lighthouse` và `… web perf:smoothness` sau `… web build`, và trong CI.

- **Server đo:** bản build standalone của web, chép `.next/static` và `public` vào cạnh nó như `apps/web/Dockerfile`, chạy bằng `node .next/standalone/apps/web/server.js` với `SITE_URL`, `SITE_INDEXING=true` và mã GA4, Google Ads giả.
  - `API_URL` trỏ tới `scripts/perf/stub-api.mjs`, một server Node nhỏ trả `GET /api/v1/site-settings` theo API Contract, với đủ 6 kênh. Trang được đo có đủ nút như thật, và job CI không cần Postgres.
- **Lighthouse** (NFR1, AC39, AC41): `apps/web/lighthouserc.cjs` và `lighthouserc.desktop.cjs`.
  - Trang `/en` và `/ja`, 3 lần mỗi preset.
  - Điểm và chỉ số assert với `aggregationMethod: 'median'`: trung vị của từng điểm, từng chỉ số qua 3 lần, tính riêng cho mỗi cái, nên một chỉ số đạt khi ít nhất 2 trong 3 lần đạt. Không dùng `'median-run'`: Lighthouse CI chọn lần đó theo FCP và TTI, không theo điểm, và ở CI của 1e7a385 nó chọn lần mobile `/ja` tệ nhất (Performance 91 trong 91, 97, 99) nên check đỏ dù trang không đổi (bạn chọn ngày 2026-12-07).
  - Audit chỉ có đạt hay không assert với `aggregationMethod: 'pessimistic'`, phải đạt ở cả 3 lần: Crawling & Indexing, Content best practices, Accessibility.
  - Nếu Google trả lỗi cho mã giả (NFR1), làm console có lỗi hay Best Practices dưới 100, lần đo chặn các URL gửi số liệu (`/g/collect`, `googleads.g.doubleclick.net`) bằng `blockedUrlPatterns` của Lighthouse mà vẫn tải `gtag.js`. Nếu vẫn còn lỗi, bạn tạo một property GA4 thử, không ai xem, và CI dùng mã của nó: mã đo không phải secret (bạn đồng ý ngày 2026-12-05).
  - Báo cáo của cả 3 lần ghi vào `.lighthouseci/`. Bảng số đo của job CI in trung vị của từng điểm, từng chỉ số và của `benchmarkIndex`, như lúc assert, nên các ô của một dòng có thể đến từ những lần khác nhau.
- **Độ mượt** (NFR2, AC40): `scripts/perf/smoothness.mjs` và `scripts/perf/trace-frames.mjs`.
  - Playwright mở Google Chrome bản ổn định (`channel: 'chrome'`). Mobile: CDP `Emulation.setCPUThrottlingRate` 4, 4G, 390 × 844. Desktop: Wi-Fi, 1440 × 900.
  - Cả hai cuộn bằng bánh xe chuột, `Input.synthesizeScrollGesture` với `gestureSourceType: 'mouse'` (AC40, NFR2): cử chỉ chạm tổng hợp không cuộn được trang trên Chrome cho Windows (PCAR-33, PR #43).
  - Cuộn từ đầu tới cuối trang, ghi trace với `devtools.timeline` và `disabled-by-default-devtools.timeline.frame`.
  - Từ trace, script đếm khung hình trễ hay bị bỏ, khoảng cách lớn nhất giữa hai khung hình (khựng > 100 ms) và khung hình dài nhất (giật > 50 ms).
  - 3 lần, lần nào cũng phải đạt. Trace không có sự kiện khung hình nào thì check fail, không pass im lặng.
  - Trace ghi vào `.perf-traces/`.
- **CI** (Task 24): một job `perf` trong `.github/workflows/ci.project.yml` build web, chạy hai script và đưa `.lighthouseci/`, `.perf-traces/` lên làm artifact. Merge-gate chỉ merge khi mọi check xanh, nên PR có check đỏ không merge được (AC39).

## API Contract

Mọi endpoint của api có tiền tố `/api/v1/` (ADR-0006). Lỗi của api là `application/problem+json` như mọi endpoint có sẵn: `{ type, title, status, detail, instance, code, correlationId }`, với `code` của `ErrorCode`. Thời điểm là chuỗi ISO-8601 UTC.

### Cài đặt site: `apps/api/src/main/java/com/tungph7/learnpostgres/feature/site/controller/SiteSettingsController.java`, `apps/web/src/lib/site-settings/get-site-settings.ts`, `apps/admin/src/features/site-settings/api/get-site-settings.ts`

Story 9 làm endpoint, Story 26 thêm theme vào cách web và admin dùng nó.

`GET /api/v1/site-settings`: công khai, không cần token (NFR10).

```ts
type ContactChannel = 'whatsapp' | 'zalo' | 'messenger' | 'kakaotalk' | 'line' | 'phone';

interface SiteSettingsResponse {
  brandName: string;                 // 1–60 ký tự
  holidayTheme: string;              // mã của danh mục theme, như "default", "christmas"
  contactChannels: Partial<Record<ContactChannel, string>>;
  // chỉ kênh có giá trị; số: chữ số E.164 không dấu "+" (whatsapp, zalo, phone);
  // ID: [A-Za-z0-9._-]{1,64} (messenger, kakaotalk, line)
  updatedAt: string;                 // lần đổi gần nhất của theme hay cấu hình
}
```

- 200, ví dụ: `{ "brandName": "Lantern Drivers", "holidayTheme": "default", "contactChannels": { "whatsapp": "15555550100", "line": "lanterndrivers.test" }, "updatedAt": "2026-12-05T03:42:00Z" }`.
- Header `Cache-Control: no-cache`: web và admin tự cache.
- Không có lỗi riêng; DB lỗi thì 500 hay 503 như các endpoint khác, và web dùng bản tốt cuối cùng (AC25).
- Client bỏ qua kênh lạ, kênh sai định dạng và mã theme không có token (AC31): web coi mã lạ là `default`, admin không hiện nó.

### Theme dịp lễ: `apps/api/src/main/java/com/tungph7/learnpostgres/feature/site/controller/HolidayThemeController.java`, `apps/admin/src/features/holiday-theme/api/holiday-themes.ts`

Story 26.

`GET /api/v1/holiday-themes`: công khai.

```ts
interface HolidayThemeResponse {
  code: string;                      // "default", "christmas"
  group: 'YEAR_ROUND' | 'HOLIDAY';   // nhóm "Quanh năm", "Dịp lễ" của ADM-SET01
  position: number;                  // thứ tự hiện
  active: boolean;                   // đúng một theme true
}
// 200: HolidayThemeResponse[] theo position
```

`PUT /api/v1/site-settings/holiday-theme`: quyền `holiday-theme:update`, token như ADR-0001 (`Authorization: Bearer` hay `X-Access-Token`).

```ts
interface UpdateHolidayThemeRequest { code: string }        // @NotBlank, tối đa 32 ký tự
interface HolidayThemeSelectionResponse {
  code: string;
  changedAt: string;                 // lúc lưu; admin hiện "Đã lưu lúc HH:mm" theo giờ của máy
}
```

| Mã | Khi | `code` của problem |
|---|---|---|
| 200 | Lưu xong: theme đang dùng đổi, một dòng lịch sử (tài khoản, thời điểm, theme cũ, theme mới), webhook với tag `holiday-theme` sau commit. Trùng theme đang dùng: 200 với `changedAt` của lần đổi trước, không ghi lịch sử, không gọi webhook | |
| 400 | Thiếu `code`, hay quá 32 ký tự | `VALIDATION_FAILED` |
| 400 | `code` không có trong danh mục | `HOLIDAY_THEME_UNKNOWN` (mới) |
| 401 | Thiếu token, token sai hay hết hạn (AC26) | `UNAUTHENTICATED` |
| 403 | Token hợp lệ, thiếu quyền (AC26) | `ACCESS_DENIED` |

- PUT là idempotent theo giá trị, nên không cần `Idempotency-Key`.
- Hai lần lưu cùng lúc: transaction khóa dòng `site_settings` (`SELECT … FOR UPDATE`), lần sau thắng, lịch sử ghi đủ hai lần.

### Webhook làm mới của web: `apps/web/src/app/api/revalidate/route.ts`, `apps/api/src/main/java/com/tungph7/learnpostgres/infrastructure/web/WebRevalidationClient.java`

Story 25. Api gọi web, qua mạng nội bộ.

`POST {APP_WEB_REVALIDATE_URL}`, header `Authorization: Bearer <REVALIDATE_SECRET>`, `Content-Type: application/json`.

```ts
type RevalidationTag = 'brand' | 'holiday-theme';
interface RevalidateRequest { tags: RevalidationTag[] }      // 1–10 tag, không trùng
interface RevalidateResponse { revalidated: RevalidationTag[] }
interface RevalidateError { error: { code: 'UNAUTHORIZED' | 'INVALID_TAGS' | 'NOT_CONFIGURED'; message: string } }
```

| Mã | Khi |
|---|---|
| 200 | Mọi tag đã gọi `revalidateTag(tag, { expire: 0 })` |
| 400 `INVALID_TAGS` | Body không phải JSON đúng hình, hay có tag ngoài danh sách cho phép |
| 401 `UNAUTHORIZED` | Thiếu header hay sai secret, so trong thời gian hằng |
| 405 | Method khác `POST` |
| 503 `NOT_CONFIGURED` | Web không có `REVALIDATE_SECRET` hợp lệ |

- Api gửi `holiday-theme` sau khi đổi theme, và `["brand", "holiday-theme"]` lúc khởi động.
- Api thử lại khi gặp lỗi mạng, 5xx hay timeout 5 giây: tối đa 3 lần trong 30 giây, lần 2 sau 2 giây, lần 3 sau 4 giây (tệ nhất 21 giây). Không thử lại 4xx. Hết lượt thì log ERROR với correlation id, không log secret.
- Mỗi Epic sau thêm tag của dữ liệu nó dùng vào `RevalidationTag`, ở cả hai bên.

### Cấu hình lúc chạy của admin: `apps/admin/Caddyfile`, `apps/admin/src/config/runtime-config.ts`

Task 19. Không qua api.

`GET /runtime-config.json` do Caddy trả từ biến môi trường của container: `{ "webUrl": string }`. Thiếu `WEB_PUBLIC_URL` thì `webUrl` rỗng, và admin ẩn nút "Xem trên web". `vite dev` trả cùng file từ middleware của dev server, với `WEB_PUBLIC_URL` hay `http://localhost:3000`.

### Đường dẫn của đăng nhập và tài khoản: `apps/api/src/main/java/com/tungph7/learnpostgres/feature/auth/controller/AuthController.java`, `CurrentUserController.java`, `apps/admin/src/lib/api/endpoints.ts`

Task 4 làm api, Task 6 làm admin (ADR-0006). Request, response, quyền và lỗi giữ nguyên như ADR-0001; chỉ đường dẫn đổi.

| Đường dẫn mới, từ Task 4 | Đường dẫn cũ, api còn nhận tới Epic "Gỡ feature mẫu của api, bước 1" |
|---|---|
| `POST /api/v1/auth/tokens` | `POST /api/auth/tokens` |
| `POST /api/v1/auth/revocations` | `POST /api/auth/revocations` |
| `GET`, `PUT /api/v1/users/me` | `GET`, `PUT /api/users/me` |
| `PUT /api/v1/users/me/password` | `PUT /api/users/me/password` |

- Hai đường dẫn của một dòng gọi cùng một method của controller, nên trả y nhau.
- `SecurityConfig` mở `POST` của token và thu hồi, đòi đăng nhập cho tài khoản, ở cả hai đường dẫn, trước matcher `/api/**`.
- Admin: `tokens: '/v1/auth/tokens'`, `revocations: '/v1/auth/revocations'`, `me: '/v1/users/me'` trong `API_ENDPOINTS`, nối sau `env.apiUrl` (`/api`).

## Task List

Thứ tự build từ trên xuống. "Task n" và "Story n" là số của plan; ba thêm key Jira trước mỗi dòng khi tạo item. Mỗi item kèm AC và mã màn hình nó nhận, và các file chính (không tính test). Theo `runs.agents_per_role` của `project.yaml` (be-dev 3, fe-dev 3, devops 3), các item cùng role không phụ thuộc nhau build cùng lúc, mỗi item một lane. Ở web, nhiều item cùng sửa `src/app/[locale]/layout.tsx`, nên dưới mỗi phase ghi item nào phải chờ item nào.

### Phase 1: Design system và dọn nền

- [ ] Task 1: Design system của web · fe-dev · level standard
  - Design System của `design.md`, app web: `src/styles/tokens.css` (4 tổ hợp `data-mode`, `data-holiday`; chồng font theo mục Font của Architecture Decisions), `src/styles/base.css` (`@layer`, reset, kiểu chữ, font dự phòng của Zalando Sans), `src/styles/components.css` (`ld-btn`, `ld-iconbtn`, `ld-chip`, `ld-wordmark`, `ld-glass*`, `ld-menu`, `ld-seg`, `ld-chat`), `src/config/fonts.ts`, `layout.tsx`. Viết `docs/design-system/web.md`. Thay Inter của template.
- [ ] Task 2: Design system của admin · fe-dev · level standard
  - Design System của `design.md`, app admin: `src/styles/tokens.css` (4 tổ hợp, tường và quầng màu), `src/styles/global.css` (ba `@font-face` của Zalando Sans), `src/styles/components.css` (`.side`, `.nav-item`, `.top`, `.card`, `.btn`, `.icon-btn`, `.switch`, `.pill`, `.ptile`, `.input`, `.seg`), vân nhiễu tự tạo. Font tự host ở `src/assets/fonts/zalando-sans/`: ba file woff2 (latin, latin-ext, vietnamese) và `OFL.txt`, theo mục Font của Architecture Decisions. Viết `docs/design-system/admin.md`, gồm nguồn và bản của font.
- [ ] Task 3: Lược đồ của Epic: theme dịp lễ, cài đặt site và quyền đổi theme · be-dev · level heavy: migration chạy trên DB của Production, gán quyền mới cho ADMIN, và CHECK của kênh liên hệ là lớp chặn link độc đầu tiên (NFR11)
  - NFR9, NFR11, NFR17–NFR19 theo mục Database Changes: `V21__create_site_settings_and_holiday_themes.sql`, `db/seed/dev/R__seed_dev_contact_channels.sql`, `application-dev.yml`. Test: migration chạy trên DB trống và trên DB ở V20; mỗi CHECK từ chối giá trị sai.
- [ ] Task 4: Đường dẫn `/api/v1/` cho đăng nhập và tài khoản của api · be-dev · level heavy: đổi matcher của đăng nhập và tài khoản trong `SecurityConfig`; đặt sai thứ tự thì `/api/v1/users/me` rơi vào matcher `/api/**` đang mở
  - ADR-0006, bước mở rộng; API Contract "Đường dẫn của đăng nhập và tài khoản". `AuthController` và `CurrentUserController` (mỗi `@RequestMapping` có đường dẫn mới và đường dẫn cũ), `SecurityConfig` (matcher của cả hai, trước `/api/**`), `OpenApiConfig` (chú thích). `AuthIntegrationTest` chạy trên đường dẫn mới, cộng một test cho mỗi đường dẫn cũ còn trả như trước. Sửa quy ước `apps/api/docs/coding-conventions/v1/06-api-design.md` theo ADR-0006: Quick reference, API-001, API-008 và các ví dụ dùng `/api/v1/`.
- [ ] Task 5: Gỡ trang mẫu, đăng nhập và demo của template khỏi web · fe-dev · level standard · seo: USR-HOME01
  - AC5 (phần route không còn), NFR12 (gỡ `/api/revalidate` mẫu), NFR20; sitemap bỏ `/about`, `/products` (mục SEO). Xóa `features/auth`, `features/product`, `features/caching-demo`, `features/error-demo`, `lib/auth`, các trang `about`, `account`, `caching`, `error-demo`, `forbidden`, `login`, `products`, route `api/auth`, `api/products`, `api/revalidate`, E2E `auth.spec.ts`, `products.spec.ts`. Sửa `layout.tsx` (bỏ `AuthStatus`), `src/config/env/server.ts` (bỏ `AUTH_SECRET`), `sitemap.ts`.
- [ ] Task 6: Gỡ trang mẫu của template khỏi admin · fe-dev · level standard
  - AC10 (phần gỡ). Xóa `features/product`, các route `about`, `profile`, `home`, `products`, `admin`; sửa `src/app/routes.tsx`, `src/config/paths.ts`; `/` chuyển tới `/settings/holiday-theme`, một trang tạm chỉ có H1 "Theme dịp lễ", cho tới Story 20 và Story 26. Xóa `product.json` của locales và E2E `product-crud.spec.ts`.
  - ADR-0006, bước đổi client: `src/lib/api/endpoints.ts` bỏ `products`, `product`, và đổi `tokens`, `revocations`, `me` sang `/v1/...` (API Contract "Đường dẫn của đăng nhập và tài khoản"); sửa E2E `api-proxy.spec.ts`.
- [ ] Task 7: Web đọc cấu hình môi trường lúc chạy · fe-dev · level standard · seo: USR-HOME01, USR-ERR01
  - NFR15, ADR-0002; canonical dựng từ URL công khai đọc lúc chạy (mục SEO). `src/config/env/server.ts` (thêm `SITE_URL`, `SITE_INDEXING`, `GA4_MEASUREMENT_ID`, `GOOGLE_ADS_ID`, `REVALIDATE_SECRET`, `NAVER_SITE_VERIFICATION`), `src/config/env/client.ts` (bỏ `NEXT_PUBLIC_SITE_URL`), `src/lib/seo/site-url.ts` (đọc lúc request), `layout.tsx` (`instant = false`, `connection()`, bỏ `generateStaticParams`), `next.config.ts` (`htmlLimitedBots`), `.env.example`. Bạn thay `NEXT_PUBLIC_SITE_URL` bằng `SITE_URL` ở `project.yaml` trước khi item này build, và ở `deploy.yaml` trước khi nó lên Development.

Task 1, Task 2, Task 3 và Task 4 build cùng lúc (bốn lane: web, admin và hai lane api, vì Task 3 và Task 4 không sửa chung file). Task 5 chờ Task 1, Task 7 chờ Task 5, vì cả ba sửa `layout.tsx`. Task 6 chờ Task 2 và Task 4: admin chỉ đổi sang đường dẫn mới khi api đã nhận nó.

### Checkpoint: Design system và dọn nền

- [ ] `lint`, `typecheck`, `test:coverage`, `build` xanh ở cả ba app.
- [ ] Web và admin không còn trang, route hay lời gọi API mẫu nào; `/en` dùng token và font mới.
- [ ] V21 chạy trên Development; seed kênh thử có ở Development, không có ở Staging.
- [ ] Trên Development, admin đăng nhập qua `/api/v1/auth/tokens`, và `/api/auth/tokens` vẫn trả như trước.
- [ ] Web trên Development có canonical trỏ host của Development, không trỏ Production.

### Phase 2: Khung web, nền SEO và khung admin

- [ ] Story 8: Sáu ngôn ngữ và định tuyến của web · fe-dev · level standard · seo: USR-HOME01, USR-ERR01
  - AC12–AC16; USR-HOME01.5, USR-ERR01 (`lang`). `src/config/i18n.ts` (danh sách duy nhất), `src/i18n/routing.ts`, `src/proxy.ts`, `src/components/language-switcher.tsx` và CSS module, `layout.tsx` (`lang` theo thẻ BCP 47 của `i18n.ts`); `messages/{ko,zh,ja,fr}.json`. Không tải font CJK nào (mục Font của Architecture Decisions).
- [ ] Story 9: Thương hiệu và kênh liên hệ từ api (Sub-task BE, FE) · be-dev, fe-dev (Sub-task) · level standard · seo: USR-HOME01, USR-ERR01
  - AC25, AC30 (giá trị từ cấu hình; giới hạn 30 giây ở Story 25), AC31; USR-HOME01.14, USR-HOME01.15, USR-HOME01.19. API Contract "Cài đặt site".
  - BE: `feature/site` gồm `SiteSettingsController`, `SiteSettingsService`, `SiteSettingsRepository`, `SiteSettingsResponse`; `SecurityConfig` (GET mở).
  - FE: `src/lib/site-settings/get-site-settings.ts` (fetch, schema zod, cache, bản tốt cuối cùng), `src/lib/site-settings/contact-links.ts`, `src/config/site-defaults.ts`, `features/site/components/contact-link.tsx` (link của một kênh, dùng lại ở header, menu mobile, footer; Story 28 thêm sự kiện vào đây), footer `features/site/components/site-footer.tsx` và CSS module (khối thương hiệu, nút app chat, dòng bản quyền).
- [ ] Story 10: Header của web · fe-dev · level standard · seo: USR-HOME01, USR-ERR01
  - AC4, AC6; USR-HOME01.1–USR-HOME01.6 (không menu chính [3]). `features/site/components/site-header.tsx` và CSS module, `layout.tsx`. Bộ chọn ngôn ngữ của Story 8 vào header; nút "Chat with us" chỉ hiện khi WhatsApp có giá trị.
- [ ] Story 11: Sáng và tối của web · fe-dev · level standard · seo: USR-HOME01, USR-ERR01
  - AC18, AC19; USR-HOME01.4, USR-HOME01.20. `src/components/theme-provider.tsx` (`attribute="data-mode"`), `src/components/theme-switcher.tsx` (`ld-seg`), `src/components/theme-toggle.tsx`, header và footer.
- [ ] Story 12: Menu mobile của web · fe-dev · level standard · seo: USR-HOME01, USR-ERR01
  - AC3, AC6; USR-HOME01.7. `features/site/components/mobile-menu.tsx` và CSS module (`<dialog>`), header.
- [ ] Story 13: Hero của trang chủ · fe-dev · level standard · seo: USR-HOME01
  - AC1, AC2, AC7, AC17; USR-HOME01.9–USR-HOME01.12. `[locale]/page.tsx`, `features/site/components/home-hero.tsx` và CSS module; chuỗi của hero ở 6 file `messages`. Chuỗi en và vi lấy nguyên văn mục SEO của SPEC.
- [ ] Story 14: Trang 404 và trang lỗi của web · fe-dev · level standard · seo: USR-ERR01
  - AC5, AC15; USR-ERR01. `[locale]/[...rest]/page.tsx`, `[locale]/not-found.tsx`, `[locale]/error.tsx`, `app/global-error.tsx`, CSS module. Mã 404 hay 500 trong response, `noindex`.
- [ ] Story 15: Thẻ head SEO và JSON-LD của web · fe-dev · level standard · seo: USR-HOME01, USR-ERR01
  - AC32 (trừ ảnh chia sẻ); mục SEO của SPEC: title, meta description, canonical, hreflang với `x-default`, Open Graph, Twitter card, `@graph` Organization, WebSite, WebPage, thoát `<` (NFR11), thẻ `naver-site-verification` khi có biến. `src/lib/seo/metadata.ts`, `src/lib/seo/alternates.ts`, `src/lib/seo/structured-data.ts`, `src/components/seo/json-ld.tsx`, `layout.tsx` và `page.tsx` (`generateMetadata`).
- [ ] Story 16: robots.txt, sitemap.xml và cờ lập chỉ mục · fe-dev · level standard · seo: USR-HOME01, USR-ERR01
  - AC33, AC34. `src/app/robots.ts`, `src/app/sitemap.ts`, `src/lib/seo/metadata.ts` (`noindex` khi cờ tắt).
- [ ] Story 17: Ảnh chia sẻ theo ngôn ngữ · fe-dev · level standard · seo: USR-HOME01
  - AC32 (`og:image`, `og:image:alt`); mục "Open Graph và Twitter card" của SEO. `[locale]/opengraph-image.tsx`, `src/lib/seo/og-fonts.ts`.
- [ ] Task 18: Host của api chặn crawler · be-dev · level light: một header và một robots.txt tĩnh, không có logic nghiệp vụ
  - AC35 (phần api). Header `X-Robots-Tag: noindex, nofollow` trên mọi response của api; `GET /robots.txt` mở, ở gốc và không có version (ADR-0006), trả `User-agent: *` và `Disallow: /`. `SecurityConfig`, một controller.
- [ ] Task 19: Header bảo mật, robots và cấu hình lúc chạy của admin · fe-dev · level heavy: CSP và header bảo mật của admin, nơi giữ token đổi theme (NFR13)
  - NFR13, AC35 (phần admin), AC11 (URL của web). `apps/admin/Caddyfile`, `src/config/runtime-config.ts`, `vite.config.ts` (middleware của dev server). Kiểm image của admin chạy ở máy (`docker build`, `docker run`) không có lỗi CSP trong console.
- [ ] Story 20: Khung của admin · fe-dev · level standard
  - AC8, AC9, AC11, AC20; ADM-SET01.1, ADM-SET01.2, ADM-SET01.6–ADM-SET01.12, ADM-SET01.18–ADM-SET01.20. `src/app/layouts/root-layout.tsx`, `src/components/shell/sidebar.tsx`, `src/components/shell/top-bar.tsx`, `src/components/shell/account-menu.tsx`, `src/components/shell/shell.module.css`. Wordmark đọc `brandName` của `GET /api/v1/site-settings` (Story 9).
- [ ] Story 21: Trang đăng nhập và trang lỗi của admin · fe-dev · level standard
  - AC10; ADM-AUTH01, ADM-ERR01, ADM-ERR02. `src/app/routes/login/login-route.tsx`, `src/features/auth/components/login-form.tsx`, `src/app/routes/not-found/not-found-route.tsx`, `src/app/routes/access-denied/access-denied-route.tsx`, `src/components/feedback/error-fallback.tsx`.

Ở web, Story 8 → Story 9 (FE) → Story 10 → Story 11 → Story 12 → Story 13 → Story 15 → Story 16, mỗi item chờ item trước vì cùng sửa header, footer hay `layout.tsx`. Story 14 build cùng lúc với Story 11, sau Story 10. Story 17 build cùng lúc với Story 16, sau Story 15. BE của Story 9 và Task 18 build cùng lúc ngay khi Task 3 và Task 4 xong (Task 4 cũng sửa `SecurityConfig`). Ở admin, Task 19 build cùng lúc với lane web; Story 20 chờ Task 6, Task 19 và BE của Story 9; Story 21 chờ Story 20.

### Checkpoint: Khung web, nền SEO và khung admin

- [ ] E2E của AC1–AC17, AC25, AC30 (giá trị), AC31, AC32–AC35 pass ở máy; AC34 pass trên Development.
- [ ] Lighthouse chạy tay trên `/en` và `/ja` của bản build (`next build`, server standalone, cờ lập chỉ mục bật) đạt 100 ở SEO, Accessibility và Best Practices, để check của Phase 3 không đỏ ngay từ đầu.
- [ ] Trên Development: 6 ngôn ngữ, header, menu mobile, hero, footer có kênh thử, 404 thật; admin có khung, đăng nhập, trang lỗi.

### Phase 3: Check tốc độ và độ mượt trong CI

- [ ] Task 22: Script đo Lighthouse của web · fe-dev · level standard
  - AC39, AC41 (báo cáo); NFR1, mục "Measuring speed and smoothness". `apps/web/lighthouserc.cjs`, `apps/web/lighthouserc.desktop.cjs`, `apps/web/scripts/perf/stub-api.mjs`, `apps/web/scripts/perf/serve.mjs` (chạy server standalone với biến đo), `package.json` (script `perf:lighthouse`). Thư viện mới `@lhci/cli`.
  - Kiểm: script chạy, ghi báo cáo vào `.lighthouseci/`, và fail có nêu đúng chỉ số tụt. Trang của Phase 2 chỉ đạt ngưỡng của AC39 sau Task 22a và Task 22b, nên item này không đòi ngưỡng đạt (bạn chọn ngày 2026-12-07).
- [ ] Task 22a: JS phía khách của web không có zod · fe-dev · level standard · seo: USR-HOME01, USR-ERR01
  - AC39 (TBT, FCP), AC7 (console sạch ở Firefox), NFR4; mục "CSS và JS phía khách của web" của Architecture Decisions.
  - `src/lib/site-settings/contact-links.ts` và `src/config/site-defaults.ts` lấy kiểu bằng `import type`; `src/lib/logger/app-logger.ts` và `src/lib/analytics/analytics.ts` đọc `process.env.NODE_ENV` thay cho `clientEnv`. Khi không chunk client nào còn zod, xóa `src/instrumentation-client.ts`: file có chỉ để đặt `jitless` của zod, vì Firefox báo lỗi khi CSP chặn phép thử eval của zod.
  - Kiểm: `analyze:output` không thấy zod trong chunk client nào; JS tải trước `load` của `/en` giảm khoảng 28 KB; E2E của AC7 xanh ở Chromium, Firefox và WebKit.
- [ ] Task 22b: CSS nội tuyến của web · fe-dev · level standard · seo: USR-HOME01, USR-ERR01
  - AC39 (FCP ≤ 1,1 s ở mobile, ≤ 0,35 s ở desktop; cảnh báo khi trên 0,9 s và 0,3 s); ADR-0007, mục "CSS và JS phía khách của web" của Architecture Decisions.
  - `next.config.ts` bật `experimental.inlineCss`, kèm comment trỏ ADR-0007. `apps/web/docs/coding-conventions/v1/00-tech-stack.md`: §0.5 thêm cờ này vào các ngoại lệ đã duyệt, với lý do và kế hoạch gỡ của ADR-0007. CSP không đổi.
  - Kiểm trên server standalone của `perf:lighthouse`, vì cờ không chạy ở `next dev`: HTML của `/en` và `/ja` không còn `<link rel="stylesheet">`; khung hình đầu đúng sáng hay tối, không nháy; audit render-blocking của Lighthouse đạt.
- [ ] Task 23: Script đo độ mượt của web · fe-dev · level standard
  - AC40, AC41 (trace); NFR2. `apps/web/scripts/perf/smoothness.mjs`, `apps/web/scripts/perf/trace-frames.mjs`, `package.json` (script `perf:smoothness`). Unit test của `trace-frames` trên trace mẫu: một trace đạt, một trace có khựng, một trace không có khung hình nào.
- [ ] Task 24: Check Lighthouse và độ mượt trong CI · devops · level standard
  - AC39–AC41. Job `perf` trong `.github/workflows/ci.project.yml`: build web, chạy `perf:lighthouse` và `perf:smoothness`, đưa báo cáo và trace lên artifact, fail và nêu chỉ số tụt. Bỏ job `none`.

Task 22 và Task 23 build cùng lúc, hai lane fe-dev. Task 22a và Task 22b build cùng lúc sau Task 22, hai lane fe-dev, vì sửa file khác nhau: cả hai cần `perf:lighthouse` để kiểm. Item merge sau trong hai item này chạy `perf:lighthouse` đủ `/en` và `/ja`, mobile và desktop, lúc máy không có lane nào khác chạy, và ghi `benchmarkIndex` vào PR. Task 24 chờ Task 22, Task 22a, Task 22b và Task 23.

### Checkpoint: Check tốc độ và độ mượt

- [ ] Một PR thử vào `develop` có hai check `project / perf` xanh trên trang của Phase 2, sau Task 22a và Task 22b, với báo cáo Lighthouse và trace làm artifact. Trung vị qua 3 lần trên runner của CI của từng điểm, từng chỉ số và của `benchmarkIndex`, cho mỗi trang, mỗi preset, ghi vào mô tả PR của Task 24 (PR #47).
- [ ] Một PR thử làm tụt một chỉ số thì check đỏ và merge-gate không merge.

### Phase 4: Webhook, theme dịp lễ, kính và đo lượt liên hệ

- [ ] Story 25: Web làm mới theme và cấu hình khi api đổi (Sub-task BE, FE) · be-dev, fe-dev (Sub-task) · level heavy: secret chung và endpoint trên host công khai xóa cache của web (NFR12) · effort xhigh: so secret sai cách hay thử lại không giới hạn là lỗ hổng hay làm nghẽn api
  - AC30 (trong 30 giây), NFR5, NFR12. API Contract "Webhook làm mới của web".
  - BE: `infrastructure/web/WebRevalidationClient.java`, `WebRevalidationProperties.java`, gọi lúc `ApplicationReadyEvent`.
  - FE: `src/app/api/revalidate/route.ts`, `src/lib/site-settings/revalidation.ts` (danh sách tag, so secret).
- [ ] Story 26: Theme dịp lễ (Sub-task BE, FE web, FE admin) · be-dev, fe-dev (Sub-task) · level heavy: API ghi có quyền mới (AC26) · seo: USR-HOME01, USR-ERR01
  - AC21–AC27; ADM-SET01.13–ADM-SET01.17, USR-HOME01.12 (tuyết). API Contract "Theme dịp lễ".
  - BE: `HolidayThemeController`, `HolidayThemeService`, `HolidayThemeRepository`, DTO, `SecurityConfig` (quyền `holiday-theme:update`, matcher trước `/api/**`), sự kiện sau commit gọi `WebRevalidationClient`.
  - FE web: `data-holiday` ở `layout.tsx`, tuyết trong CSS module của hero, đứng yên khi giảm chuyển động.
  - FE admin: `src/app/routes/settings/holiday-theme-route.tsx`, `src/features/holiday-theme/components/holiday-theme-picker.tsx`, `src/features/holiday-theme/components/theme-card.tsx`, `src/features/holiday-theme/api/holiday-themes.ts`, CSS module; E2E qua hai app `e2e/holiday-theme.spec.ts`; axe ở admin (thư viện mới với admin, `@axe-core/playwright`).
- [ ] Story 27: Kính Liquid Glass của web · fe-dev · level standard · seo: USR-HOME01, USR-ERR01
  - AC28, AC29; NFR7, NFR8. `src/components/solid-surface-script.tsx` (script nội tuyến), `src/styles/components.css` (`ld-solid`, `@supports`, media query), `layout.tsx`.
- [ ] Story 28: Đo lượt liên hệ với GA4 và Google Ads · fe-dev · level heavy: mở CSP của web cho Google và đặt Consent Mode cho khách EU (NFR13, NFR21) · effort xhigh: sai là gửi dữ liệu của khách EU trái chính sách của Google, hay làm tụt TBT dưới ngưỡng của AC39 · seo: USR-HOME01, USR-ERR01
  - AC36–AC38; NFR20, NFR21. `src/lib/analytics/gtag-loader.tsx`, `src/lib/analytics/lead.ts`, `src/config/security-headers.ts`, `features/site/components/contact-link.tsx` (link kênh gửi `generate_lead` với `lead_location` header, mobile_menu, footer), `layout.tsx`.

BE của Story 25 rồi BE của Story 26, cùng package. Ở web: Story 25 (FE) → Story 26 (FE web) → Story 27 → Story 28, vì cùng sửa `layout.tsx`. FE admin của Story 26 build cùng lúc với lane web, sau BE của Story 26.

### Checkpoint: Hoàn tất

- [ ] E2E của AC1–AC41 pass; hai check `project / perf` xanh trên PR của Story 28.
- [ ] Trên Development: đổi sang Giáng sinh ở admin thì web đổi trong 30 giây, ở sáng và tối; về Mặc định cũng vậy.
- [ ] Bạn đã khai mọi biến của mục Environment Variables ở `deploy.yaml` và file secrets.
- [ ] Bản chứa nền móng sẵn sàng cho release lên Production qua cổng ⑤, với cờ lập chỉ mục tắt.

## MVP Roadmap

Các Epic MVP sau PCAR-8, theo phạm vi MVP và phụ thuộc ở [product.md](product.md). Mỗi Epic có phần admin của nó trên khung F10 của PCAR-8, và đi qua cổng ① và ② của riêng nó.

| # | Epic hay việc | Tính năng | Cần trước | Ghi chú |
|---|---|---|---|---|
| 1 | Nền móng (PCAR-8) | F01, phần nền của F10, F11 | Không | Epic này |
| 2 | Gỡ feature mẫu của api, bước 1 | Không, là dọn nền | 1 | Gỡ code và endpoint của các feature mẫu: `/api/products`, và `/api/v1/...` của catalog, order, payment, coupon, customer, inventory, dashboard, search, admin mẫu. Gỡ đường dẫn cũ không version của đăng nhập và tài khoản (`/api/auth/**`, `/api/users/me/**`), bước thu hẹp của ADR-0006. Đóng điều kiện đầu của NFR14. Bảng giữ nguyên |
| 3 | Sao lưu và khôi phục DB của Production | Không, là vận hành | 1 | NFR23; phải xong trước khi Epic 5 lên Production. Ops Task của devops, cộng một lần thử khôi phục |
| 4 | Gỡ feature mẫu của api, bước 2 | Không | 2 đã lên Production | Migration xóa bảng của feature mẫu, ở bản release sau bản của Epic 2 (NFR18) |
| 5 | Tuyến và giá | F03, admin Tuyến xe | 1, 3 | Tạo `app.locales` và bảng bản dịch đầu tiên (ADR-0005); trang đích cho từ khóa tuyến chính (G1); thanh tìm chuyến của hero |
| 6 | Tour trong ngày | F04, admin Tour | 5 | Cùng mẫu bảng bản dịch |
| 7 | Đội xe và tài xế | F06, admin Đội xe | 5 | Nơi lưu ảnh và ADR của nó, nếu Epic 5 chưa có |
| 8 | Đặt xe qua app chat | F05, admin Thương hiệu, Kênh liên hệ | 5, 6 | WeChat, KakaoTalk, LINE, tin nhắn soạn sẵn theo ngôn ngữ, mã QR, nút liên hệ nổi |
| 9 | Blog (Travel guide) | F08, admin Bài viết | 5 | Bài nháp, link xem trước riêng, đăng bài qua API |
| 10 | Giới thiệu, liên hệ, trợ giúp, pháp lý | F09 | 8 | Privacy phải lên trước khi đặt mã GA4 thật trên Production |
| 11 | Đánh giá Google | F07, admin Đánh giá | 1 | Cần Google duyệt quyền Business Profile API: bạn nộp đơn sớm, ngay sau cổng ② |
| 12 | Trang chủ đầy đủ | F02, admin Trang chủ | 5, 6, 7, 11 | Sau buổi brainstorm các section; 3D, GSAP, ScrollTrigger; chip đánh giá thật |
| 13 | Chuẩn bị ra mắt | F11, phần còn lại của NFR14 | 2, 10, 12 | Gồm: Task đổi tên thương hiệu và gắn tên miền; giới hạn số lần đăng nhập sai; giám sát từ ngoài; bật cờ lập chỉ mục (Ask first); mã GA4, Google Ads thật; Search Console, Naver, Bing; thử khôi phục |

- Epic 2, 3 và 11 không phụ thuộc nhau và có thể chạy song song với Epic 5.
- Bản riêng cho nhà xe khác (F12) để sau MVP.
- Theme của các dịp lễ khác, mỗi theme một item nhỏ, làm khi bạn thiết kế xong; hẹn giờ theme để sau MVP.

## New Libraries

- npm @lhci/cli@0.16.1: devDependency của web (Apache-2.0), chạy Lighthouse 13.6.0 nhiều lần và assert trung vị của từng chỉ số qua các lần chạy (NFR1). Playwright và các gói hiện có không chạy Lighthouse. Cài ở Task 22.
- npm @axe-core/playwright@4.12.1: devDependency của admin (MPL-2.0), chạy axe trên trang Theme dịp lễ (AC27). Web đã dùng đúng bản này, nên lockfile đã có nó. Cài ở Story 26.

## Risks and Mitigations

| Risk | Impact | Mitigation |
|---|---|---|
| Ngưỡng mobile chặt (FCP ≤ 1,1 s, TBT ≤ 300 ms, Performance ≥ 85), và render lúc request thêm thời gian tới byte đầu tiên | High | Ngân sách NFR4; JS phía khách chỉ cho phần bấm được; dữ liệu từ cache, HTML ≤ 200 ms; check CI bật ở Phase 3 để mọi item của Phase 4 bị đo. Đo trang của Phase 2 với cấu hình mặc định của Next (PCAR-32, ngày 2026-12-07): mobile FCP 912–918 ms, TBT 184–306 ms; desktop FCP 251–261 ms. Bạn chọn hai Task trước check CI: Task 22a bỏ zod khỏi JS phía khách; Task 22b bật `experimental.inlineCss`, ngoại lệ của luật "no experimental" §0.5 [MUST] của web (ADR-0007), gỡ khi Next đưa tính năng lên bản ổn định hay bỏ nó. Sau hai Task, trên runner của CI (PCAR-34), lần trung vị mà `'median-run'` chọn (cách lấy số tới ngày 2026-12-07) cho mobile Performance 96–99, TBT 107–224 ms, và desktop FCP 218–241 ms. Ngày 2026-12-07 bạn nới ba ngưỡng của AC39 (mobile Performance từ ≥ 99, TBT từ ≤ 80 ms, desktop FCP từ ≤ 0,2 s) và giữ check chặn. Khi FCP, LCP, Speed Index đạt điểm tối đa và CLS 0, Performance mobile là 70 cộng 30 lần điểm TBT, và đường điểm TBT mobile của Lighthouse (0,9 ở 200 ms, 0,5 ở 600 ms) cho Performance 95 ở khoảng 270 ms, nên tới ngày 2026-12-08 Performance ≥ 95 chặn trước TBT ≤ 300 ms. Năm lần đo trên CI khớp đường đó: TBT 107, 121, 153, 224, 893 ms cho Performance 99, 99, 98, 96, 80. Ngày 2026-12-08, trên PR #51 (PCAR-42), bạn hạ Performance mobile xuống ≥ 90, vì trên runner điểm dao động quanh 95 dù trang không đổi (run 48041316152 của 7937c00: mobile `/en` 85, 94, 99, trung vị 94, mọi chỉ số con đạt). Từ đó TBT ≤ 300 ms chặn trước: cùng đường đó cho Performance khoảng 94 ở 300 ms và 90 ở khoảng 410 ms; một lần chạy có mọi chỉ số con trong ngưỡng của AC39 (LCP 2,0 s cho điểm 0,97) có Performance từ khoảng 93. Ngưỡng ≥ 90 chỉ bắt thêm trường hợp hai trong ba lần chạy dưới 90 vì trượt ở hai chỉ số con khác nhau, nên trung vị của từng chỉ số con vẫn đạt. Trang `/ja` còn khoảng 75–145 ms TBT trước khi đỏ (khoảng 45–120 ms khi ngưỡng là 95), nên item thêm JS phía khách (Story 28) vẫn đo bằng `perf:lighthouse` trước khi mở PR. Cùng ngày bạn đổi cách lấy số sang trung vị của từng chỉ số qua 3 lần (NFR1), vì `'median-run'` có lúc chọn lần tệ nhất (CI của 1e7a385: mobile `/ja` Performance 91, 97, 99, chọn 91): một lần chạy chậm vì runner không còn làm check đỏ, còn hai lần chậm trong ba thì vẫn làm đỏ. Ngày 2026-12-23 (PCAR-136) bạn nới tiếp: mobile Performance ≥ 85, FCP ≤ 1,1 s, desktop FCP ≤ 0,35 s, LCP mobile của trang tuyến và trang tour ≤ 4 s, và giữ các ngưỡng cũ làm cảnh báo, vì tốc độ máy CI dao động làm check đỏ dù trang không đổi. Nới thêm hay đổi cách đo là việc bạn quyết (Ask first) |
| `gtag.js` chạy sau `load` vẫn có thể tạo long task trong cửa sổ TBT của Lighthouse | High | Story 28 đo bằng `perf:lighthouse` trước khi mở PR; vượt ngưỡng thì loader chờ tương tác đầu tiên hay 5 giây sau `load` (mục GA4 và Google Ads của Architecture Decisions) |
| Mã GA4 và Google Ads giả làm Google trả lỗi, console có lỗi và Best Practices dưới 100 | Medium | Chặn URL gửi số liệu bằng `blockedUrlPatterns`, rồi tới property GA4 thử (mục Measuring speed and smoothness) |
| Runner `ubuntu-latest` không có GPU, blur vẽ bằng CPU, check độ mượt dao động | Medium | Đây là điều kiện chặn của NFR2; devops ghi mỗi lần chạy lại xanh trên cùng commit; đổi runner là việc bạn quyết |
| Cấu trúc trace của Chrome đổi giữa các bản | Medium | `trace-frames.mjs` có test trên trace mẫu; trace không có sự kiện khung hình thì fail rõ, không pass im lặng |
| Matcher của một endpoint ghi dưới `/api/v1/` đặt sau matcher `/api/**` đang mở, nên endpoint đó không cần token | High | Architecture Decisions ghi thứ tự; integration test 401, 403 của Task 4 và của AC26; Task 4 và Story 26 ở level heavy |
| Webhook không tới web (alias sai, secret lệch) | Medium | Api log ERROR khi hết lượt; cache tự hết sau 15 phút; checkpoint Phase 4 kiểm 30 giây trên Development |
| CSP của admin chặn một phần của bundle, và chỉ lộ ra trong container | Medium | Task 19 chạy image của admin ở máy; QA trên Development đọc console |
| Chữ Hàn, Nhật, Trung dùng font của máy, nên trông khác nhau giữa các hệ điều hành, và máy không có font CJK nào hiện ô vuông | Low | Chồng font có font sẵn của iOS, macOS, Windows và Android, kết thúc bằng Noto Sans CJK; ảnh chia sẻ vẫn dùng Noto, vẽ ở server. Cần Noto trên trang thì đó là quyết định mới về ngân sách CSS (mục Font của Architecture Decisions) |
| Google Fonts không trả font cho ảnh chia sẻ | Low | Trả 503 không cache, crawler hỏi lại; font đã tải nằm trong cache tới khi web khởi động lại |
| Cache trong bộ nhớ không dùng chung khi chạy nhiều bản web | Low | Mỗi môi trường một container web; nhiều bản là một ADR mới với cache handler dùng chung (ADR-0002) |
| Next 16.4 khác kiến thức sẵn có của agent | Medium | Dev đọc `node_modules/next/dist/docs/` trước khi viết code, như `apps/web/AGENTS.md` |

## Open Questions

Không còn câu hỏi mở.

Ngày 2026-12-05 bạn đồng ý cả ba đề xuất, và các quyết định đã ghi vào chỗ của chúng:

- cách tải `gtag.js` khi TBT vượt ngưỡng: mục GA4 và Google Ads của Architecture Decisions;
- cách đo khi Google trả lỗi cho mã giả của CI: mục Measuring speed and smoothness;
- profile của api ở từng môi trường: mục Database Changes và dòng `SPRING_PROFILES_ACTIVE` của Environment Variables.

Cùng ngày, bạn chọn đặt version của api trong URL, `/api/v1/`, thay luật API-008 của quy ước api: ADR-0006, Task 4, và mục "Version của api trong URL" của Architecture Decisions.

Ngày 2026-12-06, bạn bỏ `@fontsource-variable/zalando-sans`: admin tự host ba file woff2 của Zalando Sans trong `src/`, kèm `OFL.txt`. Mục Font của Architecture Decisions, Task 2, và dòng font của admin trong Tech Stack của SPEC và của [system-design.md](system-design.md).

Cùng ngày, ở PR của Task 1 (PCAR-9), bạn chọn để chữ Hàn, Nhật, Trung dùng font của máy, không tải font Noto nào (AC16 đổi theo). Font dự phòng của Zalando Sans được khai tay, vì Next 16.4.6 không tự tính được. Ghi ở: mục Font của Architecture Decisions, Task 1, Story 8 và Risks and Mitigations của plan; AC16, NFR4 và dòng "Font của web" của Tech Stack trong SPEC; dòng font của web trong [system-design.md](system-design.md); dòng font-sans-ko / -ja / -zh của [design.md](design.md).

Ngày 2026-12-07, trên PR #42 của Task 22 (PCAR-32), bạn giữ nguyên ngưỡng AC39 của SPEC và chọn cả hai Task mà Solution Architect đề xuất ở comment 10907 trên PCAR-32: Task 22a bỏ zod khỏi JS phía khách, Task 22b bật `experimental.inlineCss`. Hai Task build cùng lúc sau Task 22, và Task 24 chờ cả hai. Bật cờ đó là ngoại lệ của luật "no experimental" §0.5 [MUST] của web: ADR-0007. Task 22 không đòi ngưỡng đạt: script chạy, ghi báo cáo vào `.lighthouseci/`, và fail có nêu đúng chỉ số tụt. Ghi ở: Overview, mục "CSS và JS phía khách của web" của Architecture Decisions, Task 22, Task 22a, Task 22b, dòng phụ thuộc và checkpoint của Phase 3, dòng rủi ro đầu tiên của Risks and Mitigations. SPEC không đổi: AC39 và NFR4 giữ nguyên.

Ngày đó còn một câu hỏi mở, Q1 cũ: sau Task 22a và Task 22b, nếu TBT mobile ở lần trung vị trên runner của CI vẫn quá 80 ms, có thêm một Task đưa chuỗi dịch của client component về server không (bỏ bộ đọc ICU của next-intl, khoảng 13 KB, khỏi JS phía khách)? Bạn chọn chờ lần chạy đầu của Task 24 (PCAR-34) rồi mới quyết. Ngày 2026-12-07, trên PR #47 của Task 24, sau lần chạy đó (comment 10925 và 10926 trên PCAR-34), bạn nới ba ngưỡng của AC39 và giữ check chặn thật: mobile Performance ≥ 95 thay cho ≥ 99, TBT ≤ 300 ms thay cho ≤ 80 ms; desktop FCP ≤ 0,3 s thay cho ≤ 0,2 s. Plan không thêm Task đưa chuỗi dịch về server. Business Analyst sửa AC39, AC40 (mobile cuộn bằng bánh xe, khớp code của PCAR-33) và NFR2 của SPEC. Ghi ở: mục "CSS và JS phía khách của web" và "GA4 và Google Ads" của Architecture Decisions, mục Measuring speed and smoothness (cách cuộn), Task 22b, checkpoint của Phase 3, dòng rủi ro đầu tiên của Risks and Mitigations; Context của ADR-0003 và ADR-0007. Quyết định của hai ADR không đổi: ADR-0007 vẫn cần cho FCP ≤ 0,9 s của mobile.

Cùng ngày, trên PR #47 (comment 10937 trên PCAR-34), check Lighthouse đỏ ở CI của 1e7a385 dù không trang nào đổi: ba lần mobile `/ja` cho Performance 91, 97 và 99, và `aggregationMethod: 'median-run'` chọn lần 91 (TBT 370 ms), vì Lighthouse CI chọn lần trung vị theo FCP và TTI, không theo điểm. Bạn chọn assert điểm và chỉ số với `aggregationMethod: 'median'`, trung vị của từng điểm, từng chỉ số qua 3 lần chạy. Vẫn 3 lần mỗi trang, mỗi preset; ngưỡng của AC39 giữ nguyên; các audit assert với `'pessimistic'` (Accessibility, Crawling & Indexing, Content best practices) giữ nguyên. Số đo cũ trên CI trong plan và ADR-0007 là của lần mà `'median-run'` chọn, và giữ nguyên. Ghi ở: mục Measuring speed and smoothness (Lighthouse và bảng số đo), checkpoint của Phase 3, New Libraries, dòng rủi ro đầu tiên của Risks and Mitigations; NFR1, câu về cách đo của story CI chặn ngưỡng tốc độ và độ mượt, và dòng "Đo Lighthouse" của Tech Stack trong SPEC; Context của ADR-0007. Devops đổi `apps/web/scripts/perf/lighthouse-config.cjs`, `ci-report.mjs` và test của chúng trên PR #47.

Ngày 2026-12-08, trên PR #51 của Story 27 (PCAR-42; comment 10963 trên PCAR-42, comment 10964 trên PCAR-8), bạn hạ ngưỡng Performance mobile của AC39 từ ≥ 95 xuống ≥ 90: check Lighthouse đỏ ở run 48041316152 của 7937c00 (mobile `/en` 85, 94, 99, trung vị 94) trong khi mọi chỉ số con đạt, và chạy lại trên cùng commit thì xanh. Mọi ngưỡng khác của AC39 giữ nguyên; vẫn so trung vị của từng chỉ số qua 3 lần chạy (NFR1); check vẫn chặn. Business Analyst sửa AC39 của SPEC. Ghi ở: mục "GA4 và Google Ads" của Architecture Decisions, dòng rủi ro đầu tiên của Risks and Mitigations; Context của ADR-0003. Fe-dev đổi `apps/web/lighthouserc.cjs` và test của nó trên PR #51.
