# System Design: Lantern Drivers

> **Epic:** PCAR-8 · **Jira:** https://phunghuutung12b4.atlassian.net/browse/PCAR-8 · **Spec:** [spec.md](spec.md) · **Plan:** [plan.md](plan.md) · **Status:** Proposed, duyệt cùng plan ở cổng ②

System Architecture và System Design của cả sản phẩm, cho PCAR-8 và mọi Epic MVP sau. Mỗi Epic sau link tới file này; quyết định khó đảo ngược nằm ở ADR. File này mô tả hệ thống khi MVP xong: phần PCAR-8 làm ghi "PCAR-8", phần của Epic sau ghi mã tính năng (F02…F12) của [product.md](product.md).

## System Architecture

```mermaid
%%{init: {"themeVariables": {"lineColor": "#8b95a7", "signalColor": "#8b95a7", "actorLineColor": "#8b95a7"}}}%%
flowchart LR
  subgraph Client["Trình duyệt"]
    G[Khách]
    O[Bạn]
  end
  subgraph VPS["VPS 4 GB (deployer của kit)"]
    C["Caddy của VPS<br/>HTTPS, basic auth ở Development và Staging"]
    W["web<br/>Next.js 16, Node 24<br/>cache trong bộ nhớ"]
    A["admin<br/>Caddy: file tĩnh React,<br/>/api/* tới api"]
    P["api<br/>Spring Boot 4, Java 21"]
    D[("Postgres 17<br/>schema app")]
  end
  S[("Kho ảnh và model 3D<br/>S3-compatible, F10")]
  CDN["CDN, F02 hay F10"]
  GA["GA4, Google Ads"]
  GBP["Google Business Profile API, F07"]
  CH["WhatsApp, Zalo, Messenger,<br/>KakaoTalk, LINE, WeChat, gọi điện"]
  GF["Google Fonts<br/>lúc build; font của ảnh chia sẻ"]
  BK[("Bản sao lưu ngoài VPS")]

  G -->|HTTPS| C
  O -->|HTTPS, basic auth| C
  C --> W
  C --> A
  C --> P
  A -->|/api/*| P
  W -->|"GET /api/v1/site-settings<br/>mạng nội bộ, timeout 2 s"| P
  P -->|"POST /api/revalidate<br/>secret chung"| W
  P --> D
  P -.->|F07| GBP
  P -.->|F10| S
  S -.-> CDN
  CDN -.-> G
  W -.->|lúc build và ảnh chia sẻ| GF
  G -->|sau sự kiện load| GA
  G -->|link mở app| CH
  D -.->|pg_dump hằng ngày| BK
```

- **web** (`apps/web`, A1): trang công khai có SEO. Render lúc request từ dữ liệu trong cache của chính nó, không gọi api trong lúc khách mở trang (ADR-0002).
- **admin** (`apps/admin`, A2): SPA React chỉ bạn dùng. Caddy trong container phục vụ file tĩnh, chuyển `/api/*` tới api cùng origin, và trả `/runtime-config.json` từ biến môi trường của container (PCAR-8).
- **api** (`apps/api`, A3): API công khai cho web đọc, API có đăng nhập cho admin (ADR-0001), Postgres. Báo web làm mới sau mỗi lần ghi.
- **Caddy của VPS**: HTTPS cho mọi host; basic auth ở mọi host của Development và Staging, và ở host admin, api của Production cho tới khi đủ điều kiện của ADR-0001 (NFR14).
- **Dịch vụ ngoài**: GA4 và Google Ads chỉ ở trình duyệt, sau sự kiện `load` (AC38); app chat chỉ qua link; Google Business Profile API do api gọi theo lịch (F07); kho ảnh và CDN từ F10.

## Main Flows

### Khách từ Google tới lúc bấm app chat

```mermaid
%%{init: {"themeVariables": {"lineColor": "#8b95a7", "signalColor": "#8b95a7", "actorLineColor": "#8b95a7"}}}%%
sequenceDiagram
  participant K as Khách
  participant Gg as Google
  participant W as web
  participant P as api
  participant GA as GA4
  participant App as App chat
  K->>Gg: tìm "Da Nang to Hoi An private car"
  Gg-->>K: kết quả tự nhiên hay quảng cáo (gclid, utm_*)
  K->>W: GET /en/... (giữ query)
  Note over W: HTML dựng từ cache có tag.<br/>Không gọi api. ≤ 200 ms p95 (NFR3)
  W-->>K: HTML có head SEO, theme dịp lễ, kênh liên hệ
  K->>K: sự kiện load
  K->>GA: tải gtag.js, Consent Mode theo vùng (NFR21), page_view
  K->>App: bấm kênh: mở wa.me, zalo.me… ngay
  K-)GA: generate_lead {lead_source, lead_location}, không chờ
  Note over W,P: Cache hết hạn (15 phút) hay bị làm mới thì<br/>request kế tiếp gọi GET /api/v1/site-settings
```

