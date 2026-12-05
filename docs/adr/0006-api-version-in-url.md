# ADR-0006: Version của api nằm trong URL, mọi endpoint dưới `/api/v1/`

> **Epic:** PCAR-8 · **Jira:** [PCAR-8](https://phunghuutung12b4.atlassian.net/browse/PCAR-8)

## Status

Proposed with the plan of PCAR-8; it takes effect when you approve the plan at gate ②

## Date

2026-12-05

## Context

- Quy ước của api ([06-api-design.md](../../apps/api/docs/coding-conventions/v1/06-api-design.md), luật API-008) để URL không có version, và khi có bản thứ hai thì chọn bản bằng header `X-API-Version`, Spring Framework 7 hỗ trợ sẵn. Cùng file đó cho phép version trong URL với API công khai, nếu một ADR ghi lý do.
- Api hiện lẫn hai kiểu:
  - đăng nhập và tài khoản của PCAR-4 (`/api/auth/...`, `/api/users/me`, ADR-0001) và `/api/products` mẫu không có version;
  - các feature mẫu khác dùng `/api/v1/...`, viết thẳng trong `@RequestMapping`.
- PCAR-8 thêm những endpoint đầu tiên của sản phẩm (`site-settings`, `holiday-themes`). Chưa ai làm chúng, nên chọn bây giờ gần như không tốn gì.
- Web, admin và api deploy cùng nhau theo mỗi commit, nên hôm nay đổi API không làm hỏng client nào. Về sau có thể có client deploy riêng, như app mobile hay đối tác, và một CDN cache API công khai.

## Decision

- **Mọi endpoint HTTP của `apps/api` nằm dưới `/api/v1/`**, như `/api/v1/site-settings`, `/api/v1/holiday-themes`, `/api/v1/auth/tokens`, `/api/v1/users/me`.
  - Version là một số nguyên. Nó chỉ tăng khi một endpoint đổi theo cách làm hỏng client đang có: bỏ trường, đổi kiểu hay ý nghĩa của trường, đổi mã lỗi.
  - Thêm trường hay thêm endpoint thì vẫn ở `v1`.
- **Đường dẫn viết thẳng trong `@RequestMapping` của controller**, như các feature mẫu đang làm. Chưa bật API versioning của Spring (`spring.mvc.apiversion`) khi mới có một bản.
- **Khi một endpoint cần bản thứ hai**, Epic đó:
  - thêm `/api/v2/<tài nguyên>` cạnh bản `v1`, chỉ cho endpoint đổi;
  - cho bản `v1` trả header `Deprecation` và `Sunset` (API-014) tới khi không còn client gọi nó;
  - nếu nhiều endpoint cùng có `v2`, có thể bật version theo đoạn path của Spring Framework 7 (`PathApiVersionResolver`, với predicate chỉ áp cho `/api/**`), trong một ADR mới.
- **Ngoài phạm vi:** đường dẫn không phải API của api (`/actuator/**`, `/v3/api-docs/**`, `/swagger-ui/**`, `/error`, `/robots.txt`), và Route Handler của web (`POST /api/revalidate`), là đường nội bộ giữa hai app deploy cùng nhau.
- **Đăng nhập và tài khoản của PCAR-4 đổi theo kiểu mở rộng rồi thu hẹp**, để admin không lúc nào mất đăng nhập, kể cả sau một lần rollback:
  1. Task 4 của PCAR-8 cho api nhận cả đường dẫn mới và đường dẫn cũ.
  2. Task 6 của PCAR-8 đổi admin sang đường dẫn mới.
  3. Epic "Gỡ feature mẫu của api, bước 1" của lộ trình gỡ đường dẫn cũ, cùng `/api/products` và các feature mẫu.
- **Quy ước của api theo ADR này:** Task 4 sửa `06-api-design.md`: tiền tố `/api/v1/` ở Quick reference và API-001, API-008 thành version trong URL, link tới ADR này.

## Alternatives Considered

### Header `X-API-Version` khi có bản thứ hai (API-008)

- Pros: URL không đổi giữa các bản; Spring Framework 7 hỗ trợ sẵn; đúng quy ước đang có.
- Cons:
  - version không thấy trong URL, nên khó đọc trong log của Caddy và khi thử bằng trình duyệt;
  - CDN hay cache ở giữa phải có `Vary: X-API-Version` mới cache đúng bản, và không phải CDN nào cũng tôn trọng `Vary`;
  - client quên header thì nhận bản mặc định mà không biết.
- Rejected: sản phẩm sẽ có API công khai có thể đặt sau CDN, và quy ước đã cho phép version trong URL với API công khai khi có ADR.

### Không version, đổi mọi client cùng lúc

- Pros: đơn giản nhất, và đủ cho hôm nay vì ba app deploy cùng nhau.
- Cons: client deploy riêng hỏng khi một endpoint đổi; thêm version sau này là đổi mọi đường dẫn khi đã có client.
- Rejected.

### Bật version theo đoạn path của Spring ngay bây giờ

- Pros: sẵn sàng cho `v2`; cấu hình ở một chỗ.
- Cons: phải loại các đường dẫn không có version (`/actuator/**`, `/robots.txt`…) bằng predicate, kiểm lại các controller mẫu đang viết `/api/v1/...` thẳng, và thêm cấu hình, test cho một bản duy nhất.
- Rejected tới khi có `v2`. URL viết thẳng giống hệt URL mà cấu hình này cho ra, nên bật sau không đổi URL nào.

### Version trong media type (`Accept: application/vnd.lantern.v1+json`)

- Pros: URL không đổi.
- Cons: khó thử bằng trình duyệt và curl; CDN cũng cần `Vary: Accept`.
- Rejected.

## Consequences

- Mọi endpoint mới của mọi Epic bắt đầu bằng `/api/v1/`, và `06-api-design.md` ghi như vậy.
- **`SecurityConfig`:** matcher của mỗi endpoint có đăng nhập hay có quyền dưới `/api/v1/` phải đứng trước matcher `/api/**`, vì matcher đó còn mở cho các feature mẫu (ADR-0001) tới khi Epic gỡ feature mẫu xóa chúng. Integration test 401 và 403 của mỗi endpoint ghi, như AC26, bắt lỗi thứ tự này.
- Quyền trong `app.permissions` ghi đường dẫn có version, như `/api/v1/site-settings/holiday-theme`; admin so method và path y như vậy.
- **Admin:** `VITE_API_URL` giữ `/api` (Caddy của admin và dev server của Vite chuyển `/api/*` tới api), và mỗi đường dẫn trong `src/lib/api/endpoints.ts` bắt đầu bằng `/v1/`, nên một endpoint `v2` sau này nằm được cạnh các endpoint `v1`.
- **Web:** gọi `${API_URL}/api/v1/...`.
- Ở NFR14 của SPEC PCAR-8 và ở ADR-0001, câu "đóng `/api/v1/**` bằng quyền" từ nay chỉ nói tới các endpoint của feature mẫu. Endpoint công khai của sản phẩm, như `GET /api/v1/site-settings`, vẫn mở (NFR10).
- Đổi một endpoint theo cách làm hỏng client là thêm `/api/v2/...`, không sửa bản `v1` khi nó còn client.
