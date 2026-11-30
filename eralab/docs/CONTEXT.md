# ERA Lab: ngữ cảnh để phát triển

Tài liệu này giúp người phát triển và coding agent hiểu workspace trước khi sửa mã. Ngày đối chiếu nguồn công khai: **30/11/2026**. Tên đầy đủ: **ERA Lab — Emerging & Responsible Agentic Systems**. Website: [eralab.si](https://eralab.si/).

## Phạm vi sử dụng

ERA Lab cần một nơi theo dõi dự án, nghiên cứu, bản thảo, lịch viết và công việc điều phối. Bản tùy biến giữ chức năng dự án, nhiệm vụ, người dùng, phân quyền và các chế độ xem của Kaneo; cấu hình riêng nằm trong `eralab/` để dễ cập nhật từ upstream.

Thành viên mở workspace để biết việc tiếp theo, tài liệu liên quan và mốc cần theo dõi. Người điều phối xem các việc bị chặn, bản thảo cần đọc và mốc sắp tới. Phần mềm không tự tạo kết quả nghiên cứu, trạng thái công bố hay cam kết của nhóm.

## Sáu chương trình đã có nguồn công khai

| Stable key | Tên | Phạm vi | Trạng thái tại nguồn ngày đối chiếu |
| --- | --- | --- | --- |
| `aimed` | [AIMed](https://eralab.si/projects/aimed) | AI y tế và y học cổ truyền Việt Nam | Public platform — live |
| `actantos` | [ActantOS](https://eralab.si/projects/actantos) | An toàn, chính sách và kiểm chứng hành động tác tử | v1.2.0 “Quiet Open-Core” — shipped, self-hosted |
| `actantbot` | [ActantBot](https://eralab.si/projects/actantbot) | Bot hỗ trợ nhân viên chạy trên ActantOS | WorkDesk — shipped with ActantOS |
| `scienzaos` | [ScienzaOS](https://eralab.si/projects/scienzaos) | Nghiên cứu, giảng dạy và hợp tác học thuật | Pre-launch — access by request |
| `agent-platform` | [Agent Platform](https://eralab.si/projects/agent-platform) | Quyền hạn, phê duyệt và hồ sơ hành động của tác tử | In development |
| `agentic-ocr` | [AgenticOCR](https://eralab.si/projects/agentic-ocr) | Trích xuất dữ liệu tài liệu với đối chiếu nguồn | Staging showcase — live |

Danh sách gốc: [Projects](https://eralab.si/projects). Trạng thái trên mô tả sản phẩm công khai, không cho biết tỷ lệ hoàn thành hay tiến độ nhiệm vụ nội bộ. Giữ tên **Agent Platform** theo nguồn; chưa tự gộp với một sản phẩm tên khác.

AIMed công bố hướng duy trì nguồn dược liệu và đề xuất đánh giá nhận diện cây thuốc; trang dự án không đưa ra kết quả kiểm chứng lâm sàng. ActantOS phân biệt phần mềm đã phát hành với các giả thuyết C1/C2/C3 còn nghiên cứu. ScienzaOS đang ở giai đoạn pre-launch. AgenticOCR được mô tả là staging showcase. Khi viết task hoặc giới thiệu kết quả, giữ đúng các giới hạn này.

## Cấu trúc được đề xuất cho workspace

`config/workspace.json` tạo **9 dự án**: sáu chương trình ở trên, `Publications`, `Writing & Communications` và `Lab Operations`. Các dự án dùng chế độ private của Kaneo (`isPublic: false`); đây không phải cam kết rằng từng dự án có danh sách thành viên tách biệt với workspace.

**24 công việc mẫu** đều bắt đầu bằng “Mẫu:”, chưa có người phụ trách, ngày bắt đầu hoặc deadline. Đây là gợi ý để nhóm sửa, không phải dữ liệu tiến độ được thu thập từ website. Mảng `members` và `schedules` để trống. Các trường `Program`, `Work type`, nơi nộp, nguồn deadline và bản thảo đều không bắt buộc.

## Người và hồ sơ công bố

[Trang People](https://eralab.si/people) công khai Ngô Trung Kiên, Nguyễn Đức Nhân, Nguyễn Văn Tràng và Nguyễn Thanh Quảng. Không suy từ hồ sơ công khai ra người đang phụ trách từng task; tài khoản và phân công được chọn khi vận hành.

[Our Work / Publications](https://eralab.si/publications) là thư mục công trình của các thành viên, có bản ghi thiếu metadata hoặc nguồn liên kết. Thư mục này khác với danh sách bản thảo đang viết. Chỉ nhập một công bố khi đã kiểm tra nguồn và giữ rõ trạng thái `Submitted`, `Accepted`, `Published`.

## Quy ước cho người phát triển

- Giữ `key` và `slug` ổn định để seed không tạo bản sao; sửa tên hiển thị khi cần.
- Dùng nguồn và ngày kiểm tra cho dữ kiện. Dùng nhãn `proposed` cho hướng mới.
- Giữ ngày chưa biết là `null`; lịch viết dùng `Asia/Ho_Chi_Minh`, deadline hội nghị giữ cả múi giờ gốc.
- Liên kết bản thảo, mã và dữ liệu; không nhân đôi hồ sơ giữa các bảng.
- Nâng cấp theo nhu cầu thực tế trước: tổng quan liên dự án, lịch, lọc bài báo và xuất dữ liệu. Không cần thêm một lớp AI để bắt đầu sử dụng.

Xem [WORKFLOWS.md](WORKFLOWS.md) và các mẫu trong [templates](../templates/).
