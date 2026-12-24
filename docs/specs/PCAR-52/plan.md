# Implementation Plan: Tuyến và giá: trang tuyến có SEO, giá xe 4 và 7 chỗ, thanh nhắn WhatsApp ở trang chủ

> **Epic:** PCAR-52 · **Jira:** https://phunghuutung12b4.atlassian.net/browse/PCAR-52 · **Spec:** [spec.md](spec.md) · **Tasks:** tracked in Jira under PCAR-52

## Overview

Epic làm theo thứ tự sau:

1. **Nền:** design system của hai app, lược đồ V22, nơi lưu ảnh trên S3 hay thư mục ở máy, cách chuẩn hóa ảnh, và lớp dữ liệu tuyến của web.
2. **Ảnh và dữ liệu thử:** API tải ảnh lên và đọc ảnh, việc dọn ảnh, seed của Development, đường dẫn `/media` của web.
3. **Danh sách và trang tuyến trên web,** đủ khối và SEO. Trang tuyến vào trang đo của CI ngay khi có đầu trang và giá.
4. **Trang chủ:** mục "Routes" của menu, cột "Popular routes", rồi thanh nhắn WhatsApp.
5. **Admin:** Tỷ giá, Địa điểm, Tuyến xe, đổi slug. Phần BE bắt đầu song song với bước 3 và 4.
6. **Ngôn ngữ và accessibility** của mọi trang mới.

Mọi item chạy trên Development với dữ liệu thử. Bản chứa Epic chỉ lên Production sau Epic 3 (mục Quyết định chung của SPEC).

## Architecture Decisions

### Code của api

Package mới dưới `com.tungph7.learnpostgres`:

- `feature/route`: API công khai, API admin của tuyến, thứ tự và chuyển hướng slug.
- `feature/place`: API admin của địa điểm.
- `feature/media`: bảng ảnh, tải lên, đọc ảnh, chuẩn hóa, dọn, ảnh thử của seed.
- `feature/exchangerate`: tỷ giá.
- `infrastructure/media`: nơi lưu (S3 hay thư mục), cạnh `infrastructure/web` của webhook.

**Ghi bằng JPA, đọc công khai bằng JDBC.**
- `Route` và `Place` là entity kế thừa `BaseEntity`, nên có id UUIDv7, cột audit và `@Version` (NFR10). Bản dịch, giá và điểm dừng là `@ElementCollection` của entity, nên một lần lưu là một transaction (NFR17), và đổi bản dịch cũng tăng `version`.
- API công khai đọc bằng `JdbcClient`, theo mẫu `SiteSettingsRepository`. Mỗi request là vài truy vấn có index, trả record DTO, không nạp entity.

**Chữ nhập ở admin** (NFR11):
- api bỏ khoảng trắng đầu và cuối của các ô một dòng; ô trống thành `null`.
- Giá gồm và giá không gồm là mảng dòng. Admin tách textarea theo dòng và bỏ dòng trống; api kiểm lại.
- Không ô nào nhận HTML hay Markdown.

**Tắt dấu sân bay rồi lưu thì api xóa đoạn "Đón sân bay"** của địa điểm ở cả 6 ngôn ngữ (ADM-ROUT04.7). Admin giữ chữ trong form tới lúc lưu, như design.md. Sau khi lưu, chữ đã mất; bật lại thì soạn lại.
- Lý do: một sân bay bị tắt dấu không còn trang nào dùng đoạn này. Giữ chữ ẩn trong DB thì lần bật lại hiện chữ cũ mà bạn không thấy lúc lưu.

**Quyền của admin** (NFR10, AC44). Mỗi nhóm việc một quyền, thêm ở V22 và gán cho `ADMIN`:

| Quyền | Module | Dòng `http_method`, `path` | api kiểm quyền này ở |
|---|---|---|---|
| `route:manage` | `route` | `PUT /api/v1/admin/routes/{routeId}` | mọi method của `/api/v1/admin/routes`, `/api/v1/admin/routes/**`, `/api/v1/admin/route-order` |
| `place:manage` | `place` | `PUT /api/v1/admin/places/{placeId}` | mọi method của `/api/v1/admin/places`, `/api/v1/admin/places/**` |
| `image:upload` | `image` | `POST /api/v1/admin/images` | mọi method của `/api/v1/admin/images`, `/api/v1/admin/images/**` |
| `exchange-rate:manage` | `exchange-rate` | `PUT /api/v1/admin/exchange-rate` | mọi method của `/api/v1/admin/exchange-rate` |

- Bảng `app.permissions` giữ một method và một path mỗi dòng. Dòng của quyền ghi thao tác ghi chính của nhóm; `SecurityConfig` kiểm quyền cho mọi method trên các path của nhóm, kể cả `GET`, vì API admin trả tuyến Ẩn và bản Nháp (NFR9).
- Admin dùng `hasModule` cho route, mục sidebar và nút. Không dùng `hasPermission(method, path)` cho các trang mới.
- Matcher đặt trước `/api/**`, từng path một. Không dùng `/api/v1/admin/**`: `AdminController` mẫu đang dùng `/api/v1/admin/indexes`, `slow-queries`, `tables`, `search`, và Epic 2 gỡ nó.
- API công khai (`GET /api/v1/routes`, `GET /api/v1/routes/{slug}`, `GET /api/v1/media/{key}.jpg`) mở, không cần token. Khi Epic 2 đóng `/api/**`, nó giữ ba path này mở.

**Lưu đè** (NFR10): `PUT` của tuyến, địa điểm và tỷ giá mang `version` mà form đã đọc. Lệch thì 409 `OPTIMISTIC_LOCK_CONFLICT`, có sẵn trong `ErrorCode`, và không gì được ghi.

### Làm mới web: một tag `routes`

- Một tag mới, `routes`, cho mọi dữ liệu của Epic: tuyến, địa điểm, giá, bản dịch, thứ tự, chuyển hướng slug và tỷ giá. Dưới 100 tuyến, một lần lưu làm mới mọi trang có tuyến là đủ (NFR2).
- api: `RevalidationTag.ROUTES("routes")`. Mỗi service ghi của tuyến, địa điểm và tỷ giá phát một sự kiện; listener `@TransactionalEventListener(AFTER_COMMIT)` gọi `WebRevalidationClient`, như `HolidayThemeRevalidation`. Tải ảnh lên không làm mới gì: ảnh chỉ hiện khi một tuyến hay địa điểm được lưu.
- **Lúc khởi động,** api gửi `["brand", "holiday-theme"]` như trước, rồi `["routes"]` trong một request riêng. Webhook của web trả 400 `INVALID_TAGS` cho cả request khi có một tag lạ, nên một bản web cũ, như sau rollback, vẫn nhận hai tag của PCAR-8.
- **Thứ tự:** web nhận `routes` trước (Task 6 thêm nó vào danh sách cho phép), rồi api mới gửi (BE của Story 11). Item gửi tag merge sau item nhận tag.

### Dữ liệu tuyến trên web

`src/lib/routes/` (Task 6), theo mẫu `getSiteSettings()`:

- `getRouteList(locale)` và `getRoute(locale, slug)` là hàm `'use cache'`:
  - `cacheTag('routes')`; timeout 2 giây, không thử lại (NFR3);
  - `cacheLife` 15 phút khi api trả lời; 60 giây khi dùng bản tốt cuối cùng;
  - parse response bằng zod theo API Contract, vì response của api là dữ liệu từ ngoài.
- **Bản tốt cuối cùng** giữ trong bộ nhớ: một bản cho mỗi ngôn ngữ của danh sách, và một `Map` cho trang tuyến theo `locale/slug`, tối đa 2.000 mục, bỏ mục cũ nhất khi đầy.
- **Chưa từng lấy được bản nào** thì hàm trả `null`:
  - danh sách tuyến, trang tuyến và `sitemap.xml` ném lỗi, nên trả 500 có `noindex` qua `error.tsx` (NFR3);
  - trang chủ, footer và bộ chọn ngôn ngữ coi `null` như danh sách trống, và vẫn trả 200.
- `getRoute` trả `found`, `not-found` (api trả 404) hay `null`. Slug sai định dạng (`^[a-z0-9]+(-[a-z0-9]+)*$`, tối đa 100) thì `not-found`, không gọi api.
- **Trang tuyến dựng phần cuối trang từ danh sách của cùng ngôn ngữ:** link chiều ngược lại và tối đa 3 tuyến cùng điểm đi (AC20). API chi tiết không lặp lại chúng.
- **Slug cũ:** api trả tuyến với slug đang dùng; khi slug đó khác slug của URL, trang gọi `permanentRedirect` (308) tới URL mới (AC30, NFR18).
- **Tiền** (NFR22), ở `src/lib/routes/money.ts`:
  - USD = `Math.floor((2 * vnd + rate) / (2 * rate))`, số nguyên. Kết quả 0, hay chưa có tỷ giá, thì không hiện USD;
  - VND qua formatter của next-intl, như `₫1,200,000` ở `/en` và `1.200.000 ₫` ở `/vi`;
  - USD viết `~$` rồi số nguyên theo quy ước nhóm số của ngôn ngữ, như `~$46`, ở cả 6 ngôn ngữ. `Intl` viết USD khác nhau theo ngôn ngữ (`46 US$` ở vi), trong khi AC24 đòi dấu `~` và ký hiệu `$`.

### Ảnh

Theo [ADR-0008](../../adr/0008-images-on-aws-s3.md):

**Tải lên ngay khi chọn** (ADM-ROUT02.14, ADM-ROUT04.8):
- Chọn file thì admin gửi ngay `POST /api/v1/admin/images`. api chuẩn hóa ảnh, đưa lên nơi lưu, ghi một dòng `app.images` chưa gắn, và trả `id`, `key`, rộng, cao.
- Lưu tuyến hay địa điểm chỉ gửi `coverImageId` hay `imageId` trong JSON.
- Nút Lưu khóa trong lúc ảnh đang tải lên. Ảnh bị từ chối thì ô ảnh báo lỗi, và form không lưu cho tới khi bạn chọn ảnh khác hay bỏ ảnh đó (AC41).
- Lý do:
  - API lưu là JSON, nhanh dưới 1 giây (NFR2), cùng một kiểu lỗi;
  - thời gian xử lý ảnh nằm trong lúc bạn còn nhập chữ;
  - một endpoint dùng cho tuyến, địa điểm và Epic 7.

  Ngưỡng 5 giây của NFR7 vì vậy áp cho request tải ảnh lên, không cho request lưu tuyến.
- Ảnh tải lên mà không được lưu vào đâu, như khi bạn đóng form, bị dọn sau 24 giờ (NFR20).

**Trạng thái của một ảnh** (cột của `app.images`):
- *chưa gắn*: `attached_at` trống;
- *đang dùng*: `attached_at` có, `retired_at` trống;
- *thôi dùng*: `retired_at` có.

**Gắn và thôi dùng, trong transaction lưu tuyến hay địa điểm** (NFR17):
- Lưu nhận một id ảnh khi ảnh đó chưa gắn, hay đang là ảnh của chính tuyến hay địa điểm đó; ngược lại, 400 ở ô ảnh.
- Gắn là `UPDATE … SET attached_at = now() WHERE id = ? AND attached_at IS NULL`. 0 dòng, khi ảnh đã bị dọn, thì 400 ở ô ảnh, và admin báo chọn lại ảnh.
- Ảnh cũ của tuyến hay địa điểm đó, và ảnh của địa điểm bị xóa, thì `retired_at = now()`.

**Chuẩn hóa** (NFR7, NFR13; Task 5, Task 30). Bước 1 tới 3 chỉ đọc byte của file, chưa giải mã gì. Bước 1 và 2 chạy trước khi lấy chỗ của semaphore, nên file bị chúng từ chối không chờ tới lượt. Các giới hạn của bước 1 tới 3 do bạn chọn ngày 2026-12-14 và 2026-12-15 trên PR #63, theo review vòng 1 và vòng 2 của reviewer và security. Giới hạn chunk của PNG, profile ICC có tag kiểu `mpet`, và phần file mà reader PNG nhận, bạn chọn ngày 2026-12-16 trên PR #65 của PCAR-97, theo review vòng 3 của security trên PR #63 (head `72551ec`). "High n của security" dưới đây là finding của vòng 1, trừ chỗ ghi "vòng 2"; finding của vòng 3 ghi theo mã, như `ecdf16f7`. "64 MB" dưới đây là 64 × 2²⁰ = 67.108.864 byte.

1. Nhận ra JPEG (`FF D8 FF`) và PNG (chữ ký 8 byte) theo các byte đầu. Mọi loại khác: 400 `IMAGE_TYPE_UNSUPPORTED`, trước khi gọi reader nào. Trong đó có mọi WebP (`RIFF`, 4 byte độ dài, rồi `WEBP`): lossy, lossless, có alpha hay động.
   - Lý do bỏ WebP (bạn chọn ngày 2026-12-15): reader WebP của TwelveMonkeys giải mã mọi chunk ảnh có trong file, theo cỡ ghi trong chính chunk đó, và không dừng được giữa chừng, kể cả khi quá hạn giờ. Giới hạn đọc từ cấu trúc vì vậy không chặn được hết việc của nó, và mỗi vòng review tìm thêm một cách lách: vòng 2 có chunk con vắt qua cuối `ANMF`, hàng nghìn chunk `ALPH`, và chunk `VP8 ` lớn hơn canvas (High 2 và High 3 của security vòng 2, High của reviewer vòng 2).
   - api không cài `imageio-webp`, nên không có reader WebP nào được đăng ký. Reader được chọn theo định dạng của bước này (`ImageIO.getImageReadersByFormatName`), không theo cách ImageIO dò nội dung file.