### Bạn đổi nội dung trên admin tới lúc web cập nhật

```mermaid
%%{init: {"themeVariables": {"lineColor": "#8b95a7", "signalColor": "#8b95a7", "actorLineColor": "#8b95a7"}}}%%
sequenceDiagram
  participant O as Bạn
  participant A as admin
  participant P as api
  participant D as Postgres
  participant W as web
  O->>A: chọn Giáng sinh, bấm Áp dụng
  A->>P: PUT /api/v1/site-settings/holiday-theme (Bearer hay X-Access-Token)
  P->>D: cập nhật theme đang dùng, ghi lịch sử (một transaction)
  P-->>A: 200 {code, changedAt} trong ≤ 500 ms (NFR5)
  A->>A: data-holiday="christmas", "Đã lưu lúc 10:42"
  P-)W: sau commit: POST /api/revalidate {tags:["holiday-theme"]}
  Note over P,W: lỗi thì thử lại tối đa 3 lần trong 30 giây,<br/>hết lượt thì log ERROR, cache tự hết sau 15 phút
  W->>W: revalidateTag("holiday-theme", {expire: 0})
  Note over W: request kế tiếp gọi GET /api/v1/site-settings,<br/>trang hiện theme Giáng sinh (AC22)
```

Mọi Epic sau có nội dung sửa trên admin đi theo cùng luồng: api ghi rồi gọi webhook với tag của dữ liệu đó; web thêm tag vào danh sách cho phép.

## Rendering and Caching

| Loại trang | Cách render | Dữ liệu và tag | Làm mới | Epic |
|---|---|---|---|---|
| Trang chủ `/{locale}` | Lúc request, chặn tới khi có `<head>` (ADR-0002) | `getSiteSettings()`: tag `brand`, `holiday-theme` | Webhook; tự hết sau 15 phút | PCAR-8, F02 |
| Trang tuyến, tour, xe, tài xế, bài viết, trang thông tin | Như trên | Hàm `'use cache'` theo thực thể và ngôn ngữ, tag như `route:<id>`, `routes` | Webhook với tag của thực thể | F03, F04, F06, F08, F09 |
| 404 `[locale]/[...rest]`, tiền tố lạ | Như trên, `notFound()` trước khi stream, mã 404 | Như trang chủ | Như trang chủ | PCAR-8 |
| Trang lỗi (`error.tsx`, `global-error.tsx`) | Mã 500, `noindex` | Giá trị mặc định nếu cache cũng lỗi | Không | PCAR-8 |
| `robots.txt`, `sitemap.xml` | Lúc request (`connection()`): đọc cờ lập chỉ mục và URL công khai | Sitemap của Epic sau đọc danh sách slug qua hàm `'use cache'` có tag | Webhook | PCAR-8, F03+ |
| Ảnh chia sẻ `/{locale}/opengraph-image` | Lúc request, `ImageResponse` | Tên thương hiệu từ `getSiteSettings()`; font qua `'use cache'` | Tag `brand` | PCAR-8 |
| `/api/revalidate` | Route Handler `POST` | Không | Không | PCAR-8 |

**Khi api lỗi** (AC25, NFR6): web gọi api với timeout 2 giây, không thử lại trong lúc dựng trang.

- Lỗi: giữ bản tốt cuối cùng trong bộ nhớ của tiến trình, và hỏi lại sau 60 giây.
- Chưa có bản nào, như ngay sau khi container web khởi động mà api đang tắt: dùng giá trị mặc định của `apps/web/src/config/site-defaults.ts` (theme Mặc định, tên thương hiệu mặc định, không kênh liên hệ), rồi hỏi lại sau 60 giây.
- Trang luôn trả 200.
- Từ F03, trang nội dung chưa có trong cache mà api lỗi thì trả 503 có `Retry-After`, không 404, để Google không bỏ trang khỏi chỉ mục. Epic F03 viết AC cho điều này.

