// Grid posts are priced per line (3 posts) or per single post. Every price on screen must carry
// the unit of the mode it came from, and the client estimate must match the server's modes.
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { getPriceHint, createOrderItem, getItemEstimate, formatCurrency } from "../src/pages/new-order/pricing.js";

const require = createRequire(import.meta.url);
const { getGridPostPricingModes, resolveGridPostPricingMode } = require("../../server/utils/gridPostPricing.js");

const service = (basePrice) => {
  const base = { _id: "svc-grid", slug: "social-media-grid-posts", name: "Social media grid posts", basePrice, pricingType: "per_unit", unit: "line" };
  return { ...base, pricingModes: getGridPostPricingModes(base) };
};

test("the catalog label pairs each price with its own unit", () => {
  const label = getPriceHint(service(6000));
  assert.equal(label, `${formatCurrency(2000)} per post · ${formatCurrency(6000)} per line (3 posts)`);
  assert.doesNotMatch(label, /2,000 per line/);
});

test("no label when the service has no price", () => {
  assert.equal(getPriceHint(service(0)), null);
});

test("line is the default, and both modes estimate what the server charges", () => {
  const svc = service(6000);
  const item = createOrderItem(svc);
  assert.equal(item.formData.pricingMode, "line");
  for (const [mode, quantity] of [["line", 1], ["line", 2], ["single_post", 1], ["single_post", 4]]) {
    const next = { ...item, formData: { ...item.formData, pricingMode: mode, quantity } };
    const server = resolveGridPostPricingMode(svc, mode);
    assert.equal(getItemEstimate(next), server.unitPrice * quantity, `${mode} × ${quantity}`);
  }
});
