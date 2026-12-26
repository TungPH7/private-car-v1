# Spec: Đội xe và tài xế

> **Epic:** PCAR-154 · **Jira:** https://phunghuutung12b4.atlassian.net/browse/PCAR-154 · **Status:** Draft

## Objective

Khách nước ngoài muốn biết xe nào và ai sẽ đón mình trước khi nhắn đặt xe. Hôm nay web chỉ ghi "xe 4 chỗ" hay "xe 7 chỗ" trên thẻ giá: không có ảnh xe, số vali, tiện nghi, và không có gì về tài xế. Epic này làm tính năng F06 trong [product.md](../PCAR-8/product.md), là Epic B của đợt ra mắt MVP.

Người dùng:

- **Khách du lịch nước ngoài**, phần lớn dùng điện thoại: xem xe có đủ chỗ cho người và hành lý không, tài xế có nói được ngôn ngữ của mình không.
- **Bạn, chủ nhà xe:** sửa loại xe và tài xế trên admin, ẩn tài xế đã nghỉ.

Thành công là khi:

- khách mở được trang Đội xe và trang Tài xế ở 6 ngôn ngữ (en, vi, ko, zh, ja, fr), có SEO;
- bạn sửa loại xe và tài xế trên admin, và web đổi theo trong 30 giây, không cần deploy;
- không thông tin nào của một tài xế lên web khi tài xế đó chưa đồng ý.

Tài liệu của Epic:

1. **Duyệt ở cổng ①:** SPEC này, có mục Non-functional requirements do sa viết dưới Objective và mục SEO do seo viết; và `design.md` do ux viết cạnh file này, từ 10 artboard của Epic trong design inbox.
2. **Duyệt ở cổng ②:** `plan.md` của sa, với khoảng 6–8 item. Mức heavy chỉ cho phần ảnh và dữ liệu cá nhân của tài xế.

### Phạm vi

**Trong Epic này:** mục Scope "In" của Epic, theo các màn hình sau; thêm hai link ở menu và footer (USR-HOME01), và một mục ở trang Privacy policy (USR-INFO05).

| Màn hình | Tên |
|---|---|
| USR-FLT01 | Đội xe |
| USR-FLT02 | Tài xế |
| ADM-FLT01 | Đội xe, tab Loại xe |
| ADM-FLT02 | Sửa loại xe |
| ADM-FLT03 | Đội xe, tab Tài xế |
| ADM-FLT04 | Thêm hoặc sửa tài xế |

**Ngoài Epic này:** mục Scope "Out" của Epic. Các phần đó, cùng hai phần cắt khi trả lời câu Q4 và Q5, có lý do và điều kiện để làm ở mục "Để sau MVP" của [product.md](../PCAR-8/product.md).

### Quyết định chung

Ngày 2026-12-26 bạn giao làm theo đề xuất, và main session chốt Q1–Q5 theo đó. Mã câu hỏi ghi cạnh quyết định của nó.

- **Bản vẽ là chuẩn về bố cục, SPEC là chuẩn về nội dung và hành vi.** Chữ cam trong ngoặc vuông của bản vẽ là chỗ chờ nội dung. Các chỗ khác bản vẽ nằm ở bảng bên dưới.
- **Dùng lại nền đang có,** không thêm hạ tầng: `app.vehicle_types`, API ảnh và nơi lưu ảnh của PCAR-52, bảng bản dịch theo ADR-0005, form và danh sách có thứ tự của admin, và cách làm mới web sau mỗi lần lưu.
- **Epic này lên sau các phần sau của PCAR-152:** bảng chọn app, tin nhắn mở đầu, cột Help ở footer và trang Privacy policy.
- **Chữ cố định** nằm trong file ngôn ngữ của web, dịch sẵn 6 ngôn ngữ: tiêu đề và câu dẫn của hai trang, tên loại xe, tên tiện nghi, 5 nơi sống (Đà Nẵng, Hội An, Huế, Quảng Trị, Quảng Bình).
- **Chữ bạn viết trên admin** có một bản mỗi ngôn ngữ: mẫu xe, câu nổi bật và lời giới thiệu của tài xế. Bản tiếng Anh bắt buộc. Ngôn ngữ nào thiếu thì web hiện bản tiếng Anh, có `lang="en"`; loại xe hay tài xế đó không bị ẩn.
- **Phần chưa có thì không hiện:** không ô trống, không ảnh vỡ. Riêng chỗ ảnh xe thì hiện dải màu `ld-photo`, như trang tuyến.
- **Đường dẫn** (Q2): trang Đội xe là `/cars` và có link sang trang Tài xế, một trang riêng ở `/drivers`. Hai đường dẫn giữ nguyên ở 6 ngôn ngữ, như `/routes`; seo xác nhận trong mục SEO.
- **Khi api lỗi,** hai trang giữ dữ liệu cuối cùng web lấy được, như PCAR-152.
- **Bản dịch:** AI dịch ko, zh, ja, fr của chữ cố định từ bản en. Bạn xem trên Development; không PR nào chờ duyệt bản dịch.

