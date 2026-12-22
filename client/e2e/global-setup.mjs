// Starts server/scripts/e2eStack.js, waits for its "ready" line and shares the details with the tests
// through environment variables. The returned function stops the stack, which removes its temp database.
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import path from "node:path";

const here = path.dirname(fileURLToPath(import.meta.url));

export default async function globalSetup() {
  const serverDir = path.resolve(here, "../../server");
  const stack = spawn(process.execPath, ["scripts/e2eStack.js", "--start"], { cwd: serverDir, stdio: ["pipe", "pipe", "pipe"], windowsHide: true });
  const log = [];
  const ready = await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`e2e stack did not start in 120s.\n${log.join("")}`)), 120_000);
    let buffer = "";
    stack.stdout.on("data", (chunk) => {
      buffer += chunk; log.push(String(chunk));
      for (const line of buffer.split("\n")) {
        if (line.startsWith('{"ready":true')) { clearTimeout(timer); resolve(JSON.parse(line)); }
      }
      buffer = buffer.slice(buffer.lastIndexOf("\n") + 1);
    });
    stack.stderr.on("data", (chunk) => log.push(String(chunk)));
    stack.on("exit", (code) => { clearTimeout(timer); reject(new Error(`e2e stack exited (${code}).\n${log.join("")}`)); });
  });
  process.env.E2E_BASE_URL = ready.ui;
  process.env.E2E_API_URL = ready.api;
  process.env.E2E_PASSWORD = ready.password;
  process.env.E2E_ACCOUNTS = JSON.stringify(ready.accounts);
  process.env.E2E_IDS = JSON.stringify(ready.ids);

  // Sign each account in once and share the session cookie. Tests reuse it, like a browser that
  // stays signed in, so the suite stays under the API's login rate limit (15 per account per 15 min).
  const sessions = {};
  for (const [role, identifier] of Object.entries(ready.accounts)) {
    const res = await fetch(`${ready.api.replace(/\/$/, "")}/auth/login`, {
      method: "POST", headers: { "Content-Type": "application/json", Origin: new URL(ready.ui).origin },
      body: JSON.stringify({ identifier, password: ready.password }),
    });
    const cookie = /content_dashboard_session=([^;]+)/.exec(res.headers.get("set-cookie") || "");
    if (!res.ok || !cookie) throw new Error(`e2e setup could not sign in ${role} (${res.status}).`);
    sessions[role] = cookie[1];
  }
  process.env.E2E_SESSIONS = JSON.stringify(sessions);

  return async () => {
    const stopped = new Promise((resolve) => stack.once("exit", resolve));
    stack.stdin.write("stop\n");
    await Promise.race([stopped, new Promise((resolve) => setTimeout(resolve, 30_000))]);
    if (stack.exitCode === null) stack.kill();
  };
}
