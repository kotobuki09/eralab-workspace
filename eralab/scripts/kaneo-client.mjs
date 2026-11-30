import { setTimeout as delay } from "node:timers/promises";

export function validateApiBaseUrl(value) {
  let url;
  try { url = new URL(value); } catch { throw new Error("KANEO_API_URL must be an absolute URL ending in /api."); }
  const loopback = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  if (url.protocol !== "https:" && !(url.protocol === "http:" && loopback)) {
    throw new Error("Use HTTPS for Kaneo, or HTTP on localhost/127.0.0.1/[::1] only.");
  }
  if (url.username || url.password || url.search || url.hash || url.pathname.replace(/\/$/, "") !== "/api") {
    throw new Error("KANEO_API_URL must end in /api, with no credentials, query, or fragment.");
  }
  return `${url.origin}/api`;
}

// Do not retry ambiguous writes. A later command run resolves their visible markers.
export function createApiClient({ baseUrl, apiKey, fetchImpl = fetch, sleep = delay }) {
  const base = validateApiBaseUrl(baseUrl);
  if (typeof apiKey !== "string" || !apiKey.trim() || /[\r\n]/.test(apiKey)) {
    throw new Error("Set KANEO_API_KEY to an existing Kaneo API key.");
  }
  async function request(method, path, body) {
    if (typeof path !== "string" || !path.startsWith("/") || path.startsWith("//") || /[\r\n\\#]/.test(path)) {
      throw new Error("Invalid Kaneo API path.");
    }
    const url = new URL(`${base}${path}`);
    if (url.origin !== new URL(base).origin || !url.pathname.startsWith("/api/")) {
      throw new Error("Kaneo requests must remain inside the configured API.");
    }
    for (let attempt = 0; attempt < 3; attempt += 1) {
      let response;
      try {
        response = await fetchImpl(url, {
          method,
          headers: { "X-API-Key": apiKey, Accept: "application/json", ...(body === undefined ? {} : { "Content-Type": "application/json" }) },
          ...(body === undefined ? {} : { body: JSON.stringify(body) }),
          redirect: "manual",
          signal: AbortSignal.timeout(30_000),
        });
      } catch {
        throw new Error(`Kaneo ${method} request failed or timed out. Its write outcome may be unknown; rerun to resume safely.`);
      }
      if (response.status >= 300 && response.status < 400) {
        throw new Error("Kaneo returned a redirect. Use the exact API URL; credentials were not forwarded.");
      }
      if (response.status === 429 && attempt < 2) {
        const header = response.headers.get("retry-after");
        const seconds = header && /^\d+$/.test(header) ? Number(header) : header ? Math.ceil((Date.parse(header) - Date.now()) / 1000) : 60;
        if (!Number.isFinite(seconds) || seconds > 60 || seconds < 0) {
          throw new Error("Kaneo rate limit reached. Wait for the server's retry window, then rerun.");
        }
        await response.arrayBuffer();
        await sleep(Math.max(1, seconds) * 1000);
        continue;
      }
      if (!response.ok) {
        throw new Error(`Kaneo ${method} request returned HTTP ${response.status}. Check permissions/configuration and rerun; server response omitted to protect secrets.`);
      }
      if (response.status === 204) return null;
      try { return await response.json(); } catch { throw new Error("Kaneo returned invalid JSON. Check the API endpoint."); }
    }
    throw new Error("Kaneo rate limit persists. Wait and rerun.");
  }
  return {
    get: (path) => request("GET", path),
    post: (path, body) => request("POST", path, body),
    put: (path, body) => request("PUT", path, body),
  };
}

export async function listAllTasks(api, projectId) {
  const tasks = new Map();
  let pages = 1;
  for (let page = 1; page <= pages; page += 1) {
    const result = await api.get(`/task/tasks/${encodeURIComponent(projectId)}?page=${page}&limit=100&sortBy=createdAt&sortOrder=asc`);
    if (!result?.data || !Array.isArray(result.data.columns) || !Number.isInteger(result.pagination?.totalPages) || result.pagination.totalPages < 0 || result.pagination.totalPages > 100_000) {
      throw new Error("Unexpected Kaneo board pagination response.");
    }
    pages = Math.max(1, result.pagination.totalPages);
    const current = [
      ...result.data.columns.flatMap((column) => column.tasks ?? []),
      ...(result.data.plannedTasks ?? []),
      ...(result.data.archivedTasks ?? []),
    ];
    for (let task of current) {
      if (typeof task.id !== "string") throw new Error("Unexpected Kaneo task response.");
      if (task.descriptionDeferred) task = await api.get(`/task/${encodeURIComponent(task.id)}?view=detail`);
      tasks.set(task.id, task);
    }
  }
  return [...tasks.values()];
}
