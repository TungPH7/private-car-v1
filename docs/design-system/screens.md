# Mã màn hình

Mỗi màn hình có một mã trong cả dự án, `<APP>-<AREA><NN>` như `USR-HOME01`; một khối của màn hình là `USR-HOME01.4`. Mã không đổi sau khi SPEC được duyệt; màn hình bị gỡ thì ghi `bỏ`, và mã đó không bao giờ dùng lại. Mã mới lấy bằng `node .ai-orchestrator/scripts/design-inbox.mjs codes --prefix <APP> --area <AREA>`.

Tiền tố và vùng do ux đề xuất ở PCAR-8; bạn đồng ý ngày 2026-12-05. Một vùng dùng chung cho web và admin: trang tuyến của web là `USR-ROUT01`, trang quản lý tuyến của admin là `ADM-ROUT01`.

## Apps

| Prefix | App |
|---|---|
| USR | web |
| ADM | admin |
| API | api |

## Areas

| Area | Meaning |
|---|---|
| HOME | Trang chủ của web (F02) |
| ROUT | Tuyến và giá (F03) |
| TRIP | Tour trong ngày (F04) |
| BOOK | Đặt xe qua app chat (F05) |
| FLT | Đội xe và tài xế (F06) |
| REV | Đánh giá Google (F07) |
| BLOG | Blog, Travel guide (F08) |
| INFO | Giới thiệu, liên hệ, trợ giúp và pháp lý (F09) |
| DASH | Tổng quan của admin (F10) |
| MED | Ảnh và video của admin (F10) |
| SET | Cài đặt của admin: trang chủ, theme dịp lễ, thương hiệu, kênh liên hệ, ngôn ngữ (F10) |
| AUTH | Đăng nhập |
| ERR | Trang lỗi: không tìm thấy, không có quyền |

## Screens

| Code | Name | App | Route | Epic | State |
|---|---|---|---|---|---|
| USR-HOME01 | Trang chủ | web | `/{locale}` | PCAR-8, PCAR-52, PCAR-104, PCAR-152, PCAR-154 | dùng |
| ADM-SET01 | Theme dịp lễ | admin | `/settings/holiday-theme` | PCAR-8 | dùng |
| USR-ERR01 | Không tìm thấy trang (404) | web | `/{locale}/*` | PCAR-8 | dùng |
| ADM-AUTH01 | Đăng nhập | admin | `/login` | PCAR-8 | dùng |
| ADM-ERR01 | Không tìm thấy trang | admin | `*` | PCAR-8 | dùng |
| ADM-ERR02 | Không có quyền | admin | `/access-denied` | PCAR-8 | dùng |
| USR-ROUT01 | Danh sách tuyến | web | `/{locale}/routes` | PCAR-52, PCAR-140 | dùng |
| USR-ROUT02 | Trang tuyến | web | `/{locale}/routes/{slug}` | PCAR-52, PCAR-140, PCAR-152 | dùng |
| ADM-ROUT01 | Tuyến xe | admin | `/routes` | PCAR-52, PCAR-104 | dùng |
| ADM-ROUT02 | Thêm hoặc sửa tuyến | admin | `/routes/:routeId` | PCAR-52 | dùng |
| ADM-ROUT03 | Địa điểm | admin | `/places` | PCAR-52, PCAR-104 | dùng |
| ADM-ROUT04 | Thêm hoặc sửa địa điểm | admin | `/places/:placeId` | PCAR-52, PCAR-104 | dùng |
| ADM-SET02 | Tỷ giá | admin | `/settings/exchange-rate` | PCAR-52 | dùng |
| USR-TRIP01 | Danh sách tour | web | `/{locale}/day-trips` | PCAR-104, PCAR-140 | dùng |
| USR-TRIP02 | Trang tour | web | `/{locale}/day-trips/{slug}` | PCAR-104, PCAR-140, PCAR-152 | dùng |
| USR-TRIP03 | Thuê xe theo giờ | web | `/{locale}/hourly-car-hire` | PCAR-104, PCAR-140, PCAR-152 | dùng |
| ADM-TRIP01 | Tour trong ngày | admin | `/day-trips` | PCAR-104 | dùng |
| ADM-TRIP02 | Thêm hoặc sửa tour | admin | `/day-trips/:tourId` | PCAR-104 | dùng |
| ADM-TRIP03 | Thuê theo giờ | admin | `/hourly-car-hire` | PCAR-104 | dùng |
| USR-BOOK01 | Nút liên hệ nổi và bảng chọn app | web | `/{locale}/*` | PCAR-152 | dùng |
| USR-INFO01 | Giới thiệu | web | `/{locale}/about` | PCAR-152 | dùng |
| USR-INFO02 | Liên hệ | web | `/{locale}/contact` | PCAR-152 | dùng |
| USR-INFO03 | Cách đặt xe | web | `/{locale}/how-booking-works` | PCAR-152 | dùng |
| USR-INFO04 | FAQ | web | `/{locale}/faq` | PCAR-152 | dùng |
| USR-INFO05 | Trang chính sách | web | `/{locale}/{policy}` | PCAR-152, PCAR-154 | dùng |
| ADM-INFO01 | Trang thông tin | admin | `/pages` | PCAR-152 | dùng |
| ADM-INFO02 | Sửa một trang | admin | `/pages/:pageId` | PCAR-152 | dùng |
| ADM-INFO03 | Câu hỏi thường gặp | admin | `/pages/faq` | PCAR-152 | dùng |
| ADM-SET03 | Kênh liên hệ | admin | `/settings/contact-channels` | PCAR-152 | dùng |
| ADM-SET04 | Thương hiệu | admin | `/settings/brand` | PCAR-152 | dùng |
| USR-FLT01 | Đội xe | web | `/{locale}/cars` | PCAR-154 | dùng |
| USR-FLT02 | Tài xế | web | `/{locale}/drivers` | PCAR-154 | dùng |
| ADM-FLT01 | Đội xe, tab Loại xe | admin | `/fleet` | PCAR-154 | dùng |
| ADM-FLT02 | Sửa loại xe | admin | `/fleet/cars/:vehicleType` | PCAR-154 | dùng |
| ADM-FLT03 | Đội xe, tab Tài xế | admin | `/fleet/drivers` | PCAR-154 | dùng |
| ADM-FLT04 | Thêm hoặc sửa tài xế | admin | `/fleet/drivers/:driverId` | PCAR-154 | dùng |
