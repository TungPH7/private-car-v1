# Implementation Plan: Đội xe và tài xế

> **Epic:** PCAR-154 · **Jira:** https://phunghuutung12b4.atlassian.net/browse/PCAR-154 · **Spec:** [spec.md](spec.md) · **Design:** [design.md](design.md) · **Tasks:** tracked in Jira under PCAR-154

## Overview

Epic thêm trang Đội xe và trang Tài xế ở 6 ngôn ngữ, và bốn màn admin để bạn tự sửa loại xe và tài xế. Plan có 8 item:

1. **Nền** (Task 1, Task 2): icon và component dùng chung; lược đồ, quyền và ảnh chân dung.
2. **Web** (Story 3–5): trang Đội xe; trang Tài xế; menu, footer và trang Privacy.
3. **Admin** (Story 6–8): loại xe; form tài xế; bật tắt và thứ tự tài xế.

Có một câu cần bạn quyết ở cổng ②: ảnh chân dung nằm trong Postgres thay vì S3 (Q1, ở cuối file).

## Architecture Decisions

### Chỗ plan khác chữ của SPEC hay `design.md`

| Chỗ | Trước | Plan | Vì sao |
|---|---|---|---|
| SPEC: Quyết định chung, Tech Stack, NFR11, NFR13 | Ảnh chân dung ở S3, trong `app.images` | Ở bảng riêng trong Postgres (ADR-0011, Q1). Ảnh xe vẫn ở S3 | Biết ngay ảnh của ai và người đó còn đồng ý không; không phải sửa đường ảnh của tuyến |
| SPEC, NFR9 và NFR13 | Link cũ hết mở được trong ≤ 15 phút; ảnh đã gỡ bị xóa trong ≤ 24 giờ, S3 giữ thêm 30 ngày | Cả hai xảy ra ngay khi lưu; không có bản trên S3 | Theo cách lưu trên. Đổi lại, trang mở sẵn từ trước có thể thiếu ảnh của người vừa bị ẩn |
| `design.md`, ADM-FLT02.6, ADM-FLT03.7, ADM-FLT04.12 | Không có câu lỗi khi bị lưu đè | Thêm: "Nội dung này đã được sửa ở nơi khác. Tải lại trang rồi sửa lại." | NFR7 của SPEC đòi |

Bốn đường dẫn admin mà `design.md` đề xuất giữ nguyên: `/fleet`, `/fleet/cars/:vehicleType`, `/fleet/drivers`, `/fleet/drivers/:driverId`. Form của người mới là `/fleet/drivers/new`.

### Ảnh chân dung

- **Khi tải lên,** ảnh đi qua `ImageNormalizer` đang có, với cùng luật và cùng mã lỗi như ảnh của tuyến (AC41 của PCAR-52). Rồi api cắt giữa và nén hai cỡ, ngay trong lượt xử lý đó:

  | Cỡ | Kích thước | Tối đa | Dùng ở |
  |---|---|---|---|
  | `large` | Rộng tối đa 840 px, tỉ lệ từ 4:5 tới vuông | 120 KB | Hồ sơ, USR-FLT02.3 |
  | `small` | 216 × 216 px | 15 KB | Ảnh tròn ở web và admin |

  api hạ chất lượng JPEG từ 0,82 xuống 0,5 cho tới khi vừa mức; vẫn quá thì giảm kích thước. Ảnh nhỏ không bị phóng to. Tôi nén thử bốn ảnh phong cảnh của bộ đo bằng sharp, cắt 840 × 1050: chất lượng 0,82 cho 145–162 KB, 0,60 cho 84–96 KB. Bản 216 × 216 ở 0,82 là 10–12 KB. Bộ nén của Java có thể cho số hơi khác.
- **Khi đọc công khai,** một câu truy vấn lấy ảnh cùng tài xế, và chỉ trả ảnh khi người đó đang hiện và còn đồng ý. Mọi trường hợp khác là 404 giống nhau.
- **Web** đọc qua `/driver-photos/<key>-<cỡ>.jpg` bằng thẻ `<img>` thường, không qua `next/image`. Web không cache ảnh; trình duyệt giữ tối đa 1 giờ.
- **Admin** phải gửi token trong header, nên tải ảnh bằng `fetch` rồi hiện qua `blob:`. CSP của admin đã cho phép.
- **Xóa:** ảnh bị thay hay gỡ bị xóa trong transaction của lần lưu. Ảnh tải lên mà không lưu form bị một việc chạy mỗi giờ xóa sau 24 giờ.

### Dữ liệu và code của api

