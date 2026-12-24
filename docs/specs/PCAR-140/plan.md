# Implementation Plan: Vẽ lại trang tuyến USR-ROUT02 theo bản vẽ Claude Design đã duyệt

> **Epic:** PCAR-140 · **Jira:** https://phunghuutung12b4.atlassian.net/browse/PCAR-140 · **Spec:** [spec.md](spec.md) · **Design:** [design.md](design.md) · **Tasks:** tracked in Jira under PCAR-140

## Overview

Epic chỉ đổi giao diện của web, nên mọi item là của `fe-dev`. Thứ tự làm:

1. **Nền:** design system và khung của trang tuyến; dữ liệu đo của CI có đủ khối mới; sửa ví dụ giá trong tài liệu cũ.
2. **Giá "VND"** ở mọi trang của web, và khối điểm dừng, không có giá nên làm cùng lúc được.
3. **Các khối còn lại của trang tuyến,** ba item cùng lúc: đầu trang; giá, gồm và không gồm, đón sân bay; cuối trang.
4. **Phần cần cả trang:** mục lục, rồi 6 ngôn ngữ, accessibility và lần đo cuối.

Sau mỗi item, trang tuyến trên Development vẫn chạy đủ. Trong lúc làm, trang có khối mới xen khối cũ; hết Phase 3 thì trang giống bản vẽ trừ mục lục, và hết Phase 4 thì đủ.

## Architecture Decisions

Không quyết định nào ở đây khó đảo lại, nên Epic không có ADR mới. ADR-0002 (render ở server), ADR-0003 (token và CSS Modules) và ADR-0007 (CSS nội tuyến) vẫn đứng.

### Trang tuyến có component riêng ở chỗ khác bản cũ

Trang tour, danh sách tuyến, danh sách tour và trang thuê theo giờ dùng chung component với trang tuyến, và không được đổi gì ngoài chỗ ghi giá (AC24). Vì vậy, khối nào của bản vẽ khác bản cũ thì trang tuyến có component mới, thay vì thêm nhánh vào component chung.

| Khối | Trang tuyến | Component chung |
|---|---|---|
| Đầu trang (.2–.7) | `route-hero.tsx` có markup riêng, `route-line.tsx` mới | `DetailHero` chỉ còn trang tour dùng |
| Giá (.9–.12) | `route-prices.tsx` mới | `PriceCards` chỉ còn trang tour dùng; bỏ prop `contactLinks`, và bỏ `stacked` vì từ nay luôn xếp dọc |
| Gồm, không gồm (.13, .14) | Khung `ld-checklist` với một biến thể, đặt trong `RouteSection` | `Checklist` của trang tour và trang thuê theo giờ giữ H2 và khung cũ |
| Đón sân bay (.15) | Sửa tại chỗ: chỉ trang tuyến dùng | Không có |
| Điểm dừng (.16) | `route-journey.tsx` mới, thay `route-stops.tsx` | Trang tour giữ `ld-timeline`. CSS module và `STOP_PHOTO_SIZES` mà nó đang mượn của `route-stops` chuyển sang `features/day-trips` |
| Chiều ngược lại (.17) | Sửa tại chỗ: chỉ trang tuyến dùng | Không có |
| Tuyến khác (.18) | `route-fare-card.tsx` mới, trong hàng thẻ dùng chung | `RouteCard` của danh sách tuyến giữ nguyên. Hàng thẻ tách khỏi `more-routes.tsx` thành `card-row.tsx`; "More day trips" giữ H2 cũ |
| Dải kêu gọi (.19) | `CtaBand` với một prop tùy chọn | Không có prop đó thì như cũ |
| Mục lục (.22) | `route-contents.tsx` mới | Không có |

Class cũ không còn trang nào dùng thì gỡ trong chính item thay nó (NFR4). Class mà chỉ trang tour còn dùng thì để nguyên chỗ, để không đụng tới giao diện trang tour.

### Khung trang

