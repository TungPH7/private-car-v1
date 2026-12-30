# Design system của web: Lantern Drivers Web

Design system "Lantern Drivers Web" (Liquid Glass riêng) của app `apps/web`. Giá trị lấy từ mục Design System của [docs/specs/PCAR-8/design.md](../specs/PCAR-8/design.md), và của [docs/specs/PCAR-52/design.md](../specs/PCAR-52/design.md) cho thanh nhắn tin, danh sách tuyến và trang tuyến (PCAR-53), và của [docs/specs/PCAR-104/design.md](../specs/PCAR-104/design.md) cho trang tour và trang thuê xe theo giờ (PCAR-107), và của [docs/specs/PCAR-140/design.md](../specs/PCAR-140/design.md) cho trang tuyến vẽ lại và giá "VND" (PCAR-141), và của [docs/specs/PCAR-152/design.md](../specs/PCAR-152/design.md) cho nút nổi, bảng chọn app và các trang thông tin (PCAR-155), và của [docs/specs/PCAR-154/design.md](../specs/PCAR-154/design.md) cho trang Đội xe và trang Tài xế (PCAR-177); cách đặt theme theo [ADR-0003](../adr/0003-css-tokens-and-themes.md). Mã màn hình ở [screens.md](screens.md).

## Files

| File | Nội dung |
|---|---|
| `apps/web/src/styles/tokens.css` | Mọi token: màu, chữ, khoảng cách, bo góc, bóng, blur, kích thước, chuyển động. Chỗ duy nhất có mã màu. Ba kiểu chữ riêng của trang Đội xe và trang Tài xế có token ở `fleet.css`. |
| `apps/web/src/styles/base.css` | Reset, kiểu chữ của trang, font và nhịp chữ của tiếng Hàn, Nhật, Trung. |
| `apps/web/src/styles/components.css` | Các class `ld-*` dùng chung, nạp ở mọi trang. |
| `apps/web/src/styles/routes.css` | Các class `ld-*` chỉ danh sách tuyến và trang tuyến dùng (PCAR-52, PCAR-140). Chỉ `src/app/[locale]/routes/layout.tsx` import nó, nên trang chủ không mang nó (mục Route pages). |
| `apps/web/src/styles/trips.css` | Các class `ld-*` chỉ trang tour và trang thuê xe theo giờ dùng (PCAR-104). Chỉ `layout.tsx` của `src/app/[locale]/day-trips` và của `src/app/[locale]/hourly-car-hire` import nó, sau `routes.css`, nên trang chủ và trang tuyến không mang nó (mục Day trip pages). |
| `apps/web/src/styles/info.css` | Các class `ld-*` chỉ bảy trang thông tin dùng (PCAR-152). Chỉ `layout.tsx` của các trang đó import nó (mục Information pages). |
| `apps/web/src/styles/chooser.css` | Các class `ld-chooser` (PCAR-152). Chỉ `chat-sheet.tsx` import nó, nên nó về cùng chunk của bảng chọn app, sau khi trang đã tải. |
| `apps/web/src/styles/fleet.css` | Ba kiểu chữ `ld-*` chỉ trang Đội xe và trang Tài xế dùng (PCAR-154), và token của chúng. Chỉ `layout.tsx` của hai trang đó sẽ import nó (mục Fleet pages). |
| `apps/web/src/components/icon.tsx` | Icon dùng chung (mục Icons). |
| `apps/web/src/components/breadcrumb.tsx` | Dòng "Home / …" trên tiêu đề của trang thông tin (mục Breadcrumb, PCAR-155). |
| `apps/web/src/components/markdown.tsx`, `apps/web/src/lib/markdown/` | Đọc và vẽ Markdown ngắn của admin (mục Markdown, PCAR-155). |
| `apps/web/src/components/media-image.tsx` | Ảnh của api qua `next/image`, và ảnh giữ chỗ `ld-photo` khi chưa có ảnh (mục Image of the api, PCAR-62). |
| `apps/web/src/config/fonts.ts` | Zalando Sans qua `next/font/google`, font của mọi trang. |
| `apps/web/src/app/[locale]/layout.tsx` | Nạp ba file CSS theo thứ tự trên, đặt class font của Zalando Sans lên `<html>`. |
| `apps/web/src/styles/design-system.test.ts` | Kiểm bốn tổ hợp theme, tương phản WCAG AA (cả chữ trên kính lỏng và chữ trắng trên `--photo-shade`), token chưa khai, mã màu ngoài `tokens.css`, ngân sách CSS của trang chủ (NFR4 của PCAR-8), và danh mục này. |

## How to use

- **Thứ tự lớp.** Mỗi file mở đầu bằng `@layer reset, tokens, base, components, utilities;`. CSS module của một component không nằm trong lớp nào, nên thắng các class `ld-*` khi cần chỉnh riêng.
- **Chỉ dùng token.** Component lấy màu, cỡ, bo góc, bóng và thời lượng từ `var(--…)`; không viết mã màu hay giá trị px của thiết kế. Thêm màu mới là thêm token vào `tokens.css` trước, có giá trị cho cả sáng và tối. Test `design-system.test.ts` chặn mã màu ngoài `tokens.css` và token chưa khai.
- **Đơn vị.** Cỡ chữ, khoảng cách và chiều cao control tính bằng `rem` (1rem = 16px), để theo cỡ chữ người xem chọn; bo góc, viền, bóng và blur bằng `px`.
- **CSS module cạnh component** giữ bố cục riêng của màn hình (header, hero, footer…), và dùng class `ld-*` cho phần mọi màn hình dùng chung.
- **Icon** là SVG nội tuyến, `aria-hidden="true"`, nét `currentColor`; class `ld-*` đặt cỡ của nó. Icon dùng chung ở `icon.tsx` (mục Icons).
- **CSS của một nhóm trang** mà trang chủ không dùng nằm ở file riêng, layout của nhóm đó import, như `routes.css`. Với CSS nội tuyến (ADR-0007) mọi file mà layout và page import đều vào `<style>` của trang, nên file nào trang chủ import cũng tính vào ngân sách 30 KB của NFR4. Test `CSS of the home page` đi theo import của `layout.tsx` và `(marketing)/page.tsx`, nén các file CSS chạm tới, và chặn khi quá 30 KB hay khi `routes.css` hay `trips.css` lọt vào (`info.css` và `fleet.css` thì test `info.css (PCAR-152)` và `fleet.css (PCAR-154)` chặn); test `CSS of the route pages` chặn `trips.css` lọt vào trang tuyến.

## Themes

Hai thuộc tính độc lập trên `<html>` cho bốn tổ hợp (ADR-0003):

| Thuộc tính | Giá trị | Ai đặt |
|---|---|---|
| `data-mode` | `light`, `dark` | next-themes (`attribute="data-mode"`, mặc định Same as device), bằng script chạy trước khung hình đầu |
| `data-holiday` | `default`, `christmas` | Server render từ cấu hình của site; không có thuộc tính thì là `default` |

`tokens.css` có bốn khối: `:root` (sáng, Mặc định), `:root[data-mode='dark']`, `:root[data-holiday='christmas']`, `:root[data-holiday='christmas'][data-mode='dark']`. Theme dịp lễ giữ màu xanh thương hiệu, chỉ đổi nhóm accent (`--accent`, `--accent-text`, `--accent-tint`); tuyết trên ảnh hero nằm trong CSS module của hero. Thêm một theme dịp lễ là thêm hai khối `[data-holiday='<mã>']` (sáng và tối) đổi đúng nhóm accent.

`color-scheme` do next-themes đặt, nên `tokens.css` không khai.

Cấu hình next-themes nằm ở một chỗ, `apps/web/src/components/theme-provider.tsx`, với tên lựa chọn, thuộc tính và khóa localStorage ở `apps/web/src/config/theme.ts` (PCAR-21). Lựa chọn của khách (`light`, `dark`, `system`) nằm ở localStorage khóa `theme`, không cookie (NFR20). Script chặn của next-themes đứng đầu `<body>`, trước mọi nội dung, nên `data-mode` có trước khung hình đầu (AC18). Trang 404 thì Next trả khung lỗi `<html id="__next_error__">` với `<body>` rỗng, không có HTML của layout, nên `ThemeFirstFrame` (`theme-first-frame.tsx`, trong `ThemeProvider`) đặt cùng script đó (`theme-script.ts`) vào `<head>` của mọi response qua `useServerInsertedHTML`, và đặt lại `data-mode` trong layout effect khi React tự render `<html>`: trang 404 đúng theme từ khung hình đầu, cả khung trống trước khi trình duyệt render. Hai control dùng nó:

- `ThemeToggle` (`theme-toggle.tsx`, USR-HOME01.4): nút `ld-iconbtn ld-iconbtn--ghost` của header, chuyển giữa Light và Dark theo theme đang hiện. Icon đổi bằng CSS theo `data-mode` (`theme-toggle.module.css`: mặt trăng khi sáng, mặt trời khi tối), nên đúng từ khung hình đầu; `aria-label` "Switch to dark mode" hay "Switch to light mode" (chuỗi `Theme.switchToDark`, `Theme.switchToLight`) theo theme từ lúc hydrate.
- `ThemeSwitcher` (`theme-switcher.tsx`, USR-HOME01.20): `ld-seg` với Light, Dark, Same as device (chuỗi `Theme.light`, `Theme.dark`, `Theme.system`, nhãn nhóm `Theme.label`). Nút của lựa chọn đã lưu có `aria-pressed="true"` từ lúc hydrate; HTML của server không nhấn nút nào, vì server không biết lựa chọn.

Icon mặt trời, mặt trăng và màn hình ở `theme-icons.tsx`.

## Fonts

| Font | Cách tải | Dùng ở |
|---|---|---|
| Zalando Sans variable (SIL OFL 1.1) | `fonts.ts`: `next/font/google`, `subsets: ['latin']`, `display: 'optional'`, `adjustFontFallback: false`, `fallback: []`. Chỉ file latin được preload (qua header `Link` của response); latin-ext và vietnamese tải theo `unicode-range` | Mọi trang; biến `--font-zalando-sans` |
| Zalando Sans Fallback | `base.css`: `@font-face` trên `local('Arial')`, chỉnh theo số đo của Zalando Sans | Mọi chồng font, ngay sau Zalando Sans; vẽ cả trang khi Zalando Sans chưa có lúc trang vẽ lần đầu |

Next tải file font lúc build và phục vụ từ chính origin của web, nên trình duyệt không gọi Google và CSP giữ `font-src 'self'`. Khi biến của một font chưa có, chồng font rơi về tên font rồi font của máy, như tên tiếng Hàn trong danh sách ngôn ngữ của trang `/en`.

