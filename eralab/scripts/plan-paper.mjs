#!/usr/bin/env node
import { parseArgs } from "node:util";
import { mkdir, writeFile, unlink } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { buildPaperPlan, paperPlanToIcs } from "./paper-plan.mjs";

const help = `Lập lịch viết bài từ deadline do bạn chọn; mặc định chỉ in JSON, không gọi API.

node eralab/scripts/plan-paper.mjs \\
  --key ten-bai --title "Tên bài" --program ActantOS \\
  --deadline "2027-03-31T23:59:00+07:00" \\
  --deadline-kind internal --output eralab/generated/ten-bai

--deadline-kind venue cần --source URL của thông báo chính thức.
--manuscript-url URL  Liên kết bản thảo hiện có (tùy chọn).
--output PREFIX      Ghi PREFIX.json và PREFIX.ics, không ghi đè file có sẵn.
AoE: giữ chính xác thời điểm với offset -12:00. Ngày ví dụ không phải hạn thật.
Lịch có 9 mốc đề xuất từ D-42 đến D; chưa phân công hoặc nộp bài.`;

try {
  const { values } = parseArgs({ options: {
    key: { type: "string" }, title: { type: "string" }, program: { type: "string" }, deadline: { type: "string" },
    "deadline-kind": { type: "string", default: "internal" }, source: { type: "string" }, "manuscript-url": { type: "string" },
    output: { type: "string" }, help: { type: "boolean", short: "h" },
  } });
  if (values.help) { console.log(help); } else {
    const plan = buildPaperPlan({ key: values.key, title: values.title, program: values.program, deadline: values.deadline, deadlineKind: values["deadline-kind"], sourceUrl: values.source, manuscriptUrl: values["manuscript-url"] });
    if (values.output) {
      const prefix = resolve(values.output);
      const json = `${JSON.stringify(plan, null, 2)}\n`;
      const ics = paperPlanToIcs(plan);
      await mkdir(dirname(prefix), { recursive: true });
      await writeFile(`${prefix}.json`, json, { flag: "wx", mode: 0o600 });
      try { await writeFile(`${prefix}.ics`, ics, { flag: "wx", mode: 0o600 }); }
      catch (error) { await unlink(`${prefix}.json`); throw error; }
      console.log(`Đã tạo ${prefix}.json và ${prefix}.ics (${plan.tasks.length} mốc).`);
      for (const warning of plan.warnings) console.log(`Lưu ý: ${warning}`);
    } else { console.log(JSON.stringify(plan, null, 2)); }
  }
} catch (error) { console.error(error.message); process.exitCode = 1; }
