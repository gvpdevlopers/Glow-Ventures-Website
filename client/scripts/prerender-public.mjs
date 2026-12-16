// React reads NODE_ENV when it loads: render with the production build of react-dom/server.
process.env.NODE_ENV ??= "production";
// Prerenders every public route into the HTML files the public build already emits
// (index.html, <route>/index.html and <route>.html), so visitors and crawlers get the full page
// before any JavaScript runs. The client then hydrates that markup (see src/main.public.jsx).
// Run after `vite build --mode public` and the SSR build of src/entry-server.public.jsx.
import { readFile, writeFile, rm } from "node:fs/promises";
import { existsSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { publicPages } from "../src/config/public-site.js";

const root = fileURLToPath(new URL("..", import.meta.url));
const dist = `${root}dist-public/`;
const ssrDir = `${root}dist-ssr-public/`;
const manifestFile = `${dist}.vite/manifest.json`;
const { render } = await import(pathToFileURL(`${ssrDir}entry-server.public.js`).href);
const manifest = JSON.parse(await readFile(manifestFile, "utf8"));

const EMPTY_ROOT = '<div id="root"></div>';
// Without JavaScript, sections that wait for a Framer Motion entrance would stay hidden: show them.
const NO_SCRIPT = '<noscript><style>#root [style*="opacity:0"]{opacity:1!important;transform:none!important}</style></noscript>';
const escapeAttr =value => value.replaceAll("&", "&amp;").replaceAll('"', "&quot;");

// Pages are lazy routes, so their CSS normally arrives with their JavaScript. Prerendered markup
// needs it up front, or the page paints unstyled and then jumps. Read the route table from
// App.public.jsx so this stays in step with the app.
const app = await readFile(`${root}src/App.public.jsx`, "utf8");
const lazyModules = Object.fromEntries([...app.matchAll(/const (\w+) = lazy\(\(\) => import\("\.\/([^"]+)"\)\)/g)]
  .map(([, name, path]) => [name, `src/${path}${/\.\w+$/.test(path) ? "" : ".jsx"}`]));
const routes = [...app.matchAll(/<Route path="([^"]+)" element=\{<(\w+) \/>\}/g)]
  .filter(([, , name]) => lazyModules[name])
  .map(([, pattern, name]) => ({ test: new RegExp(`^${pattern.replace(/:\w+/g, "[^/]+")}$`), module: lazyModules[name] }));

function assetsFor(path) {
  const route = routes.find(({ test }) => test.test(path));
  if (!route) throw new Error(`No lazy route in App.public.jsx matches ${path}.`);
  if (!manifest[route.module]) throw new Error(`${route.module} is not in the build manifest.`);
  const css = new Set(), js = new Set(), seen = new Set();
  const walk = key => {
    if (seen.has(key)) return;
    seen.add(key);
    const chunk = manifest[key];
    if (chunk.isEntry) return; // The entry chunk and its CSS are already in index.html.
    js.add(chunk.file);
    chunk.css?.forEach(file => css.add(file));
    chunk.imports?.forEach(walk);
  };
  walk(route.module);
  return [
    ...[...css].map(file => `<link rel="stylesheet" crossorigin href="/${file}">`),
    ...[...js].map(file => `<link rel="modulepreload" crossorigin href="/${file}">`),
  ].join("\n    ");
}

let count = 0;
for (const path of Object.keys(publicPages)) {
  const files = path === "/" ? ["index.html"] : [`${path.slice(1)}/index.html`, `${path.slice(1)}.html`];
  const markup = await render(path);
  if (!markup.includes("<main")) throw new Error(`Prerender of ${path} produced no <main> element.`);
  // <!--$!--> marks a boundary that errored on the server; <!--$?--> one that was still pending.
  if (/<!--\$[!?]-->/.test(markup)) throw new Error(`Prerender of ${path} has a boundary that errored or never resolved. Rerun with NODE_ENV=development to see why.`);
  const links = assetsFor(path);
  for (const file of files) {
    const target = dist + file;
    if (!existsSync(target)) throw new Error(`Missing ${file}; the public build should have emitted it.`);
    const html = await readFile(target, "utf8");
    if (!html.includes(EMPTY_ROOT)) throw new Error(`${file} has no empty #root to fill.`);
    await writeFile(target, html
      .replace("</head>", `  ${links}\n    ${NO_SCRIPT}\n  </head>`)
      .replace(EMPTY_ROOT, `<div id="root" data-prerendered="${escapeAttr(path)}">${markup}</div>`));
    count += 1;
  }
}
// Static hosts serve 404.html for unknown paths: give it the real not-found page, kept out of search.
// It is not marked as prerendered for any path, so the client renders it fresh rather than hydrating.
const shell = await readFile(`${dist}app-shell.html`, "utf8");
const notFound = await render("/__not-found__");
await writeFile(`${dist}404.html`, shell
  .replace(/<title>[^<]*<\/title>/, "<title>Page not found | Glow Ventures</title>")
  .replace(/<meta name="robots" content="[^"]*" \/>/, '<meta name="robots" content="noindex, follow" />')
  .replace(/\s*<link rel="canonical" href="[^"]*" \/>/, "")
  .replace(EMPTY_ROOT, `<div id="root">${notFound}</div>`));

// Build-only files: never deploy them.
await rm(ssrDir, { recursive: true, force: true });
await rm(`${dist}.vite`, { recursive: true, force: true });
console.log(`Prerendered ${Object.keys(publicPages).length} routes into ${count} HTML files.`);