- **Feature mới `feature/fleet`** cho loại xe và tài xế. Ảnh xe dùng API ảnh và `ImageService.replace` đang có.
- **Một quyền mới `fleet:manage`,** module `fleet`, gán cho vai trò `ADMIN`. Nó phủ mọi method, kể cả `GET`, của `/api/v1/admin/vehicle-types`, `/drivers`, `/driver-list`, `/driver-photos` và mọi đường dẫn con. Tải ảnh xe vẫn dùng quyền `image:upload`. Đường dẫn công khai, chỉ `GET`: `/api/v1/vehicle-types`, `/api/v1/drivers`, `/api/v1/driver-photos/*`.
- **Task 2 khai báo mọi đường dẫn trên** trong `SecurityConfig`, nên các Story không sửa file đó.
- **Số khách 3 và 6** nằm ở một cột của `app.vehicle_types`. Trang Đội xe và admin đọc từ api. Các câu có sẵn ở trang tuyến giữ nguyên. File `e2e/contract/vehicle-types.json` ghi số khách và tên loại xe ở 6 ngôn ngữ; test của api, web và admin cùng so với nó.
- **`version = 0` nghĩa là chưa ai lưu trên admin.** Seed của Development chỉ được sửa dòng như vậy.
- **Luật số điện thoại** (NFR8) có một bản Java và một bản TypeScript, cùng qua `e2e/contract/driver-text-examples.json`.

### Làm mới web

- Một tag mới `fleet` cho cả loại xe và tài xế. api gửi nó sau mỗi lần lưu, và trong một request riêng lúc khởi động, vì web bản cũ trả 400 cho cả request có tag lạ.
- Web đọc loại xe và tài xế bằng hai hàm `'use cache'`, 15 phút mỗi lần, và giữ bản tốt cuối cùng bằng `LastGoodStore` đang có.
- **Giá "from"** được tính ở web từ danh sách tuyến đang đọc (`getRouteList`, tag `routes`). Không có API giá mới, và đổi giá tuyến thì khối xe đổi theo đường đang có.

### Nút hỏi xe và đo lượt liên hệ

- "Ask for this car" gọi hàm mở bảng chọn app của PCAR-160, kèm tin có dòng loại xe. Khi JS chưa tải, nút là link tới trang Contact.
- Mã `lead_location` mới theo NFR10: `cars_ask`, `cars_cta`, `drivers_cta`.

### Database Changes

| Migration | Item | Việc |
|---|---|---|
| `V28__create_fleet.sql` | Task 2 | Thêm cột cho loại xe; tạo bảng tài xế và ảnh; thêm quyền |
| `V29__add_drivers_section_to_privacy_policy.sql` | Story 5 | Thêm mục "Our drivers" ở 6 ngôn ngữ, chỉ khi trang Privacy còn `version = 0` |

PCAR-152 dùng V25 tới V27. Item nào vào `develop` trước thì lấy số trước.

V28, chỉ thêm:

| Bảng hay cột | Nội dung |
|---|---|
| `app.vehicle_types` | Thêm `passengers` (3 và 6), `image_id`, `large_suitcases` và `small_bags` (0–9 hay NULL), `amenities` (tập con của 5 mã), `version`, `saved_at`, các cột audit |
| `app.vehicle_type_translations` | Khóa (`vehicle_type`, `locale`), `model` ≤ 120 |
| `app.driver_photos` | `photo_key` (32 chữ hex, ngẫu nhiên), `large`, `small` (`bytea`), rộng và cao của bản `large`, `created_at` |
| `app.drivers` | `first_name` ≤ 40, `driving_since` ≥ 1960, `home_place` (5 mã), `languages` (tập con của 6 mã), `photo_id`, `consented_on`, `is_visible` (mặc định tắt), `position`, `version`, `saved_at`, các cột audit |
| `app.driver_translations` | Khóa (`driver_id`, `locale`), `highlight` ≤ 140, `introduction` ≤ 600; mỗi cột có thể NULL |

- **CHECK của `app.drivers`:** đang hiện thì phải có ngày đồng ý, ảnh, năm bắt đầu lái, nơi sống và ít nhất một ngôn ngữ. Điều kiện về bản tiếng Anh nằm ở bảng khác, nên chỉ api kiểm.
- Khóa ngoại tới `app.images` và `app.driver_photos` là `ON DELETE RESTRICT`.
- **Bản trước chạy trên lược đồ mới:** nó chỉ đọc mã, số chỗ và thứ tự của loại xe; ba cột đó không đổi. Nó không thấy các bảng mới. Sau rollback, dữ liệu mới nằm yên.
- **Không cột hay bảng nào phải bỏ ở bản sau.**
- V29 không tăng `version` và không đổi ngày "Last updated" của trang.

