import { createHash } from "node:crypto";

export const LAB_TIMEZONE = "Asia/Ho_Chi_Minh";
const DAY = 86_400_000;
const LAB_OFFSET = 7 * 3_600_000;
const STEPS = [
  ["outline", 42, "writing", "Chốt đóng góp và đề cương", "Nêu câu hỏi, đóng góp dự kiến, phạm vi và cấu trúc bài."],
  ["evidence", 35, "research", "Rà soát tài liệu và bằng chứng", "Liên kết nguồn, dữ liệu, code, baseline; ghi rõ phần chưa có bằng chứng."],
  ["results", 28, "writing", "Viết phương pháp và kết quả", "Hoàn thiện mô tả thí nghiệm, hình/bảng và giới hạn của kết quả thực tế."],
  ["draft", 21, "writing", "Hoàn thiện bản thảo đầu tiên", "Nối các phần thành bản thảo có thể đọc và nhận xét; bổ sung tài liệu tham khảo."],
  ["internal-review", 14, "internal_review", "Phản biện nội bộ", "Rà soát luận điểm, tái lập, hình/bảng, hạn chế và tính nhất quán trích dẫn."],
  ["revision", 7, "writing", "Sửa bài và định dạng", "Xử lý nhận xét, kiểm tra template và giới hạn độ dài của nơi nộp."],
  ["submission-pack", 3, "submission_preparation", "Chuẩn bị bộ hồ sơ nộp", "Kiểm tra manuscript, supplementary, metadata, ORCID và yêu cầu của nơi nộp."],
  ["submission-buffer", 1, "submission_preparation", "Kiểm tra cuối và nộp có dự phòng", "Tác giả có thẩm quyền kiểm tra và tự nộp; ghi nhận biên nhận sau khi nộp thực tế."],
];

export function parseDeadline(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2})?(?:Z|[+-]\d{2}:\d{2})$/.test(value)) {
    throw new Error("Deadline phải là ISO 8601 có giờ và múi giờ, ví dụ 2027-03-31T23:59:00+07:00. AoE dùng -12:00.");
  }
  const [, y, m, d, h, min, seconds = "00"] = value.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?/);
  const monthLastDay = new Date(Date.UTC(Number(y), Number(m), 0)).getUTCDate();
  if (Number(y) < 1900 || Number(y) > 2100 || Number(m) < 1 || Number(m) > 12 || Number(d) < 1 || Number(d) > monthLastDay || Number(h) > 23 || Number(min) > 59 || Number(seconds) > 59) {
    throw new Error("Deadline chứa ngày hoặc giờ không hợp lệ.");
  }
  const offset = value.match(/[+-](\d{2}):(\d{2})$/);
  if (offset && (Number(offset[1]) > 14 || Number(offset[2]) > 59 || (Number(offset[1]) === 14 && Number(offset[2]) !== 0))) {
    throw new Error("UTC offset không hợp lệ.");
  }
  const timestamp = Date.parse(value);
  if (!Number.isFinite(timestamp)) throw new Error("Deadline không hợp lệ.");
  return timestamp;
}

function publicUrl(value, label) {
  if (!value) return null;
  let url;
  try { url = new URL(value); } catch { throw new Error(`${label} phải là URL HTTPS.`); }
  if (url.protocol !== "https:" || url.username || url.password) throw new Error(`${label} phải là URL HTTPS không chứa thông tin đăng nhập.`);
  return url.href;
}

function localDay(timestamp) {
  return new Date(timestamp + LAB_OFFSET).toISOString().slice(0, 10);
}

