import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtemp, readFile, rm, stat, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import { setupEnvironment } from "./setup.mjs";

async function fixture(t) {
  const path = await mkdtemp(join(tmpdir(), "eralab-setup-"));
  t.after(() => rm(path, { recursive: true, force: true }));
  return path;
}

test("setup creates unique secrets, restrictive files and safe localhost defaults", async (t) => {
  const directory = await fixture(t);
  await setupEnvironment(directory);
  const env = await readFile(join(directory, ".env"), "utf8");
  const silo = await readFile(join(directory, "silo.env"), "utf8");
  const values = [
    ...env.matchAll(/^(?:POSTGRES_PASSWORD|AUTH_SECRET|NOTIFICATION_SECRET_ENCRYPTION_KEY)=([a-f0-9]{64})$/gm),
    ...silo.matchAll(/^MINIO_ROOT_PASSWORD=([a-f0-9]{64})$/gm),
  ].map((match) => match[1]);
  assert.equal(values.length, 4);
  assert.equal(new Set(values).size, 4);
  assert.match(env, /^KANEO_CLIENT_URL=http:\/\/localhost:5173$/m);
  assert.match(env, /^DISABLE_REGISTRATION=true$/m);
  assert.doesNotMatch(env, /^KANEO_API_URL=/m);
  if (process.platform !== "win32") {
    assert.equal((await stat(join(directory, ".env"))).mode & 0o777, 0o600);
    assert.equal((await stat(join(directory, "silo.env"))).mode & 0o777, 0o600);
  }
});

test("rerun preserves both existing credentials byte-for-byte", async (t) => {
  const directory = await fixture(t);
  await setupEnvironment(directory);
  const env = await readFile(join(directory, ".env"), "utf8");
  const silo = await readFile(join(directory, "silo.env"), "utf8");
  await assert.rejects(setupEnvironment(directory), /already exists/);
  assert.equal(await readFile(join(directory, ".env"), "utf8"), env);
  assert.equal(await readFile(join(directory, "silo.env"), "utf8"), silo);
});

test("an existing optional storage configuration prevents a partial setup", async (t) => {
  const directory = await fixture(t);
  await writeFile(join(directory, "silo.env"), "existing storage configuration");
  await assert.rejects(setupEnvironment(directory), /already exists/);
  await assert.rejects(stat(join(directory, ".env")), { code: "ENOENT" });
  assert.equal(await readFile(join(directory, "silo.env"), "utf8"), "existing storage configuration");
});

test("setup refuses an existing symlink instead of following it", async (t) => {
  if (process.platform === "win32") return t.skip("Creating symlinks can require elevation on Windows.");
  const directory = await fixture(t);
  const destination = join(directory, "keep-private");
  await writeFile(destination, "unchanged");
  await symlink(destination, join(directory, ".env"));
  await assert.rejects(setupEnvironment(directory), /already exists/);
  assert.equal(await readFile(destination, "utf8"), "unchanged");
});

test("command output never includes generated secret values", async (t) => {
  const directory = await fixture(t);
  const result = spawnSync(process.execPath, [fileURLToPath(new URL("./setup.mjs", import.meta.url)), "--directory", directory], { encoding: "utf8" });
  assert.equal(result.status, 0, result.stderr);
  const output = result.stdout + result.stderr;
  const env = await readFile(join(directory, ".env"), "utf8");
  const silo = await readFile(join(directory, "silo.env"), "utf8");
  for (const match of (env + silo).matchAll(/=([a-f0-9]{64})$/gm)) {
    assert.ok(!output.includes(match[1]));
  }
});
