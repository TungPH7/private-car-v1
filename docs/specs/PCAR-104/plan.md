# Implementation Plan: Tour trong ngày: trang tour có SEO, giá xe 4 và 7 chỗ, lịch trình, và trang thuê xe theo giờ

> **Epic:** PCAR-104 · **Jira:** https://phunghuutung12b4.atlassian.net/browse/PCAR-104 · **Spec:** [spec.md](spec.md) · **Tasks:** tracked in Jira under PCAR-104

## Overview

Epic dùng lại nền của PCAR-52 (địa điểm, ảnh, loại xe, tỷ giá, bản dịch, làm mới web, khối của trang tuyến, mẫu form admin) và làm theo thứ tự sau:

1. **Nền:** design system của web và admin; lược đồ V23 cùng quyền và matcher của mọi API mới.
2. **Trang của web:** danh sách tour (kèm dữ liệu thử), trang tour, cuối trang tour cùng trang đo của CI, menu và footer, form WhatsApp, rồi trang thuê theo giờ. Trang tour vào trang đo của CI ngay sau đầu trang và giá.
3. **Admin:** danh sách và thứ tự tour, form tour, địa điểm đang dùng ở tour, gói thuê theo giờ. Phần BE bắt đầu song song với bước 2.

Mọi item chạy trên Development với dữ liệu thử. Staging và Production không có tour hay gói nào cho tới khi bạn nhập (mục Dữ liệu thử của SPEC). Bản chứa Epic chờ quyết định release của bạn, như các Epic trước.

## Architecture Decisions

### Code của api

Hai package mới dưới `com.tungph7.learnpostgres`, cạnh `feature/route`:

- `feature/tour`: API công khai và admin của tour, thứ tự tour, chuyển hướng slug.
- `feature/hourlyhire`: API công khai và admin của gói thuê theo giờ.

**Ghi bằng JPA, đọc công khai bằng JDBC,** như tuyến:
- `Tour` là entity kế thừa `BaseEntity` (id UUIDv7, cột audit, `@Version`). Giá và bản dịch là `@ElementCollection`; dòng lịch trình là entity con `TourItineraryItem`, có chữ của dòng tự do theo ngôn ngữ. Một lần lưu là một transaction (NFR15).
- **`version` của tour tăng ở mọi lần lưu,** kể cả khi chỉ chữ của một dòng lịch trình đổi: Hibernate không tự tăng `version` của tour khi chỉ một entity con đổi. `AdminTourService` so `version` của request với tour trong DB trước khi đổi gì, rồi khóa tour với `OPTIMISTIC_FORCE_INCREMENT`. Lệch thì 409 `OPTIMISTIC_LOCK_CONFLICT`, có sẵn trong `ErrorCode` (NFR9).
- **Mỗi lần lưu thay cả lịch trình,** vì ADM-TRIP02.13 cho đổi loại một dòng giữa Địa điểm và Chữ tự do:
  - `AdminTourService` xóa mọi dòng cũ của tour, chữ của chúng đi theo `ON DELETE CASCADE`, rồi thêm các dòng của request với id mới, trong transaction của lần lưu;
  - không dòng nào được cập nhật tại chỗ, nên không lệnh UPDATE nào đổi `kind` của một dòng còn chữ, và khóa ngoại (`item_id`, `item_kind`) của chữ không cần `DEFERRABLE`. Cập nhật tại chỗ theo vị trí thì Hibernate chạy UPDATE `kind` trước khi xóa chữ, và khóa ngoại chặn lần lưu;
  - thứ tự của lệnh xóa và lệnh thêm không quan trọng: dòng mới có id mới, và `UNIQUE (tour_id, position)` là `DEFERRABLE`;
  - `ItineraryItemInput` không có id, và không API nào trả id của dòng, nên id đổi ở mỗi lần lưu là vô hại, như id của gói.
- Bảng gói ghi bằng JDBC. Một lần lưu: `UPDATE app.hourly_package_set SET version = version + 1 … WHERE id = 1 AND version = ?`; 0 dòng thì 409 `OPTIMISTIC_LOCK_CONFLICT` và không gì đổi. Rồi xóa mọi gói và thêm lại danh sách mới, trong cùng transaction. Gói không có URL, nên id của gói đổi ở mỗi lần lưu là vô hại: web chỉ dùng id làm giá trị của ô Gói trong một lần render.
- API công khai đọc bằng `JdbcClient`, theo mẫu `PublicRouteQueryRepository`: vài truy vấn có index mỗi request, trả record DTO.

**Chữ nhập ở admin** như tuyến (NFR10): api bỏ khoảng trắng đầu và cuối của ô một dòng, ô trống thành `null`; giá gồm và giá không gồm là mảng dòng; không ô nào nhận HTML hay Markdown. Chữ của một dòng lịch trình tự do tối đa 120 ký tự mỗi ngôn ngữ (đề xuất của ADM-TRIP02.24, chốt ở đây và ở NFR9).

**Luật của dòng lịch trình tự do** (AC16, Q5 của `design.md`), api kiểm ở biên dù admin đã kiểm:
- dòng `TEXT` cần chữ ở ít nhất một ngôn ngữ, bản Nháp hay Đã đăng;
- bản dịch `PUBLISHED` của ngôn ngữ L cần chữ ở L của mọi dòng `TEXT`;
- lỗi trỏ ô `itinerary[i].texts.<L>`, như `itinerary[1].texts.vi`.

**Quyền của admin** (NFR9, AC18). Thêm ở V23 và gán cho `ADMIN`, như PCAR-52:

| Quyền | Module | Dòng `http_method`, `path` | api kiểm quyền này ở |
|---|---|---|---|
| `tour:manage` | `tour` | `PUT /api/v1/admin/tours/{tourId}` | mọi method của `/api/v1/admin/tours`, `/api/v1/admin/tours/**`, `/api/v1/admin/tour-order`, `/api/v1/admin/tour-order/**` |
| `hourly-hire:manage` | `hourly-hire` | `PUT /api/v1/admin/hourly-packages` | mọi method của `/api/v1/admin/hourly-packages`, `/api/v1/admin/hourly-packages/**` |

- `SecurityConfig` kiểm quyền cho mọi method trên các path của nhóm, kể cả `GET`, vì API admin trả tour Ẩn và bản Nháp. Matcher đặt trước `/api/**`, từng path một.
- Mỗi path admin có thêm dạng `/**`, như `route-order/**` và `exchange-rate/**` có sẵn: path con, như `/api/v1/admin/tour-order/x` hay dấu `/` ở cuối, không có handler, nhưng vẫn đóng, không rơi xuống `/api/**` còn mở.
- `GET /api/v1/tours`, `GET /api/v1/tours/*` và `GET /api/v1/hourly-packages` mở, không cần token. Mẫu `/api/v1/tours/*` khớp đúng một đoạn, là slug, như `/api/v1/routes/*`.
- Task 2 thêm mọi matcher này một lần, trước khi có endpoint nào, nên các Story không sửa `SecurityConfig`, và phần bảo mật nằm trong một item (Task List).
- Ảnh bìa tải lên qua `POST /api/v1/admin/images` với quyền `image:upload` có sẵn (NFR12).
- Admin dùng `hasModule('tour')` và `hasModule('hourly-hire')` cho route, mục sidebar và nút.

**Mã lỗi mới** trong `ErrorCode`: `TOUR_SLUG_TAKEN` (409, có `locale` và `slug`), `TOUR_ORDER_STALE` (409). `PLACE_IN_USE` có sẵn, nay mang thêm `tours` (Story 11).

### Làm mới web: dùng lại tag `routes`

NFR2 để plan chọn. Plan dùng lại tag `routes`, không thêm tag:

- api: service ghi của tour, thứ tự tour và bảng gói phát sự kiện `RoutesChanged` có sẵn; `RouteRevalidation` gọi web sau khi transaction commit, như tuyến. Lưu một Địa điểm hay tỷ giá đã phát sự kiện này, nên trang tour, thẻ tour và USD của gói đổi theo mà không cần code mới (AC17, NFR2).
- web: `getTourList`, `getTour` và `getHourlyPackages` gắn `cacheTag(ROUTES_TAG)`.
- Lý do:
  - không đổi danh sách cho phép của webhook ở api hay web, và không đổi các request lúc khởi động của `WebRevalidationClient`;
  - một bản web cũ, như sau rollback, không bao giờ nhận một tag lạ;
  - không có thứ tự merge "web nhận tag trước, api gửi sau" như PCAR-52;
  - với dưới 100 tuyến và dưới 60 tour (NFR6), làm mới cả hai loại trang mỗi lần lưu vẫn nhẹ.
- Lưu một tour làm mới cả trang tuyến, và ngược lại. Đó là cái giá của một tag, và không trang nào chậm đi vì nó.

### Dữ liệu tour trên web

`src/lib/tours/`, theo mẫu `src/lib/routes/` của PCAR-52, dùng lại hằng số và `LastGoodStore` của `src/lib/routes/route-cache.ts`:

