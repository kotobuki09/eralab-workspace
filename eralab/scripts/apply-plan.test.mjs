import test from "node:test";
import assert from "node:assert/strict";
import { buildPaperPlan } from "./paper-plan.mjs";
import { applyPaperPlan, planMarker } from "./apply-paper-plan.mjs";

const now = new Date("2026-11-30T12:00:00Z");
const plan = () => buildPaperPlan({ key: "test-paper", title: "Bài thử nghiệm", program: "ActantOS", deadline: "2027-03-31T23:59:00+07:00", now });

function server({ isPublic = false, workspaceId = "ws1", archivedAt = null, extraTasks = [] } = {}) {
  const tasks = [...extraTasks];
  const writes = [];
  let loseNextWrite = false;
  const api = {
    async get(path) {
      if (path.startsWith("/project?")) return [{ id: "p1", workspaceId, isPublic, archivedAt }];
      if (path === "/column/p1") return [{ name: "Planned", slug: "in-progress", isFinal: false }];
      if (path.startsWith("/task/tasks/p1?")) return { data: { columns: [{ tasks }], plannedTasks: [], archivedTasks: [] }, pagination: { totalPages: 1 } };
      throw new Error(`Unexpected ${path}`);
    },
    async post(path, body) {
      assert.equal(path, "/task/p1");
      const record = { ...body, id: `task-${tasks.length + 1}` };
      tasks.push(record); writes.push(record);
      if (loseNextWrite) { loseNextWrite = false; throw new Error("Connection lost after accepted write"); }
      return record;
    },
  };
  return { api, tasks, writes, failNext: () => { loseNextWrite = true; } };
}
const target = { workspaceId: "ws1", projectId: "p1", now };

test("imports dates into actual column slug, then preserves all human edits on rerun", async () => {
  const fake = server();
  const first = await applyPaperPlan(plan(), { ...target, api: fake.api });
  assert.equal(first.created.length, 9);
  assert.equal(fake.tasks[0].status, "in-progress");
  assert.equal(fake.tasks[0].startDate, plan().tasks[0].startDate);
  assert.ok(!("userId" in fake.tasks[0]));
  fake.tasks[0].title = "Người dùng đã sửa";
  fake.tasks[0].dueDate = "2027-01-01T10:00:00.000Z";
  const again = await applyPaperPlan(plan(), { ...target, api: fake.api });
  assert.equal(again.created.length, 0);
  assert.equal(again.skipped.length, 9);
  assert.equal(fake.tasks[0].title, "Người dùng đã sửa");
  assert.equal(fake.tasks[0].dueDate, "2027-01-01T10:00:00.000Z");
});

test("recovers an accepted write whose response was lost", async () => {
  const fake = server(); fake.failNext();
  await assert.rejects(applyPaperPlan(plan(), { ...target, api: fake.api }), /Connection lost/);
  const resumed = await applyPaperPlan(plan(), { ...target, api: fake.api });
  assert.equal(resumed.created.length, 8);
  assert.equal(resumed.skipped.length, 1);
  assert.equal(fake.tasks.length, 9);
});

test("rejects wrong workspace, public project and ambiguous existing titles before writes", async () => {
  for (const settings of [{ workspaceId: "other" }, { isPublic: true }, { archivedAt: "2026-11-01T12:00:00Z" }, { extraTasks: [{ id: "manual", title: plan().tasks[6].title, description: "Human task" }] }]) {
    const fake = server(settings);
    await assert.rejects(applyPaperPlan(plan(), { ...target, api: fake.api }));
    assert.equal(fake.writes.length, 0);
  }
});

test("rejects duplicate markers and past milestones before writes", async () => {
  const marker = planMarker("test-paper", "outline");
  const fake = server({ extraTasks: [{ id: "a", description: marker }, { id: "b", description: marker }] });
  await assert.rejects(applyPaperPlan(plan(), { ...target, api: fake.api }), /trùng/);
  assert.equal(fake.writes.length, 0);
  const empty = server();
  await assert.rejects(applyPaperPlan(plan(), { ...target, api: empty.api, now: new Date("2028-01-01") }), /mốc đã qua/);
  assert.equal(empty.writes.length, 0);
});
