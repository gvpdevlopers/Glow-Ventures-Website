#!/usr/bin/env node
// One command for every automated check. Run from the repo root:
//
//   node check.mjs            quick: lint, unit tests, server tests (about 2 minutes)
//   node check.mjs --all      everything: quick + type checks, production build, browser tests
//   node check.mjs --e2e orders tasks    quick + only the named browser test files
//
// Nothing here touches a real database: server tests use fakes, browser tests start their own
// throwaway MongoDB (see client/e2e/README.md). Stops at the first failing step and says which.
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = path.dirname(fileURLToPath(import.meta.url));
const client = path.join(root, "client");
const server = path.join(root, "server");
const args = process.argv.slice(2);
const all = args.includes("--all");
const e2eAt = args.indexOf("--e2e");
const e2eFiles = e2eAt >= 0 ? args.slice(e2eAt + 1).filter((a) => !a.startsWith("--")) : [];

const steps = [
  ["Client lint", client, "npx eslint ."],
  ["Client unit tests", client, "node --test tests/*.test.mjs tests/*.test.js"],
  ["Server tests", server, "npm test"],
  ["CTR module tests", server, "npm run test:ctr"],
  ["Rankings module tests", server, "npm run test:ranking"],
];
if (all) steps.push(
  ["Type check (UI)", client, "npm run typecheck:ui"],
  ["Type check (SMM Support)", client, "npm run typecheck:relay"],
  ["Dashboard build", client, "npm run build:dashboard"],
  ["Browser tests (all)", client, "npx playwright test --reporter=line"],
);
else if (e2eFiles.length) steps.push(["Browser tests", client, `npx playwright test ${e2eFiles.join(" ")} --reporter=line`]);

const results = [];
for (const [name, cwd, command] of steps) {
  process.stdout.write(`\n=== ${name}: ${command}\n`);
  const started = Date.now();
  const run = spawnSync(command, { cwd, stdio: "inherit", shell: true });
  const seconds = Math.round((Date.now() - started) / 1000);
  results.push([name, run.status === 0, seconds]);
  if (run.status !== 0) break;
}

console.log("\n=== Summary");
for (const [name, ok, seconds] of results) console.log(`${ok ? "PASS" : "FAIL"}  ${name} (${seconds}s)`);
const failed = results.find(([, ok]) => !ok);
const skipped = steps.length - results.length;
if (skipped) console.log(`(${skipped} later step${skipped > 1 ? "s" : ""} not run)`);
process.exit(failed ? 1 : 0);
