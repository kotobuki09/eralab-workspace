import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { bootstrapWorkspace } from "./bootstrap-engine.mjs";
import { COMPLETE_MARKER, describePlan, projectMarker, validateConfig } from "./bootstrap-config.mjs";
import { createApiClient, listAllTasks, validateApiBaseUrl } from "./kaneo-client.mjs";

const clone = (value) => structuredClone(value);
const baseConfig = {
  schemaVersion: 1,
  workspace: { name: "ERA Lab", timezone: "Asia/Ho_Chi_Minh" },
  workflows: { research: { columns: [
    { key: "backlog", name: "Backlog", isFinal: false },
    { key: "planned", name: "Planned", isFinal: false },
    { key: "research", name: "Research", isFinal: false },
    { key: "review", name: "Review", isFinal: false },
    { key: "done", name: "Done", isFinal: true },
  ] } },
  customFields: [{ key: "program", name: "Program", type: "dropdown", required: false, options: ["AIMed", "ScienzaOS"] }],
  projects: [{ key: "aimed", slug: "AIM", name: "AIMed", icon: "HeartPulse", description: "A public ERA Lab program.", visibility: "private", workflow: "research", tasks: [
    { key: "scope", title: "Template: scope", description: "Suggested template.", priority: "no-priority", status: "backlog" },
    { key: "protocol", title: "Template: protocol", description: "Suggested protocol.", priority: "no-priority", status: "research" },
  ] }],
};

function mockKaneo({ pageSize = 100 } = {}) {
  const state = { projects: [], columns: [], fields: [], tasks: [], writes: [], reads: [], failAfter: undefined };
  let counter = 0;
  const id = () => String(++counter);
  function mutated(method, path, body, value) {
    state.writes.push({ method, path, body: clone(body) });
    if (state.failAfter?.({ method, path, body, value })) { state.failAfter = undefined; throw new Error("Simulated lost response after committed write"); }
    return clone(value);
  }
  const api = {
    async get(path) {
      state.reads.push(path);
      const url = new URL(`https://test.invalid${path}`);
      const parts = url.pathname.split("/").filter(Boolean);
      if (url.pathname === "/project") return clone(state.projects);
      if (parts[0] === "project") return clone(state.projects.find((project) => project.id === parts[1]));
      if (parts[0] === "column") return clone(state.columns.filter((column) => column.projectId === parts[1]));
      if (parts[0] === "custom-field") return clone(state.fields.filter((field) => field.projectId === parts[2]));
      if (parts[0] === "task" && parts[1] === "tasks") {
        const all = state.tasks.filter((task) => task.projectId === parts[2]);
        const page = Number(url.searchParams.get("page"));
        const subset = all.slice((page - 1) * pageSize, page * pageSize);
        const columns = state.columns.filter((column) => column.projectId === parts[2]);
        return clone({ data: { columns: columns.map((column) => ({ ...column, tasks: subset.filter((task) => task.status === column.slug) })), plannedTasks: subset.filter((task) => task.status === "planned"), archivedTasks: subset.filter((task) => task.status === "archived") }, pagination: { totalPages: Math.ceil(all.length / pageSize), page } });
      }
      if (parts[0] === "task") return clone(state.tasks.find((task) => task.id === parts[1]));
      throw new Error(`Unhandled GET ${path}`);
    },
    async post(path, body) {
      const parts = path.split("/").filter(Boolean);
      let value;
      if (path === "/project") {
        assert(!state.projects.some((project) => project.slug === body.slug));
        value = { id: id(), ...clone(body), description: null, isPublic: false, archivedAt: null };
        state.projects.push(value);
        for (const [index, [name, slug, isFinal]] of [["To Do", "to-do", false], ["In Progress", "in-progress", false], ["In Review", "in-review", false], ["Done", "done", true]].entries()) state.columns.push({ id: id(), projectId: value.id, name, slug, isFinal, position: index });
      } else if (parts[0] === "column") {
        const baseSlug = body.name.toLowerCase().replaceAll(" ", "-");
        let slug = baseSlug;
        let suffix = 2;
        while (state.columns.some((column) => column.projectId === parts[1] && column.slug === slug)) slug = `${baseSlug}-${suffix++}`;
        value = { id: id(), projectId: parts[1], slug, position: state.columns.filter((column) => column.projectId === parts[1]).length, ...clone(body) };
        state.columns.push(value);
      } else if (path === "/custom-field") {
        value = { id: id(), defaultValue: null, options: null, ...clone(body) };
        state.fields.push(value);
      } else if (parts[0] === "task") {
        value = { id: id(), projectId: parts[1], ...clone(body) };
        state.tasks.push(value);
      } else throw new Error(`Unhandled POST ${path}`);
      return mutated("POST", path, body, value);
    },
    async put(path, body) {
      if (path.startsWith("/column/reorder/")) {
        for (const change of body.columns) state.columns.find((column) => column.id === change.id).position = change.position;
        return mutated("PUT", path, body, { success: true });
      }
      const [kind, itemId] = path.split("/").filter(Boolean);
      const collection = kind === "project" ? state.projects : state.columns;
      const value = collection.find((item) => item.id === itemId);
      assert(value);
      Object.assign(value, clone(body));
      return mutated("PUT", path, body, value);
    },
  };
  return { api, state };
}