Hôm nay một cột 1200 px bọc mọi khối sau ảnh bìa, nên dải nền của khối điểm dừng không tràn hết màn hình được. Task 1 bỏ cột chung đó: mỗi khối tự có cột 1200 px, lề và khoảng cách phía trên. Cột 1200 px là max-width đã gồm lề: từ 900 px lề là 32 px mỗi bên, nên nội dung rộng tối đa 1136 px.

- Khoảng cách giữa các khối: 48 px, và 80 px từ 900 px. Khối không có thì không để lại khoảng trống.
- Lề 16 px dưới 900 px: đặt lại `--gutter` trên `<main>` của trang tuyến. Header, footer và các trang khác giữ `--gutter` của `tokens.css`.
- Không dùng `100vw` để làm dải tràn ngang: nó tính cả thanh cuộn, nên làm trang desktop cuộn ngang.
- Không đặt `overflow: hidden` hay `auto` ở phần tử nào bao khối điểm dừng: phần tử đó sẽ thành khung cuộn của `view()`, và xe đứng yên.

Năm khối có H2 dùng chung một component:

```tsx
// features/routes/components/route-section.tsx
export type RouteSectionId = 'prices' | 'included' | 'airport' | 'stops' | 'more'; // NFR7: không đổi tên sau khi lên Production

interface RouteSectionProps {
  readonly id: RouteSectionId;
  readonly title: string; // H2: 32/38 từ 900px, 26/32 dưới đó; đặt tên cho section
  readonly lead?: ReactNode; // chip hay câu dẫn, dưới H2 12px
  readonly band?: boolean; // dải nền --bg-alt tràn ngang, cho khối .16
  readonly children: ReactNode;
}
```

### Một cách ghi giá

`lib/routes/money.ts` là nơi duy nhất ghép số với "VND" (NFR9). Phần thêm vào không đổi kiểu đang có, nên các chỗ ghi giá trên một dòng không phải sửa code:

```ts
// lib/routes/money.ts
export interface VndParts {
  readonly amount: string; // "1,300,000", theo formatter của ngôn ngữ trang
  readonly unit: 'VND'; // hằng số, không dịch
}
export function vndParts(format: RouteFormatter, vnd: number): VndParts;
export function formatVnd(format: RouteFormatter, vnd: number): string; // `${amount}\u00a0${unit}`

// features/routes/components/use-route-price.ts, và RouteCardPrice của use-route-card.ts
export interface RoutePriceText {
  readonly vnd: string; // trên một dòng
  readonly vndParts: VndParts; // cho thẻ đặt "VND" ở dòng riêng
  readonly usd: { readonly text: string; readonly label: string } | null; // như cũ
}
```

Thẻ đặt "VND" ở dòng riêng dùng một component, `vnd-lines.tsx`, với class `ld-vnd`:

```html
<dd class="ld-vnd"><span class="ld-vnd__amount">1,300,000</span>&nbsp;<span class="ld-vnd__unit">VND</span></dd>
```

- `ld-vnd` mang cỡ chữ của đơn vị, 13/18 600; `ld-vnd__amount` mang cỡ của số, và `white-space: nowrap`.
- Xuống dòng bằng `.ld-vnd__unit::before { content: '\A'; white-space: pre; }`, không bằng `display: block`.

Lý do: sa đã đo hai cách trong Chromium, Firefox và WebKit, với font Zalando Sans và giá `12,500,000`. Cách này chép ra đúng "12,500,000 VND" ở cả ba. Với `display: block`, Chromium và WebKit chép ra hai dòng, trái NFR9. Ở cột hẹp nhất, 152 px của thẻ gói thuê theo giờ, số rộng 146,6 px và thẻ không tràn.

### Mục lục

- Một hàm thuần, `routeContents()`, trả các dòng của mục lục từ dữ liệu của tuyến, theo cùng điều kiện mà mỗi khối dùng để ẩn. E2E so các link của mục lục với các id có trên trang, để hai bên không lệch nhau.
- Link là `<a href="#prices">` thường, không qua `Link` của next-intl, là client component (NFR4).

### Chuỗi giao diện

