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