2. Đọc cấu trúc của file.
   - **JPEG.** Đi theo độ dài của từng segment tới SOS đầu tiên, nên thumbnail trong APP1 không được đọc như ảnh. Sau mỗi SOS, trong dữ liệu entropy, một `FF` theo sau bởi byte khác `00`, `FF` và `D0`–`D7` là một marker. Đọc tới EOI đầu tiên, hay tới hết file. Ảnh gắn sau EOI, như ảnh thứ hai của file MPO, không được tính: decoder chỉ đọc ảnh đầu.
     - SOF đầu tiên phải là SOF0, SOF1 hay SOF2. SOF3, SOF5–SOF7, SOF9–SOF11 và SOF13–SOF15 (lossless, hierarchical, mã số học): 400 `IMAGE_TYPE_UNSUPPORTED`. Lý do: TwelveMonkeys giải mã SOF3 ở kích thước gốc, không qua source subsampling, nên một JPEG lossless 50 MP chiếm 280 tới 520 MB heap (High 1 của security). Không có SOF trước SOS: 400 `IMAGE_UNREADABLE`.
     - Hơn 64 SOS: 400 `IMAGE_TYPE_UNSUPPORTED`. JPEG progressive thường có ≤ 20 scan. Mỗi scan tốn khoảng 52 ms với ảnh 50 MP, và thời gian tăng theo số scan (High 4 của security).
     - **Số marker segment.** Segment là mỗi marker có 2 byte độ dài mà bước kiểm đi qua, như APPn, COM, DQT, DHT, DRI và SOF. Không đếm SOS, đã có giới hạn riêng ở trên; RSTn và TEM, không có độ dài; và marker lạ mà bước kiểm bỏ qua như byte rác trước SOS đầu tiên, như TwelveMonkeys làm.
       - Hơn 64 segment trước SOS đầu tiên, hay hơn 64 segment từ SOS đầu tiên tới EOI: 400 `IMAGE_TYPE_UNSUPPORTED`, như giới hạn số scan (High 1 của security vòng 2).
       - Lý do: trước SOS đầu tiên, TwelveMonkeys giữ mọi segment trên heap khi đọc rộng và cao, và mỗi DHT, kể cả DHT rỗng 4 byte, thành một bảng khoảng 55 KB. File 48 KB với 12.000 DHT rỗng làm JVM thoát; file 10 MB với 2,5 triệu COM rỗng lên 537 MB heap. Với 64 segment, các bảng đó chiếm tối đa khoảng 3,6 MB. Sau SOS đầu tiên, libjpeg đọc từng segment giữa các scan; giới hạn ở đó giữ việc này trong một mức biết trước, như giới hạn số scan.
       - Vì sao 64: file thật có khoảng 5 tới 30 segment trước SOS đầu tiên, kể cả các chunk APP2 của profile ICC. Giữa các scan, encoder thường ghi một DHT trước mỗi scan, nên JPEG 64 scan cần tối đa 63 segment sau SOS đầu tiên.
       - Không có giới hạn riêng cho DHT hay DQT: giới hạn chung đã giữ bộ nhớ của chúng nhỏ.
     - **Bộ đệm hệ số.** Với SOF2, hay SOF0, SOF1 có hơn một SOS, libjpeg của JDK giữ hệ số của cả ảnh gốc ở bộ nhớ native, ngoài heap, và source subsampling không làm bộ đệm này nhỏ đi. Đọc từ SOF rộng `W`, cao `H`, và với mỗi thành phần `i` hệ số lấy mẫu `Hi`, `Vi`; `Hmax`, `Vmax` là lớn nhất của chúng. Bộ đệm là tổng, qua các thành phần, của `roundUp(ceil(W·Hi / (8·Hmax)), Hi) × roundUp(ceil(H·Vi / (8·Vmax)), Vi)` block, nhân 128 byte mỗi block. Trên 64 MB: 400 `IMAGE_DIMENSIONS_TOO_LARGE` (High 3 của security, Medium 1 của reviewer).
       - Mức đó ứng với khoảng 22 MP ở 4:2:0, 11 MP ở 4:4:4, 8 MP ở CMYK và 33 MP ở ảnh xám.
       - JPEG tuần tự nhiều scan, mỗi thành phần một scan, cũng dùng bộ đệm này trong libjpeg (`has_multiple_scans`), nên tính như JPEG progressive.
       - JPEG baseline một scan được giải mã theo từng hàng MCU, chỉ thêm khoảng 13 MB native với ảnh 50 MP, nên vẫn nhận tới 50 MP.
     - **Profile ICC** (`JpegStructure`, `IccProfiles`). Ghép profile từ các segment APP2 `ICC_PROFILE` trước SOS đầu tiên theo hai cách: theo thứ tự trong file, và theo số thứ tự như TwelveMonkeys 3.15.3 ghép (segment số n vào chỗ n, segment sau đè segment trước cùng số, dừng ở chỗ trống đầu tiên).
       - Đọc bảng tag theo độ dài, kiểm mọi số đếm, offset và độ dài với phần còn lại của profile. Mọi tag đọc được đều được xem, nên một tag hỏng không giấu được tag `D2B0` sau nó.
       - Một trong hai profile có tag kiểu `mpet`, hay tag `D2B0`–`D2B3`, `B2D0`–`B2D3`: 400 `IMAGE_TYPE_UNSUPPORTED`.
       - Lý do: LCMS đọc các tag này trước `A2Bx`, và một `mpet` hàng chục nghìn phần tử giữ một lõi CPU hàng chục giây trong code native. TwelveMonkeys đổi màu sau lần gọi lại cuối của reader, nên hạn giờ không dừng được việc đó: JPEG 64 × 64 với profile 32.000 phần tử tốn 42 giây (`df7cffe6` của security vòng 3).
       - Profile có bảng tag không đọc được thì để TwelveMonkeys bỏ qua, như trước.
   - **PNG** (`PngStructure`). Đi theo độ dài của từng chunk, từ sau chữ ký tới IDAT đầu tiên. Mỗi độ dài được kiểm với phần còn lại của file.
     - Hơn 64 chunk trước IDAT đầu tiên: 400 `IMAGE_TYPE_UNSUPPORTED`, như giới hạn số marker segment của JPEG (bạn nêu ngày 2026-12-15, comment 11038 trên PCAR-97).
     - Mọi loại chunk đều được đếm, kể cả IHDR, IEND và chunk lạ. IDAT không được đếm, vì ảnh thật có thể có hàng nghìn chunk IDAT. Việc đếm không dừng ở IEND, vì với `ignoreMetadata` reader đi tìm IDAT qua cả IEND.
     - Chunk vắt qua cuối file thì dừng đếm. Reader thấy PNG hỏng và trả 400 `IMAGE_UNREADABLE`, như trước.
     - Lý do: reader PNG của JDK 21 đọc mọi chunk trước IDAT đầu tiên trước lần gọi lại đầu tiên của nó, nên hạn giờ không chặn được việc đó. Với PNG bảng màu, kể cả khi có `ignoreMetadata`, nó giữ mỗi tEXt và mỗi chunk lạ trên heap: file 10 MB gồm khoảng 740.000 chunk tEXt rỗng lên khoảng 139 MB đỉnh heap (security vòng 3).
     - Chunk sau IDAT đầu tiên không được đếm: reader chỉ nhận phần file tới hết dãy IDAT (bước 4).
3. Kích thước, từ header: tối đa 50 MP và cạnh dài 10.000 px; vượt: 400 `IMAGE_DIMENSIONS_TOO_LARGE`.
4. Giải mã với source subsampling. Mức `s` là số nhỏ nhất, không nhỏ hơn `max(1, floor(cạnh dài / 2048))`, sao cho `ceil(W / s) × ceil(H / s) × số byte mỗi điểm ≤ 64 MB` (Medium 2 của reviewer).
   - Số byte mỗi điểm lấy từ `SampleModel` của `reader.getRawImageType(0)`: số band × số bit của kiểu dữ liệu / 8. Khi nó là `null`, tính 8 byte.
   - Ảnh 8 bit, tới 4 band, giữ mức `floor(cạnh dài / 2048)` như trước, vì 4.095² × 4 byte vừa dưới 64 MB. PNG 16 bit, 6 hay 8 byte mỗi điểm, được lấy mẫu thêm khi cần, như PNG RGBA 16 bit 4.095² ở mức 2. Không từ chối ảnh nào ở bước này.
   - **Reader PNG.** Hai lớp chặn thứ hai, sau giới hạn chunk của bước 2:
     - `reader.setInput(input, false, true)` (`ignoreMetadata`): reader PNG không giải nén zTXt và iTXt. Không có cờ này, nó giải nén mỗi chunk tới 256 KiB và giữ trong metadata, trước lần gọi lại đầu tiên: 2.000 chunk zTXt (570 KB) làm JVM thoát (`ecdf16f7` của security vòng 3). Reader JPEG không đổi kết quả: TwelveMonkeys tự đọc segment của nó.
     - Reader PNG chỉ nhận phần file tới hết dữ liệu ảnh: từ đầu file tới hết dãy IDAT đầu tiên, tức các IDAT liền nhau từ IDAT đầu tiên, rồi một IEND. Chunk sau đó không tới reader nào, nên không ảnh nào bị từ chối thêm vì chúng. PNG hỏng, như IDAT vắt qua cuối file, vẫn ra 400 `IMAGE_UNREADABLE` như trước.
     - Lý do: với PNG bảng màu, reader PNG của JDK 21 đọc metadata tới IEND, kể cả các chunk sau IDAT, và giữ mỗi tEXt và mỗi chunk lạ dù có `ignoreMetadata`. Ở head `ce35026` của PR #65, PNG bảng màu 8 × 8 nặng 10,4 MB, có khoảng 740.000 chunk tEXt rỗng sau IDAT, qua bước 2 và cần 80 tới 96 MB heap để giải mã (comment 11042 trên PCAR-97).
     - Ảnh ra không đổi, vì chunk sau IDAT không mang điểm ảnh: PNG đặt PLTE, tRNS và iCCP trước IDAT đầu tiên. EXIF Orientation và profile `iCCP` vẫn được đọc từ file gốc (`ImageChunks`), như trước.
     - Bạn chọn cách này, cách (b) của comment 11042, ngày 2026-12-16 trên PR #65. Cách (a), đếm thêm chunk sau IDAT, sẽ từ chối thêm một loại file.
   - **Hạn giờ: 10 giây.** Giải mã quá 10 giây thì gọi `ImageReader.abort()`. Ảnh dở dang không được dùng: api trả 400 `IMAGE_UNREADABLE`, và log WARN với định dạng, rộng, cao và thời gian, không có byte ảnh. Đây là lớp chặn thứ hai, sau giới hạn số scan (High 4 của security).
     - 10 giây gấp đôi 5 giây của NFR7, nên một ảnh thường trên VPS chậm vẫn qua. Mỗi ảnh xấu giữ một chỗ của semaphore tối đa khoảng 10 giây, nên request thứ ba vẫn tới lượt trong 30 giây chờ của nó.
     - `abort()` có thể được gọi từ một thread hẹn giờ, hay từ một `IIOReadProgressListener` trên chính thread giải mã khi đã quá hạn. Test với hạn rất nhỏ chứng minh giải mã dừng thật, ít nhất với JPEG progressive. Nếu một reader không dừng được, be-dev ghi lại trong PR: giới hạn của bước 2 vẫn là lớp chặn chính.
5. Xoay theo EXIF Orientation, đổi về sRGB theo ICC (kể cả JPEG CMYK), phủ nền trắng dưới phần trong suốt.
   - Lỗi khi đổi theo profile ICC của PNG (`CMMException`, `ProfileDataException`, `IllegalArgumentException`) không thành 500. api giữ màu như với profile không phải ICC, hay trả 400 `IMAGE_UNREADABLE`; bạn nhận cả hai cách, và test ghi rõ cách đã chọn (Low của security, Medium 3 của reviewer).
   - Profile của chunk `iCCP` được đọc bảng tag như ở bước 2 (`IccProfiles`). Profile có tag kiểu `mpet`, hay tag `D2B0`–`D2B3`, `B2D0`–`B2D3`, hay có bảng tag không đọc được, thì không được dùng: api giữ màu như ảnh không có profile, và không gọi LCMS, vì bước này chạy ngoài hạn giờ. PNG 64 × 64 với profile 32.000 phần tử tốn 29,7 giây (`df7cffe6` của security vòng 3).
6. Thu nhỏ để cạnh dài ≤ 2.048 px, rồi ghi JPEG chất lượng 0,82, không metadata.
- Tối đa 2 ảnh xử lý cùng lúc (semaphore). Request thứ ba chờ tối đa 30 giây, rồi nhận 503.
- **Bộ nhớ** (NFR7): 150 MB của một ảnh là bộ nhớ của cả process. Ngân sách 64 MB của bước 2 và bước 4 để phần còn lại cho heap của JVM, file vào và ảnh ra.
- TwelveMonkeys đăng ký plugin qua `ImageIO.scanForPlugins()` lúc khởi động, vì jar của Spring Boot không để ImageIO tự thấy plugin.

**Nơi lưu** (Task 4): interface `MediaStorage` (`put`, `get`, `delete`, `list`), hai bản:
- `S3MediaStorage`:
  - AWS SDK v2, client đồng bộ với `apache5-client`, bỏ `netty-nio-client` khỏi dependency;
  - khóa đọc từ `app.media.s3.*`, qua `StaticCredentialsProvider`, không qua chuỗi credential mặc định của SDK, để không lấy nhầm khóa của máy;
  - `app.media.s3.endpoint` chỉ dùng trong test, cho S3Mock.
- `LocalMediaStorage`: thư mục `app.media.local-dir`, mặc định `target/media` trong thư mục chạy của api, nên mỗi lane một thư mục.
- **Lúc khởi động:**
  - profile `staging` và `prod` không khởi động khi `app.media.storage` khác `s3` hay thiếu biến S3 (NFR19);
  - `toString` của properties che secret;
  - `logging.level.software.amazon.awssdk: WARN`, để log không có header ký request.
- **Object:** `images/<key>.jpg`; key là 16 byte của `SecureRandom` viết thành 32 chữ hex thường. Key được kiểm bằng regex trước mọi thao tác, nên không có đường dẫn nào khác (path traversal ở thư mục ở máy).

**Đọc ảnh:**
- api: `GET /api/v1/media/{key}.jpg`.
- web: Route Handler `src/app/media/[file]/route.ts`:
  - kiểm `file` bằng `^[0-9a-f]{32}\.jpg$`, rồi gọi api theo `API_URL`;
  - chỉ chuyển byte ảnh: không chuyển đường dẫn, query hay header nào của request;
  - đặt `Content-Type: image/jpeg`, `Cache-Control: public, max-age=31536000, immutable` và `X-Content-Type-Options: nosniff`;
  - api trả 404 thì web trả 404 với `Cache-Control: public, max-age=60`; lỗi khác thì 502 với `no-store`.
- `proxy.ts` bỏ qua path có dấu chấm, nên `/media/*.jpg` không đi qua định tuyến ngôn ngữ.

**`next/image`** (NFR5, NFR14; Task 10):
- `images.localPatterns: [{ pathname: '/media/**', search: '' }]` và `remotePatterns: []`: gỡ `picsum.photos`.
- `formats: ['image/webp']`: AVIF tốn CPU của VPS gấp nhiều lần khi tạo, và cache ảnh mất mỗi lần deploy.
- `minimumCacheTTL: 31536000`, vì key đổi khi ảnh đổi.
- Thành phần `src/components/media-image.tsx` bọc `next/image`: nhận `ImageRef` hay `null`, `null` thì vẽ khối `ld-photo` cùng tỷ lệ; luôn có `width`, `height`, `sizes`.
  - Ảnh bìa của trang tuyến, và ảnh của thẻ đầu ở danh sách tuyến, dùng `priority` (`fetchpriority="high"`, không lazy). Ảnh khác lazy.
- `og:image` và JSON-LD trỏ thẳng `{SITE_URL}/media/<key>.jpg`, với rộng và cao của API.

**Dọn** (NFR20; Task 8): một việc chạy mỗi giờ (`@Scheduled`; `SchedulingConfig` đã bật scheduling):
- ảnh chưa gắn quá 24 giờ: xóa dòng, rồi xóa object;
- ảnh thôi dùng quá 30 ngày: xóa dòng, rồi xóa object. Khóa ngoại `ON DELETE RESTRICT` từ `routes.cover_image_id` và `places.image_id` chặn xóa dòng của ảnh còn được trỏ tới, kể cả khi có lỗi ở chỗ khác;
- chỉ với S3: object dưới `images/` không có dòng nào và cũ hơn 24 giờ thì xóa, như object còn lại khi lần xóa trước lỗi giữa chừng. Thư mục ở máy không quét bước này, vì các lane có thể dùng chung một thư mục;
- trong lúc deployer chuyển bản, hai bản api có thể cùng chạy việc dọn: các lệnh xóa đều idempotent.

### Bộ chọn ngôn ngữ trên trang tuyến (AC28)

- `layout.tsx` đã đọc `getRouteList(locale)` cho cột "Popular routes". Nó đưa cho `LanguageList` một map gọn: slug đang dùng → slug ở các ngôn ngữ có bản Đã đăng, từ `alternates` của danh sách.
- `LanguageList` là client component và đọc `usePathname()`. Ở `/{locale}/routes/{slug}`:
  - link tới ngôn ngữ có bản dịch trỏ `/{l}/routes/{slug của l}`;
  - ngôn ngữ khác trỏ `/{l}/routes`.

  Link đúng ngay trong HTML của server, và đúng sau mỗi lần chuyển trang phía khách, vì map có mọi tuyến.
- Map nằm trong RSC payload của mọi trang: khoảng 3 KB sau nén với 60 tuyến (NFR6). Quá số đó, trang tuyến tự đưa alternates của nó qua context thay cho map.

### Thanh nhắn tin (USR-HOME01.22–.29)

