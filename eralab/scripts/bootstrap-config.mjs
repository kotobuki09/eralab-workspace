import { createHash } from "node:crypto";

const priorities = new Set(["no-priority", "low", "medium", "high", "urgent"]);
const fieldTypes = new Set(["text", "number", "date", "dropdown", "boolean", "multiselect"]);
function assert(condition, message) { if (!condition) throw new Error(`Invalid ERA Lab config: ${message}`); }
function text(value) { return typeof value === "string" && value.trim().length > 0; }
function unique(items, key, scope) {
  const values = items.map((item) => String(item[key]).toLowerCase());
  assert(new Set(values).size === values.length, `${scope} has duplicate ${key} values.`);
}

export function fieldsFor(config, project) { return [...(config.customFields ?? []), ...(project.customFields ?? [])]; }

export function validateConfig(config) {
  assert(config?.schemaVersion === 1, "schemaVersion must be 1.");
  assert(text(config.workspace?.name) && config.workspace?.timezone === "Asia/Ho_Chi_Minh", "workspace must have a name and Asia/Ho_Chi_Minh timezone.");
  assert(Array.isArray(config.projects) && config.projects.length > 0, "projects must be a nonempty array.");
  assert(config.workflows && typeof config.workflows === "object", "workflows are required.");
  assert(!config.members?.length && !config.schedules?.length, "bootstrap does not create accounts or schedules.");
  unique(config.projects, "key", "projects");
  unique(config.projects, "slug", "projects");
  for (const project of config.projects) {
    assert(/^[a-z][a-z0-9-]*$/.test(project.key), "project key must be lowercase letters/digits/hyphens.");
    assert(/^[A-Z][A-Z0-9]{1,11}$/.test(project.slug), `${project.key}: use a short uppercase project slug.`);
    assert(text(project.name) && text(project.icon) && text(project.description), `${project.key}: name, icon and description are required.`);
    assert(project.visibility === "private", `${project.key}: visibility must be private.`);
    const workflow = config.workflows[project.workflow];
    assert(Array.isArray(workflow?.columns) && workflow.columns.length >= 4, `${project.key}: workflow needs at least four columns.`);
    unique(workflow.columns, "key", `${project.workflow} columns`);
    unique(workflow.columns, "name", `${project.workflow} columns`);
    for (const column of workflow.columns) {
      assert(/^[a-z][a-z0-9-]*$/.test(column.key) && text(column.name) && typeof column.isFinal === "boolean", `${project.key}: invalid column.`);
      assert(column.color === undefined || /^#[0-9a-f]{6}$/i.test(column.color), `${project.key}: invalid column color.`);
    }
    assert(workflow.columns.filter((column) => column.isFinal).length === 1, `${project.key}: workflow requires exactly one final column for Kaneo's done-status progress rollup.`);
    const fields = fieldsFor(config, project);
    unique(fields, "key", `${project.key} fields`);
    unique(fields, "name", `${project.key} fields`);
    for (const field of fields) {
      assert(text(field.key) && text(field.name) && fieldTypes.has(field.type) && field.required === false && field.defaultValue === undefined, `${project.key}: fields must be valid, optional and without guessed defaults.`);
      if (["dropdown", "multiselect"].includes(field.type)) {
        assert(Array.isArray(field.options) && field.options.length > 0 && field.options.every(text) && new Set(field.options).size === field.options.length, `${project.key}: choice fields require unique options.`);
      }
    }
    assert(Array.isArray(project.tasks), `${project.key}: tasks must be an array.`);
    unique(project.tasks, "key", `${project.key} tasks`);
    unique(project.tasks, "title", `${project.key} tasks`);
    for (const task of project.tasks) {
      assert(/^[a-z][a-z0-9-]*$/.test(task.key) && text(task.title) && text(task.description), `${project.key}: invalid task template.`);
      assert(priorities.has(task.priority), `${project.key}/${task.key}: invalid priority.`);
      assert(workflow.columns.some((column) => column.key === task.status && !column.isFinal), `${project.key}/${task.key}: template must start in an open workflow column.`);
      assert(["assignee", "userId", "startDate", "dueDate", "recurrence"].every((key) => task[key] == null), `${project.key}/${task.key}: templates must be undated, unassigned and nonrecurring.`);
      assert(task.labels === undefined || (Array.isArray(task.labels) && task.labels.every(text)), `${project.key}/${task.key}: invalid label metadata.`);
    }
  }
  return config;
}

function canonical(value) {
  if (Array.isArray(value)) return value.map(canonical);
  if (value && typeof value === "object") return Object.fromEntries(Object.keys(value).sort().map((key) => [key, canonical(value[key])]));
  return value;
}
export function projectHash(config, project) {
  return createHash("sha256").update(JSON.stringify(canonical({ project, workflow: config.workflows[project.workflow], fields: fieldsFor(config, project) }))).digest("hex").slice(0, 16);
}
export function projectMarker(project) { return `[ERALAB BOOTSTRAP v1 project=${project.key}]`; }
export function taskMarker(project, task) { return `[ERALAB TEMPLATE v1 project=${project.key} task=${task.key}]`; }
export const COMPLETE_MARKER = "[ERALAB BOOTSTRAP complete]";
export function pendingName(config, project) { return `${project.name} [ERA setup:${project.key}:${projectHash(config, project)}]`; }
export function manifestMarker(config, project) { return `[ERALAB MANIFEST ${projectHash(config, project)}]`; }

export function describePlan(config) {
  validateConfig(config);
  return {
    mode: "offline-dry-run",
    workspace: config.workspace.name,
    timezone: config.workspace.timezone,
    projects: config.projects.map((project) => ({ key: project.key, slug: project.slug, name: project.name, workflow: project.workflow, columns: config.workflows[project.workflow].columns.length, optionalFields: fieldsFor(config, project).length, templates: project.tasks.length })),
    totalTemplates: config.projects.reduce((sum, project) => sum + project.tasks.length, 0),
    note: "Offline validation only; existing server state has not been inspected. No accounts, invitations, real deadlines or assignments are created. Labels remain description metadata.",
  };
}
