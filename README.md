# ERA Lab Workspace

Quản lý dự án, nghiên cứu, bản thảo và lịch viết cho **ERA Lab — Emerging & Responsible Agentic Systems**, dựa trên [Kaneo](https://github.com/usekaneo/kaneo).

Repo giữ mã nguồn Kaneo và bổ sung cấu hình, script, mẫu công việc, tài liệu riêng trong [`eralab/`](eralab/). Bắt đầu bằng Docker và API có sẵn, rồi mở rộng giao diện theo nhu cầu thực. README gốc: [README.kaneo.md](README.kaneo.md). Giấy phép MIT gốc được giữ nguyên.

## Có gì trong bản này?

| Phần | Đã có |
| --- | --- |
| Sáu chương trình | AIMed, ActantOS, ActantBot, ScienzaOS, Agent Platform, AgenticOCR |
| Publications | Pipeline bản thảo từ Idea đến Published; tách Submitted, Revision, Accepted |
| Writing & Communications | Công việc viết bài, đọc chéo, cập nhật website và truyền thông |
| Lab Operations | Rà soát tuần, hồ sơ công bố, hợp tác, hướng dẫn vận hành |
| Khởi tạo | 9 dự án không công khai, 24 việc mẫu, 4 workflow, trường dữ liệu chuyên biệt |
| Lịch viết | Sinh 9 mốc lùi từ deadline do người dùng chọn; xuất JSON/ICS và nhập vào Kaneo |
| Triển khai | Render Blueprint hoặc Docker Compose, ghim Kaneo 2.50.0 + PostgreSQL, secret riêng |
| Bàn giao phát triển | Ngữ cảnh ERA Lab có nguồn, brief cho coding agent, roadmap và nghiệm thu |

Các chương trình được đối chiếu từ [eralab.si/projects](https://eralab.si/projects) ngày **30/11/2026**. Cấu trúc workspace và việc “Mẫu:” là đề xuất, không phải báo cáo tiến độ. Chưa gán người, deadline hay lịch thực khi khởi tạo.

## Triển khai ưu tiên: Oracle Server hiện có

Dùng chung VM Oracle đang chạy ScienzaOS, với Docker project riêng và giới hạn mặc định **1,5 CPU / 2 GiB RAM** cho Kaneo + PostgreSQL. Không tạo VM, database cloud hay dịch vụ Render mới. Kiểm tra RAM, dung lượng đĩa và port trước khi chạy; đề xuất domain `workspace.eralab.si` sau khi đã nghiệm thu nội bộ. Xem [hướng dẫn Oracle](eralab/docs/ORACLE.md).

## Triển khai trên Render (phương án tùy chọn, trả phí)

Nếu sau này chọn Render, dùng [`render.yaml`](render.yaml) để chạy ứng dụng và PostgreSQL cùng một nơi. Cấu hình thử từ **13,30 USD/tháng** trước thuế/phí vượt hạn mức; RAM 512 MB chưa được kiểm chứng trên instance thật. Credit được áp dụng theo điều kiện tài khoản, không đồng nghĩa miễn phí lâu dài.

[Mở cấu hình triển khai trên Render](https://render.com/deploy?repo=https://github.com/kotobuki09/eralab-workspace) · [Hướng dẫn, chi phí và khởi tạo ERA Lab](eralab/docs/RENDER.md)

Repo chưa tạo dịch vụ trả phí. Kiểm tra tài nguyên đang có, số dư và màn hình chi phí trước khi chọn triển khai trên Render.

## Chạy nhanh trên máy cá nhân hoặc máy chủ

Cần Docker với Compose V2 và Node.js 24. Từ thư mục gốc repo:

```bash
cd eralab
node scripts/setup.mjs
docker compose config --quiet
docker compose up -d
```

Mở **http://localhost:5173**, tạo tài khoản quản trị đầu tiên và workspace ERA Lab. Vào **Settings → Account → API Keys** để lấy key cho bước khởi tạo. Hướng dẫn đầy đủ: [DEPLOYMENT.md](eralab/docs/DEPLOYMENT.md).

Xem cấu trúc dự kiến mà không cần server, chạy từ root repo:

```bash
node eralab/scripts/bootstrap.mjs
```

Sau khi đặt `KANEO_API_URL`, `KANEO_API_KEY`, `KANEO_WORKSPACE_ID` theo hướng dẫn:

```bash
node eralab/scripts/bootstrap.mjs --apply
```

Bootstrap nhận diện dữ liệu đã tạo để tiếp tục nếu bị gián đoạn. Khi một dự án đã khởi tạo xong, chạy lại giữ nguyên thay đổi của người dùng. Chỉnh JSON về sau không tự đồng bộ vào board đang dùng.

## Tạo lịch cho một bài báo

Ví dụ dùng **mốc nội bộ minh họa**, không phải deadline hội nghị thật:

```bash
node eralab/scripts/plan-paper.mjs \
  --key actantos-evaluation \
  --title "Đánh giá cơ chế phê duyệt của ActantOS" \
  --program ActantOS \
  --deadline "2027-03-31T23:59:00+07:00" \
  --deadline-kind internal \
  --output eralab/generated/actantos-evaluation
```

Kết quả là JSON để xem/sửa và ICS để nhập lịch cá nhân. Lịch gồm đề cương, bằng chứng, phương pháp/kết quả, bản nháp, phản biện nội bộ, sửa bài, hồ sơ nộp, dự phòng và deadline. Múi giờ làm việc là `Asia/Ho_Chi_Minh`; giữ offset gốc của deadline, kể cả AoE `-12:00`.

Xem rồi nhập vào project **Writing & Communications**:

```bash
node eralab/scripts/apply-plan.mjs --file eralab/generated/actantos-evaluation.json
node eralab/scripts/apply-plan.mjs \
  --file eralab/generated/actantos-evaluation.json \
  --project-id YOUR_WRITING_PROJECT_ID --apply
```

Importer dùng cùng biến môi trường như bootstrap, tạo task có ngày và bỏ qua marker đã tồn tại. Nó không ghi đè task người dùng đã sửa, gửi bài, đổi trạng thái manuscript hay tạo lịch Google Calendar tự động. Xem [WRITING_CALENDAR.md](eralab/docs/WRITING_CALENDAR.md).

## Người phát triển bắt đầu ở đâu?

1. [Ngữ cảnh ERA Lab](eralab/docs/CONTEXT.md): dự án, nguồn và giới hạn thông tin.
2. [Cách làm việc](eralab/docs/WORKFLOWS.md): nghiên cứu, bài báo, lịch viết, vận hành.
3. [Brief phát triển](eralab/AGENT_BRIEF.md): ưu tiên và tiêu chí nghiệm thu.
4. [Cấu hình](eralab/config/workspace.json): project, workflow, custom field và task mẫu.
5. [Upstream](eralab/docs/UPSTREAM.md): snapshot nguồn và cách giảm xung đột khi nâng cấp.

Để giao cho một coding agent:

> Đọc AGENTS.md, eralab/AGENT_BRIEF.md và eralab/docs/CONTEXT.md. Chạy kiểm tra ERA Lab, dựng Kaneo theo DEPLOYMENT.md, rồi thực hiện ưu tiên P1 trong brief. Tái sử dụng task, workspace, auth, API và plugin SDK của Kaneo. Chứng minh bằng luồng thực tế tạo bản thảo, lên lịch viết, xem Calendar và tải lại còn dữ liệu. Giữ nguồn cho dữ kiện; báo rõ những gì đã chạy và chưa kiểm tra.

## Kiểm tra

```bash
node --test eralab/scripts/*.test.mjs
node eralab/scripts/bootstrap.mjs
git diff --check
```

Kiểm tra ERA Lab dùng mock API theo hợp đồng source Kaneo để kiểm tra khởi tạo, chạy lại, mất phản hồi sau khi ghi, lịch/múi giờ, marker và bảo vệ cấu hình. Chúng không thay thế chạy Docker, đăng nhập, migration, upload và thao tác trình duyệt trên instance thật. Xem [VERIFICATION.md](eralab/docs/VERIFICATION.md).

## Ranh giới bản khởi đầu

Giao diện Docker là Kaneo có sẵn, với dữ liệu/workflow ERA Lab sau bootstrap. Repo chưa thêm dashboard liên dự án hoặc plugin giao diện ERA Lab. Calendar hiện theo từng project; lịch tổng hợp Lab, branding trong app và lịch sử nộp bài có cấu trúc nằm trong brief P1/P2. Upload cần S3/R2 hoặc storage tùy chọn. Chưa triển khai server hay gắn domain thật.