- `getTourList(locale)`, `getTour(locale, slug)` và `getHourlyPackages()` là hàm `'use cache'`:
  - `cacheTag(ROUTES_TAG)`; timeout 2 giây, không thử lại; `cacheLife` 15 phút khi api trả lời, 60 giây khi dùng bản tốt cuối cùng (NFR1, NFR3);
  - parse response bằng zod theo API Contract, ở `src/lib/tours/tour-schema.ts`.
- **Bản tốt cuối cùng** (NFR3): một bản cho mỗi ngôn ngữ của danh sách tour; một `LastGoodStore` tối đa 2.000 trang tour theo `locale/slug`; một bản của các gói.
- **Chưa từng lấy được bản nào** thì hàm trả `null`. Đây là câu trả lời của sa cho trạng thái "chưa từng lấy được dữ liệu nào" của USR-TRIP01.5 và USR-TRIP03.7:
  - danh sách tour, trang tour, trang thuê theo giờ và `sitemap.xml` ném lỗi, nên trả 500 có `noindex` qua `error.tsx`. Trang thuê theo giờ không hiện trạng thái "chưa có gói" với mã 200 trong trường hợp này (NFR3);
  - footer, khối "More day trips from {city}", bộ chọn ngôn ngữ và link tới trang thuê theo giờ của danh sách tour coi `null` như không có tour hay không có gói, và trang vẫn trả 200.
- `getTour` trả `found`, `not-found` hay `null`, như `getRoute`. Slug sai định dạng thì `not-found`, không gọi api. api trả tour với slug đang dùng; khác slug của URL thì trang gọi `permanentRedirect` (308) (AC9).
- **Footer và khối "More day trips from {city}"** đọc `getTourList(locale)`, như cột "Popular routes" và khối "More routes from…": `layout.tsx` đọc nó cùng `getRouteList(locale)`. Khối của trang tour lọc trong bộ nhớ theo `startPlace.id`, bỏ tour đang xem theo `id`, lấy 3 tour đầu (NFR1).
- **Bộ chọn ngôn ngữ trên trang tour** (AC8): `route-slug-map.ts` thêm map slug của tour từ `alternates` của danh sách tour, và `pathnameInLocale` nhận cả `/day-trips/{slug}`: ngôn ngữ có bản Đã đăng thì sang trang tour ở slug của ngôn ngữ đó, ngôn ngữ khác thì sang `/{l}/day-trips`. Map của tour thêm khoảng 3 KB sau nén vào RSC payload với 60 tour, như map của tuyến.
- **Tiền** (NFR18), ở `src/lib/routes/money.ts`:
  - mọi giá trừ giá mỗi km vượt: `usdFromVnd` có sẵn, tròn tới đô;
  - giá mỗi km vượt: số cent là `Math.floor((200 * vnd + rate) / (2 * rate))`, số nguyên trong `number` của JS. Dưới 1.000 cent thì viết `~$` rồi số có đúng hai chữ số thập phân theo quy ước của ngôn ngữ (`~$0.31` ở `/en`, `~$0,31` ở `/vi`); từ 1.000 cent thì như `usdFromVnd`; 0 cent hay chưa có tỷ giá thì không hiện USD. Unit test dùng bộ ví dụ của NFR18.
- **Câu tóm tắt đầu trang tour** (USR-TRIP02.8): `src/features/day-trips/model/tour-summary.ts` chọn `{vehicles}` (`both`, `four`, `seven`), giá thấp nhất, và tối đa 4 tên Địa điểm đầu của lịch trình nối bằng `Intl.ListFormat` của ngôn ngữ trang. Chuỗi ICU nằm trong `messages`.

### Hai form WhatsApp

`src/features/trip-booking/`, một form cho cả trang tour và trang thuê theo giờ (NFR4):

- **`TripBooking` là server component.** Nó đọc cấu hình thương hiệu, rồi đưa cho phần client: số WhatsApp đã kiểm E.164, tên thương hiệu, các lựa chọn (loại xe có giá của tour; hay các gói, mỗi gói với loại xe có giá của nó), tên tour và `{tourEn}`, chuỗi của tin ở ngôn ngữ trang cùng chuỗi của dòng tóm tắt tiếng Anh. Không có số WhatsApp hợp lệ thì không render gì (AC7).
- **`TripBookingForm` là client component duy nhất:** ô Gói (chỉ ở trang thuê theo giờ, `select`), ô Ngày (`input type="date"`), ô Số khách (`ld-stepper--solid`), ô Loại xe (nhóm radio `ld-choice`, như ghi chú của ux), nút. Đổi gói thì ô Loại xe giữ lựa chọn nếu gói mới có loại xe đó, không thì chọn loại đầu tiên, và vùng `role="status"` đọc "Car options updated" (USR-TRIP03.15).
- **Trước khi JS tải,** nút là thẻ `a` tới `https://wa.me/<số>`, `target="_blank"`, `rel="noopener noreferrer"`. Sau khi hydrate, bấm nút thì kiểm ô Ngày, dựng tin, `window.open(url, '_blank', 'noopener,noreferrer')`, rồi gửi `generate_lead` (NFR11).
- **Hàm thuần, có unit test** ở `src/features/trip-booking/model/`:
  - `build-trip-message.ts`: hai tin của SPEC, mỗi ngôn ngữ, ô Ngày trống (dòng Ngày để trống sau dấu hai chấm, dòng tóm tắt bỏ phần ngày cùng dấu phẩy), số ít và số nhiều, tour chưa có bản `en` Đã đăng; dùng lại `whatsAppMessageUrl` của `features/message-bar/model/build-message.ts`;
  - `trip-date.ts`: giá trị `YYYY-MM-DD` tách thành số, không qua `Date` của máy khách. "Hôm nay ở Việt Nam" tính như Tech Stack của SPEC: `Intl.DateTimeFormat` với `timeZone: 'Asia/Ho_Chi_Minh'`, `year: 'numeric'`, `month: '2-digit'`, `day: '2-digit'`, rồi `formatToParts(nowMs)` ghép `year`, `month`, `day` thành `YYYY-MM-DD`, tính lúc bấm. `trip-date.ts` không dùng cách cộng 7 giờ của `vietnamNow` trong `pickup-time.ts`, để plan và SPEC nói cùng một cách. vi viết `dd/MM/yyyy` và en viết `d MMM yyyy` với tên tháng tiếng Anh cố định, dựng bằng tay như `pickup-time.ts`; ko, zh, ja, fr qua `Intl.DateTimeFormat` với `timeZone: 'UTC'`;
  - số khách dùng lại `passengers.ts` của `features/message-bar/model` (1 tới 20, mặc định 2).
- Không thêm thư viện. JS mà form thêm vào trang ≤ 10 KB sau nén (NFR4), đo bằng `analyze:output` như PCAR-52.

### `lead_location` mới

`LeadLocation` của `src/lib/analytics/lead.ts` thêm (NFR11):

| Giá trị | Vị trí | Item |
|---|---|---|
| `day_trips_empty` | Nút liên hệ của trạng thái chưa có tour (USR-TRIP01.12) | Story 3 |
| `day_trips_cta` | Dải kêu gọi của danh sách tour (USR-TRIP01.13) | Story 3 |
| `day_trip_cta` | Dải kêu gọi của trang tour (USR-TRIP02.23) | Story 5 |
| `day_trip_contact_bar` | Thanh liên hệ cố định ở đáy trang tour (USR-TRIP02.25) | Story 5 |
| `day_trip_form` | Nút "Message on WhatsApp" của form trang tour (USR-TRIP02.20) | Story 7 |
| `hourly_hire_empty` | Nút liên hệ của trạng thái chưa có gói (USR-TRIP03.13) | Story 8 |
| `hourly_hire_cta` | Dải kêu gọi của trang thuê theo giờ (USR-TRIP03.22) | Story 8 |
| `hourly_hire_form` | Nút "Message on WhatsApp" của form thuê theo giờ (USR-TRIP03.20) | Story 8 |

`lead_source` giữ giá trị của kênh; với hai form là `whatsapp`. Sự kiện không mang chữ nào khách chọn.

### Menu, CSS và chuỗi của web

- **Menu:** `MAIN_MENU_ITEMS` thêm mục `dayTrips` trỏ `/day-trips`, ngay sau `routes`. Mục đó là "đang xem" ở `/day-trips`, mọi trang dưới nó, và `/hourly-car-hire` (AC3): `MainMenuItem` có thêm danh sách đường dẫn cũng tính là của nó.
- **CSS:** component mới của Task 1 nằm ở `src/styles/trips.css`. `src/app/[locale]/day-trips/layout.tsx` và `src/app/[locale]/hourly-car-hire/layout.tsx` import `routes.css` rồi `trips.css`, như `routes/layout.tsx`. Vì CSS nội tuyến (ADR-0007), trang chủ và trang tuyến không mang CSS của tour. CSS của cột footer nằm trong CSS module của footer.
- **Chuỗi:** mỗi item thêm chuỗi dưới namespace riêng (`DayTrips`, `DayTrip`, `TripBooking`, `HourlyHire`), chèn theo thứ tự chữ cái. Chuỗi en và vi lấy nguyên văn mục SEO và bảng tin của SPEC, lưu dạng NFC; ko, zh, ja, fr dịch từ en bằng AI, với từ khóa của mục SEO, và bạn duyệt ở PR.

