# Triển khai trên tài khoản Render hiện có

Repo có [`render.yaml`](../../render.yaml) để tạo **một ứng dụng Kaneo và một PostgreSQL trên Render**. Đây là cấu hình trả phí; số dư/credit đủ điều kiện trong tài khoản có thể dùng để thanh toán theo chính sách của tài khoản. File trong GitHub chưa tạo dịch vụ hay phát sinh phí. Phí bắt đầu khi triển khai tài nguyên trên Render.

[Mở cấu hình triển khai trên Render](https://render.com/deploy?repo=https://github.com/kotobuki09/eralab-workspace)

## Cấu hình và chi phí

Giá niêm yết kiểm tra ngày **30/11/2026**:

| Thành phần | Cấu hình trong Blueprint | USD/tháng |
| --- | --- | ---: |
| Ứng dụng | `0.5c-512mb`: 0,5 CPU, 512 MB RAM | 7,00 |
| PostgreSQL | `0.1c-256mb`: 0,1 CPU, 256 MB RAM | 6,00 |
| Ổ dữ liệu PostgreSQL | 1 GB | 0,30 |
| Tổng khởi đầu | Chưa gồm thuế, phí vượt hạn mức hoặc phí workspace đang có | **13,30** |

Đây là **cấu hình nhỏ để chạy thử**, chưa phải mức tài nguyên đã đo kiểm cho ERA Lab. Nếu ứng dụng thiếu RAM, đổi riêng `services[0].plan` thành `1c-2g` (1 CPU, 2 GB RAM, 25 USD/tháng), tổng cơ bản thành **31,30 USD/tháng** với cùng database. Chỉ tăng cấu hình sau khi kiểm tra log/metrics và xem chi phí mới. Database cũng cần được theo dõi riêng.

Hobby workspace không có phí thuê bao và dùng được dịch vụ trả phí. Không cần nâng workspace lên Pro chỉ để chạy cấu hình này. Hạn mức bandwidth và build dùng chung với các dịch vụ khác; các khoản vượt hạn mức có thể phát sinh phí. Blueprint không đặt trần tổng hóa đơn. Kiểm tra **Billing** để biết số dư, điều kiện/hạn dùng của credit, phí hiện tại và các dịch vụ đang chạy. Không suy ra thời gian sử dụng từ số dư nếu chưa tính các khoản đó.

Nguồn chính thức: [giá](https://render.com/pricing), [compute plans](https://render.com/docs/compute-plans), [cách tính phí](https://render.com/docs/faq#billing), [tạo và kết nối PostgreSQL](https://render.com/docs/postgresql-creating-connecting), [Billing trong Dashboard](https://render.com/docs/render-dashboard#manage-billing).

## 1. Mở Blueprint và kiểm tra trước khi triển khai

1. Đăng nhập đúng tài khoản/workspace Render đang có số dư. Mở link triển khai ở đầu trang, hoặc **New → Blueprint**, chọn repo `kotobuki09/eralab-workspace`, branch `main`, file `render.yaml`.
2. Xem các dịch vụ đang có trước. Nếu đã có database dành cho ERA Lab, cân nhắc dùng lại thay vì tạo thêm. Nếu đã tồn tại dịch vụ tên `eralab-workspace` hoặc database `eralab-postgres`, dừng ở phần xem trước để kiểm tra: Render có thể áp dụng Blueprint vào tài nguyên trùng tên. Không áp dụng vào dịch vụ khác đang sử dụng.
3. Blueprint chọn **Singapore** cho cả hai dịch vụ. Nếu nhóm cần region khác, sửa cả hai giá trị `region` trước khi tạo. Render không đổi region trực tiếp sau khi tạo dịch vụ.
4. Đối chiếu màn hình chi phí với bảng trên và Billing. Khi cấu hình và mức chi phí phù hợp, chọn triển khai. Việc này bắt đầu sử dụng tài nguyên trả phí.
5. Chờ database và ứng dụng báo sẵn sàng. Mở URL HTTPS `.onrender.com` của ứng dụng. Render tải image Kaneo đã phát hành, nên máy cá nhân không cần chạy Docker để host ứng dụng.

Render tạo secret riêng, nối database bằng URL nội bộ và đặt URL public đúng cho Kaneo. Database không nhận kết nối từ Internet trong cấu hình này. Image giữ bước khởi động/migration gốc, phục vụ web và API qua cùng một URL; không cần dịch vụ Redis hoặc worker riêng cho bản khởi đầu.

## 2. Tạo tài khoản và nạp ERA Lab

**Hoàn tất tài khoản quản trị đầu tiên ngay khi ứng dụng sẵn sàng.** Đăng ký công khai đã tắt, nhưng Kaneo vẫn cho phép tạo quản trị đầu tiên khi database chưa có người dùng. Tạo workspace **ERA Lab**, lấy workspace ID và API key tạm theo [hướng dẫn khởi tạo](DEPLOYMENT.md#2-tạo-workspace-và-nạp-cấu-trúc-lab).

Các script ERA Lab nằm trong repo, chưa nằm trong image upstream. Chạy từ bản clone trên máy có Node.js 24; không cần cài dependency của Kaneo:

```bash
node eralab/scripts/bootstrap.mjs
export KANEO_API_URL='https://YOUR-SERVICE.onrender.com/api'
export KANEO_WORKSPACE_ID='YOUR_WORKSPACE_ID'
read -r -s -p 'Kaneo API key: ' KANEO_API_KEY
export KANEO_API_KEY
printf '\n'
node eralab/scripts/bootstrap.mjs --apply
unset KANEO_API_KEY
```

Ví dụ dùng Bash. Điền URL và ID thật, không đưa API key vào Git. Sau khi khởi tạo thành công, thu hồi key tạm trong Kaneo. Kết quả là 9 dự án và 24 việc mẫu; người quản lý bổ sung người phụ trách/ngày thực tế. SMTP và upload chưa được cấu hình; có thể dùng link tài liệu trước, rồi cấu hình riêng theo [DEPLOYMENT.md](DEPLOYMENT.md).

## 3. Nghiệm thu và vận hành

- Kiểm tra `https://YOUR-SERVICE.onrender.com/api/health`, đăng nhập, tạo project/task, tải lại trang và xác nhận dữ liệu còn nguyên.
- Chạy bootstrap lần hai để xác nhận không tạo trùng; kiểm tra Calendar với một việc có ngày và kiểm tra quyền truy cập từ tài khoản khác.
- Kiểm tra RAM ứng dụng, RAM/storage database và lỗi khởi động trước khi cho cả nhóm sử dụng. Blueprint không tự tăng số instance hay dung lượng database; cần theo dõi dung lượng 1 GB để tránh đầy.
- Dùng backup/PITR của Render Postgres và thực hiện một lần khôi phục thử vào môi trường riêng. Giữ bản sao bảo mật của secret; nếu bật upload, backup cả object storage. Không thay secret ngẫu nhiên của database đang dùng.

Nếu thêm custom domain, xác minh domain trên Render rồi thay mục `KANEO_CLIENT_URL` trong Blueprint từ `fromService` sang `value: https://YOUR-DOMAIN`. Đồng bộ cấu hình, triển khai lại và kiểm tra đăng nhập. Không sửa riêng Dashboard rồi để Blueprint ghi đè vào lần sync sau.

Runtime ghim `ghcr.io/usekaneo/kaneo:2.50.0`. Sửa mã nguồn trong fork không thay image đang chạy. Khi phát triển giao diện/API riêng, build và phát hành image của fork rồi đổi `image.url` có chủ đích, sau khi backup và thử migration. [Image có sẵn trên Render](https://render.com/docs/deploying-an-image) và [Blueprint reference](https://render.com/docs/blueprint-spec) mô tả cơ chế này.

## Phạm vi kiểm chứng

Đã parse YAML và xác thực với JSON Schema chính thức hiện tại của Render. Đã đối chiếu Blueprint với tài liệu Render và mã tag Kaneo `v2.50.0`: port nginx 5173/API 1337, database URL, secret, health endpoint và URL cùng origin. Chưa triển khai vào tài khoản Render, chưa đo RAM thực tế và chưa chạy nghiệm thu live. File cấu hình không chứng minh dịch vụ đang hoạt động.