export function buildPaperPlan({ key, title, program, deadline, deadlineKind = "internal", sourceUrl, manuscriptUrl, now = new Date() }) {
  if (typeof key !== "string" || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(key) || key.length > 80) throw new Error("key phải là mã ổn định chữ thường, số, gạch nối (tối đa 80 ký tự).");
  if (typeof title !== "string" || !title.trim() || title.length > 300 || /[\r\n]/.test(title)) throw new Error("Cần title một dòng, tối đa 300 ký tự.");
  if (typeof program !== "string" || !program.trim() || program.length > 100 || /[\r\n]/.test(program)) throw new Error("Cần tên chương trình nghiên cứu một dòng.");
  if (!["internal", "venue"].includes(deadlineKind)) throw new Error("deadlineKind chỉ nhận internal hoặc venue.");
  const target = parseDeadline(deadline);
  if (Number(deadline.slice(0, 4)) < 2000) throw new Error("Mốc hoàn thành cần thuộc năm 2000–2100.");
  const source = publicUrl(sourceUrl, "Nguồn deadline");
  const manuscript = publicUrl(manuscriptUrl, "Liên kết bản thảo");
  if (deadlineKind === "venue" && !source) throw new Error("Deadline của journal/conference cần --source trỏ tới thông báo chính thức.");
  const createdAt = new Date(now).toISOString();
  const deadlineLabel = deadlineKind === "venue" ? "Deadline nơi nộp do người dùng cung cấp; cần kiểm tra nguồn" : "Mốc nội bộ do người dùng chọn";
  const baseDescription = `Bài: ${title.trim()}\nChương trình: ${program.trim()}\n${deadlineLabel}: ${deadline}\nMúi giờ lịch làm việc: ${LAB_TIMEZONE}\n${source ? `Nguồn deadline: ${source}\n` : ""}${manuscript ? `Bản thảo: ${manuscript}\n` : ""}Đây là kế hoạch đề xuất. Người phụ trách và tiến độ thực tế chưa được xác nhận.`;
  const tasks = STEPS.map(([step, daysBefore, kind, heading, instructions]) => {
    const date = localDay(target - daysBefore * DAY);
    return {
      key: step, kind, daysBefore,
      title: `${heading} · ${title.trim()}`,
      description: `${baseDescription}\n\nKết quả cần có: ${instructions}`,
      startDate: new Date(`${date}T09:00:00+07:00`).toISOString(),
      dueDate: new Date(`${date}T17:00:00+07:00`).toISOString(),
      priority: "no-priority",
    };
  });
  tasks.push({
    key: "deadline", kind: deadlineKind === "venue" ? "submission_deadline" : "internal_deadline", daysBefore: 0,
    title: `${deadlineKind === "venue" ? "Deadline nơi nộp" : "Mốc hoàn thành nội bộ"} · ${title.trim()}`,
    description: `${baseDescription}\n\nĐánh dấu hoàn thành đầu việc này không tự chuyển bản thảo sang Submitted, Accepted hoặc Published.`,
    startDate: new Date(target - 30 * 60_000).toISOString(), dueDate: new Date(target).toISOString(), priority: "no-priority",
  });
  const warnings = [];
  const past = tasks.filter(task => Date.parse(task.dueDate) < new Date(now).getTime());
  if (past.length) warnings.push(`${past.length} mốc đã ở quá khứ; kế hoạch không tự dời deadline. Hãy chỉnh lịch trước khi áp dụng.`);
  warnings.push("Các mốc làm việc 09:00–17:00 là khung ngày đề xuất, không phải thời lượng 8 giờ bắt buộc; lịch có thể rơi vào cuối tuần.");
  return { schemaVersion: 1, type: "eralab.paper-plan", key, title: title.trim(), program: program.trim(), timezone: LAB_TIMEZONE, createdAt, deadline: { value: deadline, kind: deadlineKind, sourceUrl: source }, manuscriptUrl: manuscript, warnings, tasks };
}