Seed của Development:

- `R__seed_dev_vehicle_types.sql` (Story 3): thông số của bản vẽ cho hai loại xe, chỉ khi `version = 0`. Hai ảnh xe tự vẽ có key `5eed…0021` và `5eed…0022`, vì PCAR-152 dùng `…0020`.
- `R__seed_dev_drivers.sql` (Story 4): ba tài xế Demo đang ẩn và chưa có ảnh, chỉ khi id chưa có. Lúc khởi động, `DevSeedDriverPhotos` (chỉ profile dev) nén ảnh tự vẽ, gắn vào và bật hiện, cũng chỉ khi `version = 0`.

**Bước cho runbook khôi phục của Production** (NFR13; runbook chưa viết). Sau khi khôi phục DB và trước khi mở lại web:

```sql
UPDATE app.drivers SET is_visible = false, version = version + 1 WHERE is_visible;
```

Sau đó bạn bật lại từng tài xế trên admin.

### Testing

- Mỗi AC có một E2E, tên bắt đầu bằng mã AC, và comment đầu file ghi Epic PCAR-154.
- Cặp cổng api giả mới của E2E web: 3048 cho `cars.spec.ts`, 3050 cho `drivers.spec.ts`. PCAR-152 dùng 3040 tới 3046.
- Luồng sửa trên admin rồi xem trên web nằm ở `e2e/` gốc: `vehicle-type.spec.ts`, `driver-edit.spec.ts`, `driver-list.spec.ts`. Mỗi test trả dữ liệu về như cũ.
- Tên trong test chỉ là "Demo …"; ảnh trong test là hình tự vẽ.

## API Contract

Kiểu dưới đây là hợp đồng: api viết record Java theo nó, web parse bằng zod, admin khai kiểu TypeScript trong `api/` của feature. Lỗi là problem+json có sẵn, với `code`. Lỗi dữ liệu là 400 `VALIDATION_FAILED` với `errors: [{ field, rejectedValue, message }]`, trả mọi lỗi cùng lúc. Admin hiện chữ của chính nó theo `field`.

Kiểu có sẵn dùng lại: `Locale`, `Localized<T>` (đủ 6 ngôn ngữ), `ImageRef` (`key`, `width`, `height`).

```ts
type VehicleTypeCode = 'seat-4' | 'seat-7';
type Amenity = 'air-conditioning' | 'bottled-water' | 'phone-charger' | 'wifi' | 'child-seat';
type HomePlace = 'da-nang' | 'hoi-an' | 'hue' | 'quang-tri' | 'quang-binh';

/** Chữ bạn viết. `locale` là 'en' khi ngôn ngữ được hỏi chưa có bản đó. */
interface TextInLocale { text: string; locale: Locale }
```

Không danh sách nào phân trang: có hai loại xe và vài chục tài xế, và mỗi trang hiện tất cả.

### Loại xe công khai (Story 3)

`GET /api/v1/vehicle-types?locale={locale}`

```ts
interface VehicleTypeListResponse {
  locale: Locale;
  vehicleTypes: {                  // theo position
    code: VehicleTypeCode;
    seats: number;
    passengers: number;
    image: ImageRef | null;        // web đọc ở /media/{key}.jpg
    model: TextInLocale | null;
    largeSuitcases: number | null;
    smallBags: number | null;
    amenities: Amenity[];          // theo thứ tự cố định
  }[];
}
```

400 `VALIDATION_FAILED` khi `locale` lạ.

### Tài xế công khai (Story 4)

`GET /api/v1/drivers?locale={locale}`

```ts
interface DriverListResponse {
  locale: Locale;
  drivers: {                       // chỉ người đang hiện và còn đồng ý, theo thứ tự của admin
    id: string;
    firstName: string;
    photo: ImageRef;               // kích thước của bản large
    languages: Locale[];           // theo thứ tự en, vi, ko, zh, ja, fr
    drivingSince: number;          // web tính số năm theo giờ Việt Nam
    homePlace: HomePlace;
    highlight: TextInLocale;       // hai chữ này xét bản tiếng Anh riêng nhau
    introduction: TextInLocale;
  }[];
}
```

- Không ai hiện thì `drivers` là `[]`, mã 200.
- Response không có ngày đồng ý, `version`, người sửa hay số người đang ẩn.

### Ảnh chân dung (Task 2; web đọc ở Story 4, admin ở Story 7)

