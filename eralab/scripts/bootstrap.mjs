#!/usr/bin/env node
import { readFile, open, unlink } from "node:fs/promises";
import { createHash } from "node:crypto";
import { tmpdir } from "node:os";
import { resolve, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describePlan } from "./bootstrap-config.mjs";
import { bootstrapWorkspace } from "./bootstrap-engine.mjs";
import { createApiClient } from "./kaneo-client.mjs";

async function main() {
  const args = process.argv.slice(2);
  if (args.includes("--help")) {
    console.log("Usage: node eralab/scripts/bootstrap.mjs [--config path] [--apply]\nDefault: validate config offline and show the plan. --apply needs KANEO_API_URL ending in /api, KANEO_API_KEY and KANEO_WORKSPACE_ID. Run one bootstrap process at a time. Existing completed projects are always preserved.");
    return;
  }
  let apply = false;
  let configPath = fileURLToPath(new URL("../config/workspace.json", import.meta.url));
  for (let i = 0; i < args.length; i += 1) {
    if (args[i] === "--apply") apply = true;
    else if (args[i] === "--dry-run") apply = false;
    else if (args[i] === "--config" && args[i + 1] && !args[i + 1].startsWith("--")) configPath = resolve(args[++i]);
    else throw new Error("Unknown argument. Use --help for supported options.");
  }
  const config = JSON.parse(await readFile(configPath, "utf8"));
  const plan = describePlan(config);
  if (!apply) { console.log(JSON.stringify(plan, null, 2)); return; }
  const api = createApiClient({ baseUrl: process.env.KANEO_API_URL, apiKey: process.env.KANEO_API_KEY });
  const workspaceId = process.env.KANEO_WORKSPACE_ID;
  if (!workspaceId?.trim()) throw new Error("Set KANEO_WORKSPACE_ID to a workspace you already created in Kaneo.");
  const lockKey = createHash("sha256").update(`${process.env.KANEO_API_URL}|${workspaceId}`).digest("hex").slice(0, 24);
  const lockPath = join(tmpdir(), `eralab-bootstrap-${lockKey}.lock`);
  let lock;
  try { lock = await open(lockPath, "wx", 0o600); } catch { throw new Error(`Bootstrap lock exists: ${lockPath}. Do not run two bootstraps for one workspace. Remove a stale lock only after confirming its process has stopped.`); }
  try {
    await lock.writeFile(`pid=${process.pid}\n`);
    console.log(JSON.stringify(await bootstrapWorkspace(config, { api, workspaceId, onProgress: console.log }), null, 2));
  } finally {
    await lock.close();
    await unlink(lockPath);
  }
}

main().catch((error) => { console.error(error.message); process.exitCode = 1; });
