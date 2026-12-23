# E2E chung

Test ở đây đi qua app công khai đầu tiên của `.ai-orchestrator/project.yaml`, cho các luồng chạm nhiều app. Test của từng app nằm trong `apps/<app>/e2e/`. Tên mỗi test bắt đầu bằng mã tiêu chí, như `AC3 applies a valid coupon`.

Các file ở đây lưu vào cùng một api mà các app khởi động ở máy này dùng chung (thêm tuyến, đổi thứ tự tuyến hay tour, slug, địa điểm, gói thuê theo giờ), nên project `shared` của `playwright.config.ts` chạy lần lượt từng file một (`workers: 1`), còn project của từng app vẫn chạy song song (PCAR-106).