| Endpoint | Quyền | Thành công | Lỗi |
|---|---|---|---|
| `GET /api/v1/driver-photos/{key}-{small\|large}.jpg` | Công khai | 200 `image/jpeg`, `Cache-Control: private, max-age=3600` | 404 `no-store` khi key lạ, tài xế đang ẩn hay hết đồng ý, ảnh chưa gắn |
| `POST /api/v1/admin/driver-photos`, multipart `file` | `fleet:manage` | 201 `{ id, key, width, height }` | Như `POST /api/v1/admin/images`: 400 `IMAGE_*`, 413, 503 |
| `GET /api/v1/admin/driver-photos/{key}-{small\|large}.jpg` | `fleet:manage` | 200 `image/jpeg`, `no-store`; cả ảnh của người đang ẩn và ảnh chưa gắn | 404 |

Web trả `GET /driver-photos/{key}-{small|large}.jpg` với cùng mã, cùng `Cache-Control`. Mọi response ảnh có `X-Robots-Tag: noindex` và `X-Content-Type-Options: nosniff`. Tên file sai dạng, hay có query, thì web trả 404 mà không hỏi api; api lỗi thì web trả 502 `no-store`.

### Loại xe của admin (Story 6), quyền `fleet:manage`

```ts
interface AdminVehicleType {
  code: VehicleTypeCode;
  seats: number;                                 // ba số đầu chỉ đọc
  passengers: number;
  image: (ImageRef & { id: string }) | null;
  models: Localized<string | null>;
  largeSuitcases: number | null;                 // null khi chưa ai lưu
  smallBags: number | null;
  amenities: Amenity[];
  version: number;
  savedAt: string | null;                        // ISO 8601; null khi chưa ai lưu
}

interface UpdateVehicleTypeInput {
  imageId: string | null;
  models: Localized<string | null>;              // en không được null
  largeSuitcases: number;                        // 0–9
  smallBags: number;                             // 0–9
  amenities: Amenity[];
  version: number;
}
```

| Endpoint | Thành công | Lỗi riêng |
|---|---|---|
| `GET /api/v1/admin/vehicle-types` | 200 `{ vehicleTypes: AdminVehicleType[] }` | |
| `GET /api/v1/admin/vehicle-types/{code}` | 200 `AdminVehicleType` | 404 |
| `PUT /api/v1/admin/vehicle-types/{code}` | 200 `AdminVehicleType` | 400; 404; 409 `OPTIMISTIC_LOCK_CONFLICT` |

`field` là `models.en`, `largeSuitcases`, `smallBags`, `amenities` hay `imageId`.

### Tài xế của admin (Story 7), quyền `fleet:manage`

```ts
type MissingToShow =
  | 'consent' | 'photo' | 'drivingSince' | 'homePlace' | 'languages' | 'highlight' | 'introduction';

interface DriverInput {
  firstName: string;
  photoId: string | null;
  drivingSince: number | null;
  homePlace: HomePlace | null;
  languages: Locale[];
  hasConsent: boolean;
  isVisible: boolean;
  translations: Localized<{ highlight: string | null; introduction: string | null }>;
}

interface AdminDriver extends Omit<DriverInput, 'photoId' | 'hasConsent'> {
  id: string;
  photo: (ImageRef & { id: string }) | null;
  consentedOn: string | null;                    // YYYY-MM-DD
  missingToShow: MissingToShow[];                // [] khi đủ điều kiện để hiện
  version: number;
  savedAt: string;
}
```

| Endpoint | Thành công | Lỗi riêng |
|---|---|---|
| `GET /api/v1/admin/drivers` | 200 `{ drivers: AdminDriver[] }`, theo thứ tự trên web | |
| `GET /api/v1/admin/drivers/{id}` | 200 `AdminDriver` | 404 |
| `POST /api/v1/admin/drivers` | 201 `AdminDriver`, cuối danh sách | 400 |
| `PUT /api/v1/admin/drivers/{id}` | 200 `AdminDriver` | body thêm `version`; 400; 404; 409 `OPTIMISTIC_LOCK_CONFLICT` |

- Không có `DELETE`.
- **Ngày đồng ý** do api ghi, theo giờ Việt Nam. `hasConsent: true` khi đã có ngày thì ngày giữ nguyên; `false` thì xóa ngày.
- **`isVisible: true` mà còn thiếu:** 400, mỗi điều kiện thiếu là một lỗi ở ô của nó: `hasConsent`, `photoId`, `drivingSince`, `homePlace`, `languages`, `translations.en.highlight`, `translations.en.introduction`. api không tự tắt công tắc; form tự tắt khi bạn bỏ dấu đồng ý.
- Chữ `detail` của lỗi và log chỉ có id, không có tên hay chữ bạn nhập. `rejectedValue` là `null` ở tên gọi, câu nổi bật và lời giới thiệu.
- `POST` không chống lặp, như `POST` của tour: nút Lưu khóa trong lúc gửi.