- **`MessageBar` là server component,** đặt trong hero. Nó đọc cấu hình thương hiệu và `getRouteList(locale)`, rồi đưa cho phần client:
  - số WhatsApp đã kiểm E.164 và tên thương hiệu;
  - tên các địa điểm là điểm đi hay điểm đến của tuyến hiện (cho `datalist`), và tên tiếng Anh của chúng;
  - tên các sân bay trong số đó, ở ngôn ngữ trang và tiếng Anh;
  - chuỗi của tin ở ngôn ngữ trang, cộng chuỗi của dòng tóm tắt tiếng Anh (NFR4).

  Không có số WhatsApp hợp lệ thì không render gì (AC10).
- **`MessageBarForm` là client component duy nhất:** ô, `datalist`, nút đổi chiều, bộ tăng giảm, kiểm giờ đón, mở WhatsApp. Không thêm thư viện; JS thêm vào `/en` ≤ 10 KB sau nén (NFR4).
- **Trước khi JS tải,** nút là thẻ `a` tới `https://wa.me/<số>`, `target="_blank"`, `rel="noopener noreferrer"`. Sau khi hydrate, bấm nút thì kiểm ô, dựng tin, `window.open(url, '_blank', 'noopener,noreferrer')`, rồi gửi `generate_lead` (NFR12, NFR23).
- **Hàm thuần, có unit test:**
  - `buildWhatsAppMessage` (`features/message-bar/model/build-message.ts`);
  - `matchAirport` (`match-airport.ts`, chuẩn hóa theo NFR22);
  - `pickup-time.ts`:
    - giá trị `datetime-local` (`YYYY-MM-DDTHH:mm`) được tách thành số, không qua `Date` của máy khách;
    - "đã qua" là so chuỗi đó với giờ Việt Nam hiện tại, tức `new Date(Date.now() + 7 giờ).toISOString().slice(0, 16)`;
    - `min` của ô đặt sau khi hydrate, vì HTML của server có thể nằm trong cache.
- **Thời gian đón trong tin** (AC2, AC3):
  - vi viết `dd/MM/yyyy HH:mm`, en viết `d MMM yyyy HH:mm` với tên tháng tiếng Anh cố định, dựng bằng tay. `Intl` viết khác nhau giữa trình duyệt và bản ICU, như dấu phẩy sau năm, mà AC2 so nguyên văn;
  - ko, zh, ja, fr qua `Intl.DateTimeFormat` với `timeZone: 'UTC'` trên ngày giờ dựng từ các số đó, đồng hồ 24 giờ.

### `lead_location` mới (AC11, AC21)

`LeadLocation` của `src/lib/analytics/lead.ts` thêm:

| Giá trị | Vị trí | Item |
|---|---|---|
| `message_bar` | Nút "Nhắn WhatsApp" của thanh nhắn tin (USR-HOME01.29) | Story 21 |
| `routes_empty` | Nút liên hệ của trạng thái chưa có tuyến (USR-ROUT01.12) | Story 11 |
| `routes_cta` | Dải kêu gọi của danh sách tuyến (USR-ROUT01.13) | Story 11 |
| `route_prices` | Nút liên hệ cạnh khối giá (USR-ROUT02.12) | Story 12 |
| `route_cta` | Dải kêu gọi của trang tuyến (USR-ROUT02.19) | Story 15 |
| `route_contact_bar` | Thanh liên hệ cố định ở đáy (USR-ROUT02.21) | Story 15 |

`lead_source` giữ giá trị của kênh như PCAR-8. Sự kiện không mang chữ nào khách nhập.

### CSS của web

- Token mới và component dùng ở trang chủ (`ld-glass-liquid`, `ld-search`, `ld-stepper`) vào `src/styles/tokens.css` và `src/styles/components.css`, nạp ở mọi trang.
- Component chỉ trang danh sách và trang tuyến dùng (`ld-route-card`, `ld-price-card`, `ld-checklist`, `ld-steps`, `ld-timeline`, `ld-sheet`, `ld-cta`, `ld-contactbar`, `ld-eyebrow`) vào `src/styles/routes.css`, mà `src/app/[locale]/routes/layout.tsx` import. Vì CSS nội tuyến (ADR-0007), trang chủ, một trang đo, vì vậy không mang CSS của trang tuyến.
- CSS riêng của một component nằm trong CSS module của nó, như PCAR-8.

### Chuỗi giao diện

- Mỗi item thêm chuỗi vào `apps/web/messages/*.json` hay `apps/admin/src/lib/i18n/locales/` dưới một namespace của riêng nó. Namespace chèn theo thứ tự chữ cái, không nối vào cuối file, để các lane song song ít sửa trùng dòng.
- Chuỗi en và vi lấy nguyên văn mục SEO và bảng chuỗi của SPEC. Bản ko, zh, ja, fr dịch từ en bằng AI, và bạn duyệt ở PR, như PCAR-8.

### Database Changes

Một migration `V22__create_places_routes_images_and_exchange_rate.sql` (Task 3), theo mẫu V21: comment đầu file, CHECK, dòng quyền, dòng `_app_migration_log`. Mọi bảng ở schema `app`, mọi bảng gốc có cột audit (`created_at`, `created_by`, `updated_at`, `updated_by`) và `version` như `BaseEntity`.

| Bảng | Cột chính | Ràng buộc |
|---|---|---|
| `locales` | `code` PK (`en`, `vi`, `ko`, `zh`, `ja`, `fr`), `language_tag` (`zh` → `zh-Hans`), `position` | `language_tag` và `position` UNIQUE; 6 dòng theo thứ tự của `src/config/i18n.ts` |
| `vehicle_types` | `code` PK (`seat-4`, `seat-7`), `seats`, `position` | 2 dòng; Epic 7 thêm dòng, không đổi cột |
| `images` | `id` UUID, `storage_key` CHAR(32), `content_type`, `width`, `height`, `byte_size`, `attached_at`, `retired_at` | `storage_key` UNIQUE, CHECK `^[0-9a-f]{32}$`; `content_type = 'image/jpeg'`; rộng, cao 1–2.048; `retired_at` chỉ có khi `attached_at` có |
| `places` | `id`, `is_airport`, `image_id` | `image_id` → `images` `ON DELETE RESTRICT` |
| `place_translations` | `place_id`, `locale`, `name`, `description`, `pickup_where`, `pickup_wait`, `pickup_late` | PK (`place_id`, `locale`); `place_id` → `places` `ON DELETE CASCADE`; `locale` → `locales`; `name` 1–100 và không trắng; `description` ≤ 300; ba cột pickup cùng có hay cùng trống, mỗi cột ≤ 1.000 |
| `routes` | `id`, `origin_place_id`, `destination_place_id`, `distance_km`, `duration_minutes`, `is_visible`, `position`, `cover_image_id` | hai khóa ngoại tới `places` `ON DELETE RESTRICT`; CHECK điểm đi khác điểm đến; `distance_km` 1–2.000; `duration_minutes` 1–2.880; `is_visible` mặc định `false`; `position` UNIQUE `DEFERRABLE INITIALLY DEFERRED`, để đổi thứ tự trong một transaction; `cover_image_id` → `images` `ON DELETE RESTRICT` |
| `route_prices` | `route_id`, `vehicle_type`, `price_vnd` | PK (`route_id`, `vehicle_type`); `vehicle_type` → `vehicle_types`; `price_vnd` 1.000–100.000.000 |
| `route_translations` | `route_id`, `locale`, `status`, `published_at`, `slug`, `name`, `seo_title`, `seo_description`, `intro`, `included` TEXT[], `excluded` TEXT[] | PK (`route_id`, `locale`); `UNIQUE (locale, slug)`; slug ≤ 100, CHECK `^[a-z0-9]+(-[a-z0-9]+)*$`; `status` `DRAFT` hay `PUBLISHED`; `PUBLISHED` cần slug, tên, title, meta description; giới hạn của NFR10; mỗi mảng tối đa 30 phần tử |
| `route_stops` | `route_id`, `position`, `place_id` | PK (`route_id`, `position`); `position` 1–20; `place_id` → `places` `ON DELETE RESTRICT` |
| `route_slug_redirects` | `locale`, `slug`, `route_id`, `created_at` | PK (`locale`, `slug`); `route_id` → `routes` `ON DELETE CASCADE`; cùng CHECK slug |
| `usd_exchange_rate` | `id` = 1, `vnd_per_usd` | CHECK `id = 1`; `vnd_per_usd` NULL hay 10.000–100.000; một dòng với `NULL` |
| `permissions`, `role_permissions` | 4 dòng quyền ở mục "Code của api", gán cho `ADMIN` | Có sẵn |

- **Index:** `route_translations (locale, status)`; `routes (position)` qua UNIQUE; `route_stops (place_id)`, `routes (origin_place_id)`, `routes (destination_place_id)` cho lần kiểm "địa điểm đang dùng" (AC37); `images (attached_at, created_at)` cho việc dọn.
- **`place_translations` không có `slug`, `status` hay `published_at`** như ADR-0005 ghi cho bảng bản dịch: địa điểm không có trang trên web, và tên bắt buộc ở cả 6 ngôn ngữ (story Địa điểm trong admin). Bảng bản dịch có trang, `route_translations`, theo đủ ADR-0005.
- **`published_at`** là lần đầu bản dịch chuyển sang Đã đăng, và giữ nguyên khi về Nháp rồi đăng lại.
- **Chuyển hướng slug** (NFR18; Story 28):
  - đổi slug của một bản có `published_at` thì slug cũ vào `route_slug_redirects`;
  - slug mới trùng một slug cũ của chính tuyến đó thì dòng chuyển hướng đó bị xóa;
  - slug mới trùng slug cũ của tuyến khác thì dòng đó bị xóa, và slug đang dùng thắng;
  - mọi việc trong transaction lưu.

  Mỗi dòng trỏ tuyến, không trỏ slug, nên đổi nhiều lần vẫn chuyển một bước tới slug đang dùng.
- **Tuyến hiện ở ngôn ngữ L** (truy vấn công khai): `is_visible`, bản dịch L `PUBLISHED`, và ít nhất một dòng `route_prices`.
- **Tương thích với bản trước** (NFR16): V22 chỉ tạo bảng và thêm dòng. Bản api trước chạy trên lược đồ mới trong lúc deployer chuyển bản, và sau rollback: nó không đọc bảng mới, và token mang thêm quyền mà nó không kiểm. Không có bước thu hẹp; không bản release nào sau xóa gì của V22.
- **Seed của Development** (Task 9): `db/seed/dev/R__seed_dev_routes.sql`, theo mẫu `R__seed_dev_contact_channels.sql`:
  - id cố định; tạo dòng khi chưa có, không ghi đè dòng QA đã sửa;
  - dữ liệu của AC46. Tỷ giá 26.000, bằng ví dụ của AC24; giá thử là số tròn, như 1.200.000 và 1.500.000 ₫;
  - một dòng chuyển hướng: slug `en` cũ `danang-to-hoi-an` → tuyến Đà Nẵng → Hội An;
  - điểm dừng của Huế → Hội An: Lăng Cô, đèo Hải Vân (có ảnh và mô tả), Ngũ Hành Sơn (không ảnh, không mô tả, cho AC19);
  - tuyến Đà Nẵng → Huế chỉ có giá 4 chỗ và không có ảnh bìa;
  - tuyến Huế → Đà Nẵng Ẩn;
  - tuyến Hội An → Huế không có bản `vi`.

  Ảnh thử (NFR21):
  - file JPEG tự tạo, mỗi file ≤ 50 KB, ở `src/main/resources/db/seed/dev/images/<key>.jpg`;
  - dòng `images` với key cố định, đã gắn;
  - `DevSeedImages` (`@Profile("dev")`, lúc `ApplicationReadyEvent`) đưa lên nơi lưu ảnh nào chưa có ở đó.

### Environment Variables

Chỉ api có biến mới. Web và admin không thêm biến: web gọi api qua `API_URL` có sẵn.

| Biến | Ở máy, CI, E2E | Development | Staging | Production |
|---|---|---|---|---|
| `APP_MEDIA_STORAGE` | không đặt (mặc định `local`) | `s3` | `s3` | `s3` |
| `APP_MEDIA_LOCAL_DIR` | không đặt (mặc định `target/media`) | không đặt | không đặt | không đặt |
| `APP_MEDIA_S3_BUCKET` | không đặt | `private-car-v1-media-development` | `private-car-v1-media-staging` | `private-car-v1-media-production` |
| `APP_MEDIA_S3_REGION` | không đặt | `ap-southeast-1` | `ap-southeast-1` | `ap-southeast-1` |
| `APP_MEDIA_S3_ACCESS_KEY_ID` | không đặt | khóa của IAM user Development | của Staging | của Production |
| `APP_MEDIA_S3_SECRET_ACCESS_KEY` | không đặt | như trên | như trên | như trên |

- Các biến map vào `app.media.storage`, `app.media.local-dir`, `app.media.s3.bucket`, `.region`, `.access-key-id`, `.secret-access-key`. `application.yml` chỉ có tên khóa và giá trị mặc định, không có khóa nào (Never của SPEC).
- `.env.example` của api thêm tên các biến, không có giá trị.
- Bạn thêm 5 tên `APP_MEDIA_STORAGE`, `APP_MEDIA_S3_*` vào danh sách biến của api ở `.ai-orchestrator/deploy.yaml`, và giá trị vào `/etc/ao/secrets/private-car-v1/<môi trường>.env`. Agent không sửa `.ai-orchestrator/**`.
- **Hạn:** Development trước khi Task 7 lên Development. Staging trước khi bản đầu tiên chứa Task 4 lên Staging. Production trước khi bản đó lên Production. Thiếu biến thì api của Staging và Production không khởi động (NFR19).
- Tên bucket là duy nhất trên mọi tài khoản AWS. Tên đã có người dùng thì thêm hậu tố, như `-ld1`, và ghi tên mới vào biến.

### AWS S3: các bước bạn làm

Làm cho từng môi trường, `<env>` là `development`, `staging` hay `production`. Đăng nhập AWS Console bằng một IAM user quản trị, không bằng root. Chọn region **Asia Pacific (Singapore) ap-southeast-1**.

1. **Tạo bucket:** S3 → Create bucket.
   - Bucket name `private-car-v1-media-<env>`.
   - Object Ownership: ACLs disabled.
   - Block all public access: bật cả 4 ô.
   - Bucket Versioning: Enable.
   - Default encryption: SSE-S3, Bucket Key: Enable.
   - Bấm Create.
2. **Policy chỉ nhận TLS:** bucket → Permissions → Bucket policy → Edit, dán, thay `BUCKET` bằng tên bucket:

   ```json
   {
     "Version": "2012-10-17",
     "Statement": [
       {
         "Sid": "DenyInsecureTransport",
         "Effect": "Deny",
         "Principal": "*",
         "Action": "s3:*",
         "Resource": ["arn:aws:s3:::BUCKET", "arn:aws:s3:::BUCKET/*"],
         "Condition": { "Bool": { "aws:SecureTransport": "false" } }
       }
     ]
   }
   ```
3. **Lifecycle rule:** bucket → Management → Create lifecycle rule.
   - Tên `expire-old-versions`, áp cho mọi object.
   - Chọn "Permanently delete noncurrent versions of objects": 30 ngày.
   - Chọn "Delete expired object delete markers or incomplete multipart uploads": bật cả hai, multipart 1 ngày.
4. **IAM user cho api:** IAM → Users → Create user `private-car-v1-api-<env>`, không cho đăng nhập Console. Ở Permissions, chọn "Attach policies directly", rồi "Create inline policy" sau khi tạo user, tên `media-<env>`, JSON dưới đây với `BUCKET` là bucket của môi trường đó:

   ```json
   {
     "Version": "2012-10-17",
     "Statement": [
       { "Sid": "ListBucket", "Effect": "Allow", "Action": "s3:ListBucket", "Resource": "arn:aws:s3:::BUCKET" },
       {
         "Sid": "ReadWriteImages",
         "Effect": "Allow",
         "Action": ["s3:GetObject", "s3:PutObject", "s3:DeleteObject"],
         "Resource": "arn:aws:s3:::BUCKET/images/*"
       }
     ]
   }
   ```

   Không thêm `s3:DeleteObjectVersion`, `s3:PutBucket*` hay quyền nào khác (NFR19).