### Admin

- Đường dẫn: `/day-trips`, `/day-trips/new`, `/day-trips/:tourId`, `/hourly-car-hire`, như bảng Screens của `design.md`. Feature mới `src/features/tours/` và `src/features/hourly-packages/`, cạnh `routes` và `places`.
- Dùng lại: tab 6 ngôn ngữ, `image-upload.tsx`, các phần ô của form tuyến (`route-field-parts.tsx`, `route-error-summary.tsx`), cách lưu và báo "Đã lưu lúc <giờ>" của ADM-SET01.
- Tên tour trong admin: tên ở ngôn ngữ của admin, rồi bản `en`, rồi bản đầu tiên có tên (ADM-TRIP01.8). API admin trả tên ở cả 6 ngôn ngữ, `null` khi trống; admin chọn.
- Báo lưu đè: "Tour này đã được sửa ở nơi khác. Tải lại trang rồi sửa lại." và "Các gói đã được sửa ở nơi khác. Tải lại trang rồi sửa lại." (NFR9).

### Database Changes

Một migration `V23__create_tours_and_hourly_packages.sql` (Task 2), theo mẫu V22: comment đầu file, CHECK, dòng quyền, dòng `_app_migration_log`. Mọi bảng ở schema `app`. Bảng gốc có cột audit (`created_at`, `created_by`, `updated_at`, `updated_by`) và `version` như `BaseEntity`. Lý do của mô hình: [ADR-0009](../../adr/0009-day-trips-and-hourly-hire-data-model.md).

| Bảng | Cột chính | Ràng buộc |
|---|---|---|
| `tours` | `id`, `start_place_id`, `duration_minutes`, `is_visible`, `position`, `cover_image_id`, cột audit, `version` | `start_place_id` → `places` `ON DELETE RESTRICT`, tên `fk_tours_start_place`; `duration_minutes` 1–1.440; `is_visible` mặc định `false`; `position` UNIQUE `DEFERRABLE INITIALLY DEFERRED`; `cover_image_id` → `images` `ON DELETE RESTRICT`, tên `fk_tours_cover_image` |
| `tour_prices` | `tour_id`, `vehicle_type`, `price_vnd` | PK (`tour_id`, `vehicle_type`); `tour_id` → `tours` `ON DELETE CASCADE`; `vehicle_type` → `vehicle_types`; `price_vnd` 1.000–100.000.000 |
| `tour_translations` | `tour_id`, `locale`, `status`, `published_at`, `slug`, `name`, `seo_title`, `seo_description`, `intro`, `included` TEXT[], `excluded` TEXT[] | Như `route_translations`: PK (`tour_id`, `locale`); `UNIQUE (locale, slug)`; CHECK slug; `status` `DRAFT` hay `PUBLISHED`; `PUBLISHED` cần slug, tên, title, meta description; giới hạn của NFR9; `app.has_text`, `app.text_items_valid(…, 30, 200)` có sẵn |
| `tour_itinerary_items` | `id`, `tour_id`, `position`, `kind`, `time_of_day`, `place_id` | `tour_id` → `tours` `ON DELETE CASCADE`; `position` 1–20, `UNIQUE (tour_id, position) DEFERRABLE INITIALLY DEFERRED`; `kind` `PLACE` hay `TEXT`; CHECK `(kind = 'PLACE') = (place_id IS NOT NULL)`; `place_id` → `places` `ON DELETE RESTRICT`, tên `fk_tour_itinerary_items_place`; `time_of_day` `TIME(0)` hay `NULL`; `UNIQUE (id, kind)` cho khóa ngoại của bảng chữ |
| `tour_itinerary_texts` | `item_id`, `item_kind`, `locale`, `text` | PK (`item_id`, `locale`); (`item_id`, `item_kind`) → `tour_itinerary_items (id, kind)` `ON DELETE CASCADE`, không `DEFERRABLE`, vì không dòng nào đổi `kind` tại chỗ (mục "Code của api"); CHECK `item_kind = 'TEXT'`, nên dòng `PLACE` không có chữ; `locale` → `locales`; `text` 1–120 và không trắng |
| `tour_slug_redirects` | `locale`, `slug`, `tour_id`, `created_at` | Như `route_slug_redirects`: PK (`locale`, `slug`); `tour_id` → `tours` `ON DELETE CASCADE`; CHECK slug |
| `hourly_packages` | `id`, `position`, `hours`, `km_limit`, cột audit | `position` 1–30, UNIQUE; `hours` 1–24; `km_limit` 1–1.000 |
| `hourly_package_prices` | `package_id`, `vehicle_type`, `price_vnd`, `extra_hour_vnd`, `extra_km_vnd` | PK (`package_id`, `vehicle_type`); `package_id` → `hourly_packages` `ON DELETE CASCADE`; `vehicle_type` → `vehicle_types`; `price_vnd` `NOT NULL`, hai giá vượt `NULL` được; cả ba 1.000–100.000.000. Giá vượt nằm cùng dòng với giá trọn gói `NOT NULL`, nên DB không giữ giá vượt nào thiếu giá trọn gói |
| `hourly_package_set` | `id` = 1, `version`, `updated_at`, `updated_by` | CHECK `id = 1`; V23 thêm dòng duy nhất, ở mọi môi trường |
| `permissions`, `role_permissions` | 2 dòng quyền ở mục "Code của api", gán cho `ADMIN` | Có sẵn |

- **Index:** `tour_translations (locale, status)`; `tours (start_place_id)` và `tour_itinerary_items (place_id)` cho lần kiểm "địa điểm đang dùng" (AC17); `tours (position)` và `hourly_packages (position)` qua UNIQUE.
- **Giờ của dòng lịch trình** là `TIME(0)` không múi giờ: giờ treo tường ở Việt Nam. api đọc và viết `HH:mm`, không đổi qua múi giờ nào (NFR13).
- **Tour hiện ở ngôn ngữ L** (truy vấn công khai): `is_visible`, bản dịch L `PUBLISHED`, và ít nhất một dòng `tour_prices`.
- **Chuyển hướng slug** như tuyến (NFR16): đổi slug của bản có `published_at` thì slug cũ vào `tour_slug_redirects`; slug mới trùng một slug cũ của chính tour đó thì dòng đó bị xóa; trùng slug cũ của tour khác thì dòng đó bị xóa và slug đang dùng thắng; mọi việc trong transaction lưu. Slug đang dùng của tour khác ở cùng ngôn ngữ thì 409 `TOUR_SLUG_TAKEN`.
- **`published_at`** là lần đầu bản dịch sang Đã đăng, giữ nguyên khi về Nháp rồi đăng lại.
- **Tương thích với bản trước** (NFR14): V23 chỉ tạo bảng và thêm dòng. Bản api trước chạy trên lược đồ mới trong lúc deployer chuyển bản và sau rollback:
  - nó không đọc bảng mới, và token mang thêm quyền mà nó không kiểm;
  - khóa ngoại chặn xóa địa điểm hay ảnh mà tour dùng. `PlaceService` của bản trước chỉ biết ba khóa ngoại của tuyến (`ROUTE_FOREIGN_KEYS`), nên xóa một địa điểm mà chỉ tour dùng trả 409 `DATA_INTEGRITY_VIOLATION` chung, không phải `PLACE_IN_USE`, và admin báo lỗi chung "Chưa xóa được địa điểm. Kiểm tra mạng rồi thử lại."; transaction rollback, không gì mất. Địa điểm mà một tuyến dùng vẫn nhận `PLACE_IN_USE` với các tuyến, vì lần kiểm tuyến chạy trước lệnh xóa;
  - trên Development, api của Epic cũng trả như vậy từ khi seed của Story 3 có tour cho tới khi Story 11 merge.

  Không có bước thu hẹp; không release nào sau xóa gì của V23.
- **Seed của Development** (Story 3): `db/seed/dev/R__seed_dev_tours.sql`, xếp sau `R__seed_dev_routes.sql` theo tên, theo mẫu seed của tuyến:
  - id cố định, `ON CONFLICT DO NOTHING`, không ghi đè dòng QA đã sửa;
  - 8 tour và 2 gói của mục Dữ liệu thử, tên tour, title và meta description theo bảng "Ví dụ" của USR-TRIP02 trong mục SEO, slug theo ví dụ của mục SEO; chữ ko, zh, ja, fr dịch bằng AI;
  - địa điểm mới của lịch trình vào `app.places`, dùng lại địa điểm của seed tuyến (Huế, Đà Nẵng, Hội An, Ngũ Hành Sơn); một số có ảnh thử, một số không;
  - ảnh thử tự tạo, mỗi file ≤ 50 KB, ở `db/seed/dev/images/<key>.jpg`; `DevSeedImages` có sẵn đưa chúng lên nơi lưu, không cần code mới;
  - tour Mỹ Sơn có bản `vi` Nháp, tour Bà Nà Hills Ẩn, tour Ngũ Hành Sơn chỉ có giá 4 chỗ.

### Testing