### Danh sách tài xế (Story 8), quyền `fleet:manage`

`PUT /api/v1/admin/driver-list`, body `{ items: { id: string; isVisible: boolean; version: number }[] }`: đủ mọi tài xế, mỗi người một lần, theo thứ tự mới.

- 204 khi đã lưu. `version` chỉ tăng ở người có `isVisible` đổi. Admin đọc lại danh sách sau mỗi lần lưu.
- 409 `DRIVER_LIST_STALE` khi tập tài xế, hay `version` của bất kỳ ai, khác trong DB.
- 400 `VALIDATION_FAILED` ở `items[2].isVisible` khi bật người còn thiếu điều kiện, hay ở `items` khi một người có hai lần.

### Webhook làm mới của web (Story 3)

`POST /api/revalidate` nhận thêm tag `fleet`. Dạng request và mã trả về không đổi.

## Task List

Thứ tự build từ trên xuống. "Task n" và "Story n" là số của plan; ba thêm key Jira trước mỗi dòng khi tạo item. Đường dẫn file tính từ `apps/web/` với web, `apps/admin/` với admin, và package `com.tungph7.learnpostgres` với api. Không kể test, CSS module, file ngôn ngữ, dto và các dòng đăng ký route.

- **Số item: 8,** đúng mức "khoảng 6–8" của SPEC. Đổi lại, Task 2 và phần FE của Story 3, 4 và 7 có 7–9 file thay cho mức khoảng 5; phần lớn là file nhỏ.
- **Mức heavy** chỉ ở ba item có ảnh và dữ liệu cá nhân: Task 2, Story 4, Story 7. Không item nào có effort xhigh hay max: điều kiện đọc ảnh là một câu truy vấn, và phần kiểm file tải lên đã có.
- **Chờ PCAR-152:** dưới mỗi phase ghi item nào chờ item nào. Ngày 2026-12-26, cả 10 item PCAR-155 tới PCAR-164 đều chưa bắt đầu build.
- **Lane:** `runs.agents_per_role` là be-dev 4 và fe-dev 4, `lanes_max` là 4, đủ cho mọi cặp item chạy cùng lúc ở dưới.

### Phase 1: Nền

- [ ] Task 1: Design system của web và admin · fe-dev · level light: icon, CSS và tài liệu, không có logic, chưa màn nào dùng tới · task: nền dùng chung cho USR-FLT* và ADM-FLT*
  - Các mục "mới" ở Design System của `design.md` mà nhiều màn dùng:
    - web: 9 icon ở `src/components/icon.tsx`; `src/styles/fleet.css` với ba cỡ chữ mới, chỉ hai trang mới import;
    - admin: 4 icon ở `src/components/icon/icon.tsx`; `src/styles/components.css`: ô chọn có viền, ô đồng ý và ghi chú thông tin, ô chỉ đọc, ô danh sách có ảnh và mã ngôn ngữ, khung xem trước tròn và 16:10; `src/features/images/components/image-upload.tsx` nhận kiểu khung, mặc định như cũ.
  - Component chỉ một trang dùng thì làm ở Story của trang đó.
  - Cập nhật `docs/design-system/web.md`, `docs/design-system/admin.md`. Test tương phản của chỗ mới ở 4 tổ hợp theme.
- [ ] Task 2: Lược đồ, quyền và ảnh chân dung của tài xế · be-dev · level heavy: ảnh của người thật và quyền của mọi API mới; sai một điều kiện thì ảnh của người đã rút đồng ý còn mở được · task: nền dùng chung cho mọi Story; chưa trang nào hiện các API này
  - NFR6, NFR7 (quyền và CHECK), NFR9, NFR11, NFR13; AC20. Mục Database Changes và Ảnh chân dung; API Contract "Ảnh chân dung".
    - `V28__create_fleet.sql`; `common/security/SecurityConfig.java`;
    - `feature/fleet/controller/PublicDriverPhotoController.java`, `AdminDriverPhotoController.java`;
    - `feature/fleet/service/DriverPhotoService.java`, `DriverPhotoRenderer.java` (cắt và nén), `DriverPhotoCleanupJob.java`; `feature/fleet/repository/DriverPhotoRepository.java`;
    - `feature/media/service/ImageNormalizer.java`: cho phép làm thêm một bước trong lượt xử lý ảnh.
  - Test:
    - V28 trên DB trống và trên DB đang có tuyến; mỗi CHECK từ chối giá trị sai; `RESTRICT` chặn xóa ảnh đang dùng; truy vấn loại xe của api bản trước vẫn chạy;
    - ảnh công khai trả 404 ở từng trường hợp: đang ẩn, hết đồng ý, chưa gắn, đã thay; admin vẫn đọc được ảnh của người đang ẩn;
    - ảnh ngang, dọc, vuông và nhỏ hơn 216 px; ảnh nhiều chi tiết vẫn trong mức KB; bản lưu không còn EXIF hay GPS;
    - AC20: mọi method của mọi đường dẫn admin mới trả 401 khi không có token, 403 khi thiếu quyền;
    - `e2e/contract/vehicle-types.json` so với DB.