5. **Khóa:** user → Security credentials → Create access key → "Application running outside AWS". Chép Access key ID và Secret access key một lần, thẳng vào file secrets của bước 6; không dán vào chat, Jira, PR hay file nào khác.
6. **Trên VPS:** thêm vào `/etc/ao/secrets/private-car-v1/<env>.env`:

   ```
   APP_MEDIA_STORAGE=s3
   APP_MEDIA_S3_BUCKET=private-car-v1-media-<env>
   APP_MEDIA_S3_REGION=ap-southeast-1
   APP_MEDIA_S3_ACCESS_KEY_ID=<Access key ID>
   APP_MEDIA_S3_SECRET_ACCESS_KEY=<Secret access key>
   ```

   rồi thêm 5 tên đó vào danh sách biến của api ở `.ai-orchestrator/deploy.yaml`.
7. **Không bắt buộc:** Billing → Budgets → tạo budget 5 USD mỗi tháng, gửi email khi vượt.

Kiểm sau lần deploy đầu có Task 7: tải một ảnh lên qua admin, hay bằng request của QA, thì bucket có object dưới `images/`; mở `/media/<key>.jpg` trên web thấy ảnh.

### Testing

- **Unit (TDD):**
  - web: dựng tin (mỗi ngôn ngữ, sân bay, ô trống, 1 khách, tên tiếng Anh), khớp sân bay, giờ đón, USD với bộ ví dụ của NFR22, viết thời gian và giá theo ngôn ngữ, schema zod của API, bản tốt cuối cùng;
  - admin: luật kiểm của form tuyến, địa điểm, tỷ giá; đọc giá "1.200.000", "1,200,000"; xem trước USD (cùng bộ ví dụ của NFR22);
  - api: chuẩn hóa ảnh với ảnh mẫu tự tạo bằng code, không dùng ảnh của ai: JPEG và PNG, EXIF xoay, CMYK, PNG trong suốt, ảnh 50 MP, header nói dối kích thước, file giả dạng ảnh, mọi dạng WebP bị từ chối, ảnh có GPS ra không còn EXIF, PNG có hàng nghìn chunk trước hay sau IDAT, profile ICC có tag kiểu `mpet`; mỗi giới hạn và mỗi lớp chặn của mục "Ảnh", phần Chuẩn hóa, có ca của nó (Task 5, Task 30). Test bộ nhớ đo cả bộ nhớ của process, không chỉ heap, và dừng JVM con nào chạy quá hạn.
- **Integration của api** (Testcontainers Postgres; S3Mock qua `GenericContainer("adobe/s3mock:5.2.3")`):
  - mỗi CHECK và khóa ngoại của V22, migration trên DB trống và trên DB ở V21;
  - API công khai: chỉ tuyến hiện, chỉ bản Đã đăng trong `alternates`, slug cũ trả slug đang dùng, 400 với locale hay slug sai;
  - API admin: AC41, AC45 ở biên, 409 khi lệch `version`, 409 khi trùng slug, 409 khi xóa địa điểm đang dùng; lỗi giữa chừng thì không gì đổi (NFR17);
  - AC44: 401 và 403 cho mọi method của mọi path admin mới, kể cả `GET`;
  - ảnh: tải lên, đọc, gắn, thôi dùng, dọn.
- **E2E** (Playwright; test mới ghi "Epic PCAR-52" ở comment đầu file, vì số AC trùng PCAR-8):
  - web và admin chạy trên api có seed của Task 9 (profile `dev`, ảnh ở thư mục máy);
  - AC12 chạy trên Chromium, Firefox, WebKit; AC7 chạy thêm với `timezoneId` `Asia/Seoul` và `Europe/Paris`; các AC khác chạy trên Chromium;
  - luồng qua hai app nằm ở `e2e/` gốc. Test đổi dữ liệu dùng chung (tỷ giá, thứ tự, ẩn tuyến) chạy tuần tự và trả dữ liệu về như cũ ở `afterEach`; test thêm tuyến hay địa điểm dùng tên và slug riêng của test;
  - test SEO đọc HTML của response, theo mục "Kiểm" của SEO.
- **E2E của PCAR-8 đổi hành vi,** sửa trong item làm thay đổi: AC1 (Story 20), AC2, AC3, AC6 (Story 19), AC8, AC10 (Story 23 và Story 26).

### Measuring speed and smoothness