Web không tải font tiếng Hàn, Nhật, Trung nào (AC16, NFR4; chủ dịch vụ chọn trên PR #21 ngày 2026-12-06). Các chồng `--font-sans-ko`, `--font-sans-ja`, `--font-sans-zh` dùng Zalando Sans cho chữ Latin và số, rồi font CJK của máy, theo thứ tự: iOS và macOS, Windows, rồi Android (Noto Sans CJK). Đừng khai font Noto trong `fonts.ts` hay module nào khác: next/font đưa CSS của mọi font mà một module khai vào CSS của mọi trang nạp module đó, và CSS của mỗi font Noto (khoảng 120 lát `unicode-range` cho mỗi cỡ đậm) nặng khoảng 60 KB sau nén. Nạp cả ba ở layout thì `/en` tải thêm khoảng 186 KB CSS, vượt ngân sách 30 KB của NFR4; nạp riêng ở trang của ngôn ngữ đó thì `/ja` chặn render thêm khoảng 30 KB CSS, rủi ro cho FCP của AC39. Ảnh chia sẻ vẫn dùng font Noto, tải ở server.

### Font dự phòng của Zalando Sans

Next 16.4.6 không có số đo của Zalando Sans trong bảng của nó, nên không tự sinh được font dự phòng (build từng báo `Failed to find font override values for font Zalando Sans`). Vì vậy `fonts.ts` tắt `adjustFontFallback`, và `base.css` khai tay face `'Zalando Sans Fallback'`: Arial được chỉnh để chiếm gần đúng chỗ của Zalando Sans, nên trang vẽ bằng font dự phòng trông gần giống trang thật. Quyết định của sa, comment trên PCAR-9. `fonts.ts` còn đặt `fallback: []`: Turbopack vẫn tra bảng số đo của Next khi `adjustFontFallback` tắt, và báo cảnh báo trên; với danh sách rỗng, nó bỏ bước tra, và biến `--font-zalando-sans` chỉ còn `'Zalando Sans'`.

| Thuộc tính | Giá trị |
|---|---|
| `src` | `local('Arial')` |
| `size-adjust` | `104.95%` |
| `ascent-override` | `91.85%` |
| `descent-override` | `23.82%` |
| `line-gap-override` | `0%` |

**Cách tính.** Chạy hàm `getFallbackMetricsFromFontFile` của `next/font/local` trong Next 16.4.6 (cùng fontkit và cùng công thức so với Arial mà Next dùng khi tự tính) trên file `zalando-sans-latin.woff2` bản v3 của Google Fonts. File đó có `unitsPerEm` 1000, ascent 964, descent -250, lineGap 0. `size-adjust` là tỉ lệ bề rộng chữ trung bình của Zalando Sans so với Arial; mỗi override là số đo chia cho `unitsPerEm` rồi chia cho `size-adjust` (964 / 1000 / 1,0495 = 91,85%; 250 / 1000 / 1,0495 = 23,82%).

**Khi nào tính lại.** Khi Google Fonts đổi bản của Zalando Sans, khi đổi font thương hiệu, hay khi đổi Arial sang font nền khác: tính lại cả bốn giá trị và sửa `base.css` cùng bảng trên. `design-system.test.ts` giữ bốn giá trị này, nên sửa test cùng lúc.

**Giới hạn.** Số đo chỉ khớp trung bình: từng chữ vẫn rộng hẹp khác nhau, nên một dòng có thể xuống dòng ở chỗ khác. Android và runner Linux không có Arial: ở đó face này bị bỏ qua và font kế tiếp của chồng hiện ra với số đo gốc.

**Vì sao `display: 'optional'` (PCAR-198).** Với `swap`, font tới sau lần vẽ đầu làm H1 của `/en` ở 412px từ 2 thành 3 dòng, đẩy thanh đặt xe xuống 40px (CLS 0,074). Vì vậy `fonts.ts` dùng `optional`, theo ghi chú của sa: file font chưa có lúc trang vẽ lần đầu thì trang đó giữ font dự phòng tới hết, còn file vào cache cho trang sau. Chữ không xê dịch dù font tới lúc nào. `e2e/font-swap.spec.ts` giữ font lại rồi so bố cục ở 6 ngôn ngữ. Đổi lại:

- khách mạng chậm có thể xem trang đầu bằng font dự phòng;
- chỉ file latin được preload, nên ở lần xem đầu `/vi` có thể vẽ chữ có dấu, như "ế", bằng font dự phòng cạnh chữ latin của Zalando Sans. Trang sau, hay khi tải lại, cả hai file đã ở cache.

`base.css` chọn chồng font theo `lang`: `:lang(ko)` dùng `--font-sans-ko`, `:lang(ja)` dùng `--font-sans-ja`, `:lang(zh)` dùng `--font-sans-zh`, cho cả trang lẫn một phần tử mang `lang` khác trang. Ở ba ngôn ngữ đó, `base.css` đặt lại token: letter-spacing của tiêu đề về 0, `--weight-extrabold` thành 700, dòng nội dung cao 1.75, eyebrow cách chữ .02em.

## Tokens

### Colours

| Token | Sáng | Tối | Dùng cho |
|---|---|---|---|
| `--bg` | #f4f8fc | #0b1220 | Nền trang |
| `--bg-alt` | #eaf1f9 | #0f1828 | Nền xen kẽ, rê chuột, khung `ld-seg` |
| `--surface` | #ffffff | #121c2e | Footer, menu, nút secondary, kính khi không blur |
| `--line` | #dce6f2 | #25334b | Viền |
| `--ink` | #0e1a2b | #eef3fa | Tiêu đề và nội dung |
| `--ink-muted` | #4a5a70 | #b4c0d3 | Mô tả |
| `--ink-faint` | #5b6b82 | #8a97ad | Nhãn nhỏ, mã ngôn ngữ, bản quyền |
| `--blue` | #0066e6 | #0066e6 | Nền nút chính |
| `--blue-hover` | #0055c4 | #0a5fd0 | Nút chính khi rê chuột |
| `--on-blue` | #ffffff | #ffffff | Chữ trên `--blue` |
| `--blue-text` | #0066e6 | #6aaeff | Link, chữ cuối của wordmark, mục đang chọn |
| `--blue-strong` | #0055c4 | #8cc0ff | Chữ của chip |
| `--blue-tint` | #e6f0ff | #15294a | Nền chip, ghost khi rê chuột |
| `--blue-bright` | #0070f8 | #4d9cff | Chỉ cho chữ từ 24px, như "Central Vietnam" |
| `--sky` | #00a0f0 | #38bdf8 | Nét đứt giữa các bước của `ld-step` (PCAR-140); chỉ trang trí, không cho chữ |
| `--accent` | #ff7a1a | #ff8a3d | Gạch chân chữ nhấn, ngôi sao; không đặt chữ lên accent |
| `--accent-text` | #c2410c | #ffa766 | Chữ màu accent |
| `--accent-tint` | #fff3e8 | #3a2416 | Nền nhạt màu accent |
| `--glass` | #ffffff80 | #121c2eb8 | Nền của `ld-glass` |
| `--glass-sheen` | #ffffff73 | #ffffff14 | Ánh sáng trên kính; nền `ld-iconbtn--ghost` khi rê chuột |
| `--glass-thick` | #ffffffe6 | #121c2eeb | Nền của `ld-glass-thick` |
| `--rim-low` | #ffffffb3 | #ffffff33 | Viền sáng của kính: 1px đều bốn cạnh, một màu (2026-12-08, thay cho vệt sáng trên và dưới của `--glass-edge` cũ) |
| `--scrim` | #0e1a2b59 | #00000080 | Lớp mờ sau menu mobile |
| `--glass-liquid` | #ffffff66 | #121c2eb8 | Nền của `ld-glass-liquid`, thanh nhắn tin (PCAR-52) |
| `--liquid-sheen` | #ffffff8c | #ffffff1a | Ánh sáng trên kính lỏng; nền ô của thanh nhắn tin khi rê chuột, nền vòng icon và nút tròn của thanh |
| `--rim` | #fffffff2 | #ffffff59 | Điểm sáng nhất của viền `ld-glass-liquid` (góc trên trái, góc dưới phải), vệt sáng trên vòng icon |
| `--photo-shade` | `linear-gradient(to top, #0e1a2bd9 0%, #0e1a2bb8 40%, transparent 78%)` | Như sáng | Lớp tối dần dưới chữ trắng của thẻ tuyến (mục Route card) |
| `--photo-sea` | Dải màu trời, biển và cát: `radial-gradient` sáng ở góc trên, rồi `linear-gradient` 180deg từ #74beff tới #e6d5b0 | Như sáng | Ảnh giữ chỗ `ld-photo` của hero, tới khi có ảnh thật (Epic F02) |
| `--snow-near` / `--snow-mid` / `--snow-far` | #ffffffe6 / #ffffffb3 / #ffffff8c | Như sáng | Ba lớp chấm tuyết trên ảnh hero của theme Giáng sinh, từ gần tới xa (mục Hero) |

Giáng sinh chỉ đổi nhóm accent:

| Token | Giáng sinh sáng | Giáng sinh tối |
|---|---|---|
| `--accent` | #e0263a | #ff5c6c |
| `--accent-text` | #b91c1c | #ff9aa5 |
| `--accent-tint` | #feecec | #3b1519 |

Chấm màu của app chat, giống nhau ở sáng và tối; logo chính thức thay chấm ở Epic F05:

| Token | Giá trị | App |
|---|---|---|
| `--chat-whatsapp` | #25d366 | WhatsApp |
| `--chat-kakaotalk` | #fee500 | KakaoTalk |
| `--chat-kakaotalk-ink` | #191919 | Icon trên chấm KakaoTalk |
| `--chat-line` | #06c755 | LINE |
| `--chat-wechat` | #07c160 | WeChat |
| `--chat-zalo` | #0068ff | Zalo |
| `--chat-messenger` | #0084ff | Messenger |
| `--chat-phone` | `var(--blue)` | Call |
| `--chat-dot-ink` | #ffffff | Icon trên các chấm khác |

Kính lỏng ở chế độ sáng lấy đúng prototype thanh tìm chuyến của PCAR-8. Ở chế độ tối, ux đề xuất và bạn đồng ý ngày 2026-12-12 (Q6 của design.md PCAR-52), trừ `--glass-liquid`: đề xuất là #121c2e99 (60%), nhưng ở đó chữ `--ink` của ô đang rê chuột chỉ còn 4.0:1 trên các mốc sáng của ảnh hero (#b5e0ff, #e6d5b0), dưới 4.5:1 của NFR24. Nên kính tối đục bằng `--glass` tối (#121c2eb8, 72%): ô thường ≥ 7.1:1, ô đang rê chuột ≥ 5.4:1 trên ảnh hero, và ≥ 4.7:1 kể cả trên nền trắng của một ảnh thật sau này. Bạn vẫn nhìn thanh ở chế độ tối trên Development trước khi lên Production.

Tương phản (WCAG AA, test kiểm ở cả bốn tổ hợp): mọi cặp chữ thường ≥ 4.5:1 (`--ink`, `--ink-muted`, `--ink-faint`, `--blue-text` trên `--bg`, `--bg-alt`, `--surface`; `--on-blue` trên `--blue` và `--blue-hover`; `--blue-strong` trên `--blue-tint`; `--accent-text` trên `--accent-tint`, `--surface` và, từ PCAR-140, `--bg-alt`), `--blue-bright` trên `--bg` ≥ 3:1 vì chỉ dùng cho chữ lớn. Thêm hai nhóm của PCAR-52: `--ink` trên `--glass-liquid`, lúc thường và lúc rê chuột (`--liquid-sheen` phủ thêm), phủ trên từng mốc màu của `--photo-sea`, trên `--bg` (chỗ ảnh mờ hết) và trên nền trắng, ≥ 4.5:1; `--on-blue` trên các mốc 0% và 40% của `--photo-shade` phủ ảnh trắng ≥ 4.5:1 (11.1:1 và 7.0:1). PCAR-155 thêm mọi chỗ mới của PCAR-152 (nút nổi, hàng của bảng chọn app, thẻ kênh, câu hỏi, link chính sách, bài Markdown): chữ ≥ 4.5:1, icon ≥ 3:1. Test đọc cặp màu từ chính các class.

### Type

| Token | Giá trị |
|---|---|
| `--font-sans` | Zalando Sans, Zalando Sans Fallback, rồi font hệ thống; trang en, vi, fr |
| `--font-sans-ko` | Zalando Sans, Zalando Sans Fallback, Apple SD Gothic Neo, Malgun Gothic, Noto Sans CJK KR, Noto Sans KR |
| `--font-sans-ja` | Zalando Sans, Zalando Sans Fallback, Hiragino Sans, Hiragino Kaku Gothic ProN, Yu Gothic, Meiryo, Noto Sans CJK JP, Noto Sans JP |
| `--font-sans-zh` | Zalando Sans, Zalando Sans Fallback, PingFang SC, Hiragino Sans GB, Microsoft YaHei, Noto Sans CJK SC, Noto Sans SC |
| `--weight-regular` / `--weight-semibold` / `--weight-bold` / `--weight-extrabold` | 400 / 600 / 700 / 800 (700 ở ko, ja, zh) |

| Kiểu chữ | Cỡ | Dòng | Cách chữ | Đậm | Dùng cho |
|---|---|---|---|---|---|
| display | `--text-display` 56px | `--leading-display` 60px | `--tracking-display` -0.025em | 800 | H1 của hero |
| display-sm | `--text-display-sm` 36px | `--leading-display-sm` 40px | `--tracking-display-sm` -0.02em | 800 | H1 của hero dưới 900px |
| h2 | `--text-h2` 32px | `--leading-h2` 38px | `--tracking-h2` -0.02em | 800 | H1 của USR-ERR01 |
| h2-sm | `--text-h2-sm` 26px | `--leading-h2-sm` 32px | `--tracking-h2-sm` -0.015em | 800 | Như h2, dưới 600px |
| h3 | `--text-h3` 22px | `--leading-h3` 28px | `--tracking-h3` -0.015em | 700 | Tên điểm dừng ở trang tuyến từ 900px, dưới đó là card-title (PCAR-140) |
| lead | `--text-lead` 18px | `--leading-lead` 29px | | 400 | Đoạn mô tả của hero |
| body | `--text-body` 16px | `--leading-body` 26px | | 400 | Nội dung, mặc định của `body` |
| body-sm | `--text-body-sm` 14px | `--leading-body-sm` 22px | | 400 | Chữ nhỏ, nút sm, chip |
| label | `--text-label` 15px | `--leading-label` 20px | | 600 | Nút, link của menu |
| eyebrow | `--text-eyebrow` 13px | `--leading-eyebrow` 18px | `--tracking-eyebrow` .08em | 700 | Nhãn viết hoa như "Error 404" |
| caption | `--text-caption` 13px | `--leading-caption` 18px | | 400 | Bản quyền, chú thích |
| card-title | `--text-card-title` 18px | `--leading-card-title` 24px | | 800 | Tên tuyến trên thẻ tuyến; 700 cho các tiêu đề H3 của trang tuyến (PCAR-52) |
| price | `--text-price` 17px | `--leading-price` 22px | | 800 | Số của giá ở `ld-vnd`, số thứ tự của `ld-step` (PCAR-140) |
| prose | `--text-prose` 17px | `--leading-prose` 28px | | 400 | Chữ của `ld-prose` từ 900px (USR-INFO05.5 của PCAR-152); dưới đó là body |
| menu-link | `--text-menu-link` 17px | `--leading-label` 20px | | 600 | Dòng của menu chính trong menu mobile, USR-HOME01.30 (PCAR-52) |
| code | `--text-code` 12px | | `--tracking-code` .04em | 700 | Mã ngôn ngữ trong `ld-menu` |
| wordmark | `--text-wordmark` 20px, `--text-wordmark-sm` 18px (thanh trên dưới 900px), `--text-wordmark-lg` 40px | 1 | `--tracking-wordmark` -0.03em | 800 | `ld-wordmark` |

Ở tiếng Hàn, Nhật, Trung (`base.css`), dòng của display, display-sm, h2, h2-sm và h3 là 1.55 lần cỡ chữ, của lead, body, body-sm và prose là 1.75. Chữ của các ngôn ngữ này chiếm trọn chiều cao của em, nên với dòng 60px cho chữ 56px thì gạch chân của cụm nhấn chạm đỉnh chữ dòng dưới (QA của PCAR-23).

### Spacing and layout

| Token | Giá trị |
|---|---|
| `--space-1` | 4px |
| `--space-1-5` | 6px |
| `--space-2` | 8px |
| `--space-3` | 12px |
| `--space-4` | 16px |
| `--space-5` | 20px |
| `--space-6` | 24px |
| `--space-8` | 32px |
| `--space-10` | 40px |
| `--space-12` | 48px |
| `--space-16` | 64px |
| `--space-20` | 80px |
| `--gutter` | Lề trang: 16px dưới 600px, 24px từ 600px, 32px từ 900px |
| `--content-max` | 1200px, cột nội dung |

Điểm ngắt: 420, 600, 900, 1200px. CSS không đọc được custom property trong `@media`, nên viết thẳng số: `(min-width: 900px)` cho thanh trên đủ menu, `(max-width: 899px)` cho bản mobile, và `(max-width: 1199px)` cho nút "Chat with us" của thanh trên chỉ còn icon. Riêng thanh nhắn tin có thêm mốc 480px, cho đệm hẹp của hai ô ở 420–479px (`ld-search__field`).

### Radii

| Token | Giá trị | Dùng cho |
|---|---|---|
| `--radius-xs` | 6px | Vòng focus của link, wordmark |
| `--radius-sm` | 12px | Dòng của `ld-menu` |
| `--radius-md` | 16px | Ô của thanh tìm chuyến |
| `--radius-lg` | 22px | `ld-menu`, tấm menu mobile |
| `--radius-xl` | 28px | Thẻ lớn, hero dạng thẻ |
| `--radius-full` | 9999px | Viên thuốc: thanh trên, nút, chip |

### Shadows and blur

| Token | Giá trị |
|---|---|
| `--shadow-sm` | 0 1px 2px #0e1a2b0f, 0 8px 24px -16px #0e1a2b40 |
| `--shadow-lg` | 0 1px 2px #0e1a2b0f, 0 20px 44px -22px #0e1a2b52 |
| `--shadow-blue` | 0 10px 22px -12px #0066e6, dưới nút chính |
| `--shadow-up` | 0 -1px 2px #0e1a2b0f, 0 -20px 44px -22px #0e1a2b52: `--shadow-lg` hắt lên trên, cho thanh liên hệ cố định ở đáy trang tuyến |
| `--liquid-depth` | Các vệt sáng bên trong kính lỏng. Sáng: inset 0 1px 0 #ffffffe6, inset 0 -1px 0 #ffffff66, inset 0 0 22px #ffffff2e, inset 0 -12px 20px -14px #ffffffa6. Tối: cùng các vệt, alpha một nửa (#ffffff73, #ffffff33, #ffffff17, #ffffff53) |
| `--focus-ring` | Khe 2px màu `--bg` rồi vòng 2px `--blue`; mọi phần tử bấm được dùng nó khi `:focus-visible` |
| `--blur-glass` | 18px, của `ld-glass` |
| `--blur-thick` | 24px, của `ld-glass-thick` |
| `--glass-saturate` | 160%, đi kèm blur |
| `--blur-liquid` | 12px, của `ld-glass-liquid` |
| `--liquid-saturate` | 180%, đi kèm `--blur-liquid` |
| `--liquid-brightness` | 1.08 ở sáng, 1 ở tối (tối không làm sáng ảnh phía sau) |

### Sizes

| Token | Giá trị | Dùng cho |
|---|---|---|
| `--control-sm` | 40px | Nút sm, `ld-iconbtn` |
| `--control-md` | 46px | Nút mặc định, `ld-chat__btn` |
| `--control-lg` | 56px | Nút lg, nút "Chat with us" của menu mobile |
| `--header-h` | 62px | Thanh trên |
| `--tap-min` | 44px | Vùng bấm tối thiểu của control nhỏ hơn |
| `--chip-h` | 34px | `ld-chip` |
| `--seg-btn` | 34px | Nút của `ld-seg` |
| `--seg-gap` | 2px | Khe giữa các nút của `ld-seg` (dưới 900px nới thành `--tap-min` − `--seg-btn`) |
| `--seg-pad` | 3px | Đệm của khung `ld-seg` |
| `--chat-h-sm` | 36px | `ld-chat--sm` |
| `--chat-dot` | 22px | Chấm của app chat |
| `--menu-min-w` | 232px | `ld-menu` |
| `--icon-xs` | 13px | Icon trong chấm app chat |
| `--icon-sm` | 16px | Icon của chip, quả địa cầu |
| `--icon-md` | 18px | Icon của nút, dấu tick của menu, icon của `ld-seg` |
| `--icon-lg` | 20px | Icon của `ld-iconbtn`, icon xe của thẻ giá |
| `--icon-xl` | 24px | Xe của `ld-timeline`, icon của trạng thái chưa có tuyến |
| `--stepper-btn` | 32px | Nút tròn − và + của `ld-stepper`, nút đổi chiều `ld-search__swap`; vùng bấm nới ra `--tap-min` |
| `--contactbar-h` | 64px | `ld-contactbar`, cộng `env(safe-area-inset-bottom)` |
| `--badge-h` | 28px | Nhãn "Airport pickup" của thẻ tuyến |
| `--timeline-dot` | 12px | Chấm của `ld-timeline` và của hành trình điểm dừng |
| `--stop-photo` / `--stop-photo-sm` | 96px / 72px (dưới 600px) | Ảnh vuông của địa điểm trong `ld-timeline` |
| `--eyebrow-dash` | 20px | Gạch accent trước `ld-eyebrow` |
| `--step-num` | 48px | Vòng số của `ld-step` (PCAR-140) |
| `--person-icon` | 14px | Mỗi người ở góc thẻ giá của trang tuyến (PCAR-140) |
| `--journey-car` | 30px | Vòng xe trên hành trình điểm dừng của trang tuyến (PCAR-140) |
| `--journey-end` | 14px | Vòng điểm đi và điểm đến trên hành trình điểm dừng của trang tuyến (PCAR-140) |
| `--chooser-w` / `--chooser-max-h` | 380px / 660px | Bảng `ld-chooser` từ 900px (PCAR-152) |
| `--chooser-row` / `--chooser-dot` | 52px / 36px | Hàng app của `ld-chooser` và chấm của nó |
| `--qr-w` / `--qr-w-sm` / `--qr-w-lg` | 140px / 120px / 160px | Ô `ld-qr`: trong `ld-chooser`, trong `ld-channel` dưới 600px, và từ 600px |
| `--channel-h` | 76px | Cao tối thiểu của `ld-channel` |
| `--press-scale` | 0.97 | Nút co lại khi nhấn |
| `--disabled-opacity` | 0.45 | Nút bị khóa |

### Motion

| Token | Giá trị |
|---|---|
| `--dur-fast` | 120ms: rê chuột, nhấn |
| `--dur-base` | 220ms: mở menu, đổi nút của `ld-seg` |
| `--dur-enter` | 600ms: phần tử hiện vào |
| `--dur-slow` | 900ms |
| `--ease-out` | cubic-bezier(.2, .8, .2, 1) |
| `--ease-back` | cubic-bezier(.34, 1.4, .64, 1) |
| `--dur-snow` | 24s: một vòng tuyết của hero Giáng sinh |

Khi máy bật giảm chuyển động (`prefers-reduced-motion: reduce`), bốn thời lượng `--dur-fast`, `--dur-base`, `--dur-enter`, `--dur-slow` về 0, nên component không cần media query riêng. `--dur-snow` giữ nguyên: một animation lặp mãi với thời lượng 0 không có chỗ dừng xác định, nên CSS module của hero tự tắt tuyết bằng `animation: none`.

## Components

Mọi class dưới đây ở `components.css`. Vòng focus là `--focus-ring` khi `:focus-visible`.

### Glass: `ld-glass`, `ld-glass-thick`

Kính bằng blur và viền sáng, không bẻ cong nền; chỉ đặt trên ảnh hay dải màu.

- `ld-glass`: nền `--glass` có ánh `--glass-sheen`, blur `--blur-glass`, viền `1px solid --rim-low` đều bốn cạnh, bóng `--shadow-lg`. Thanh trên.
- `ld-glass-thick`: nền `--glass-thick`, blur `--blur-thick`, viền và bóng như `ld-glass`. Danh sách ngôn ngữ, tấm menu mobile.
- Viền kính (người chọn ngày 2026-12-08, PR #51): một đường 1px `--rim-low` đều cả bốn cạnh, một màu, không có vệt sáng `inset` nào bên trong. Token `--glass-edge` cũ vẽ thêm vệt sáng ở cạnh trên và cạnh dưới, nên hai cạnh đó trông dày và sáng hơn hai bên; nay đã bỏ. Viền này giữ nguyên trên nút kính (`:is(.ld-btn, .ld-iconbtn).ld-glass`) và khi kính thành nền đặc.

```html
<header class="ld-glass">…</header>
<ul class="ld-menu ld-glass-thick">…</ul>
```

- `ld-glass-liquid` (PCAR-52): kính trong của thanh nhắn tin, ảnh lộ ra nhiều hơn `ld-glass-thick`. Nền `--glass-liquid` có ánh `--liquid-sheen` từ góc trên trái (172deg, trong suốt từ 46%), blur `--blur-liquid` với `--liquid-saturate` và `--liquid-brightness`, không viền `border`, bóng `--liquid-depth` rồi `--shadow-lg`. Viền sáng 1.5px là `::before`: dải `--rim` → `--rim-low` → trong suốt → `--rim-low` → `--rim` theo 170deg, khoét ruột bằng `mask`. Phần tử là `position: relative` để giữ viền. Chỉ đặt chữ `--ink` lên nó.

```html
<form class="ld-search ld-glass-liquid" aria-label="Book a private car on WhatsApp">…</form>
```

Nền đặc (`ld-solid`; PCAR-42, AC29, NFR8): mọi `ld-glass`, `ld-glass-thick` và `ld-glass-liquid` thành nền `--surface` của theme, bỏ `backdrop-filter`. Chỉ nền và filter đổi, viền và bóng giữ nguyên, nên không gì đổi cỡ hay chỗ (CLS 0). Ba trường hợp, cùng một khai báo:

- class `ld-solid` trên `<html>`, do script nội tuyến của `src/components/solid-surface.ts` đặt trước khung hình đầu: máy bật giảm độ trong suốt hay giảm chuyển động, `navigator.deviceMemory` ≤ 2 hay `navigator.hardwareConcurrency` ≤ 2. Trình duyệt không báo, hay báo 0, giữ kính; không đoán theo user agent, không đo FPS. `SolidSurfaceScript` (`solid-surface-script.tsx`, gắn ở `layout.tsx`) chèn script vào `<head>` của mọi response, cả tài liệu lỗi của trang 404, như `ThemeFirstFrame`;
- `@supports not ((backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px)))`: trình duyệt không có blur, kể cả bản có tiền tố của Safari cũ;
- `@media (prefers-reduced-transparency: reduce), (prefers-reduced-motion: reduce)`: không cần script, và theo ngay khi khách đổi cài đặt lúc trang đang mở.

### Message bar: `ld-search`, `ld-stepper`

Thanh nhắn tin của trang chủ (USR-HOME01.22–.29 của PCAR-52), ở `components.css` vì trang chủ dùng nó. Story "Thanh nhắn tin" dựng component; ở đây chỉ có class.

- `ld-search`: form trên `ld-glass-liquid`. Dưới 420px một cột, bo `--radius-xl`, đệm `--space-2`; từ 420px lưới 2 × 2 (Từ, Đến; Thời gian đón, Số khách) và nút `ld-btn` rộng hết hàng 3. Lưới này có ba cột (`grid-template-columns: calc(50% - var(--space-1) / 2) minmax(0, 1fr) auto`): Từ ở cột 1 và Đến ở cột 2–3 chia đều hàng 1; Thời gian đón ở cột 1–2 lấy phần Số khách để lại ở hàng 2, còn Số khách ở cột 3 rộng theo nội dung, nên trình duyệt hiện đủ ngày giờ (PCAR-135); từ 900px một hàng: Từ và Đến chia đều phần còn lại, Thời gian đón và Số khách rộng theo nội dung (`grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) auto auto auto`), rồi nút, viên thuốc `--radius-full`, đệm `--space-2 --space-2 --space-2 --space-4`, các ô cách `--space-1` với vạch `--rim-low` ở giữa khe.
- `ld-search__field`: một ô cao tối thiểu `--control-lg`, bo `--radius-md`: `ld-search__icon` (vòng `--control-sm` nền `--liquid-sheen`, vệt `--rim` ở trên, icon `--icon-md`; ẩn ở 900–1199px như prototype, và ở 420–599px để nhường chỗ cho chữ), rồi `ld-search__text` chứa `ld-search__label` (13/18, `--ink`) và `ld-search__input` (15/20 600, `--ink`, không viền, placeholder `--ink` 400). Rê chuột nền `--liquid-sheen`; focus của input vẽ `--focus-ring` quanh ô; input có `aria-invalid="true"` thì ô có gạch 2px `--accent-text` ở đáy. Đệm `--space-2 --space-3`; ở 420–479px đệm ngang của Thời gian đón là `--space-2` bên trái và 0 bên phải, của Số khách là `--space-1` mỗi bên: ở 420px ô Thời gian đón còn 228px cho ngày giờ, mà Firefox cần 225px (với đệm chuẩn chỉ có 196px).
- `ld-search__cell`: bọc một ô và `ld-search__error` dưới nó thành một ô của lưới, cho ô Thời gian đón; từ 900px bề rộng cột do ô Thời gian đón quyết. `ld-search__error`: icon `alert` `--icon-sm` màu `--accent-text` và chữ 13/18 600 `--ink`; không chiếm chỗ khi không render; có `contain: inline-size` từ 900px, nên lỗi xuống dòng trong bề rộng của ô Thời gian đón, không làm cột rộng thêm. Ở lưới 2 × 2 lỗi cũng xuống dòng trong ô: cột của ô không rộng theo nội dung, nên không cần `contain`.
- `ld-search__swap`: nút đổi chiều, đặt ngay sau ô Từ trong DOM. Nó ra khỏi luồng và lấy vùng lưới của ô Từ và Đến làm khung: dưới 420px nằm sát mép phải, giữa hai ô; từ 420px nằm trên vạch giữa hai ô, vì hai ô rộng bằng nhau (ở lưới 2 × 2 vùng của nút là cả ba cột), và hai ô bên cạnh chừa chỗ cho nửa nút: ô Từ đệm phải nửa nút (`calc(var(--stepper-btn) / 2)`) để chữ hay dấu ba chấm dừng trước nút, ô Đến đệm trái thêm nửa nút để icon của ô không nằm dưới nút. Dòng lưới của nút ghi đủ hai đầu (`1 / 2`, không `1`): với phần tử nằm ngoài luồng, đầu `auto` là mép của lưới chứ không phải dòng kế.
- `ld-stepper`: nhóm `role="group"` gồm `ld-stepper__btn` (−), `ld-stepper__input` (`type="number"`, rộng `--space-8`, không dùng `ch` vì `ch` đổi khi font web thay font dự phòng và làm nút "+" xê dịch (PCAR-76), bỏ mũi tên gốc) và `ld-stepper__btn` (+). Dưới 900px ô số rộng và cao `--tap-min`, vì input không có `::before` để nới vùng bấm, nên hàng của stepper cao theo nó, và hàng cách nhãn `--space-1` để vòng focus của ô số không đè lên nhãn (PCAR-95, AC34 của PCAR-52). Nút ở đầu khoảng có `aria-disabled="true"`, mờ `--disabled-opacity`, vẫn giữ focus.
- Nút tròn của thanh, `ld-search__swap` và `ld-stepper__btn`: `--stepper-btn`, nền `--liquid-sheen`, viền `--rim-low`, icon `--icon-sm`, vùng bấm `::before` nới ra `--tap-min`.

```html
<form class="ld-search ld-glass-liquid" aria-label="Book a private car on WhatsApp">
  <label class="ld-search__field"><span class="ld-search__icon"><svg aria-hidden="true">…</svg></span>
    <span class="ld-search__text"><span class="ld-search__label">From</span><input class="ld-search__input" list="places" /></span></label>
  <button class="ld-search__swap" type="button" aria-label="Swap From and To"><svg aria-hidden="true">…</svg></button>
  <label class="ld-search__field">… To …</label>
  <div class="ld-search__cell"><label class="ld-search__field">… Pickup time …</label><p class="ld-search__error" role="alert">…</p></div>
  <div class="ld-search__field">… <div class="ld-stepper" role="group" aria-labelledby="passengers-label">
    <button class="ld-stepper__btn" type="button" aria-label="Fewer passengers">…</button>
    <input class="ld-stepper__input" type="number" min="1" max="20" />
    <button class="ld-stepper__btn" type="button" aria-label="More passengers">…</button></div></div>
  <button class="ld-btn ld-btn--primary ld-btn--lg" type="submit">…</button>
</form>
```

### Button: `ld-btn`

Viên thuốc cao `--control-md`, chữ label 600. Thêm một biến thể màu và, nếu cần, một cỡ:

| Class | Kiểu |
|---|---|
| `ld-btn--primary` | Nền `--blue`, chữ `--on-blue`, bóng `--shadow-blue`; rê chuột `--blue-hover` |
| `ld-btn--secondary` | Nền `--surface`, viền `--line` |
| `ld-btn--ghost` | Trong suốt, chữ `--blue-text`; rê chuột nền `--blue-tint` |
| `ld-btn--white` | Nền trắng, chữ `--blue`, trên dải xanh |
| `ld-btn--glass` | Chữ `--ink`; đi cùng `ld-glass` trên cùng phần tử |
| `ld-btn--sm` / `ld-btn--lg` | Cao 40 / 56px |
| `ld-btn--block` | Rộng hết khung |

Nhấn thì co `--press-scale`; `disabled` hay `aria-disabled="true"` thì mờ `--disabled-opacity`. Nút sm có vùng bấm nới ra `--tap-min` mà không đổi cỡ nhìn thấy.

```html
<a class="ld-btn ld-btn--primary ld-btn--sm" href="https://wa.me/…" target="_blank" rel="noopener">
  <svg aria-hidden="true">…</svg>Chat with us
</a>
```

### Icon button: `ld-iconbtn`

Tròn `--control-sm`, icon `--icon-lg`, nền `--surface` viền `--line`; vùng bấm nới ra `--tap-min`. `ld-iconbtn--ghost` trong suốt, như trên thanh trên. Nút chỉ có icon phải có `aria-label`.

```html
<button class="ld-iconbtn ld-iconbtn--ghost" type="button" aria-label="Open menu"><svg aria-hidden="true">…</svg></button>
```

### Chip: `ld-chip`

Nhãn không bấm được, cao `--chip-h`, nền `--blue-tint`, chữ `--blue-strong` 14px 600, icon `--icon-sm`. Như chip "Da Nang · Hoi An · Hue" của hero.

### Wordmark: `ld-wordmark`

Tên thương hiệu bằng chữ, lấy từ cấu hình, không viết cứng: các chữ trước màu `--ink`, chữ cuối trong `ld-wordmark__accent` màu `--blue-text`. `ld-wordmark--lg` cỡ 40px; `ld-wordmark--inverse` toàn chữ `--on-blue`, trên dải xanh.

```html
<a class="ld-wordmark" href="/en">Lantern <span class="ld-wordmark__accent">Drivers</span></a>
```

Component `apps/web/src/features/site/components/wordmark.tsx` (PCAR-19): nhận `brandName` của cấu hình (`getSiteSettings()`), tách chữ cuối bằng `splitWordmark` của `features/site/model/site.ts`, link tới `/{locale}`. Header, menu mobile và footer dùng chung nó. Khi là link, `a.ld-wordmark` có vùng bấm `::before` cao `--tap-min` ở giữa chữ, như `ld-btn--sm`: dòng chữ chỉ cao 18–20px (PCAR-95, AC34 của PCAR-52).

### Menu: `ld-menu`

Danh sách trên `ld-glass-thick`, rộng tối thiểu `--menu-min-w`, bo `--radius-lg`.

- `ld-menu__item`: một dòng, 15px, cao tối thiểu `--tap-min`; rê chuột nền `--bg-alt`; dòng đang chọn có `aria-current="true"`, chữ `--blue-text` 600 và icon dấu tick `--icon-md`.
- `ld-menu__end`: đầu bên phải của dòng, dấu tick rồi mã, cách nhau `--space-2`.
- `ld-menu__code`: mã bên phải (EN, KO…), luôn bằng Zalando Sans 12px 700 màu `--ink-faint`.

```html
<ul class="ld-menu ld-glass-thick" id="language-menu">
  <li><a class="ld-menu__item" href="/ko" hreflang="ko" lang="ko">한국어 <span class="ld-menu__end"><span class="ld-menu__code">KO</span></span></a></li>
</ul>
```

### Language switcher: `ld-lang`

Component `apps/web/src/components/language-switcher.tsx`, hành vi ở `use-language-switcher.ts`, bố cục ở `language-switcher.module.css` (USR-HOME01.5, PCAR-16). Sáu dòng là `LanguageList` (`apps/web/src/components/language-list.tsx`), dùng chung với menu mobile (PCAR-22). Ngôn ngữ, thẻ BCP 47 và tên tự gọi lấy từ `apps/web/src/config/i18n.ts`.

- Nút trong suốt cao `--control-sm`: quả địa cầu `--icon-sm`, mã ngôn ngữ đang xem 14px 600, mũi tên xuống (ẩn dưới 900px); vùng bấm nới ra `--tap-min`. Mẫu disclosure: `aria-expanded`, `aria-controls`, `aria-label` "Language: English" theo ngôn ngữ trang.
- Danh sách là `ld-menu` trên `ld-glass-thick`, mở ngay dưới nút, canh theo mép cuối của nút. Danh sách luôn có trong HTML của server, với `hidden` khi đóng, để crawler đi theo các link.
- Mỗi dòng là `ld-menu__item`, một thẻ `a` có `hreflang` và `lang` là thẻ BCP 47 của ngôn ngữ đó (`zh-Hans`), nên tên tiếng Hàn, Nhật, Trung dùng chồng font của máy qua `:lang()`. Dòng đang xem có `aria-current="true"` và dấu tick `--icon-md`.
- Chọn một dòng thì trình duyệt tải hẳn trang ở ngôn ngữ đó, kèm query của trang (đọc lúc mở danh sách): không điều hướng phía client, để `data-mode` của next-themes không chớp. Esc, bấm ra ngoài, chọn xong hay focus rời khỏi thì danh sách đóng; Esc đưa focus về nút.

### Segmented control: `ld-seg`

Khung viên thuốc nền `--bg-alt` viền `--line`, chứa các nút `ld-seg__btn` tròn `--seg-btn`. Nút đang chọn có `aria-pressed="true"`: nền `--surface`, icon `--blue-text`, bóng `--shadow-sm`. Khung có `role="group"` và `aria-label`. Vùng bấm của mỗi nút (`::before`) nới ra `--tap-min` (NFR25). Từ 900px trở lên chỉ nới theo chiều cao, như thiết kế: các nút cách nhau `--seg-gap`, nới ngang thì vùng bấm lấn sang nút bên cạnh. Dưới 900px vùng bấm rộng `--tap-min` theo cả hai chiều, giữa nút, và khe giữa các nút nới thành `--tap-min` − `--seg-btn` (10px), nên mỗi nút có vùng bấm 44 × 44px chạm sát vùng của nút bên cạnh mà không chồng lên; nút vẫn tròn `--seg-btn`, khung rộng thêm 16px. E2E `NFR25 …` của `apps/web/e2e/theme.spec.ts` đo ba vùng bấm ở 390px.

```html
<div class="ld-seg" role="group" aria-label="Theme">
  <button class="ld-seg__btn" type="button" aria-pressed="false" aria-label="Light"><svg aria-hidden="true">…</svg></button>
</div>
```

### Chat buttons: `ld-chat`

Danh sách `ul` các nút app chat. Mỗi nút `ld-chat__btn` cao `--control-md`, nền `--surface` viền `--line`, chữ 15px 600, mở đầu bằng chấm `ld-chat__dot` cỡ `--chat-dot` và một modifier của app: `ld-chat__dot--whatsapp`, `ld-chat__dot--kakaotalk`, `ld-chat__dot--line`, `ld-chat__dot--wechat`, `ld-chat__dot--zalo`, `ld-chat__dot--messenger`, `ld-chat__dot--phone`. `ld-chat--sm` trên `ul` cho nút cao `--chat-h-sm`, chữ 14px, vùng bấm nới ra `--tap-min`, như ở footer.

```html
<ul class="ld-chat ld-chat--sm">
  <li><a class="ld-chat__btn" href="https://wa.me/…"><span class="ld-chat__dot ld-chat__dot--whatsapp"><svg aria-hidden="true">…</svg></span>WhatsApp</a></li>
</ul>
```

Component `apps/web/src/features/site/components/contact-link.tsx` (PCAR-19) dựng một `ld-chat__btn` từ một link của `buildContactLinks()` (`src/lib/site-settings/contact-links.ts`): link theo mẫu cố định của từng kênh, kênh trống hay sai định dạng đã bị bỏ (AC31, NFR11). App chat mở tab mới (`target="_blank"`, `rel="noopener noreferrer"`), nút gọi điện thì không. Tên app chat là tên riêng, giữ nguyên ở mọi ngôn ngữ; chữ "Call" là chuỗi `ContactChannel.phone` của `messages`. Không có kênh nào thì không có `ul`. `ContactLink` nhận thêm `className`, `ariaLabel` và nội dung riêng, để hàng app của `ld-chooser` cũng mở kênh qua nó: một chỗ duy nhất mở kênh và gửi `generate_lead`.

Từ PCAR-159 link mang tin nhắn mở đầu (WhatsApp, Messenger, LINE) mà trang đưa cho `buildContactLinks()` qua `message`, dựng ở server bằng `src/lib/chat/opening-message.ts`. Hai kênh khác các kênh còn lại: LINE trên máy tính đổi link lúc bấm sang trang tài khoản có mã QR, vì LINE trên máy tính không nhận tin từ link; WeChat không có link mở chat, nên từ PCAR-160 nút của nó là `ChatOpener`, mở `ld-chooser` ngay mục WeChat và gửi `generate_lead` một lần. Thứ tự: footer, dải kêu gọi và "Book by chat" theo `contactChannelOrder`; thanh liên hệ theo ngôn ngữ trang, `channelOrderOf(locale)`.

### Chat opener

`ChatOpener` (`apps/web/src/features/site/components/chat-opener.tsx`, PCAR-160) là mọi nút mở `ld-chooser`: "Chat with us" của header và menu mobile, và nút WeChat ở mọi chỗ. HTML của server là link tới trang Liên hệ, nên nút dùng được khi chưa hydrate hay không có JS (NFR16); hydrate xong là `button` có `aria-haspopup="dialog"`. `location` là `lead_location` của app khách chọn trong bảng. `message` (PCAR-186) là tin nhắn của riêng nút đó, như nút "Ask for this car": nó thay tin của trang cho lần mở này.

### Floating contact button: `ld-chatfab`

Nút nổi của mọi trang (USR-BOOK01.1 của PCAR-152; PCAR-155 dựng class). Nền `--blue`, chữ `--on-blue`, cách mép 16px và cộng `env(safe-area-inset-bottom)`. Dưới 900px là nút tròn `--control-lg`, `ld-chatfab__label` chỉ trình đọc màn hình đọc; từ 900px là viên có chữ, cách mép 24px. `z-index` 20, trên `ld-contactbar`.

Component `ChatFab` (`apps/web/src/features/chat-chooser/components/chat-fab.tsx`, PCAR-160) nằm ở layout, sau footer, khi có ít nhất một kênh; cũng là link tới trang Liên hệ cho tới khi hydrate.

- Ẩn dưới 900px ở trang có `ld-contactbar`.
- Ẩn khi nút gửi của form WhatsApp đang trên màn hình: form gắn `ref={hideChatFabInView}` (`src/lib/chat/hide-chat-fab.ts`) vào nút gửi, hàm đó bật `data-whatsapp-form-in-view` trên `<html>`. Form mới phải gắn cùng ref. Đang mở bảng thì nút vẫn ở lại để đóng.
- Dưới 1500px footer chừa `--space-20` để nút không che dòng cuối; từ đó nút nằm cạnh dòng ở mọi ngôn ngữ. `:root` có `scroll-padding-bottom` để phần tử đang focus không nằm sau nút.

```html
<a class="ld-chatfab" href="/contact"><svg aria-hidden="true">…</svg><span class="ld-chatfab__label">Chat</span></a>
```

### App chooser: `ld-chooser`

Bảng chọn app (USR-BOOK01.2–.8), class ở `chooser.css`. Dưới 900px là sheet từ đáy, cao tối đa 86dvh, trên `ld-chooser__scrim`; từ 900px là bảng `--chooser-w` ở trên nút nổi 16px, cao tối đa `--chooser-max-h`, không có lớp mờ và không có `ld-chooser__grab`. Nền `--surface` đặc, cuộn bên trong.

- `ld-chooser__head`: `ld-chooser__title` 18/24 700 và nút đóng `ld-iconbtn`; dưới là `ld-chooser__intro` và `ld-chooser__label` (nhãn "Other apps").
- `ld-chooser__list`: mỗi app một `ld-chooser__row`, `a` hay `button`, cao tối thiểu `--chooser-row`, chấm `--chooser-dot`; `ld-chooser__row--suggested` cao tối thiểu 64px, nền `--blue-tint`, chấm `--tap-min`. Trong hàng: `ld-chat__dot`, `ld-chooser__text` (`ld-chooser__name`, `ld-chooser__id`), icon `ld-chooser__end`.
- WeChat là `button` có `aria-expanded`; mở ra thì `ld-chooser__wechat` nối liền dưới hàng: `ld-qr` và `ld-chooser__side` (`ld-chooser__hint`, `ld-copyid`, `ld-chooser__scan`). Dưới 360px phần chữ xuống dưới mã.

Component `ChatSheet` (`apps/web/src/features/chat-chooser/components/chat-sheet.tsx`, logic ở `use-chat-sheet.ts`, PCAR-160) nằm trong chunk riêng, tải khi trang đã `load` và rảnh, hay lúc bấm; tải không được thì sang trang Liên hệ. Thứ tự app theo ngôn ngữ, `channelOrderOf(locale)`, app đầu là app gợi ý.

- Mở qua `openChooser()` của `src/lib/chat/chooser.ts`. Trang có tin riêng (tuyến, tour) đặt `PageChatMessage` để link trong bảng mang tin đó.
- Mở thì focus vào nút đóng, hay vào hàng WeChat khi nút WeChat mở. `Esc`, nút đóng và bấm ra ngoài đều đóng và trả focus về nút đã mở.
- Dưới 900px bảng là modal: phần sau `inert` và không cuộn, Tab quay vòng (`src/lib/dom/keep-tab-inside.ts`, tự chuyển focus từng bước vì Tab của Safari bỏ qua link).
- Ảnh QR chỉ tải khi mục WeChat mở. Server dựng `src` và `srcSet` (`model/chooser-qr.ts`), để chunk không mang `next/image`.

```html
<div class="ld-chooser__scrim"></div>
<div class="ld-chooser" role="dialog" aria-modal="true" aria-labelledby="chooser-title">
  <span class="ld-chooser__grab"></span>
  <div class="ld-chooser__head"><h2 class="ld-chooser__title" id="chooser-title">…</h2><button class="ld-iconbtn" type="button" aria-label="Close">…</button></div>
  <p class="ld-chooser__intro">…</p>
  <ul class="ld-chooser__list">
    <li>
      <a class="ld-chooser__row ld-chooser__row--suggested" href="https://wa.me/…">
        <span class="ld-chat__dot ld-chat__dot--whatsapp"><svg aria-hidden="true">…</svg></span>
        <span class="ld-chooser__text"><span class="ld-chooser__name">WhatsApp</span><span class="ld-chooser__id">+84 …</span></span>
        <svg class="ld-chooser__end" aria-hidden="true">…</svg>
      </a>
    </li>
  </ul>
</div>
```

### WeChat code: `ld-qr`, `ld-copyid`

`ld-qr` là ô trắng (`--on-blue`) ở cả hai chế độ, rộng `--qr-w`, đệm 6px, viền `--line`: mã phải nằm trên nền trắng để quét được. Ảnh giữ tỉ lệ của nó và không bị cắt, vì ảnh lưu từ WeChat cao hơn rộng; ô trống giữ sẵn một ô vuông. `ld-copyid` là ID 15/22 700 và nút "Copy" (`ld-btn ld-btn--secondary ld-btn--sm`), ID dài thì xuống dòng.

Component `CopyId` (`apps/web/src/features/contact/components/copy-id.tsx`, PCAR-159): chép ID vào clipboard, đổi chữ nút thành "Copied" một lúc, báo qua `role="status"` và gửi `generate_lead` của WeChat khi có `location` (trong `ld-chooser` thì không, vì mở mục WeChat đã gửi); clipboard bị chặn thì báo khách tự chép. Chữ do trang server đưa vào. Chưa có JS thì nút giữ chỗ mà không hiện.

### Header

`apps/web/src/features/site/components/site-header.tsx` và `site-header.module.css` (USR-HOME01.1, .2, .5, .6; PCAR-20), `ld-header` của thiết kế: viên thuốc `ld-glass` cao `--header-h`, bo `--radius-full`, đệm 0 `--space-2` 0 `--space-6`, các phần cách nhau `--space-6` (`--space-4` ở 900–1199px). Nằm trong luồng ở đầu trang, không dính khi cuộn; cách trên `--space-4`, hai mép theo cột `--content-max` của chữ hero, và cách hai bên ít nhất `--space-4`. Chứa `Wordmark`, rồi nhóm bên phải: nút sáng/tối `ThemeToggle` (chỉ từ 900px, PCAR-21), bộ chọn ngôn ngữ và nút "Chat with us" (`ld-btn ld-btn--primary ld-btn--sm`, icon bong bóng chat, chuỗi `Header.chat`), mở `ld-chooser`, chỉ có khi có ít nhất một kênh (`hasChat`, PCAR-160). Dưới 900px: cách trên và hai bên `--space-2`, đệm trái `--space-4`, khe `--space-1`, wordmark `--text-wordmark-sm`. Dưới 1200px nút chat chỉ còn icon, tròn `--control-sm`, giữ `aria-label`: từ 900 đến 1199px nó nhường chỗ cho bốn mục của menu chính nằm trên một dòng ở cả sáu ngôn ngữ (PCAR-181; E2E `AC9 at …` của `main-menu.spec.ts` đo ở 883, 900, 1199 và 1200px). Khi khách phóng chữ to tới 200%, thanh hẹp hơn 50rem dù màn hình từ 900px: container query cho menu xuống dòng, thanh cao lên theo và nút chat chỉ còn icon, nên trang không cuộn ngang. Dưới 900px nút "Open menu" của menu mobile đứng cuối nhóm bên phải (mục Mobile menu).

Menu chính (USR-HOME01.3, .30; PCAR-75): `apps/web/src/features/site/components/main-nav.tsx` và `main-nav.module.css`, client component vì đọc `usePathname`. Các mục lấy từ `MAIN_MENU_ITEMS` của `features/site/model/main-menu.ts`, mỗi mục hiện cùng Epic làm trang của nó: "Routes" (chuỗi `Header.routes`) trỏ `/{locale}/routes`, "Day trips" (`Header.dayTrips`) trỏ `/{locale}/day-trips` (PCAR-116), rồi "Cars" (`Header.cars`) trỏ `/{locale}/cars` và "Drivers" (`Header.drivers`) trỏ `/{locale}/drivers` (PCAR-181). Đường dẫn lấy từ file không có Zod (`lib/fleet/fleet-href.ts`, `lib/tours/tour-href.ts`), vì menu là client component. Chữ của mục mới phải ngắn: ở 883px (900px trừ thanh cuộn) tiếng Pháp chỉ còn dư khoảng 40px. Thẻ `nav` tên `Header.mainMenu` ("Main"); link của phần đang xem (`isCurrentMenuItem`: trang của mục, mọi trang dưới nó, và `relatedPathnames` như trang thuê theo giờ của "Day trips") có `aria-current="page"` và màu `--blue-text`. Link thường, như wordmark: trang tải lại. `variant="bar"`: giữa thanh, chỉ từ 900px, link `--text-label` 600 màu `--ink` (rê chuột `--blue-text`), cao tối thiểu `--tap-min`, cách nhau `--space-6` (`--space-4` ở 900–1199px). `variant="menu"`: các dòng trong menu mobile (mục Mobile menu).

Dưới 390px, bề ngang của thiết kế mobile, thanh thu gọn để vừa màn hình 320px (PCAR-22, review PR #37): wordmark, nút ngôn ngữ, "Chat with us" và "Open menu" vẽ như thiết kế cần khoảng 336px, nên ở 320px, hay máy 360px phóng 110%, nút cuối lòi khỏi kính và trang cuộn ngang. Ở đó đệm trái của thanh còn `--space-3`, các nút của nhóm bên phải cách nhau `--tap-min` trừ `--control-sm` (4px) để vùng bấm 44px của chúng chạm nhau mà không chồng lên nhau (NFR25), và nút ngôn ngữ đệm `--space-2` hai bên (`language-switcher.module.css`); các nút vẫn cao `--control-sm`, vùng bấm vẫn `--tap-min`. Từ 390px thanh giữ đúng như thiết kế. Ở mọi bề ngang, wordmark của thanh nhường chỗ sau cùng (`min-width: 0`, `overflow-x: clip`, `text-overflow: ellipsis`): với "Lantern Drivers" nó hiện đủ từ 320px, còn tên thương hiệu dài hơn (AC30) thì kết thúc bằng dấu "…" chứ không đẩy nút ra khỏi kính. E2E `AC3 at 320 px …` của `mobile-menu.spec.ts` và `site-settings.spec.ts` giữ điều này, có và không có "Chat with us", ở cả sáu ngôn ngữ.

### Mobile menu

`apps/web/src/features/site/components/mobile-menu.tsx`, hành vi ở `use-mobile-menu.ts`, bố cục ở `mobile-menu.module.css` (USR-HOME01.7; PCAR-22). Thiết kế chỉ vẽ nút; tấm menu dựng theo `states` của khối [7].

- Nút "Open menu" (chuỗi `Header.openMenu`): `ld-iconbtn ld-iconbtn--ghost`, icon ba gạch, chỉ có dưới 900px; `aria-expanded`, `aria-controls`.
- Tấm menu là `<dialog>` gốc mở bằng `showModal()`: `ld-glass-thick` bo `--radius-lg`, cách trên và hai bên `--space-2` như thanh trên, cao tối đa bằng màn hình rồi cuộn bên trong. Lớp mờ là `::backdrop` màu `--scrim`; trang phía sau không cuộn. Tên "Menu" (chuỗi `Header.menu`), `aria-modal="true"`.
- Trong tấm, theo thứ tự: `Wordmark` và nút "Close menu" (`Header.closeMenu`) trên hàng cao `--header-h`, đúng chỗ của wordmark và nút "Open menu" trên thanh; nhãn eyebrow "Language" màu `--ink-muted` (trên kính, `--ink-faint` dưới 4.5:1 khi nền sau tối nhất, AC28) và `LanguageList` (`ld-menu` không kính, rộng hết tấm); nhãn "Theme" và `ThemeSwitcher`; nút "Chat with us" `ld-btn ld-btn--primary ld-btn--lg ld-btn--block`, đóng menu rồi mở `ld-chooser`, chỉ có khi có ít nhất một kênh. Giữa hàng wordmark và nhãn "Language" là menu chính `MainNav variant="menu"` (USR-HOME01.30; PCAR-75): mỗi mục một dòng cao `--control-lg`, chữ `--text-menu-link` 600 màu `--ink`, cuối dòng `ArrowRightIcon` cỡ `--icon-md` màu `--ink-faint`, vạch `--line` giữa các dòng; dòng của trang đang xem màu `--blue-text`.
- Mở thì focus vào "Close menu"; Tab và Shift+Tab quay vòng trong tấm; "Close menu" hay Esc đóng tấm và đưa focus về "Open menu". Mở và đóng trong `--dur-base` với `--ease-out` (mờ dần và trượt `--space-2`); giảm chuyển động thì hiện ngay.

### Hero

`apps/web/src/features/site/components/home-hero.tsx` và `home-hero.module.css` (USR-HOME01.9 đến .12; PCAR-23), `ld-hero ld-hero--full` của thiết kế: rộng hết màn hình, cao tối thiểu `100svh`, chữ theo cột `--content-max`. Hero trượt lên dưới thanh trên (`margin-top` âm bằng khoảng cách trên của thanh cộng `--header-h`), nên ảnh bắt đầu từ đầu trang và thanh kính nằm trên ảnh, như prototype vẽ thanh trong hero.

- Ảnh giữ chỗ (`ld-photo`) là `--photo-sea`, `aria-hidden`. Từ 900px: chữ cách trên 136px và canh giữa theo chiều dọc; ảnh mờ dần từ phải sang trái và hiện lại thành dải ở đáy (300px tới 140px trên mép dưới), chỗ của thanh tìm chuyến (F03). Dưới 900px: chữ bắt đầu từ 300px; ảnh hiện tới 200px rồi mờ hết ở 330px, và dải ở đáy (380px tới 220px trên mép dưới). Các mốc này lấy từ prototype, viết bằng `rem`.
- Chữ không bao giờ nằm trên dải ở đáy: trên nền xanh của biển, đoạn mô tả `--ink-muted` dưới 4.5:1. Vì vậy đệm dưới của hero bằng chiều cao của dải (300px, 380px dưới 900px), không phải 184px và 24px của prototype, nơi thanh tìm chuyến nằm trên dải; màn hình thấp thì hero cao hơn một màn hình. Từ 900 tới 1199px, chữ cách mép 24px nên chỗ mờ của prototype (vẽ ở 1440px) lấn dưới đoạn mô tả: ở đó ảnh chỉ bắt đầu từ 60% bề rộng. Dưới 360px, H1 dùng bậc `h2` (32px) để cụm nhấn dài nhất, "centre du Vietnam" của tiếng Pháp, vừa một dòng.
- Chip `ld-chip` có icon ghim, chuỗi `Home.chip`.
- H1 duy nhất của trang, kiểu display (display-sm dưới 900px), `text-wrap: balance`, chuỗi `Home.title`. Mỗi ngôn ngữ đánh dấu cụm nhấn của nó bằng thẻ `<accent>` của next-intl (`t.rich`): màu `--blue-bright`, không xuống dòng giữa cụm, gạch chân cong màu `--accent` dày 5px (SVG `aria-hidden`, `vector-effect: non-scaling-stroke`). Tiếng Hàn, Nhật, Trung lấy cách chữ 0, đậm 700 và dòng 1.55 từ token. Tiếng Nhật và Trung không có dấu cách: H1 của hai ngôn ngữ này có `word-break: keep-all`, nên chỉ xuống dòng ở thẻ `<wbr></wbr>` mà chuỗi của nó đặt giữa các từ (`t.rich`), hay sau dấu câu; tiếng Hàn xuống dòng ở dấu cách.
- Đoạn mô tả kiểu lead, màu `--ink-muted`, rộng tối đa 30rem, chuỗi `Home.lead`.
- H1 nằm trong HTML của server và là LCP của trang (NFR4): hero là server component, không có JS phía khách.
- Tuyết của theme Giáng sinh (USR-HOME01.12, AC24; PCAR-40): chỉ khi `<html data-holiday="christmas">`, hai pseudo-element `::before` và `::after` của ảnh giữ chỗ vẽ ba lớp chấm trắng `--snow-near`, `--snow-mid`, `--snow-far` theo ô của prototype (97 × 113px; 131 × 149px và 173 × 149px), viết bằng `rem`. Mask của ảnh giữ cả tuyết, nên tuyết chỉ ở chỗ ảnh hiện, không bao giờ trên chữ. Prototype rơi bằng `background-position`, vẽ lại lớp ở mỗi khung hình; ở đây mỗi lớp cao hơn ảnh đúng một ô, bắt đầu cao hơn ảnh một ô, và trượt xuống đúng một ô mỗi vòng `--dur-snow` chỉ bằng `transform`, nên vòng lặp không giật và chạy trên compositor (NFR7). Hai lớp rơi với hai tốc độ, như prototype. Khi máy bật giảm chuyển động, `animation: none`: tuyết đứng yên ở chỗ bắt đầu. `home-hero.module.test.ts` giữ các điều này.

### Footer

`apps/web/src/features/site/components/site-footer.tsx` và `site-footer.module.css` (USR-HOME01.14 đến .16, .18 đến .21, .31; PCAR-19, PCAR-75, PCAR-116, PCAR-157): nền `--surface`, viền trên `--line`, chữ `--text-label` màu `--ink-muted`. Lưới 5 cột `1.5fr` và bốn `1fr`, cách nhau `--space-8`; mỗi cột có chỗ riêng (`grid-column`), cột chưa có hay không có link vẫn giữ chỗ trống, để cột khác không nhảy chỗ; dưới 900px hai cột, cột thương hiệu trải hết hàng, "Popular routes" bên trái, "Popular day trips" bên phải, "Help" bên trái ở hàng dưới. Cột thương hiệu có `Wordmark`, câu mô tả rộng tối đa 20rem, rồi `ld-chat ld-chat--sm`. Cột "Popular routes" (USR-HOME01.16) chỉ có khi có tuyến hiện ở ngôn ngữ trang: `nav` có `aria-label` `Footer.popularRoutes` viết như chuỗi, vì tên lấy từ nhãn viết hoa sẽ thành chữ hoa trong Chrome; nhãn nhìn thấy cùng chữ, kiểu eyebrow màu `--ink`, là `p` `aria-hidden` chứ không phải tiêu đề, để outline của trang không đổi, rồi tối đa 5 link (`selectPopularRoutes` của `features/site/model/popular-routes.ts`) màu `--ink-muted`, rê chuột `--ink`, cách nhau `--space-2`, chữ `Footer.popularRoute` ("{from} to {to}"). Cột "Popular day trips" (USR-HOME01.31) cùng kiểu, dựng bằng cùng `LinkColumn`: nhãn `Footer.popularDayTrips`, tối đa 5 link (`selectPopularDayTrips` của `features/site/model/popular-day-trips.ts`), chữ là tên tour, tối đa hai dòng (`text-wrap: balance`, dài hơn thì có dấu ba chấm). Dưới 900px mỗi link cao `--tap-min` và các link sát nhau (NFR25). Hàng dưới có viền trên, chữ `--text-caption` màu `--ink-faint`, dòng bản quyền "© năm tên thương hiệu" ở đầu này và bộ chọn sáng/tối `ThemeSwitcher` ở đầu kia (PCAR-21). Dưới 900px đệm nhỏ lại như thiết kế. Hai cột link còn lại và link pháp lý vào footer cùng item của chúng.

- Cột "Help" (USR-HOME01.18) ở cột thứ 4, và các link pháp lý (USR-HOME01.21) sau nút chọn giao diện ở hàng cuối, màu `--ink-faint`: `HELP_LINKS` và `LEGAL_LINKS` của `src/features/site/model/help-links.ts`, chỉ gồm trang đã có. Story nào thêm trang thông tin thì thêm một dòng ở đó, và tên trang ở `InfoPages.name`. "Cars" và "Drivers" ngay sau "About us" dùng chữ của menu chính, `Header.cars` và `Header.drivers` (PCAR-181).
- `CurrentPageLink` (`current-page-link.tsx`) vẽ các link đó: thẻ `a` thật có trong HTML của server, thêm `aria-current="page"` ở chính trang đó. Nó là client component vì layout không biết đường dẫn.
- Dưới 900px, link pháp lý cao và rộng ít nhất `--tap-min`.

### Shared image

`apps/web/src/features/site/components/share-image.tsx`, dựng thành PNG 1200 × 630 bởi `src/app/[locale]/opengraph-image.tsx` (`og:image` của mọi trang; mục SEO của SPEC của PCAR-8, "Open Graph và Twitter card"; PCAR-27). Trình dựng ảnh (`ImageResponse`) chỉ đọc style nội tuyến, không đọc CSS hay biến CSS, nên ảnh mang giá trị của các token nó dùng: `shareImageTokens` của `src/lib/seo/share-image.ts`, theo tên token (`--bg`, `--ink`, `--blue-text`, `--blue-strong`, `--blue-tint`, `--blue-bright`, `--accent`, `--photo-sea`). `share-image.test.ts` giữ chúng bằng giá trị sáng của `tokens.css`: đổi token thì sửa cả hai. Ảnh chỉ có bản sáng.

- Nền là `--photo-sea`, ảnh giữ chỗ của hero; nửa trái phủ `--bg` mờ dần sang phải (đặc tới 44%, trong suốt ở 72%), như hero từ 900px, để chữ nằm trên nền sáng.
- Trên cùng là wordmark cỡ `--text-wordmark-lg`, từ cuối màu `--blue-text`, tên thương hiệu từ cấu hình (AC30). Dưới cùng là chip `ld-chip` có icon ghim (`Home.chip`) và H1 của trang chủ (`Home.title`) cỡ 64px, cụm nhấn màu `--blue-bright` với gạch chân cong `--accent`. Tiếng Hàn, Nhật, Trung: H1 đậm 700, cách chữ 0, như trên trang.
- Font tải ở server từ CSS2 API của Google Fonts với `text=` (`src/lib/seo/og-fonts.ts`): Zalando Sans 600, 700, 800 cho mọi ngôn ngữ, thêm Noto Sans KR, SC hay JP 600 và 700 cho `/ko`, `/zh`, `/ja`. Trình duyệt không gọi Google. Tải font lỗi thì ảnh trả 503 `no-store`.
- Không có số đánh giá, số chuyến hay chữ của template. `og:image:alt` là chuỗi `Seo.ogImageAlt` với tên thương hiệu, do `generateMetadata` của trang chủ đặt.

### Icons

`apps/web/src/components/icon.tsx` (PCAR-53): 15 trong 16 icon của design.md PCAR-52 (`ruler` đã bỏ ở PCAR-151: trang tuyến ghi quãng đường bằng `route`), thêm icon ghim (PCAR-70), bong bóng chat (PCAR-76), một người (PCAR-141), mười icon của PCAR-152 (PCAR-155) và chín icon của PCAR-154 (PCAR-177), mỗi icon một export để client component chỉ đóng gói icon nó vẽ. Nét 1.8 trên lưới 24, `currentColor`, `aria-hidden`, có `data-icon` là tên; class `ld-*` quanh nó đặt cỡ. `ICONS` và `ICON_NAMES` liệt kê theo tên, cho test.

| Tên | Export | Dùng ở |
|---|---|---|
| `route` | `RouteIcon` | Quãng đường của trang tuyến (USR-ROUT02.6, từ PCAR-146) và ở thẻ `ld-card` (USR-ROUT02.18), trạng thái chưa có tuyến (USR-ROUT01.12) |
| `clock` | `ClockIcon` | Thời gian của tuyến (USR-ROUT02.6, .18) |
| `users` | `UsersIcon` | Ô Số khách (USR-HOME01.28), "Fits up to …" của thẻ giá trang tour và thẻ gói thuê theo giờ |
| `plane` | `PlaneIcon` | Nhãn và chip "Airport pickup" |
| `check` | `CheckIcon` | Giá đã gồm (`ld-checklist`) |
| `x` | `XIcon` | Giá chưa gồm (`ld-checklist__list--excluded`) |
| `arrow-left` | `ArrowLeftIcon` | "All routes" (USR-ROUT02.3) |
| `arrow-right` | `ArrowRightIcon` | Tuyến chiều ngược lại, link của menu mobile |
| `swap` | `SwapIcon` | `ld-search__swap` |
| `minus` / `plus` | `MinusIcon` / `PlusIcon` | `ld-stepper__btn` |
| `car` | `CarIcon` | Chip loại xe của trang tuyến (USR-ROUT02.7), thẻ giá, xe của `ld-timeline`, của hành trình điểm dừng và của `ld-cta` |
| `calendar` | `CalendarIcon` | Ô Thời gian đón |
| `flag` | `FlagIcon` | Ô Đến |
| `alert` | `AlertIcon` | `ld-search__error` |
| `pin` | `PinIcon` | Chip của hero trang chủ (USR-HOME01.9), ô Từ (USR-HOME01.23) |
| `chat` | `ChatIcon` | "Chat with us" (USR-HOME01.6), nút chat của footer, nút "Message on WhatsApp" (USR-HOME01.29); logo chính thức của app chat ở Epic 8 thay nó ở chỗ này |
| `user` | `UserIcon` | Một người: số chỗ ở góc thẻ giá và "Fits up to …" của trang tuyến (USR-ROUT02.10, .11 của PCAR-140) |
| `copy` | `CopyIcon` | Nút "Copy" của ID WeChat (USR-BOOK01.7, USR-INFO02.5) |
| `qr` | `QrIcon` | Hàng WeChat đang đóng của `ld-chooser` |
| `external-link` | `ExternalLinkIcon` | Hàng app của `ld-chooser`, "Open in Google Maps" (USR-INFO02.7) |
| `chevron-down` | `ChevronDownIcon` | Hàng WeChat đang mở của `ld-chooser` (USR-BOOK01.6) |
| `phone` | `PhoneIcon` | Gọi điện: `ld-chat__dot--phone` ở mọi chỗ |
| `mail` | `MailIcon` | Email của trang Liên hệ (USR-INFO02.6) |
| `tag` | `TagIcon` | Giá theo xe ở `ld-trust-strip` (USR-INFO01.5) |
| `sign` | `SignIcon` | Bảng tên ở sân bay, `ld-trust-strip` (USR-INFO01.5) |
| `wallet` / `briefcase` | `WalletIcon` / `BriefcaseIcon` | Thanh toán và hành lý, trong danh sách icon của design.md PCAR-152 |
| `suitcase` / `bag` | `SuitcaseIcon` / `BagIcon` | Vali lớn và túi nhỏ của một loại xe (USR-FLT01.5) |
| `snowflake` / `bottle` / `plug` / `wifi` / `child` | `SnowflakeIcon` / `BottleIcon` / `PlugIcon` / `WifiIcon` / `ChildIcon` | Tiện nghi: điều hòa, nước uống, sạc điện thoại, Wi-Fi, ghế trẻ em (USR-FLT01.6) |
| `steering-wheel` | `SteeringWheelIcon` | Số năm lái của tài xế (USR-FLT02.5) |
| `globe` | `GlobeIcon` | Chip ngôn ngữ của tài xế (USR-FLT02.4) |

Icon ghim (`PinIcon`) chuyển từ chip hero (`home-hero.tsx`) vào `icon.tsx` ở PCAR-70, khi bước đầu của đón sân bay cần nó; ô Từ của thanh nhắn tin (USR-HOME01.22–.29) dùng icon này. Bong bóng chat ở `icon.tsx` từ PCAR-76, vì nút của thanh nhắn tin dùng chung với nút "Chat with us".

### Image of the api: `MediaImage`

`apps/web/src/components/media-image.tsx` (PCAR-62; NFR5, NFR14 của SPEC PCAR-52): mọi ảnh tuyến và địa điểm trên web, như ảnh bìa (USR-ROUT02.2), ảnh của thẻ tuyến (USR-ROUT01.7, USR-ROUT02.18) và ảnh điểm dừng (USR-ROUT02.16). Không dùng `<img>` hay `next/image` trực tiếp cho ảnh của api.

- Nhận `image` (`ImageRef` của `route-schema.ts`, hay `null`), `alt`, `sizes`, `className` và `priority`. `className` là class của khung, như `ld-route-card__media` hay `ld-timeline__photo`: nó đặt cỡ cả ảnh lẫn ảnh giữ chỗ, nên hai thứ cùng tỷ lệ.
- Có ảnh: `next/image` với `src` là `/media/<key>.jpg` (`mediaPath()` của `src/lib/media/media-url.ts`), `width` và `height` của api, `sizes` của trang. Trình duyệt tải WebP từ `/_next/image` của chính web.
- `priority` cho đúng một ảnh mỗi trang, ảnh bìa của trang tuyến hay ảnh của thẻ đầu ở danh sách: `fetchpriority="high"`, không lazy. `eager` cho ảnh tải ngay mà không ưu tiên cao: ảnh của thẻ thứ hai ở danh sách tuyến (mục SEO của SPEC PCAR-52, USR-ROUT01: thẻ thứ ba trở đi lazy; PCAR-65). Mọi ảnh khác lazy.
- Không có ảnh: một `span` `aria-hidden` có class của khung và nền `--photo-sea` (`ld-photo` của thiết kế), ở `media-image.module.css`.
- `alt` theo bảng chuỗi của mục SEO: ảnh bìa có chữ, ảnh điểm dừng và ảnh của thẻ là `''`.
- `og:image` và `ImageObject` của JSON-LD không qua component này: chúng dùng URL tuyệt đối `mediaUrl()` của `media-url.ts`, trỏ thẳng bản chuẩn hóa.

## Route pages: `routes.css`

Các class của danh sách tuyến (USR-ROUT01) và trang tuyến (USR-ROUT02) của PCAR-52. `src/app/[locale]/routes/layout.tsx` của Story "Danh sách tuyến" import file này, sau ba file của layout gốc; trang chủ không nạp nó.

### Eyebrow: `ld-eyebrow`

Nhãn trên tiêu đề, kiểu eyebrow (13/18 700, viết hoa, `--tracking-eyebrow`), màu `--blue-text`, sau một gạch `--eyebrow-dash` × 2px màu `--accent` cách `--space-2`. Gạch là `::before`, nên trình đọc màn hình không đọc.

### Route card: `ld-route-card`

Thẻ ảnh 4:5 bo `--radius-xl`, nền `--photo-sea` khi chưa có ảnh (`ld-photo` của thiết kế), chữ `--on-blue` xếp từ dưới lên. Dùng ở danh sách tuyến và danh sách tour (tên là H2), và "More day trips from …" của trang tour (tên là H3).

- `ld-route-card__media`: ảnh `object-fit: cover` phủ thẻ. Rê chuột thẻ thì ảnh phóng 1.03 trong `--dur-base`, chỉ bằng `transform`; giảm chuyển động thì không phóng.
- `ld-route-card__badge`: nhãn "Airport pickup", dùng cùng `ld-glass-thick`: cao `--badge-h`, góc trên trái cách `--space-3`, chữ 13/18 700 `--blue-strong`, icon `plane` `--icon-sm`.
- `ld-route-card__body`: khối chữ, đệm `--space-4`. `::before` của nó là lớp `--photo-shade`, từ đáy thẻ, cao 250% khối chữ: đỉnh chữ luôn ở mốc 40% của lớp hay thấp hơn, nơi chữ trắng ≥ 7:1 kể cả trên ảnh trắng (NFR24 của PCAR-52), dù thẻ to nhỏ hay tên dài.
- `ld-route-card__title` (`--text-card-title`, 800, tối đa hai dòng rồi "…") chứa `ld-route-card__link`; `::after` của link phủ cả thẻ, nên cả thẻ là một link, một tab stop, và `--focus-ring` vẽ quanh thẻ.
- `ld-route-card__meta`: thời gian và quãng đường, caption.
- `ld-route-card__prices`: `dl` hai cột cách `--space-4`, trên vạch `--on-blue` 30% (`color-mix`). Mỗi `ld-route-card__price` có `ld-route-card__seats` (dt, 13/18 600), `ld-vnd` (dd, mục Price with "VND" under it; số đặt lại 16/22 700, mọi chữ `--on-blue`) và `ld-route-card__usd` (dd, 13/18).

```html
<article class="ld-route-card">
  <img class="ld-route-card__media" src="…" alt="" width="800" height="1000" />
  <span class="ld-route-card__badge ld-glass-thick"><svg aria-hidden="true">…</svg>Airport pickup</span>
  <div class="ld-route-card__body">
    <h2 class="ld-route-card__title"><a class="ld-route-card__link" href="/en/routes/hue-to-hoi-an">Hue → Hoi An</a></h2>
    <p class="ld-route-card__meta">≈ 3 hours · 120 km</p>
    <dl class="ld-route-card__prices">
      <div class="ld-route-card__price"><dt class="ld-route-card__seats">4 seats</dt><dd class="ld-vnd"><span class="ld-vnd__amount">1,200,000</span>&nbsp;<span class="ld-vnd__unit">VND</span></dd><dd class="ld-route-card__usd" aria-label="about 46 US dollars">~$46</dd></div>
    </dl>
  </div>
</article>
```

### Price with "VND" under it: `ld-vnd`

Giá ở thẻ đặt "VND" thành dòng riêng (PCAR-140). Số và "VND" nằm trong một phần tử, nên đọc và chép ra là "1,300,000 VND". Component `VndLines` (`apps/web/src/features/routes/components/vnd-lines.tsx`, PCAR-141) nhận `amount` ("1,300,000", đã định dạng theo ngôn ngữ) và `unit` ("VND"), và dựng cả `dd`; đặt nó trong `dl`. Hai phần đó là `vndParts` của `useRoutePrice`, từ `vndParts()` ở `apps/web/src/lib/routes/money.ts`; giá trên một dòng là `vnd`, từ `formatVnd()` ở cùng file. Component `VndText` (`vnd-text.tsx` cùng thư mục, PCAR-151) ghép hai phần đó khi mỗi phần có style riêng: `VndLines` và thẻ giá của `RoutePrices` dùng nó. Ngoài `formatVnd()` và `VndText`, không nơi nào ghép số với "VND" (PCAR-144). Dùng ở `ld-route-card`, `ld-card` và `ld-package`.

- `ld-vnd` mang cỡ của đơn vị, 13/18 600, và không đặt màu: chữ theo màu của thẻ, như `--on-blue` trên thẻ ảnh.
- `ld-vnd__amount`: số, kiểu price (17/22 800), `tabular-nums`, không xuống dòng. Thẻ có cỡ số khác thì đặt lại trên class này: `.ld-route-card .ld-vnd__amount` 16/22 700, `.ld-package .ld-vnd__amount` kiểu h2-sm; cả hai giữ chữ số thường của font (`font-variant-numeric: normal`), như giá của hai thẻ này trước PCAR-140.
- `ld-vnd__unit`: xuống dòng bằng `::before { content: '\A'; white-space: pre; }`. Không dùng `display: block`: Chromium và WebKit sẽ chép ra hai dòng.

```html
<dd class="ld-vnd"><span class="ld-vnd__amount">1,300,000</span>&nbsp;<span class="ld-vnd__unit">VND</span></dd>
```

### White route card: `ld-card`, `ld-fare`

Thẻ trắng của "More routes" (USR-ROUT02.18 của PCAR-140), component `RouteFareCard` (`apps/web/src/features/routes/components/route-fare-card.tsx`): `--surface` viền `--line` bo `--radius-lg`, `--shadow-sm`, cao bằng ô của nó. Cả thẻ là một link, một tab stop, như `ld-route-card`. Rê chuột: nhấc 3px và `--shadow-lg` trong `--dur-base`; giảm chuyển động thì không đổi gì. Focus: `--focus-ring` quanh thẻ.

- `ld-card__media`: ảnh 16:10 `object-fit: cover`; là class của `MediaImage`, nên dải màu khi chưa có ảnh cùng cỡ.
- `ld-card__body`: đệm 16px 20px 20px, các phần cách `--space-2`. `ld-card__title` (H3, 18/24 700) chứa `ld-card__link`, `::after` của link phủ thẻ. `ld-card__meta`: các `span` có icon `--icon-sm` `--blue-text` và chữ body-sm `--ink-muted`.
- `ld-fares`: `dl` hai cột cách `--space-2`, trên vạch `--line`, nằm ở đáy thẻ. Mỗi `ld-fare` có `ld-fare__label` (dt, caption `--ink-faint`), `ld-vnd` (số `--blue-text`, "VND" `--ink-faint`) và `ld-fare__usd` (dd, caption `--ink-muted`). Khi khách phóng chữ (NFR11 của PCAR-140), hai cột không còn vừa thì cột sau xuống dòng dưới; số không ngắt và cao tối đa 17% bề ngang của `ld-fares`, nên một giá tám chữ số không lòi khỏi thẻ.

```html
<article class="ld-card">
  <img class="ld-card__media" src="…" alt="" width="800" height="500" />
  <div class="ld-card__body">
    <h3 class="ld-card__title"><a class="ld-card__link" href="/en/routes/hue-to-da-nang">Hue → Da Nang</a></h3>
    <p class="ld-card__meta"><span><svg aria-hidden="true">…</svg>≈ 2 hours 30 minutes</span> <span><svg aria-hidden="true">…</svg>100 km</span></p>
    <dl class="ld-fares">
      <div class="ld-fare"><dt class="ld-fare__label">4 seats</dt><dd class="ld-vnd">…</dd><dd class="ld-fare__usd" aria-label="about 42 US dollars">~$42</dd></div>
    </dl>
  </div>
</article>
```

### Price card: `ld-price-card`, `ld-price-chip`

- `ld-price-card`: thẻ `--surface` viền `--line` bo `--radius-lg`, đệm `--space-5`. `ld-price-card__head` (icon `car` `--icon-lg` `--blue-text`, chữ 15/20 600), `ld-price-card__vnd` (kiểu h2-sm), `ld-price-card__usd` (16/26 600 `--ink-muted`), `ld-price-card__fits` (vạch `--line`, icon `users` `--icon-sm`, body-sm `--ink-muted`). Trang tour dùng thẻ này qua `PriceCards` (`apps/web/src/features/routes/components/price-cards.tsx`): từ 900px các thẻ xếp dọc trong cột 380px, form WhatsApp bên cạnh.
- Trang tuyến dùng biến thể của thẻ (USR-ROUT02.10, .11 của PCAR-140), ở `RoutePrices` (`route-prices.tsx`, style trong CSS module cùng tên, PCAR-147): đệm `--space-6`, `--shadow-sm`; góc trên phải có một icon `user` cỡ `--person-icon` màu `--blue-text` cho mỗi khách, 3 hay 6, `aria-hidden`; giá kiểu h2-sm, kiểu h2 từ 900px; `ld-price-card__fits` dùng icon `user`. Mỗi thẻ rộng tối đa 380px, cách nhau `--space-6`: một cột dưới 600px, cạnh nhau từ 600px. Trên các thẻ, dưới H2, là chip "Price per car, not per person." (`ld-chip` với icon `car`, được xuống dòng); dưới các thẻ, chỉ từ 900px, là "Book by chat" và các nút `ld-chat`. "VND" cùng dòng với số; khi khách phóng chữ (NFR11, PCAR-150), "VND" và các icon `user` được xuống dòng, và số cao tối đa 17% bề ngang của thẻ.
- `ld-price-chip`: giá "từ" dưới tên tour, dưới 900px (trang tuyến có chip riêng từ PCAR-146, mục Đầu trang tuyến): viên thuốc cao `--chip-h`, đệm 0 `--space-3`, nền `--blue-tint`, chữ `--blue-strong`: `ld-price-chip__label` 13px 600, `ld-price-chip__vnd` 15px 700, USD 13px.

### Included and not included: `ld-checklist`

Một thẻ `--surface` viền `--line` bo `--radius-lg`, đệm `--space-6`, hai `ld-checklist__col`: từ 600px hai cột ngăn bằng vạch dọc `--line`, dưới 600px xếp dọc ngăn bằng vạch ngang; một cột thì nằm bên trái. Mỗi cột có `ld-checklist__title` (H3, 18/29 700) và `ld-checklist__list` (ul) các `ld-checklist__item`: icon `--icon-md` rồi chữ body, từ dài hơn cột thì ngắt (NFR11 của PCAR-140). Dấu ✓ (`check`) màu `--blue-text`; danh sách có `ld-checklist__list--excluded` thì dấu ✗ (`x`) màu `--ink-muted`. Component `ChecklistFrame` (`apps/web/src/features/routes/components/checklist-frame.tsx`), trong `Checklist` có H2 kiểu h2-sm ở trang tour và trang thuê theo giờ.

`ld-checklist--ruled` là khung của trang tuyến (USR-ROUT02.13, .14 của PCAR-140; `RouteIncluded` ở `route-included.tsx`, PCAR-147): đệm `--space-6` nằm ở từng cột, nên vạch ngăn chạy hết khung; tiêu đề 18/24 700; một cột thì rộng hết khung.

### Steps of the airport pickup: `ld-steps`, `ld-step`

`ol` ba bước đón sân bay của trang tuyến (USR-ROUT02.15 của PCAR-140; `AirportPickup`, PCAR-147), mỗi bước là một `li` `ld-step`. Các bước cách nhau `--space-8`: từ 900px ba cột, dưới đó xếp dọc với vòng số bên trái chữ.

- `ld-step__num` (`aria-hidden`, vì `ol` đã nói thứ tự): vòng `--step-num` nền `--blue`, số `--on-blue` 17px 800, quầng 6px màu `--bg`.
- Nét đứt 2px `--sky` nối vòng này tới vòng sau, cách mỗi vòng `--space-3`: `::before` của `ld-step`, trừ bước cuối.
- `ld-step__title` (H3, 18/24 700) và `ld-step__text` (body `--ink-muted`; từ dài hơn cột thì ngắt, để chữ phóng to 200% không tràn, NFR11 của PCAR-140).

```html
<ol class="ld-steps">
  <li class="ld-step"><span class="ld-step__num" aria-hidden="true">1</span><h3 class="ld-step__title">Where your driver waits</h3><p class="ld-step__text">…</p></li>
</ol>
```

### Timeline: `ld-timeline`

Lịch trình của trang tour (USR-TRIP02.9): `ol` địa điểm dọc theo nét đứt bên trái (`::before`, 2px, nét 2 cách 8, `--blue-text`). Trang tuyến có hành trình riêng (mục dưới) từ PCAR-145. `ld-timeline__item` có chấm `--timeline-dot` màu `--blue`. Địa điểm có `ld-timeline__photo` (vuông `--stop-photo`, `--stop-photo-sm` dưới 600px, bo `--radius-md`, nền `--photo-sea` khi chưa có ảnh), `ld-timeline__name` (H3, 18/29 700) và `ld-timeline__text` (body `--ink-muted`). `ld-timeline__car` (`aria-hidden`) cao bằng cả danh sách, icon `car` `--icon-xl` ở đỉnh: ở trình duyệt có `animation-timeline: view()` và máy không giảm chuyển động, animation `ld-timeline-drive` dịch nó bằng `transform` từ mốc đầu tới mốc cuối theo cuộn; nơi khác xe đứng yên ở mốc đầu.

### Hành trình điểm dừng: `RouteJourney`

Khối "Stops along the way" của trang tuyến (USR-ROUT02.16 của PCAR-140): `apps/web/src/features/routes/components/route-journey.tsx`, style trong CSS module cùng tên (PCAR-145). Đặt trong `RouteSection` với `band` và câu dẫn; tuyến không có điểm dừng thì không có gì.

- `ol` gồm điểm đi ("Start"), các điểm dừng ("Stop 1 of 3", tên H3, mô tả, ảnh) và điểm đến ("Arrive"), thụt 64px (44px dưới 900px) bên một ray đứng 2px `--blue-text`, nét 5 cách 5. Trên ray: vòng `--journey-end` ở hai đầu, chấm `--timeline-dot` có quầng `--bg-alt` ở mỗi điểm dừng.
- Từ 900px chữ bên trái và ảnh bên phải, hai cột bằng nhau cách `--space-12`; dưới 900px ảnh trên chữ. Ảnh 3:2 bo `--radius-lg`, lazy; chưa có ảnh thì dải `--photo-sea` cùng khung.
- Xe: icon `car` trong vòng `--journey-car` màu `--blue`, `aria-hidden`.
- Chuyển động chỉ bằng CSS, chỉ `transform` và `opacity`, trong `@supports (animation-timeline: view())` và `prefers-reduced-motion: no-preference`: xe chạy theo cuộn của cả hành trình, từ `cover 25%` tới `cover 75%`; mỗi ảnh rõ dần từ 0,35 và nâng lên 24px, từ `entry 0%` tới `entry 70%`. Dưới 900px, `scroll-padding-bottom` của thanh liên hệ không tính vào khung nhìn, nên ảnh bắt đầu rõ khi ló ra khỏi thanh. Kiểu mặc định là trạng thái cuối: ảnh rõ, xe đứng yên ở điểm đi.
- Chụp cả trang thì bật giảm chuyển động, nếu không ảnh ngoài màn hình ra mờ.

### Đầu trang tuyến: `RouteHero`, `RouteLine`

Ảnh bìa và tấm tiêu đề của trang tuyến (USR-ROUT02.2–.7 của PCAR-140): `apps/web/src/features/routes/components/route-hero.tsx` và `route-line.tsx`, style trong CSS module cùng tên (PCAR-146).

- Ảnh bìa tràn ngang, cao cố định 340px, 560px từ 900px, `object-fit: cover`; chưa có ảnh thì dải `--photo-sea` cùng khung. Là ảnh duy nhất của trang có `fetchpriority="high"`; `sizes` 80vw từ 900px, 100vw dưới đó.
- Dưới 900px tấm tiêu đề có nền `--bg`, bo `--radius-xl` hai góc trên, đè ảnh `--space-6`, một cột theo thứ tự HTML: link "All routes", H1 (h2-sm), giá "from", dải cung đường với thời gian và quãng đường, các `ld-chip` có icon.
- Từ 900px là thẻ nổi `--surface` bo `--radius-xl`, `--shadow-lg`, đè ảnh 120px, thẳng hai mép với các khối bên dưới: cột `--content-max` trừ `--gutter` mỗi bên, nên rộng tối đa 1136px. H1 kiểu display; giá "from" sang cột phải, ở đáy, bằng vùng của CSS grid.
- Giá "from": dưới 900px là chip `--blue-tint` cao tối thiểu `--chip-h`, xuống dòng được; từ 900px là ba dòng căn phải. "per car" (`RoutePage.perCar`) luôn đứng cuối, sau USD không ngoặc, kể cả khi chưa có tỷ giá.
- `RouteLine` nhận `from`, `to`, `stopCount`: một hàng gồm điểm đi, nét đứt `--blue-text` có một chấm `--blue` cho mỗi điểm dừng, điểm đến; cả dải `aria-hidden`. Tên rộng tối đa 40% dải và xuống dòng, không bị cắt. Tới 8 điểm dừng: chấm 10px, quầng 3px `--surface`; từ 9 điểm dừng: chấm 4px, không quầng. Các chấm cách nhau ít nhất 2px.

### Sheet: `ld-sheet`

Tấm nội dung đè lên mép dưới ảnh bìa trang tour, component `DetailHero` (trang tuyến có tấm riêng từ PCAR-146, mục Đầu trang tuyến): dưới 900px nền `--bg`, bo `--radius-xl` hai góc trên, đè ảnh `--space-6`, đệm theo `--gutter`; từ 900px thẻ nổi `--surface` rộng theo cột `--content-max`, bo `--radius-xl`, `--shadow-lg`, đè ảnh `--space-16`, đệm `--space-8`.

### Call to action: `ld-cta`

Băng `--blue` bo `--radius-xl`, chữ `--on-blue`, đệm `--space-6` (`--space-8` từ 600px); từ 900px chữ bên trái, nút bên phải. `ld-cta__title` (H2, kiểu h2-sm), `ld-cta__text` (body), rồi `ld-chat`. `ld-cta__deco` là SVG `aria-hidden` ở nửa phải, sau chữ: `ld-cta__path` là nét đứt cong (2px, 6 cách 8, `--on-blue` 35%), `ld-cta__car` là xe màu `--on-blue`.

Component `CtaBand` (`apps/web/src/features/routes/components/cta-band.tsx`) có prop tùy chọn `narrowActions`, trang tuyến (USR-ROUT02.19 của PCAR-140), Giới thiệu và Cách đặt xe (USR-INFO01.8, USR-INFO03.5 của PCAR-152) dùng: từ 900px nhóm nút rộng tối đa 420px và căn phải, tiêu đề `text-wrap: balance`. Không có prop đó thì băng như trên.

### Frame of the route page: `RouteSection`

Khung của trang tuyến (PCAR-141, mục "Khung trang" của [plan.md PCAR-140](../specs/PCAR-140/plan.md)). Không có cột nào bọc mọi khối: mỗi khối dưới tấm tiêu đề tự có cột `--content-max`, lề `--gutter` nằm trong cột (nội dung rộng tối đa 1136px), và khoảng cách phía trên 48px, 80px từ 900px. Khối không có thì không để lại khoảng trống.

- `<main>` của trang tuyến đặt `--gutter` 16px ở mọi bề ngang dưới 900px (`page.module.css`). Header, footer và trang khác giữ `--gutter` của `tokens.css`, 24px từ 600px.
- `RouteSection` (`apps/web/src/features/routes/components/route-section.tsx`) là khung của năm khối có H2: `id` (`RouteSectionId`: `prices`, `included`, `airport`, `stops`, `more`; không đổi tên sau khi lên Production), `title` là H2 kiểu h2 (h2-sm dưới 900px) đặt tên cho `section`, `lead` là chip hay câu dẫn cách H2 12px, `band` là dải nền `--bg-alt` tràn ngang cho khối điểm dừng. Khoảng cách phía trên là đệm của `section`, nên link tới `id` còn chỗ trên H2.
- Khối không có H2 thì không dùng `RouteSection`: thẻ chiều ngược lại (`ReturnTripLink`) nằm trong class `block` của `page.module.css`, cùng cột và khoảng cách.
- Không dùng `100vw` cho dải tràn ngang: nó tính cả thanh cuộn. Không đặt `overflow` ở phần tử nào bao khối điểm dừng: xe chạy theo `view()`, sẽ đứng yên trong khung cuộn mới.

### Phần giới thiệu và mục lục: `RouteSummary`, `RouteContents`

Câu tóm tắt, đoạn giới thiệu và mục lục "On this page" của trang tuyến (USR-ROUT02.8, .22 của PCAR-140; PCAR-149). Lưới hai cột nằm ở class `summary` của `page.module.css`: cách tấm tiêu đề `--space-6`, `--space-16` từ 900px; từ 900px cột chữ và cột mục lục 260px, cách nhau `--space-16`.

- `RouteSummary` (`apps/web/src/features/routes/components/route-summary.tsx`): câu tóm tắt kiểu lead, rồi các đoạn giới thiệu kiểu body cách nhau `--space-4`; rộng tối đa 68ch; từ dài hơn cột thì ngắt (NFR11 của PCAR-140).
- `RouteContents` (cùng thư mục, style trong CSS module cùng tên) là `nav` có `aria-label`, đứng sau phần giới thiệu trong HTML, chỉ từ 900px (dưới đó `display: none`), không dính khi cuộn: vạch trái 2px `--line`, đệm trái `--space-6`; tên 13/18 700 `--ink-faint`, không phải heading; mỗi dòng 15/22 600 `--ink-muted`, cao tối thiểu 32px. Rê chuột: `--blue-text`; focus: `--focus-ring` bo `--radius-xs`.
- Các dòng do hàm `routeContents()` trả (`apps/web/src/features/routes/model/route-contents.ts`), theo đúng điều kiện mà mỗi khối dùng để ẩn. Đổi điều kiện ẩn của một khối thì đổi cả ở đây; `e2e/route-contents.spec.ts` so các dòng với các khối có trên trang. Link là `<a href="#prices">` thường, không qua `Link` của next-intl, nên không thêm JS và dùng được khi tắt JS.

### Hàng thẻ cuối trang: `CardRow`

Hàng tối đa 3 thẻ ở cuối trang tuyến và trang tour: `apps/web/src/features/routes/components/card-row.tsx`, style trong CSS module cùng tên (tách khỏi `MoreRoutes` ở PCAR-148). Từ 900px lưới 3 cột cách `--space-6`; dưới 900px một hàng vuốt ngang bằng CSS thuần (`scroll-snap-type: x mandatory`), mỗi thẻ rộng 78% khung, cách `--space-3`, dừng ở lề của trang. `label` là tên của nhóm (chữ của H2 phía trên), `items` là danh sách, `renderCard` dựng thẻ. Thẻ dùng `sizes` là `CARD_ROW_SIZES`, ảnh lazy. Hai khối dùng nó, khối nào không có thẻ thì không có section:

- `MoreRoutes` (cùng thư mục): "More routes from {from}" của trang tuyến (USR-ROUT02.18 của PCAR-140), là `RouteSection` với id `more`, thẻ trắng `RouteFareCard` (mục White route card).
- `MoreDayTrips` (`apps/web/src/features/day-trips/components/more-day-trips.tsx`): "More day trips from {city}" của trang tour (USR-TRIP02.26), H2 kiểu h2-sm, thẻ ảnh `TourCard`.

### Thẻ chiều ngược lại: `ReturnTripLink`

Thẻ "Return trip" của trang tuyến (USR-ROUT02.17 của PCAR-140): `apps/web/src/features/routes/components/return-trip-link.tsx`, style trong CSS module cùng tên. Cả thẻ là một `a`: nền `--surface`, viền `--line`, bo `--radius-lg`, đệm `--space-5` `--space-6`; nhãn 13/18 700 `--ink-faint` không viết hoa, tên tuyến 18/24 700 `--ink`, icon `arrow-right` `--icon-lg` `--blue-text` ở cuối. Rê chuột: viền `--blue-text`; focus: `--focus-ring`. Thẻ "Hourly car hire" ở danh sách tour (USR-TRIP01.11, `HourlyHireLink`) giữ kiểu cũ trong CSS module riêng của nó: đệm `--space-4` `--space-5`, nhãn `--blue-text` viết hoa, chữ 18/29 700.

### Contact bar: `ld-contactbar`

Thanh `nav` cố định ở đáy trang tuyến và trang tour, chỉ dưới 900px: cao `--contactbar-h` cộng `env(safe-area-inset-bottom)`, nền `--surface` đặc (không kính, AC40 của PCAR-8), viền trên `--line`, `--shadow-up`. Bên trong, `ld-contactbar__row` là một hàng nút cao `--tap-min` cách `--space-2` (nút đầu `ld-btn ld-btn--primary`, các nút sau `ld-chat__btn`), cuộn ngang với `scroll-snap` (`scroll-padding-inline` bằng đệm, để nút được căn theo đệm chứ không theo mép màn hình), ẩn thanh cuộn; mép phải của hàng, không phải của thanh, mờ dần trên `--space-10`, nên nền thanh vẫn đặc và không lộ nội dung trang phía sau; đệm cuối hàng cũng `--space-10`, nên nút cuối hiện rõ khi cuộn hết, và không gì bị mờ khi hàng vừa khung. Component `apps/web/src/features/routes/components/contact-bar.tsx` (PCAR-71); `lead_location` là tham số (PCAR-115). Khi trang có thanh, dưới 900px `body` có đệm dưới và `:root` có `scroll-padding-bottom` bằng chiều cao thanh, để chữ cuối và phần tử đang focus không nằm sau thanh (WCAG 2.4.11).

## Day trip pages: `trips.css`

Các class của trang tour (USR-TRIP02) và trang thuê xe theo giờ (USR-TRIP03) của PCAR-104, theo các mục "mới" của mục Design System trong [docs/specs/PCAR-104/design.md](../specs/PCAR-104/design.md); PCAR-107 dựng chúng. Epic này không thêm token. `layout.tsx` của `src/app/[locale]/day-trips` (Story "Danh sách tour") và của `src/app/[locale]/hourly-car-hire` (Story "Trang thuê xe theo giờ") import `routes.css` rồi `trips.css`, vì vài class ở đây dựng trên class của `routes.css` (`ld-timeline`, `ld-price-card`); layout gốc, trang chủ, trang tuyến và CSS chung không import nó. `design-system.test.ts` kiểm token, màu, thứ tự lớp, danh mục này, và tương phản của `ld-choice` khi được chọn và của lỗi `ld-field` ở cả bốn tổ hợp theme.

### Itinerary rows: `ld-timeline__time`, `ld-timeline__item--place`, `ld-timeline__item--note`

`ld-timeline` của `routes.css` (mục Timeline) với hai kiểu dòng, không có mốc điểm đi hay điểm đến riêng (USR-TRIP02.9–.11):

- `ld-timeline__time`: giờ ở đầu dòng, 15/20 700 `--blue-text`, số cùng độ rộng (`tabular-nums`), không xuống dòng. Giờ đứng trước tên trong DOM, nên trình đọc màn hình đọc "08:30" trước.
- `ld-timeline__item--place` (dòng Địa điểm): chấm đặc `--blue` của `ld-timeline__item`; lưới hai cột, giờ (nếu có) trải hết hàng đầu, rồi `ld-timeline__photo` và khối chữ (`ld-timeline__name` H3, `ld-timeline__text`), cách `--space-2` theo dọc và `--space-4` theo ngang. Khi dòng có giờ, chấm nằm giữa dòng giờ.
- `ld-timeline__item--note` (dòng chữ tự do): chấm rỗng, viền 2px `--blue-text` trên `--bg`, như vòng điểm đi của trang tuyến; một `ld-timeline__note` (`p`, 16/26 600 `--ink`, xuống dòng được) chứa giờ, dấu "·" rồi chữ.

```html
<ol class="ld-timeline">
  <li class="ld-timeline__item ld-timeline__item--place">
    <span class="ld-timeline__time">08:30</span>
    <img class="ld-timeline__photo" src="…" alt="" />
    <div><h3 class="ld-timeline__name">Thien Mu Pagoda</h3><p class="ld-timeline__text">…</p></div>
  </li>
  <li class="ld-timeline__item ld-timeline__item--note">
    <p class="ld-timeline__note"><span class="ld-timeline__time">12:00</span> · Lunch</p>
  </li>
</ol>
```

### Booking card: `ld-booking`

Thẻ của form WhatsApp (USR-TRIP02.15, USR-TRIP03.14): `form` nền `--surface`, viền `--line`, bo `--radius-lg`, đệm `--space-5`, các phần xếp một cột cách `--space-4`. `ld-booking__title` là H3 18/24 700, đích của `aria-labelledby` của form. Nút `ld-btn ld-btn--primary ld-btn--lg ld-btn--block` là con trực tiếp, cách ô cuối `--space-5`. Trang nào cần xếp ô thành lưới (USR-TRIP03.14 từ 900px) thì làm ở CSS module của trang.

### Field: `ld-field`

Một ô của form trên nền đặc: nhãn trên, ô dưới, lỗi dưới cùng, cách nhau `--space-1-5`.

- `ld-field` trên `div` hay `fieldset` (bỏ viền và đệm gốc). `legend` của `fieldset` nổi (`float`), nên nó xếp như nhãn của ô khác.
- `ld-field__label`: 15/20 600 `--ink`, trên `label`, `legend` hay `span`.
- `ld-field__control`: `input` (như `type="date"` gốc) hay `select`, cao tối thiểu `--control-md`, bo `--radius-md`, nền `--surface`, viền `--line`, chữ 15/20 `--ink`; focus bằng `--focus-ring`. `select` bỏ mũi tên gốc và vẽ mũi tên bằng hai nửa gradient `--ink-muted` ở cuối ô.
- Lỗi: ô có `aria-invalid="true"` thì viền 2px `--accent-text` (viền 1px cộng bóng trong 1px, nên không gì xê dịch), và `aria-describedby` trỏ tới `ld-field__error`: icon `alert` `--icon-sm` `--accent-text`, chữ 13/18 600 `--ink`, như `ld-search__error`. Không có lỗi thì không render `ld-field__error`.
- `ld-field--row`: nhãn bên trái, control bên phải, hàng cao tối thiểu `--control-lg`, cho ô Số khách; `ld-stepper` trong nó không có khoảng cách trên.

```html
<div class="ld-field">
  <label class="ld-field__label" for="trip-date">Date (optional)</label>
  <input class="ld-field__control" id="trip-date" type="date" aria-invalid="true" aria-describedby="trip-date-error" />
  <p class="ld-field__error" id="trip-date-error" role="alert"><svg aria-hidden="true">…</svg>This date has passed…</p>
</div>
<div class="ld-field ld-field--row">
  <span class="ld-field__label" id="trip-passengers-label">Passengers</span>
  <div class="ld-stepper ld-stepper--solid" role="group" aria-labelledby="trip-passengers-label">…</div>
</div>
```

### Choice: `ld-choice`

Nhóm radio gốc vẽ thành viên thuốc (USR-TRIP02.19, USR-TRIP03.19), trong `fieldset.ld-field` có `legend`. `ld-choice` xếp các viên cách `--space-2`, xuống dòng khi không đủ chỗ. Mỗi `ld-choice__option` là `label` cao tối thiểu `--control-md`, bo `--radius-full`, đệm 0 `--space-4`, nền `--surface`, viền `--line`, chữ 15/20 600 `--ink`. `ld-choice__input` (radio) phủ cả viên, trong suốt, vẫn nhận focus và phím mũi tên như mọi nhóm radio. Viên được chọn: nền `--blue-tint`, viền 2px `--blue-text` (viền 1px cộng bóng trong 1px), chữ `--blue-strong`, và icon `check` `--icon-sm` hiện trước chữ, nên lựa chọn không chỉ dựa vào màu. Radio có focus bằng phím thì `--focus-ring` vẽ quanh viên.

```html
<fieldset class="ld-field">
  <legend class="ld-field__label">Car</legend>
  <div class="ld-choice">
    <label class="ld-choice__option"><input class="ld-choice__input" type="radio" name="car" value="4" checked /><svg aria-hidden="true">…</svg>4 seats</label>
    <label class="ld-choice__option"><input class="ld-choice__input" type="radio" name="car" value="7" /><svg aria-hidden="true">…</svg>7 seats</label>
  </div>
</fieldset>
```

### Stepper on a solid surface: `ld-stepper--solid`

`ld-stepper` (mục Message bar) trên nền đặc của `ld-booking` (USR-TRIP02.18): nút tròn nền `--bg-alt` viền `--line` thay cho `--liquid-sheen` và `--rim-low`, vì không có kính phía sau để sáng lên. Cỡ, vùng bấm và `aria-disabled` giữ như `ld-stepper`.

### Package card: `ld-package`

Thẻ một gói thuê theo giờ (USR-TRIP03.8–.11): `article` nền `--surface`, viền `--line`, bo `--radius-lg`, đệm `--space-5`.

- `ld-package__title`: H3 18/24 700 `--ink`, icon `clock` `--icon-sm` ở đầu.
- `ld-package__cars`: `dl`, mỗi loại xe có giá một `ld-package__car` (`div`). Dưới 600px một cột, các xe ngăn bằng vạch `--line`; từ 600px hai cột đều nhau, mỗi xe trong một ô viền `--line` bo `--radius-md` đệm `--space-4`, nên gói chỉ có xe 4 chỗ giữ cỡ một cột bên trái.
- Giá của mỗi xe dùng lại các phần của `ld-price-card` (mục Price card): `ld-price-card__head` (`dt`), `ld-price-card__usd`, `ld-price-card__fits` (`dd`). Giá VND là `ld-vnd` (mục Price with "VND" under it): số giữ kiểu h2-sm `--ink`, "VND" ở dòng riêng `--ink-faint`.
- `ld-package__extras` (`dd`): giá vượt giờ và vượt km, trên vạch `--line`; mỗi `ld-package__extra` một dòng body-sm, nhãn `--ink-muted` và `ld-package__extra-value` `--ink` 600. Không có giá vượt nào thì không render nó.

```html
<article class="ld-package">
  <h3 class="ld-package__title"><svg aria-hidden="true">…</svg>4 hours · up to 50 km</h3>
  <dl class="ld-package__cars">
    <div class="ld-package__car">
      <dt class="ld-price-card__head"><svg aria-hidden="true">…</svg>4 seats</dt>
      <dd class="ld-vnd"><span class="ld-vnd__amount">800,000</span>&nbsp;<span class="ld-vnd__unit">VND</span></dd>
      <dd class="ld-price-card__usd" aria-label="about 31 US dollars">~$31</dd>
      <dd class="ld-price-card__fits"><svg aria-hidden="true">…</svg>Fits up to 3 passengers</dd>
      <dd class="ld-package__extras">
        <p class="ld-package__extra"><span>Extra hour</span><span class="ld-package__extra-value">150,000&nbsp;VND (~$6)</span></p>
      </dd>
    </div>
  </dl>
</article>
```

## Information pages: `info.css`

Các class của các trang thông tin (USR-INFO01–05) của PCAR-152, theo các mục "mới" của mục Design System trong [docs/specs/PCAR-152/design.md](../specs/PCAR-152/design.md); PCAR-155 dựng chúng. Trang chính sách (USR-INFO05, PCAR-157) dùng `ld-breadcrumb`, `ld-prose`, `ld-docs`, `ld-toc`, `ld-note`; layout của nhóm `src/app/[locale]/(policies)` import `info.css`. Giới thiệu và Cách đặt xe (USR-INFO01, 03, PCAR-158) dùng `ld-trust-strip`, `ld-prose`, `ld-steps` và `ld-cta`, nên layout của nhóm `src/app/[locale]/(guides)` import `routes.css` rồi `info.css`; FAQ (USR-INFO04, PCAR-158) dùng `ld-faq` và layout của `src/app/[locale]/faq` chỉ import `info.css`. Trang Liên hệ (USR-INFO02, PCAR-159) dùng `ld-breadcrumb`, `ld-channels`, `ld-qr`, `ld-copyid`, `ld-map` và `ld-cta`; layout của nó import `routes.css` rồi `info.css`. Chỉ `layout.tsx` của bảy trang thông tin import nó; trang nào vẽ `ld-cta` hay `ld-steps` thì import `routes.css` trước nó. Trang chủ, trang tuyến và trang tour không mang nó (test `info.css (PCAR-152)`).

Phần của từng Story, không có ở đây: cột chữ và khoảng cách giữa các khối của trang (CSS module của trang), cột "Help" của footer, hai mã script và chuỗi cố định của từng khối. Không khối nào cuộn ngang hay cắt chữ (AC27): tên, số hay ID dài thì xuống dòng.

### Breadcrumb: `Breadcrumb`, `ld-breadcrumb`

`src/components/breadcrumb.tsx` (USR-INFO01.1): `nav` có `aria-label`, `ol.ld-breadcrumb` 14/22 600 `--ink-muted`; mỗi trang một `ld-breadcrumb__item`, dấu "/" do CSS viết (trình đọc màn hình không đọc), trang trên là `ld-breadcrumb__link` với vùng bấm `--tap-min`, trang này là `aria-current="page"`.

```tsx
<Breadcrumb label={t('breadcrumb')} parents={[{ name: t('home'), href: '/' }]} current={t('about')} />
```

### Page intro: `PageIntro`

`src/features/info-pages/components/page-intro.tsx` (USR-INFO01.1–.3, USR-INFO03.1–.2, USR-INFO04.1): breadcrumb, một H1 (`display-sm`, từ 900px `display`) và câu dẫn `lead` `--ink-muted` của Giới thiệu, Cách đặt xe và FAQ. `textLang` đặt `lang` cho H1 và câu dẫn khi chữ của admin không ở ngôn ngữ của trang.

### Markdown: `Markdown`, `ld-prose`

`parseMarkdown()` (`src/lib/markdown/parse-markdown.ts`) đọc chữ của admin thành cây; `Markdown` (`src/components/markdown.tsx`) vẽ cây ở server. Trình duyệt không nhận mã nào của nó, không có `dangerouslySetInnerHTML`, không có thư viện. Cú pháp là của mục Markdown trong spec: `##`, `###`, `**đậm**`, `[nhãn](đích)`, danh sách `-` và `1.`, `>` trích dẫn. Dấu khác, thẻ HTML, ảnh, và link có đích ngoài danh sách cho phép giữ nguyên là chữ. Bộ đọc của admin và api phải cho cùng kết quả trên `e2e/contract/markdown-examples.json`.

- `{brand}` được thay trong từng đoạn chữ sau khi đọc (`fill-brand.ts`), nên tên thương hiệu có dấu Markdown vẫn là chữ, và `{brand}` trong đích link không được thay.
- Link nội bộ (`/faq`) theo ngôn ngữ của trang; link ngoài thì không đổi.
- `numberSections` đặt cho mỗi H2 id `section-1`, `section-2`… (`sectionId()`), cho mục lục `ld-toc`. Chỉ bật cho một bài của trang.
- `ld-prose` bọc ngoài: chữ 16/26, từ 900px là `--text-prose`/`--leading-prose`, rộng tối đa 68ch; H2 24/30 700, H3 18/24 700; dấu đầu dòng và link màu `--blue-text`; trích dẫn cỡ H3 600, vạch `--accent` ở trên.

```tsx
<div className="ld-prose">
  <Markdown blocks={parseMarkdown(page.body)} brand={brand} numberSections />
</div>
```

### Strip of strengths: `ld-trust-strip`

`ul` bốn ô (USR-INFO01.5): nền `--surface`, viền `--line`, `--radius-lg`. Một cột đến 420px, 2 × 2 dưới 900px, từ 900px bốn ô một hàng có vạch ngăn. Mỗi `ld-trust-strip__item` có `ld-trust-strip__icon` (ô `--control-sm` nền `--blue-tint`, icon `--blue-strong`), `ld-trust-strip__title` 15/20 600 và `ld-trust-strip__text` 13/18.

```html
<ul class="ld-trust-strip">
  <li class="ld-trust-strip__item">
    <span class="ld-trust-strip__icon"><svg aria-hidden="true">…</svg></span>
    <div><p class="ld-trust-strip__title">Fixed price per car</p><p class="ld-trust-strip__text">…</p></div>
  </li>
</ul>
```

### Channel cards: `ld-channels`, `ld-channel`

Các kênh của trang Liên hệ (USR-INFO02.4, .5). `ld-channels` một cột, hai cột từ 600px; `ld-channels__wide` trên `li` của WeChat trải hết hàng. `ld-channel` cao tối thiểu `--channel-h`, viền `--line`, `--radius-lg`: `ld-chat__dot`, `ld-channel__text` (`ld-channel__name` 17/24 700, `ld-channel__id` 14/20 600), mũi tên `ld-channel__end`. `ld-channel--wechat` không phải link: `ld-qr` (`--qr-w-sm`, từ 600px `--qr-w-lg`), tên, `ld-channel__hint` và `ld-copyid`; thiếu chỗ thì chữ xuống dưới mã.

```html
<ul class="ld-channels">
  <li>
    <a class="ld-channel" href="https://wa.me/…">
      <span class="ld-chat__dot ld-chat__dot--whatsapp"><svg aria-hidden="true">…</svg></span>
      <span class="ld-channel__text"><span class="ld-channel__name">WhatsApp</span><span class="ld-channel__id">+84 …</span></span>
      <svg class="ld-channel__end" aria-hidden="true">…</svg>
    </a>
  </li>
  <li class="ld-channels__wide">
    <div class="ld-channel ld-channel--wechat">
      <span class="ld-chat__dot ld-chat__dot--wechat"><svg aria-hidden="true">…</svg></span>
      <span class="ld-qr"><img src="…" alt="…" /></span>
      <div class="ld-channel__text"><p class="ld-channel__name">WeChat</p><p class="ld-channel__hint">…</p><p class="ld-copyid">…</p></div>
    </div>
  </li>
</ul>
```

Component `ChannelCards` (`apps/web/src/features/contact/components/channel-cards.tsx`, PCAR-159), thứ tự thẻ theo `contactPageChannelOrder`.

### Map: `ld-map`

Khung 4:3 nền `--bg-alt` (USR-INFO02.7), giữ chỗ nên trang không nhảy khi bản đồ hiện: lúc đầu có `ld-map__pin` và nút "Show map" (`ld-btn ld-btn--secondary`), bấm rồi thay bằng `iframe` phủ hết khung. Link "Open in Google Maps" nằm dưới khung, không đè lên bản đồ.

Component `ContactMap` (`apps/web/src/features/contact/components/contact-map.tsx`, PCAR-159): `iframe` chỉ được tạo khi khách đã cuộn, khung trong tầm nhìn và trang đứng yên 200 ms, hay khi khách bấm "Show map"; bấm thì focus vào khung. CSP `frame-src` chỉ mở đúng `https://www.google.com/maps/embed`.

### Questions: `ld-faq`

Trang FAQ (USR-INFO04.2, .3), chạy không cần script. `ld-faq__nav` là các link `ld-faq__chip` tới từng nhóm, cao `--tap-min`, xuống dòng khi hết chỗ. Mỗi câu là một `ld-faq__item` (`details`); `ld-faq__question` (`summary`) cao tối thiểu 64px, chữ 17/24 600, từ 900px 18/26; `ld-faq__mark` là ô tròn 32px có icon `plus`, mở ra thì xoay thành dấu x trên nền `--blue`. `ld-faq__answer` bọc `Markdown`, chữ 16/26 `--ink-muted`.

```html
<details class="ld-faq__item">
  <summary class="ld-faq__question">How do I pay?<span class="ld-faq__mark"><svg aria-hidden="true">…</svg></span></summary>
  <div class="ld-faq__answer"><p>…</p></div>
</details>
```

### Policy pages: `ld-docs`, `ld-toc`, `ld-note`

- `ld-docs` (USR-INFO05.3): `ul` các `ld-docs__link` cao `--tap-min` trên nền `--bg-alt`; trang đang mở có `aria-current="page"`, nền `--surface`. Xuống dòng trên màn hình hẹp.
- `ld-toc` (USR-INFO05.4): `nav` chỉ hiện từ 900px, vạch `--line` bên trái; `ld-toc__title`, `ld-toc__list`, `ld-toc__link` trỏ tới `#section-<n>`. Không đánh dấu mục đang xem: việc đó cần script.
- `ld-note` (USR-INFO05.6): ô nền `--bg-alt` rộng bằng bài, `ld-note__text` 600 bên trái, một `ld-btn` bên phải; hẹp thì nút xuống dưới.

## Fleet pages: `fleet.css`

Ba kiểu chữ mới, và các phần của tài xế, của trang Đội xe (USR-FLT01) và trang Tài xế (USR-FLT02) của PCAR-154, theo mục Design System của [docs/specs/PCAR-154/design.md](../specs/PCAR-154/design.md); PCAR-177 dựng chúng. `layout.tsx` của hai trang import file này sau ba file của layout chung; trang nào vẽ `ld-cta` hay `ld-vnd` thì import cả `routes.css`, trang nào vẽ `ld-breadcrumb` thì import cả `info.css`. Không trang nào khác mang nó (NFR2, test `fleet.css (PCAR-154)`), nên token của ba kiểu chữ khai ngay trong file này, không ở `tokens.css`.

| Class | Cỡ | Dòng | Cách chữ | Đậm | Dùng cho |
|---|---|---|---|---|---|
| `ld-figure` | `--text-figure` 24px; dưới 900px `--text-figure-sm` 20px | `--leading-figure` 28px; dưới 900px `--leading-figure-sm` 24px | `--tracking-figure` -0.02em | 800 | Số của ô số liệu, trên `--surface` (USR-FLT01.5); chữ số cùng độ rộng |
| `ld-from-price` | `--text-from-price` 22px | `--leading-from-price` 28px | `--tracking-from-price` -0.015em | 800 | Giá "from" của loại xe (USR-FLT01.7) |
| `ld-quote` | `--text-quote` 20px; dưới 900px `--text-quote-sm` 18px | `--leading-quote` 30px; dưới 900px `--leading-quote-sm` 27px | `--tracking-quote` -0.01em | 600 | Câu nổi bật của tài xế (USR-FLT02.6) |

Cả ba màu `--ink`. Ở tiếng Hàn, Nhật, Trung: cách chữ 0, đậm tối đa 700, dòng của `ld-quote` là 1.75 lần cỡ chữ. Khung của ô số liệu và vạch trên giá nằm ở CSS module của trang Đội xe.

Trang Đội xe (PCAR-186) ở `apps/web/src/features/fleet/components/`: `cars-page.tsx` là cả trang, `car-section.tsx` là khối của một loại xe (chữ ở `use-car-section.ts`), `ask-for-car.tsx` là nút hỏi xe, một `ChatOpener` có tin riêng. Ô số liệu co theo bề rộng khối bằng `@container`: hai cột khi khối hẹp hơn 20rem.

Trang Tài xế và dải tài xế của trang Đội xe (PCAR-188) ở cùng thư mục, không component nào có script của trình duyệt. CSS của chúng ở `fleet.css`, không ở CSS module: Next gộp các CSS module nhỏ vào một file mà trang tuyến, tour và Liên hệ cũng mang (NFR2).

| Component | Chỗ dùng | Class và ghi chú |
|---|---|---|
| `FleetPageHead` | USR-FLT01.1, USR-FLT02.1 | Breadcrumb, H1 `ld-fleet-title` (`display-sm`, từ 900px `display`) và câu dẫn `ld-fleet-lead` của cả hai trang; khoảng trống dưới nó là của từng trang |
| `DriverPhoto` | USR-FLT01.9, USR-FLT02.2, .3 | `<picture>` có class `ld-driver-photo` (`display: contents`) bọc `<img>` thường, `src` từ `driverPhotoPath()` với `size` là `small` (216 × 216) hay `large`. Mặc định `lazy`; `priority` chỉ cho ảnh của hồ sơ đầu. **Không dùng `next/image` cho ảnh tài xế:** cache của nó còn phục vụ ảnh khi tài xế đã ẩn (NFR9) |
| `DriversStrip` | USR-FLT01.9 | `ld-driver-band`: nền `--bg-alt`, `--radius-xl`; bên trái `ld-driver-band__title` (kiểu H3) và `ld-driver-band__text`, bên phải `ld-driver-band__end` có `ld-driver-band__faces` (tối đa ba `ld-driver-band__face` cỡ `--space-16`, chồng nhau 14px) và link `ld-btn--secondary`. Dưới 900px xếp một cột. Không có tài xế thì không vẽ gì |
| `DriversPage` | USR-FLT02 | Trong `<main>` có class `ld-drivers-page`. Hàng ảnh tròn `ld-driver-faces`: `ld-driver-faces__link` rộng 108px, `ld-driver-faces__photo` 72px, `ld-driver-faces__name`; xuống dòng, không cuộn ngang. `ld-drivers` bọc các hồ sơ, `ld-drivers__cta` cách trên `ld-cta`. Không có tài xế thì chỉ còn đầu trang và `ld-drivers__cta--alone` |
| `DriverProfile` | USR-FLT02.3–.7 | `ld-driver`: `ld-driver__photo` vuông dưới 900px, 4:5 rộng tối đa 420px từ 900px, đổi bên xen kẽ; `ld-driver__body` có `ld-driver__name` (H2), `ld-driver__languages` (các `ld-chip` có `lang` riêng), `ld-driver__facts` với các `ld-driver__fact`, `ld-quote` kèm `ld-driver__quote` có dấu ngoặc kép `--accent`, và `ld-driver__intro` giữ dấu xuống dòng của admin |

Mọi ô ảnh có tỉ lệ cố định và nền `--bg-alt`, nên trang không nhảy khi ảnh tải chậm hay mất.

```html
<li><svg aria-hidden="true">…</svg><b class="ld-figure">3</b><span>passengers</span></li>
<b class="ld-from-price">900,000 VND</b>
<blockquote class="ld-quote">…</blockquote>
```

## Not yet in the design system

Các phần của design system "Lantern Drivers Web" chưa có trong code, làm cùng item dùng chúng:

- `ld-container`: bố cục của từng khối, ở CSS module của trang dùng nó. `ld-hero--full` và `ld-photo` đã có ở CSS module của hero (mục Hero), `ld-photo` của ảnh tuyến và địa điểm ở CSS module của `MediaImage` (mục Image of the api), `ld-footer` và `ld-header` ở CSS module của footer và header (mục Footer, Header).
- Logo chính thức của app chat: Epic đặt xe qua app chat (F05).
