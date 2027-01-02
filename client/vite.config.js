import { defineConfig, loadEnv } from "vite";
import { fileURLToPath } from "node:url";
import { existsSync, readFileSync, rmSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { VitePWA } from "vite-plugin-pwa";
import glowDevApi from "./scripts/dev-api-plugin.mjs";
import previewDashboard, { DASHBOARD_PATH } from "./scripts/preview-dashboard-plugin.mjs";
import { resolveSiteUrl, getPublicMetadata, renderPublicHead, replacePublicHead, publicPages, publicAliases } from "./src/config/public-site.js";

export default defineConfig(({ mode, command, isSsrBuild }) => {
  const publicWebsite = mode === "public";
  // The SSR build of src/entry-server.public.jsx only feeds scripts/prerender-public.mjs.
  const publicHtmlBuild = publicWebsite && !isSsrBuild;
  const dashboardWebsite = mode === "dashboard";
  const env = loadEnv(mode, fileURLToPath(new URL(".", import.meta.url)), "VITE_");
  const siteUrl = resolveSiteUrl(env.VITE_PUBLIC_SITE_URL);
  const apiUrl = env.VITE_PUBLIC_API_URL || "/api";
  const dashboardUrl = env.VITE_DASHBOARD_URL || "/login";
  if (publicWebsite && command === "build") {
    for (const [name, value] of [["VITE_PUBLIC_API_URL", apiUrl], ["VITE_DASHBOARD_URL", dashboardUrl]]) {
      const relative = value.startsWith("/") && !value.startsWith("//");
      if (!relative && !/^https:\/\//i.test(value)) throw new Error(`${name} must be root-relative or HTTPS for the public build.`);
    }
  }
  return {
  // Keep the interactive dev server separate from test/QA optimizers.
  cacheDir: publicWebsite ? "node_modules/.vite/public" : dashboardWebsite ? "node_modules/.vite/dashboard" : "node_modules/.vite/dev",
  base: dashboardWebsite ? "/dashboard-app/" : "/",
  define: dashboardWebsite ? {
    "import.meta.env.VITE_API_URL": JSON.stringify(env.VITE_DASHBOARD_API_URL || "/api"),
  } : {},
  // The manifest tells scripts/prerender-public.mjs which CSS each prerendered route needs.
  // The hub build also emits module screens that run in a frame (SMM Support, CTR Monitor).
  // The dashboard build must include the Relay and CTR module pages too: without them the frames
  // load the website's home page in production.
  build: publicWebsite ? { outDir: "dist-public", manifest: publicHtmlBuild } : {
    ...(dashboardWebsite ? { outDir: "dist-dashboard" } : {}),
    rollupOptions: {
      input: { main: fileURLToPath(new URL("./index.html", import.meta.url)), support: fileURLToPath(new URL("./hub-apps/support.html", import.meta.url)), ctr: fileURLToPath(new URL("./hub-apps/ctr.html", import.meta.url)) },
      // Left alone, every icon and small shared helper becomes its own file, and a first screen
      // waits for about 50 of them in waves. Grouping them keeps the request count low.
      output: {
        codeSplitting: {
          includeDependenciesRecursively: false,
          groups: [
            { name: "icons", test: /node_modules[\\/]lucide-react[\\/]/, priority: 30 },
            // The two Tasks files Home and the menu need, on their own: grouped with the module they
            // pulled its code and stylesheet into every first page load.
            { name: "tasks-data", test: /[\\/]src[\\/]modules[\\/]tasks[\\/](?:navigation|tasksService)\.js$/, priority: 20 },
            // Only plain helpers (utils, context, services) are grouped. Grouping components too made
            // every first load carry screens it never shows (order messages, pricing, date fields):
            // 38 files and 267 kB of script before, 18 files and 197 kB after. The frames guard below
            // still stops the build if a framed screen (CTR, SMM Support) ends up loading the dashboard.
            { name: "shared", test: /[\\/]src[\\/](?:utils|context|services|api)[\\/].*\.(?:js|jsx)$/, minShareCount: 2, maxModuleSize: 6 * 1024, priority: 10 },
          ],
        },
      },
    },
  },
  resolve: {
    // The public build swaps in website-only services; while developing, the full app (with the
    // dashboard behind Login) keeps its own.
    alias: [{ find: /^@relay\//, replacement: fileURLToPath(new URL("./src/modules/relay/", import.meta.url)) }, { find: "@", replacement: fileURLToPath(new URL("./src", import.meta.url)) }, ...(publicWebsite && command === "build" ? [
      { find: /^(?:\.\.\/)+services\/serviceService$/, replacement: fileURLToPath(new URL("./src/services/publicWebsiteServices.js", import.meta.url)) },
      { find: /^(?:\.\.\/)+services\/contactSubmissionService$/, replacement: fileURLToPath(new URL("./src/services/publicWebsiteContact.js", import.meta.url)) },
    ] : [])],
  },
  plugins: [
    // The framed screens must never load the dashboard's main file: it starts the whole dashboard
    // inside the frame. Stop the build if a shared file links them again (see codeSplitting above).
    {
      name: "glow-frames-stay-separate",
      apply: "build",
      generateBundle(_, bundle) {
        const chunks = Object.values(bundle).filter((file) => file.type === "chunk");
        const main = chunks.find((chunk) => chunk.isEntry && chunk.name === "main");
        if (!main) return;
        for (const entry of chunks.filter((chunk) => chunk.isEntry && chunk.name !== "main")) {
          const from = new Map([[entry.fileName, null]]); const queue = [entry.fileName];
          while (queue.length) {
            const name = queue.shift();
            if (name === main.fileName) {
              const chain = [];
              for (let at = name; at; at = from.get(at)) chain.unshift(at);
              this.error(`The ${entry.name} screen imports the dashboard's main file, so the dashboard would start inside its frame: ${chain.join(" -> ")}. Keep the file that links them out of the "shared" group in vite.config.js.`);
            }
            for (const next of bundle[name]?.imports || []) if (!from.has(next)) { from.set(next, name); queue.push(next); }
          }
        }
      },
    },
    // `npm run dev`: start the local API (if it is not running) and forward /api to it.
    command === "serve" && glowDevApi({
      serverDir: fileURLToPath(new URL("../server", import.meta.url)),
      // Login and the dashboard call VITE_API_URL in every mode, the website-only commands included.
      viteApiUrl: env.VITE_API_URL,
    }),
    // `npm run dev`: a website page opens with its own tab title, as the prerendered site does,
    // instead of the plain default until PublicSEO runs. Dashboard paths keep the default.
    command === "serve" && !publicWebsite && {
      name: "glow-dev-page-title",
      transformIndexHtml(html, ctx) {
        const path = (ctx.originalUrl || ctx.path || "/").split(/[?#]/)[0].replace(/(.)\/+$/, "$1");
        const title = publicPages[path]?.title;
        return title ? html.replace(/<title>[^<]*<\/title>/, `<title>${title.replace(/&/g, "&amp;").replace(/</g, "&lt;")}</title>`) : html;
      },
    },
    // `npm run preview:public`: Login and the other dashboard paths open the built dashboard, as in production.
    publicWebsite && previewDashboard({ dashboardDir: fileURLToPath(new URL("./dist-dashboard", import.meta.url)) }),
    publicHtmlBuild && {
      name: "glow-public-entry",
      generateBundle(_options, bundle) {
        const forbidden = /\/src\/(?:context\/|pages\/admin\/|pages\/(?:Login|Dashboard|EmployeeDashboard|NewOrder|OrderHistory|OrderDetails)\.jsx|layouts\/(?:AdminLayout|DashboardLayout)\.jsx|services\/(?:api|authService|paymentService|orderService|adminUserService|adminOrderService)\.js)/;
        for (const output of Object.values(bundle)) {
          if (output.type !== "chunk") continue;
          for (const id of Object.keys(output.modules)) {
            if (forbidden.test(id.replaceAll("\\", "/"))) throw new Error("A dashboard module entered the public build: " + id);
          }
        }
      },
      transformIndexHtml: {
        order: "pre",
        handler(html, ctx) {
          // `npm run dev:public`: Login and the other dashboard paths keep the full app, as in production.
          if (command === "serve" && DASHBOARD_PATH.test((ctx.originalUrl || ctx.path || "").split(/[?#]/)[0])) return html;
          return html
            .replace('/src/main.jsx', '/src/main.public.jsx')
            .replace(/\s*<script src="https:\/\/checkout\.razorpay\.com\/v1\/checkout\.js"><\/script>/, "")
            .replace(/<title>[^<]*<\/title>/, renderPublicHead(getPublicMetadata("/", siteUrl)))
            .replace('type="image/svg+xml" href="/icon.png"', 'type="image/png" href="/icon.png"')
            .replace('</head>', '<link rel="preload" href="/fonts/inter/InterVariable-latin.woff2" as="font" type="font/woff2" crossorigin />\n    <link rel="preload" href="/fonts/inter/InterVariable-Italic-latin.woff2" as="font" type="font/woff2" crossorigin />\n  </head>');
        },
      },
    },
    publicWebsite && {
      // `vite preview` falls back to index.html for unknown paths. Static hosts serve 404.html
      // instead: do the same, so the preview shows what production will.
      name: "glow-public-preview-404",
      configurePreviewServer(server) {
        const root = resolve(server.config.root, server.config.build.outDir);
        server.middlewares.use((req, res, next) => {
          const path = decodeURIComponent((req.url || "/").split(/[?#]/)[0]);
          if (req.method !== "GET" || !(req.headers.accept || "").includes("text/html") || path === "/") return next();
          const clean = path.replace(/\/+$/, "");
          const isFile = file => existsSync(file) && statSync(file).isFile();
          if ([clean, `${clean}.html`, `${clean}/index.html`].some(file => isFile(join(root, file)))) return next();
          if (!existsSync(join(root, "404.html"))) return next();
          res.statusCode = 404;
          res.setHeader("Content-Type", "text/html; charset=utf-8");
          res.end(readFileSync(join(root, "404.html")));
        });
      },
    },
    publicHtmlBuild && {
      // public/ also holds the dashboard's Cash Book page; the website does not need a copy.
      name: "glow-public-drop-dashboard-files",
      closeBundle() {
        rmSync(fileURLToPath(new URL("./dist-public/hub-apps", import.meta.url)), { recursive: true, force: true });
      },
    },
    publicHtmlBuild && {
      name: "glow-public-route-metadata",
      enforce: "post",
      generateBundle: {
        order: "post",
        handler(_options, bundle) {
          const index = bundle["index.html"];
          if (!index || index.type !== "asset") throw new Error("Public index.html is required for route metadata.");
          // An empty shell for the service worker navigation fallback: route pages are prerendered,
          // and serving one route's markup for another would flash the wrong page.
          this.emitFile({ type: "asset", fileName: "app-shell.html", source: String(index.source) });
          for (const path of Object.keys(publicPages).filter(path => path !== "/")) {
            const source = replacePublicHead(String(index.source), getPublicMetadata(path, siteUrl));
            // Support both directory-index hosting and extensionless HTML fallbacks.
            this.emitFile({ type: "asset", fileName: `${path.slice(1)}/index.html`, source });
            this.emitFile({ type: "asset", fileName: `${path.slice(1)}.html`, source });
          }
          // Aliases get a static redirect, so crawlers and no-JavaScript visitors never see the home page in their place.
          for (const [path, target] of Object.entries(publicAliases)) {
            const source = `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <title>Redirecting | Glow Ventures</title>
    <meta name="robots" content="noindex, follow" />
    <link rel="canonical" href="${siteUrl}${target}" />
    <meta http-equiv="refresh" content="0; url=${target}" />
    <script>location.replace(${JSON.stringify(target)} + location.search + location.hash)</script>
  </head>
  <body><p><a href="${target}">Continue to Glow Ventures</a></p></body>
</html>
`;
            this.emitFile({ type: "asset", fileName: `${path.slice(1)}/index.html`, source });
            this.emitFile({ type: "asset", fileName: `${path.slice(1)}.html`, source });
          }
          // Pages marked noindex (shared by link only) stay out of the sitemap.
          const urls = Object.keys(publicPages).filter(path => !/noindex/.test(publicPages[path].robots || ""))
            .map(path => `<url><loc>${siteUrl}${path}</loc></url>`).join("\n");
          this.emitFile({ type: "asset", fileName: "sitemap.xml", source: `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n` });
          this.emitFile({ type: "asset", fileName: "robots.txt", source: `User-agent: *\nAllow: /\nDisallow: /api/\nDisallow: /login\nDisallow: /dashboard\nDisallow: /dashboard-app/\nDisallow: /admin\nDisallow: /staff\nDisallow: /hub\nDisallow: /m/\nDisallow: /hub-apps/\nDisallow: /accept-invite\n\nSitemap: ${siteUrl}/sitemap.xml\n` });
        },
      },
    },
    react(),
    tailwindcss(),
    VitePWA({
      // The public root worker owns marketing routes only. Avoid a competing
      // worker when the combined dashboard artifact is hosted on the same origin.
      disable: dashboardWebsite || Boolean(isSsrBuild),
      registerType: "prompt",
      injectRegister: null,
      manifest: {
        name: "Glow Ventures",
        short_name: "Glow Ventures",
        description: "Glow Ventures public website",
        start_url: "/",
        scope: "/",
        display: "standalone",
        background_color: "#f7f7f8",
        theme_color: "#f7f7f8",
        icons: [
          {
            src: "/pwa-192x192.png",
            sizes: "192x192",
            type: "image/png",
            purpose: "any",
          },
          {
            src: "/icon.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "any",
          },
          {
            src: "/pwa-maskable-512x512.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "maskable",
          },
        ],
      },
      workbox: {
        cleanupOutdatedCaches: true,
        clientsClaim: true,
        skipWaiting: false,
        globPatterns: [
          publicWebsite ? "**/*.{css,ico,jpg,jpeg,js,png,svg,webp,woff,woff2}" : "**/*.{css,html,ico,jpg,jpeg,js,png,svg,webp,woff,woff2}",
          // Prerendered route HTML is changed after the bundle is written, so only the shell is precached.
          ...(publicWebsite ? ["app-shell.html"] : []),
        ],
        // Precache the app shell only. Photos, logos and full-script fonts are cached on first use.
        globIgnores: [
          "favicon.png", "small_logo*.png", "Logo.png", "social-preview.png",
          "hero/**", "work/**", "clients/**",
          // Module screens loaded in a frame (Cash Book) are always fetched fresh.
          "hub-apps/**",
          "fonts/inter/InterVariable.woff2", "fonts/inter/InterVariable-Italic.woff2",
        ],
        runtimeCaching: [{
          urlPattern: ({ request, sameOrigin }) => sameOrigin && request.destination === "image",
          handler: "CacheFirst",
          options: { cacheName: "gv-images", expiration: { maxEntries: 120, maxAgeSeconds: 60 * 60 * 24 * 30 } },
        }],
        navigateFallback: publicWebsite ? "/app-shell.html" : "/index.html",
        navigateFallbackAllowlist: publicWebsite ? [
          /^\/$/,
          /^\/(?:services(?:\/[^/]+)?|work(?:\/[^/]+)?|about|contact|home-2|home-3|home-4|privacy|terms|cookie-policy|privacy-policy|terms-conditions|refund-cancellation|hiring-process|billing-agreement)\/?$/,
        ] : [
          /^\/$/,
          /^\/(?:services|work(?:\/[^/]+)?|about|contact|home-2|home-3|home-4|privacy|terms|cookie-policy|privacy-policy|terms-conditions|hiring-process|billing-agreement)\/?$/,
          /^\/(?:login|accept-invite|hub|m|dashboard|admin|staff)(?:\/|$)/,
        ],
        navigateFallbackDenylist: publicWebsite ? [/^\/(?:api|login|accept-invite|hub|hub-apps|m|dashboard|admin|staff)(?:\/|$)/] : [/^\/api(?:\/|$)/],
      },
    }),
  ],
  };
});
