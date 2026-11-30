import { randomBytes } from "node:crypto";
import { lstat, mkdir, open, readFile, unlink } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const eralabDirectory = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const secretKeys = [
  "POSTGRES_PASSWORD",
  "AUTH_SECRET",
  "NOTIFICATION_SECRET_ENCRYPTION_KEY",
];

export async function setupEnvironment(directory = eralabDirectory) {
  const target = resolve(directory);
  const paths = [resolve(target, ".env"), resolve(target, "silo.env")];
  await mkdir(target, { recursive: true });
  for (const path of paths) {
    try {
      await lstat(path);
      throw new Error("Configuration already exists; no files were changed. Edit the existing configuration instead.");
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
    }
  }

  let environment = await readFile(resolve(eralabDirectory, ".env.example"), "utf8");
  for (const key of secretKeys) {
    const line = new RegExp(`^${key}=$`, "gm");
    if ([...environment.matchAll(line)].length !== 1) {
      throw new Error(`The example must contain exactly one blank ${key} entry.`);
    }
    environment = environment.replace(line, `${key}=${randomBytes(32).toString("hex")}`);
  }
  const silo = [
    "# Optional Silo administrator credentials. Never commit this file.",
    `MINIO_ROOT_USER=eralab-${randomBytes(6).toString("hex")}`,
    `MINIO_ROOT_PASSWORD=${randomBytes(32).toString("hex")}`,
    "MINIO_API_CORS_ALLOW_ORIGIN=http://localhost:5173",
    "",
  ].join("\n");

  const created = [];
  try {
    for (const [index, path] of paths.entries()) {
      const file = await open(path, "wx", 0o600);
      created.push(path);
      try {
        await file.writeFile(index === 0 ? environment : silo, "utf8");
      } finally {
        await file.close();
      }
    }
  } catch (error) {
    for (const path of created) await unlink(path).catch(() => {});
    if (error.code === "EEXIST") {
      throw new Error("Configuration was created by another process; existing files were not overwritten.");
    }
    throw new Error("Could not write configuration. Check directory permissions and available disk space.");
  }
  return { directory: target, files: [".env", "silo.env"] };
}

async function main() {
  const args = process.argv.slice(2);
  if (args.length === 1 && args[0] === "--help") {
    console.log("Usage: node scripts/setup.mjs [--directory PATH]\nCreates .env and silo.env with independent random secrets; never overwrites either file.");
    return;
  }
  if (args.length !== 0 && !(args.length === 2 && args[0] === "--directory" && args[1])) {
    throw new Error("Usage: node scripts/setup.mjs [--directory PATH]");
  }
  await setupEnvironment(args[1]);
  console.log("Created .env and silo.env with private permissions. Secrets were not printed. Start with docker compose up -d.");
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