Task 1 chờ PCAR-155, Task 2 chờ PCAR-156. Hai Task build cùng lúc.

### Checkpoint: Nền

- [ ] `lint`, `typecheck`, `test:coverage`, `build` xanh ở cả ba app.
- [ ] V28 đã chạy trên Development, và giá ở trang tuyến, tour và thuê theo giờ như cũ.

### Phase 2: Web

- [ ] Story 3: Trang Đội xe · be-dev, fe-dev (Sub-task) · level standard · seo: USR-FLT01
  - AC1, AC2, AC3, AC4, AC5 (dải kêu gọi), AC11, AC18, AC19, AC21 (loại xe); USR-FLT01.1–USR-FLT01.8, USR-FLT01.10; NFR1–NFR5, NFR10, NFR14, NFR15. API Contract "Loại xe công khai" và "Webhook làm mới của web".
  - BE:
    - `feature/fleet/controller/PublicVehicleTypeController.java`, `feature/fleet/repository/PublicVehicleTypeRepository.java`;
    - `feature/fleet/service/FleetRevalidation.java`, `infrastructure/web/RevalidationTag.java`, `WebRevalidationClient.java`: tag `fleet`;
    - `R__seed_dev_vehicle_types.sql` và hai ảnh xe tự vẽ.
  - FE:
    - `src/lib/fleet/vehicle-type-schema.ts`, `src/lib/fleet/get-vehicle-types.ts`, `src/lib/site-settings/revalidation.ts`;
    - `src/features/fleet/model/car-from-price.ts`, `src/features/fleet/components/car-section.tsx`, `src/features/fleet/components/ask-for-car.tsx`;
    - `src/app/[locale]/cars/page.tsx` và `layout.tsx`;
    - sửa nhỏ: `src/lib/chat/opening-message.ts`, `src/features/chat-chooser/model/chat-chooser.ts` (nhận tin riêng của một nút), `src/lib/analytics/lead.ts`, `src/app/sitemap.ts`; `scripts/perf/measured-pages.cjs`, `lighthouse-config.cjs`, `stub-api.mjs`, `make-fixture-images.mjs`.
  - Kiểm: `perf:lighthouse` và `perf:smoothness` đạt ở mọi trang đo, cả `/en/cars` theo NFR1. Ở 412 × 823 px, ảnh xe đầu nằm trọn trong màn hình đầu và là phần tử LCP.
- [ ] Story 4: Trang Tài xế, và dải "Meet the drivers" · be-dev, fe-dev (Sub-task) · level heavy: đưa dữ liệu cá nhân ra công khai; lọc sai thì tài xế chưa đồng ý lên web · seo: USR-FLT02, USR-FLT01
  - AC5 (dải tài xế), AC6, AC7, AC8, AC11, AC17 (trang và API công khai), AC18, AC21 (tài xế); USR-FLT02.1–USR-FLT02.8, USR-FLT01.9; NFR2–NFR6, NFR9, NFR10, NFR14, NFR15. API Contract "Tài xế công khai" và "Ảnh chân dung".
  - BE: `feature/fleet/controller/PublicDriverController.java`, `feature/fleet/repository/PublicDriverRepository.java`; `R__seed_dev_drivers.sql`, `feature/fleet/seed/DevSeedDriverPhotos.java` và ba ảnh tự vẽ.
  - FE:
    - `src/lib/fleet/driver-schema.ts`, `src/lib/fleet/get-drivers.ts`; `src/app/driver-photos/[file]/route.ts`;
    - `src/features/fleet/model/driving-years.ts`; `src/features/fleet/components/driver-photo.tsx`, `driver-profile.tsx`, `drivers-strip.tsx`;
    - `src/app/[locale]/drivers/page.tsx` và `layout.tsx`; sửa nhỏ: trang Đội xe, `src/lib/analytics/lead.ts`, `src/app/sitemap.ts`.
  - Test:
    - tắt một tài xế rồi đọc HTML của hai trang và API công khai: không còn tên, link ảnh hay lời giới thiệu; link ảnh cũ trả 404 ở cả hai cỡ, ở cả web và api;
    - `/_next/image` từ chối đường dẫn `/driver-photos/`; `og:image` và JSON-LD không có ảnh hay tên tài xế;
    - "không có tài xế" (200, `noindex`) khác "chưa đọc được" (500), theo NFR5.
