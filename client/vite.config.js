import { defineConfig, loadEnv } from "vite";
import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig(({ mode, command }) => {
  const publicWebsite = mode === "public";
  const dashboardWebsite = mode === "dashboard";
  const env = loadEnv(mode, fileURLToPath(new URL(".", import.meta.url)), "VITE_");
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
  build: publicWebsite ? { outDir: "dist-public" } : dashboardWebsite ? { outDir: "dist-dashboard" } : {},
  resolve: {
    alias: [{ find: "@", replacement: fileURLToPath(new URL("./src", import.meta.url)) }, ...(publicWebsite ? [
      { find: /^(?:\.\.\/)+services\/serviceService$/, replacement: fileURLToPath(new URL("./src/services/publicWebsiteServices.js", import.meta.url)) },
      { find: /^(?:\.\.\/)+services\/contactSubmissionService$/, replacement: fileURLToPath(new URL("./src/services/publicWebsiteContact.js", import.meta.url)) },
    ] : [])],
  },
  plugins: [
    publicWebsite && {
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
            .replace('<title>Glow Ventures - Content Dashboard</title>', '<title>Glow Ventures | Marketing, PR, SEO, Content &amp; Development</title>')
            .replace('type="image/svg+xml" href="/icon.png"', 'type="image/png" href="/icon.png"')
            .replace('</head>', '<link rel="preload" href="/fonts/inter/InterVariable.woff2" as="font" type="font/woff2" crossorigin />\n    <link rel="preload" href="/fonts/inter/InterVariable-Italic.woff2" as="font" type="font/woff2" crossorigin />\n    <meta name="description" content="Glow Ventures brings Marketing &amp; PR, SEO, Content and Development together around one brief. Independent thinking since 2017." />\n  </head>');
        },
      },
    },
    react(),
    tailwindcss(),
    VitePWA({
      // The public root worker owns marketing routes only. Avoid a competing
      // worker when the combined dashboard artifact is hosted on the same origin.
      disable: dashboardWebsite,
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
          "**/*.{css,html,ico,jpg,jpeg,js,png,svg,webp,woff,woff2}",
        ],
        globIgnores: ["favicon.png", "**/heroSculptureScene-*.js"],
        navigateFallback: "/index.html",
        navigateFallbackAllowlist: publicWebsite ? [
          /^\/$/,
          /^\/(?:services|about|contact|home-2|home-3|home-4|privacy|terms|privacy-policy|terms-conditions|refund-cancellation)\/?$/,
        ] : [
          /^\/$/,
          /^\/(?:services|about|contact|home-2|home-3|home-4|privacy|terms|privacy-policy|terms-conditions)\/?$/,
          /^\/(?:login|dashboard|admin|staff)(?:\/|$)/,
        ],
        navigateFallbackDenylist: publicWebsite ? [/^\/(?:api|login|dashboard|admin|staff)(?:\/|$)/] : [/^\/api(?:\/|$)/],
      },
    }),
  ],
  };
});
