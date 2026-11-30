#!/usr/bin/env node
import { parseArgs } from "node:util";
import { readFile, open, unlink } from "node:fs/promises";
import { createHash } from "node:crypto";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { validatePaperPlan } from "./paper-plan.mjs";
import { apiFromEnvironment, applyPaperPlan } from "./apply-paper-plan.mjs";

try {
  const { values } = parseArgs({ options: {
    file: { type: "string" }, "project-id": { type: "string" }, column: { type: "string", default: "Planned" },
    apply: { type: "boolean", default: false }, "allow-past": { type: "boolean", default: false }, help: { type: "boolean", short: "h" },
  } });
  if (values.help) {
    console.log("node eralab/scripts/apply-plan.mjs --file plan.json [--project-id ID --apply]\nMặc định kiểm tra và xem lịch offline; không gọi API. --apply cần KANEO_API_URL, KANEO_API_KEY, KANEO_WORKSPACE_ID. --column chọn tên cột đích (Planned). --allow-past cho phép lịch có mốc đã qua. Chỉ chạy một importer tại một thời điểm trên project.");
  } else {
    if (!values.file) throw new Error("Cần --file trỏ tới kế hoạch JSON đã xem lại.");
    const plan = validatePaperPlan(JSON.parse(await readFile(values.file, "utf8")));
    if (!values.apply) {
      console.log(JSON.stringify({ mode: "dry-run", plan: plan.title, timezone: plan.timezone, deadline: plan.deadline, tasks: plan.tasks.map(({ key, title, startDate, dueDate }) => ({ key, title, startDate, dueDate })), note: "Chưa tạo task. Xem nội dung rồi thêm --project-id ID --apply." }, null, 2));
    } else {
      if (!values["project-id"]) throw new Error("Cần --project-id của project Writing & Communications.");
      const api = apiFromEnvironment();
      const lockKey = createHash("sha256").update(`${process.env.KANEO_API_URL}|${process.env.KANEO_WORKSPACE_ID}|${values["project-id"]}`).digest("hex").slice(0, 24);
      const lockPath = join(tmpdir(), `eralab-paper-plan-${lockKey}.lock`);
      let lock;
      try { lock = await open(lockPath, "wx", 0o600); } catch { throw new Error(`Importer đang chạy hoặc có lock còn lại: ${lockPath}. Chỉ gỡ lock sau khi xác nhận tiến trình cũ đã dừng.`); }
      try {
        await lock.writeFile(`pid=${process.pid}\n`);
        const result = await applyPaperPlan(plan, { api, workspaceId: process.env.KANEO_WORKSPACE_ID, projectId: values["project-id"], columnName: values.column, allowPast: values["allow-past"] });
        console.log(JSON.stringify(result, null, 2));
      } finally { await lock.close(); await unlink(lockPath); }
    }
  }
} catch (error) { console.error(error.message); process.exitCode = 1; }