**Ngân sách mỗi trang** (NFR4): JS trước `load` ≤ 150 KB, CSS ≤ 30 KB sau nén, một font preload. Epic có cảnh 3D (F02) tải Three.js và GSAP bằng import động sau LCP, chỉ ở trang dùng chúng.

## Data Model

### PCAR-8

```mermaid
%%{init: {"themeVariables": {"lineColor": "#8b95a7", "signalColor": "#8b95a7", "actorLineColor": "#8b95a7"}}}%%
erDiagram
  holiday_themes ||--o{ site_settings : "đang dùng"
  holiday_themes ||--o{ holiday_theme_changes : "từ, tới"
  users ||--o{ holiday_theme_changes : "ai đổi"
  holiday_themes {
    varchar code PK "default, christmas"
    varchar theme_group "YEAR_ROUND, HOLIDAY"
    smallint position UK
  }
  site_settings {
    smallint id PK "luôn 1"
    varchar brand_name "1-60 ký tự"
    varchar holiday_theme_code FK
    varchar whatsapp_number "E.164, chỉ chữ số, null"
    varchar zalo_number "E.164, null"
    varchar phone_number "E.164, null"
    varchar messenger_id "[A-Za-z0-9._-], null"
    varchar kakaotalk_id "null"
    varchar line_id "null"
    timestamptz holiday_theme_changed_at
    timestamptz updated_at
  }
  holiday_theme_changes {
    uuid id PK "UUIDv7"
    uuid changed_by FK
    timestamptz changed_at
    varchar from_code FK
    varchar to_code FK
  }
```

- `site_settings` có đúng một dòng (`CHECK (id = 1)`): tên thương hiệu, theme đang dùng và giá trị của từng kênh liên hệ. Mỗi kênh có CHECK định dạng riêng (NFR11). Ở PCAR-8 chỉ migration và seed ghi tên thương hiệu và kênh; trang Thương hiệu và Kênh liên hệ của admin ở F05.
- Kênh mới (WeChat ở F05) là một cột mới có CHECK, thêm bằng migration chỉ thêm. Khi F05 cần mã QR hay tin nhắn soạn sẵn theo ngôn ngữ, Epic đó tách kênh ra bảng riêng, theo cách expand rồi contract của NFR18.
- Tên và mô tả theme là chuỗi của admin, không nằm trong DB (NFR17).
- Quyền `holiday-theme:update` là một dòng của `app.permissions` (V20), gán cho `ADMIN`.

### Nội dung 6 ngôn ngữ (F03 trở đi)

Theo ADR-0005: bảng gốc cho phần không dịch; bảng `<thực thể>_translations` khóa `(id, locale)`, có `slug`, `UNIQUE (locale, slug)`, các cột chữ, `seo_title`, `seo_description`, `status` `DRAFT` hay `PUBLISHED`; bảng tham chiếu `app.locales`. Trang chỉ có ở ngôn ngữ có bản dịch `PUBLISHED`. Slug theo ngôn ngữ, segment URL theo ADR-0004.

```mermaid
%%{init: {"themeVariables": {"lineColor": "#8b95a7", "signalColor": "#8b95a7", "actorLineColor": "#8b95a7"}}}%%
erDiagram
  locales ||--o{ route_translations : ""
  routes ||--o{ route_translations : ""
  routes {
    uuid id PK
    varchar status
    integer price_4_seat_vnd
    integer price_7_seat_vnd
  }
  route_translations {
    uuid route_id PK
    varchar locale PK
    varchar slug "UNIQUE (locale, slug)"
    varchar name
    varchar seo_title
    varchar seo_description
    varchar status "DRAFT, PUBLISHED"
  }
  locales {
    varchar code PK "en, vi, ko, zh, ja, fr"
    varchar bcp47 "zh-Hans"
    smallint position
  }
```

Bảng `routes` ở đây chỉ là ví dụ của mẫu: cột thật do Epic F03 chốt.

### Theme dịp lễ

Một theme là: một dòng `holiday_themes` (migration chỉ thêm), một khối `[data-holiday="<mã>"]` ở `tokens.css` của web và admin, chuỗi và ảnh xem trước ở admin (ADR-0003). Sáng hay tối nằm ở trình duyệt (`data-mode`), theme dịp lễ ở api (`data-holiday`). Hẹn giờ theme là việc sau MVP: khi có, api thêm bảng lịch và một job đổi theme đang dùng.

