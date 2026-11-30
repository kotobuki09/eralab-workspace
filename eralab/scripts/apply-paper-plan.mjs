import { createApiClient, listAllTasks } from "./kaneo-client.mjs";
import { validatePaperPlan } from "./paper-plan.mjs";

export const planMarker = (planKey, taskKey) => `[ERA-LAB-PLAN ${planKey}/${taskKey}]`;

export async function applyPaperPlan(plan, { api, workspaceId, projectId, columnName = "Planned", allowPast = false, now = new Date() }) {
  validatePaperPlan(plan);
  if (!workspaceId || !projectId) throw new Error("Cần workspace ID và project ID đích.");
  if (!allowPast && plan.tasks.some(task => Date.parse(task.dueDate) < new Date(now).getTime())) throw new Error("Kế hoạch có mốc đã qua. Chỉnh lịch hoặc dùng --allow-past nếu cố ý nhập lịch cũ.");
  const projects = await api.get(`/project?workspaceId=${encodeURIComponent(workspaceId)}&includeArchived=true`);
  if (!Array.isArray(projects)) throw new Error("Kaneo trả về danh sách project không hợp lệ.");
  const project = projects.find(item => item.id === projectId);
  if (!project || project.workspaceId !== workspaceId || project.isPublic !== false || project.archivedAt != null) throw new Error("Project đích phải thuộc workspace đã chọn, đang hoạt động và không công khai.");
  const columns = await api.get(`/column/${encodeURIComponent(projectId)}`);
  if (!Array.isArray(columns)) throw new Error("Kaneo trả về danh sách cột không hợp lệ.");
  const matches = columns.filter(column => column.name === columnName);
  if (matches.length !== 1 || matches[0].isFinal || typeof matches[0].slug !== "string") throw new Error("Cần đúng một cột chưa hoàn thành có tên đã chọn. Kiểm tra --column (mặc định Planned).");
  const status = matches[0].slug;
  const current = await listAllTasks(api, projectId);
  const pending = [];
  const skipped = [];
  for (const task of plan.tasks) {
    const marker = planMarker(plan.key, task.key);
    const found = current.filter(item => (item.description || "").split(/\r?\n/).includes(marker));
    if (found.length > 1) throw new Error(`Marker bị trùng cho ${task.key}; kiểm tra các task trước khi tiếp tục.`);
    if (found.length === 1) { skipped.push({ key: task.key, id: found[0].id }); continue; }
    if (current.some(item => item.title === task.title)) throw new Error(`Có task cùng tên nhưng không có marker: ${task.key}. Không tự gộp hoặc ghi đè.`);
    pending.push(task);
  }
  const created = [];
  // Run a single import per target project; the CLI holds a same-host lock.
  for (const task of pending) {
    const result = await api.post(`/task/${encodeURIComponent(projectId)}`, {
      title: task.title,
      description: `${task.description}\n\n${planMarker(plan.key, task.key)}\nGiữ dòng marker để tránh tạo trùng khi chạy lại.`,
      status, priority: task.priority, startDate: task.startDate, dueDate: task.dueDate,
    });
    if (typeof result?.id !== "string") throw new Error("Kaneo chưa trả task ID; lần ghi có thể đã thành công. Chạy lại để kiểm tra marker.");
    created.push({ key: task.key, id: result.id });
  }
  return { planKey: plan.key, projectId, created, skipped };
}

export function apiFromEnvironment(env = process.env) {
  if (!env.KANEO_WORKSPACE_ID?.trim()) throw new Error("Cần KANEO_WORKSPACE_ID của workspace đích.");
  return createApiClient({ baseUrl: env.KANEO_API_URL, apiKey: env.KANEO_API_KEY });
}