- **Unit (TDD):**
  - web: dựng hai tin (mỗi ngôn ngữ, ô Ngày trống, 1 khách, tour chưa có bản `en`); ngày ở Việt Nam và cách viết ngày; loại xe của ô Loại xe theo tour hay theo gói; USD của giá vượt km với bộ ví dụ của NFR18; câu tóm tắt đầu trang; các tour của khối "More day trips from {city}"; schema zod của API;
  - admin: luật của form tour (AC16, kể cả hai luật của dòng tự do) và của bảng gói (AC19);
  - api: luật kiểm của tour và gói ở biên.
- **Integration của api** (Testcontainers Postgres):
  - V23 trên DB trống và trên DB ở V22; mỗi CHECK và khóa ngoại, kể cả chữ cho một dòng `PLACE` bị từ chối;
  - API công khai: chỉ tour hiện, chỉ bản Đã đăng trong `alternates` và chữ của dòng tự do, `nameEn` chỉ từ bản `en` Đã đăng, slug cũ trả slug đang dùng, 400 với locale hay slug sai;
  - API admin: AC16 và AC19 ở biên, 409 khi lệch `version` (kể cả khi chỉ chữ của một dòng lịch trình đổi), 409 khi trùng slug, 409 khi tập tour của `tour-order` lệch; lỗi giữa chừng thì không gì đổi (NFR15);
  - đổi loại một dòng lịch trình: một dòng `TEXT` có chữ thành `PLACE`, và một dòng `PLACE` thành `TEXT`, rồi lưu; lần lưu thành công, và DB có đúng lịch trình mới, không còn chữ của dòng cũ;
  - AC18: 401 và 403 cho mọi method của mọi path admin mới, kể cả `GET` và path con dưới `/**`; AC17: chặn xóa địa điểm mà tour dùng, với 409 `PLACE_IN_USE` nêu tour, cả khi lỗi khóa ngoại của tour chen vào giữa lần kiểm và lần xóa.
- **E2E** (Playwright; mỗi file mới ghi "Epic PCAR-104" ở comment đầu file, vì số AC trùng PCAR-8 và PCAR-52):
  - web và admin chạy trên api có seed của Story 3;
  - hai form của AC13 chạy trên Chromium, Firefox, WebKit; AC7 chạy thêm với `timezoneId` `America/Los_Angeles` và `Asia/Seoul`, với đồng hồ cố định gần nửa đêm ở Việt Nam (NFR18); các AC khác chạy trên Chromium;
  - test mở WhatsApp bắt tab mới và đọc URL, không mở wa.me thật; test analytics chặn và đọc request tới Google như PCAR-52;
  - test SEO đọc HTML của response, theo mục "Kiểm" của SEO;
  - luồng qua hai app nằm ở `e2e/` gốc. Test đổi dữ liệu dùng chung (thứ tự, ẩn tour, bảng gói) chạy tuần tự và trả dữ liệu về như cũ ở `afterEach`.
- **E2E của PCAR-52 mà Epic đổi hành vi,** sửa trong item làm thay đổi đó: menu chính (AC15 của PCAR-52, Story 6), sidebar của admin (AC38 của PCAR-52, Story 9 và Story 12), xóa địa điểm (AC37 của PCAR-52, Story 11), sitemap (AC29 của PCAR-52, Story 3).

### Measuring speed and smoothness

- **Story 5 thêm trang tour `/en/day-trips/hue-city-tour-3-sites` vào các trang đo** của `perf:lighthouse` và `perf:smoothness` (`scripts/perf/measured-pages.cjs`), ở mobile và desktop (AC10).
- Ngưỡng LCP của trang này trong `PAGE_THRESHOLDS` của `scripts/perf/lighthouse-config.cjs`: ≤ 4 s ở mobile (cảnh báo khi trên 3,5 s; bạn quyết ngày 2026-12-23) và ≤ 1 s ở desktop, trên trung vị của 3 lần đo, như trang tuyến (NFR7). Mọi ngưỡng khác của AC39 của PCAR-8 áp cho trang tour, kể cả Performance 1 ở desktop.
- **Stub api** (NFR7) thêm:
  - `GET /api/v1/tours?locale=en` với tour đó và 3 tour khác cùng thành phố xuất phát; các ngôn ngữ khác nhận danh sách trống;
  - `GET /api/v1/tours/hue-city-tour-3-sites?locale=en` với đủ các khối: hai giá, đoạn giới thiệu, giá gồm và không gồm, lịch trình có dòng Địa điểm có ảnh, dòng Địa điểm chưa có ảnh và dòng chữ tự do;
  - `GET /api/v1/hourly-packages` với danh sách trống.
- Ảnh bìa của tour đó là ảnh fixture mới, tự tạo bằng `make-fixture-images.mjs`; thẻ của 3 tour kia dùng lại ảnh fixture có sẵn.
- `sizes` của ảnh bìa trang tour như ảnh bìa trang tuyến sau PR #80 của PCAR-73: `(min-width: 900px) 80vw, 100vw`.
- **Mỗi item sửa trang chủ, footer hay trang tour** chạy `perf:lighthouse` đủ các trang đo ở mobile và desktop trước khi mở PR, lúc máy không có lane nào khác chạy, và ghi `benchmarkIndex` vào PR.

## API Contract

Không có package kiểu dùng chung trong monorepo. Kiểu dưới đây là hợp đồng: api viết record Java theo nó, web parse bằng zod ở `src/lib/tours/tour-schema.ts`, admin khai kiểu TypeScript trong `api/` của từng feature. Lỗi là problem+json có sẵn của api, với `code`; lỗi kiểm dữ liệu là 400 `VALIDATION_FAILED` với `errors: [{ field, rejectedValue, message }]`, `field` theo đường dẫn của request như `translations.vi.slug`, `itinerary[1].texts.vi` hay `packages[0].prices[1].extraKmVnd`. Admin hiện chữ của chính nó theo `field`, không hiện `message` của api.

Kiểu có sẵn của PCAR-52 dùng lại: `Locale`, `VehicleType`, `Localized<T>`, `ImageRef`, `RoutePrice`, `LocalizedSlug`.

### Tour công khai: `apps/api/src/main/java/com/tungph7/learnpostgres/feature/tour/controller/PublicTourController.java`, `apps/web/src/lib/tours/tour-schema.ts`

`GET /api/v1/tours?locale={locale}` (Story 3), không cần token:

```ts
interface PlaceName {
  id: string;
  name: string;                  // ở ngôn ngữ của request
}

interface TourSummary {
  id: string;
  slug: string;                  // slug đang dùng ở ngôn ngữ của request
  name: string;                  // tên tour (H1); chữ link của footer và của thẻ
  startPlace: PlaceName;         // thành phố xuất phát
  durationMinutes: number;
  prices: RoutePrice[];          // ≥ 1, theo position của vehicle_types
  coverImage: ImageRef | null;
  alternates: LocalizedSlug[];   // mọi bản Đã đăng, kể cả bản của request, theo position của locales
}

interface TourListResponse {
  locale: Locale;
  vndPerUsd: number | null;      // null: chỉ hiện VND
  localesWithTours: Locale[];    // ngôn ngữ có ít nhất một tour hiện: hreflang của danh sách (AC2), sitemap (AC9)
  tours: TourSummary[];          // tour hiện ở ngôn ngữ này, theo thứ tự của admin
}
```

`GET /api/v1/tours/{slug}?locale={locale}` (Story 4), không cần token. `slug` là slug đang dùng hay một slug cũ của ngôn ngữ đó:

```ts
interface ItineraryPlace {
  id: string;                    // id của địa điểm
  name: string;
  description: string | null;
  image: ImageRef | null;
}

type ItineraryItem =
  | { kind: 'PLACE'; time: string | null; place: ItineraryPlace }  // time: "HH:mm", giờ treo tường ở Việt Nam
  | { kind: 'TEXT'; time: string | null; text: string };           // chữ của bản Đã đăng ở ngôn ngữ của request

interface TourDetail extends TourSummary {
  nameEn: string | null;         // tên của bản en Đã đăng ({tourEn}); null khi không có bản đó (NFR8)
  seoTitle: string;
  seoDescription: string;
  intro: string | null;          // chữ thuần, dòng trống tách đoạn
  included: string[];
  excluded: string[];
  itinerary: ItineraryItem[];    // theo thứ tự của admin, tối đa 20
}

interface TourDetailResponse {
  locale: Locale;
  vndPerUsd: number | null;
  tour: TourDetail;              // tour.slug khác slug của URL: slug cũ, web trả 308
}
```

| Mã | `code` | Khi nào |
|---|---|---|
| 400 | `VALIDATION_FAILED` | `locale` không có trong `app.locales`; slug sai định dạng hay quá 100 ký tự |
| 404 | `RESOURCE_NOT_FOUND` | không có slug đó, tour Ẩn, bản dịch Nháp, hay tour không có giá nào |

### Gói thuê theo giờ công khai: `apps/api/src/main/java/com/tungph7/learnpostgres/feature/hourlyhire/controller/PublicHourlyPackageController.java`, `apps/web/src/lib/tours/tour-schema.ts`

`GET /api/v1/hourly-packages` (Story 8), không cần token, không theo ngôn ngữ:

