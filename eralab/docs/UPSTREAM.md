# Kaneo upstream và nâng cấp

## Nguồn

- Repo: https://github.com/usekaneo/kaneo
- Source snapshot `main`: `8f71e6468b6499f80f7aa07fce31df70b75a2e79`, ngày 30/11/2026.
- Runtime: `ghcr.io/usekaneo/kaneo:2.50.0`.
- Release: https://github.com/usekaneo/kaneo/releases/tag/v2.50.0
- Commit release: `9424083b60ad08b39d31f105ffb8264e048fe4b9`.
- Giữ [`LICENSE`](../../LICENSE), copyright và [`README.kaneo.md`](../../README.kaneo.md).

Source main có thay đổi sau release; hai snapshot được ghi riêng trong [`config/upstream.json`](../config/upstream.json). Route seed/import đã được đối chiếu stable tag; kiểm tra source không thay thế chạy container.

## Phần ERA Lab

Code mới ở `eralab/`. Root README/AGENTS hướng dẫn vào ngữ cảnh Lab. Git/Docker ignore loại cấu hình riêng, backup và lịch cá nhân. `eralab-checks.yml` kiểm tra phần bổ sung. Bản khởi đầu không đổi schema, auth hay logic lõi Kaneo.

## CI trên bản fork

Các workflow `CI` và `Dependency graph` dùng runner GitHub `ubuntu-latest` trên repo downstream; không cần tài khoản Blacksmith của Kaneo. Các bước build ảnh kiểm thử dùng Docker Buildx chuẩn và giữ các bài kiểm tra của upstream. Kiểm tra nâng cấp dùng image stable đã công bố của `usekaneo/kaneo` làm mốc ban đầu, vì repo mới chưa có bản phát hành riêng.

BrowserStack là dịch vụ tùy chọn. Khi muốn dùng, chủ repo cấu hình Actions secrets `BROWSERSTACK_USERNAME`, `BROWSERSTACK_ACCESS_KEY` và repository variable `ERALAB_ENABLE_BROWSERSTACK=true`. Khi chưa bật, job BrowserStack được bỏ qua; bật mà thiếu secret sẽ báo lỗi. Các kiểm tra không cần BrowserStack vẫn chạy.

Workflow phát hành/triển khai riêng của Kaneo được giữ làm tham khảo, chưa cấu hình cho hạ tầng hoặc registry ERA Lab. Chưa chạy phát hành package, gửi thông báo hay triển khai từ các workflow này.

## Nâng cấp runtime

1. Chọn release cụ thể, đọc thay đổi chính thức.
2. Sao lưu database, upload và secret; thử restore.
3. Nâng image ở môi trường kiểm thử, giữ đúng volume và origin.
4. Kiểm tra đăng nhập, migration, quyền workspace, trạng thái final, Calendar, chạy lại seed/import và upload nếu bật.
5. Cập nhật `KANEO_IMAGE_TAG`, provenance và kết quả kiểm tra.

Compose đang dùng image upstream. Sửa React/API trong source chỉ có hiệu lực khi build image riêng từ Dockerfile upstream rồi cập nhật Compose.

## Phát triển source

Root `package.json` quy định Node `^24.15.0 || >=26.0.0` và pnpm `12.18.0` ở snapshot này. Addon scripts chỉ cần Node 24, không cần cài monorepo dependency. Xem [`ENVIRONMENT_SETUP.md`](../../ENVIRONMENT_SETUP.md).

Với fork GitHub, giữ remote upstream và merge cập nhật trên branch riêng. Nếu bắt đầu từ ZIP không có lịch sử Git, có thể tạo repo độc lập; để giữ lịch sử tốt hơn, fork/clone Kaneo tại commit đã ghi rồi chép lớp ERA Lab và file root đã đổi. Không merge ép lịch sử độc lập vào dữ liệu đang dùng.

| Thành phần | Đường dẫn |
| --- | --- |
| Routes/auth/quyền | `apps/api/src`, `packages/permissions` |
| Project/task/column/field | `apps/api/src/project`, `task`, `column`, `custom-field` |
| Giao diện | `apps/web/src` |
| Plugin SDK | `packages/plugin-sdk` |
| Ví dụ plugin | `examples/plugins/task-progress` |
| Tài liệu plugin | `apps/docs/core/plugins` |
| API contract | `apps/docs/openapi.json` |

Đối chiếu hợp đồng của release đích trước khi code. Plugin dùng quyền workspace và API/storage được hỗ trợ, không đọc thẳng bảng database nội bộ.
