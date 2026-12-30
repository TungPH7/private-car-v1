# Design system của admin: Lantern Drivers Admin

Giao diện kính kiểu `cirrel` của app admin, dựng ở PCAR-10 theo mục Design System của [design.md của PCAR-8](../specs/PCAR-8/design.md) và [ADR-0003](../adr/0003-css-tokens-and-themes.md). CSS thuần, không thư viện UI, không gói npm nào.

## Files

| File | Nội dung |
|---|---|
| `apps/admin/src/styles/global.css` | Thứ tự `@layer reset, tokens, base, components, utilities`; ba `@font-face` của Zalando Sans; reset; chữ của `body`; `:focus-visible`; giảm chuyển động; class tiện ích `.visually-hidden` |
| `apps/admin/src/styles/tokens.css` | Mọi token, trong `@layer tokens`, bốn khối cho bốn tổ hợp theme |
| `apps/admin/src/styles/components.css` | Các class component, trong `@layer components` |
| `apps/admin/src/assets/fonts/zalando-sans/` | Ba file woff2 của Zalando Sans và `OFL.txt` |
| `apps/admin/src/assets/textures/glass-grain.png` | Vân nhiễu của kính, PNG 128 px tự tạo bằng `apps/admin/scripts/generate-glass-grain.mjs` |
| `apps/admin/src/components/backdrop/backdrop.tsx` | Nền tường và năm quầng màu (ADM-SET01.18), gắn một lần ở `AppProvider` |
| `apps/admin/src/components/theme/document-theme.tsx` | Ghi `data-mode` lên `<html>` theo store theme, gắn một lần ở `AppProvider` |
| `apps/admin/src/features/site-settings/components/document-holiday.tsx` | Ghi `data-holiday` lên `<html>` theo `GET /api/v1/site-settings`, gắn một lần ở `AppProvider` trong `QueryClientProvider` (PCAR-41) |
| `apps/admin/src/config/holiday-themes.ts` | Mã các theme dịp lễ admin có token: `default`, `christmas`. Mã api trả mà không có ở đây thì admin không hiện, và `data-holiday` về `default` |
| `apps/admin/src/components/icon/icon.tsx` | Icon nét 24 px theo `currentColor` (hình của Lucide, như thiết kế ADM-SET01): `check`, `alertCircle`, `chevronsUpDown`, `externalLink`, `info`, `logOut`, `menu`, `moon`, `sparkles`; PCAR-54 thêm 10 icon của các trang tuyến, địa điểm và tỷ giá (PCAR-52): `route` (mục Tuyến xe), `mapPin` (mục Địa điểm), `banknote` (mục Tỷ giá), `plus` (nút Thêm), `arrowUp`, `arrowDown` (nút Lên, Xuống), `arrowLeft` (link quay lại), `x` (nút Bỏ), `plane` (sân bay), `image` (ô tải ảnh); PCAR-107 thêm 2 icon của Epic tour (PCAR-104): `compass` (mục Tour trong ngày), `clock` (mục Thuê theo giờ, và trạng thái chưa có gói của ADM-TRIP03); PCAR-155 thêm 6 icon của Epic trang thông tin (PCAR-152): `fileText`, `messageCircle`, `palette` (các mục mới của sidebar), `list`, `listOrdered`, `link` (thanh công cụ Markdown); PCAR-170 thêm `pencil` (nút Sửa của ADM-INFO01, cũng là nút Sửa của Epic đội xe); PCAR-177 thêm 3 icon của Epic đội xe (PCAR-154): `car` (mục Đội xe), `upload` (nút chọn ảnh), `user` (tài xế chưa có ảnh); PCAR-174 thêm `phone` (chấm Gọi điện của ADM-SET03.2); PCAR-162 thêm `trash` (nút Xóa câu hỏi). Hình tròn và chữ nhật của Lucide viết thành path. Cỡ do class của chỗ dùng đặt |
| `apps/admin/src/components/form/text-field.tsx` | `TextField`: nhãn, `.input` và lỗi của một ô (`.field`, PCAR-31); `hint` là dòng gợi ý dưới ô (`.field__hint`), nối với ô qua `aria-describedby` cùng lỗi (ADM-FLT02.3, PCAR-192) |
| `apps/admin/src/components/form/text-area-field.tsx` | `TextAreaField`: như `TextField`, với `.textarea` (ADM-ROUT04.11–.15, PCAR-83) |
| `apps/admin/src/components/form/language-tabs.tsx`, `use-language-tabs.ts` | `LanguageTabs`: tab sáu ngôn ngữ của form nội dung (ADM-ROUT02.16, ADM-ROUT04.9, PCAR-54), xem mục [LanguageTabs](#languagetabs) |
| `apps/admin/src/components/form/save-bar.tsx` | `SaveBar`: thanh Lưu dính đáy của form (ADM-INFO02.9, PCAR-155), xem mục [SaveBar](#savebar) |
| `apps/admin/src/components/form/use-unsaved-guard.ts` | `useUnsavedGuard`: hỏi trước khi rời trang còn thay đổi chưa lưu (PCAR-155), xem mục [useUnsavedGuard](#useunsavedguard) |
| `apps/admin/src/components/feedback/confirm-dialog.tsx`, `use-confirm-dialog.ts` | `ConfirmDialog`: hộp thoại xác nhận một việc không hoàn tác được (ADM-ROUT04.17, PCAR-54), xem mục [ConfirmDialog](#confirmdialog) |
| `apps/admin/src/components/i18n/language-switcher.tsx` | `LanguageSwitcher`: `.seg` chọn ngôn ngữ của admin (ADM-AUTH01.7, PCAR-31) |
| `apps/admin/src/features/info-pages/components/language-marks.tsx` | `LanguageMarks`: sáu mã ngôn ngữ của một trang hay một câu hỏi, có hay chưa có nội dung (`.lang-codes`; ADM-INFO01.4, ADM-INFO03.3, PCAR-162). `LanguageCodes` là phần vẽ, nhận câu đọc của màn hình qua `completeOf` và `missingOf` (ADM-FLT01.4, PCAR-192) |
| `apps/admin/src/features/fleet/components/driver-photo.tsx` | `DriverPhoto`: ảnh chân dung cỡ nhỏ của tài xế, cả người đang ẩn. Api chỉ trả ảnh khi có token, nên ảnh tải qua `api` rồi vẽ từ object URL; chưa có hay lỗi tải thì hiện `placeholder` (ADM-FLT03.3, ADM-FLT04.2, PCAR-194) |
| `apps/admin/src/components/feedback/error-fallback.tsx` | `ErrorFallback`: trang khi render hỏng, bố cục của ADM-ERR01 (PCAR-31) |
| `apps/admin/src/components/shell/` | Khung của admin (PCAR-30): `sidebar.tsx`, `dark-mode-switch.tsx`, `account-menu.tsx`, `top-bar.tsx`, `nav-drawer.tsx`, `page-header.tsx`; `shell-nav.ts` là danh sách nhóm và mục của sidebar. `src/app/layouts/root-layout.tsx` ráp chúng |

`main.tsx` import `global.css`, rồi `tokens.css`, rồi `components.css`. Một màn hình dùng class của `components.css` cho phần chung và CSS module của nó cho phần riêng; mọi màu, cỡ chữ, bo góc và bóng lấy từ token, không viết mã hex hay giá trị của prototype. Test `apps/admin/src/styles/design-system.test.ts` kiểm: mọi `var(--…)` đều được khai ở `tokens.css`, `components.css` và `global.css` không có mã màu, bốn khối theme có đủ, theme dịp lễ chỉ đổi quầng màu, và ba `@font-face` trỏ tới file có thật.

## Themes

Hai thuộc tính độc lập trên `<html>` (ADR-0003):

| Thuộc tính | Giá trị | Ai đặt |
|---|---|---|
| `data-mode` | `light`, `dark` | `DocumentTheme`, theo store theme có sẵn (`light`, `dark`, hay `system` theo `prefers-color-scheme` của máy, đổi ngay khi máy đổi). Công tắc "Giao diện tối" (ADM-SET01.7, `DarkModeSwitch`) đổi sang chế độ ngược với chế độ đang thấy và lưu vào store, nên giữ khi tải lại |
| `data-holiday` | `default`, `christmas` | `index.html` đặt `default`; `DocumentHoliday` đặt theo `GET /api/v1/site-settings`, và đổi ngay khi trang Theme dịp lễ lưu xong (AC22). Mã lạ, api lỗi hay chưa trả lời thì `default` |

| Khối của `tokens.css` | Tổ hợp |
|---|---|
| `:root` | Sáng, Mặc định |
| `:root[data-mode='dark']` | Tối, Mặc định |
| `:root[data-holiday='christmas']` | Giáng sinh sáng |
| `:root[data-holiday='christmas'][data-mode='dark']` | Giáng sinh tối |

Theme dịp lễ giữ màu nhấn xanh, chỉ đổi `--orb-1`, `--orb-3`, `--orb-4`: quầng đỏ, trắng và xanh lá thông thay ba quầng xanh. Thêm một theme dịp lễ là thêm một cặp khối `[data-holiday='<mã>']` và `[data-holiday='<mã>'][data-mode='dark']`, mã của nó ở `src/config/holiday-themes.ts`, tên và mô tả ở `holidayTheme.themes.<mã>` của hai file ngôn ngữ, và ảnh xem trước ở `PREVIEW` của `theme-card.tsx`.

## Tokens

Cột "Tối" để trống khi bản tối giữ giá trị của bản sáng.

### Màu và bề mặt

| Token | Sáng | Tối | Dùng cho |
|---|---|---|---|
| `--bg` | `#e7ecf3` | `#04070d` | Nền của `body` |
| `--wall` | dải 140deg `#dce8f8`, `#edf2f9`, `#e2f1ee` | dải 140deg `#050b17`, `#04070d`, `#03100f` | Tường của `.backdrop` |
| `--glass` | `#ffffff70` | `#0e121b80` | Kính của `.card`, `.glass`, `.icon-btn` |
| `--glass-hi` | `#ffffff80` | `#1216218f` | Kính của `.side`, `.icon-btn` khi rê chuột |
| `--glass-solid` | `#f8fafdd6` | `#161a22e0` | Nền đặc khi không có `backdrop-filter` hay khi giảm độ trong suốt |
| `--card` | `#ffffff80` | `#ffffff14` | Nền `.btn`, `.ptile`, vòng chọn |
| `--card-2` | `#ffffff57` | `#ffffff0d` | Rê chuột của `.nav-item`, `.icon-btn--flat` |
| `--card-3` | `#0f192d14` | `#ffffff1a` | Nền `.pill` thường, khung ảnh `.ptile__art` |
| `--card-sheen` | dải `#ffffff6b`, `#ffffff14` 22%, trong suốt 45% | dải `#ffffff12`, trong suốt 40% | Ánh sáng phía trên của `.card` |
| `--input-bg` | `var(--card)` | `#00000038` | Nền `.input` |
| `--ink` | `#0b1220` | `#f2f5fa` | Chữ chính |
| `--ink-2` | `#283142` | `#ced5e1` | Chữ của mục menu, pill |
| `--muted` | `#3f4757` | `#b6bfcd` | Chữ phụ, icon, nhãn nhóm |
| `--accent` | `#007aff` | `#0a84ff` | Viền theme đang dùng, vòng chọn, focus. Không đặt chữ thường lên accent phẳng |
| `--accent-hi` | `#0068d9` | `#0a6fe0` (*) | Rê chuột của `.btn--primary` |
| `--accent-text` | `#005ec4` | `#6cb4ff` | Chữ màu nhấn, link, số đếm |
| `--accent-soft` | `#007aff1c` | `#0a84ff2e` | Nền số đếm, quầng focus của `.input` |
| `--accent-glow` | `#007aff59` | `#0a84ff59` (*) | Bóng của mục đang xem và `.btn--primary` |
| `--accent-grad` | dải 180deg `#066cdf` sang `#0056c2` | dải 180deg `#0d6ad6` sang `#0056c2` | Nền `.btn--primary`, mục đang xem |
| `--accent-ink` | `#fff` | | Chữ trên `--accent-grad` |
| `--accent-rim` | `#ffffff59` | | Viền sáng phía trên của `.btn--primary` |
| `--accent-count-bg` | `#00143c47` | | Nền số đếm trong mục đang xem |
| `--line` | `#0f192d14` | `#ffffff14` | Viền mảnh, vạch chia |
| `--line-2` | `#0f192d26` | `#ffffff26` | Viền của `.btn`, `.input`, vòng chọn |
| `--edge`, `--edge-2` | `#fffffff2`, `#ffffff40` | `#ffffff38`, `#ffffff12` (*) | Viền gradient 1px của kính |
| `--rim` | `#0f192d1a` | `#ffffff1a` (*) | Viền trong của `.icon-btn` |
| `--good`, `--good-soft` | `#18753a`, `#34c75929` | `#4fdc78`, `#30d15826` | Pill "Đang dùng", chấm trạng thái lưu |
| `--bad`, `--bad-soft` | `#c4261c`, `#ff3b301f` | `#ff6f66`, `#ff696126` | Lỗi của `.input`, thông báo lỗi |
| `--warn`, `--warn-soft` | `#975400`, `#ff95002b` | `#ffb340`, `#ff9f0a2b` (*) | `.pill--warn` |
| `--info`, `--info-soft` | `#005ec4`, `#007aff1c` | `#6cb4ff`, `#0a84ff2e` (*) | `.pill--info` |
| `--on` | `#34c759` | `#30d158` | `.switch` khi bật |
| `--switch-off` | `#78829647` | | `.switch` khi tắt |
| `--knob`, `--knob-shadow` | `#fff`; `0 2px 6px #00000038, 0 0 0 .5px #0000000a` | | Núm của `.switch` |
| `--seg-bg` | `#78829624` | `#ffffff14` | Khung của `.seg` |
| `--seg-thumb`, `--seg-thumb-shadow` | `#fff`; `0 2px 6px #0f1e3c24` | `#fff3`; không bóng | Nút đang chọn của `.seg` |
| `--ptile-sheen` | quầng `#ffffffb3` ở 30% 20% | quầng `#ffffff14` | Ánh sáng trên ảnh xem trước của `.ptile` |
| `--avatar-bg`, `--avatar-ink` | `#d6e8ff`, `#0b1220` | | Avatar chữ cái của `.account` (`h1` và `mono-ink` của prototype ADM-SET01) |
| `--scrim` | `#0e1a2b59` | `#00000080` | Lớp mờ sau ngăn kéo `.drawer` (giá trị `scrim` của design system web) |
| `--theme-preview-sky` | dải 135deg `#0060d8` sang `#00a0f0` | | Nền ảnh xem trước của thẻ theme (ADM-SET01.14, .15), giống nhau ở sáng và tối vì nó vẽ theme, không vẽ admin |
| `--theme-preview-default`, `--theme-preview-christmas` | `#ff7a1a`, `#e0263a` | | Vạch màu nhấn của web trên ảnh xem trước Mặc định và Giáng sinh |
| `--theme-preview-snow` | `#fff` | | Chấm tuyết cách nhau 24px trên ảnh xem trước Giáng sinh |
| `--web-preview-bg`, `--web-preview-ink`, `--web-preview-accent` | `#fff`, `#0e1a2b`, `#0066e6` | | Header của web trong thẻ Xem trước của trang Thương hiệu (ADM-SET04.5): nền trắng, `--ink` và `--blue` của design system web. Giống nhau ở sáng và tối vì nó vẽ web |
| `--web-preview-result-link`, `--web-preview-result-text` | `#1a0dab`, `#4d5156` | | Kết quả Google trong cùng thẻ: tiêu đề, và dòng nguồn với mô tả |
| `--channel-whatsapp`, `--channel-zalo`, `--channel-messenger`, `--channel-line`, `--channel-wechat`, `--channel-phone` | `#1f9d55`, `#0068ff`, `#0a7cff`, `#06a74b`, `#07a35a`, `#56657f` | | Chấm 40px của từng kênh ở ADM-SET03.2 (PCAR-174), giống nhau ở sáng và tối; icon màu `--channel-ink` (`#fff`) |
| `--channel-kakaotalk`, `--channel-kakaotalk-ink` | `#fee500`, `#191919` | | Chấm KakaoTalk và icon của nó: vàng thì icon tối |
| `--bubble`, `--bubble-ink` | `#dcf8c6`, `#111b21` | | Bong bóng WhatsApp của xem trước tin nhắn (ADM-SET03.5), giống nhau ở sáng và tối |
| `--qr-ground` | `#fff` | | Nền của mã QR trong `.upload--whole`, luôn trắng để điện thoại quét được |

(*) Giá trị tối mà design.md chưa ghi; fe-dev chọn ở PCAR-10 cho đủ tương phản trên nền tối. ux xem lại khi có thiết kế bản tối.

### Quầng màu (ADM-SET01.18)

| Token | Mặc định sáng | Mặc định tối | Giáng sinh sáng | Giáng sinh tối |
|---|---|---|---|---|
| `--orb-1` | xanh dương | xanh dương tối | đỏ `#f0475a`, `#c4162c` | đỏ tối `#d4263b`, `#8a0f1f` |
| `--orb-2` | cam | cam tối, mờ 80% (`--orb-2-opacity`) | như Mặc định | như Mặc định |
| `--orb-3` | xanh ngọc | xanh ngọc tối | trắng | trắng tối |
| `--orb-4` | xanh lá | xanh lá tối | xanh lá thông `#4fc98c`, `#15834d` | xanh lá thông tối `#2fae6f`, `#12693f` |
| `--orb-5` | trắng | xám xanh | như Mặc định | như Mặc định |

Mỗi quầng là một `radial-gradient` bốn điểm màu, giá trị đầy đủ ở `tokens.css`. `--orb-shadow` là bóng chung, `0 40px 80px -30px #0a285a59`.

### Kính

| Token | Giá trị | Dùng cho |
|---|---|---|
| `--blur` | `blur(30px) saturate(200%)`; tối `blur(30px) saturate(150%) brightness(.5)` | `backdrop-filter` của kính |
| `--grain` | `url('../assets/textures/glass-grain.png')` | Vân nhiễu 128 px, hòa bằng `soft-light` |
| `--glow` | `inset 0 0 0 1px #ffffff59, inset 0 1px 0 #fffffff2, inset 0 -1px 0 #ffffff40, inset 0 18px 30px -24px #ffffffe6` | Viền trong sáng của kính |
| `--shadow` | `0 1px 1px #0f1e3c0a, 0 18px 40px -22px #0f1e3c61` | Bóng của kính |
| `--shadow-lg` | `0 2px 6px #0f1e3c14, 0 40px 80px -28px #0f1e3c73` | Bóng của lớp nổi (menu, ngăn kéo) |

Vân nhiễu: `generate-glass-grain.mjs` sinh PNG 128 × 128 từ nhiễu có seed cố định (cùng file ở mọi lần chạy), chấm trắng và đen mờ tối đa 13% trên nền trong suốt, 16 màu, 7 KB. Không dùng `grain.png` hay texture gốc của `cirrel`. Đổi vân: sửa hằng số trong script, chạy `node scripts/generate-glass-grain.mjs` trong `apps/admin`, commit cả script và ảnh.

### Chữ

| Token | Giá trị |
|---|---|
| `--font-sans` | `'Zalando Sans', system-ui, -apple-system, 'Segoe UI', sans-serif`. Thân chữ 500, nút và nhãn 600 |
| `--fs-2xs` | 11px (0.6875rem): nhãn nhóm, số đếm, dòng dưới wordmark |
| `--fs-xs` | 12px: pill, nhãn nhỏ của `.ptile` |
| `--fs-sm` | 12.5px: mô tả, trạng thái lưu, `.seg`, `.btn--sm` |
| `--fs-md` | 13.5px: mục menu, `.btn` |
| `--fs-base` | 14px: thân chữ, `.input` |
| `--fs-lg` | 15px: tiêu đề `.card`, tên `.ptile` |
| `--fs-xl` | 17px: tên trang trên thanh trên mobile, lời chào ở 761–999px |
| `--fs-2xl` | 20px: lời chào |
| `--fs-3xl`, `--fs-4xl`, `--fs-display` | 22px, 26px, 34px: số lớn của các trang sau |

Cỡ chữ là `rem`, nên theo cỡ chữ mà người dùng đặt cho trình duyệt. H1 của trang là `clamp(28px, 2.6vw, 38px)` 600, ở CSS module của trang.

### Khoảng cách, bo góc, bố cục, chuyển động

| Token | Giá trị |
|---|---|
| `--gap` | 18px giữa các card; 12px dưới 761px |
| `--r-sm`, `--r-md`, `--r-lg`, `--r-xl`, `--r-pill` | 12, 16, 26, 30, 99px |
| `--r-field` | 14px, bo của `.input` |
| `--side-w`, `--side-rail` | 256px, 84px |
| `--max` | 1480px, bề rộng tối đa của nội dung |
| `--ease` | `cubic-bezier(.22, 1, .36, 1)` |
| `--dur-base` | 300ms, trượt của núm `.switch` |

Điểm ngắt: dưới 761px là mobile (thanh trên mobile, sidebar thành ngăn kéo); 761–1279px là rail; từ 1280px là sidebar đầy đủ. Custom property không dùng được trong `@media`, nên các số này viết thẳng trong media query.

## Components

| Class | Markup | Trạng thái |
|---|---|---|
| `.glass` | Bất kỳ khối nào cần kính | Nền `--glass`, vân, blur, `--glow`, viền gradient 1px ở `::after` |
| `.backdrop`, `.backdrop__orb--1` … `--5` | `<Backdrop />`, đã gắn ở `AppProvider` | Cố định, `z-index: -1`, `aria-hidden`; quầng nhỏ hơn dưới 761px |
| `.side` | `<aside class="side" aria-label="Điều hướng quản trị">` chứa `.side__head` (`a.side__brand` > `.side__brand-name`, `.side__brand-tagline`), `nav.side__nav`, `.side__foot` | Kính `--glass-hi`, cố định cách mép 16px, rộng `--side-w`. 761–1279px thành rail `--side-rail`: ẩn wordmark, chữ mục và nhãn chỉ ẩn khỏi mắt (giữ tên truy cập), nhãn nhóm thành vạch, số đếm thành chấm. Dưới 761px ẩn; khi đó `.drawer` hiện nó |
| `.side__setting` | Hàng ở `.side__foot`: `.side__setting-icon`, `.side__setting-label`, rồi `.switch` | Cao 40px. Ở rail chỉ còn `.switch` |
| `.nav-group`, `.nav-label` | Nhóm mục và nhãn nhóm (11px, viết hoa) | |
| `.nav-item` | `<a class="nav-item">` > `svg.nav-item__icon`, `span.nav-item__text`, `span.nav-item__count` | Cao 37px. `:hover` nền `--card-2`; `aria-current="page"` nền `--accent-grad`, chữ và icon trắng, bóng `--accent-glow`; `aria-current="true"` ở trang con của mục, như form địa điểm dưới "Địa điểm", vẽ như vậy (ADM-ROUT01.1) |
| `.top` | `<header class="top">` > `.top__inner` > `button.top__menu`, `.top__title`, `.top__greeting` (`.top__hello`, `p.top__status[role=status]`), `.top__tools`; `data-scrolled="true"` trên `header.top` khi trang đã cuộn quá 8px (`use-scrolled.ts`) | Dính trên cùng, cao tối thiểu 64px. 761–999px lời chào 17px. Dưới 761px cao 48px, ẩn lời chào, hiện `.top__title`. Chưa cuộn: trong suốt. Đã cuộn quá 8px: lớp kính `.top::before` (`--glass-solid` với `--blur` và `--grain`) hiện dần trong `--dur-base` sau chữ, phủ từ mép trên cửa sổ, bo góc dưới `--r-lg` (`--r-md` dưới 761px), không viền, không bóng; máy bật giảm độ trong suốt thì bỏ blur và vân. `--glass-solid`, không phải `--glass-hi`: với ảnh tối dưới thanh, dòng trạng thái `--muted` trên `--glass-hi` chỉ đạt 3:1 ở giao diện sáng, trên `--glass-solid` đạt 6,5:1 (NFR25). Đổi opacity của lớp kính, không đổi opacity của `.top`: opacity trên `.top` làm nó thành gốc backdrop, kính chỉ còn thấy bên trong `.top`. Trang có `scroll-padding-top` bằng chiều cao thanh + 8px: 88px, dưới 761px 72px cộng safe-area (ADM-SET01.22, PCAR-100) |
| `.status-dot` | `<span class="status-dot">` đầu `.top__status` | Chấm `--good` 8px, quầng thở 2s; đứng yên khi giảm chuyển động |
| `.card` | `<section class="card" aria-labelledby>` > `.card__head` (`h2.card__title`, `p.card__desc`) | Kính, bo `--r-lg`, padding 18 20 20; dưới 761px padding 16, bo 24px |
| `.btn` | `<button class="btn">` hay `<a>`, icon `svg.btn__icon` | Cao 40px. `--primary` nền `--accent-grad`, rê chuột `--accent-hi`; `--sm` cao 32px; `--block` rộng hết khối chứa (nút Đăng nhập của ADM-AUTH01.6). `:disabled` hay `aria-disabled="true"` mờ 45%, không đổi khi rê chuột |
| `.icon-btn` | `<button class="icon-btn" aria-label>` > `svg.icon-btn__icon` | Tròn 42px trên kính (40px dưới 761px, vùng bấm 44px nhờ `::after`, trừ `--sm`; PCAR-170). `--flat` không kính; `--sm` 34px |
| `.switch` | `<button class="switch" role="switch" aria-checked>` > `span.switch__knob` | 46 × 28px; `aria-checked="true"` nền `--on`, núm trượt 18px. Dưới 761px vùng bấm cao 44px nhờ `::after` (PCAR-174) |
| `.pill` | `<span class="pill pill--good">` | Cao 24px, chấm 6px màu chữ. `--good`, `--warn`, `--info`, `--accent` |
| `.ptile` | `<label class="ptile">` > `input.visually-hidden[type=radio]`, `.ptile__art`, `.ptile__body` (`.ptile__eyebrow`, `.ptile__name`, `.ptile__desc`), `.ptile__foot` (pill, `.ptile__check` > `svg.ptile__check-icon`); các thẻ trong `role="radiogroup"` | `--current` viền 2px `--accent` (theme đang dùng, đổi sau khi lưu); radio được chọn thì vòng chọn nền accent có dấu tick; focus bằng phím thì viền 2px cách thẻ 2px. `.ptile__art` cao 150px (110px dưới 761px); màu ảnh xem trước do CSS module của trang đặt: `holiday-theme-picker.module.css` của `ThemeCard` (PCAR-41) |
| `.input` | `<input class="input">` | Cao 42px (44px dưới 761px, PCAR-170), bo `--r-field`. `:focus` viền 1.5px accent và quầng `--accent-soft` 4px; `aria-invalid="true"` viền `--bad`. Ở chế độ forced colors có outline. `readonly` nền `--card-3`, focus viền 1.5px `--muted` thay cho accent (ADM-FLT02.3, PCAR-177); gợi ý "vì sao không sửa được" đặt ở `.field__hint` |
| `.field` | `<div class="field">` > `label.field__label`, `input.input`, `p.field__error` > `svg.field__error-icon` (`TextField`) | Nhãn 12.5px 600 cách ô 6px. Lỗi chữ `--bad` 12.5px có icon, nối với ô qua `aria-describedby`; ô có `aria-invalid="true"` |
| `.alert` | `<p class="alert" role="alert">` > `svg.alert__icon`, chữ | Thông báo lỗi chữ `--bad` trên `--bad-soft`, bo `--r-sm` (ADM-AUTH01.5). Không có lỗi thì không render, không chiếm chỗ |
| `.seg` | `<div class="seg" role="group" aria-label>` > `button.seg__option[aria-pressed]` | Khung viên thuốc; nút cao 30px, nút `aria-pressed="true"` nền `--seg-thumb` |
| `.shell` | `<div class="shell">` > `header.top`, `main.shell__content`; đứng cạnh `.side` | Cột bên phải sidebar: cách sidebar 32px (rail: 84 + 32px, dưới 761px: 0), nội dung rộng tối đa `--max` |
| `.page-head` | `<div class="page-head">` > `h1.page-head__title`, `p.page-head__desc` (`PageHeader`) | H1 của trang (ADM-SET01.12), `clamp(28px, 2.6vw, 38px)` 600; mô tả rộng tối đa 70ch |
| `.page-head--action` | `PageHeader` với `action`: `.page-head.page-head--action` > `.page-head__main` (H1, mô tả), `.page-head__action` (một `.btn`) | Nút chính của trang ở góc phải khối tiêu đề, như "Thêm địa điểm" (ADM-ROUT03.4); dưới 761px nút xuống dưới mô tả, rộng hết khung (PCAR-83) và cao 44px (PCAR-170). `description` của `PageHeader` nhận chữ hay JSX, như câu có link ở ADM-INFO01 |
| `.drawer` | `<dialog class="drawer">` mở bằng `showModal()`, chứa một `.side` (`NavDrawer`) | Ngăn kéo từ trái dưới 761px (ADM-SET01.19), lớp mờ `--scrim`; trượt vào trong `--dur-base` |
| `.account` | `<div class="account">` > `.menu` khi mở, `button.account__button` > `.account__avatar`, `.account__text` (`.account__title`, `.account__email`), `svg.account__icon` | Khối tài khoản (ADM-SET01.8). Ở rail chỉ còn avatar, chữ ẩn khỏi mắt và giữ tên truy cập |
| `.menu` | `<div class="menu glass" role="menu">` > `.menu__label`, `button.menu__item[role=menuitem|menuitemradio]` (`svg.menu__icon`, `svg.menu__check`), `.menu__separator` | Menu nổi trên khối. Nền `--glass-solid` trên `--bg`, không phải `--glass-hi` như design.md: trong kính của `.side`, blur của menu không xuyên qua sidebar nên chữ phía dưới lộ ra. `aria-checked="true"` chữ `--accent-text` |
| `.auth` | `<main class="auth">` > `.card.auth__card` > `.auth__brand` (`.auth__brand-name`, `.auth__brand-tagline`), `h1.auth__title`, `form.login-form`, `.auth__lang` | Trang đăng nhập (ADM-AUTH01), không có khung: thẻ kính rộng tối đa 400px ở giữa nền tường; dưới 761px rộng hết màn hình trừ lề 14px. Các phần cách nhau 16px; wordmark như `.side__brand-name`, H1 20px 600 |
| `.page-alone` | `<main class="page-alone">` (`ErrorFallback` với `standalone`) | Trang lỗi khi chính khung cũng hỏng: không sidebar, padding 32 28px (24 14px dưới 761px), rộng tối đa `--max` |
| `.visually-hidden` | Ở `global.css`, `@layer utilities` | Ẩn khỏi mắt, giữ cho trình đọc màn hình và bàn phím |

### Component của các trang tuyến, địa điểm và tỷ giá (PCAR-52)

PCAR-54 thêm theo các mục "mới" của mục Design System, app admin, trong [design.md của PCAR-52](../specs/PCAR-52/design.md). Không thêm token nào: mọi giá trị lấy từ các token ở trên, ở cả sáng và tối.

| Class | Markup | Trạng thái |
|---|---|---|
| `.textarea` | `<textarea class="textarea" rows>` trong `.field` | Như `.input`: nền `--input-bg`, bo `--r-field`, cao tối thiểu 42px, focus và `aria-invalid="true"` như `.input`. Cao theo `rows` (3 dòng cho Meta description, 6 cho Đoạn giới thiệu); kéo giãn theo chiều dọc |
| `.select` | `<select class="select">` gốc trong `.field` | Như `.input`, cao 42px; dưới 761px cao 44px (PCAR-174); mũi tên vẽ bằng gradient màu `--muted` ở cuối ô, chừa 36px. Ở chế độ forced colors dùng lại mũi tên gốc |
| `.field__head`, `.field__counter` | `.field` > `.field__head` (`label.field__label`, `span.field__counter`), rồi ô | Bộ đếm ký tự ở cuối hàng nhãn, 12.5px 600 `--muted`, số cùng độ rộng. `--over` màu `--bad`; markup thêm chữ "Quá dài", không chỉ đổi màu. Bộ đếm là `aria-live="polite"` chỉ khi vượt giới hạn (ADM-ROUT02.20) |
| `.field__control`, `.field__suffix` | `.field` > `.field__control` > `input.input`, `span.field__suffix[aria-hidden]` | Hậu tố "km", "phút", "₫" trong ô, bên phải, `--muted` 600; ô chừa 52px bên phải. Hậu tố ẩn khỏi trình đọc màn hình, nên đưa nó vào tên truy cập của ô, như "Quãng đường, km" (ADM-ROUT02.9) |
| `.field__prefix` | `.field__control` > `span.field__prefix[aria-hidden]`, `input.input` | Phần đầu cố định của giá trị, "+" hay "m.me/", trong một hộp nền `--card-2` dính liền ô (ADM-SET03.2, PCAR-174). Ẩn khỏi trình đọc màn hình, nên đưa nó vào tên truy cập của ô, như "WhatsApp, +" |
| `.field__hint` | `p.field__hint` dưới ô, nối qua `aria-describedby` | Dòng gợi ý 12.5px `--muted`, như "Web hiện ≈ 3 giờ" |
| `.tabs` | `LanguageTabs`: `.tabs` > `.tabs__list[role=tablist]` > `button.tabs__tab[role=tab]` (`span.tabs__code`, `span.tabs__mark`), rồi các `.tabs__panel[role=tabpanel]` | Thanh tab trong khung của `.seg`; tab cao 30px, mã 12.5px 700. Tab đang chọn (`aria-selected="true"`) nền `--seg-thumb` như nút đang chọn của `.seg`. Dấu trạng thái 14px: `--complete` dấu tick `--good`, `--incomplete` vòng rỗng `--muted`, `--error` icon `alertCircle` `--bad`. Thanh cuộn ngang khi không vừa, không xuống dòng; vòng focus nằm trong tab để không bị cắt. Panel có `hidden` thì ẩn. Dưới 761px tab cao 44px, khe 4px, padding ngang 8px: sáu tab vừa màn hình 390px (ADM-INFO02.2, PCAR-170) |
| `.page-tabs` | `InfoPageTabs`, `FleetTabs` (ADM-FLT01.2, ADM-FLT03.2): `<nav class="page-tabs" aria-label>` > `a.page-tabs__tab` (`span.page-tabs__count`) | Tab giữa các trang của một mục sidebar, mỗi tab là một link có URL riêng (ADM-INFO01.2, PCAR-170); `.tabs` thì đổi panel trong cùng một trang. Cao 44px, chữ `--fs-base` 600 `--ink-2`, vạch dưới `--line-2`; trang đang xem (`aria-current="page"`) chữ `--ink`, gạch dưới 2px `--accent`. Số đếm là viên `--card-3` 20px, đọc qua `aria-label` của link, như "Câu hỏi thường gặp, 12 câu hỏi" |
| `.upload` | `.upload` > `.upload__preview` (`img.upload__image`, hay `.upload__empty` > `svg.upload__empty-icon` và chữ), `.upload__body` (`.upload__actions` với `.btn` và `.btn--flat`, `p.upload__hint`) | Ảnh xem trước 160 × 120px bo `--r-md`, nền `--card-3`; chưa có ảnh thì icon `image` và chữ "Chưa có ảnh…" màu `--muted`. Dưới 761px nút (cao 44px, PCAR-170) và dòng giới hạn xuống dưới ảnh. Ô file gốc nằm trong `.visually-hidden`, lỗi dùng `.field__error` (ADM-ROUT02.14). Component `ImageUpload` ở `src/features/images/components/image-upload.tsx`, logic ở `use-image-upload.ts` bên cạnh: xem trước từ file, tải lên ngay khi chọn, dòng hướng dẫn và chữ lỗi của NFR13 (ADM-ROUT04.8). Prop `fieldError` là lỗi của form ở ô này, như thiếu ảnh, hiện khi không có file nào bị từ chối. `useImageUpload` nhận `source` khi ảnh nằm nơi khác kho ảnh của web: `uploadPath` và component vẽ ảnh đã lưu, như `DRIVER_PHOTO_SOURCE` của ảnh chân dung (PCAR-194). Prop `frame` đổi khung xem trước (PCAR-177): `round` là `.upload--round`, hình tròn 140px cho ảnh chân dung (ADM-FLT04.2); `wide` là `.upload--wide`, 16:10 rộng 200px cho ảnh xe (ADM-FLT02.2); `whole` là `.upload--whole`, cả ảnh rộng 132px, cao theo ảnh, trên nền `--qr-ground` cho mã QR (ADM-SET03.3, PCAR-174); không truyền thì 160 × 120px như cũ. Prop `hint` và `removeLabel` thay dòng giới hạn và chữ của nút xóa. `useImageUpload(saved, { keepsImage: true })` giữ ảnh đang dùng khi file mới bị từ chối |
| `.rows` | `<ul class="rows">` trong `.card` > `li.rows__item` (`a.rows__title`, `.rows__meta`, pill…) | Mỗi dòng một hàng lưới, cột do trang đặt bằng `--rows-columns` trong CSS module của nó (mặc định `minmax(0, 1fr) auto`), padding 12px 0, vạch `--line` giữa các dòng. `.rows__title` 14px 600 `--ink`, gạch chân khi rê chuột nếu là link; `.rows__meta` 12.5px `--muted`; `.rows__item--muted` tên màu `--muted` (tuyến hay tour Ẩn). Dưới 761px mỗi dòng thành khối dọc, mỗi phần giữ bề rộng của nó |
| `.btn--danger` | `<button class="btn btn--danger">` | Nền `--bad-soft`, chữ `--bad`, viền 1px `--bad`; rê chuột nền đậm hơn. Không dùng accent. Dùng cho "Xóa địa điểm" và nút "Xóa" của `.dialog` |
| `.btn--flat` | `<button class="btn btn--flat">` | Nút không nền, không viền, rê chuột nền `--card-2`: "Xóa ảnh" của `.upload` |
| `.back-link` | `<a class="back-link">` > `svg.back-link__icon` (`arrowLeft`), chữ | Link quay về danh sách, trên H1 (ADM-ROUT02.3, ADM-ROUT04.3): 13.5px 600 `--accent-text`, icon 16px, vùng bấm cao 44px; gạch chân khi rê chuột (PCAR-83) |
| `.dialog` | `ConfirmDialog`: `<dialog class="dialog" role="alertdialog">` mở bằng `showModal()` > `h2.dialog__title`, `p.dialog__desc`, `.dialog__actions` | Rộng tối đa 420px ở giữa màn hình, nền `--glass-solid` có blur, bo `--r-lg`, bóng `--shadow-lg`; lớp mờ `--scrim` như `.drawer`; hiện ra trong `--dur-base`. Nút xếp bên phải, Hủy trước |
| `.dialog--form` | `<dialog class="dialog dialog--form">` > `form` > `.dialog__head` (`h2.dialog__title`, `.icon-btn.icon-btn--flat`), các ô, `.dialog__foot` (`.btn--danger.dialog__danger`, `.btn`, `.btn--primary`); mở bằng `useConfirmDialog` | Hộp có form (ADM-INFO03.5, PCAR-162): rộng tối đa 680px, cách mép màn hình 14px, bo `--r-xl`; cao hơn cửa sổ thì cuộn trong hộp. Chân có vạch `--line`, nút xóa ở bên trái, Hủy và Lưu bên phải. Dưới 761px nút của mọi `.dialog` cao 44px. Hộp hỏi chồng lên nó đặt cạnh, không đặt trong |
| `.chips`, `.chip` | `<div class="chips" role="group" aria-label>` > `button.chip[aria-pressed]` > chữ, `span.chip__count` | Nút lọc một danh sách (ADM-INFO03.2, PCAR-162): viên 32px, chữ 12.5px 600 `--ink-2`, viền `--line-2`, số đếm trên `--card-3`; hết chỗ thì xuống dòng. Đang chọn (`aria-pressed="true"`): nền `--accent-grad`, chữ `--accent-ink`. Nền đặc như `.note`, vì nằm thẳng trên quầng màu. Dưới 761px vùng bấm 44px nhờ `::after` |
| `.skeleton` | `<span class="skeleton">` trong khối có `aria-busy="true"`; `.skeleton--row` cho một dòng của `.rows` | Thanh nền `--card-3`, bo `--r-sm`, cao 16px (dòng: 42px); nhấp nháy độ mờ 1.4s; đứng yên khi giảm chuyển động |
| `.alert-summary` | `<div class="alert alert-summary" role="alert" tabindex="-1">` > `p.alert-summary__title`, `ul.alert-summary__list` > `li` > `a[href="#<id của ô>"]` | `.alert` xếp dọc: dòng đậm "Có 2 lỗi, chưa lưu.", rồi mỗi lỗi một link tới ô sai. Lưu không được thì script đưa focus vào đây; vòng focus 2px `--bad` hiện cả khi bấm chuột (ADM-ROUT02.5). Dưới 761px mỗi link cao 44px (PCAR-176) |
| `.save-bar` | `SaveBar`: `<div class="save-bar glass">`, con cuối của `form` > `p.save-bar__status[role=status]`, `.btn`, `.btn.btn--primary`; lỗi là `p.alert.save-bar__error` ở hàng đầu | Dính cách đáy 16px (dưới 761px: 14px, cộng vùng an toàn của iPhone), viên `--r-pill` (dưới 761px bo 22px, có lỗi thì `--r-lg`). Nền `--glass-solid`, không phải `--glass`: ảnh của form trôi dưới kính trong sẽ kéo chữ `--muted` xuống dưới 4.5:1. `:root` có `scroll-padding-bottom`, nên ô đang focus dừng trên thanh (PCAR-155). Dưới 761px nút cao 44px (PCAR-170) |

### Component của các trang đội xe (PCAR-154)

PCAR-177 thêm theo các mục "mới" của mục Design System, app admin, trong [design.md của PCAR-154](../specs/PCAR-154/design.md), trừ phần đã có (`SaveBar`) và tab cấp trang (PCAR-161). Không thêm token nào. Test `components.css (PCAR-154)` kiểm chữ đạt 4.5:1 ở cả bốn tổ hợp theme, trên tường và trên mọi quầng màu nằm sau kính của `.card`.

| Class | Markup | Trạng thái |
|---|---|---|
| `.choices`, `.choice` | `<ul class="choices">` trong `fieldset` có `legend` > `li` > `label.choice` > `input.choice__input[type=checkbox]`, chữ | Ô chọn có viền (ADM-FLT02.5, ADM-FLT04.6): cả ô cao tối thiểu 44px bấm được, nền `--card`, viền `--line-2`, bo `--r-field`; `.choice__input` 18px màu `--accent`. Một cột; `.choices--two` hai cột từ 761px. Focus vẽ quanh cả ô. Tên ngôn ngữ viết bằng chính ngôn ngữ đó thì có `lang` |
| `.consent` | `<label class="consent">` > `input.consent__input[type=checkbox]`, `span` chứa câu | Ô đồng ý mà trang phụ thuộc vào (ADM-FLT04.7): nền `--warn-soft`, chữ `--ink` 12.5px 600. `aria-invalid="true"` trên ô chọn thì cả khối viền `--bad`; câu lỗi là `.field__error` ở dưới |
| `.note` | `<p class="note">` > `svg.note__icon` (`info`), `span` chứa câu | Ghi chú thông tin (ADM-FLT04.11): nền `--info-soft`, chữ `--ink-2` 12.5px 500, icon `--info`. Dưới `--info-soft` là nền đặc như `.menu`: quầng màu sau kính của `.card` sẽ kéo chữ xuống dưới 4.5:1 |
| `.rows__media`, `.rows__text` | `.rows__item` > `.rows__media` > `.thumb`, `.rows__text` (`.rows__title`, `.rows__meta`) | Ô danh sách có ảnh (ADM-FLT01.3, ADM-FLT03.3): ảnh rồi tên, cách nhau 12px; tên dài xuống dòng |
| `.thumb` | `<img class="thumb" alt="">`, hay `<span class="thumb" aria-hidden="true">` > `svg.thumb__icon` khi chưa có ảnh | 64 × 44px bo `--r-sm`, icon `image`; `.thumb--round` tròn 44px, icon `user`. Nền `--card-3`, icon `--muted` |
| `.lang-codes`, `.lang-code` | `<span class="lang-codes" role="img" aria-label="Đã có mẫu xe: English, Tiếng Việt; chưa có: …">` > `span.lang-code` ("EN") | Nhóm mã ngôn ngữ; tên truy cập của nhóm đọc đủ tên ngôn ngữ. `.lang-code` là ngôn ngữ tài xế nói được: cao 24px, nền `--card-3`. `.lang-code--done` đã có nội dung: cao 22px, nền `--good-soft`, chữ `--good`. `.lang-code--todo` chưa có: không nền màu, viền `--line-2`, chữ `--muted`, nên không chỉ khác màu. Nền đặc như `.note` |

### LanguageTabs

`<LanguageTabs label tabs selected onSelect renderPanel />`: mẫu Tabs của ARIA, kích hoạt tự động.

- `tabs`: mỗi ngôn ngữ một mục, `value` (như `vi`, cũng là `lang` của panel), `code` (như `VI`), `name` (tên đầy đủ viết bằng chính ngôn ngữ đó, như `Tiếng Việt`), `status` (`complete` hay `incomplete`), `statusLabel` (chữ đã dịch, như "Đã đăng", "Nháp" hay "Có tên"), `invalid` (có ô sai).
- Tên truy cập của tab: `<name>, <statusLabel>`, thêm ", có lỗi" khi `invalid`, như "Tiếng Việt, Đã đăng, có lỗi". Chữ "có lỗi" ở khóa `languageTabs.invalid` của hai file ngôn ngữ.
- `selected` do form giữ, để tóm tắt lỗi mở đúng tab của ô sai rồi đưa focus vào ô đó.
- Mũi tên trái, phải đổi tab và quay vòng ở hai đầu, Home về tab đầu, End về tab cuối; focus đi theo tab được chọn. Chỉ tab đang chọn có `tabindex="0"`.
- Mọi panel nằm trong trang, panel không chọn có `hidden`, nên đổi tab không mất chữ đã nhập. Mỗi panel có `lang` của ngôn ngữ của nó, `aria-labelledby` trỏ về tab.

### ConfirmDialog

`<ConfirmDialog open title description confirmLabel cancelLabel pending onConfirm onCancel />`: hộp thoại xác nhận một việc không hoàn tác được.

- Chủ của nó giữ `open`. Mở thì nhớ phần tử đang có focus (nút đã mở hộp), gọi `showModal()` và đưa focus vào nút Hủy (khóa `confirmDialog.cancel`, hay `cancelLabel` khi "Hủy" không rõ nghĩa, như "Ở lại").
- Tab và Shift+Tab quay vòng trong hộp. Esc, nút Hủy, hay trình duyệt tự đóng hộp đều gọi `onCancel`; khi `open` thành `false` hộp đóng và focus trở về nút đã mở nó.
- `title` là tên truy cập, `description` là mô tả truy cập. Nút xác nhận là `.btn--danger`; khi `pending` nó có `aria-disabled="true"`, vẫn nhận focus, và bấm không làm gì, để việc không chạy hai lần.

`useConfirmDialog<HTMLSelectElement>(open, onCancel)` cho một `<dialog>` có form cùng cách mở, đóng, Tab và Esc: gắn `dialogRef` vào hộp, `initialFocusRef` vào ô nhận focus đầu tiên (`FaqDialog`, ADM-INFO03.5, PCAR-162).

### SaveBar

`<SaveBar unsaved unsavedLanguages savedAt saving held error errorAction onDiscard />`: con cuối của một `form`; nút "Lưu" submit form đó.

- Trạng thái: "Đã lưu lúc 10:42" từ `savedAt`; "Có thay đổi chưa lưu ở EN, VI" khi `unsaved`, với mã các ngôn ngữ ở `unsavedLanguages` (bỏ trống thì "Có thay đổi chưa lưu"). Chữ ở khóa `saveBar` của hai file ngôn ngữ.
- "Hủy thay đổi" chỉ có khi `unsaved`; bấm thì gọi `onDiscard` và focus chuyển sang "Lưu", vì nút này biến mất cùng thay đổi.
- `saving` khóa cả hai nút và đổi chữ thành "Đang lưu…"; `held` chỉ khóa "Lưu", như khi ảnh đang tải lên. Khóa bằng `aria-disabled`, nút vẫn giữ focus.
- `error` là câu lỗi đã dịch của trang, đọc ngay (`role="alert"`); `errorAction` là nút đi cùng nó khi bấm "Lưu" lần nữa không giúp gì, như "Tải lại" của danh sách đã cũ (PCAR-162). Lỗi từng ô vẫn ở `.alert-summary` đầu form.

### MarkdownField, MarkdownPreview

`<MarkdownField id label hint locale value mode error onMode onChange />` (`src/features/info-pages/components/markdown-field.tsx`, logic ở `use-markdown-field.ts`, ADM-INFO02.5, PCAR-170): ô nội dung Markdown rút gọn của một ngôn ngữ, với thanh công cụ và chế độ xem trước.

- Thanh công cụ là `role="toolbar"`: H2, H3, đậm, danh sách, danh sách số, link. Một điểm dừng Tab, mũi tên trái, phải, Home, End đi giữa các nút.
- Nút sửa chữ đang chọn, rồi trả focus và vùng chọn về ô. Phép sửa là hàm thuần ở `model/markdown-format.ts`.
- `mode` do form giữ, để lỗi của ô mở lại chế độ soạn trước khi đưa focus vào.
- `MarkdownPreview` dựng phần tử React từ `model/parse-markdown.ts`, không dùng HTML thô: thẻ HTML người dùng gõ hiện thành chữ. `{brand}` thành tên thương hiệu; link trỏ tới web theo ngôn ngữ của nội dung.

### BrandPreview

`<BrandPreview brandName />` (`src/features/brand/components/brand-preview.tsx`, ADM-SET04.5, PCAR-176): header của web và một kết quả Google với tên đang gõ.

- Là bản vẽ, không bấm được: `aria-hidden`, và trình đọc màn hình đọc câu "Xem trước với tên: <tên>" thay cho nó.
- Chữ cuối của tên màu xanh như wordmark của web (`splitWordmark` ở `model/brand-rules.ts`). Tiêu đề ghép như web ghép thật: `<trang> · <tên>`.
- Tên miền lấy từ `runtime-config.json`; không có thì bỏ phần đó. Chữ mẫu là bản tiếng Anh của web, ở khóa `sample` của `brand.json`.

### Ngày và giờ

`formatDay(iso, locale, timeZone?)` và `formatDayTime(iso, locale)` ở `src/lib/i18n/format-date.ts` (PCAR-170): ngày theo ngôn ngữ của admin, như `27/12/2026` hay `27 Dec 2026`. Không có `timeZone` thì theo máy đang xem; ngày hiện trên web dùng `VIETNAM_TIME_ZONE`.

### useUnsavedGuard

`<ConfirmDialog {...useUnsavedGuard(unsaved)} />`, đặt ngoài `.card`: khi `unsaved`, link, nút Back hay lệnh chuyển sang trang khác của admin mở hộp "Bỏ thay đổi chưa lưu?" ("Ở lại", "Bỏ thay đổi"); đóng hay tải lại tab thì trình duyệt tự hỏi (`beforeunload`). Tham số `ownPath` là địa chỉ mà cùng form đó tiếp tục, như của một tài xế vừa thêm: chuyển tới đó thì không hỏi (PCAR-194). Chữ ở khóa `unsavedGuard`.

- Chuyển trong cùng trang (`#ô` của tóm tắt lỗi, tham số của URL) không hỏi.
- Đường về trang đăng nhập không hỏi: phiên đã hết thì không còn trang để ở lại.
- Cần data router (`useBlocker`), nên test render nó bằng `renderWithRouter`.

Kính thành nền đặc `--glass-solid` khi trình duyệt không có `backdrop-filter` (`@supports not`) hay máy bật giảm độ trong suốt (`prefers-reduced-transparency: reduce`). Khi máy bật giảm chuyển động, mọi transition và animation kết thúc ngay.

## Font

Zalando Sans variable, trục độ đậm 400–800, SIL Open Font License 1.1. Admin tự host font, không qua gói npm và không gọi Google lúc chạy: Vite băm tên file và đưa vào `dist/assets/`, nên CSP `font-src 'self'` đủ.

| Mục | Giá trị |
|---|---|
| Nguồn | CSS2 API của Google Fonts, `https://fonts.googleapis.com/css2?family=Zalando+Sans:wght@400..800`, file woff2 ở `https://fonts.gstatic.com/s/zalandosans/v3/` |
| Bản | `v3` |
| Ngày lấy file | 2026-12-06 |
| Giấy phép | `OFL.txt` từ `https://raw.githubusercontent.com/google/fonts/main/ofl/zalandosans/OFL.txt` (repo `google/fonts`, `ofl/zalandosans/OFL.txt`), cùng ngày |

| File | Subset | Cỡ | SHA-256 |
|---|---|---|---|
| `zalando-sans-latin.woff2` | latin | 38 204 byte | `6de13a5606c99a17d1dffa97332547e4a2a6985e3607eeb7913c5a6afce54130` |
| `zalando-sans-latin-ext.woff2` | latin-ext | 18 664 byte | `293a2d58f4b7d812a5ababe0998fc1950bec1631c653690d77bda9c1c1e55fe1` |
| `zalando-sans-vietnamese.woff2` | vietnamese | 9 220 byte | `3871047a328c4fbbc499fa2e01990546df22dc3430aa941a307f17e629008739` |
| `OFL.txt` | | 4 425 byte | `411a22de2734b25584e4764f7212b004f241181ac04944a3bcee0e0371afe547` |

Ba file giữ nguyên như Google phát hành, chỉ đổi tên file: không cắt subset, không sửa. "Zalando" là Reserved Font Name của OFL, nên bản đã sửa không được mang tên đó. Mỗi `@font-face` ở `global.css` chép `unicode-range` mà CSS2 API trả, với `font-weight: 400 800` và `font-display: swap`; trang chỉ tải file có ký tự nó hiện, như latin và vietnamese cho trang tiếng Việt.

Đổi bản font là chép lại cả bốn file: gọi CSS2 API ở trên với user agent của một trình duyệt mới (để nhận woff2), tải ba URL `fonts.gstatic.com` mà nó trả cùng `OFL.txt`, đặt tên như bảng trên, chép `unicode-range` mới vào `global.css`, và sửa bảng này: bản, ngày, cỡ, SHA-256.