- Mỗi item thêm chuỗi mới của khối nó làm, ở cả 6 ngôn ngữ, đúng chữ của bảng trong SPEC: `RouteDetails` (Story 5), `RoutePage` (Story 6), namespace mới `RouteContents` (Story 9).
- Các chuỗi tiếng Pháp viết lại đổi cùng lúc ở Story 10, để kiểm một lần trên cả trang.
- **Duyệt bản dịch** (Q6 của SPEC): bạn duyệt plan này ở cổng ② là duyệt luôn hai bảng chuỗi ở story "Ngôn ngữ, accessibility và các trang dùng chung" của SPEC, nên không PR nào chờ duyệt bản dịch. Cần xem kỹ nhất là "per car" ở ja, ko và zh, như SPEC ghi. PR đổi một chuỗi khác với bảng thì phải hỏi lại bạn.
- **Câu dẫn điểm dừng bản tiếng Pháp** là "Dans l’ordre de votre passage ({from} – {to}).", thay "Dans l’ordre où vous les passez ({from} – {to})." trong bảng của SPEC: cùng nghĩa, tự nhiên hơn. ba sửa SPEC trước khi Story 5 bắt đầu; nếu hai tài liệu còn khác nhau thì theo câu ở đây.

## Database Changes

Không có: không migration, không đổi lược đồ, seed hay cache (NFR8). Bản web cũ và mới chạy với cùng một api, nên deploy hay rollback chỉ đổi image của web, và không cần bước expand hay contract nào.

## API Contract

Không có Story nào có cả phần FE và BE. Web đọc các API đang có và không đổi gì: `GET /api/v1/routes`, `/api/v1/routes/{slug}`, `/api/v1/tours`, `/api/v1/tours/{slug}`, `/api/v1/hourly-packages`. Hợp đồng giữa các item là các kiểu TypeScript ở mục trên.

## Testing

- **File E2E mới,** vì số AC của Epic này trùng số của Epic cũ. File cũ giữ mã AC cũ, và item nào đổi giao diện của khối nào thì sửa test cũ của khối đó. Mỗi file mới có cặp cổng riêng trong `STUB_SITE_PORTS`, chia sẵn để các lane không trùng cổng:

  | Item | File ở `apps/web/e2e/` | Tên trong `STUB_SITE_PORTS`, cổng web |
  |---|---|---|
  | Story 4 | `vnd-prices.spec.ts` | `vndPrices`, 3084 |
  | Story 5 | `route-journey.spec.ts` | `routeJourney`, 3086 |
  | Story 6 | `route-top.spec.ts` | `routeTop`, 3088 |
  | Story 7 | `route-prices.spec.ts` | `routePrices`, 3090 |
  | Story 8 | `route-end.spec.ts` | `routeEnd`, 3092 |
  | Story 9 | `route-contents.spec.ts` | `routeContents`, 3094 |
  | Story 10 | `route-languages.spec.ts` | `routeLanguages`, 3096 |

- **Dữ liệu của stub:** Story 4 và Story 5 build cùng lúc, nên mỗi item có file dữ liệu riêng trong `e2e/support/`: Story 5 viết `journey-data.ts`, Story 4 viết `route-data.ts` với tuyến đủ khối, tuyến ít dữ liệu, giá 8 chữ số và lúc chưa có tỷ giá. Story 6 tới Story 10 dùng lại và chỉ thêm.
- **Ảnh trên stub site:** stub api trả 404 cho ảnh, trừ khi có `upstream` là api thật với dữ liệu thử, như `routes-accessibility.spec.ts` đang làm.
- **AC17 và AC18** chạy trên stub site, vì đó là bản build production. CSS của bản build khác CSS của `next dev`.
- **Chụp cả trang** thì bật giảm chuyển động. Không bật thì ảnh điểm dừng ngoài màn hình ra mờ 0,35, và trông như lỗi.
- **AC3** kiểm lại ở mỗi item đổi chỗ có giá của trang tuyến (Story 6, 7, 8), với giá 7 và 8 chữ số ở 390, 600, 900, 1024 và 1440 px. Test tìm giá theo chữ "VND", không theo class, nên vẫn đúng khi khối đổi markup.
- **AC24:** item nào sửa component dùng chung (Story 4, 5, 7, 8) thì chụp trang tour, danh sách tour, danh sách tuyến và trang thuê theo giờ ở 390 và 1440 px, trước và sau, với cùng dữ liệu thử, rồi đính vào PR. Hai ảnh chỉ được khác ở chỗ ghi giá. Test cũ của trang tour phải sửa gì ngoài giá là dấu hiệu item đã làm hỏng AC24.
- **Tốc độ (AC25, NFR1–NFR6):** item nào đổi trang tuyến (Task 1, Story 4 tới Story 10) thì chạy `perf:lighthouse` trước khi mở PR; Story 5 chạy thêm `perf:smoothness`. Lane khác đang build làm số xấu đi, nên đo `develop` và nhánh liền nhau, và ghi cả hai cùng `benchmarkIndex` vào PR. CI là nơi quyết định.