export function validatePaperPlan(plan) {
  if (!plan || plan.type !== "eralab.paper-plan" || plan.schemaVersion !== 1 || !Array.isArray(plan.tasks) || plan.tasks.length < 1 || plan.tasks.length > 100) throw new Error("File kế hoạch ERA Lab không hợp lệ.");
  if (typeof plan.createdAt !== "string" || !Number.isFinite(Date.parse(plan.createdAt))) throw new Error("createdAt của kế hoạch không hợp lệ.");
  if (!["internal", "venue"].includes(plan.deadline?.kind)) throw new Error("Loại deadline không hợp lệ.");
  buildPaperPlan({ key: plan.key, title: plan.title, program: plan.program, deadline: plan.deadline?.value, deadlineKind: plan.deadline?.kind, sourceUrl: plan.deadline?.sourceUrl, manuscriptUrl: plan.manuscriptUrl, now: plan.createdAt });
  if (plan.timezone !== LAB_TIMEZONE) throw new Error("Lịch viết hiện dùng Asia/Ho_Chi_Minh.");
  const seen = new Set();
  const kinds = new Set(["research", "writing", "internal_review", "submission_preparation", "submission_deadline", "internal_deadline"]);
  let deadlineTasks = 0;
  for (const task of plan.tasks) {
    if (!task || typeof task.key !== "string" || !/^[a-z0-9-]{1,80}$/.test(task.key) || seen.has(task.key)) throw new Error("Task key không hợp lệ hoặc bị lặp.");
    seen.add(task.key);
    if (typeof task.title !== "string" || !task.title.trim() || task.title.length > 650 || typeof task.description !== "string" || task.description.length > 60_000) throw new Error("Task title/description không hợp lệ.");
    if (!kinds.has(task.kind) || typeof task.startDate !== "string" || typeof task.dueDate !== "string") throw new Error("Loại công việc hoặc trường ngày không hợp lệ.");
    const start = parseDeadline(task.startDate.replace(/\.000Z$/, "Z"));
    const end = parseDeadline(task.dueDate.replace(/\.000Z$/, "Z"));
    if (start >= end || end > parseDeadline(plan.deadline.value)) throw new Error("Khoảng thời gian task không hợp lệ hoặc vượt deadline.");
    if (task.key === "deadline" || ["submission_deadline", "internal_deadline"].includes(task.kind)) {
      deadlineTasks += 1;
      if (task.key !== "deadline" || task.kind !== (plan.deadline.kind === "venue" ? "submission_deadline" : "internal_deadline") || end !== parseDeadline(plan.deadline.value)) throw new Error("Mốc deadline phải khớp loại và thời điểm trong metadata.");
    }
    if (!["no-priority", "low", "medium", "high", "urgent"].includes(task.priority)) throw new Error("Task priority không hợp lệ.");
    if (task.userId || task.assigneeId || task.recurrence) throw new Error("Importer không tự gán thành viên hoặc lịch lặp.");
  }
  if (deadlineTasks !== 1) throw new Error("Kế hoạch cần đúng một mốc deadline.");
  return plan;
}

function escapeIcs(value) {
  return String(value).replace(/\\/g, "\\\\").replace(/\r\n|\r|\n/g, "\\n").replace(/;/g, "\\;").replace(/,/g, "\\,");
}

function foldLine(line) {
  const parts = [];
  let current = "";
  for (const char of line) {
    if (Buffer.byteLength(current + char, "utf8") > 75) { parts.push(current); current = " "; }
    current += char;
  }
  return [...parts, current].join("\r\n");
}

const icsTimestamp = value => new Date(value).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");

export function paperPlanToIcs(plan) {
  validatePaperPlan(plan);
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//ERA Lab//Research Workspace//VI", "CALSCALE:GREGORIAN", "X-WR-CALNAME:ERA Lab writing plan", `X-WR-TIMEZONE:${LAB_TIMEZONE}`];
  for (const task of plan.tasks) {
    const uid = createHash("sha256").update(`${plan.key}/${task.key}`).digest("hex").slice(0, 32);
    lines.push("BEGIN:VEVENT", `UID:${uid}@eralab-workspace`, `DTSTAMP:${icsTimestamp(plan.createdAt)}`, `DTSTART:${icsTimestamp(task.startDate)}`, `DTEND:${icsTimestamp(task.dueDate)}`, `SUMMARY:${escapeIcs(task.title)}`, `DESCRIPTION:${escapeIcs(task.description)}`, "STATUS:TENTATIVE", "TRANSP:TRANSPARENT", "END:VEVENT");
  }
  lines.push("END:VCALENDAR");
  return `${lines.map(foldLine).join("\r\n")}\r\n`;
}
