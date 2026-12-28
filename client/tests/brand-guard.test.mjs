import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { formatCompactRupees } from "../src/utils/money.js";

// The Ink and tint brand lives in styles/hub-brand.css. Screens moved onto it must not bring their
// own colours back. Add each file here as a redesign phase moves it onto the brand layer.
const REDESIGNED = [
  "src/components/dash/brand.jsx",
  "src/pages/hub/BrandKit.jsx",
  "src/pages/hub/HubHome.jsx",
  "src/pages/hub/hub-home.css",
];

const read = (path) => readFileSync(fileURLToPath(new URL(`../${path}`, import.meta.url)), "utf8");
const HEX = /#[0-9a-fA-F]{3,8}\b/g;

test("redesigned screens use brand tokens, not their own colours", () => {
  for (const path of REDESIGNED) {
    const found = (read(path).match(HEX) || []).filter((value) => !/^#\d+$/.test(value) || value.length > 4);
    assert.deepEqual(found, [], `${path} has raw colours: ${found.join(", ")}`);
  }
});

test("module tints are marks, never text colour", () => {
  for (const path of ["src/styles/hub-brand.css", ...REDESIGNED]) {
    const source = read(path);
    assert.equal(/(^|[\s;{"'])color:\s*var\(--tint-/m.test(source), false, `${path} sets text colour to a module tint`);
    assert.equal(/\bcolor:\s*"var\(--tint-/.test(source), false, `${path} sets text colour to a module tint`);
  }
});

// Phase 9: pages moved onto the hub colour tokens (Tailwind utilities from index.css @theme).
const TOKEN_PAGES = [
  ...["AdminContactSubmissions", "AdminCoupons", "AdminCreateUser", "AdminDashboard", "AdminEditService", "AdminOrderDetails",
    "AdminOrders", "AdminPackages", "AdminServices", "AdminUserDetails", "AdminUsers", "CodManagement"].map((name) => `src/pages/admin/${name}.jsx`),
  "src/pages/hub/AdminActivity.jsx", "src/pages/hub/AdminModules.jsx", "src/pages/hub/BrandKit.jsx",
  "src/pages/Dashboard.jsx", "src/pages/OrderDetails.jsx", "src/components/OnlineOnlyRoute.jsx",
];
// Each of these has a token with the same light value, so a raw class here is a regression.
const HAS_TOKEN = /(?<![\w[-])(?:[a-z-]+:)*(?:text-zinc-(?:900|700|600|500|400)|bg-zinc-(?:50|100)|border-zinc-(?:200|300)|divide-zinc-200|text-red-600|bg-red-50|border-red-200)(?![\w-])|-\[var\(--color-/g;

test("moved pages use the colour-token utilities", () => {
  for (const path of TOKEN_PAGES) {
    const found = [...new Set(read(path).match(HAS_TOKEN) || [])];
    assert.deepEqual(found, [], `${path} has raw palette classes with a token: ${found.join(", ")}`);
  }
});

// Phase 9: module CSS moved onto the type scale (styles/hub-tokens.css) and the shared layer shadow.
const TOKEN_CSS = [
  "src/modules/ranking/index.css", "src/modules/ranking/control-states.css",
  ...["analytics", "automation", "imports", "keywords", "overview", "rankings", "search-console", "tracker", "tracking-history"].map((name) => `src/modules/ranking/pages/${name}.css`),
  "src/modules/ranking/components/chart-tooltip.css", "src/modules/ranking/components/custom-select.css",
  "src/modules/ctr/app/index.css", "src/modules/ctr/app/ui.css",
];

test("moved module CSS uses the type scale and no shadows of its own", () => {
  for (const path of TOKEN_CSS) {
    const source = read(path);
    const sizes = source.match(/font-size:\s*[\d.]+px/g) || [];
    assert.deepEqual(sizes, [], `${path} sets font sizes by hand`);
    // Allowed: tokens, focus rings and sticky-column edges (no vertical offset). Not allowed: raised layers.
    const raised = [...source.matchAll(/box-shadow:\s*([^;}]+)/g)].flatMap(([, value]) => value.split(/,(?![^(]*\))/))
      .filter((part) => /#[0-9a-f]{3,8}|rgba?\(/i.test(part) && /^\s*-?[\d.]+(?:px)?\s+-?[1-9][\d.]*px/.test(part));
    assert.deepEqual(raised, [], `${path} has its own raised shadow`);
  }
});

test("every module has a tint", () => {
  const source = read("src/styles/hub-brand.css");
  for (const key of ["content", "ranking", "ctr", "relay", "cashbook", "hr", "tasks"]) {
    assert.match(source, new RegExp(`--tint-m-${key}:`), `no tint for ${key}`);
  }
});

test("headline amounts read in lakh and crore", () => {
  assert.equal(formatCompactRupees(465000), "\u20b94.65L");
  assert.equal(formatCompactRupees(100000), "\u20b91L");
  assert.equal(formatCompactRupees(124000000), "\u20b912.4Cr");
  assert.equal(formatCompactRupees(85000), "\u20b985,000");
  assert.equal(formatCompactRupees(0), "\u20b90");
  assert.equal(formatCompactRupees(-250000), "\u2212\u20b92.5L");
  assert.equal(formatCompactRupees("1200000"), "\u20b912L");
});