- [ ] Story 5: Đường tới hai trang: menu, footer và trang Privacy · be-dev, fe-dev (Sub-task) · level standard · seo: USR-HOME01, USR-INFO05
  - AC9, AC10, AC18; USR-HOME01.3, USR-HOME01.6, USR-HOME01.18, USR-HOME01.30, USR-INFO05.5; NFR2. Không có API mới.
  - BE: `V29__add_drivers_section_to_privacy_policy.sql`. Test với trang chưa lưu và trang đã lưu. PR ghi chữ của mục này ở 6 ngôn ngữ, để bạn tự dán nếu đã lưu trang.
  - FE: `src/features/site/model/main-menu.ts`, `src/features/site/model/help-links.ts`, `src/features/site/components/site-header.tsx` và CSS của nó.
  - Kiểm: menu nằm trên một dòng ở 883, 900, 1199 và 1200 px, ở 6 ngôn ngữ; số KB nén thêm vào trang chủ, trang tuyến và trang tour ≤ 1 KB.

Story 3 chờ Task 1, Task 2 và PCAR-160 (bảng chọn app). Story 4 chờ Story 3. Story 5 chờ Story 4 và PCAR-157, vì menu và footer chỉ link tới trang đã có.

### Checkpoint: Web

- [ ] E2E của AC1–AC11 và AC19 pass; E2E của các Epic trước vẫn pass.
- [ ] Trên Development, `/cars` và `/drivers` trả 200 ở 6 ngôn ngữ, với hai loại xe và ba tài xế Demo.

### Phase 3: Admin

- [ ] Story 6: Loại xe trên admin · be-dev, fe-dev (Sub-task) · level standard
  - AC12, AC13, AC18, AC20; ADM-FLT01.1–ADM-FLT01.4, ADM-FLT02.1–ADM-FLT02.6; NFR7, NFR12, NFR15. API Contract "Loại xe của admin".
  - BE: `feature/fleet/controller/AdminVehicleTypeController.java`, `feature/fleet/service/VehicleTypeService.java`, `VehicleTypeInputRules.java`, `feature/fleet/repository/VehicleTypeRepository.java`.
  - FE, `src/features/fleet/`: `api/vehicle-types.ts`, `model/vehicle-type-rules.ts`, `components/fleet-tabs.tsx`, `components/vehicle-type-list.tsx`, `components/vehicle-type-form.tsx`. Mục "Đội xe" ở `src/components/shell/shell-nav.ts`. Tab "Tài xế" chỉ hiện từ Story 7.
  - `e2e/vehicle-type.spec.ts` ở gốc: sửa trên admin rồi xem web trong 30 giây.
- [ ] Story 7: Thêm và sửa tài xế trên admin · be-dev, fe-dev (Sub-task) · level heavy: ghi sự đồng ý và dữ liệu cá nhân; sai thì tài xế chưa đồng ý lên web, hay phần đã xóa vẫn còn
  - AC15, AC16, AC17, AC18, AC20, AC22, AC14 (người mới đứng cuối, dòng "Còn thiếu"); ADM-FLT03.1, ADM-FLT03.2, ADM-FLT03.3, ADM-FLT03.6, ADM-FLT04.1–ADM-FLT04.12; NFR7, NFR8, NFR10 (log), NFR12, NFR13, NFR15. API Contract "Tài xế của admin".
  - BE: `feature/fleet/controller/AdminDriverController.java`, `feature/fleet/service/DriverService.java`, `DriverInputRules.java`, `PhoneNumberRule.java`, `feature/fleet/repository/DriverRepository.java`.
  - FE, `src/features/fleet/`: `api/drivers.ts`, `model/driver-rules.ts`, `components/driver-photo.tsx`, `components/driver-list.tsx`, `components/driver-form.tsx`, `components/driver-details-card.tsx`, `components/driver-introduction-card.tsx`. `src/features/images/components/use-image-upload.ts` nhận nơi tải lên và cách đọc ảnh.
  - `e2e/contract/driver-text-examples.json`: chữ được nhận và chữ bị từ chối, cả số toàn khổ.
  - Test:
    - ngày đồng ý: lưu lại giữ ngày; bỏ dấu rồi đánh dấu lại có ngày mới; request gửi thẳng ngày thì ngày đó bị bỏ qua;
    - bật hiện mà thiếu từng điều kiện: 400 và không gì được ghi, kể cả ảnh;
    - AC22: gỡ ảnh, xóa chữ và đổi tên rồi lưu; DB không còn dòng ảnh hay chữ cũ;
    - log và `detail` không có tên hay lời giới thiệu.
