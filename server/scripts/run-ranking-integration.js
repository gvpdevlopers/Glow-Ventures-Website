// Runs Ranking's database tests one by one. They need a disposable MongoDB on
// 127.0.0.1:27029 (each test creates and drops its own database). Never point
// them at a real database.
const { readdirSync } = require("fs");
const { join } = require("path");
const { spawnSync } = require("child_process");

const dir = join(__dirname, "../modules/ranking/tests");
let failed = 0;
for (const file of readdirSync(dir).filter((name) => name.endsWith(".integration.js")).sort()) {
  const run = spawnSync(process.execPath, [join(dir, file)], { stdio: "pipe", encoding: "utf8" });
  const ok = run.status === 0;
  if (!ok) failed += 1;
  console.log(`${ok ? "ok  " : "FAIL"} ${file}`);
  if (!ok) console.log((run.stderr || run.stdout).split("\n").filter((line) => !line.startsWith("    at ")).slice(-8).join("\n"));
}
process.exitCode = failed ? 1 : 0;
