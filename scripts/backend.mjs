// Runs a Python command in backend/ with the repo's .venv, on macOS, Linux, and Windows.
// `node scripts/backend.mjs` starts the API server; `node scripts/backend.mjs -m pytest` runs the tests.

import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { join } from "node:path";

const root = join(import.meta.dirname, "..");
const python =
  process.platform === "win32"
    ? join(root, ".venv", "Scripts", "python.exe")
    : join(root, ".venv", "bin", "python");

if (!existsSync(python)) {
  console.error("No Python venv at .venv. Run `npm run setup` first.");
  process.exit(1);
}

const args = process.argv.length > 2 ? process.argv.slice(2) : ["main.py"];
const { status } = spawnSync(python, args, { cwd: join(root, "backend"), stdio: "inherit" });
process.exit(status ?? 1);