- **Task 13 thêm trang tuyến `/en/routes/da-nang-airport-to-hoi-an` vào các trang đo** của `perf:lighthouse` và `perf:smoothness`, ở mobile và desktop, với ngưỡng của AC39, AC40 của PCAR-8 (AC32), trừ LCP của trang tuyến.
- **Ngưỡng LCP riêng của trang tuyến** (NFR8 của SPEC): ≤ 4 s ở mobile (cảnh báo khi trên 3,5 s; bạn quyết ngày 2026-12-23, PCAR-136) và ≤ 1 s ở desktop, trên trung vị của 3 lần đo, thay cho 2 s và 0,5 s. `/en`, `/ja` và mọi URL khác giữ ngưỡng của AC39.
  - Ngưỡng và lý do nằm trong `PAGE_THRESHOLDS` của `scripts/perf/lighthouse-config.cjs` (PR #73). Các ngưỡng khác của trang tuyến vẫn là của AC39, kể cả điểm Performance 1 ở desktop.
  - Lý do: ảnh bìa là LCP. Throttling mô phỏng của Lighthouse (Lantern) tính khoảng 240 KB JS của Next và React trước một LCP là ảnh; trong trace quan sát được, ảnh bìa vẽ ở khoảng 125 ms. Trên CI, 3 lần đo cho 2,71–3,22 s ở mobile và 0,77–0,90 s ở desktop.
  - Bạn quyết ngày 2026-12-17, trên PCAR-69 (comment 11092). Điểm Performance 1 ở desktop bạn giữ cùng ngày, trên PR #80 của PCAR-73, thay cho 0,97 của comment 11107 trên PCAR-73 (dòng rủi ro về ảnh bìa).
  - Xem lại với số CrUX khi site đã lên Production: nới hay siết ngưỡng là việc bạn quyết, theo LCP của khách thật.
- **Stub api thêm:**
  - `GET /api/v1/routes?locale=` với tuyến đó và hai tuyến cùng điểm đi;
  - `GET /api/v1/routes/da-nang-airport-to-hoi-an?locale=` với đủ khối của NFR8;
  - `GET /api/v1/media/<key>.jpg` trả ảnh fixture.
- **Ảnh fixture** tự tạo, có chi tiết như ảnh chụp:
  - `scripts/perf/make-fixture-images.mjs` vẽ bằng canvas trong Chromium của Playwright (nhiễu có seed, dải màu, hình khối), rồi ghi JPEG 2.048 × 1.365, chất lượng 0,82;
  - file nằm ở `scripts/perf/fixtures/`. Không dùng ảnh của ai.
- **Lần chạy đầu sau khi server khởi động** tốn thêm thời gian, vì `next/image` mới nén ảnh lần đầu. Trung vị của 3 lần chạy (NFR1 của PCAR-8) bỏ qua một lần chậm, nên không làm nóng trước.
- **Mỗi item sửa trang chủ hay trang tuyến** chạy `perf:lighthouse` đủ ba trang ở mobile và desktop trước khi mở PR, lúc máy không có lane nào khác chạy, và ghi `benchmarkIndex` vào PR.

## API Contract

Không có package kiểu dùng chung trong monorepo. Kiểu dưới đây là hợp đồng: api viết record Java theo nó, web parse bằng zod ở `src/lib/routes/route-schema.ts`, admin khai kiểu TypeScript trong `api/` của từng feature. Lỗi là problem+json có sẵn của api, với `code`; lỗi kiểm dữ liệu là 400 `VALIDATION_FAILED` với `errors: [{ field, rejectedValue, message }]`, `field` theo đường dẫn của request như `translations.vi.slug` hay `prices[1].vnd`.

```ts
type Locale = 'en' | 'vi' | 'ko' | 'zh' | 'ja' | 'fr';
type VehicleType = 'seat-4' | 'seat-7';
type Localized<T> = Record<Locale, T>; // luôn đủ 6 khóa

interface ImageRef {
  key: string;    // 32 chữ hex thường; trên web là /media/{key}.jpg
  width: number;  // px của bản chuẩn hóa, ≤ 2048
  height: number;
}

interface RoutePrice {
  vehicleType: VehicleType;
  vnd: number;    // số nguyên 1.000–100.000.000
}
```

### Tuyến công khai: `apps/api/src/main/java/com/tungph7/learnpostgres/feature/route/controller/PublicRouteController.java`, `apps/web/src/lib/routes/route-schema.ts`

`GET /api/v1/routes?locale={locale}` (Story 11), không cần token:

```ts
interface PlaceRef {
  id: string;
  name: string;      // ở ngôn ngữ của request
  nameEn: string;    // tên tiếng Anh, cho dòng tóm tắt của tin nhắn (AC2)
  isAirport: boolean;
}

interface LocalizedSlug { locale: Locale; slug: string }

interface RouteSummary {
  id: string;
  slug: string;                  // slug đang dùng ở ngôn ngữ của request
  name: string;                  // tên tuyến (H1); chữ của link chiều ngược lại
  origin: PlaceRef;
  destination: PlaceRef;
  distanceKm: number;
  durationMinutes: number;
  prices: RoutePrice[];          // ≥ 1, theo position của vehicle_types
  coverImage: ImageRef | null;
  alternates: LocalizedSlug[];   // mọi bản Đã đăng, kể cả bản của request, theo position của locales
}

interface RouteListResponse {
  locale: Locale;
  vndPerUsd: number | null;      // null: chỉ hiện VND (AC25)
  localesWithRoutes: Locale[];   // ngôn ngữ có ít nhất một tuyến hiện: hreflang của danh sách (AC14), sitemap (AC29)
  routes: RouteSummary[];        // tuyến hiện ở ngôn ngữ này, theo thứ tự của admin
}
```

`GET /api/v1/routes/{slug}?locale={locale}` (Story 12), không cần token. `slug` là slug đang dùng hay một slug cũ của ngôn ngữ đó:

```ts
interface RouteStop {
  id: string;                    // id của địa điểm
  name: string;
  description: string | null;
  image: ImageRef | null;
}

interface AirportPickup {
  whereDriverWaits: string;
  howLongWeWait: string;
  ifFlightIsLate: string;
}

interface RouteDetail extends RouteSummary {
  seoTitle: string;
  seoDescription: string;
  intro: string | null;          // chữ thuần, dòng trống tách đoạn
  included: string[];
  excluded: string[];
  stops: RouteStop[];            // theo thứ tự đi
  airportPickup: AirportPickup | null; // khi điểm đi là sân bay và có đủ 3 mục ở ngôn ngữ này
}

interface RouteDetailResponse {
  locale: Locale;
  vndPerUsd: number | null;
  route: RouteDetail;            // route.slug khác slug của URL: slug cũ, web trả 308
}
```

| Mã | `code` | Khi nào |
|---|---|---|
| 400 | `VALIDATION_FAILED` | `locale` không có trong `app.locales`; slug sai định dạng hay quá 100 ký tự |
| 404 | `RESOURCE_NOT_FOUND` | không có slug đó, tuyến Ẩn, bản dịch Nháp, hay tuyến không có giá nào |

### Ảnh: `apps/api/src/main/java/com/tungph7/learnpostgres/feature/media/controller/ImageController.java`, `apps/web/src/app/media/[file]/route.ts`, `apps/admin/src/features/images/api/images.ts`

`POST /api/v1/admin/images` (Task 7), quyền `image:upload`, `multipart/form-data` với một phần `file`:

```ts
interface UploadedImage extends ImageRef {
  id: string;       // gửi lại trong coverImageId hay imageId khi lưu
}
// 201 UploadedImage
```

| Mã | `code` | Khi nào |
|---|---|---|
| 400 | `IMAGE_TYPE_UNSUPPORTED` | các byte đầu không phải JPEG hay PNG, kể cả mọi WebP; JPEG có SOF khác SOF0, SOF1, SOF2, hơn 64 scan, hay hơn 64 marker segment trước SOS đầu tiên hay từ SOS đầu tiên tới EOI; JPEG có profile ICC với tag kiểu `mpet`, hay tag `D2B0`–`D2B3`, `B2D0`–`B2D3`; PNG có hơn 64 chunk trước IDAT đầu tiên, kể cả IHDR (mục "Ảnh", phần Chuẩn hóa) |
| 400 | `IMAGE_DIMENSIONS_TOO_LARGE` | trên 50 megapixel hay cạnh dài trên 10.000 px; JPEG progressive hay tuần tự nhiều scan có bộ đệm hệ số trên 64 MB |
| 400 | `IMAGE_UNREADABLE` | không giải mã được; không đọc được cấu trúc tới SOF của JPEG; giải mã quá 10 giây |
| 413 | `IMAGE_TOO_LARGE` | file trên 10 MB (`spring.servlet.multipart.max-file-size: 10MB`, `max-request-size: 11MB`, `server.tomcat.max-swallow-size: 12MB` để client nhận được 413). Caddy của admin chặn trên 11 MB, cũng bằng 413 |
| 401, 403 | có sẵn | thiếu token, thiếu quyền |
| 503 | `IMAGE_STORAGE_UNAVAILABLE` | S3 lỗi, hay chờ quá 30 giây để tới lượt xử lý; không gì được lưu |

Chữ của admin (NFR13; bạn chọn ngày 2026-12-15):

| `code` | Chữ ở ô ảnh |
|---|---|
| `IMAGE_TYPE_UNSUPPORTED` | Định dạng ảnh không hỗ trợ. Chỉ nhận JPEG và PNG. Hãy lưu lại ảnh dạng JPEG rồi tải lên. |
| `IMAGE_DIMENSIONS_TOO_LARGE` | Ảnh quá lớn. Hãy thu nhỏ ảnh còn cạnh dài khoảng 3.000 px rồi tải lên. |
| `IMAGE_UNREADABLE` | Không đọc được ảnh, file có thể bị hỏng. Hãy mở ảnh và lưu lại dạng JPEG rồi tải lên. |

- Dòng hướng dẫn, luôn hiện dưới ô chọn ảnh: "JPEG hoặc PNG, tối đa 10 MB. Nên dùng ảnh có cạnh dài khoảng 3.000 px; hệ thống tự thu nhỏ về 2.048 px."
- Chữ lỗi không ghi con số như "tối đa 50 MP": một mã gồm nhiều giới hạn, và JPEG progressive có thể bị từ chối dưới 50 MP.
- Đây là chữ tiếng Việt; chữ tiếng Anh của admin dịch cùng nghĩa.

`GET /api/v1/media/{key}.jpg` (Task 7), không cần token. 200 `image/jpeg` với `Cache-Control: public, max-age=31536000, immutable`, `X-Content-Type-Options: nosniff`, `Content-Length`. 404 khi key sai định dạng hay không có. Đường dẫn có `..`, `%2F` hay `%2E`, như `/api/v1/media/../x.jpg` hay `/api/v1/media/..%2Fx.jpg`, bị Spring Security chặn với 400 trước khi tới controller, và nơi lưu ảnh không được gọi. Key sai định dạng mà tới được controller vẫn trả 404.

`GET /media/{key}.jpg` của web (Task 10): cùng body và header; 404 với `Cache-Control: public, max-age=60`; 502 với `no-store` khi api lỗi.

### Địa điểm của admin: `apps/api/src/main/java/com/tungph7/learnpostgres/feature/place/controller/AdminPlaceController.java`, `apps/admin/src/features/places/api/places.ts`

Quyền `place:manage` (Story 23, Story 25):

```ts
interface AirportPickupInput {
  whereDriverWaits: string;      // mỗi mục 1–1.000
  howLongWeWait: string;
  ifFlightIsLate: string;
}

interface PlaceTranslationInput {
  name: string;                  // 1–100, bắt buộc ở cả 6
  description: string | null;    // ≤ 300
  airportPickup: AirportPickupInput | null; // đủ 3 mục hay null; api lưu null khi isAirport là false
}

interface PlaceInput {
  isAirport: boolean;
  imageId: string | null;        // ảnh vừa tải lên, hay ảnh đang gắn của chính địa điểm này
  translations: Localized<PlaceTranslationInput>;
}

interface UpdatePlaceInput extends PlaceInput { version: number }

interface RouteRef { id: string; origin: Localized<string>; destination: Localized<string> }

interface AdminPlace {
  id: string;
  isAirport: boolean;
  image: (ImageRef & { id: string }) | null;
  translations: Localized<PlaceTranslationInput>;
  usedByRoutes: RouteRef[];      // tuyến có nó là điểm đi, điểm đến hay điểm dừng (ADM-ROUT04.18)
  version: number;
  updatedAt: string;             // ISO 8601
}

interface AdminPlaceListItem {
  id: string;
  names: Localized<string>;      // admin hiện tên ở ngôn ngữ giao diện, xếp A đến Z
  isAirport: boolean;
  routeCount: number;
}
```

| Endpoint | Thành công | Lỗi riêng |
|---|---|---|
| `GET /api/v1/admin/places` | 200 `{ places: AdminPlaceListItem[] }`, không phân trang (vài chục địa điểm) | |
| `GET /api/v1/admin/places/{placeId}` | 200 `AdminPlace` | 404 `RESOURCE_NOT_FOUND` |
| `POST /api/v1/admin/places` | 201 `AdminPlace`, header `Location` | 400 `VALIDATION_FAILED` |
| `PUT /api/v1/admin/places/{placeId}` | 200 `AdminPlace` | 400; 404; 409 `OPTIMISTIC_LOCK_CONFLICT` |
| `DELETE /api/v1/admin/places/{placeId}` | 204; ảnh của nó thôi dùng | 404; 409 `PLACE_IN_USE` với `routes: RouteRef[]` (AC37) |

### Tuyến của admin: `apps/api/src/main/java/com/tungph7/learnpostgres/feature/route/controller/AdminRouteController.java`, `apps/admin/src/features/routes/api/routes.ts`

Quyền `route:manage` (Story 26, Story 27, Story 28):

```ts
interface RouteTranslationInput {
  status: 'DRAFT' | 'PUBLISHED';
  slug: string | null;           // ≤ 100, ^[a-z0-9]+(-[a-z0-9]+)*$; bắt buộc khi PUBLISHED
  name: string | null;           // ≤ 120; bắt buộc khi PUBLISHED
  seoTitle: string | null;       // ≤ 120; bắt buộc khi PUBLISHED
  seoDescription: string | null; // ≤ 320; bắt buộc khi PUBLISHED
  intro: string | null;          // ≤ 5.000
  included: string[];            // ≤ 30 dòng, mỗi dòng 1–200
  excluded: string[];            // như included
}

interface RouteInput {
  originPlaceId: string;
  destinationPlaceId: string;    // khác originPlaceId
  distanceKm: number;            // số nguyên 1–2.000
  durationMinutes: number;       // số nguyên 1–2.880
  prices: RoutePrice[];          // mỗi loại xe tối đa một lần; ≥ 1 khi isVisible
  isVisible: boolean;            // form của tuyến mới mặc định false
  coverImageId: string | null;   // ảnh vừa tải lên, hay ảnh bìa đang gắn của chính tuyến này
  stopPlaceIds: string[];        // ≤ 20, theo thứ tự đi
  translations: Localized<RouteTranslationInput>;
}

interface UpdateRouteInput extends RouteInput { version: number }

interface AdminRoute extends Omit<RouteInput, 'coverImageId' | 'translations'> {
  id: string;
  position: number;
  coverImage: (ImageRef & { id: string }) | null;
  translations: Localized<RouteTranslationInput & { publishedAt: string | null }>;
  version: number;
  updatedAt: string;
}

interface AdminRouteListItem {
  id: string;
  position: number;
  origin: Localized<string>;
  destination: Localized<string>;
  prices: RoutePrice[];
  isVisible: boolean;
  publishedLocales: Locale[];
  coverImage: ImageRef | null;
}
```

| Endpoint | Thành công | Lỗi riêng |
|---|---|---|
| `GET /api/v1/admin/routes` | 200 `{ routes: AdminRouteListItem[] }` theo `position` | |
| `GET /api/v1/admin/routes/{routeId}` | 200 `AdminRoute` | 404 |
| `POST /api/v1/admin/routes` | 201 `AdminRoute`, `position` cuối danh sách, header `Location` | 400; 409 `ROUTE_SLUG_TAKEN` |
| `PUT /api/v1/admin/routes/{routeId}` | 200 `AdminRoute` | 400; 404; 409 `ROUTE_SLUG_TAKEN`; 409 `OPTIMISTIC_LOCK_CONFLICT` |
| `PUT /api/v1/admin/route-order` | 204 | body `{ routeIds: string[] }`, đủ mọi tuyến, mỗi tuyến một lần; 409 `ROUTE_ORDER_STALE` khi tập tuyến khác tập trong DB, như khi một tuyến vừa được thêm ở tab khác |

- `ROUTE_SLUG_TAKEN` có `locale` và `slug`, khi slug trùng slug đang dùng của tuyến khác ở cùng ngôn ngữ. Lần lưu đua nhau vẫn bị `UNIQUE (locale, slug)` chặn, và api trả cùng mã.
- `VALIDATION_FAILED` trả mọi lỗi của AC41 cùng lúc, mỗi lỗi một `field`. Id ảnh không hợp lệ hay đã bị dọn là lỗi của `coverImageId`. Admin hiện chữ của chính nó theo `field`, không hiện `message` của api.

### Tỷ giá: `apps/api/src/main/java/com/tungph7/learnpostgres/feature/exchangerate/controller/ExchangeRateController.java`, `apps/admin/src/features/exchange-rate/api/exchange-rate.ts`

Quyền `exchange-rate:manage` (Story 22):

```ts
interface ExchangeRate {
  vndPerUsd: number | null;      // số nguyên 10.000–100.000, hay null
  version: number;
  updatedAt: string;
}
// GET /api/v1/admin/exchange-rate → 200 ExchangeRate
// PUT /api/v1/admin/exchange-rate, body { vndPerUsd: number | null; version: number } → 200 ExchangeRate
```

Lỗi: 400 `VALIDATION_FAILED` (field `vndPerUsd`), 409 `OPTIMISTIC_LOCK_CONFLICT`. Web đọc tỷ giá qua `vndPerUsd` của API công khai, không qua endpoint này.

### Webhook làm mới của web: `apps/web/src/lib/site-settings/revalidation.ts`, `apps/api/src/main/java/com/tungph7/learnpostgres/infrastructure/web/RevalidationTag.java`

Danh sách cho phép thêm `routes` (Task 6 ở web, Story 11 ở api). Request, secret và mã lỗi không đổi so với PCAR-8.

## Task List

Thứ tự build từ trên xuống. "Task n" và "Story n" là số của plan; ba thêm key Jira trước mỗi dòng khi tạo item. Mỗi item ghi AC, mã màn hình và khối nó nhận, và các file chính (không tính test).

`runs.agents_per_role` của `project.yaml` là be-dev 4, fe-dev 4, devops 3, nên các item cùng role không phụ thuộc nhau build cùng lúc, mỗi item một lane. Dưới mỗi phase ghi item nào chờ item nào. Lý do thường là cùng sửa một file, như `layout.tsx`, `[slug]/page.tsx`, `pom.xml` hay `SecurityConfig`.

Bốn item sau đổi giao diện hay thêm API công khai mà vẫn là Task, không là Story (bạn đồng ý ngày 2026-12-12, Q1):
- Task 1 và Task 2 thêm token và class CSS dùng chung của design system. Kit đòi chúng đứng trước mọi Story có màn hình của app đó.
- Task 7 (`POST /api/v1/admin/images`, `GET /api/v1/media/{key}.jpg`) và Task 10 (`/media/{key}.jpg` trên host của web) thêm API ảnh công khai, nhưng không có màn hình riêng. AC của ảnh (AC13, AC16, AC19, AC35, AC41) chỉ kiểm được ở các Story có màn hình dùng ảnh. Mỗi Task vẫn có test của riêng nó, theo AC44 và NFR9, NFR13, NFR14.

### Phase 1: Nền

- [ ] PCAR-53 Task 1: Design system của web · fe-dev · level standard
  - Design System của `design.md`, app web, các mục "mới":
    - `src/styles/tokens.css`: `glass-liquid`, `liquid-sheen`, `rim`, `blur-liquid`, `liquid-depth`, `photo-shade`, `card-title`, `stepper-btn`, `contactbar-h`, ở 4 tổ hợp `data-mode`, `data-holiday`;
    - `src/styles/components.css`: `ld-glass-liquid`, `ld-search`, `ld-stepper`;
    - `src/styles/routes.css`: `ld-route-card`, `ld-price-card`, `ld-checklist`, `ld-steps`, `ld-timeline`, `ld-sheet`, `ld-cta`, `ld-contactbar`, `ld-eyebrow` (mục "CSS của web"); Story 11 import nó;
    - `src/components/icon.tsx`: 16 icon.
  - Cập nhật `docs/design-system/web.md`. `design-system.test.ts` kiểm tương phản ở 4 tổ hợp, cả chữ trắng trên `photo-shade` phủ ảnh trắng (NFR24), và ngân sách CSS của NFR4 PCAR-8.
- [ ] PCAR-54 Task 2: Design system của admin · fe-dev · level standard
  - Design System của `design.md`, app admin, các mục "mới":
    - `src/styles/components.css`: `.tabs`, `.textarea`, `.select`, `.field__suffix`, `.field__counter`, `.upload`, `.rows`, `.btn--danger`, `.dialog`, `.skeleton`, `.alert-summary`;
    - `src/components/icon/icon.tsx`: 10 icon;
    - `src/components/form/language-tabs.tsx`: mẫu Tabs của ARIA với mũi tên, Home, End, dấu trạng thái;
    - `src/components/feedback/confirm-dialog.tsx`: `<dialog>` gốc, giữ focus, Esc đóng.
  - Cập nhật `docs/design-system/admin.md`.
- [ ] PCAR-55 Task 3: Lược đồ của Epic: địa điểm, tuyến, giá, ảnh, tỷ giá và quyền · be-dev · level heavy: migration chạy trên DB của Production, gán 4 quyền mới cho ADMIN, và CHECK cùng khóa ngoại là lớp chặn thứ hai của AC37, AC41, AC45
  - NFR15, NFR16, mục Database Changes: `V22__create_places_routes_images_and_exchange_rate.sql`.
  - Test: migration chạy trên DB trống và trên DB ở V21; mỗi CHECK từ chối giá trị sai; khóa ngoại `RESTRICT` chặn xóa địa điểm đang dùng; `UNIQUE (locale, slug)`; `app.locales` có 6 dòng theo thứ tự của `i18n.ts` của web.
- [ ] PCAR-56 Task 4: Nơi lưu ảnh: AWS S3 và thư mục ở máy · be-dev · level heavy: giữ khóa AWS và ghi vào bucket của Production · effort xhigh: một sai sót làm lộ khóa AWS vào log, hay để api ghi vào bucket của môi trường khác
  - NFR19, ADR-0008, mục "Ảnh" và Environment Variables. `infrastructure/media/MediaStorage.java`, `S3MediaStorage.java`, `LocalMediaStorage.java`, `MediaStorageProperties.java` (kiểm lúc khởi động, che secret), `MediaStorageConfig.java`; `pom.xml` (BOM và `s3` của AWS SDK, bỏ `netty-nio-client`); `application.yml` (`app.media.*`, log của SDK ở WARN); `.env.example`. Thư viện mới: AWS SDK for Java v2.
  - Test:
    - `S3MediaStorage` với S3Mock (image mới, chỉ trong test): put, get, delete, list theo tiền tố;
    - `LocalMediaStorage` từ chối key sai định dạng;
    - profile `staging` và `prod` không khởi động khi thiếu biến hay chọn `local`;
    - log và `toString` không có secret.
- [ ] PCAR-57 Task 5: Chuẩn hóa ảnh tải lên · be-dev · level heavy: api giải mã file lạ ngay trên server · effort xhigh: sai một bước là ảnh 50 MP làm api hết bộ nhớ, file giả dạng ảnh đi qua, hay ảnh còn vị trí GPS của người chụp
  - NFR7, NFR13; mục "Ảnh", phần Chuẩn hóa. `feature/media/service/ImageNormalizer.java`, `ImageFormat.java` (các byte đầu), `JpegStructure.java` (cấu trúc của JPEG), `DecodeDeadline.java` (hạn giờ), `NormalizedImage.java`; `pom.xml` (`imageio-jpeg` của TwelveMonkeys). Thư viện mới: TwelveMonkeys ImageIO.
  - api không nhận WebP (bạn chọn ngày 2026-12-15, vòng 3 của PR #63). Gỡ mọi phần chỉ dành cho WebP: đọc cấu trúc của WebP (`WebpStructure`), dependency `imageio-webp`, file thử WebP ở `src/test/resources/media/webp/`, các ca WebP của test bộ nhớ, và phần làm nóng reader WebP của `MemoryProbe`.
  - Test với ảnh mẫu tự tạo bằng code, không dùng ảnh của ai:
    - đọc JPEG và PNG; xoay theo EXIF; CMYK; PNG trong suốt;
    - header nói 60 MP thì bị từ chối trước khi giải mã;
    - file văn bản đổi đuôi `.jpg` bị từ chối;
    - ảnh ra không còn EXIF, GPS hay XMP;
    - WebP (bước 1): WebP lossy, lossless, có alpha và động, cùng các file WebP của security ở vòng 1 và vòng 2 (VP8L nêu 65.535 nhóm, `ALPH` compression 1, chunk con vắt qua cuối `ANMF`, hàng nghìn chunk `ALPH`, chunk `VP8 ` lớn hơn canvas), đều ra `IMAGE_TYPE_UNSUPPORTED` mà không reader nào được gọi. Các file này dựng bằng code: bước 1 chỉ đọc các byte đầu;
    - JPEG (bước 2):
      - header SOF3 10.000 × 5.000, và một SOFn khác, ra `IMAGE_TYPE_UNSUPPORTED`;
      - 65 SOS bị từ chối, 64 SOS qua bước kiểm; SOS trong thumbnail của APP1 hay sau EOI không được đếm;
      - 65 segment trước SOS đầu tiên bị từ chối, 64 qua bước kiểm; 65 segment từ SOS đầu tiên tới EOI bị từ chối, 64 qua. Gồm các file của security vòng 2: SOI, 12.000 DHT rỗng (`FF C4 00 02`), rồi một JPEG xám 8 × 8 (48 KB); và một file nhiều COM rỗng (`FF FE 00 02`). Cả hai ra `IMAGE_TYPE_UNSUPPORTED` mà không reader nào được gọi;
      - SOF2, và SOF0 nhiều scan, có bộ đệm hệ số trên 64 MB ra `IMAGE_DIMENSIONS_TOO_LARGE`; SOF0 một scan 10.000 × 5.000 thì qua;
    - hạn giờ: với hạn rất nhỏ, giải mã dừng thật, api trả `IMAGE_UNREADABLE`, và chỗ của semaphore được trả;
    - PNG có `iCCP` hỏng, như số tag đặt về 0 hay lớp DeviceLink, không ra 500;
  - `ImageNormalizerMemoryTest`: mỗi ca chạy trong JVM con có `-Xms` bằng `-Xmx`, `-XX:+AlwaysPreTouch -XX:+UseG1GC`, và đo cả bộ nhớ của process (NFR7).
    - Lần 1, heap 150 MB: ảnh ra đúng cỡ. Heap đã nằm sẵn trong bộ nhớ trước lần chuẩn hóa, nên phần tăng của `VmHWM` so với `VmRSS` ngay trước lần đó, đọc ở `/proc/self/status`, là bộ nhớ ngoài heap N của lần chuẩn hóa.
    - Lần 2, khi đo được N: chuẩn hóa lại cùng file trong một JVM con có heap 150 MB trừ N. Ca đạt khi cả hai lần không hết heap và ra ảnh đúng cỡ: heap mà ảnh cần cộng bộ nhớ ngoài heap không quá 150 MB. Test không dùng "heap đã dùng" của JVM, vì nó gồm cả rác chưa dọn.
    - Phần đo process chạy trên CI Linux. Ở máy không có `/proc`, như Windows, chỉ lần 1 chạy.
    - Hạn 180 giây của mỗi JVM con có tác dụng thật: output của JVM con ghi ra file, test chờ JVM con với hạn đó, rồi mới đọc file. Quá hạn thì test dừng hẳn JVM con và fail, không để build treo (Low của reviewer vòng 2).
    - Các ca: JPEG baseline và PNG 10.000 × 5.000; JPEG progressive 4:4:4 và CMYK ở cỡ lớn nhất vừa 64 MB bộ đệm hệ số; JPEG, PNG trong suốt, PNG RGB 16 bit và PNG RGBA 16 bit 4.095 × 4.095.
- [ ] PCAR-97 Task 30: Ảnh tải lên: tối đa 64 chunk trước IDAT của PNG, bỏ qua metadata của PNG và từ chối profile ICC có mpet · be-dev · level heavy: api giải mã file lạ ngay trên server, như Task 5 · effort xhigh: Task đọc bảng tag ICC và cấu trúc chunk từ byte do người khác viết; sai một bước thì một file vài KB lại giữ CPU nhiều phút, hay làm api thoát
  - Thêm sau cổng ②: bạn duyệt trực tiếp ngày 2026-12-15 (comment 11030 trên PCAR-52, 11038 trên PCAR-97), và chọn cách (b) cho chunk sau IDAT ngày 2026-12-16 trên PR #65. Task sửa hai finding High của security vòng 3 trên PR #63 (`ecdf16f7`, `df7cffe6`), mà bạn chấp nhận tới 2027-01-15. Nó phải merge trước Task 7, trước khi `POST /api/v1/admin/images` mở.
  - NFR7, NFR13; mục "Ảnh", phần Chuẩn hóa, bước 2, 4 và 5. `feature/media/service/PngStructure.java` (chunk trước IDAT), `IccProfiles.java` (bảng tag ICC), `JpegStructure.java` (profile ICC của các segment APP2), `ImageNormalizer.java` (`ignoreMetadata`, phần file tới hết dãy IDAT, profile của `iCCP`).
  - Test với file tự tạo bằng code, không dùng ảnh của ai:
    - PNG RGB 8 × 8 có đúng 64 chunk trước IDAT, kể cả IHDR, qua bước kiểm và ra ảnh đúng. Cùng file với 65 chunk, và file 10 MB của security gồm khoảng 740.000 chunk tEXt rỗng trước IDAT: `IMAGE_TYPE_UNSUPPORTED`, không reader nào được gọi, không lấy chỗ của semaphore;
    - PNG RGB 8 × 8 có 3.000 zTXt, cùng file với iTXt nén, và PNG bảng màu có 3.000 zTXt: bị bước 2 từ chối. Gọi thẳng bước 3 tới 6, trong JVM con heap 150 MB, cả ba ra ảnh đúng nhờ `ignoreMetadata`;
    - PNG bảng màu 10,4 MB có khoảng 740.000 chunk chữ sau IDAT: ra ảnh đúng trong JVM con heap 150 MB, và không còn cần 80–96 MB heap như ở head `ce35026`;
    - PNG RGB, RGBA, xám, và bảng màu có trong suốt, ra ảnh như trước; EXIF Orientation và profile `iCCP` vẫn được đọc từ file gốc;
    - PNG 64 × 64 có profile với `D2B0` 32.000 phần tử `matf`: ra ảnh, giữ màu như không có profile, trong hạn 10 giây của test. JPEG 64 × 64 có profile đó trong APP2, kể cả khi các segment không theo thứ tự số: `IMAGE_TYPE_UNSUPPORTED`, không reader nào được gọi, không lấy chỗ của semaphore;
    - profile ICC thường vẫn được dùng như trước: sRGB và Display P3 của PNG, CMYK của JPEG trong nhiều segment APP2.
- [ ] PCAR-58 Task 6: Lớp dữ liệu tuyến của web · fe-dev · level standard
  - AC22 (unit), AC24, AC25 (hàm tiền), NFR1, NFR3, NFR22; mục "Dữ liệu tuyến trên web", API Contract "Tuyến công khai":
    - `src/lib/routes/route-schema.ts`;
    - `src/lib/routes/get-route-list.ts`, `src/lib/routes/get-route.ts`;
    - `src/lib/routes/money.ts`: USD, VND, thời gian theo ngôn ngữ;
    - `src/lib/site-settings/revalidation.ts`: thêm `routes` vào danh sách cho phép.
  - Viết theo hợp đồng, với fetch giả trong test; không cần api.

Task 1, Task 2 và Task 6 build cùng lúc, ba lane fe-dev. Task 3 và Task 4 build cùng lúc, hai lane be-dev. Task 5 chờ Task 4, vì cả hai sửa `pom.xml`. Task 30 chờ Task 5, vì nó sửa `ImageNormalizer.java` và `JpegStructure.java` của Task 5.

### Checkpoint: Nền

- [ ] `lint`, `typecheck`, `test:coverage`, `build` xanh ở cả ba app.
- [ ] V22 chạy trên Development.
- [ ] Webhook của web trên Development nhận tag `routes`.
- [ ] Bạn đã tạo bucket, IAM user và khóa của Development theo mục "AWS S3: các bước bạn làm", và khai biến ở `deploy.yaml` và file secrets của Development.

### Phase 2: Ảnh và dữ liệu thử

- [ ] PCAR-59 Task 7: API tải ảnh lên và đọc ảnh · be-dev · level heavy: một endpoint ghi nhận file từ ngoài, một endpoint đọc công khai không cần token · effort xhigh: matcher sai thì ai cũng tải file lên bucket được; kiểm key sai thì đọc được object ngoài `images/`
  - AC44 (mọi method của `/api/v1/admin/images` và path dưới nó), NFR9, NFR13; API Contract "Ảnh": `feature/media/controller/ImageController.java`, `feature/media/service/ImageService.java` (chuẩn hóa, đưa lên nơi lưu, ghi dòng chưa gắn), `feature/media/repository/ImageRepository.java`, `SecurityConfig` (matcher `image:upload` cho mọi method của `/api/v1/admin/images`, `/api/v1/admin/images/**`; `GET /api/v1/media/**` mở), `ErrorCode` (các mã `IMAGE_*`); `application.yml` (multipart, `max-swallow-size`).
- [ ] PCAR-60 Task 8: Dọn ảnh · be-dev · level heavy: xóa object trên bucket của Production · effort xhigh: một truy vấn sai xóa ảnh đang hiện trên web, và versioning chỉ giữ phiên bản cũ 30 ngày
  - NFR17, NFR20; mục "Ảnh", phần Dọn. `feature/media/service/ImageCleanupJob.java`, `ImageRepository` (truy vấn ảnh chưa gắn quá 24 giờ, thôi dùng quá 30 ngày), `MediaStorage` (`list`), `application.yml` (lịch chạy).
  - Test: ảnh đang dùng không bao giờ bị xóa, kể cả khi `retired_at` bị đặt nhầm (khóa ngoại chặn); ảnh chưa gắn 23 giờ còn, 25 giờ mất; object không có dòng chỉ bị xóa với S3.
- [ ] PCAR-61 Task 9: Dữ liệu thử của Development · be-dev · level standard
  - AC46, NFR21; mục Database Changes, phần Seed. `db/seed/dev/R__seed_dev_routes.sql`, `db/seed/dev/images/*.jpg` (ảnh thử tự tạo, dải màu có chữ "Ảnh thử"), `feature/media/seed/DevSeedImages.java`.
  - Tên tuyến, title và meta description theo bảng "Ví dụ" của USR-ROUT02 trong mục SEO; chữ của các ngôn ngữ khác dịch bằng AI.
- [ ] PCAR-62 Task 10: Ảnh trên web: đường dẫn `/media` và `next/image` · fe-dev · level heavy: một endpoint trên host công khai gọi api nội bộ · effort xhigh: kiểm tên file lỏng tay thì host công khai đọc được đường dẫn khác của api, hay `next/image` tối ưu ảnh của host lạ · seo: USR-ROUT02
  - NFR5, NFR14; API Contract "Ảnh"; mục "Ảnh", phần Đọc ảnh và `next/image`:
    - `src/app/media/[file]/route.ts`;
    - `src/lib/media/media-url.ts`: key → đường dẫn và URL tuyệt đối;
    - `src/components/media-image.tsx`;
    - `next.config.ts`: `localPatterns`, `remotePatterns: []`, `formats`, `minimumCacheTTL`.
  - Kiểm:
    - build image Docker của web ở máy, rồi `/_next/image?url=/media/<key>.jpg&w=640&q=75` trả `image/webp`, nghĩa là image có sharp;
    - `/media/../x.jpg`, key hoa, key 31 ký tự, có query: đều 404 mà không gọi api;
    - `/media/<key>.jpg` không có `X-Robots-Tag: noindex` khi cờ lập chỉ mục bật.

Task 7 và Task 9 build cùng lúc, hai lane be-dev, sau Task 3, Task 4 và Task 5. Task 7 chờ cả Task 30. Task 8 chờ Task 7. Task 10 chờ Task 7 và Task 9, để E2E của nó đọc ảnh thử qua api.

### Checkpoint: Ảnh và dữ liệu thử

- [ ] Trên Development, có đủ dữ liệu thử của AC46.
- [ ] Ảnh thử nằm trong bucket Development, và mở được ở `/media/<key>.jpg` của web.
- [ ] Một ảnh 10 MB chụp bằng điện thoại tải lên qua `POST /api/v1/admin/images` xong trong ≤ 5 giây (NFR7), và bản lưu không còn EXIF.
- [ ] Log của api trên Development không có khóa hay header ký request.

### Phase 3: Danh sách và trang tuyến trên web

- [ ] PCAR-63 Story 11: Danh sách tuyến (Sub-task BE PCAR-64, FE PCAR-65) · be-dev, fe-dev (Sub-task) · level standard · seo: USR-ROUT01
  - AC13, AC14 (trang 200, câu báo, nút liên hệ), AC22 (danh sách), AC24, AC25 (thẻ); USR-ROUT01.1–USR-ROUT01.13. API Contract "Tuyến công khai", `GET /api/v1/routes`.
  - BE:
    - `feature/route/controller/PublicRouteController.java`;
    - `feature/route/repository/PublicRouteQueryRepository.java` (JDBC);
    - `feature/route/dto/PublicRouteListResponse.java`;
    - `infrastructure/web/RevalidationTag.java`, `WebRevalidationClient.java`: tag `routes`, request riêng lúc khởi động.
  - FE:
    - `src/app/[locale]/routes/layout.tsx` (import `routes.css`), `src/app/[locale]/routes/page.tsx`;
    - `src/features/routes/components/route-card.tsx`: cấp tiêu đề qua tham số, H2 ở đây;
    - `src/features/routes/components/route-list.tsx`: lưới, trạng thái chưa có tuyến;
    - `src/features/routes/components/cta-band.tsx`: dải kêu gọi, nhận `lead_location`;
    - `src/lib/analytics/lead.ts`: `routes_empty`, `routes_cta`.
- [ ] PCAR-66 Story 12: Trang tuyến: đầu trang, giá và câu tóm tắt (Sub-task BE PCAR-67, FE PCAR-68) · be-dev, fe-dev (Sub-task) · level standard · seo: USR-ROUT02
  - AC16, AC17, AC22 (trang tuyến), AC24, AC25 (trang tuyến), AC27; USR-ROUT02.1–USR-ROUT02.12. API Contract `GET /api/v1/routes/{slug}`.
  - BE: `PublicRouteController`, `PublicRouteQueryRepository` (chi tiết, đủ mọi trường của `RouteDetail`, tìm cả slug cũ), `feature/route/dto/PublicRouteDetailResponse.java`.
  - FE:
    - `src/app/[locale]/routes/[slug]/page.tsx`: `notFound()`; 500 khi `null`;
    - `src/features/routes/components/route-hero.tsx`: ảnh bìa `priority`, H1, giá "từ", quãng đường, chip;
    - `src/features/routes/components/route-summary.tsx`: câu tóm tắt, đoạn giới thiệu;
    - `src/features/routes/components/price-cards.tsx`: thẻ giá, nút liên hệ;
    - `lead.ts`: `route_prices`.
- [ ] PCAR-69 Task 13: Trang tuyến vào trang đo của CI · fe-dev · level standard
  - AC32, NFR8; mục "Measuring speed and smoothness":
    - `scripts/perf/stub-api.mjs`;
    - `scripts/perf/make-fixture-images.mjs` và ảnh trong `scripts/perf/fixtures/`;
    - `scripts/perf/lighthouse-config.cjs`, `scripts/perf/smoothness.mjs`: trang đo mới.
  - Kiểm: `perf:lighthouse` và `perf:smoothness` đạt mọi ngưỡng ở `/en`, `/ja` và trang tuyến, mobile và desktop, với ngưỡng LCP riêng của trang tuyến (mục "Measuring speed and smoothness"); ghi `benchmarkIndex` vào PR.
- [ ] PCAR-70 Story 14: Trang tuyến: giá gồm, đón sân bay và điểm dừng · fe-dev · level standard · seo: USR-ROUT02
  - AC18, AC19, AC23 (phần web), AC31 (các khối này); USR-ROUT02.13–USR-ROUT02.16:
    - `src/features/routes/components/checklist.tsx`;
    - `src/features/routes/components/airport-pickup.tsx`;
    - `src/features/routes/components/route-stops.tsx`: xe chạy bằng CSS thuần, đứng yên khi giảm chuyển động (NFR6, NFR23);
    - `[slug]/page.tsx`.
- [ ] PCAR-71 Story 15: Cuối trang tuyến và thanh liên hệ cố định · fe-dev · level standard · seo: USR-ROUT02
  - AC20, AC21; USR-ROUT02.17–USR-ROUT02.19, USR-ROUT02.21:
    - `src/features/routes/components/return-trip-link.tsx`;
    - `src/features/routes/components/more-routes.tsx`: thẻ H3, hàng vuốt ngang;
    - `src/features/routes/components/contact-bar.tsx`: nền đặc, chừa chỗ ở cuối trang;
    - `[slug]/page.tsx`; `lead.ts`: `route_cta`, `route_contact_bar`.
- [ ] PCAR-72 Story 16: SEO của danh sách tuyến và sitemap · fe-dev · level standard · seo: USR-ROUT01
  - AC14 (`noindex`, không trong sitemap và hreflang), AC29; mục SEO, USR-ROUT01:
    - `src/app/[locale]/routes/page.tsx`: `generateMetadata`;
    - `src/lib/seo/structured-data.ts`: `CollectionPage`, BreadcrumbList;
    - `src/lib/seo/alternates.ts`: hreflang theo các ngôn ngữ có trang;
    - `src/lib/seo/metadata.ts`: `noindex` khi danh sách trống;
    - `src/app/sitemap.ts`: danh sách tuyến và trang tuyến với `xhtml:link`, từ `getRouteList` của 6 ngôn ngữ; 500 khi chưa có bản nào.
- [ ] PCAR-73 Story 17: SEO của trang tuyến · fe-dev · level standard · seo: USR-ROUT02
  - AC26, AC27 (`noindex`), AC30 (phần web: slug cũ của seed trả 308), AC31; mục SEO, USR-ROUT02, mục "Kiểm" 3–9:
    - `[slug]/page.tsx`: `generateMetadata`, `permanentRedirect`;
    - `structured-data.ts`: WebPage, BreadcrumbList, ImageObject, Product, Offer;
    - `src/lib/seo/share-image.ts`: ảnh bìa làm `og:image`, ảnh của PCAR-8 khi tuyến chưa có ảnh.
- [ ] PCAR-74 Story 18: Bộ chọn ngôn ngữ trên trang tuyến · fe-dev · level standard · seo: USR-ROUT02
  - AC28; mục "Bộ chọn ngôn ngữ trên trang tuyến": `src/app/[locale]/layout.tsx`, `src/components/language-list.tsx`, `src/components/use-language-switcher.ts`, `site-header.tsx` và `mobile-menu.tsx` (đưa map xuống).

Ở api, BE của Story 11 chờ Task 3, Task 9 và Task 6, vì web phải nhận tag `routes` trước. BE của Story 12 chờ BE của Story 11, vì cùng file.

Ở web:
- FE của Story 11 chờ Task 1, Task 6, Task 10 và BE của Story 11. FE của Story 12 chờ FE của Story 11 và BE của Story 12.
- Sau Story 12, bốn item build cùng lúc: Task 13, Story 14, Story 16, Story 18. Task 13 merge trước Story 14, để từ đó mọi item của trang tuyến đều bị đo.
- Story 15 chờ Story 14; Story 17 chờ Story 15 và Story 16. Lý do: `[slug]/page.tsx` và `structured-data.ts`.

### Checkpoint: Danh sách và trang tuyến

- [ ] E2E của AC13, AC14, AC16–AC29, AC31 và phần web của AC30 pass ở máy.
- [ ] Hai check `project / perf` xanh, với trang tuyến trong các trang đo.
- [ ] Trên Development, với dữ liệu thử:
  - danh sách và trang tuyến hiện ở 6 ngôn ngữ;
  - slug cũ của seed trả 308;
  - `/vi/routes/<slug của tuyến không có bản vi>` trả 404.

### Phase 4: Trang chủ: menu, footer và thanh nhắn tin

- [ ] PCAR-75 Story 19: Mục "Routes" của menu và cột "Popular routes" · fe-dev · level standard · seo: USR-HOME01, USR-ROUT01, USR-ROUT02
  - AC15, AC14 (footer không có cột khi danh sách trống); USR-HOME01.3, USR-HOME01.16, USR-HOME01.30, và cùng các khối đó ở mọi trang:
    - `src/features/site/components/site-header.tsx`;
    - `src/features/site/components/main-nav.tsx`: client, `aria-current` theo `usePathname`;
    - `mobile-menu.tsx`;
    - `site-footer.tsx` và CSS module;
    - `layout.tsx`.
  - Sửa E2E AC2, AC3, AC6 của PCAR-8.
- [ ] PCAR-76 Story 20: Thanh nhắn tin: các ô và nút · fe-dev · level standard · seo: USR-HOME01
  - AC1, AC4, AC7, AC8, AC9, AC10, AC12; USR-HOME01.22–USR-HOME01.29; NFR4, NFR12, NFR23. Mục "Thanh nhắn tin":
    - `src/features/message-bar/components/message-bar.tsx`;
    - `src/features/message-bar/components/message-bar-form.tsx`: nút mở `wa.me/<số>`; tin soạn sẵn ở Story 21;
    - `message-bar.module.css`;
    - `src/features/message-bar/model/pickup-time.ts`;
    - `src/features/site/components/home-hero.tsx`.
  - Sửa E2E AC1 của PCAR-8.
  - Kiểm: JS thêm vào `/en` ≤ 10 KB sau nén (`analyze:output`); `perf:lighthouse` của `/en` và `/ja` đạt trước khi mở PR.
- [ ] PCAR-77 Story 21: Tin nhắn WhatsApp soạn sẵn và sự kiện · fe-dev · level standard · seo: USR-HOME01
  - AC2, AC3, AC5, AC6, AC11, và lại AC12 với tin đầy đủ; NFR12, NFR22:
    - `src/features/message-bar/model/build-message.ts`;
    - `src/features/message-bar/model/match-airport.ts`;
    - `message-bar-form.tsx`;
    - `lead.ts`: `message_bar`;
    - mẫu tin ở 6 file `messages`.

Story 19 chờ Story 18 (cùng `layout.tsx`, header, menu mobile) và Story 11. Story 20 chờ Task 1 và BE của Story 11, và build cùng lúc với Story 19. Story 21 chờ Story 20.

### Checkpoint: Trang chủ

- [ ] E2E của AC1–AC12 và AC15 pass; AC12 trên Chromium, Firefox, WebKit.
- [ ] Hai check `project / perf` xanh với thanh nhắn tin trên `/en` và `/ja`.
- [ ] Trên Development, thanh nhắn tin mở WhatsApp với tin đúng ở 6 ngôn ngữ.
- [ ] Bạn đã duyệt bản ko, zh, ja, fr của mẫu tin.

### Phase 5: Admin

- [ ] PCAR-78 Story 22: Tỷ giá USD trong admin (Sub-task BE PCAR-79, FE PCAR-80) · be-dev, fe-dev (Sub-task) · level heavy: API ghi mới có quyền `exchange-rate:manage` (AC44)
  - AC45, AC44 (tỷ giá), AC38 (mục "Tỷ giá"); ADM-SET02.1–ADM-SET02.9. API Contract "Tỷ giá".
  - BE:
    - `feature/exchangerate/controller/ExchangeRateController.java`;
    - `feature/exchangerate/service/ExchangeRateService.java`: sự kiện `routes` sau commit;
    - `feature/exchangerate/repository/ExchangeRateRepository.java`: JDBC, `UPDATE … WHERE version = ?`;
    - `feature/exchangerate/dto/*`;
    - `SecurityConfig`.
  - FE admin:
    - `src/app/routes/settings/exchange-rate-route.tsx`;
    - `src/features/exchange-rate/api/exchange-rate.ts`;
    - `src/features/exchange-rate/model/usd-preview.ts`: cùng công thức và ví dụ như web;
    - các dòng đăng ký ở `src/app/routes.tsx`, `src/config/paths.ts`, `src/lib/api/endpoints.ts`, `src/components/shell/shell-nav.ts`.
  - E2E qua hai app: `e2e/exchange-rate.spec.ts`.
- [ ] PCAR-81 Story 23: Địa điểm trong admin: danh sách và form (Sub-task BE PCAR-82, FE PCAR-83) · be-dev, fe-dev (Sub-task) · level heavy: API ghi mới có quyền `place:manage`, và gắn, thôi dùng ảnh trong transaction (NFR17) · effort xhigh: gắn ảnh sai thì việc dọn xóa ảnh đang hiện sau 24 giờ
  - AC35 (trừ ô ảnh), AC36, AC23 (đoạn "Đón sân bay" của sân bay), AC44 (địa điểm), AC38 (mục "Địa điểm"); ADM-ROUT03.1–ADM-ROUT03.9, ADM-ROUT04.1–ADM-ROUT04.7, ADM-ROUT04.9–ADM-ROUT04.16. API Contract "Địa điểm của admin", trừ `DELETE`.
  - BE:
    - `feature/place/domain/Place.java`: entity, bản dịch là `@ElementCollection`;
    - `feature/place/controller/AdminPlaceController.java`;
    - `feature/place/service/PlaceService.java`: kiểm, xóa đoạn đón khi không phải sân bay, sự kiện `routes`;
    - `feature/place/dto/*`;
    - `ImageService`: gắn và thôi dùng;
    - `SecurityConfig`.
  - FE admin:
    - `src/app/routes/places/place-list-route.tsx`, `src/app/routes/places/place-edit-route.tsx`;
    - `src/features/places/api/places.ts`;
    - `src/features/places/components/place-form.tsx`: tab 6 ngôn ngữ, nhóm "Đón sân bay", tóm tắt lỗi, báo lưu đè;
    - các dòng đăng ký route, đường dẫn, endpoint và mục sidebar.
  - Sửa E2E AC8, AC10 của PCAR-8. E2E qua hai app: AC36.
- [ ] PCAR-84 Story 24: Ảnh của địa điểm trong admin · fe-dev · level heavy: đổi CSP và giới hạn body ở Caddy của admin (NFR13, NFR14)
  - AC35 (ô ảnh), AC41 (ảnh sai, trên form địa điểm); ADM-ROUT04.8:
    - `src/features/images/api/images.ts`;
    - `src/features/images/components/image-upload.tsx`: chọn, xem trước bằng `URL.createObjectURL`, tải lên ngay, khóa nút Lưu khi đang tải, lỗi;
    - `place-form.tsx`;
    - `apps/admin/Caddyfile`: `request_body max_size 11MB` cho `/api/*`; `img-src` thêm `blob:`.
  - Kiểm image của admin chạy ở máy (`docker build`, `docker run`): console không có lỗi CSP khi xem trước ảnh.
- [ ] PCAR-85 Story 25: Xóa địa điểm (Sub-task BE PCAR-86, FE PCAR-87) · be-dev, fe-dev (Sub-task) · level heavy: xóa dữ liệu có thật
  - AC37, AC44 (`DELETE`); ADM-ROUT04.17, ADM-ROUT04.18.
  - BE: `AdminPlaceController` (`DELETE`); `PlaceService`: 409 `PLACE_IN_USE` với các tuyến, ảnh thôi dùng, lỗi khóa ngoại khi đua cũng thành 409; `ErrorCode`.
  - FE admin: `place-edit-route.tsx` (vùng xóa, thông báo không xóa được), `confirm-dialog.tsx` của Task 2, `places.ts`.
  - E2E qua hai app: đổi tên địa điểm thì web đổi trong 30 giây; xóa địa điểm đang dùng bị từ chối.
- [ ] PCAR-88 Story 26: Danh sách tuyến trong admin và thứ tự (Sub-task BE PCAR-89, FE PCAR-90) · be-dev, fe-dev (Sub-task) · level heavy: API ghi mới có quyền `route:manage` (AC44)
  - AC39, AC38 (mục "Tuyến xe" trên "Địa điểm"), AC44 (`GET` danh sách, `route-order`); ADM-ROUT01.1–ADM-ROUT01.13.
  - BE:
    - `feature/route/controller/AdminRouteController.java`: `GET` danh sách, `PUT route-order`;
    - `feature/route/service/AdminRouteService.java`;
    - `feature/route/repository/AdminRouteQueryRepository.java`: JDBC;
    - `feature/route/dto/*`;
    - `SecurityConfig`.
  - FE admin:
    - `src/app/routes/routes/route-list-route.tsx`;
    - `src/features/routes/api/routes.ts`;
    - `src/features/routes/components/route-list.tsx`: dòng, Lên, Xuống, Lưu thứ tự;
    - các dòng đăng ký route, đường dẫn, endpoint và mục sidebar.
  - E2E qua hai app: AC39.
- [ ] PCAR-91 Story 27: Thêm và sửa tuyến (Sub-task BE PCAR-92, FE PCAR-93) · be-dev, fe-dev (Sub-task) · level heavy: một lần lưu ghi giá, slug và trạng thái của trang đang lập chỉ mục, và gắn, thôi dùng ảnh bìa · effort xhigh: một lần lưu sai làm mất bản dịch ở tab khác, làm trang đang lập chỉ mục trả 404, hay để việc dọn xóa ảnh bìa đang hiện
  - AC40, AC41, AC42, AC43, AC44 (`GET` một tuyến, `POST`, `PUT`); ADM-ROUT02.1–ADM-ROUT02.25.
  - BE:
    - `feature/route/domain/Route.java`: entity, giá, điểm dừng có `@OrderColumn`, bản dịch;
    - `feature/route/domain/RouteTranslation.java`: `@Embeddable`;
    - `AdminRouteController`: `GET` một tuyến, `POST`, `PUT`;
    - `AdminRouteService`: luật của AC41, `ROUTE_SLUG_TAKEN`, `published_at`, gắn ảnh bìa, sự kiện `routes`;
    - `feature/route/dto/*`.
  - FE admin:
    - `src/app/routes/routes/route-edit-route.tsx`;
    - `src/features/routes/components/route-form.tsx`: thông tin chung, giá, công tắc, ảnh bìa qua `image-upload.tsx`, điểm dừng;
    - `src/features/routes/components/route-translation-panel.tsx`: ô của một ngôn ngữ, bộ đếm, chữ "Đổi slug thì URL cũ tự chuyển sang URL mới.";
    - `src/features/routes/model/route-form-schema.ts`: luật của AC41, đọc giá;
    - `routes.ts`: `GET` một tuyến, `POST`, `PUT`, lỗi 400, 409 về từng ô.
  - E2E qua hai app: AC40, AC42, AC43.
- [ ] PCAR-94 Story 28: Đổi slug và chuyển hướng 308 · be-dev · level heavy: URL đã lập chỉ mục · effort xhigh: chuyển hướng sai tạo vòng lặp, trỏ sang tuyến khác, hay làm Google mất trang
  - AC30; NFR18; mục Database Changes, phần Chuyển hướng slug: `AdminRouteService`, `feature/route/repository/RouteSlugRedirectRepository.java`.
  - Test:
    - đổi slug hai lần thì cả hai slug cũ chuyển một bước;
    - đổi về slug cũ thì dòng chuyển hướng đó mất;
    - tuyến khác lấy slug cũ thì slug đang dùng thắng;
    - bản chưa từng đăng đổi slug thì không thêm dòng.
  - E2E qua hai app: `e2e/route-slug.spec.ts` (AC30).

Phase này không chờ Phase 3 và Phase 4 xong: BE bắt đầu ngay khi item nó cần đã merge. FE admin chờ thêm các item web mà E2E qua hai app của nó đọc.

Ở api, BE của Story 22, Story 23 và Story 26 chờ Task 3, rồi build cùng lúc, ba lane be-dev. Item merge sau trong ba item rebase `SecurityConfig` lên item merge trước. BE của Story 23 chờ thêm Task 7, vì nó gắn ảnh. BE của Story 25 chờ BE của Story 23. BE của Story 27 chờ BE của Story 23 và Story 26.

Ở admin:
- FE của Story 22 chờ Task 2, BE của Story 22, Story 11 và Story 12, vì E2E đọc giá USD trên danh sách và trang tuyến.
- FE của Story 23 chờ Task 2, BE của Story 23 và Story 14, vì E2E của AC36 đọc đoạn "Đón sân bay" trên trang tuyến. Story 24 chờ FE của Story 23 và Task 7. FE của Story 25 chờ Story 24.
- FE của Story 26 chờ Task 2, BE của Story 26 và Story 11.
- FE của Story 27 chờ Story 24, FE của Story 26 và BE của Story 27. E2E của AC40 và AC43 đọc danh sách, trang tuyến, thẻ tuyến khác, footer, gợi ý của thanh nhắn tin và sitemap, nên nó chờ thêm Story 15, Story 16, Story 19 và Story 20.
- Story 28 chờ Story 27 (BE và FE, vì E2E đổi slug trên form) và Story 17.

Các item cùng sửa `routes.tsx`, `paths.ts`, `endpoints.ts`, `shell-nav.ts` merge lần lượt.

### Checkpoint: Admin

- [ ] E2E của AC23, AC30, AC35–AC45 pass, kể cả các luồng qua hai app.
- [ ] Trên Development, trong 30 giây, web đổi theo mỗi thay đổi trong admin:
  - thêm một tuyến và đăng bản en;
  - đổi giá, đổi tỷ giá;
  - ẩn tuyến;
  - đổi slug.
- [ ] Trên Development, một ảnh bìa mới thay ảnh cũ: ảnh cũ còn trong bucket, đánh dấu thôi dùng.

### Phase 6: Hoàn tất

- [ ] PCAR-95 Story 29: Ngôn ngữ và accessibility của các trang mới · fe-dev · level standard · seo: USR-HOME01, USR-ROUT01, USR-ROUT02
  - AC33, AC34; NFR24:
    - `apps/web/e2e/routes-accessibility.spec.ts`: axe ở 4 tổ hợp theme cho danh sách, trang tuyến và trang chủ có thanh nhắn tin; không tên khóa thô ở 6 ngôn ngữ; không file font CJK;
    - `apps/admin/e2e/routes-accessibility.spec.ts`: axe ở sáng và tối cho các trang mới của admin;
    - sửa các lỗi mà test tìm ra.

### Checkpoint: Hoàn tất

- [ ] E2E của AC1–AC46 pass; hai check `project / perf` xanh trên PR của Story 29.
- [ ] Bạn đã tạo tài nguyên AWS và khai biến của Staging và Production (mục "AWS S3: các bước bạn làm").
- [ ] Bản chứa Epic sẵn sàng cho release. Nó chỉ qua cổng ⑤ sau khi Epic 3 Done, và lên Production với cờ lập chỉ mục tắt, chưa có tuyến nào.

## New Libraries

- maven software.amazon.awssdk:bom@2.59.11: BOM của AWS SDK for Java v2 (Apache-2.0), ghim bản của mọi module SDK. Bản 2.59.11 phát hành ngày 2026-11-27. Bản mới nhất 2.60.4 mới phát hành được 1 ngày, chưa đủ 14 ngày mà `dep-check` đòi. Cài ở Task 4.
- maven software.amazon.awssdk:s3@2.59.11: client S3 đồng bộ cho nơi lưu ảnh (NFR19, ADR-0008). Bỏ `netty-nio-client` khỏi dependency. Không gói nào có sẵn nói được với S3. Cài ở Task 4.
- maven com.twelvemonkeys.imageio:imageio-jpeg@3.15.3: đọc JPEG CMYK và JPEG có ICC hỏng của điện thoại, mà ImageIO của JDK đọc lỗi (BSD-3-Clause). Java thuần, không thư viện native. Cài ở Task 5.

`imageio-webp` 3.15.3 không còn trong danh sách: api không nhận WebP (NFR13, bạn chọn ngày 2026-12-15). Dòng của nó trong `dependencies.approved` của `project.yaml` không hại gì; gỡ hay giữ là việc của bạn.

Image Docker `adobe/s3mock:5.2.3` (Apache-2.0) chỉ chạy trong integration test của api, qua `GenericContainer` của Testcontainers 2.0.5 có sẵn, nên không có dependency Maven hay npm nào. `dep-check` chỉ kiểm npm và Maven, nên image này không có dòng trong danh sách trên: bạn duyệt nó cùng plan ở cổng ②. Dùng ở Task 4.

## Risks and Mitigations

| Risk | Impact | Mitigation |
|---|---|---|
| Trang tuyến có ảnh bìa là LCP, mà ngưỡng desktop chặt: LCP ≤ 0,5 s, Speed Index ≤ 0,4 s | High | Ảnh bìa `priority` và WebP theo `sizes`; Task 13 đo ngay sau Story 12, trước các khối khác; trung vị của 3 lần chạy bỏ qua lần đầu lạnh. Vẫn đỏ thì Story 12 thu nhỏ `sizes` của ảnh bìa trên desktop; nới ngưỡng là việc bạn quyết. **Đã xử lý:** bạn nới LCP của riêng trang tuyến, mobile 3,5 s và desktop 1 s (PCAR-69, comment 11092; NFR8). Ngày 2026-12-23 (PCAR-136) bạn nới tiếp LCP mobile lên 4 s, giữ 3,5 s làm cảnh báo. Điểm desktop vẫn là 0,99 trên PR #80 ở e9ceb78 (LCP 829–877 ms), nên commit 088b1fe của PR #80 (PCAR-73) thu nhỏ `sizes` của ảnh bìa thành `(min-width: 900px) 80vw, 100vw`: ở 1.350 px trình duyệt tải bản 1.080 px, 87 KB thay cho 221 KB. Điểm desktop là 1 lại, LCP 713–765 ms trên CI. Bạn giữ `sizes` đó và điểm 1 |
| Thanh nhắn tin thêm JS và CSS vào trang chủ, một trang đo; TBT của `/ja` chỉ còn khoảng 75–145 ms trước khi đỏ (plan PCAR-8) | High | Thanh là HTML của server, một client component, ≤ 10 KB JS; CSS của trang tuyến không nạp ở trang chủ; Story 20 và Story 21 chạy `perf:lighthouse` trước khi mở PR |
| Bạn chưa tạo bucket và khóa của Staging hay Production khi bản lên đó | High | api của Staging và Production từ chối khởi động thay vì lưu ảnh vào container; checkpoint Nền và Hoàn tất nhắc; deployer giữ bản cũ khi bản mới không khỏe |
| Khóa AWS lộ qua log, PR hay comment | High | Khóa chỉ ở file secrets; properties che secret; log của SDK ở WARN; IAM user chỉ có quyền trên `images/*` của bucket môi trường mình, không xóa được phiên bản cũ; đổi khóa theo ADR-0008 |
| Ảnh lạ làm api hết bộ nhớ (container 768 MB) hay chiếm CPU lâu (VPS 2 CPU) | High | Mọi giới hạn đọc từ header hay cấu trúc trước khi giải mã (mục "Ảnh", phần Chuẩn hóa): 10 MB, chỉ JPEG và PNG, 50 MP, 10.000 px; JPEG chỉ SOF0–SOF2, tối đa 64 scan, tối đa 64 marker segment trước SOS đầu tiên và 64 sau nó, bộ đệm hệ số tối đa 64 MB, không có profile ICC với tag kiểu `mpet`; PNG tối đa 64 chunk trước IDAT đầu tiên. Reader PNG bỏ qua metadata và chỉ nhận phần file tới hết dãy IDAT; profile `iCCP` có tag kiểu `mpet` không được dùng, nên LCMS không giữ CPU ngoài hạn giờ. Ảnh giải mã tối đa 64 MB; hạn giờ giải mã 10 giây; tối đa 2 ảnh cùng lúc; test đo bộ nhớ của cả process ở Task 5 và Task 30. Một lỗi chưa ai biết của decoder vẫn có thể làm api thoát (`-XX:+ExitOnOutOfMemoryError`). Docker khởi động lại nó (`--restart unless-stopped`), nhưng api mất 130–170 giây để lên lại. Nếu chuyện đó xảy ra, bước sau là giải mã trong một process con có heap và hạn giờ riêng (cách (b) của security trên PR #63) |
| Việc dọn xóa ảnh đang dùng | High | Khóa ngoại `RESTRICT` chặn xóa dòng của ảnh còn được trỏ tới; xóa dòng trước, object sau; versioning giữ phiên bản cũ 30 ngày; Task 8 effort xhigh |
| Web chạy bản cũ (rollback) trong khi api gửi tag `routes` | Medium | api gửi `routes` trong request riêng, nên `brand` và `holiday-theme` vẫn làm mới; lỗi 400 của `routes` được log, và cache tự hết sau 15 phút |
| Tomcat ngắt kết nối với file quá lớn, nên admin không nhận 413 | Medium | `server.tomcat.max-swallow-size: 12MB`; Caddy chặn trên 11 MB; admin kiểm 10 MB trước khi gửi |
| Matcher của API admin mới đặt sau `/api/**`, nên không cần token | High | Matcher từng path, trước `/api/**`; integration test 401, 403 cho mọi method, kể cả `GET`; các Story có API ghi mới ở level heavy |
| Map slug của bộ chọn ngôn ngữ lớn dần theo số tuyến, trên mọi trang | Low | Khoảng 3 KB sau nén với 60 tuyến; quá số đó, chuyển sang context (mục "Bộ chọn ngôn ngữ trên trang tuyến") |
| Lane song song sửa trùng file `messages`, `layout.tsx`, `SecurityConfig` | Medium | Thứ tự dưới mỗi phase; namespace riêng, chèn theo chữ cái |
| `next/image` của web không có sharp trong image Docker | Medium | Task 10 kiểm bằng image build ở máy; sharp 0.35.5 đã có trong lockfile qua Next. Thiếu thì sharp vào New Libraries ở item đó |
| Bản dịch ko, zh, ja, fr của AI sai nghĩa hay sai từ khóa | Medium | Bạn duyệt ở PR; seo đã cho từ khóa của từng ngôn ngữ; người bản ngữ soát zh và ja khi có điều kiện |
| Next 16.4 khác kiến thức sẵn có của agent | Medium | Dev đọc `node_modules/next/dist/docs/` trước khi viết code, như `apps/web/AGENTS.md` |

## Open Questions

Plan không còn câu hỏi mở.

Ngày 2026-12-12 bạn đồng ý đề xuất của Q1: Task 1, Task 2, Task 7 và Task 10 giữ là Task. Quyết định đã ghi ở đầu mục Task List.

Ngày 2026-12-14, trên PR #63 của PCAR-57, bạn chọn cách sửa các finding của security và reviewer về ảnh tải lên. Đã ghi: NFR7 và NFR13 của SPEC; mục "Ảnh", phần Chuẩn hóa; API Contract "Ảnh"; Testing; Task 5; dòng rủi ro về bộ nhớ. Hạn giờ giải mã là 10 giây, con số bạn để sa đặt. sa thêm hai điều để giữ ý của lựa chọn đó:
- JPEG tuần tự nhiều scan cũng tính bộ đệm hệ số như JPEG progressive, vì libjpeg giữ cùng bộ đệm đó cho nó. JPEG baseline một scan vẫn nhận tới 50 MP. Bạn giữ điều này ngày 2026-12-15;
- WebP mà cấu trúc không đọc được tới chunk ảnh bị từ chối với `IMAGE_UNREADABLE`. Điều này không còn từ ngày 2026-12-15, vì api không nhận WebP.

Ngày 2026-12-15, trên PR #63, sau review vòng 2 ở head 26df218 (reviewer: 1 High, 3 Low; security: 3 High), bạn chọn:
- **Bỏ WebP:** api chỉ nhận JPEG và PNG; mọi WebP ra `IMAGE_TYPE_UNSUPPORTED` theo các byte đầu, không giải mã. Lựa chọn A (24 MP cho WebP có alpha hay động) và mọi giới hạn riêng của WebP không còn. Việc này đóng High 2, High 3 của security và High của reviewer.
- **Giới hạn số marker segment của JPEG,** trước SOS đầu tiên và giữa các scan, với `IMAGE_TYPE_UNSUPPORTED` (High 1 của security). Bạn để sa đặt con số: 64 cho mỗi phần.
- **Chữ của admin** cho `IMAGE_TYPE_UNSUPPORTED`, `IMAGE_DIMENSIONS_TOO_LARGE` và `IMAGE_UNREADABLE`, và dòng hướng dẫn dưới ô chọn ảnh. Đây cũng là câu trả lời của Q2 (chữ khi api trả `IMAGE_UNREADABLE`).
- **Ba finding Low của reviewer:** hạn 180 giây của test bộ nhớ có tác dụng thật; câu về cách một ca bộ nhớ đạt theo đúng cách test làm; mô tả PR #63 theo head (việc của be-dev).

Đã ghi: NFR13 và Tech Stack của SPEC; mục "Ảnh", phần Chuẩn hóa; API Contract "Ảnh"; Testing; Task 5; New Libraries; dòng rủi ro về bộ nhớ.

Cũng ngày đó, bạn đổi AWS SDK for Java v2 từ 2.60.4 sang 2.59.11, vì bản 2.60.4 chưa đủ 14 ngày. Đã ghi: New Libraries, và dòng "Nơi lưu ảnh" của Tech Stack trong SPEC.

Ngày 2026-12-16, trên PR #65 của PCAR-97 (Task 30), bạn chọn:
- **Chunk sau IDAT của PNG:** cách (b) của comment 11042 trên PCAR-97. Reader PNG chỉ nhận phần file tới hết dãy IDAT, rồi một IEND; không ảnh nào bị từ chối thêm.
- **Ghi vào SPEC và plan những gì PR #65 làm,** theo comment 11043: giới hạn 64 chunk trước IDAT đầu tiên của PNG, kể cả IHDR (bạn nêu ngày 2026-12-15, comment 11038); profile ICC có tag kiểu `mpet`, với PNG giữ màu và JPEG bị từ chối (comment 11030 trên PCAR-52); reader PNG bỏ qua metadata.

Đã ghi: NFR13 của SPEC; mục "Ảnh", phần Chuẩn hóa (bước 2, 4 và 5); API Contract "Ảnh"; Testing; Task List (dòng Task 30, và thứ tự build ở Phase 1 và Phase 2); dòng rủi ro về bộ nhớ. Task 30 không có trong plan ở cổng ②: ba tạo nó ngày 2026-12-15, theo comment 11030.

Ngày 2026-12-16, trên PR #66 của PCAR-59 (Task 7), bạn giữ hai điểm PR #66 làm khác plan, và cho ghi chúng vào SPEC và plan (comment 11050 trên PCAR-59; ba ghi vào PCAR-59 ở comment 11051):
- **Quyền `image:upload`** áp cho mọi method của `/api/v1/admin/images` và `/api/v1/admin/images/**`, như `route:manage` và `place:manage`, thay cho chỉ `POST`. `GET`, `PUT`, `PATCH`, `DELETE` không token trả 401, thiếu quyền trả 403.
- **Đường dẫn đọc ảnh có `..`, `%2F` hay `%2E`** bị tường lửa của Spring Security chặn với 400 trước khi tới controller, thay cho 404 của controller; nơi lưu ảnh không được gọi. Key sai định dạng tới được controller vẫn trả 404.

Đã ghi: NFR9 của SPEC; bảng "Quyền của admin" (dòng `image:upload`); API Contract "Ảnh" (câu của `GET /api/v1/media/{key}.jpg`); Task List (dòng PCAR-59). Không AC nào đổi. Ca `/media/../x.jpg` ở dòng PCAR-62 là về đường dẫn `/media` của web, không phải của api, nên giữ nguyên. Web chỉ gọi api với key đã khớp `^[0-9a-f]{32}\.jpg$`, nên không gửi tới api đường dẫn nào mà tường lửa chặn.

Ngày 2026-12-17, bạn quyết hai điều về Lighthouse của trang tuyến:
- **LCP:** trên PCAR-69 (comment 11092), riêng trang tuyến có LCP ≤ 3,5 s ở mobile và ≤ 1 s ở desktop, xem lại với số CrUX sau khi lên Production. PR #73 đã áp ngưỡng đó.
- **Điểm Performance ở desktop:** trên PR #80 của PCAR-73, giữ 1, không có ngưỡng thấp hơn, thay cho 0,97 của comment 11107 trên PCAR-73, vì commit 088b1fe của PR #80 thu nhỏ `sizes` của ảnh bìa và điểm là 1 lại.

Đã ghi: NFR8 của SPEC, và câu đầu mục Non-functional requirements; mục "Measuring speed and smoothness"; Task List (dòng PCAR-69); dòng rủi ro về ảnh bìa của trang tuyến, nay đã xử lý. Không code nào đổi vì việc ghi này.

Các điểm `design.md` và SPEC để sa chốt, đã chốt trong plan:

- Ảnh tải lên ngay khi chọn, không gửi cùng lần Lưu (ADM-ROUT02.14): mục "Ảnh". Vì vậy ngưỡng 5 giây của NFR7 áp cho request tải ảnh lên.
- Tắt dấu sân bay rồi lưu thì đoạn "Đón sân bay" bị xóa (ADM-ROUT04.7): mục "Code của api".
- Tên tag `routes`, tên quyền, giá trị `lead_location`, tên biến môi trường, tên bucket và region: các mục tương ứng của Architecture Decisions.
- Tên package của api: mục "Code của api".
