import { COMPLETE_MARKER, fieldsFor, manifestMarker, pendingName, projectMarker, taskMarker, validateConfig } from "./bootstrap-config.mjs";
import { listAllTasks } from "./kaneo-client.mjs";

const DEFAULT_COLUMNS = [
  { name: "To Do", slug: "to-do", isFinal: false },
  { name: "In Progress", slug: "in-progress", isFinal: false },
  { name: "In Review", slug: "in-review", isFinal: false },
  { name: "Done", slug: "done", isFinal: true },
];
const hasLine = (value, line) => typeof value === "string" && value.split(/\r?\n/).includes(line);
const encoded = encodeURIComponent;
function fail(project, message) { throw new Error(`${project.slug}: ${message} No existing work was overwritten.`); }
function requireArray(value, what) { if (!Array.isArray(value)) throw new Error(`Unexpected Kaneo ${what} response.`); return value; }
function sameOptions(a, b) {
  if (typeof a === "string") { try { a = JSON.parse(a); } catch { return false; } }
  return JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
}

function checkOwnership(live, config, project) {
  if (live.name === pendingName(config, project) && !live.description) return "unmarked";
  if (!hasLine(live.description, projectMarker(project))) fail(project, "project slug already belongs to a project without this bootstrap's ownership marker.");
  if (hasLine(live.description, COMPLETE_MARKER)) return "complete";
  if (live.slug !== project.slug) fail(project, "incomplete setup project key was changed. Review it before resuming.");
  if (!hasLine(live.description, manifestMarker(config, project))) fail(project, "incomplete setup uses a different config. Restore its original config before resuming.");
  if (live.isPublic) fail(project, "incomplete bootstrap project was made public. Review it before resuming.");
  return "preparing";
}

function projectUpdate(live, description, name = live.name) {
  return { name, icon: live.icon ?? "FolderKanban", slug: live.slug, description, isPublic: false, ...(live.includeSubtasks === undefined ? {} : { includeSubtasks: live.includeSubtasks }) };
}

async function initializeProject(api, workspaceId, config, project, live) {
  if (!live) {
    live = await api.post("/project", { workspaceId, name: pendingName(config, project), slug: project.slug, icon: project.icon });
  }
  if (typeof live?.id !== "string" || live.workspaceId !== workspaceId) throw new Error("Unexpected Kaneo project ownership response.");
  if (checkOwnership(live, config, project) !== "unmarked") return live;
  const columns = requireArray(await api.get(`/column/${encoded(live.id)}`), "columns");
  const fields = requireArray(await api.get(`/custom-field/project/${encoded(live.id)}`), "custom fields");
  const tasks = await listAllTasks(api, live.id);
  const untouched = !live.isPublic && !live.archivedAt && tasks.length === 0 && fields.length === 0 && columns.length === 4 && DEFAULT_COLUMNS.every((initial) => columns.some((column) => column.slug === initial.slug && column.name === initial.name && column.isFinal === initial.isFinal));
  if (!untouched) fail(project, "reserved setup project contains changes; cannot safely claim it.");
  const description = `${project.description}\n\n${projectMarker(project)}\n${manifestMarker(config, project)}\nSetup state: preparing. Keep these lines until setup completes; completed projects are never rewritten by bootstrap.`;
  return api.put(`/project/${encoded(live.id)}`, projectUpdate(live, description, project.name));
}

async function ensureColumns(api, config, project, live, existing) {
  const configured = config.workflows[project.workflow].columns;
  const statusMap = new Map();
  const ordered = [];
  let openIndex = 0;
  for (const wanted of configured) {
    let column;
    // Kaneo v2.50.0 project rollups count the literal status "done". Keep
    // that stable slug for the final column even when its name is Published.
    const initial = wanted.isFinal ? DEFAULT_COLUMNS[3] : openIndex++ < 3 ? DEFAULT_COLUMNS[openIndex - 1] : undefined;
    if (initial) {
      column = existing.find((candidate) => candidate.slug === initial.slug);
      if (!column) fail(project, "a default setup column is missing.");
      if (column.name === wanted.name) {
        if (column.isFinal !== wanted.isFinal) fail(project, "an existing column's completion setting differs from the setup plan.");
      } else {
        if (column.name !== initial.name || column.isFinal !== initial.isFinal) fail(project, "a setup column was edited. Resolve it manually before resuming.");
        const localIndex = existing.findIndex((item) => item.id === column.id);
        column = await api.put(`/column/${encoded(column.id)}`, { name: wanted.name, color: wanted.color, isFinal: wanted.isFinal });
        existing[localIndex] = column;
      }
    } else {
      const matches = existing.filter((candidate) => candidate.name === wanted.name);
      if (matches.length > 1) fail(project, "duplicate workflow column names prevent safe resumption.");
      column = matches[0];
      if (column && column.isFinal !== wanted.isFinal) fail(project, "an existing workflow column has a different completion setting.");
      if (!column) {
        column = await api.post(`/column/${encoded(live.id)}`, { name: wanted.name, color: wanted.color, isFinal: wanted.isFinal });
        existing.push(column);
      }
    }
    statusMap.set(wanted.key, column.slug);
    ordered.push(column);
  }
  if (ordered.some((column, index) => column.position !== index)) {
    await api.put(`/column/reorder/${encoded(live.id)}`, { columns: ordered.map((column, position) => ({ id: column.id, position })) });
  }
  return statusMap;
}