test("shipped ERA Lab config validates offline with 9 private projects and 24 undated templates", async () => {
  const config = JSON.parse(await readFile(new URL("../config/workspace.json", import.meta.url), "utf8"));
  const plan = describePlan(config);
  assert.equal(plan.projects.length, 9);
  assert.equal(plan.totalTemplates, 24);
  assert.equal(plan.mode, "offline-dry-run");
});

test("shipped config initializes every workflow and leaves submitted/accepted papers open", async () => {
  const config = JSON.parse(await readFile(new URL("../config/workspace.json", import.meta.url), "utf8"));
  const { api, state } = mockKaneo();
  await bootstrapWorkspace(config, { api, workspaceId: "ws" });
  assert.equal(state.projects.length, 9);
  assert.equal(state.tasks.length, 24);
  const publicationProject = state.projects.find((project) => project.slug === "PUB");
  const columns = state.columns.filter((column) => column.projectId === publicationProject.id);
  assert.equal(columns.length, 9);
  assert.equal(columns.find((column) => column.name === "Submitted").isFinal, false);
  assert.equal(columns.find((column) => column.name === "Accepted").isFinal, false);
  assert.equal(columns.find((column) => column.name === "Published").isFinal, true);
  assert.equal(columns.find((column) => column.name === "Published").slug, "done");
  assert.equal(columns.find((column) => column.name === "Internal review").isFinal, false);
  assert.notEqual(columns.find((column) => column.name === "Internal review").slug, "done");
  assert.deepEqual([...columns].sort((a, b) => a.position - b.position).map((column) => column.name), config.workflows.publications.columns.map((column) => column.name));
  for (const task of state.tasks) assert(state.columns.some((column) => column.projectId === task.projectId && column.slug === task.status && !column.isFinal));
});

test("bootstrap creates native columns, optional fields and undated/unassigned templates; rerun preserves edits", async () => {
  const { api, state } = mockKaneo();
  const report = await bootstrapWorkspace(clone(baseConfig), { api, workspaceId: "ws" });
  assert.equal(report.projectsCompleted, 1);
  assert.equal(state.tasks.length, 2);
  assert.equal(state.tasks[0].status, "to-do");
  assert.equal(state.tasks[1].status, "in-review");
  assert(state.columns.some((column) => column.name === "Done" && column.slug === "done" && column.isFinal));
  assert(state.columns.some((column) => column.name === "Review" && column.slug === "review" && !column.isFinal));
  assert(state.projects[0].description.includes(COMPLETE_MARKER));
  for (const task of state.tasks) for (const key of ["startDate", "dueDate", "userId", "recurrence"]) assert.equal(task[key], undefined);
  state.tasks[0].title = "Human edited scope";
  state.tasks[0].dueDate = "2027-01-20T09:00:00Z";
  state.projects[0].name = "My actual project";
  state.projects[0].slug = "HUMAN";
  const before = clone(state);
  const second = await bootstrapWorkspace(clone(baseConfig), { api, workspaceId: "ws" });
  assert.equal(second.projectsSkipped, 1);
  assert.deepEqual(state.tasks, before.tasks);
  assert.deepEqual(state.projects, before.projects);
  assert.equal(state.writes.length, before.writes.length);
});