## Task List

Thứ tự build từ trên xuống. "Task n" và "Story n" là số của plan; ba thêm key Jira trước mỗi dòng khi tạo item. Số file tính file code, không tính test, CSS module, file `messages`, `web.md`, và các dòng nối khối vào `page.tsx`.

`runs.agents_per_role` của `project.yaml` cho fe-dev 4 lane, và `lanes_max` cũng là 4, nên các item không phụ thuộc nhau build cùng lúc. Dưới mỗi phase ghi item nào chờ item nào.

Mức: Task 2 và Task 3 là light, các item khác là standard, và không item nào có effort riêng. Story 4 đổi cách ghi giá nhưng không đổi phép tính hay dữ liệu, nên không phải heavy.

### Phase 1: Nền

- [ ] Task 1: Design system của web · fe-dev · level standard · task: nền dùng chung cho USR-ROUT01, USR-ROUT02, USR-TRIP01, USR-TRIP02, USR-TRIP03
  - Các mục "mới" của Design System trong `design.md` mà nhiều khối dùng, và khung trang:
    - `src/styles/tokens.css`: `--sky` (sáng và tối), kiểu chữ h3 22/28, kiểu chữ giá 17/22, và các cỡ 48 px (vòng số), 30 px (xe), 14 px (vòng đầu cuối);
    - `src/styles/routes.css`: `ld-step` và phần con, `ld-card`, `ld-fare`, `ld-vnd`, đủ trạng thái hover, focus và giảm chuyển động;
    - `src/components/icon.tsx`: icon một người;
    - `src/features/routes/components/route-section.tsx`, và `vnd-lines.tsx` nhận `amount` và `unit`;
    - `src/app/[locale]/routes/[slug]/page.tsx` và CSS module: khung ở mục "Khung trang".
  - Ngoài khung, chưa trang nào dùng các phần mới. Khách thấy một thay đổi nhỏ: các khối của trang tuyến cách nhau 80 px từ 900 px, và lề còn 16 px từ 600 tới 899 px.
  - `ld-steps` cũ giữ nguyên tới Story 7.
  - `design-system.test.ts`: thêm cặp `accent-text` trên `bg-alt`. Cập nhật `docs/design-system/web.md`.
- [ ] Task 2: Tuyến đo của CI có đủ các khối mới · fe-dev · level light: chỉ dữ liệu thử của phép đo, không có code nào chạy trên các môi trường
  - NFR6; `scripts/perf/stub-routes.mjs`: 3 điểm dừng có ảnh, 3 tuyến khác cùng điểm đi, và tuyến chiều ngược lại. Dùng lại ảnh thử đã có.
  - Kiểm: `perf:lighthouse` và `perf:smoothness` đạt mọi ngưỡng ở cả 4 trang đo. Ghi số của trang tuyến vào PR: đó là mốc so cho các item sau.
