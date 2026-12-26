# ADR-0011: Ảnh chân dung của tài xế nằm trong Postgres, cạnh dòng của tài xế

> **Epic:** PCAR-154 · **Jira:** [PCAR-154](https://phunghuutung12b4.atlassian.net/browse/PCAR-154)

## Status

Proposed with the plan of PCAR-154; it takes effect when you approve the plan at gate ②

## Date

2026-12-26

## Context

Epic PCAR-154 đưa ảnh của tài xế thật lên web. Ảnh này là dữ liệu cá nhân: khi tài xế bị ẩn, rút lại đồng ý hay đổi ảnh, link cũ phải hết mở được (NFR9 của SPEC), và ảnh đã gỡ phải bị xóa trong ≤ 24 giờ (NFR13).

Đường ảnh đang có (ADR-0008) được làm cho ảnh của tuyến và địa điểm, nên đi ngược lại:

- `GET /api/v1/media/<key>.jpg` đọc thẳng S3 theo key, không hỏi DB. Ai có key thì mở được ảnh.
- Web, trình duyệt và `next/image` cache ảnh một năm. Khi ảnh gốc đã trả 404, `next/image` vẫn trả bản thu nhỏ (sa đã chạy thử, ghi ở Tech Stack của SPEC).
- Ảnh thôi dùng ở lại 30 ngày, rồi phiên bản cũ ở lại S3 thêm 30 ngày.

Số lượng nhỏ: vài chục tài xế, mỗi người một ảnh, bạn sửa vài lần một năm.

## Decision

Lưu ảnh chân dung trong bảng `app.driver_photos` của Postgres, dạng `bytea`, đã nén sẵn thành hai cỡ (≤ 120 KB và ≤ 15 KB). Đường đọc công khai lấy ảnh bằng một câu truy vấn có nối với tài xế, và chỉ trả ảnh khi tài xế đang hiện và còn đồng ý. Ảnh bị thay hay gỡ bị xóa trong chính transaction của lần lưu.

ADR-0008 vẫn áp cho mọi ảnh khác, kể cả ảnh xe.

## Alternatives Considered

### S3, với `app.images` có thêm cột loại ảnh
- Pros: một nơi lưu cho mọi ảnh, đúng lựa chọn S3 của bạn ngày 2026-12-12; DB không giữ byte ảnh.
- Cons: phải sửa bốn phần đang chạy cho ảnh của tuyến: tên object, đường đọc `/api/v1/media`, việc dọn ảnh và hạn 30 ngày của nó. Lỗi ở việc dọn có thể xóa ảnh đang dùng trên Production. Đường đọc phải hỏi DB rồi mới đọc S3. S3 giữ phiên bản cũ thêm 30 ngày sau khi xóa.
- Rejected: nhiều việc và nhiều rủi ro hơn cho khoảng 4 MB ảnh, mà ảnh của người đã rút đồng ý lại ở lâu hơn. Đây là phương án thay thế nếu bạn không đồng ý ở câu Q1 của plan.

### S3 với đường `/media` như ảnh của tuyến
- Pros: không phải làm gì thêm.
- Cons: ảnh đã gỡ còn mở được 30 ngày ở api, và một năm ở các cache.
- Rejected: không đạt NFR9 và NFR13.

### Link S3 ký tạm, hết hạn sau 15 phút
- Pros: trình duyệt đọc thẳng S3; link tự hết hạn.
- Cons: web cache HTML 15 phút, và giữ bản cũ lâu hơn khi api lỗi, nên link trong trang có thể đã hết hạn. Vẫn phải sửa việc dọn ảnh như phương án đầu.
- Rejected: trang đã cache sẽ có ảnh vỡ. ADR-0008 cũng đã loại link ký tạm.

## Consequences

- Ẩn tài xế, gỡ hay đổi ảnh thì link cũ trả 404 ngay sau khi lưu, ở cả hai cỡ.
- DB và mỗi bản sao lưu nặng thêm khoảng 135 KB mỗi tài xế: 30 tài xế là khoảng 4 MB. ADR-0008 loại `bytea` vì ảnh của tuyến và địa điểm nhiều và lớn; lý do đó không áp cho số ảnh này. Khi có trên 200 tài xế thì xem lại quyết định.
- Ảnh đã xóa còn nằm trong bản sao lưu DB tối đa 30 ngày, như tên và lời giới thiệu. Không còn phiên bản cũ nào trên S3.
- Bản api trước Epic không có đường đọc ảnh này, nên lúc rollback ảnh không mở được, và việc dọn ảnh của bản đó không đụng tới nó.
- Web không được đưa ảnh chân dung qua `next/image` hay `/media`: hai đường đó cache một năm. Test giữ luật này.
- Ảnh của khách, của đánh giá hay của bất kỳ người thật nào khác ở Epic sau phải tự quyết nơi lưu; ADR này chỉ nói về tài xế.