```ts
interface HourlyPackagePrice {
  vehicleType: VehicleType;
  vnd: number;                   // giá trọn gói, số nguyên 1.000–100.000.000
  extraHourVnd: number | null;   // giá mỗi giờ vượt; null: không hiện dòng đó
  extraKmVnd: number | null;     // giá mỗi km vượt
}

interface HourlyPackage {
  id: string;                    // đổi sau mỗi lần lưu bảng gói; chỉ dùng trong một lần render
  hours: number;                 // 1–24
  kmLimit: number;               // 1–1.000
  prices: HourlyPackagePrice[];  // ≥ 1, theo position của vehicle_types
}

interface HourlyPackagesResponse {
  vndPerUsd: number | null;
  packages: HourlyPackage[];     // theo thứ tự của admin; [] khi chưa có gói
}
```

### Tour của admin: `apps/api/src/main/java/com/tungph7/learnpostgres/feature/tour/controller/AdminTourController.java`, `apps/admin/src/features/tours/api/tours.ts`

Quyền `tour:manage` (Story 9, Story 10):

```ts
interface TourTranslationInput {
  status: 'DRAFT' | 'PUBLISHED';
  slug: string | null;           // ≤ 100, ^[a-z0-9]+(-[a-z0-9]+)*$; bắt buộc khi PUBLISHED
  name: string | null;           // ≤ 120; bắt buộc khi PUBLISHED
  seoTitle: string | null;       // ≤ 120; bắt buộc khi PUBLISHED
  seoDescription: string | null; // ≤ 320; bắt buộc khi PUBLISHED
  intro: string | null;          // ≤ 5.000
  included: string[];            // ≤ 30 dòng, mỗi dòng 1–200
  excluded: string[];            // như included
}

type ItineraryItemInput =
  | { kind: 'PLACE'; time: string | null; placeId: string }
  | { kind: 'TEXT'; time: string | null; texts: Partial<Record<Locale, string>> };
  // time: "HH:mm" hay null. texts: ≥ 1 ngôn ngữ có chữ, mỗi chữ 1–120; bản PUBLISHED của ngôn ngữ L cần texts[L]

interface TourInput {
  startPlaceId: string;
  durationMinutes: number;       // số nguyên 1–1.440
  prices: RoutePrice[];          // mỗi loại xe tối đa một lần; ≥ 1 khi isVisible
  isVisible: boolean;            // form của tour mới mặc định false
  coverImageId: string | null;   // ảnh vừa tải lên, hay ảnh bìa đang gắn của chính tour này
  itinerary: ItineraryItemInput[]; // ≤ 20, theo thứ tự
  translations: Localized<TourTranslationInput>;
}

interface UpdateTourInput extends TourInput { version: number }

interface AdminTour extends Omit<TourInput, 'coverImageId' | 'translations'> {
  id: string;
  position: number;
  coverImage: (ImageRef & { id: string }) | null;
  translations: Localized<TourTranslationInput & { publishedAt: string | null }>;
  version: number;
  updatedAt: string;             // ISO 8601
}

interface AdminTourListItem {
  id: string;
  position: number;
  names: Localized<string | null>; // admin chọn tên theo ADM-TRIP01.8
  startPlace: Localized<string>;
  durationMinutes: number;
  prices: RoutePrice[];
  isVisible: boolean;
  publishedLocales: Locale[];
  coverImage: ImageRef | null;
}
```

| Endpoint | Thành công | Lỗi riêng |
|---|---|---|
| `GET /api/v1/admin/tours` (Story 9) | 200 `{ tours: AdminTourListItem[] }` theo `position` | |
| `PUT /api/v1/admin/tour-order` (Story 9) | 204 | body `{ tourIds: string[] }`, đủ mọi tour, mỗi tour một lần; 409 `TOUR_ORDER_STALE` khi tập tour khác tập trong DB |
| `GET /api/v1/admin/tours/{tourId}` (Story 10) | 200 `AdminTour` | 404 `RESOURCE_NOT_FOUND` |
| `POST /api/v1/admin/tours` (Story 10) | 201 `AdminTour`, `position` cuối danh sách, header `Location` | 400; 409 `TOUR_SLUG_TAKEN` |
| `PUT /api/v1/admin/tours/{tourId}` (Story 10) | 200 `AdminTour` | 400; 404; 409 `TOUR_SLUG_TAKEN`; 409 `OPTIMISTIC_LOCK_CONFLICT` |

- `TOUR_SLUG_TAKEN` có `locale` và `slug`. Lần lưu đua nhau vẫn bị `UNIQUE (locale, slug)` chặn, và api trả cùng mã.
- `VALIDATION_FAILED` trả mọi lỗi của AC16 cùng lúc, mỗi lỗi một `field`. Id ảnh không hợp lệ hay đã bị dọn là lỗi của `coverImageId`, như tuyến.
- Không có `DELETE`: admin không xóa tour.

### Địa điểm của admin, phần thêm: `apps/api/src/main/java/com/tungph7/learnpostgres/feature/place/controller/AdminPlaceController.java`, `apps/admin/src/features/places/api/places.ts`

Story 11. Chỉ thêm trường, không đổi hay bỏ trường nào của PCAR-52:

```ts
interface TourRef {
  id: string;
  names: Localized<string | null>; // admin chọn tên theo ADM-TRIP01.8
}

// AdminPlace thêm:          usedByTours: TourRef[]   (tour có nó là thành phố xuất phát hay dòng lịch trình, theo thứ tự trên web)
// AdminPlaceListItem thêm:  tourCount: number
// DELETE /api/v1/admin/places/{placeId}: 409 PLACE_IN_USE thêm tours: TourRef[], cạnh routes: RouteRef[]
```

`PLACE_IN_USE` trả khi tuyến hay tour dùng địa điểm. Lỗi khóa ngoại khi một lần lưu tour chen vào giữa lần kiểm và lần xóa cũng thành 409 `PLACE_IN_USE`, như với tuyến: `PlaceService` thêm `fk_tours_start_place` và `fk_tour_itinerary_items_place` vào danh sách khóa ngoại mà nó đổi thành `PLACE_IN_USE` (`ROUTE_FOREIGN_KEYS`, hiện chỉ có ba khóa ngoại của tuyến), rồi đọc lại cả tuyến và tour. Trước Story 11, lỗi đó là 409 `DATA_INTEGRITY_VIOLATION` chung (mục Database Changes, phần Tương thích).

### Gói thuê theo giờ của admin: `apps/api/src/main/java/com/tungph7/learnpostgres/feature/hourlyhire/controller/AdminHourlyPackageController.java`, `apps/admin/src/features/hourly-packages/api/hourly-packages.ts`

Quyền `hourly-hire:manage` (Story 12):

```ts
interface HourlyPackagePriceInput {
  vehicleType: VehicleType;      // mỗi loại xe tối đa một lần trong một gói
  vnd: number | null;            // giá trọn gói; null mà có giá vượt thì lỗi ở ô này (AC19)
  extraHourVnd: number | null;
  extraKmVnd: number | null;     // mỗi giá là số nguyên 1.000–100.000.000
}

interface HourlyPackageInput {
  hours: number;                 // số nguyên 1–24
  kmLimit: number;               // số nguyên 1–1.000
  prices: HourlyPackagePriceInput[]; // ≥ 1 giá trọn gói; admin bỏ loại xe mà cả ba ô trống
}

interface HourlyPackageSet {
  packages: (Omit<HourlyPackageInput, 'prices'> & { id: string; prices: HourlyPackagePrice[] })[];
  version: number;
  updatedAt: string | null;      // null khi chưa lưu lần nào
}
```

| Endpoint | Thành công | Lỗi riêng |
|---|---|---|
| `GET /api/v1/admin/hourly-packages` | 200 `HourlyPackageSet` | |
| `PUT /api/v1/admin/hourly-packages` | 200 `HourlyPackageSet`, body `{ packages: HourlyPackageInput[]; version: number }`, tối đa 30 gói, theo thứ tự trên web | 400 `VALIDATION_FAILED`; 409 `OPTIMISTIC_LOCK_CONFLICT` khi bảng đã được lưu ở tab khác, và không gói nào đổi |

### Webhook làm mới của web

Không đổi: Epic dùng lại tag `routes` (mục "Làm mới web: dùng lại tag `routes`").

## Task List

Thứ tự build từ trên xuống. "Task n" và "Story n" là số của plan; ba thêm key Jira trước mỗi dòng khi tạo item. Mỗi item ghi AC, mã màn hình và khối nó nhận, và các file chính. Số file tính file code, không tính test, CSS module, file `messages`, và các dòng đăng ký route, đường dẫn, endpoint, mục sidebar.

`runs.agents_per_role` của `project.yaml` là be-dev 4, fe-dev 4, devops 3, nên các item cùng role không phụ thuộc nhau build cùng lúc, mỗi item một lane. Dưới mỗi phase ghi item nào chờ item nào; lý do thường là cùng sửa một file.

Hai item sau đổi giao diện hay API mà vẫn là Task, không là Story:
- Task 1 thêm class CSS và icon dùng chung, chưa có trang nào dùng chúng. Kit đòi nó đứng trước mọi Story có màn hình của app đó. Một Task cho cả hai app, vì phần của admin chỉ là hai icon và `admin.md`.
- Task 2 thêm matcher của API chưa có endpoint, để phần bảo mật của Epic nằm trong một item heavy, và các Story không sửa `SecurityConfig`.