## API Design

Chung cho mọi endpoint: tiền tố `/api/v1/` (ADR-0006), danh từ số nhiều, kebab-case (API-001); lỗi là `application/problem+json` (API-005); endpoint cần đăng nhập nhận access token của ADR-0001 và kiểm quyền theo method và path trong `SecurityConfig`. Hợp đồng chi tiết của PCAR-8 ở mục API Contract của [plan.md](plan.md).

| Loại | Endpoint | Người gọi | Epic |
|---|---|---|---|
| Công khai | `GET /api/v1/site-settings` | web (server, mạng nội bộ), admin | PCAR-8 |
| Công khai | `GET /api/v1/holiday-themes` | admin | PCAR-8 |
| Có đăng nhập | `PUT /api/v1/site-settings/holiday-theme` (quyền `holiday-theme:update`) | admin | PCAR-8 |
| Có đăng nhập | `POST /api/v1/auth/tokens`, `POST /api/v1/auth/revocations`, `/api/v1/users/me` | admin | PCAR-4; đường dẫn có `v1` từ PCAR-8 |
| Webhook của web | `POST {web}/api/revalidate` (secret chung) | api | PCAR-8 |
| Công khai, theo ngôn ngữ | `GET /api/v1/routes?locale=ko`, `GET /api/v1/routes/by-slug/{slug}?locale=ko` (ví dụ) | web | F03 trở đi |
| Có đăng nhập | `GET/POST/PUT/DELETE /api/v1/admin/...` của từng thực thể, đủ 6 bản dịch | admin | F03 trở đi |

- API công khai chỉ trả trường công khai và nội dung `PUBLISHED`. Chưa có giới hạn số request: web gọi qua mạng nội bộ và cache kết quả. Khi một endpoint công khai bị trình duyệt gọi trực tiếp (như bảng đặt xe ở F05), Epic đó thêm giới hạn số request.
- Api từ chối mọi đường dẫn không khai báo: `SecurityConfig` kết thúc bằng `denyAll`, nên endpoint mới nào cũng cần matcher của nó, và một đường dẫn không khai báo trả 401 khi không có token, 403 khi có. PCAR-153 đã gỡ các feature mẫu (`/api/products`, và catalog, order, payment, coupon… dưới `/api/v1/`) cùng bảng của chúng (V24). Đường dẫn cũ không version của đăng nhập (ADR-0006) còn lại, chờ một Task gỡ.
- Đổi một endpoint theo cách làm hỏng client thì thêm `/api/v2/...` cạnh bản `v1` (ADR-0006). `/robots.txt`, `/actuator/**` của api và `/api/revalidate` của web không có version.

## Media Pipeline

Ở PCAR-8 chưa có ảnh: ảnh giữ chỗ của hero là dải màu CSS. Đề xuất cho các Epic có ảnh và 3D; Epic đầu tiên lưu ảnh tải lên (F03 hay F10) viết ADR về nơi lưu.

**Ảnh**

- **Nơi lưu:** bản gốc tải lên qua admin, api kiểm loại (JPEG, PNG, WebP, AVIF) và kích thước (≤ 15 MB, cạnh dài ≤ 6000 px), lưu ở kho S3-compatible ngoài VPS, như Cloudflare R2 (không tính phí băng thông ra). Ảnh do thiết kế làm sẵn, không sửa trên admin, có thể nằm ở `apps/web/public/` đã nén.
- **Phục vụ:** `next/image` của web tạo AVIF rồi WebP theo `sizes`, chất lượng 70, bề rộng 480, 768, 1080, 1440, 1920. CSP `img-src 'self'` giữ nguyên vì trình duyệt chỉ thấy `/_next/image`. Cache ảnh đã tối ưu nằm ở `.next/cache` của container và mất khi deploy: chấp nhận ở MVP; nếu CPU của VPS không đủ, Epic đó đặt CDN trước web.
- **Ảnh LCP:** chỉ một ảnh mỗi trang được tải sớm (`preload`, `fetchpriority="high"`), ≤ 120 KB ở mobile. Mọi ảnh dưới màn hình đầu tải lười; mọi ảnh có `width`, `height` để CLS 0; alt tả cảnh thật.

**Model 3D (F02)**

