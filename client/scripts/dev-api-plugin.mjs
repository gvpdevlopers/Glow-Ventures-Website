// `npm run dev` starts the Glow API too, so Login on the local site works from one command.
//
// - The dev server forwards /api to the API, so the pages can call "/api" like in production.
// - If the API is already running on its port (you started it yourself), it is used as is.
// - Otherwise `node --watch server.js` starts in ../server with that folder's own settings
//   (server/.env, or ENV_FILE), restarts when server code changes, and stops with the dev server.
// - GLOW_DEV_API=off turns this off. It never starts for an API on another machine.
import { spawn } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import net from "node:net";
import { resolve } from "node:path";

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]", "::1"]);

/** The port the server's own settings ask for; the API's default otherwise. Only PORT is read. */
function configuredPort(serverDir) {
  const file = resolve(serverDir, process.env.ENV_FILE || ".env");
  if (process.env.PORT) return Number(process.env.PORT);
  if (!existsSync(file)) return 5000;
  const match = /^\s*PORT\s*=\s*["']?(\d+)/m.exec(readFileSync(file, "utf8"));
  return match ? Number(match[1]) : 5000;
}

/** Where the pages will send API calls, from VITE_API_URL: { local, port } or null for "/api". */
function pageTarget(viteApiUrl) {
  if (!viteApiUrl || viteApiUrl.startsWith("/")) return null;
  try {
    const url = new URL(viteApiUrl);
    return { local: LOCAL_HOSTS.has(url.hostname), port: Number(url.port || (url.protocol === "https:" ? 443 : 80)) };
  } catch {
    return null;
  }
}

const isListening = (port) => new Promise((done) => {
  const socket = net.connect({ port, host: "localhost" });
  socket.once("connect", () => { socket.destroy(); done(true); });
  socket.once("error", () => done(false));
  socket.setTimeout(800, () => { socket.destroy(); done(false); });
});

export default function glowDevApi({ serverDir, viteApiUrl }) {
  const disabled = String(process.env.GLOW_DEV_API || "").toLowerCase() === "off";
  const target = pageTarget(viteApiUrl);
  const port = target?.local ? target.port : configuredPort(serverDir);
  // One API for the whole `npm run dev` session. Vite restarts itself (and reloads this file) when
  // its config changes; the API must survive that, and stop only when the dev server process exits.
  const state = (globalThis.__glowDevApi ??= { child: null, hooked: false });
  const stop = () => {
    if (state.child && state.child.exitCode === null) state.child.kill();
    state.child = null;
  };

  const proxy = { "/api": { target: `http://localhost:${port}`, changeOrigin: false, ws: true } };

  async function ensureApi(log) {
    if (disabled) return;
    if (state.child && state.child.exitCode === null) {
      log.info(`  ➜  API: running on port ${port}`);
      return;
    }
    if (target && !target.local) {
      log.info(`  ➜  API: using ${viteApiUrl} (not started here)`);
      return;
    }
    if (await isListening(port)) {
      log.info(`  ➜  API: already running on port ${port}, using it`);
      return;
    }
    if (!existsSync(resolve(serverDir, "server.js")) || !existsSync(resolve(serverDir, "node_modules"))) {
      log.warn(`  ➜  API: not started. Run "npm install" in ${serverDir} first, or set GLOW_DEV_API=off.`);
      return;
    }
    // Pass PORT only when the pages expect a port other than the server's own setting.
    // Let pages on any localhost port (dev 5173, a website preview, ...) sign in to this local API.
  const env = { ...process.env, GLOW_DEV_LOCAL_ORIGINS: "1" };
  // Vite sets NODE_ENV for its own process (production under `vite preview`); the API must take
  // it from its own settings instead.
  delete env.NODE_ENV;
    if (target?.local && configuredPort(serverDir) !== port) env.PORT = String(port);
    const child = spawn(process.execPath, ["--watch", "server.js"], { cwd: serverDir, env, stdio: ["ignore", "pipe", "pipe"], windowsHide: true });
    const relay = (write) => (chunk) => {
      for (const line of String(chunk).split(/\r?\n/)) if (line.trim()) write(`[api] ${line}`, { timestamp: true });
    };
    child.stdout.on("data", relay((m, o) => log.info(m, o)));
    child.stderr.on("data", relay((m, o) => log.warn(m, o)));
    state.child = child;
    child.once("exit", (code, signal) => {
      if (state.child === child) state.child = null;
      if (!signal) log.warn(`[api] stopped (exit ${code}). Stop the dev server and start it again to restart it.`);
    });
    log.info(`  ➜  API: starting on port ${port} with ${process.env.ENV_FILE ? "ENV_FILE" : "server/.env"}; /api is forwarded to it`);
    if (!state.hooked) { state.hooked = true; process.once("exit", stop); }
  }

  return {
    name: "glow-dev-api",
    apply: "serve",
    // `vite` (dev) and `vite preview` both forward /api and start the API when needed.
    config: () => ({ server: { proxy }, preview: { proxy } }),
    configureServer: (server) => ensureApi(server.config.logger),
    configurePreviewServer: (server) => ensureApi(server.config.logger),
  };
}
