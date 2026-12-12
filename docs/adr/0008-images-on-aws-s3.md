# ADR-0008: Ảnh lưu trên AWS S3, khách đọc qua đường dẫn `/media` của web

> **Epic:** PCAR-52 · **Jira:** [PCAR-52](https://phunghuutung12b4.atlassian.net/browse/PCAR-52)

## Status

Proposed with the plan of PCAR-52; it takes effect when you approve the plan at gate ②

## Date

2026-12-12

## Context

Epic PCAR-52 có ảnh đầu tiên của sản phẩm: ảnh bìa của tuyến và ảnh của địa điểm, bạn tải lên trong admin (quyết định "Ảnh" của story Tuyến xe trong admin). Epic 7 (đội xe) dùng lại nơi lưu này. Các ràng buộc:

- Deployer của kit chạy mỗi bản app trong một container mới, không có volume. File ghi trong container mất ở lần deploy hay rollback sau.
- Kit chỉ sao lưu database (NFR23 của PCAR-8). Ảnh nằm ngoài bản sao lưu thì phải có cách giữ an toàn riêng.
- Container của api có 768 MB, của Postgres 256 MB (`.ai-orchestrator/deploy.yaml`).
- SEO đòi URL ảnh cố định trên host của web, không hết hạn, mở được không cần đăng nhập, và chỉ đổi khi ảnh đổi (mục SEO của SPEC, "Ảnh lưu ở AWS S3").
- Ngày 2026-12-12 bạn chọn AWS S3, và đồng ý trả phí cho nó (Boundaries của SPEC). Khóa truy cập chỉ nằm trong biến môi trường.

Đổi nơi lưu sau khi đã có ảnh thật là chép mọi object và đổi code đọc ghi, nên quyết một lần ở đây.

## Decision

- **Nơi lưu.** Mỗi môi trường (Development, Staging, Production) một bucket S3 riêng tư ở `ap-southeast-1`: Block Public Access bật, mã hóa SSE-S3, policy chỉ nhận TLS, không website hosting. Object nằm dưới tiền tố `images/`.
- **Bản lưu.** api chuẩn hóa mọi ảnh trước khi lưu: xoay theo EXIF, chuyển về sRGB, nền trắng cho phần trong suốt, cạnh dài ≤ 2.048 px, JPEG chất lượng 0,82, không metadata. Không giữ file gốc. Database (`app.images`) giữ key, rộng, cao, kiểu, kích thước, lúc gắn vào tuyến hay địa điểm và lúc thôi dùng; không giữ byte ảnh.
- **Key.** 128 bit ngẫu nhiên viết thành 32 chữ hex thường, object `images/<key>.jpg`. Không object nào bị ghi đè: ảnh mới là key mới.
- **Chỉ api giữ khóa.** Mỗi môi trường một IAM user cho api, chỉ có `s3:GetObject`, `s3:PutObject`, `s3:DeleteObject` trên `images/*` và `s3:ListBucket` trên tiền tố đó của bucket môi trường mình. Không có `s3:DeleteObjectVersion` hay quyền đổi cấu hình bucket. Khóa nằm trong biến `APP_MEDIA_S3_*` của file secrets trên VPS.
- **Đường đọc.** Trình duyệt và công cụ tìm kiếm chỉ thấy `https://<host của web>/media/<key>.jpg`. Route Handler đó của web gọi `GET /api/v1/media/<key>.jpg` của api qua mạng nội bộ; api đọc S3. Cả hai trả `Cache-Control: public, max-age=31536000, immutable` và `X-Content-Type-Options: nosniff`. `next/image` của web tạo các cỡ nhỏ từ `/media` (`images.localPatterns`), và `og:image`, JSON-LD trỏ thẳng `/media`. Admin đọc cùng endpoint của api qua `/api` của chính nó.
- **Giữ an toàn thay cho sao lưu.** Bucket bật versioning; lifecycle xóa phiên bản cũ và dấu xóa sau 30 ngày. Việc dọn của api xóa object của ảnh thôi dùng sau 30 ngày, và của ảnh tải lên mà không được lưu vào đâu sau 24 giờ. Vì vậy một bản sao lưu DB còn trong 30 ngày giữ của nó luôn trỏ tới ảnh còn mở được, và một lần ghi đè hay xóa nhầm khôi phục được trong 30 ngày.
- **Ở máy, CI và E2E.** `APP_MEDIA_STORAGE=local` lưu vào một thư mục; không cần tài khoản AWS. Profile `staging` và `prod` không khởi động khi biến đó khác `s3` hay thiếu biến S3. Integration test của code S3 chạy với S3Mock qua Testcontainers.

## Alternatives Considered

### Thư mục trên VPS, gắn vào container bằng volume

- Pros: không tốn phí, không thêm dịch vụ.
- Cons: deployer của kit không gắn volume; ảnh không nằm trong bản sao lưu DB; mất đĩa VPS là mất ảnh.
- Rejected.

### Byte ảnh trong Postgres (`bytea`)

- Pros: ảnh tự nằm trong bản sao lưu DB; một lần lưu là một transaction.
- Cons: Postgres có 256 MB bộ nhớ; bản sao lưu và lần khôi phục nặng thêm theo số ảnh, nhất là khi Epic 7 thêm ảnh xe; api giữ cả ảnh trong bộ nhớ khi đọc.
- Rejected: bạn chọn S3 ngày 2026-12-12.

### Bucket công khai, hay CloudFront trước bucket, và HTML trỏ thẳng tới đó

- Pros: web và api không chuyển byte ảnh; CDN gần khách hơn.
- Cons: URL ảnh nằm trên host khác web, trái mục SEO; bucket công khai dễ lộ object không định công khai; CloudFront thêm cấu hình và phí.
- Rejected cho MVP. Khi lượt xem lớn, một ADR mới có thể đặt CDN trước `/media` của web mà URL không đổi.

### URL ký tạm (presigned URL) của S3

- Pros: bucket giữ riêng tư, trình duyệt đọc thẳng S3.
- Cons: URL hết hạn, làm vỡ ảnh chia sẻ và ảnh Google đã lập chỉ mục.
- Rejected.

### Dịch vụ tương thích S3 khác (Cloudflare R2, Backblaze B2)

- Pros: không tính phí lưu lượng ra (R2).
- Cons: bạn đã chọn AWS; lưu ở nơi khác là Ask first của SPEC.
- Rejected.

### Spring Cloud AWS thay cho AWS SDK for Java v2

- Pros: cấu hình theo kiểu Spring Boot.
- Cons: api chỉ cần bốn lệnh S3; thêm một lớp cấu hình và phụ thuộc.
- Rejected.

## Consequences

- Bạn tạo bucket, versioning, lifecycle, policy, IAM user và khóa của ba môi trường theo mục "AWS S3: các bước bạn làm" của plan PCAR-52, và khai biến `APP_MEDIA_*`. Agent không vào tài khoản AWS.
- Phí: dưới 1 USD mỗi tháng với dưới 100 ảnh mỗi môi trường (theo trang giá của AWS lúc viết).
- Tải ảnh lên cần S3: S3 lỗi thì admin nhận lỗi và không gì được lưu. Đọc ảnh lần đầu sau mỗi lần deploy của web đi qua api và S3; sau đó cache của trình duyệt và của `next/image` giữ nó.
- Lần thử khôi phục của Epic 3 kiểm cả ảnh: sau khi khôi phục DB, mọi ảnh mà tuyến và địa điểm trỏ tới mở được, và một phiên bản cũ của một ảnh khôi phục được trên S3.
- Đổi khóa: tạo khóa mới cho IAM user, thay giá trị trong file secrets, deploy lại api, rồi xóa khóa cũ.
- Epic 7 dùng lại `app.images`, endpoint tải ảnh và việc dọn ảnh, không thêm nơi lưu nào.