- **Định dạng:** glTF nhị phân (`.glb`); hình nén Meshopt hay Draco; texture KTX2 (Basis Universal); ánh sáng tính sẵn vào lightmap, không đổ bóng thời gian thực.
- **Ngân sách đề xuất:** cảnh desktop ≤ 3 MB tổng tải; bản mobile ≤ 1 MB và nhẹ hơn. Máy yếu (`ld-solid` của NFR8, hay không có WebGL2) dùng video ngắn hay chuỗi ảnh thay cảnh.
- **Tải sau:** Three.js, GSAP và model tải sau LCP, khi trình duyệt rảnh và section vào màn hình, chỉ ở trang dùng chúng. Chữ và ảnh tĩnh của section hiện trước.
- Epic F02 chốt ngân sách bằng số đo trên trang thật, và CI (AC39, AC40) vẫn chặn.

## Environments, Domains, Backup and Monitoring

| Môi trường | Nhánh | Host web / admin / api | Basic auth | Cờ lập chỉ mục | Kênh liên hệ |
|---|---|---|---|---|---|
| Development | `develop` | `private-car-v1-dev` / `-admin-dev` / `-api-dev` `.ao.t2g.io.vn` | Mọi host | Tắt | Giá trị thử, seed chỉ chạy ở profile `dev` (NFR19) |
| Staging | `release/*` | `private-car-v1-staging` / `-admin-staging` / `-api-staging` | Mọi host | Tắt | Trống tới khi bạn cho giá trị |
| Production | `main` | `private-car-v1` / `-admin` / `-api`; tên miền chính thức khi bạn mua | Admin và api tới khi đủ NFR14 | Tắt tới ngày ra mắt (Ask first) | Trống tới khi bạn cho giá trị |

- **Profile của api:** `SPRING_PROFILES_ACTIVE` trong file secrets là `dev` ở Development, `staging` ở Staging, `prod` ở Production (bạn đồng ý ngày 2026-12-05).
- **Tên miền:** `lanterndrivers.com` chưa mua và là tên tạm. Khi bạn chốt, một Task (lộ trình) đổi `SITE_URL`, `WEB_PUBLIC_URL`, tên thương hiệu và host của Caddy, không sửa code. Google Search Console xác minh tên miền bằng DNS.
- **Biến môi trường:** đọc lúc chạy (NFR15), khai trong `.ai-orchestrator/deploy.yaml` và `/etc/ao/secrets/private-car-v1/<môi trường>.env`. Danh sách ở mục Environment Variables của plan.
- **Sao lưu** (NFR23), cần trước khi Epic đầu tiên có nội dung nhập trên admin lên Production:
  - `pg_dump -Fc` của Production mỗi ngày bằng cron trên VPS, giữ 30 bản trên VPS;
  - đẩy một bản mỗi ngày lên kho S3-compatible ngoài VPS, đề xuất Cloudflare R2 với bucket có khóa ghi riêng, giữ 30 ngày bằng lifecycle rule;
  - chi phí: dump của MVP dưới 100 MB, 30 bản dưới 3 GB, nằm trong mức miễn phí 10 GB mỗi tháng của R2 (theo trang giá của Cloudflare lúc viết; kiểm lại khi đăng ký). Backblaze B2 là phương án thay, khoảng 6 USD mỗi TB mỗi tháng;
  - RPO ≤ 24 giờ, RTO ≤ 4 giờ; một lần thử khôi phục vào DB trống trước ngày ra mắt, ghi vào runbook.
- **Giám sát và cảnh báo**, trước ngày ra mắt:
  - kiểm từ bên ngoài mỗi 5 phút `/en` của web và `/actuator/health` của api ở Production, báo qua email khi lỗi 2 lần liền, đề xuất UptimeRobot bản miễn phí;
  - log của container giữ có vòng quay; log có IP như log của Caddy giữ ≤ 30 ngày (NFR22);
  - api log ERROR khi webhook làm mới hết lượt thử (NFR5);
  - Search Console và GA4 cho SEO và lượt liên hệ.

## Separate Instance for Another Operator

F12, sau MVP. Mỗi nhà xe một bản riêng, không multi-tenant:

1. Cùng mã nguồn; một repo hay nhánh phát hành riêng cho nhà xe đó.
2. Một bộ môi trường riêng: VPS riêng hoặc môi trường riêng trên cùng VPS, mỗi bộ có Postgres riêng.
3. Thương hiệu bằng cấu hình, không sửa code:
   - tên thương hiệu và kênh liên hệ ở `site_settings`, nhập bằng seed hay trang Thương hiệu của admin (F05);
   - màu ở `tokens.css` của web và admin (ADR-0003);
   - logo ở kho ảnh khi có;
   - tên miền và URL ở biến môi trường (ADR-0002).