Số item: 12, hơn mức "khoảng 6–10" của Epic. Ngày 2026-12-19 bạn chọn giữ 12 item, không gộp Story 5 vào Story 4 hay Story 11 vào Story 10: mỗi Sub-task giữ khoảng 5 file code trở xuống, để agent làm trong một lần và review ít vòng.

Mức: chỉ Task 2 là heavy, không item nào có effort xhigh hay max. Các Story có API ghi là standard, vì quyền và matcher của chúng nằm ở Task 2, và mỗi Story vẫn có test 401, 403 cho endpoint của nó.

### Phase 1: Nền

- [ ] Task 1: Design system của web và admin · fe-dev · level standard · task: nền dùng chung cho USR-TRIP01, USR-TRIP02, USR-TRIP03 và ADM-TRIP01, ADM-TRIP02, ADM-TRIP03
  - Design System của `design.md`, các mục "mới":
    - web, `src/styles/trips.css`: `ld-timeline__time` và hai kiểu dòng của lịch trình (Địa điểm, chữ tự do), `ld-booking`, `ld-field` cùng trạng thái lỗi, `ld-choice`, `ld-stepper--solid`, `ld-package`. Story 3 và Story 8 import nó;
    - admin, `src/components/icon/icon.tsx`: `compass`, `clock`.
  - Cập nhật `docs/design-system/web.md` và `docs/design-system/admin.md`. `design-system.test.ts` kiểm tương phản của `ld-choice` khi được chọn và của lỗi `ld-field` ở 4 tổ hợp theme.
- [ ] Task 2: Lược đồ, quyền và matcher của tour và gói thuê theo giờ · be-dev · level heavy: hai quyền mới và matcher của mọi API mới; sai một matcher thì người không đăng nhập sửa được tour hay gói trên web (AC18) · task: nền dùng chung cho mọi Story của Epic; matcher của API chưa có endpoint
  - NFR9, NFR13, NFR14; mục Database Changes và "Quyền của admin":
    - `V23__create_tours_and_hourly_packages.sql`;
    - `common/security/SecurityConfig.java`: hằng `TOUR_MANAGE`, `HOURLY_HIRE_MANAGE`, matcher của mọi path admin mới, mỗi path cùng dạng `/**` của nó, và ba path công khai mở (`/api/v1/tours/*` khớp đúng một đoạn).
  - Test:
    - V23 chạy trên DB trống và trên DB ở V22; mỗi CHECK từ chối giá trị sai; dòng chữ cho một dòng `PLACE` bị từ chối; khóa ngoại `RESTRICT` chặn xóa địa điểm mà tour dùng và ảnh bìa đang gắn; `UNIQUE (locale, slug)`;
    - AC18: mọi method của mọi path admin mới trả 401 khi không có token và 403 khi token thiếu quyền, kể cả `GET` và path con như `/api/v1/admin/tour-order/x` và `/api/v1/admin/hourly-packages/x`; token có quyền thì không bị 401 hay 403. Test không đòi mã nào khác, nên vẫn đúng khi các Story thêm endpoint. Ba path công khai không cần token.

Task 1 và Task 2 build cùng lúc, một lane fe-dev và một lane be-dev.

### Checkpoint: Nền

- [ ] `lint`, `typecheck`, `test:coverage`, `build` xanh ở cả ba app.
- [ ] V23 chạy trên Development.

### Phase 2: Trang của web

- [ ] Story 3: Danh sách tour (Sub-task BE, FE) · be-dev, fe-dev (Sub-task) · level standard · seo: USR-TRIP01
  - AC1 và AC2 (trừ link tới trang thuê theo giờ, ở Story 8), AC9 (danh sách tour), AC13 (USR-TRIP01), AC20; USR-TRIP01.1–USR-TRIP01.10, USR-TRIP01.12–USR-TRIP01.14. API Contract `GET /api/v1/tours`.
  - BE:
    - `feature/tour/controller/PublicTourController.java`;
    - `feature/tour/repository/PublicTourQueryRepository.java` (JDBC, chỉ tour hiện);
    - `feature/tour/dto/PublicTourListResponse.java`;
    - `db/seed/dev/R__seed_dev_tours.sql` và ảnh thử ở `db/seed/dev/images/` (mục Database Changes, phần Seed; tour và gói).
  - FE:
    - `src/lib/tours/tour-schema.ts`, `src/lib/tours/get-tour-list.ts`;
    - `src/app/[locale]/day-trips/layout.tsx` (import `routes.css`, `trips.css`), `src/app/[locale]/day-trips/page.tsx`: `generateMetadata`, JSON-LD `CollectionPage`, `noindex` khi không có tour;
    - `src/features/day-trips/components/tour-card.tsx`: class `ld-route-card`, không có nhãn "Airport pickup", cấp tiêu đề qua tham số (H2 ở đây, H3 ở Story 5);
    - `src/features/day-trips/components/tour-list.tsx`: lời mở, lưới, trạng thái chưa có tour, dải kêu gọi;
    - `src/app/sitemap.ts`: danh sách tour ở các ngôn ngữ có tour;
    - `lead.ts`: `day_trips_empty`, `day_trips_cta`.
  - Sửa E2E AC29 của PCAR-52 (sitemap) nếu đổi.
- [ ] Story 4: Trang tour: đầu trang, lịch trình, giá và SEO (Sub-task BE, FE) · be-dev, fe-dev (Sub-task) · level standard · seo: USR-TRIP02
  - AC4, AC5, AC8 (trừ bộ chọn ngôn ngữ, ở Story 6), AC9 (trang tour trong sitemap, slug cũ trả 308), AC13 (các khối này); USR-TRIP02.1–USR-TRIP02.14, USR-TRIP02.21, USR-TRIP02.22, trừ form USR-TRIP02.15–USR-TRIP02.20. API Contract `GET /api/v1/tours/{slug}`.
  - BE: `PublicTourController`; `PublicTourQueryRepository` (chi tiết: lịch trình với địa điểm và chữ của bản Đã đăng, `nameEn`, `alternates`, tìm cả slug cũ); `feature/tour/dto/PublicTourDetailResponse.java`.
  - FE:
    - `src/lib/tours/get-tour.ts`, `tour-schema.ts`;
    - `src/app/[locale]/day-trips/[slug]/page.tsx`: `notFound()`, `permanentRedirect`, `generateMetadata`, `og:image` từ ảnh bìa;
    - `src/features/day-trips/components/tour-hero.tsx`: ảnh bìa `priority`, H1, giá "từ", thời lượng, nơi đón, chip;
    - `src/features/day-trips/model/tour-summary.ts`: câu tóm tắt đầu trang;
    - `src/features/day-trips/components/tour-itinerary.tsx`: dòng Địa điểm (H3, ảnh lazy), dòng chữ, giờ, xe chạy bằng CSS thuần;
    - `src/lib/seo/structured-data.ts`: WebPage, BreadcrumbList, ImageObject, Product, Offer của tour; `src/app/sitemap.ts`: trang tour.
  - Dùng lại `price-cards.tsx` (không có hàng nút liên hệ cạnh giá: form thay hàng đó) và `checklist.tsx` của `features/routes`.
- [ ] Story 5: Cuối trang tour, và trang tour trong các trang đo của CI · fe-dev · level standard · seo: USR-TRIP02
  - AC21, AC10; USR-TRIP02.23, USR-TRIP02.25, USR-TRIP02.26; NFR7; mục "Measuring speed and smoothness":
    - `src/features/day-trips/model/more-day-trips.ts`: cùng thành phố xuất phát theo `id`, bỏ tour đang xem, tối đa 3, theo thứ tự của admin;
    - `src/features/routes/components/more-routes.tsx`: H2 và các thẻ thành tham số, để khối "More day trips from {city}" dùng lại hàng vuốt ngang và lưới 3 cột;
    - `[slug]/page.tsx`: khối đó, `cta-band.tsx`, `contact-bar.tsx`; `lead.ts`: `day_trip_cta`, `day_trip_contact_bar`;
    - `scripts/perf/stub-api.mjs` (và file dữ liệu stub của tour), `scripts/perf/measured-pages.cjs`, `scripts/perf/lighthouse-config.cjs`; ảnh fixture mới.
  - Kiểm: `perf:lighthouse` và `perf:smoothness` đạt mọi ngưỡng ở `/en`, `/ja`, trang tuyến và trang tour, mobile và desktop; ghi `benchmarkIndex` vào PR.