for (const phase of ["project", "marker", "column", "field", "task", "complete"]) {
  test(`resumes after committed ${phase} response is lost without duplicates`, async () => {
    const { api, state } = mockKaneo({ pageSize: 1 });
    state.failAfter = ({ method, path, body }) => phase === "project" ? method === "POST" && path === "/project"
      : phase === "marker" ? method === "PUT" && path.startsWith("/project/") && !body.description.includes(COMPLETE_MARKER)
      : phase === "column" ? method === "PUT" && path.startsWith("/column/")
      : phase === "field" ? path === "/custom-field"
      : phase === "task" ? method === "POST" && path.startsWith("/task/")
      : method === "PUT" && path.startsWith("/project/") && body.description.includes(COMPLETE_MARKER);
    await assert.rejects(bootstrapWorkspace(clone(baseConfig), { api, workspaceId: "ws" }), /lost response/);
    await bootstrapWorkspace(clone(baseConfig), { api, workspaceId: "ws" });
    assert.equal(state.projects.length, 1);
    assert.equal(state.columns.length, 5);
    assert.equal(state.fields.length, 1);
    assert.equal(state.tasks.length, 2);
    assert(state.projects[0].description.includes(COMPLETE_MARKER));
  });
}

test("rejects an unrelated slug collision before making any writes", async () => {
  const { api, state } = mockKaneo();
  state.projects.push({ id: "mine", workspaceId: "ws", slug: "AIM", name: "Human project", description: "Keep this." });
  await assert.rejects(bootstrapWorkspace(clone(baseConfig), { api, workspaceId: "ws" }), /ownership marker/);
  assert.equal(state.writes.length, 0);
});

test("renamed owned project plus a new conflicting seed slug stops the entire preflight", async () => {
  const { api, state } = mockKaneo();
  await bootstrapWorkspace(clone(baseConfig), { api, workspaceId: "ws" });
  state.projects[0].slug = "RENAMED";
  state.projects.push({ id: "human", workspaceId: "ws", name: "Other work", slug: "AIM", description: "User content." });
  const writes = state.writes.length;
  await assert.rejects(bootstrapWorkspace(clone(baseConfig), { api, workspaceId: "ws" }), /ambiguous/);
  assert.equal(state.writes.length, writes);
});

test("does not claim a pending project if humans added work before it was marked", async () => {
  const { api, state } = mockKaneo();
  state.failAfter = ({ path }) => path === "/project";
  await assert.rejects(bootstrapWorkspace(clone(baseConfig), { api, workspaceId: "ws" }));
  state.tasks.push({ id: "human", projectId: state.projects[0].id, title: "Real work", status: "to-do" });
  const writes = state.writes.length;
  await assert.rejects(bootstrapWorkspace(clone(baseConfig), { api, workspaceId: "ws" }), /contains changes/);
  assert.equal(state.writes.length, writes);
});

test("incomplete setup checks all paginated tasks and rejects unmarked human work", async () => {
  const { api, state } = mockKaneo({ pageSize: 1 });
  state.failAfter = ({ path, method }) => method === "POST" && path.startsWith("/task/");
  await assert.rejects(bootstrapWorkspace(clone(baseConfig), { api, workspaceId: "ws" }));
  state.tasks.push({ id: "human", projectId: state.projects[0].id, title: "Real work on second page", description: "Owned by a person", status: "to-do" });
  const writes = state.writes.length;
  await assert.rejects(bootstrapWorkspace(clone(baseConfig), { api, workspaceId: "ws" }), /unrecognized/);
  assert.equal(state.writes.length, writes);
  assert(state.reads.some((path) => path.includes("page=2")));
});