async function ensureFields(api, config, project, live, existing) {
  for (const wanted of fieldsFor(config, project)) {
    const matches = existing.filter((field) => field.name === wanted.name);
    if (matches.length > 1) fail(project, "duplicate custom field names prevent safe resumption.");
    const field = matches[0];
    if (field) {
      if (field.type !== wanted.type || field.required || field.defaultValue != null || !sameOptions(field.options, wanted.options)) fail(project, "a custom field differs from the setup plan.");
    } else {
      existing.push(await api.post("/custom-field", { projectId: live.id, name: wanted.name, type: wanted.type, required: false, ...(wanted.options ? { options: wanted.options } : {}) }));
    }
  }
}

function existingTemplates(project, tasks) {
  const found = new Map();
  for (const task of tasks) {
    const matches = project.tasks.filter((template) => hasLine(task.description, taskMarker(project, template)));
    if (matches.length !== 1) fail(project, "incomplete setup contains an unrecognized or ambiguously marked task. Preserve that work and review the setup manually.");
    if (found.has(matches[0].key)) fail(project, "duplicate template markers found; review the duplicates manually.");
    found.set(matches[0].key, task);
  }
  return found;
}

export async function bootstrapWorkspace(config, { api, workspaceId, onProgress = () => {} }) {
  validateConfig(config);
  if (typeof workspaceId !== "string" || !workspaceId.trim()) throw new Error("Set KANEO_WORKSPACE_ID to a workspace you already created in Kaneo.");
  const projects = requireArray(await api.get(`/project?workspaceId=${encoded(workspaceId)}&includeArchived=true`), "project list");
  const known = new Map();
  // Check every collision before creating any project in the batch.
  for (const project of config.projects) {
    // Completed project identity survives a human changing its visible name/key.
    const matches = projects.filter((item) => item.slug?.toLowerCase() === project.slug.toLowerCase() || hasLine(item.description, projectMarker(project)));
    if (matches.length > 1) fail(project, "ambiguous project slug or duplicated ownership marker.");
    if (matches.length === 1) {
      const live = await api.get(`/project/${encoded(matches[0].id)}`);
      if (live.workspaceId !== workspaceId) fail(project, "project does not belong to the requested workspace.");
      checkOwnership(live, config, project);
      if (live.archivedAt && !hasLine(live.description, COMPLETE_MARKER)) fail(project, "incomplete setup project is archived.");
      known.set(project.key, live);
    }
  }
  const report = { projectsCreated: 0, projectsCompleted: 0, projectsSkipped: 0, templatesCreated: 0, templatesPreserved: 0 };
  for (const project of config.projects) {
    let live = known.get(project.key);
    if (live && checkOwnership(live, config, project) === "complete") {
      report.projectsSkipped += 1;
      onProgress(`${project.slug}: completed setup found; preserved all existing work.`);
      continue;
    }
    const wasNew = !live;
    live = await initializeProject(api, workspaceId, config, project, live);
    if (wasNew) report.projectsCreated += 1;
    const tasks = await listAllTasks(api, live.id);
    const templates = existingTemplates(project, tasks);
    const columns = requireArray(await api.get(`/column/${encoded(live.id)}`), "columns");
    const fields = requireArray(await api.get(`/custom-field/project/${encoded(live.id)}`), "custom fields");
    const expectedColumns = config.workflows[project.workflow].columns;
    if (columns.some((column) => !DEFAULT_COLUMNS.some((initial) => column.slug === initial.slug) && !expectedColumns.filter((wanted) => !wanted.isFinal).slice(3).some((wanted) => wanted.name === column.name))) fail(project, "incomplete setup contains an unrecognized workflow column.");
    if (fields.some((field) => !fieldsFor(config, project).some((wanted) => wanted.name === field.name))) fail(project, "incomplete setup contains an unrecognized custom field.");
    const statusMap = await ensureColumns(api, config, project, live, columns);
    await ensureFields(api, config, project, live, fields);
    for (const task of project.tasks) {
      if (templates.has(task.key)) { report.templatesPreserved += 1; continue; }
      const metadata = [taskMarker(project, task), task.template ? `Repository template: ${task.template}` : "", task.labels?.length ? `Label metadata: ${task.labels.join(", ")}` : ""].filter(Boolean).join("\n");
      await api.post(`/task/${encoded(live.id)}`, { title: task.title, description: `${task.description}\n\n${metadata}`, priority: task.priority, status: statusMap.get(task.status) });
      report.templatesCreated += 1;
    }
    // Re-read instead of replacing a user's changed name/description with the seed.
    const latest = await api.get(`/project/${encoded(live.id)}`);
    if (checkOwnership(latest, config, project) !== "preparing") fail(project, "setup ownership changed during the run.");
    await api.put(`/project/${encoded(live.id)}`, projectUpdate(latest, `${latest.description}\n${COMPLETE_MARKER}`));
    report.projectsCompleted += 1;
    onProgress(`${project.slug}: setup complete; ${project.tasks.length} undated, unassigned templates.`);
  }
  return report;
}