- [ ] Story 6: Mục "Day trips" của menu, cột "Popular day trips" và bộ chọn ngôn ngữ của trang tour · fe-dev · level standard · seo: USR-HOME01, USR-TRIP02
  - AC3, AC2 (footer không có cột khi không có tour), AC8 (bộ chọn ngôn ngữ); USR-HOME01.3, USR-HOME01.16, USR-HOME01.30, USR-HOME01.31, ở mọi trang:
    - `src/features/site/model/main-menu.ts`: mục `dayTrips`, đang xem ở `/day-trips` và `/hourly-car-hire`;
    - `src/features/site/model/popular-day-trips.ts`;
    - `src/features/site/components/site-footer.tsx` và CSS module: lưới 5 cột từ 900px, cột 3;
    - `src/app/[locale]/layout.tsx`: đọc `getTourList(locale)`;
    - `src/lib/routes/route-slug-map.ts`: slug của tour, `/day-trips/{slug}`.
  - Sửa E2E AC15 của PCAR-52 (menu chính chỉ có "Routes").
  - Kiểm: hàng menu ở 900px vừa một hàng ở cả 6 ngôn ngữ (USR-HOME01.3); `perf:lighthouse` của các trang đo đạt trước khi mở PR.
- [ ] Story 7: Form WhatsApp của trang tour · fe-dev · level standard · seo: USR-TRIP02
  - AC6, AC7, AC13 (form của trang tour trên Chromium, Firefox, WebKit, nhãn của ô); USR-TRIP02.15–USR-TRIP02.20; NFR4, NFR11, NFR18, NFR19. Mục "Hai form WhatsApp":
    - `src/features/trip-booking/model/build-trip-message.ts`: hai tin, kể cả tin thuê theo giờ mà Story 8 dùng;
    - `src/features/trip-booking/model/trip-date.ts`;
    - `src/features/trip-booking/components/trip-booking.tsx` (server);
    - `src/features/trip-booking/components/trip-booking-form.tsx` và `use-trip-booking-form.ts` (client; ô Gói có sẵn cho Story 8);
    - `[slug]/page.tsx`; `lead.ts`: `day_trip_form`; mẫu hai tin ở 6 file `messages`.
  - Kiểm: JS mà form thêm vào trang tour ≤ 10 KB sau nén; `perf:lighthouse` của trang tour vẫn đạt.
- [ ] Story 8: Trang thuê xe theo giờ (Sub-task BE, FE) · be-dev, fe-dev (Sub-task) · level standard · seo: USR-TRIP01, USR-TRIP03
  - AC11, AC12, AC1 và AC2 (link tới trang thuê theo giờ), AC9 (trang thuê theo giờ trong sitemap), AC13 (USR-TRIP03); USR-TRIP03.1–USR-TRIP03.23, USR-TRIP01.11. API Contract `GET /api/v1/hourly-packages`.
  - BE: `feature/hourlyhire/controller/PublicHourlyPackageController.java`; `feature/hourlyhire/repository/HourlyPackageQueryRepository.java` (JDBC); `feature/hourlyhire/dto/HourlyPackagesResponse.java`.
  - FE:
    - `src/lib/tours/get-hourly-packages.ts`, `tour-schema.ts`;
    - `src/app/[locale]/hourly-car-hire/layout.tsx`, `page.tsx`: `generateMetadata`, JSON-LD Product với một Offer cho mỗi cặp gói và loại xe, `noindex` khi không có gói, form `TripBooking` có ô Gói;
    - `src/features/hourly-hire/components/package-list.tsx`: thẻ gói, giá vượt, trạng thái chưa có gói, giá gồm và không gồm, dải kêu gọi;
    - `src/lib/routes/money.ts`: USD hai chữ số thập phân của giá vượt km (NFR18);
    - `tour-list.tsx` (link USR-TRIP01.11); `sitemap.ts`; `lead.ts`: `hourly_hire_empty`, `hourly_hire_cta`, `hourly_hire_form`.

Ở api:
- BE của Story 3 và BE của Story 8 build cùng lúc sau Task 2, hai lane be-dev: hai package khác nhau.
- BE của Story 4 chờ BE của Story 3, vì cùng `PublicTourController` và `PublicTourQueryRepository`.

Ở web:
- FE của Story 3 chờ Task 1 và BE của Story 3, vì E2E đọc dữ liệu thử qua api. FE của Story 4 chờ FE của Story 3 và BE của Story 4.
- Sau Story 4, Story 5 và Story 6 build cùng lúc, hai lane fe-dev: chúng sửa các file khác nhau.
- Story 7 chờ Story 5: cùng `[slug]/page.tsx` và `lead.ts`, và form được đo ngay từ PR đầu của nó.
- FE của Story 8 chờ Story 7 (form), Story 3 (`tour-list.tsx`) và BE của Story 8. Các item cùng sửa `sitemap.ts`, `structured-data.ts` hay `lead.ts` merge lần lượt và rebase lên nhau.

### Checkpoint: Trang của web

- [ ] E2E của AC1–AC13, AC20, AC21 pass ở máy; hai form trên Chromium, Firefox, WebKit.
- [ ] Hai check `project / perf` xanh, với trang tour trong các trang đo.
- [ ] Trên Development, với dữ liệu thử: danh sách tour, trang tour và trang thuê theo giờ hiện ở 6 ngôn ngữ; hai form mở WhatsApp với tin đúng; `/vi/day-trips/<slug của tour Mỹ Sơn>` trả 404.
- [ ] Bạn đã duyệt bản ko, zh, ja, fr của chuỗi giao diện và hai mẫu tin.

### Phase 3: Admin

- [ ] Story 9: Tour trong admin: danh sách và thứ tự (Sub-task BE, FE) · be-dev, fe-dev (Sub-task) · level standard
  - AC14, AC18 (`GET` danh sách, `tour-order`); ADM-TRIP01.1–ADM-TRIP01.13, ADM-ROUT01.1 (mục "Tour trong ngày"). API Contract `GET /api/v1/admin/tours`, `PUT /api/v1/admin/tour-order`.
  - BE:
    - `feature/tour/controller/AdminTourController.java`: `GET` danh sách, `PUT tour-order`;
    - `feature/tour/service/AdminTourService.java`: thứ tự, sự kiện `RoutesChanged`;
    - `feature/tour/repository/AdminTourQueryRepository.java` (JDBC);
    - `feature/tour/dto/*`; `ErrorCode`: `TOUR_ORDER_STALE`.
  - FE admin:
    - `src/app/routes/day-trips/tour-list-route.tsx`;
    - `src/features/tours/api/tours.ts`;
    - `src/features/tours/components/tour-list.tsx`: dòng, Lên, Xuống, "Lưu thứ tự", trạng thái chưa có tour;
    - các dòng đăng ký route, đường dẫn, endpoint và mục sidebar.
  - Sửa E2E AC38 của PCAR-52 (sidebar). E2E qua hai app: `e2e/tour-order.spec.ts` (AC14).
- [ ] Story 10: Thêm và sửa tour (Sub-task BE, FE) · be-dev, fe-dev (Sub-task) · level standard
  - AC15, AC16, AC18 (`GET` một tour, `POST`, `PUT`), AC9 (đổi slug: URL cũ 308, sitemap chỉ có slug mới); ADM-TRIP02.1–ADM-TRIP02.25. API Contract "Tour của admin".
  - BE:
    - `feature/tour/domain/Tour.java`: entity, giá và bản dịch; `feature/tour/domain/TourItineraryItem.java`: dòng lịch trình và chữ theo ngôn ngữ;
    - `AdminTourController`: `GET` một tour, `POST`, `PUT`;
    - `AdminTourService`: lưu, `published_at`, chuyển hướng slug, gắn và thôi dùng ảnh bìa, `OPTIMISTIC_FORCE_INCREMENT`, thay cả lịch trình mỗi lần lưu (mục "Code của api"); integration test đổi một dòng `TEXT` có chữ thành `PLACE`, và ngược lại, rồi lưu;
    - `feature/tour/service/TourInputRules.java`: luật của AC16 và NFR9, kể cả hai luật của dòng tự do;
    - `feature/tour/repository/TourSlugRedirectRepository.java`; `dto/*`; `ErrorCode`: `TOUR_SLUG_TAKEN`.
  - FE admin:
    - `src/app/routes/day-trips/tour-edit-route.tsx`;
    - `src/features/tours/components/tour-form.tsx`: thông tin chung, giá, công tắc, ảnh bìa qua `image-upload.tsx`;
    - `src/features/tours/components/tour-itinerary-editor.tsx`: dòng, loại, giờ, Lên, Xuống, Bỏ, tối đa 20;
    - `src/features/tours/components/tour-translation-panel.tsx`: ô của một ngôn ngữ, bộ đếm, chữ của các dòng tự do;
    - `src/features/tours/model/tour-form-schema.ts`: luật của AC16;
    - `tours.ts`: `GET` một tour, `POST`, `PUT`, lỗi 400 và 409 về từng ô.
  - E2E qua hai app: `e2e/tour-edit.spec.ts` (AC15), `e2e/tour-slug.spec.ts` (AC9, đổi slug).