**Việc để sa chốt:**

- ảnh chân dung của tài xế đã tắt hay đã gỡ còn mở được bằng link cũ trong bao lâu. Ảnh của tuyến được giữ 30 ngày và cache lâu; ảnh người thật cần ngắn hơn. Đã chốt ở NFR9 và NFR13;
- tên các `lead_location` mới; và ngưỡng Lighthouse của trang Đội xe, không nới quá ngưỡng đang có của trang tuyến. Đã chốt ở NFR10 và NFR1.

**Việc để seo chốt trong mục SEO:** xác nhận hai đường dẫn (Q2), chữ của hai mục ở menu và footer, H1 và câu dẫn của hai trang.

**Việc để ux chốt trong `design.md`:** cách xếp 4 mục menu chính ở 900 px cho cả 6 ngôn ngữ; và hai màn danh sách của admin ở 390 px.

### Chỗ khác bản vẽ

| Bản vẽ | SPEC | Vì sao |
|---|---|---|
| Menu và footer không có mục Đội xe, Tài xế | Có cả hai (AC9) | Epic đòi; bản vẽ dùng lại khung trang cũ |
| ADM-FLT02: sửa được "Tên hiện trên web" và "Khách tối đa" | Hai phần này cố định, chỉ hiện để đọc (Q4) | Trang tuyến, tour, thuê theo giờ, JSON-LD và tin nhắn dùng cùng tên và số này |
| ADM-FLT02: ô "Mô tả ảnh (alt), tiếng Anh" | Không có ô này; web ghép alt từ tên loại xe và mẫu xe, ở ngôn ngữ trang | Một ô tiếng Anh không đủ cho 6 ngôn ngữ |
| USR-FLT01: giá "from" chỉ có VND | Có thêm USD như mọi giá "from" khác của web | Khách nước ngoài đã quen dòng này ở trang tuyến |
| ADM-FLT04: "Vuông, tối thiểu 800 px" | Theo luật ảnh của PCAR-52; chữ gợi ý là "Ảnh đứng, mặt ở giữa" | Web cắt ảnh 4:5, ảnh vuông (dưới 900 px) và ảnh tròn từ cùng một ảnh, nên ảnh gốc không cần vuông |
| ADM-FLT04: tài xế đồng ý hiện "ảnh, tên gọi và lời giới thiệu" | Kể đủ: ảnh, tên gọi, ngôn ngữ nói được, số năm lái, nơi sống và lời giới thiệu | Lời đồng ý phải khớp với những gì web hiện |

### Chỗ thay SPEC cũ

| Chỗ cũ | Trước | Từ Epic này |
|---|---|---|
| PCAR-152, mục SEO | Menu chính không thêm mục nào | Thêm Đội xe và Tài xế, sau Day trips |
| PCAR-152: AC4 | Cột "Help" có 5 link | Thêm hai link Đội xe và Tài xế, ngay sau About us |
| PCAR-152: AC3 | Trang Privacy nói bốn điều | Thêm một mục về tài xế (AC10) |

### Story: Trang Đội xe

Là khách, tôi muốn xem xe 4 chỗ và 7 chỗ trông thế nào, chở được bao nhiêu người và vali, để chọn đúng xe. Màn hình: USR-FLT01.

Quyết định:

- **Tiện nghi** (Q1) là danh sách cố định có icon, mỗi loại xe bật hay tắt riêng: điều hòa, nước uống, Wi-Fi, sạc điện thoại, ghế trẻ em khi đặt trước.
- **Số khách** (Q4) là 3 với xe 4 chỗ và 6 với xe 7 chỗ, cùng số với trang tuyến.
- **Giá "from"** của một loại xe là giá thấp nhất của loại đó trong các tuyến đang hiện ở ngôn ngữ trang. Giá tour và giá thuê theo giờ không tính, vì link dẫn tới danh sách tuyến.
- **Nút "Ask for this car"** mở bảng chọn app của PCAR-152. Khi JS chưa tải, nút là link tới trang Contact; khi không kênh nào hiện thì không có nút.

Tiêu chí:

- AC1: Given hai loại xe đủ nội dung, When mở trang, Then thấy breadcrumb, H1, câu dẫn, hai nút nhảy, rồi mỗi loại xe một khối theo thứ tự của `app.vehicle_types`. Mỗi khối có ảnh với chip số chỗ, tên, mẫu xe, ba ô số liệu (khách, vali lớn, túi nhỏ), các tiện nghi đang bật có icon, giá "from" và nút hỏi xe. Từ 900 px, ảnh và chữ đổi bên xen kẽ; hẹp hơn thì ảnh nằm trên chữ. When bấm một nút nhảy, Then trang tới đúng khối đó.
- AC2: Given các tuyến đang hiện ở `/en` có giá xe 4 chỗ là 450.000 và 1.200.000 VND, When xem khối xe 4 chỗ, Then thấy giá "from" 450.000 VND, viết như giá của danh sách tuyến, và link tới danh sách tuyến. When bạn đổi giá đó trên admin, Then trong 30 giây khối hiện giá mới. Given không tuyến nào đang hiện có giá xe 4 chỗ, Then khối không có giá và link.
- AC3: Given xe 7 chỗ chưa có ảnh, mẫu xe, số vali hay tiện nghi, When mở trang, Then khối vẫn có tên, số chỗ, số khách và nút hỏi xe; chỗ ảnh là dải màu; các phần còn lại không hiện.
- AC4: Given khách ở `/vi`, When bấm nút hỏi xe của xe 4 chỗ rồi chọn WhatsApp, Then tin soạn sẵn đúng bằng:

  ```
  Xin chào Lantern Drivers, tôi muốn đặt xe riêng.
  • Loại xe: Xe 4 chỗ
  Private car request: 4-seat car.
  ```

  Ở `/en` không có dòng tóm tắt. Web gửi một `generate_lead` có `lead_location` riêng của nút này, không mang nội dung tin.
- AC5: Given có tài xế đang hiện, When xem cuối trang, Then dải "Meet the drivers" có ảnh của tối đa 3 tài xế đầu và link tới trang Tài xế, rồi tới dải kêu gọi có các kênh đang hiện. Given không tài xế nào hiện, Then không có dải "Meet the drivers".

### Story: Trang Tài xế

Là khách, tôi muốn biết tài xế nói được ngôn ngữ của mình không và đã lái bao lâu, để yên tâm đặt xe. Màn hình: USR-FLT02.

Quyết định:

- Số năm lái là năm hiện tại, theo giờ Việt Nam, trừ năm bắt đầu lái.
- Ngôn ngữ nói được hiện bằng tên của chính ngôn ngữ đó, như "한국어", và chọn trong 6 ngôn ngữ của web.

Tiêu chí:

- AC6: Given ba tài xế đang hiện, When mở trang, Then thấy breadcrumb, H1, câu dẫn, dải ảnh tròn có tên của ba người, rồi ba hồ sơ, cả hai theo thứ tự của admin, và dải kêu gọi. Mỗi hồ sơ có ảnh 4:5 (dưới 900 px cắt vuông), tên gọi, các ngôn ngữ, số năm lái, nơi sống, câu nổi bật và lời giới thiệu. Từ 900 px, ảnh và chữ đổi bên xen kẽ. When bấm một ảnh tròn, Then trang tới đúng hồ sơ đó.
- AC7: Given tài xế lái từ năm 2012, sống ở Huế, nói tiếng Việt và tiếng Anh, chỉ có lời giới thiệu tiếng Anh, When mở `/fr` trong năm 2027, Then số năm là 15, nơi sống và nhãn viết bằng tiếng Pháp, hai chip là "Tiếng Việt" và "English", còn câu nổi bật và lời giới thiệu là bản tiếng Anh có `lang="en"`.
- AC8: Given không tài xế nào hiện, When mở trang, Then trang trả 200, có H1, câu dẫn và dải kêu gọi, không có dải ảnh hay hồ sơ; trang có `noindex` và không có trong sitemap hay hreflang.

### Story: Đường tới hai trang

Là khách, tôi muốn tới hai trang này từ menu, footer và Google, để không phải tìm. Màn hình: USR-HOME01, USR-INFO05.

Quyết định:

- Trang Privacy policy thêm một mục về tài xế: web hiện tên gọi, ảnh, lời giới thiệu, ngôn ngữ nói được, số năm lái và nơi sống của tài xế khi họ đồng ý, và tài xế có thể yêu cầu gỡ. Migration thêm mục này ở 6 ngôn ngữ, chỉ khi trang Privacy ở môi trường đó chưa ai lưu trên admin. Nếu bạn đã lưu, bạn tự dán mục này trên admin; PR ghi sẵn chữ.

Tiêu chí:

- AC9: Given bất kỳ trang nào của web, When xem menu chính, menu mobile và footer, Then có link Đội xe và Tài xế, chữ theo ngôn ngữ trang; ở menu, mục của trang đang xem được đánh dấu. Từ 900 px, menu nằm trên một dòng và không chữ nào bị cắt, ở cả 6 ngôn ngữ.
- AC10: Given trang Privacy policy chưa ai lưu trên admin, When mở ở mỗi ngôn ngữ, Then có mục về tài xế. Given trang đã được lưu trên admin, When migration chạy, Then nội dung của trang không đổi.
- AC11: Given hai trang mới, When đọc HTML ở từng ngôn ngữ, Then title, meta description, canonical, hreflang, Open Graph và JSON-LD theo mục SEO; sitemap có các bản được lập chỉ mục. Mọi nội dung và link có trong HTML khi tắt JS.

### Story: Loại xe trên admin

Là chủ nhà xe, tôi muốn sửa ảnh, mẫu xe, số vali và tiện nghi của từng loại xe, để khách thấy đúng xe đang chạy. Màn hình: ADM-FLT01, ADM-FLT02.

Quyết định:

- Không thêm hay xóa loại xe, và số chỗ không sửa được: loại xe đi theo giá của tuyến và tour.
- Tên loại xe và số khách tối đa cũng không sửa được trong MVP (Q4): form chỉ hiện để đọc.

Tiêu chí:

- AC12: Given bạn đã đăng nhập admin, When mở "Đội xe" trong nhóm Nội dung của sidebar, Then tab Loại xe có hai loại, mỗi loại có ảnh, mẫu xe, số khách, số vali lớn và túi nhỏ, và dấu các ngôn ngữ đã có mẫu xe. When đổi ảnh, mẫu xe bản `fr`, số vali và một tiện nghi rồi lưu, Then admin báo "Đã lưu lúc <giờ>", và trong 30 giây web hiện các thay đổi đó.
- AC13: Given form sửa loại xe, When lưu với một trong các lỗi sau, Then ô sai báo lỗi, và không gì được lưu: thiếu mẫu xe tiếng Anh; mẫu xe dài quá 120 ký tự; số vali lớn hay túi nhỏ không phải số nguyên từ 0 tới 9; ảnh không theo luật ảnh của AC41 của PCAR-52.

### Story: Tài xế trên admin

Là chủ nhà xe, tôi muốn thêm, sửa, ẩn và sắp thứ tự tài xế, để web luôn đúng với người đang lái. Màn hình: ADM-FLT03, ADM-FLT04.

Quyết định:

- **Điều kiện để hiện trên web:** có đồng ý, ảnh, tên gọi, năm bắt đầu lái, nơi sống, ít nhất một ngôn ngữ nói được, câu nổi bật và lời giới thiệu tiếng Anh. Tài xế đang ẩn chỉ cần tên gọi, để lưu dần được.
- **Đồng ý:** form lưu ngày bạn đánh dấu ô đồng ý và hiện lại ngày đó. Bỏ dấu thì tài xế tự chuyển sang ẩn.
- **Không có số điện thoại riêng:** tên gọi không nhận chữ số. Câu nổi bật và lời giới thiệu không nhận dãy từ 9 chữ số trở lên, kể cả khi cách nhau bằng dấu cách, dấu chấm hay gạch nối.
- **Tài xế nghỉ thì tắt, không xóa.**
- **Tài xế rút lại đồng ý** (Q5): bạn bỏ dấu đồng ý và lưu, web ẩn người đó trong 30 giây (AC15). Sau đó bạn gỡ ảnh, xóa lời giới thiệu và đổi tên gọi (AC22). Không có nút Xóa.

Tiêu chí:

- AC14: Given tab Tài xế, When thêm một tài xế, Then người đó đứng cuối danh sách. When đổi thứ tự bằng nút Lên và Xuống, bật hay tắt vài người, rồi bấm Lưu, Then trong 30 giây trang Tài xế và dải "Meet the drivers" theo đúng danh sách. Given một tài xế chưa đủ điều kiện để hiện, Then công tắc của người đó bị khóa, và danh sách nói còn thiếu gì.
- AC15: Given form của tài xế, When bật "Hiện trên web" mà thiếu một điều kiện rồi lưu, Then ô thiếu báo lỗi, và không gì được lưu; api cũng từ chối khi nhận thẳng yêu cầu đó. When đánh dấu đồng ý và lưu, Then form hiện ngày đồng ý. When bỏ dấu đồng ý của một tài xế đang hiện và lưu, Then trong 30 giây tài xế đó không còn trên web.
- AC16: Given form của tài xế, When lưu với một trong các lỗi sau, Then ô sai báo lỗi, và không gì được lưu: tên trống, dài quá 40 ký tự hay có chữ số; năm bắt đầu trước 1960 hay không trước năm hiện tại; câu nổi bật quá 140 ký tự; lời giới thiệu quá 600 ký tự; chữ có dãy số như số điện thoại; ảnh không theo luật ảnh của AC41 của PCAR-52.
- AC17: Given một tài xế vừa bị tắt, When đọc HTML của mọi trang và mọi API công khai sau 30 giây, Then không có tên, link ảnh hay lời giới thiệu của người đó. API công khai cũng không trả ngày đồng ý của tài xế nào.
- AC22: Given một tài xế đang ẩn và không còn đồng ý, When gỡ ảnh, xóa câu nổi bật và lời giới thiệu ở mọi ngôn ngữ, đổi tên gọi rồi lưu, Then lưu được, và mở lại form thì không còn phần nào đã xóa. Danh sách và form không có nút Xóa tài xế.

### Chung cho mọi màn hình mới

- AC18: Given 6 màn hình của Epic, ở theme sáng, tối và Giáng sinh, When chạy axe, Then không có lỗi. When mở ở 390 px, hai trang web ở cả 6 ngôn ngữ, Then trang không cuộn ngang, không chữ nào bị cắt, và vùng bấm ít nhất 44 px.
- AC19: Given một PR, When CI chạy check Lighthouse và check độ mượt, Then các trang đo đang có giữ nguyên ngưỡng, và trang Đội xe ở `/en` có trong các trang đo.
- AC20: Given yêu cầu đọc hay ghi loại xe và tài xế qua API của admin, When không có token, Then trả 401; When token thiếu quyền, Then trả 403. Cả hai trường hợp không gì đổi.

