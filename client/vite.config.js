import { defineConfig, loadEnv } from "vite";
import { fileURLToPath } from "node:url";
import { existsSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { VitePWA } from "vite-plugin-pwa";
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
  // The hub build also emits module screens that run in a frame (Relay Desk, CTR Monitor).
  build: publicWebsite ? { outDir: "dist-public", manifest: publicHtmlBuild } : dashboardWebsite ? { outDir: "dist-dashboard" } : {
    rollupOptions: { input: { main: fileURLToPath(new URL("./index.html", import.meta.url)), relay: fileURLToPath(new URL("./hub-apps/relay.html", import.meta.url)), ctr: fileURLToPath(new URL("./hub-apps/ctr.html", import.meta.url)) } },
  },
  resolve: {
    alias: [{ find: /^@relay\//, replacement: fileURLToPath(new URL("./src/modules/relay/", import.meta.url)) }, { find: "@", replacement: fileURLToPath(new URL("./src", import.meta.url)) }, ...(publicWebsite ? [
      { find: /^(?:\.\.\/)+services\/serviceService$/, replacement: fileURLToPath(new URL("./src/services/publicWebsiteServices.js", import.meta.url)) },
      { find: /^(?:\.\.\/)+services\/contactSubmissionService$/, replacement: fileURLToPath(new URL("./src/services/publicWebsiteContact.js", import.meta.url)) },
    ] : [])],
  },
  plugins: [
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
        handler(html) {
          return html
            .replace('/src/main.jsx', '/src/main.public.jsx')
            .replace(/\s*<script src="https:\/\/checkout\.razorpay\.com\/v1\/checkout\.js"><\/script>/, "")
            .replace('<title>Glow Ventures - Content Dashboard</title>', renderPublicHead(getPublicMetadata("/", siteUrl)))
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
          const urls = Object.keys(publicPages).map(path => `<url><loc>${siteUrl}${path}</loc></url>`).join("\n");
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
          /^\/(?:services(?:\/[^/]+)?|work(?:\/[^/]+)?|about|contact|home-2|home-3|home-4|privacy|terms|cookie-policy|privacy-policy|terms-conditions|refund-cancellation)\/?$/,
        ] : [
          /^\/$/,
          /^\/(?:services|work(?:\/[^/]+)?|about|contact|home-2|home-3|home-4|privacy|terms|cookie-policy|privacy-policy|terms-conditions)\/?$/,
          /^\/(?:login|accept-invite|hub|m|dashboard|admin|staff)(?:\/|$)/,
        ],
        navigateFallbackDenylist: publicWebsite ? [/^\/(?:api|login|accept-invite|hub|hub-apps|m|dashboard|admin|staff)(?:\/|$)/] : [/^\/api(?:\/|$)/],
      },
    }),
  ],
  };
});