- [ ] Story 11: Địa điểm đang dùng ở tour (Sub-task BE, FE) · be-dev, fe-dev (Sub-task) · level standard
  - AC17; ADM-ROUT03.8, ADM-ROUT04.17, ADM-ROUT04.18. API Contract "Địa điểm của admin, phần thêm".
  - BE: `feature/place/repository/PlaceQueryRepository.java` (tour dùng địa điểm: thành phố xuất phát, dòng lịch trình); `feature/place/service/PlaceService.java` (409 `PLACE_IN_USE` nêu cả tour; `fk_tours_start_place` và `fk_tour_itinerary_items_place` vào danh sách khóa ngoại mà nó đổi thành `PLACE_IN_USE`, nay là `ROUTE_FOREIGN_KEYS`); `feature/place/dto/AdminPlace.java`, `AdminPlaceListResponse.java`, `TourRef.java`.
  - FE admin: `src/features/places/api/places.ts`; `place-list.tsx` ("Dùng ở 2 tuyến, 3 tour"); `place-delete.tsx` (tên tour là link tới ADM-TRIP02).
  - Sửa E2E AC37 của PCAR-52. E2E qua hai app: `e2e/place-in-tour.spec.ts` (AC17: xóa bị chặn và nêu tour; sửa tên địa điểm thì trang tour đổi trong 30 giây).
- [ ] Story 12: Thuê theo giờ trong admin (Sub-task BE, FE) · be-dev, fe-dev (Sub-task) · level standard
  - AC19, AC18 (gói); ADM-TRIP03.1–ADM-TRIP03.15, ADM-ROUT01.1 (mục "Thuê theo giờ"). API Contract "Gói thuê theo giờ của admin".
  - BE:
    - `feature/hourlyhire/controller/AdminHourlyPackageController.java`: `GET`, `PUT`;
    - `feature/hourlyhire/service/HourlyPackageService.java`: lưu cả bảng trong một transaction, `version` của bảng, sự kiện `RoutesChanged`;
    - `feature/hourlyhire/service/HourlyPackageInputRules.java`: luật của AC19, tối đa 30 gói;
    - `feature/hourlyhire/repository/HourlyPackageRepository.java` (JDBC); `dto/*`.
  - FE admin:
    - `src/app/routes/hourly-car-hire/hourly-packages-route.tsx`;
    - `src/features/hourly-packages/api/hourly-packages.ts`;
    - `src/features/hourly-packages/components/package-table.tsx`: gói, Lên, Xuống, Bỏ, "Thêm gói" khóa ở 30 gói, xem trước tên gói;
    - `src/features/hourly-packages/model/package-form-rules.ts`;
    - các dòng đăng ký route, đường dẫn, endpoint và mục sidebar.
  - E2E qua hai app: `e2e/hourly-packages.spec.ts` (AC19).

Phase này không chờ Phase 2 xong: BE bắt đầu ngay khi item nó cần đã merge; FE admin chờ thêm các item web mà E2E qua hai app của nó đọc.

Ở api:
- BE của Story 9 chờ Task 2 và BE của Story 3 (dữ liệu thử), rồi build cùng lúc với BE của Story 4. Hai item cùng package `feature/tour` nhưng không cùng file.
- BE của Story 10 chờ BE của Story 9: cùng `AdminTourController`, `AdminTourService`, `ErrorCode`.
- BE của Story 11 chờ BE của Story 3; nó chỉ sửa package `feature/place`, nên build cùng lúc với BE của Story 9 hay Story 10.
- BE của Story 12 chờ BE của Story 8: cùng package `feature/hourlyhire`.

Ở admin:
- FE của Story 9 chờ Task 1, BE của Story 9 và Story 6, vì E2E của AC14 đọc cột "Popular day trips".
- FE của Story 10 chờ FE của Story 9 và BE của Story 10. E2E của AC15 đọc danh sách, trang tour, footer và sitemap, nên nó chờ thêm Story 4 và Story 6.
- FE của Story 11 chờ FE của Story 10 (link tới ADM-TRIP02) và BE của Story 11.
- FE của Story 12 chờ Task 1, BE của Story 12 và Story 8, vì E2E của AC19 đọc trang thuê theo giờ.
- Story 9 và Story 12 cùng sửa `routes.tsx`, `paths.ts`, `endpoints.ts`, `shell-nav.ts`: item merge sau rebase lên item merge trước.

### Checkpoint: Admin

- [ ] E2E của AC14–AC19 pass, kể cả các luồng qua hai app.
- [ ] Trên Development, trong 30 giây, web đổi theo mỗi thay đổi trong admin: thêm một tour và đăng bản `en`; đổi giá, ẩn tour, đổi thứ tự; đổi slug; sửa tên một địa điểm; lưu bảng gói.
- [ ] Mọi Story và Task của Epic Done; E2E của AC1–AC21 pass.

## New Libraries

Không có.

## Risks and Mitigations

| Risk | Impact | Mitigation |
|---|---|---|
| Ảnh bìa là LCP của trang tour, với ngưỡng của trang tuyến (≤ 4 s mobile, cảnh báo khi trên 3,5 s; ≤ 1 s desktop) và Performance 1 ở desktop | High | `sizes` như ảnh bìa trang tuyến sau PR #80; Story 5 đưa trang tour vào trang đo ngay sau Story 4, trước form; trung vị của 3 lần chạy. Vẫn đỏ thì item đó thu nhỏ `sizes`; nới ngưỡng là việc bạn quyết |
| Cột "Popular day trips" và mục menu thêm HTML vào mọi trang, kể cả `/en` và `/ja` mà CI đo | Medium | HTML và CSS của server, không thêm JS (NFR1); Story 6 chạy `perf:lighthouse` trước khi mở PR |
| Form thêm JS vào trang tour | Medium | Một client component, không thư viện, ≤ 10 KB sau nén; Story 7 đo bằng `analyze:output` và `perf:lighthouse` |
| Ngày của form lệch một ngày ở máy có múi giờ khác Việt Nam | Medium | Ngày tách thành số, không qua `Date` của máy; "đã qua" tính theo giờ Việt Nam lúc bấm; E2E với `timezoneId` `America/Los_Angeles` và `Asia/Seoul`, đồng hồ cố định gần nửa đêm |
| Chỉ chữ của một dòng lịch trình đổi mà `version` của tour không tăng, nên lần lưu ở tab khác đè mất chữ | Medium | `OPTIMISTIC_FORCE_INCREMENT` ở mọi lần lưu; integration test cho đúng trường hợp đó |
| Chữ của dòng tự do lệch giữa các ngôn ngữ, hay thiếu ở bản Đã đăng | Medium | Chữ gắn với dòng, không theo vị trí (ADR-0009); hai luật của dòng tự do kiểm ở admin, api và AC16 |
| Matcher của API admin mới đặt sau `/api/**`, thiếu một method, hay thiếu dạng `/**` của một path | High | Mọi matcher ở Task 2, mức heavy; integration test 401, 403 cho mọi method của mọi path, kể cả `GET` và path con |
| Đổi loại một dòng lịch trình mà khóa ngoại của chữ chặn lần lưu | Medium | Mỗi lần lưu thay cả lịch trình, không cập nhật dòng tại chỗ; integration test đổi `TEXT` thành `PLACE` và ngược lại ở Story 10 |
| Lưu bảng gói xóa mất gói vừa thêm ở tab khác | Medium | `version` của cả bảng, 409 khi lệch, không gói nào đổi (NFR9) |
| Dùng lại tag `routes`: lưu một tour làm mới cả trang tuyến | Low | Dưới 100 tuyến và 60 tour; cache tự hết sau 15 phút làm lưới đỡ |
| Lane song song sửa trùng `sitemap.ts`, `structured-data.ts`, `lead.ts`, file `messages`, các file đăng ký của admin | Medium | Thứ tự dưới mỗi phase; namespace riêng, chèn theo chữ cái |
| Bản dịch ko, zh, ja, fr của AI sai nghĩa hay sai từ khóa | Medium | Bạn duyệt ở PR; seo đã cho từ khóa của từng ngôn ngữ |
| Next 16.4 khác kiến thức sẵn có của agent | Medium | Dev đọc `node_modules/next/dist/docs/` trước khi viết code, như `apps/web/AGENTS.md` |

## Open Questions

Không còn câu hỏi mở.

Ngày 2026-12-19 bạn đồng ý đề xuất của câu Q1 (số item): giữ 12 item. Quyết định đã ghi ở đầu mục Task List.

Cũng ngày đó, bạn xác nhận rằng các điểm dưới đây là quyết định đã chốt, không phải câu hỏi. Đó là các điểm SPEC và `design.md` để sa chốt; mỗi điểm nằm ở mục được nêu:

- Tag làm mới web (NFR2): dùng lại `routes`, mục "Làm mới web: dùng lại tag `routes`".
- Lược đồ (NFR13): mục Database Changes và ADR-0009.
- Tên quyền (NFR9): `tour:manage`, `hourly-hire:manage`, mục "Code của api".
- Tên `lead_location` của hai form và các nút liên hệ mới (NFR11): mục "`lead_location` mới".
- Tên package của api: `feature/tour`, `feature/hourlyhire`.
- Trạng thái "chưa từng lấy được dữ liệu nào" của USR-TRIP01.5 và USR-TRIP03.7: 500 có `noindex`, mục "Dữ liệu tour trên web".
- Tối đa 120 ký tự cho chữ của một dòng lịch trình tự do (ADM-TRIP02.24): mục "Code của api".
- Các E2E chạy trên Chromium, trừ hai form của AC13 và AC7 với múi giờ khác (Testing Strategy của SPEC để sa mở rộng): mục Testing.