### Dữ liệu

Quyết định:

- **Dữ liệu thử chỉ có trên Development:** 2 loại xe với thông số của bản vẽ, và 3 tài xế mẫu tên "Demo An", "Demo Bình", "Demo Chi". Ảnh thử là hình vẽ đơn giản, tự tạo, không giống người thật nào. Demo Chi chỉ có lời giới thiệu ở en, vi và fr, để kiểm AC7.
- **Staging và Production để trống** tới khi bạn nhập: khối loại xe hiện như AC3, trang Tài xế hiện như AC8.
- **Xe thật và tài xế thật** (Q3): bạn hỏi ý từng tài xế, rồi tự nhập trên admin của Production trước ngày ra mắt. Việc build không chờ. Khi chưa có tài xế nào hiện, trang Tài xế không được lập chỉ mục (AC8). Tên và ảnh thật không vào repo.

Tiêu chí:

- AC21: Given Development sau khi deploy, When mở web, Then trang Đội xe có hai khối đủ nội dung, và trang Tài xế có ba tài xế mẫu. Given Staging hay Production, Then không có thông số xe, ảnh hay tài xế mẫu nào.

### Non-functional requirements

Phần của sa, áp cho mọi item của Epic. Mã NFR1, NFR2… là của Epic này. Mục này chỉ ghi điều khác hay điều thêm; NFR của PCAR-8, PCAR-52, PCAR-104, PCAR-140 và PCAR-152 vẫn áp cho mọi item, và ghi rõ "của PCAR-8"… khi được nhắc. Plan nói cách làm ở cổng ②.

#### Performance

- NFR1. **Ngưỡng của trang Đội xe** (AC19). `/en/cars` theo mọi ngưỡng chung. Riêng LCP theo ngưỡng của trang tuyến: mobile ≤ 4.000 ms, chỉ cảnh báo khi trên 3.500 ms; desktop ≤ 1.000 ms.
  - Lý do: LCP là ảnh, như trang tuyến. Đo trên trang render của bản vẽ ở 412 × 823 px, cỡ màn hình của Lighthouse mobile, ảnh xe đầu chiếm 61.949 px², câu dẫn 33.060 px².
  - Stub api của CI trả hai loại xe đủ nội dung và ba tài xế. Ảnh của stub tự tạo, có độ chi tiết như ảnh chụp, không phải dải màu (NFR8 của PCAR-52).
  - Trang Tài xế không đo trong CI, nhưng theo cùng luật ở NFR2 và NFR3.
- NFR2. **Trang đang có không chậm đi, và trang mới ít JS** (AC9, AC19).
  - Hai mục mới ở menu và footer thêm ≤ 1 KB nén vào mỗi trang đang có, tính cả HTML, CSS và JS. CSS của hai trang mới không vào trang khác.
  - Trên trang Đội xe, chỉ nút hỏi xe là phần JS mới. Trang Tài xế không thêm JS nào.
- NFR3. **Ảnh** (AC1, AC5, AC6).
  - Mỗi trang chỉ một ảnh có `fetchpriority="high"`: ảnh xe đầu, hay ảnh của hồ sơ đầu. Ảnh đó ≤ 120 KB ở bản mà điện thoại tải. Ảnh ngoài màn hình đầu thì lazy.
  - Ảnh tròn không tải bản lớn của ảnh chân dung: mỗi ảnh ≤ 15 KB.
  - Mọi khung ảnh có tỉ lệ cố định, kể cả khi thiếu ảnh, nên CLS 0.
- NFR4. **Web đổi trong 30 giây** (AC2, AC5, AC12, AC14, AC15).
  - Lưu loại xe hay tài xế làm mới cả hai trang, sitemap và hreflang. Lưu giá của tuyến làm mới giá "from" bằng đường làm mới đang có.
  - Tag mới có trong danh sách cho phép của cả api và web, và api gửi nó trong một lần gọi riêng, cả lúc khởi động, vì web bản cũ trả 400 cho cả request có tag lạ.
  - Số năm lái tự đổi sau giao thừa theo giờ Việt Nam, không cần deploy hay lưu lại, trễ khoảng 15 phút như mọi dữ liệu web đã cache.
- NFR5. **Khi api lỗi** (NFR3 của PCAR-52), web phân biệt "không có tài xế" với "chưa đọc được":

  | Trang | Chưa từng đọc được | Kết quả |
  |---|---|---|
  | Đội xe | Loại xe | Mã 500, `noindex` |
  | Đội xe | Tài xế, hay giá của tuyến | Mã 200, không có dải "Meet the drivers", hay không có giá |
  | Tài xế | Tài xế | Mã 500, `noindex`; không hiện trang trống của AC8 |

#### Security

