# Cách dùng workspace ERA Lab

## Bắt đầu với công việc thực

Sau khi tạo workspace và chạy seed theo hướng dẫn triển khai, mở một dự án, chọn một thẻ “Mẫu:” rồi sửa thành nhiệm vụ thực. Điền đầu ra cần đạt, người phụ trách và ngày cần hoàn thành. Giữ thẻ mẫu chưa dùng trong Backlog/Idea hoặc xóa chúng bằng giao diện khi không còn cần.

Nguồn cấu hình là [`config/workspace.json`](../config/workspace.json). Bootstrap áp dụng cấu hình khởi tạo; nó không phải bộ đồng bộ liên tục. Sau khi nhóm đã chỉnh dữ liệu trong Kaneo, không dùng seed để ép đè cấu hình lên công việc đang chạy.

## 1. Dự án và nghiên cứu

Áp dụng cho sáu chương trình: `Backlog → Planned → In progress → Review → Done`.

Một task mô tả một đầu ra có thể kiểm tra: đề cương thí nghiệm, tập dữ liệu, bản phân tích hoặc tính năng. Dùng [research-task.md](../templates/research-task.md) hoặc [experiment.md](../templates/experiment.md). Gắn `Program` và `Work type` nếu cần lọc.

Khi một thí nghiệm phục vụ bài báo, giữ task ở dự án nghiên cứu và đặt liên kết tới hồ sơ bài báo. Không tạo hai bản cùng một thí nghiệm ở hai bảng. Chỉ chuyển Done khi có đầu ra và bằng chứng hoàn thành.

## 2. Bản thảo và nộp bài

`Publications` dùng các cột: `Idea → Research → Drafting → Internal review → Ready to submit → Submitted → Revision → Accepted → Published`.

Một thẻ là một bản thảo. Mẫu [paper.md](../templates/paper.md) giữ câu hỏi, đóng góp, tác giả, nguồn dữ liệu, bản thảo, nơi nộp và lịch sử gửi. Tạo subtask cho các phần viết hoặc việc chuẩn bị hồ sơ khi cần.

| Trạng thái | Bằng chứng cần có trước khi chuyển |
| --- | --- |
| Internal review | Bản thảo có phiên bản để người đọc góp ý |
| Ready to submit | Hồ sơ đã rà soát theo yêu cầu nơi nộp |
| Submitted | Xác nhận nộp hoặc mã hồ sơ thực |
| Revision | Quyết định và ý kiến phản biện thực |
| Accepted | Thư chấp nhận hoặc quyết định tại hệ thống nơi nộp |
| Published | Trang công bố hoặc DOI đã kiểm tra |

`Accepted` chưa là cột hoàn tất; `Published` mới là cột final của workflow này. Bài bị từ chối vẫn giữ lịch sử nộp; ghi quyết định rồi chuyển lại Research/Drafting nếu tiếp tục, hoặc lưu trữ khi dừng. Mẫu [reviewer-response.md](../templates/reviewer-response.md) giúp nối từng ý kiến với thay đổi.

## 3. Lịch viết và truyền thông

`Writing & Communications` dùng `Backlog → Planned → Drafting → Review → Ready → Done`.

- **Phiên viết/đọc chéo:** một task có giờ bắt đầu/kết thúc, đầu ra nhỏ và liên kết bản thảo. Dùng [writing-session.md](../templates/writing-session.md).
- **Bài website, LinkedIn hoặc bản tin:** một task có kênh, nguồn, bản nháp và bước duyệt. Dùng [communication.md](../templates/communication.md). Hoàn tất sau khi đã đăng và ghi URL thực.

Chọn ngày cho các task rồi dùng chế độ Calendar/Gantt của dự án theo khả năng bản Kaneo đang chạy. Cấu hình seed không đặt buổi viết, giờ họp, lịch đăng hoặc nhắc việc tự động. Khi muốn lặp một phiên, chọn quy tắc lặp trong Kaneo sau khi đã thống nhất lịch.

**Phân biệt ba loại mốc:** ngày task là kế hoạch làm việc; `Venue deadline` là hạn nơi nộp; ngày đã gửi nằm trong lịch sử bản thảo. Điền `Deadline source URL` và `Deadline timezone / original wording` từ nguồn chính thức. Với hạn AoE hoặc nguồn chỉ ghi ngày, giữ nguyên cách ghi và xác minh giờ trước khi lập nhắc việc. Đừng tự chuyển sang 00:00 giờ Việt Nam.

## 4. Vận hành Lab

`Lab Operations` dùng cùng workflow dự án. Bốn mẫu đầu giúp rà soát tuần, kiểm tra metadata công bố, chuẩn bị đề xuất hợp tác và ghi quy trình sao lưu/phục hồi.

Buổi rà soát theo [weekly-review.md](../templates/weekly-review.md) chỉ cần xem: việc hoàn thành, việc bị chặn, mốc đã xác nhận và quyết định cần đưa ra. Sau buổi họp, sửa task gốc để mọi người theo dõi một nơi.

## Một ví dụ

AIMed có task “Thiết kế đánh giá nhận diện cây thuốc”. Một hồ sơ liên quan ở Publications lưu câu hỏi và bản thảo. Hai phiên viết trong Writing & Communications liên kết tới hồ sơ đó. Khi muốn công bố cập nhật lên website Lab, tạo thêm thẻ truyền thông có nguồn và bước đọc duyệt. Dữ liệu, tiến độ và ngày trong ví dụ này chỉ được điền khi nhóm có thông tin thực.