4. Nội dung (tuyến, giá, bài viết) nhập trên admin của bản đó.
5. Mua license `cirrel` trước khi bán, vì admin đi kèm bản bán.

Điều kiện từ bây giờ, giữ trong mọi Epic: không viết cứng tên thương hiệu, số điện thoại, ID app chat, màu hay tên miền (Boundaries của SPEC).

## Technology Stack

| Phần | Chọn | Phiên bản | Từ |
|---|---|---|---|
| Web | Next.js (App Router, Cache Components, React Compiler), React | 16.4.6, 19.2.7 | Có |
| Đa ngôn ngữ của web | next-intl | 4.13.0 | Có |
| Sáng/tối của web | next-themes | 0.4.6 | Có |
| Font của web | Zalando Sans qua `next/font/google`, tự host lúc build; chữ Hàn, Nhật, Trung dùng font của máy | Theo Next 16.4.6 | PCAR-8 |
| Admin | React, Vite, React Router, TanStack Query, i18next | 19.2.7, 8, 7.18.6, 5.101.0, 26.3.1 | Có |
| Font của admin | Zalando Sans, ba file woff2 tự host trong `src/` của admin, kèm `OFL.txt` | Bản `v3` của Google Fonts | PCAR-8 |
| Style | CSS thuần, token custom property, CSS Modules, `@layer` (ADR-0003) | Không gói | PCAR-8 |
| UI component | HTML gốc ở PCAR-8; React Aria Components đề xuất cho widget phức tạp của admin | 1.23.0 lúc viết | F10 quyết |
| Animation | GSAP, ScrollTrigger | 3.15.1 | F02 |
| 3D | Three.js dùng trực tiếp | 0.187.0 | F02 |
| API | Spring Boot, Java, Spring Security (resource server, JWT HS256 của ADR-0001), Flyway | 4.0.10, 21, 7.0.9 | Có |
| Gọi lại web từ api | `RestClient`, `RetryTemplate` của Spring Framework 7 | Theo Spring Boot 4.0.10 | PCAR-8 |
| DB | PostgreSQL | 17 | Có |
| E2E | Playwright, `@axe-core/playwright` | 1.61.1, 4.12.1 | Có; axe thêm vào admin ở PCAR-8 |
| Đo tốc độ | Lighthouse CI (`@lhci/cli`, chạy Lighthouse 13.6.0) | 0.16.1 | PCAR-8 |
| Đo độ mượt | Playwright điều khiển Google Chrome bản ổn định qua CDP, script của web | 1.61.1 | PCAR-8 |
| Đo lường | gtag.js của GA4 và Google Ads, Consent Mode v2 | Tải lúc chạy | PCAR-8 |
| Hạ tầng | VPS 4 GB, Docker, Caddy, deployer của kit; GitHub Actions | Có | Có |
| Kho ảnh, bản sao lưu | S3-compatible ngoài VPS, đề xuất Cloudflare R2 | Không gói | Sao lưu trước Epic có nội dung; ảnh từ F03 hay F10 |
| Giám sát | Kiểm từ ngoài, đề xuất UptimeRobot bản miễn phí | Không gói | Trước ra mắt |

## ADRs

- [ADR-0001](../../adr/0001-api-authentication.md): đăng nhập của api bằng JWT HS256 tự phát (PCAR-4).
- [ADR-0002](../../adr/0002-web-runtime-rendering.md): web render lúc request, đọc cấu hình môi trường lúc chạy, dữ liệu của api trong cache có tag.
- [ADR-0003](../../adr/0003-css-tokens-and-themes.md): CSS thuần với token, CSS Modules, hai thuộc tính theme.
- [ADR-0004](../../adr/0004-url-and-locale-structure.md): mọi trang có tiền tố ngôn ngữ, `/` chuyển 308 tới `/en`.
- [ADR-0005](../../adr/0005-multilingual-content-model.md): nội dung 6 ngôn ngữ ở bảng bản dịch, slug theo ngôn ngữ.
- [ADR-0006](../../adr/0006-api-version-in-url.md): version của api nằm trong URL, mọi endpoint dưới `/api/v1/`.
