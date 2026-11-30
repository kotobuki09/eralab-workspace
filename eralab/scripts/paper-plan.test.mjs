import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, writeFile, access, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";
import { buildPaperPlan, parseDeadline, paperPlanToIcs, validatePaperPlan } from "./paper-plan.mjs";

const options = { key: "actantos-c1", title: "Đánh giá cơ chế chấp thuận", program: "ActantOS", deadline: "2027-03-31T23:59:00+07:00", now: new Date("2026-11-30T12:00:00Z") };

test("creates nine unassigned dated milestones with a separate internal deadline", () => {
  const plan = buildPaperPlan(options);
  assert.equal(plan.tasks.length, 9);
  assert.equal(plan.tasks[0].startDate, "2027-02-17T02:00:00.000Z");
  assert.equal(plan.tasks[0].dueDate, "2027-02-17T10:00:00.000Z");
  assert.equal(plan.tasks.at(-1).kind, "internal_deadline");
  assert.equal(plan.tasks.at(-1).dueDate, "2027-03-31T16:59:00.000Z");
  assert.ok(plan.tasks.every(task => !task.userId && !task.assigneeId));
  assert.equal(validatePaperPlan(plan), plan);
});

test("preserves AoE deadline instant and computes work dates in Vietnam", () => {
  const plan = buildPaperPlan({ ...options, deadline: "2027-03-31T23:59:00-12:00", deadlineKind: "venue", sourceUrl: "https://example.org/official-call" });
  assert.equal(plan.tasks.at(-1).dueDate, "2027-04-01T11:59:00.000Z");
  assert.equal(plan.tasks[0].startDate, "2027-02-18T02:00:00.000Z");
  assert.equal(plan.deadline.value, "2027-03-31T23:59:00-12:00");
});

test("rejects missing offsets, impossible dates, missing venue sources and credentials", () => {
  for (const deadline of ["2027-03-31", "2027-03-31T23:59:00", "2027-02-29T09:00:00Z", "2027-13-01T09:00:00Z", "2027-03-31T24:00:00Z", "2027-03-31T09:00:00+15:00"]) assert.throws(() => parseDeadline(deadline));
  assert.doesNotThrow(() => parseDeadline("2028-02-29T09:00:00Z"));
  assert.throws(() => buildPaperPlan({ ...options, deadlineKind: "venue" }), /--source/);
  assert.throws(() => buildPaperPlan({ ...options, sourceUrl: "https://secret:token@example.org" }), /HTTPS/);
});

test("past milestones are flagged without silently changing the deadline", () => {
  const plan = buildPaperPlan({ ...options, now: new Date("2027-03-30T12:00:00Z") });
  assert.match(plan.warnings[0], /quá khứ/);
  assert.equal(plan.deadline.value, options.deadline);
});

test("ICS has stable UIDs, exact UTC timestamps, escaped content and UTF-8 byte folding", () => {
  const plan = buildPaperPlan({ ...options, title: "Nghiên cứu, bằng chứng; " + "thử nghiệm ".repeat(12) });
  const first = paperPlanToIcs(plan);
  const second = paperPlanToIcs({ ...plan, createdAt: "2026-12-01T00:00:00Z" });
  assert.deepEqual(first.match(/UID:.+/g), second.match(/UID:.+/g));
  assert.equal((first.match(/BEGIN:VEVENT/g) || []).length, 9);
  assert.ok(first.includes("DTEND:20270331T165900Z"));
  assert.ok(first.replace(/\r\n /g, "").includes("Nghiên cứu\\, bằng chứng\\;"));
  assert.ok(first.split("\r\n").every(line => Buffer.byteLength(line, "utf8") <= 75));
  assert.ok(!first.includes("ATTENDEE:"));
});

test("import validation rejects duplicate task keys, invalid ranges and assignments", () => {
  let plan = buildPaperPlan(options);
  plan.tasks[1].key = plan.tasks[0].key;
  assert.throws(() => validatePaperPlan(plan), /lặp/);
  plan = buildPaperPlan(options);
  plan.tasks[0].startDate = plan.tasks[0].dueDate;
  assert.throws(() => validatePaperPlan(plan), /Khoảng/);
  plan = buildPaperPlan(options);
  plan.tasks[0].userId = "someone";
  assert.throws(() => validatePaperPlan(plan), /gán/);
});

test("deadline event and metadata must remain consistent when editing a plan", () => {
  let plan = buildPaperPlan(options);
  plan.tasks.pop();
  assert.throws(() => validatePaperPlan(plan), /đúng một/);
  plan = buildPaperPlan(options);
  plan.tasks.at(-1).startDate = "2027-03-30T16:29:00.000Z";
  plan.tasks.at(-1).dueDate = "2027-03-30T16:59:00.000Z";
  assert.throws(() => validatePaperPlan(plan), /metadata/);
  plan = buildPaperPlan(options);
  plan.tasks[0].kind = "invented";
  assert.throws(() => validatePaperPlan(plan), /Loại/);
  plan = buildPaperPlan(options);
  delete plan.createdAt;
  assert.throws(() => validatePaperPlan(plan), /createdAt/);
});

test("local ICS has no invitation method and supports year boundary work dates", () => {
  const plan = buildPaperPlan({ ...options, deadline: "2000-01-01T23:59:00+07:00" });
  const ics = paperPlanToIcs(plan);
  assert.ok(ics.includes("DTSTART:19991120T020000Z"));
  assert.ok(!ics.includes("METHOD:"));
});

test("CLI preserves an existing ICS and cleans up only its newly created JSON", async () => {
  const dir = await mkdtemp(join(tmpdir(), "eralab-plan-output-"));
  const prefix = join(dir, "existing-plan");
  await writeFile(`${prefix}.ics`, "existing user calendar");
  try {
    assert.throws(() => execFileSync(process.execPath, [
      fileURLToPath(new URL("./plan-paper.mjs", import.meta.url)),
      "--key", options.key, "--title", options.title, "--program", options.program,
      "--deadline", options.deadline, "--output", prefix,
    ], { stdio: "pipe" }));
    assert.equal(await readFile(`${prefix}.ics`, "utf8"), "existing user calendar");
    await assert.rejects(access(`${prefix}.json`));
  } finally { await rm(dir, { recursive: true, force: true }); }
});
