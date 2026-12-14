// One-time setup: Python venv + backend packages, frontend packages, and env files from the examples.

import { spawnSync } from "node:child_process";
import { copyFileSync, existsSync } from "node:fs";
import { join } from "node:path";

const root = join(import.meta.dirname, "..");
const win = process.platform === "win32";

function run(cmd, args, cwd = root) {
  console.log(`\n> ${cmd} ${args.join(" ")}`);
  // Only npm needs a shell on Windows (it's a .cmd file). Python runs without one, so paths with spaces work.
  const { status } = spawnSync(cmd, args, { cwd, stdio: "inherit", shell: win && cmd === "npm" });
  if (status !== 0) process.exit(status ?? 1);
}

if (!existsSync(join(root, ".venv"))) run(win ? "python" : "python3", ["-m", "venv", ".venv"]);
const python = win ? join(root, ".venv", "Scripts", "python.exe") : join(root, ".venv", "bin", "python");
run(python, ["-m", "pip", "install", "-r", "requirements.txt"], join(root, "backend"));
run("npm", ["install"], join(root, "frontend"));

for (const [example, target] of [
  ["backend/.env.example", "backend/.env"],
  ["frontend/.env.example", "frontend/.env.local"],
]) {
  if (!existsSync(join(root, target))) {
    copyFileSync(join(root, example), join(root, target));
    console.log(`\nCreated ${target}. Fill in the Supabase keys.`);
  }
}

console.log("\nSetup done. Start everything with: npm run dev");