test("incomplete setup refuses a changed manifest and preserves edited template tasks", async () => {
  const { api, state } = mockKaneo();
  state.failAfter = ({ path, method }) => method === "POST" && path.startsWith("/task/");
  await assert.rejects(bootstrapWorkspace(clone(baseConfig), { api, workspaceId: "ws" }));
  const changed = clone(baseConfig);
  changed.projects[0].tasks[0].title = "Changed config";
  await assert.rejects(bootstrapWorkspace(changed, { api, workspaceId: "ws" }), /different config/);
  state.tasks[0].title = "Human improvement";
  await bootstrapWorkspace(clone(baseConfig), { api, workspaceId: "ws" });
  assert.equal(state.tasks[0].title, "Human improvement");
});

test("task enumeration includes virtual buckets, all pages and deferred descriptions", async () => {
  const seen = [];
  const api = { async get(path) {
    seen.push(path);
    if (path.startsWith("/task/deferred")) return { id: "deferred", description: "Full marker" };
    if (path.includes("page=1")) return { data: { columns: [{ tasks: [{ id: "one" }] }], plannedTasks: [{ id: "planned" }], archivedTasks: [] }, pagination: { totalPages: 2 } };
    return { data: { columns: [{ tasks: [{ id: "deferred", descriptionDeferred: true }] }], archivedTasks: [{ id: "archived" }], plannedTasks: [] }, pagination: { totalPages: 2 } };
  } };
  const tasks = await listAllTasks(api, "project");
  assert.deepEqual(tasks.map((task) => task.id), ["one", "planned", "deferred", "archived"]);
  assert.equal(tasks[2].description, "Full marker");
  assert.equal(seen.length, 3);
});

test("validator rejects assigned, dated and recurring seed tasks", () => {
  for (const [key, value] of [["assignee", "someone"], ["startDate", "2027-01-01"], ["dueDate", "2027-02-01"], ["recurrence", { frequency: "weekly" }]]) {
    const config = clone(baseConfig);
    config.projects[0].tasks[0][key] = value;
    assert.throws(() => validateConfig(config), /undated, unassigned/);
  }
  assert(projectMarker(baseConfig.projects[0]).includes("aimed"));
});

test("client permits HTTPS/loopback only and refuses credential-bearing URLs", async () => {
  for (const value of ["http://example.com/api", "https://user:secret@example.com/api", "https://example.com/api?token=secret", "https://example.com/", "file:///api"]) assert.throws(() => validateApiBaseUrl(value));
  assert.equal(validateApiBaseUrl("http://127.0.0.1:5173/api/"), "http://127.0.0.1:5173/api");
  assert.equal(validateApiBaseUrl("http://[::1]:5173/api"), "http://[::1]:5173/api");
  const calls = [];
  const api = createApiClient({ baseUrl: "https://example.com/api", apiKey: "never-print-me", fetchImpl: async (url, options) => { calls.push({ url, options }); return new Response("", { status: 302, headers: { location: "https://attacker.invalid" } }); } });
  await assert.rejects(api.get("/project"), /redirect/);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].options.redirect, "manual");
  await assert.rejects(api.get("/../../secret"), /inside/);
});

test("client respects bounded rate-limit retries and never prints response secrets", async () => {
  let calls = 0;
  const sleeps = [];
  const api = createApiClient({ baseUrl: "https://example.com/api", apiKey: "never-print-me", sleep: async (ms) => sleeps.push(ms), fetchImpl: async () => ++calls === 1 ? new Response("", { status: 429, headers: { "Retry-After": "60" } }) : Response.json({ ok: true }) });
  assert.deepEqual(await api.post("/task/project", { title: "Template" }), { ok: true });
  assert.deepEqual(sleeps, [60_000]);
  const failing = createApiClient({ baseUrl: "https://example.com/api", apiKey: "never-print-me", fetchImpl: async () => new Response("sensitive server details", { status: 403 }) });
  await assert.rejects(failing.get("/project"), (error) => !/sensitive server|never-print/.test(error.message) && /HTTP 403/.test(error.message));
});
