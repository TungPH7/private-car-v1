# ADR-0009: Tour trong ngày và gói thuê theo giờ là bảng riêng, cạnh bảng tuyến

> **Epic:** PCAR-104 · **Jira:** [PCAR-104](https://phunghuutung12b4.atlassian.net/browse/PCAR-104)

## Status

Proposed with the plan of PCAR-104; it takes effect when you approve the plan at gate ②

## Date

2026-12-19

## Context

Epic PCAR-104 thêm tour trong ngày và gói thuê xe theo giờ (SPEC của PCAR-104). PCAR-52 đã có tuyến (`app.routes` và các bảng của nó), địa điểm, ảnh, hai loại xe và tỷ giá (ADR-0005, ADR-0008). Các ràng buộc:

- Tour giống tuyến ở nhiều chỗ: thứ tự, Hiện hay Ẩn, giá theo loại xe, ảnh bìa, bản dịch 6 ngôn ngữ có slug, chuyển hướng 308 khi đổi slug.
- Tour khác tuyến ở dữ liệu: một thành phố xuất phát thay cho điểm đi và điểm đến; không có quãng đường; thời lượng tối đa 1.440 phút; lịch trình mà mỗi dòng có giờ, và là một Địa điểm hay một dòng chữ tự do có chữ riêng ở từng ngôn ngữ (Q4 của SPEC, Q5 của `design.md`).
- Gói thuê theo giờ không có bản dịch, không có URL riêng, xóa được, và lưu cả bảng một lần với một `version` chung (NFR9 của SPEC).
- Migration chỉ thêm, không đổi bảng có sẵn (NFR14 của SPEC); bản api trước vẫn chạy trên lược đồ mới.
- Từ Production, bạn nhập tour và gói thật qua admin. Đổi mô hình sau đó là chép dữ liệu thật giữa các bảng, nên quyết một lần ở đây.

## Decision

- **Tour có bảng riêng**, theo cùng mẫu bảng của tuyến: `app.tours`, `app.tour_prices`, `app.tour_translations`, `app.tour_slug_redirects`, và lịch trình `app.tour_itinerary_items` cùng chữ của dòng tự do `app.tour_itinerary_texts`. Tour dùng chung `app.places` (thành phố xuất phát, Địa điểm của dòng lịch trình), `app.images` (ảnh bìa), `app.vehicle_types` (giá) và `app.locales`, bằng khóa ngoại `ON DELETE RESTRICT` tới địa điểm và ảnh.
- **Một dòng lịch trình là một Địa điểm hay một dòng chữ, không cả hai.** Cột `kind` (`PLACE` hay `TEXT`) cùng CHECK giữ điều đó: dòng `PLACE` có `place_id`, dòng `TEXT` không có. Chữ của dòng tự do nằm ở bảng con theo ngôn ngữ, với khóa ngoại tới cặp (`id`, `kind`) của dòng, nên DB không giữ được chữ cho một dòng `PLACE`.
- **Gói thuê theo giờ có bảng riêng**, không có bản dịch: `app.hourly_packages`, `app.hourly_package_prices` (giá trọn gói `NOT NULL`, giá mỗi giờ vượt và mỗi km vượt cùng dòng), và một dòng `app.hourly_package_set` giữ `version` của cả bảng gói.
- Tour và tuyến không chung bảng slug: chúng nằm dưới hai đường dẫn khác nhau (`/day-trips/`, `/routes/`), nên một tour và một tuyến có thể cùng slug (NFR13 của SPEC).

## Alternatives Considered

### Gộp tour vào bảng tuyến, với một cột loại
- Pros: một API admin, một bảng bản dịch, một bảng chuyển hướng.
- Cons: phải đổi bảng có sẵn: `destination_place_id` và `distance_km` thành không bắt buộc, CHECK điểm đi khác điểm đến chỉ áp cho tuyến, thời lượng có hai khoảng. Đó là đổi lược đồ của tuyến, việc mà SPEC để Ask first, và migration không còn chỉ thêm. Mọi truy vấn của tuyến phải lọc theo loại.
- Rejected: đổi lược đồ của tuyến đang chạy để tiết kiệm vài bảng.

### Một bảng "sản phẩm" chung cho tuyến, tour và gói
- Pros: mở đường cho các loại dịch vụ sau.
- Cons: phải chuyển dữ liệu tuyến có sẵn sang bảng mới; gói không có bản dịch, slug hay trang, nên phần lớn cột bỏ trống.
- Rejected: Epic chỉ cần hai loại mới; chuyển dữ liệu là rủi ro không cần.

### Chữ của dòng lịch trình tự do trong bảng bản dịch của tour (mảng theo vị trí)
- Pros: không thêm bảng.
- Cons: mảng phải khớp vị trí với dòng lịch trình; đổi thứ tự hay bỏ một dòng phải sửa mảng của cả 6 ngôn ngữ cùng lúc, và DB không kiểm được sự khớp đó.
- Rejected: dễ lệch chữ sang dòng khác.

### Chữ của dòng lịch trình là JSONB theo ngôn ngữ
- Pros: một bảng.
- Cons: khóa ngoại tới `app.locales` và giới hạn 120 ký tự mỗi ngôn ngữ không viết được bằng CHECK đơn giản; khác mẫu bản dịch của ADR-0005.
- Rejected: mất lớp chặn thứ hai của DB.

## Consequences

- Migration V23 chỉ tạo bảng và thêm dòng quyền; không bước thu hẹp nào cho release sau.
- Code của tour lặp lại một phần mẫu của tuyến (bản dịch, chuyển hướng slug, thứ tự). Các Story của Epic dùng lại hàm và component của tuyến khi được, không viết lớp trừu tượng chung cho hai loại.
- Khóa ngoại (`id`, `kind`) của chữ chặn việc đổi `kind` của một dòng còn chữ. Vì vậy mỗi lần lưu tour thay cả lịch trình bằng các dòng có id mới, không cập nhật dòng tại chỗ (mục "Code của api" của plan PCAR-104), và khóa ngoại đó không cần `DEFERRABLE`.
- Kiểm "địa điểm đang dùng" và việc dọn ảnh tính thêm các bảng của tour; khóa ngoại `RESTRICT` là lớp chặn thứ hai. Bản api trước không biết khóa ngoại của tour, nên với nó, xóa một địa điểm mà chỉ tour dùng là 409 `DATA_INTEGRITY_VIOLATION` chung; không gì mất (NFR14 của SPEC).
- Epic 7 thêm loại xe bằng một dòng của `app.vehicle_types`, như với tuyến; không đổi cột của bảng giá tour hay gói.
- Một loại dịch vụ mới sau này có bảng riêng như vậy, trừ khi một ADR mới thay quyết định này.