- NFR6. **API đọc công khai** (AC17): `GET` dưới `/api/v1/`, không cần token, một ngôn ngữ mỗi lần.
  - Câu truy vấn tự lọc cả công tắc hiện lẫn đồng ý, không tin riêng công tắc.
  - Không trả tài xế đang ẩn hay số người đang ẩn, ngày đồng ý, `version` hay `updated_by`.
- NFR7. **API của admin** (AC13, AC15, AC16, AC20).
  - Dưới `/api/v1/admin/`, có quyền riêng, thêm bằng migration và gán cho vai trò `ADMIN`. `GET` cũng đòi quyền, vì nó trả tài xế đang ẩn. Plan đặt tên quyền. Admin đang đăng nhập lúc deploy có thể nhận 403 trong ≤ 15 phút, tới lần làm mới token kế tiếp.
  - api kiểm mọi trường và mọi điều kiện để hiện, ở cả lưu form và lưu danh sách. DB có CHECK làm lớp thứ hai cho các điều kiện nằm trong cùng một dòng, trong đó có "đang hiện thì phải có đồng ý và ảnh".
  - api tự ghi ngày đồng ý, theo giờ Việt Nam, và không nhận ngày từ request. Lưu lại các ô khác không đổi ngày đó; bỏ dấu rồi đánh dấu lại thì có ngày mới.
  - **Lưu đè:** mỗi loại xe và mỗi tài xế có `version`. Lưu danh sách gửi đủ tập tài xế kèm `version` của từng người. Có ai đã được sửa hay thêm ở tab khác thì api trả 409 và không ghi gì; admin báo "Nội dung này đã được sửa ở nơi khác. Tải lại trang rồi sửa lại." Nhờ vậy một tab mở sẵn không bật lại người vừa bị ẩn. Chỉ đổi thứ tự thì không làm form đang mở bị 409.
- NFR8. **Số điện thoại và chữ nhập** (AC16).
  - Trước khi tìm số, api và admin đổi chữ về dạng chuẩn NFKC, nên số toàn khổ như `０９０` cũng bị nhận ra. Ngoài các dấu của story, dấu ngoặc tròn, dấu cộng và khoảng trắng không ngắt cũng không cắt đứt dãy số.
  - api và admin qua cùng một bộ ví dụ trong test, có cả chữ phải được nhận, như "Lái xe từ 2012 đến 2024".
  - Mẫu xe, tên gọi, câu nổi bật và lời giới thiệu là chữ thuần (NFR11 của PCAR-52).
- NFR9. **Ảnh chân dung không ở lại khi tài xế không còn hiện** (AC17, AC22). Ảnh đang có trên web được cache một năm, và ảnh đã gỡ còn mở được 30 ngày. Ảnh chân dung có luật riêng:
  - **Link cũ hết mở được trong ≤ 15 phút** sau khi tài xế bị ẩn, hay ảnh bị gỡ hoặc thay. Từ đó mọi link của ảnh trên web và api trả 404 cho người chưa đăng nhập admin, kể cả các bản thu nhỏ. 15 phút bằng hạn cache của dữ liệu trên web (NFR1 của PCAR-52), nên khi lần làm mới lỗi, trang cũ còn đang phục vụ hầu như không có ảnh vỡ.
  - **Trình duyệt của khách** giữ ảnh ≤ 1 giờ, không phải một năm.
  - Admin đã đăng nhập vẫn xem được ảnh của tài xế đang ẩn. Bật lại thì ảnh hiện lại, không phải tải lên lần nữa.
  - Ảnh chân dung có `X-Robots-Tag: noindex`, và không dùng cho `og:image` hay JSON-LD: Google Images và app chat giữ bản chép mà web không gỡ được.
  - Bản api trước Epic không biết các luật này, nên trong lúc rollback link cũ có thể mở lại. Chấp nhận: key không đoán được, và không trang nào trỏ tới.
- NFR10. **Đo lượt liên hệ và log** (AC4; NFR20 của PCAR-8). `generate_lead` chỉ mang app và `lead_location`, không mang loại xe hay tên tài xế:

  | Mã `lead_location` mới | Ở đâu |
  |---|---|
  | `cars_ask` | Nút "Ask for this car", USR-FLT01.8 |
  | `cars_cta` | Dải kêu gọi của trang Đội xe, USR-FLT01.10 |
  | `drivers_cta` | Dải kêu gọi của trang Tài xế, USR-FLT02.8 |

  Log của api ghi tài khoản, hành động và id. Log và chữ `detail` của lỗi, vốn được ghi vào log, không có tên hay lời giới thiệu của tài xế.

#### Data and retention

- NFR11. **Migration chỉ thêm, và bản trước chạy đúng trên lược đồ mới** (NFR16 của PCAR-52), trong lúc deployer chuyển bản và sau một lần rollback.
  - Hai loại xe đang có giữ nguyên mã, số chỗ và thứ tự; thông tin mới để trống.
  - Loại xe và tài xế trỏ tới ảnh bằng khóa ngoại `ON DELETE RESTRICT`, nên việc dọn ảnh, kể cả của api bản trước, không xóa ảnh đang dùng.
  - Migration của trang Privacy chỉ sửa khi trang chưa ai lưu trên admin, và không đổi ngày "Last updated" (NFR13 của PCAR-152).
