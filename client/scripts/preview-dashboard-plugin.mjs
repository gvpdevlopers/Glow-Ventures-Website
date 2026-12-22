// `npm run preview:public` serves the built website the way production does, dashboard included:
// Login, /admin, /dashboard and the rest open the built dashboard (dist-dashboard, served under
// /dashboard-app/ like on the server). Build it with `npm run build:dashboard`.
import { existsSync, readFileSync, statSync } from "node:fs";
import { extname, join, normalize, resolve, sep } from "node:path";

// Paths that belong to the dashboard app (keep in step with the routes in src/App.jsx).
export const DASHBOARD_PATH = /^\/(?:login|accept-invite|dashboard|hub|staff|admin|m)(?:\/|$)/;

const TYPES = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8",
  ".json": "application/json", ".webmanifest": "application/manifest+json", ".svg": "image/svg+xml",
  ".png": "image/png", ".webp": "image/webp", ".jpg": "image/jpeg", ".ico": "image/x-icon",
  ".woff2": "font/woff2", ".map": "application/json",
};

export default function previewDashboard({ dashboardDir }) {
  const root = resolve(dashboardDir);
  const send = (res, file) => {
    res.setHeader("Content-Type", TYPES[extname(file)] || "application/octet-stream");
    res.end(readFileSync(file));
  };
  return {
    name: "glow-preview-dashboard",
    configurePreviewServer(server) {
      server.middlewares.use((req, res, next) => {
        if (req.method !== "GET" && req.method !== "HEAD") return next();
        const path = decodeURIComponent((req.url || "/").split(/[?#]/)[0]);
        const isAsset = path.startsWith("/dashboard-app/");
        const isPage = DASHBOARD_PATH.test(path) && (req.headers.accept || "").includes("text/html");
        if (!isAsset && !isPage) return next();
        if (!existsSync(join(root, "index.html"))) {
          res.statusCode = 503;
          res.setHeader("Content-Type", "text/plain; charset=utf-8");
          return res.end("The dashboard is not built yet. Run `npm run build:dashboard`, then reload.");
        }
        if (isPage) return send(res, join(root, "index.html"));
        const file = normalize(join(root, path.slice("/dashboard-app/".length)));
        if (!file.startsWith(root + sep) || !existsSync(file) || !statSync(file).isFile()) return next();
        return send(res, file);
      });
    },
  };
}
