# Triển khai ERA Lab Workspace

**Dùng tài khoản Render hiện có:** xem [RENDER.md](RENDER.md) và [`render.yaml`](../../render.yaml) để triển khai ứng dụng cùng PostgreSQL. Các bước Docker Compose bên dưới dành cho máy cá nhân hoặc máy chủ tự quản lý.

Bản khởi đầu dùng **Kaneo 2.50.0 + PostgreSQL 16**, chạy bằng Docker Compose. Mã ERA Lab chuẩn bị workspace, workflow và mẫu công việc qua API; không thay đổi cơ chế đăng nhập hay cơ sở dữ liệu lõi. Lịch và board dùng giao diện Kaneo có sẵn.

## 1. Chạy trên máy cá nhân hoặc máy chủ

Cần **Docker Engine/Desktop với Compose V2** và **Node.js 24** để chạy các script của repo. Không cần cài toàn bộ dependency của Kaneo khi dùng image đã phát hành. Docker Desktop phù hợp cho Windows/macOS; trên Linux dùng Docker Engine và Compose plugin theo [hướng dẫn Docker](https://docs.docker.com/engine/install/).

Từ thư mục gốc repo:

```bash
cd eralab
node scripts/setup.mjs
docker compose config --quiet
docker compose up -d
docker compose ps
curl --fail http://localhost:5173/api/health
```

`setup.mjs` tạo `.env` và `silo.env` với các secret ngẫu nhiên độc lập, quyền `600` trên Unix, không in secret và không ghi đè file có sẵn. `silo.env` chỉ dành cho dịch vụ lưu file tùy chọn; nó không làm dịch vụ đó tự khởi động.

Mở **http://localhost:5173**. Port được giới hạn ở loopback; PostgreSQL không mở port ra host. Chờ PostgreSQL khởi tạo và Kaneo chạy migration lần đầu. Khi kiểm tra lỗi, dùng:

```bash
docker compose logs --tail=100 kaneo postgres
```

Giữ ổn định thư mục/Compose project `eralab` để tái sử dụng đúng volume. `docker compose stop` và `docker compose down` giữ dữ liệu; không dùng tùy chọn xóa volume cho instance đang sử dụng.

## 2. Tạo workspace và nạp cấu trúc Lab

1. Tạo tài khoản quản trị đầu tiên theo màn hình setup. `DISABLE_REGISTRATION=true` vẫn cho phép bước này theo hợp đồng của Kaneo 2.50.0. Guest bị tắt; các thành viên sau tham gia bằng lời mời.
2. Tạo workspace **ERA Lab** qua menu workspace ở đầu sidebar. Quản trị instance có quyền tạo workspace với cấu hình mặc định này.
3. Lấy ID từ URL dạng `/dashboard/workspace/WORKSPACE_ID`. Đây là ID, không phải tên hiển thị hoặc slug `eralab`.
4. Vào **Settings → Account → API Keys**, tạo key tạm cho bootstrap. Dùng tài khoản có quyền quản lý dự án trong workspace vừa tạo.
5. Xem kế hoạch rồi áp dụng bằng các lệnh dưới đây. Script không tạo hay mời thành viên.

```bash
node scripts/bootstrap.mjs
export KANEO_API_URL='http://localhost:5173/api'
export KANEO_WORKSPACE_ID='WORKSPACE_ID_FROM_URL'
read -r -s -p 'Kaneo API key: ' KANEO_API_KEY
export KANEO_API_KEY
printf '\n'
node scripts/bootstrap.mjs --apply
unset KANEO_API_KEY
```

`read` trong ví dụ dành cho Bash. Với terminal khác, đặt key qua công cụ quản lý secret hoặc biến môi trường riêng; không đưa key vào file commit. Sau bootstrap có thể thu hồi key trong giao diện.

Mẫu công việc chưa có người phụ trách và ngày hạn. Người quản lý chọn các mẫu phù hợp rồi điền thông tin thực tế. Script chạy lại để hoàn tất một lần nạp bị gián đoạn; không dùng nó như công cụ ghi đè các board đã được thành viên chỉnh sửa. Đọc log nếu có xung đột slug hoặc marker.

Trong từng dự án, mở **Tasks → Display → Calendar** để xem công việc đã có ngày; chọn Board hoặc List để làm việc thường ngày. Chưa gán ngày thì calendar chưa có sự kiện. Các bước tạo lịch viết bài được mô tả trong [WORKFLOWS.md](WORKFLOWS.md).

## 3. Mở cho nhóm qua domain và HTTPS

Ví dụ domain dự kiến là `workspace.eralab.si`; repo không tạo DNS hay triển khai domain này. Đặt reverse proxy HTTPS trên máy chủ trỏ tới `http://127.0.0.1:5173`, hỗ trợ WebSocket, rồi sửa `.env`:

```env
KANEO_CLIENT_URL=https://workspace.eralab.si
```

Với image gộp, để `KANEO_API_URL`, `DATABASE_URL` và `COOKIE_DOMAIN` không được đặt. Kaneo suy ra API cùng origin và cấu hình cookie theo HTTP/HTTPS; không cần thêm biến `COOKIE_SECURE`. Khi sửa môi trường, phải tạo lại container:

```bash
docker compose up -d --force-recreate kaneo
```

Nếu reverse proxy ở container riêng, cho nó tham gia network Compose và trỏ tới `kaneo:5173`. Đặt `TRUSTED_PROXIES` đúng IP/subnet riêng của proxy khi cần nhận IP gốc; không tin toàn bộ dải private network. Tham khảo [Nginx và HTTPS](https://kaneo.app/docs/core/reverse-proxy/nginx) và [các biến môi trường](https://kaneo.app/docs/core/installation/environment-variables).

Hoàn tất tài khoản quản trị khi instance còn chỉ truy cập nội bộ. Giữ đăng ký công khai và guest tắt. Cấu hình SMTP khi cần gửi lời mời, reset mật khẩu hoặc thông báo; [hướng dẫn SMTP](https://kaneo.app/docs/core/installation/environment-variables#smtp-configuration) liệt kê các trường cần thiết. Cấu hình mặc định vẫn đăng nhập bằng email/mật khẩu. Không có email hay lời mời nào được gửi bởi script setup/bootstrap.

## 4. File đính kèm: tùy chọn S3 hoặc Silo

**Bản mặc định chưa bật upload file.** Task, comment văn bản, link, board và calendar hoạt động độc lập với lưu trữ file. Có thể dùng link đến tài liệu hiện có trước.

Kaneo lưu file qua S3, không ghi attachment vào một thư mục local của container Kaneo. Chọn một trong hai cách:

- Dùng bucket riêng trên S3/R2 theo [hướng dẫn storage backend](https://kaneo.app/docs/core/installation/storage-backends).
- Bật Silo có sẵn trong profile `storage`; file được giữ trong volume `uploads_data`.

Để dùng Silo:

1. Trong `silo.env`, đổi `MINIO_API_CORS_ALLOW_ORIGIN` thành đúng origin HTTPS của Kaneo.
2. Chạy `docker compose --profile storage up -d silo`.
3. Đưa S3 API port 9000 qua hostname HTTPS riêng, ví dụ `files.eralab.si`. Cả browser và container Kaneo phải truy cập được hostname đó. Giữ console port 9001 nội bộ; truy cập bằng SSH tunnel khi quản trị từ xa.
4. Trong console, tạo bucket **eralab-uploads** ở chế độ private và một credential riêng chỉ có quyền bucket này. Không dùng credential quản trị Silo cho Kaneo. [Hướng dẫn Silo của Kaneo](https://kaneo.app/docs/core/installation/silo) có policy mẫu; thay bucket mẫu bằng `eralab-uploads`.
5. Bổ sung vào `.env`:

```env
S3_ENDPOINT=https://files.eralab.si
S3_BUCKET=eralab-uploads
S3_ACCESS_KEY_ID=dedicated-bucket-access-key
S3_SECRET_ACCESS_KEY=dedicated-bucket-secret
S3_REGION=us-east-1
S3_FORCE_PATH_STYLE=true
```

Tạo lại Kaneo, tải một ảnh và một PDF thử, tải lại trang rồi mở chúng. Xác nhận tài khoản không có quyền vào workspace không đọc được attachment. Không dùng `http://silo:9000` làm endpoint cho browser; không dùng `localhost` bên trong container để chỉ một container khác. Với thử nghiệm local đơn giản, giữ storage tắt cho tới khi có hostname dùng chung.

## 5. Sao lưu và khôi phục

Một bản sao đầy đủ gồm **PostgreSQL + nội dung bucket/volume upload + cấu hình và secret**. PostgreSQL chỉ chứa metadata của attachment. Lưu bản sao được mã hóa bên ngoài máy chủ.

Ví dụ cửa sổ bảo trì cho instance đơn:

```bash
umask 077
eralab_backup="backups/$(date -u +%Y%m%dT%H%M%SZ)"
mkdir -p "$eralab_backup"
docker compose stop kaneo
docker compose exec -T postgres sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" --format=custom' > "$eralab_backup/database.dump"
docker compose exec -T postgres pg_restore --list < "$eralab_backup/database.dump" > "$eralab_backup/database.contents"
cp compose.yaml .env silo.env "$eralab_backup/"
docker compose images > "$eralab_backup/images.txt"
```

Kiểm tra từng lệnh thành công trước khi tiếp tục. Nếu upload được bật, giữ Kaneo dừng và đợi các presigned upload đang tồn tại hết hạn (mặc định 300 giây) trước khi snapshot file. Với Silo đơn máy, dừng Silo và sao chép toàn bộ `/data/.`, kể cả metadata, theo [quy trình backup chính thức](https://kaneo.app/docs/core/operations/backups). Với S3/R2, lưu recovery point và bản sao object có thể phục hồi cùng thời điểm database. Sau khi sao lưu xong, khởi động lại Silo nếu đã dừng, rồi Kaneo.

Thử khôi phục vào Compose project riêng với volume mới, đúng image đã ghi nhận, đúng `AUTH_SECRET`, `NOTIFICATION_SECRET_ENCRYPTION_KEY` và bộ file tương ứng. Chặn gửi email/webhook trong môi trường phục hồi; kiểm tra đăng nhập, project, task và file trước khi đưa nhóm trở lại. Không xóa `.env` rồi chạy setup để sửa một database cũ: mật khẩu PostgreSQL mới sẽ không khớp dữ liệu đã khởi tạo.

## 6. Nâng cấp và phạm vi kiểm chứng

`KANEO_IMAGE_TAG=2.50.0` được ghim rõ; `docker compose pull` không tự chọn bản mới. Tag container không có tiền tố `v`, theo [release workflow upstream](https://github.com/usekaneo/kaneo/blob/v2.50.0/.github/workflows/release.yml). Sau khi backup và kiểm tra changelog, đổi tag có chủ đích, thử trên dữ liệu staging rồi mới áp dụng theo [hướng dẫn nâng cấp](https://kaneo.app/docs/core/operations/upgrades). Một bản rollback image chưa chắc đảo ngược migration database.

Đã đối chiếu cấu hình với source và tài liệu của tag `v2.50.0`; đã kiểm tra cú pháp YAML, script tạo secret và tính không ghi đè bằng Node tests. **Chưa chạy Docker, migration, upload hay reverse proxy trong môi trường tạo repo này.** Các kiểm tra health, đăng nhập, bootstrap và file ở trên là bước nghiệm thu trên máy triển khai.