- NFR12. **Một lần lưu là một transaction** (NFR17 của PCAR-52): một loại xe hay một tài xế cùng ảnh và 6 ngôn ngữ; cả danh sách khi đổi thứ tự và bật tắt.
- NFR13. **Thời hạn giữ dữ liệu của tài xế** (AC17, AC22).

  | Dữ liệu | Giữ bao lâu |
  |---|---|
  | Tài xế đang ẩn | Tới khi bạn xóa chữ và gỡ ảnh trên form. Không có lịch sử sửa nào giữ bản cũ |
  | Ảnh chân dung đã gỡ hay thay | Xóa khỏi nơi lưu trong ≤ 24 giờ, không phải 30 ngày như ảnh khác. S3 giữ phiên bản cũ thêm 30 ngày, chỉ mở được bằng tài khoản AWS của bạn |
  | Bản sao lưu DB của Production | 30 ngày (NFR23 của PCAR-8), nên tên và lời giới thiệu đã xóa còn ở đó tối đa 30 ngày |

  - **Khôi phục bản sao lưu** có thể làm hiện lại một tài xế đã rút đồng ý sau lúc sao lưu. Runbook khôi phục của Production, hiện chưa viết, phải có bước tắt mọi tài xế trước khi mở lại web, rồi bạn bật lại từng người.
  - Ô đồng ý là ghi chép của bạn, không phải bằng chứng. Trước khi đánh dấu, bạn giữ tin nhắn hay giấy đồng ý của tài xế ở ngoài hệ thống.
  - Ảnh chụp, video và trace của QA có tài xế thật không lên GitHub hay Jira.
- NFR14. **Dữ liệu thử** (AC21; NFR21 của PCAR-52). Seed của Development chỉ ghi loại xe chưa ai lưu trên admin, và chỉ tạo tài xế mẫu khi id của người đó chưa có. Mỗi ảnh thử ≤ 50 KB.

#### Compatibility and accessibility

- NFR15. **Trình duyệt và accessibility** (NFR24 và NFR25 của PCAR-8; AC18). Khi tắt JS, hai trang vẫn đủ nội dung, và nút nhảy vẫn tới đúng khối. Thêm hai điều mà axe không kiểm được:
  - thanh Lưu dính đáy của admin và nút nổi của web không che phần tử đang focus;
  - ở bề ngang 320 px, bằng màn hình 1280 px phóng to 400%, sáu màn không cuộn ngang.

## Tech Stack

Không thêm dịch vụ, hạ tầng, biến môi trường hay thư viện. Epic này dùng lại các phần sau, ở bản đang có trong repo:

| Phần | Dùng | Phiên bản |
|---|---|---|
| Hai trang của web | Next.js, React, next-intl; bảng chọn app của PCAR-152 | 16.4.6; 19.2.7; 4.13.0 |
| Bốn màn của admin | React, react-hook-form, zod; `LanguageTabs`, `ImageUpload`, `ConfirmDialog` đang có | 19.2.7; 7.80.0; 4.6.7 |
| API và lược đồ | Spring Boot, Java, Postgres; Flyway tiếp sau V27 của PCAR-152 | 4.0.11; 21; 17 |
| Ảnh | API ảnh và S3 của PCAR-52 | Có sẵn |
| Kiểm | Vitest; Playwright với `@axe-core/playwright`; Lighthouse CI | 4.1.12; 1.65.0 với 4.12.1; 0.16.1 |

Nếu khi viết plan sa thấy cần thêm thư viện, nó vào New Libraries ở bản chính xác, để bạn duyệt ở cổng ②.

Ba điều của code hiện có mà plan phải tính tới:

- **`next/image` giữ ảnh đã mất.** Tôi chạy thử bộ cache ảnh của Next 16.4.6 với hạn 1 giây: ảnh gốc đã trả 404 mà bản thu nhỏ vẫn được trả, ở cả 5 lần hỏi trong 7,5 giây. Web còn đặt hạn cache ảnh là một năm (`apps/web/src/config/images.ts`). Vì vậy chỉ xóa ảnh gốc thì không đạt NFR9: ảnh chân dung cần đường đọc riêng, và test phải hỏi cả link của bản thu nhỏ.
- **api đọc ảnh thẳng từ nơi lưu theo key,** không biết ảnh thuộc về ai, và việc dọn ảnh có một hạn 30 ngày chung cho mọi ảnh (`ImageCleanupJob`). NFR9 và NFR13 cần api phân biệt được ảnh chân dung.
- **Số khách 3 và 6 chỉ nằm trong câu chữ** ở `apps/web/messages/`, như "Fits up to 3 passengers", và admin không có tên loại xe của 6 ngôn ngữ (USR-FLT01.5, ADM-FLT02.3, ADM-FLT02.4). Plan chọn một nơi giữ số khách, và một test so tên trên admin với tên trên web.