- [ ] Story 8: Bật tắt và sắp thứ tự tài xế · be-dev, fe-dev (Sub-task) · level standard
  - AC14, AC17, AC18, AC20; ADM-FLT03.4, ADM-FLT03.5, ADM-FLT03.7; NFR7, NFR12, NFR15. API Contract "Danh sách tài xế".
  - Mức standard, vì api và CHECK của DB đã chặn hiện một người không còn đồng ý; lỗi ở đây chỉ làm sai thứ tự hay hiện lại một người đã nghỉ.
  - BE: `feature/fleet/service/DriverListService.java`; `AdminDriverController.java` và `DriverRepository.java` thêm phần danh sách; một `ErrorCode` mới.
  - FE: `src/features/fleet/components/driver-list.tsx`, `components/use-driver-list.ts`, `api/drivers.ts`.
  - Test: tab cũ gửi lại danh sách sau khi một người bị ẩn ở tab khác thì nhận 409 và không gì đổi; chỉ đổi thứ tự thì form đang mở vẫn lưu được.

Story 6 chờ Story 3 và PCAR-161 (tab có số đếm). Story 7 chờ Story 4 và Story 6. Story 8 chờ Story 7. Vì vậy sau Story 3, hai lane chạy Story 4 và Story 6 cùng lúc; sau đó Story 5 và Story 7 cùng lúc.

### Checkpoint: Admin

- [ ] E2E của AC1–AC22 pass; E2E của các Epic trước vẫn pass.
- [ ] Trên Development, bạn sửa một loại xe, thêm, tắt và đổi thứ tự tài xế, và web đổi trong 30 giây.
- [ ] qa so 10 artboard với Development ở 1440 px và 390 px.

## New Libraries

Không có.

## Risks and Mitigations

| Risk | Impact | Mitigation |
|---|---|---|
| Ảnh hay tên của tài xế đã rút đồng ý còn trên web | High | Câu truy vấn lọc cả công tắc và đồng ý; CHECK của DB; ảnh không qua `next/image`; test của Task 2, Story 4 và Story 7 hỏi cả link cũ |
| Khôi phục bản sao lưu của Production làm hiện lại tài xế đã rút đồng ý | High | Câu SQL tắt mọi tài xế ở mục Database Changes; người viết runbook khôi phục phải chép vào, trước ngày ra mắt |
| PCAR-152 chưa xong, nên Epic này phải chờ | Medium | Chỉ chờ đúng item cần: PCAR-155, PCAR-156, PCAR-157, PCAR-160 và PCAR-161 |
| `/en/cars` không đạt ngưỡng LCP | Medium | Đo ngay ở Story 3, item web đầu tiên; ảnh xe đầu tải ưu tiên; câu dẫn giữ ngắn |
| Menu tiếng Pháp tràn dòng ở 900 px, vì chỉ còn dư 40 px | Medium | Chữ ngắn seo đã chốt; test đo ở 6 ngôn ngữ và 4 bề rộng |
| Lần làm mới web lỗi sau khi ẩn tài xế: trang cũ còn tên và chữ của người đó tới 15 phút | Medium | api thử gửi lại như các tag khác; ảnh thì mất ngay vì không qua cache của web |
| Hai Epic cùng tạo migration, trùng số | Low | Item vào `develop` sau đổi sang số kế tiếp trước khi merge |

## Open Questions

Q1. Ảnh chân dung của tài xế nằm trong Postgres, thay vì S3 như SPEC ghi và như bạn chọn cho ảnh ngày 2026-12-12, được không? Đề xuất: được, chỉ riêng ảnh tài xế; ảnh xe và mọi ảnh khác vẫn ở S3. Lợi: ẩn hay gỡ là link cũ mất ngay, không bản nào ở lại S3, và không phải sửa đường ảnh đang chạy. Giá: DB và mỗi bản sao lưu nặng thêm khoảng 4 MB cho 30 tài xế. Khi bạn đồng ý, tôi sửa các chỗ của SPEC nói về S3 cho khớp. Nếu không, Task 2 dùng phương án S3 trong ADR-0011: link cũ mất trong ≤ 15 phút, S3 giữ ảnh đã xóa thêm 30 ngày; API và các item khác không đổi.