- [ ] Task 3: Ví dụ giá của web trong tài liệu PCAR-52 và PCAR-104 ghi "VND" · fe-dev · level light: chỉ sửa chữ trong tài liệu
  - `spec.md` và `design.md` của hai Epic, theo mục "Chỗ thay SPEC cũ" của SPEC.
  - Chỉ đổi chỗ nói về giá hiện trên web. Giữ "₫" ở chỗ nói về admin, ở luật nhập giá và ở bảng dữ liệu thử. `plan.md` của hai Epic giữ nguyên, vì nó ghi lại cách đã làm.

Ba item build cùng lúc, ba lane fe-dev: chúng không sửa chung file nào.

### Checkpoint: Nền

- [ ] `lint`, `typecheck`, `test:coverage`, `build` của web xanh.
- [ ] Hai check `project / perf` xanh với dữ liệu đo mới.
- [ ] Trang tuyến trên Development vẫn đủ khối, và không cuộn ngang ở 390, 600, 900 và 1440 px.

### Phase 2: Giá và điểm dừng

- [ ] Story 4: Giá ghi bằng "VND" ở mọi trang của web · fe-dev · level standard · seo: USR-ROUT01, USR-ROUT02, USR-TRIP01, USR-TRIP02, USR-TRIP03
  - AC1–AC4, và AC24 cho phần giá. USR-ROUT01.11, USR-TRIP01.10, USR-TRIP02.5, .8, .13, .14, .26, USR-TRIP03.10, .11, và các chỗ ghi giá đang có của USR-ROUT02.
    - `src/lib/routes/money.ts`: `vndParts`, `formatVnd`;
    - `src/features/routes/components/use-route-price.ts`, `use-route-card.ts`: thêm `vndParts`;
    - `route-card.tsx`, `src/features/day-trips/components/tour-card.tsx`, `src/features/hourly-hire/components/package-list.tsx`: "VND" ở dòng riêng.
  - Sáu file, hơn mức 5: mỗi file chỉ đổi vài dòng, và tách ra thì web có lúc ghi giá hai kiểu.
  - Sửa 21 file test có giá của web (Testing Strategy của SPEC), kể cả ba file ở `e2e/`; phần kiểm admin trong đó giữ "₫". Đổi 3 ví dụ giá của `web.md`.
- [ ] Story 5: Điểm dừng như một hành trình · fe-dev · level standard · seo: USR-ROUT02
  - AC15–AC18; USR-ROUT02.16; NFR3, NFR5, NFR10.
    - `src/features/routes/components/route-journey.tsx` và `use-route-journey.ts`: thay `route-stops.tsx` và `use-route-stops.ts`;
    - `src/features/day-trips/components/tour-itinerary.tsx`: CSS module và `STOP_PHOTO_SIZES` của chính nó, giao diện giữ nguyên.
  - Ảnh điểm dừng: `sizes` theo bề rộng thật, là `(min-width: 1200px) 512px, (min-width: 900px) calc(50vw - 88px), calc(100vw - 76px)`.
  - Gỡ `ld-timeline__item--end` và `ld-timeline__place`. Sửa test AC19, NFR6 và NFR23 của PCAR-52 ở `route-page-details.spec.ts`. Tên vùng "Stops along the way" giữ nguyên, vì `e2e/place-name.spec.ts` đọc nó.
  - Câu dẫn bản tiếng Pháp theo mục "Chuỗi giao diện".

Story 4 và Story 5 chờ Task 1, rồi build cùng lúc, hai lane fe-dev: Story 5 không có giá.

### Checkpoint: Giá và điểm dừng

- [ ] E2E của AC1–AC4 và AC15–AC18 pass; E2E của PCAR-52 và PCAR-104 pass.
- [ ] Trên Development, 5 trang có giá ghi "VND" ở 6 ngôn ngữ, và admin vẫn ghi "₫".
- [ ] Trang tour không đổi gì ngoài chỗ ghi giá.

### Phase 3: Các khối còn lại của trang tuyến

