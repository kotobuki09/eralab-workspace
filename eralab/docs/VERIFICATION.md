# Kiểm chứng bản khởi đầu

Ngày thực hiện: **30/11/2026**. Đây là kiểm chứng lớp mã ERA Lab, không phải biên bản triển khai production.

## Đã kiểm tra

- `node --test eralab/scripts/*.test.mjs`: **36/36 test đạt**; kiểm tra setup, cấu hình, bootstrap, API client, lịch viết, xuất ICS và nhập kế hoạch bằng mock API.
- `node eralab/scripts/bootstrap.mjs`: manifest thật hợp lệ, 9 project và 24 template, không gán thành viên hay ngày.
- Request/response được đối chiếu source Kaneo stable `v2.50.0`, gồm create/update project, columns/reorder, custom fields, task pagination và create task.
- Chạy lại giữ task/project đã sửa; nhận diện project dù slug đã đổi; phục hồi sau mất phản hồi ghi; từ chối marker/slug trùng không rõ nguồn.
- Giữ slug `done` cho final Done/Published để phù hợp thống kê stable; Submitted và Accepted chưa final.
- Kiểm tra deadline bắt buộc có UTC offset, AoE sang Việt Nam, ngày không hợp lệ, deadline/event nhất quán, ICS escape/fold UTF-8 và không ghi đè file có sẵn.
- Secret sinh riêng, file riêng quyền 600 trên Unix, không in secret; API client không chuyển credential theo redirect.
- YAML deployment được parse/kiểm tra tĩnh; ignore loại file secret, backup và lịch sinh ra; `git diff --check`.

Chi tiết test nằm ngay trong `scripts/*.test.mjs`. Workflow GitHub **ERA Lab checks** đã [chạy thành công trên commit đầu tiên của bản fork](https://github.com/kotobuki09/eralab-workspace/actions/runs/46432555981): test scripts, dry-run cấu hình thật và `docker compose config --quiet` đều đạt. Bước Compose này chỉ xác thực cấu hình, chưa khởi động container.

Lần chạy đầu cũng cho thấy CI upstream chờ runner Blacksmith và BrowserStack thiếu secret của dịch vụ. Bản fork đã có runner/build action chuẩn và BrowserStack opt-in như mô tả trong [UPSTREAM.md](UPSTREAM.md). **49/49 test có sẵn** về workflow security và phân loại thay đổi đã đạt sau điều chỉnh; mọi job/gate của CI được giữ. Kết quả đầy đủ của monorepo cần xem trong [GitHub Actions](https://github.com/kotobuki09/eralab-workspace/actions), không suy ra từ bộ test ERA Lab.

## Chưa chạy

Môi trường tạo repo không có Docker, nên **chưa chạy container Kaneo/PostgreSQL**, migration, đăng nhập thật, bootstrap với API thật, upload, reverse proxy, email, calendar client hoặc restore. Chưa chạy full test/typecheck của monorepo upstream vì code lõi và dependency không đổi. Chưa tạo dashboard/plugin giao diện ERA Lab và chưa triển khai domain.

## Nghiệm thu sau khi chạy instance

1. Health endpoint trả thành công; tạo admin và workspace.
2. Bootstrap hai lần: đúng 9 dự án và 24 mẫu, không nhân đôi.
3. Sửa tên/slug dự án và nội dung một mẫu, chạy lại: thay đổi được giữ.
4. Tạo bản thảo, nhập lịch vào Writing & Communications, kiểm tra Board và Calendar, tải lại còn dữ liệu.
5. Soát ngày deadline từ nguồn; tách Submitted, Accepted, Published.
6. Kiểm tra quyền tài khoản khác, upload nếu bật, rồi backup/restore vào môi trường thử.