## Commands

Không đổi so với README. Danh sách trang đo ở `apps/web/scripts/perf/measured-pages.cjs` thêm trang Đội xe (AC19).

## Project Structure

- `docs/specs/PCAR-154/`: `spec.md`; `design.md` và `design/` (ux); `plan.md` (sa). `docs/design-system/screens.md`: mã các màn hình mới (ux). `docs/specs/PCAR-8/product.md`: các dòng "Để sau MVP" (ba).
- **web:** hai trang ở `apps/web/src/app/[locale]/`, theo đường dẫn seo chốt; component ở `apps/web/src/features/`; chuỗi ở `apps/web/messages/`; E2E ở `apps/web/e2e/`.
- **admin:** một feature mới ở `apps/admin/src/features/` cho loại xe và tài xế; E2E ở `apps/admin/e2e/`.
- **api:** một feature mới cạnh `feature/route`; migration Flyway tiếp sau các migration của PCAR-152; dữ liệu thử ở `src/main/resources/db/seed/dev/`.
- `e2e/` ở gốc: luồng sửa trên admin rồi xem trên web.

## Code Style

Theo quy ước của từng app. Số AC của Epic này trùng số AC của các Epic trước, nên mỗi file test mới ghi Epic PCAR-154 ở comment đầu file:

```ts
// The page of the drivers (Epic PCAR-154): the profiles, the languages they speak and the English fallback.
test('AC7 shows the English introduction on the French page', async ({ page }) => {
  await page.goto('/fr/drivers');
  // …
});
```

## Testing Strategy

- **Unit test,** viết theo TDD: giá "from" theo loại xe (AC2); số năm lái qua giao thừa theo giờ Việt Nam và bản tiếng Anh thay thế (AC7); tin nhắn có loại xe ở 6 ngôn ngữ (AC4); luật nhận ra số điện thoại (AC16).
- **Integration test của api,** với Postgres: dữ liệu của AC13, AC15 và AC16; quyền của AC20; lưu tài xế đã gỡ hết ảnh và chữ (AC22); API công khai không trả tài xế đang ẩn (AC17); migration của trang Privacy trên trang chưa lưu và đã lưu (AC10).
- **E2E,** Playwright trên Chromium, một test cho mỗi AC, tên bắt đầu bằng mã AC. Test mở app chat đọc URL của tab mới, không mở app thật.
- **Accessibility:** axe (AC18).

## Boundaries

- **Always:**
  - làm và kiểm ở 390 px trước;
  - kiểm điều kiện hiện của tài xế ở api, không chỉ ở form;
  - ghi mỗi phần cắt khỏi MVP vào mục "Để sau MVP" của `docs/specs/PCAR-8/product.md`, kèm lý do và điều kiện để làm.
- **Ask first:**
  - thêm thông tin nào khác của tài xế lên web;
  - thêm loại xe, thêm thư viện, hay nới ngưỡng của trang đang đo.
- **Never:**
  - đưa tên, ảnh hay thông tin của tài xế thật vào repo, SPEC, migration, seed, test hay log;
  - dùng ảnh do AI tạo cho xe hay tài xế trên Production;
  - hiện hay lưu số điện thoại riêng của tài xế.

## Success Criteria

- **Cổng ①:** bạn duyệt `spec.md`, có mục của sa và seo, cùng `design.md`. **Cổng ②:** bạn duyệt `plan.md`.
- Mọi Story và Task của Epic Done theo DoD; E2E của AC1–AC22 pass, và E2E của các Epic trước vẫn pass.
- **Giống bản vẽ:** QA so 10 artboard với Development ở 1440 px và 390 px; chỉ được khác ở dữ liệu, ở bảng "Chỗ khác bản vẽ", và ở các chỗ `design.md` ghi khác.
- **Trên Development:** bạn sửa một loại xe, thêm, tắt và đổi thứ tự tài xế trên admin, và web đổi theo trong 30 giây.
- **Trên Production, sau bản release và trước ngày ra mắt:** bạn nhập ảnh, thông số xe và tài xế thật qua admin, không bước nào cần dev.

## Open Questions

Không còn câu hỏi mở. Ngày 2026-12-26 bạn giao làm theo đề xuất, và main session chốt Q1–Q5 theo đó. Các quyết định nằm ở:

- Câu Q1 (danh sách tiện nghi): story Trang Đội xe.
- Câu Q2 (đường dẫn hai trang): mục Quyết định chung.
- Câu Q3 (tài xế thật): mục Dữ liệu, và AC8.
- Câu Q4 (tên loại xe và số khách cố định): story Trang Đội xe, story Loại xe trên admin, và mục "Để sau MVP" của [product.md](../PCAR-8/product.md).
- Câu Q5 (tài xế rút lại đồng ý): story Tài xế trên admin, AC15, AC22, và mục "Để sau MVP" của product.md.

AC22 là AC mới. AC6 thêm "dưới 900 px cắt vuông", theo câu Q1 của `design.md`. Không AC nào bị bỏ.