- [ ] Story 6: Đầu trang tuyến · fe-dev · level standard · seo: USR-ROUT02
  - AC5–AC8; USR-ROUT02.2–USR-ROUT02.7; NFR2, NFR10.
    - `src/features/routes/components/route-hero.tsx` và `use-route-hero.ts`: tấm tiêu đề, giá "from" với "per car";
    - `route-line.tsx`: dải cung đường, tới 20 điểm dừng và tên dài như `design.md` .6;
    - `detail-hero.tsx`: `coverSizes` thành bắt buộc, vì chỉ trang tour còn dùng nó.
  - Thứ tự DOM là thứ tự của AC5 (giá đứng trước dải cung đường); bố cục desktop xếp lại bằng vùng của CSS grid.
  - Trang tuyến không còn `ld-price-chip`: sửa `route-page.spec.ts`, `e2e/exchange-rate.spec.ts` và `e2e/route-edit.spec.ts`.
- [ ] Story 7: Giá, gồm và không gồm, đón sân bay · fe-dev · level standard · seo: USR-ROUT02
  - AC12–AC14; USR-ROUT02.9–USR-ROUT02.15.
    - `src/features/routes/components/route-prices.tsx`: hai thẻ, icon người theo sức chứa, "Book by chat" từ 900 px;
    - `price-cards.tsx`: bỏ phần chỉ trang tuyến dùng;
    - `checklist.tsx`: tách khung khỏi H2, thêm biến thể một cột rộng hết khung;
    - `airport-pickup.tsx` và `use-airport-pickup.ts`: `ld-step` với vòng số, bỏ "Step n".
  - Gỡ `ld-steps__*`, `--step-icon` và chuỗi `pickupStep` ở 6 ngôn ngữ. Sửa test AC17, AC18 và AC23 của PCAR-52.
- [ ] Story 8: Cuối trang tuyến · fe-dev · level standard · seo: USR-ROUT02
  - AC19–AC21; USR-ROUT02.17–USR-ROUT02.21.
    - `src/features/routes/components/return-trip-link.tsx`;
    - `route-fare-card.tsx`: thẻ trắng với `ld-card` và `ld-fare`; link ở tên H3 và phủ cả thẻ; không có nhãn "Airport pickup";
    - `more-routes.tsx` và `card-row.tsx`: tách hàng thẻ;
    - `cta-band.tsx`: prop tùy chọn cho nhóm nút rộng tối đa 420 px, căn phải từ 900 px.
  - Sửa test AC20 của PCAR-52 ở `route-page-end.spec.ts`, và `e2e/route-edit.spec.ts` nếu nó đọc thẻ cũ.

Ba item chờ Story 4, vì cả ba ghi giá, rồi build cùng lúc, ba lane fe-dev. Chúng cùng sửa `page.tsx`, `routes.css` và `web.md`, mỗi item một chỗ, nên item merge sau rebase lên item merge trước. Story 5 không chặn item nào ở phase này.

### Checkpoint: Các khối của trang tuyến

- [ ] E2E của AC5–AC8, AC12–AC21 pass; hai check `project / perf` xanh.
- [ ] Trang tuyến trên Development giống bản vẽ ở 1440 và 390 px, trừ mục lục và các chuỗi tiếng Pháp viết lại.

### Phase 4: Cả trang

- [ ] Story 9: Mục lục cạnh phần giới thiệu · fe-dev · level standard · seo: USR-ROUT02
  - AC9–AC11; USR-ROUT02.8, USR-ROUT02.22; NFR7.
    - `src/features/routes/model/route-contents.ts`: `routeContents()`;
    - `src/features/routes/components/route-contents.tsx`: `nav` có tên, chỉ từ 900 px;
    - `page.tsx`: lưới hai cột, phần giới thiệu đứng trước mục lục trong HTML.
