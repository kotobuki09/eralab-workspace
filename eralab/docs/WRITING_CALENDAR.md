# Lập lịch viết bài

Script ERA Lab tạo kế hoạch đề xuất từ mốc do người dùng chọn. Kaneo giữ task và ngày làm việc; script không tìm deadline hay tự nộp bài.

## 1. Chọn mốc

- `internal`: mục tiêu nội bộ, phù hợp cả journal nhận bài liên tục.
- `venue`: hạn nơi nộp; bắt buộc có `--source` là URL thông báo chính thức. Script lưu nguồn, người dùng kiểm tra nguồn còn đúng.

Nhập cả giờ và UTC offset. `2027-03-31T23:59:00+07:00` là ví dụ ở Việt Nam. AoE dùng `2027-03-31T23:59:00-12:00`; ở Việt Nam thời điểm này thuộc ngày hôm sau. Không suy diễn giờ khi nguồn chỉ cho ngày.

## 2. Tạo kế hoạch

Chạy từ root repo. Thay thông tin minh họa bằng lựa chọn thực:

```bash
node eralab/scripts/plan-paper.mjs \
  --key actantos-evaluation \
  --title "Đánh giá cơ chế phê duyệt của ActantOS" \
  --program ActantOS \
  --deadline "2027-03-31T23:59:00+07:00" \
  --deadline-kind internal \
  --output eralab/generated/actantos-evaluation
```

`key` là mã kế hoạch ổn định. `--manuscript-url` liên kết hồ sơ/bản thảo nếu có. Không có `--output` thì chỉ in JSON. Đầu ra JSON/ICS không ghi đè file có sẵn.

| Mốc | Đầu ra |
| --- | --- |
| D−42 | Đóng góp và đề cương |
| D−35 | Tài liệu và bằng chứng |
| D−28 | Phương pháp và kết quả |
| D−21 | Bản thảo đầu tiên |
| D−14 | Phản biện nội bộ |
| D−7 | Sửa bài, định dạng |
| D−3 | Bộ hồ sơ nộp |
| D−1 | Kiểm tra cuối, dự phòng |
| D | Deadline nội bộ hoặc nơi nộp |

Mẫu sáu tuần không bảo đảm thời lượng nghiên cứu. Các mốc trước D dùng khung ngày 09:00–17:00 Việt Nam và có thể rơi vào cuối tuần. Sửa JSON theo lịch thực. Mốc đã qua được báo rõ; importer từ chối trừ khi dùng `--allow-past`.

## 3. Xem và nhập vào Kaneo

Đặt API URL, key, workspace ID theo [DEPLOYMENT.md](DEPLOYMENT.md). Lấy ID project **Writing & Communications** từ URL khi mở project.

```bash
node eralab/scripts/apply-plan.mjs --file eralab/generated/actantos-evaluation.json
node eralab/scripts/apply-plan.mjs \
  --file eralab/generated/actantos-evaluation.json \
  --project-id YOUR_WRITING_PROJECT_ID --apply
```

Importer tạo task có ngày, không tự gán thành viên. Nó chọn cột tên **Planned** rồi đọc slug thật; đổi tên cột thì dùng `--column "Tên mới"`. Project phải thuộc workspace đã chọn, chưa lưu trữ và không công khai.

Marker trong mô tả giúp nhận diện lần sau. Task đã có marker được giữ nguyên kể cả khi tên/ngày đã sửa. Vì vậy sửa JSON rồi chạy lại **không cập nhật** task đã nhập; sửa trong Kaneo hoặc phát triển luồng cập nhật có preview. Không xóa marker nếu còn cần chống trùng. Trùng tên nhưng thiếu marker làm script dừng.

Chạy một importer cho một project tại một thời điểm. Lock chỉ áp dụng cùng máy. Nếu mất kết nối sau khi gửi, chạy lại để kiểm tra marker trước khi tạo tiếp.

## 4. Lịch cá nhân và lịch lặp

`.ics` là bản xuất một lần, không tự đồng bộ; sự kiện tentative, không gửi lời mời. Không commit lịch riêng. Calendar của Kaneo theo project; calendar tổng hợp Lab là phần phát triển tiếp. Calendar subscription URL của Kaneo là bí mật dạng bearer: người có URL có thể đọc nội dung lịch.

Kaneo tạo lần tiếp theo của task lặp **khi lần hiện tại hoàn thành**. Để đặt trước nhiều phiên viết độc lập, tạo từng task/sự kiện hoặc mở rộng bộ lịch sau. Recurrence này không phải cron nhắc việc.

## 5. Liên kết với bản thảo

Publications giữ giai đoạn bài báo; Writing & Communications giữ việc có ngày. Hoàn tất “kiểm tra cuối” không chứng minh đã nộp bài. Chỉ chuyển Submitted khi có biên nhận, Accepted khi có thư quyết định, Published khi có nguồn công bố.