- [ ] Story 10: Trang tuyến ở 6 ngôn ngữ và với mọi cách nhập · fe-dev · level standard · seo: USR-ROUT01, USR-ROUT02
  - AC22–AC25; NFR1, NFR4, NFR11; USR-ROUT01.8 và mọi khối của USR-ROUT02.
    - `messages/fr.json`: 5 chuỗi viết lại, và U+202F trước "?" và ":" ở 4 chuỗi mà mục SEO nêu;
    - lỗi mà các lần kiểm dưới đây tìm ra, sửa ngay trong item này.
  - Kiểm trên cả trang đã đủ khối:
    - axe ở 4 tổ hợp theme, với trang đủ dữ liệu và trang ít dữ liệu. Bộ luật axe của dự án không xét thứ tự tiêu đề, nên có test riêng cho một H1 và không nhảy cấp;
    - bàn phím, vòng focus, vùng chạm 44 px, bề ngang 320 px, chữ phóng to 200%;
    - AC24: so 4 trang khác với bản ở commit `548fbb3`, là `develop` trước Epic;
    - CSS nén trong HTML của bản build ≤ 14 KB, JS không tăng, và số Lighthouse so với bảng NFR1.

Story 9 chờ Story 5, Story 7 và Story 8, vì mục lục trỏ tới id của các khối đó. Story 10 chờ Story 6 và Story 9, vì nó kiểm cả trang. Hai item build lần lượt.

### Checkpoint: Hoàn tất

- [ ] E2E của AC1–AC25 pass; E2E của PCAR-52 và PCAR-104 pass; hai check `project / perf` xanh.
- [ ] QA so trang tuyến trên Development với bản vẽ ở 1440 và 390 px, theo Success Criteria của SPEC.
- [ ] Trang tuyến được xem ở 6 ngôn ngữ, theme sáng và tối.
- [ ] Không còn "₫" ở trang nào của web, trừ chữ bạn tự gõ ở admin.

## New Libraries

Không có.

## Risks and Mitigations

| Risk | Impact | Mitigation |
|---|---|---|
| LCP mobile của trang tuyến đã sát ngưỡng: 3,5 s, cảnh báo từ 3,5 s và chặn từ 4 s | High | Task 2 đo với đủ khối ngay từ đầu, trước khi đổi giao diện. Mỗi item đo trước khi mở PR. Trang chậm đi thì sửa trang; đổi ngưỡng là việc bạn quyết |
| Sửa component dùng chung làm đổi trang tour hay danh sách tuyến | High | Trang tuyến có component riêng; ảnh trước và sau ở mỗi PR; Story 10 so lại cả 4 trang với bản trước Epic |
| Ba lane của Phase 3 cùng sửa `page.tsx`, `routes.css` và `web.md` | Medium | Task 1 dựng khung trước, nên mỗi item chỉ thay khối của nó; cổng của stub site đã chia sẵn; item sau rebase lên item trước |
| CSS của trang tuyến vượt 14 KB nén: hôm nay 9,8 KB, bản vẽ thêm khoảng 2,9 KB | Medium | Mỗi item gỡ class cũ mà nó thay; Story 10 đo tổng |
| Giá 8 chữ số ở thẻ gói thuê theo giờ chỉ còn dư khoảng 2 px ở màn hình 900 px | Medium | Dùng đúng markup của mục "Một cách ghi giá", đã đo ở ba trình duyệt; AC3 kiểm ở 5 bề ngang |
| Ảnh điểm dừng bị kẹt ở trạng thái mờ | Medium | Kiểu mặc định là trạng thái cuối (NFR5); AC18 chạy thêm với máy giảm chuyển động, trên bản build production |
| Mục lục trỏ tới khối không có trên trang | Low | Story 9 làm sau các khối; E2E so link với id ở trang đủ và trang ít dữ liệu |
| Bản dịch vi, ja, ko, zh, fr sai nghĩa | Medium | Bạn duyệt hai bảng chuỗi cùng plan ở cổng ②, trước mọi PR; Story 10 xem lại cả trang ở 6 ngôn ngữ |

## Open Questions

Không còn câu hỏi mở. Ngày 2026-12-25 bạn đồng ý đề xuất của câu Q1 (duyệt bản dịch) và câu Q2 (câu dẫn điểm dừng bản tiếng Pháp). Cả hai quyết định nằm ở mục "Chuỗi giao diện".
