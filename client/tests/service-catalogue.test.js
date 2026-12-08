import test from "node:test";
import assert from "node:assert/strict";
import { catalogueGroups, getCatalogueGroup, resolveCatalogueCategory } from "../src/components/public/services/serviceCatalogue.js";

test("existing category URLs still resolve without inventing catalogue groups", () => {
  assert.equal(catalogueGroups.length, 4);
  assert.equal(resolveCatalogueCategory("pr"), "marketing");
  assert.equal(resolveCatalogueCategory("advertising"), "marketing");
  for (const key of ["marketing", "seo", "content", "development"]) assert.equal(resolveCatalogueCategory(key), key);
  assert.equal(resolveCatalogueCategory("unpublished-offering"), null);
});

test("public scope takes precedence over legacy ordering permissions", () => {
  const legacy = { serviceGroup: "content" };
  assert.equal(getCatalogueGroup({ ...legacy, name: "Ads", category: "Advertising" }), "marketing");
  assert.equal(getCatalogueGroup({ ...legacy, name: "Social Media Profile Management", category: "Social Media" }), "marketing");
  assert.equal(getCatalogueGroup({ ...legacy, name: "Social Media Grid Posts", category: "Social Media" }), "content");
  assert.equal(getCatalogueGroup({ ...legacy, name: "Festival Stories - Animated Graphics", category: "Social Media" }), "content");
  assert.equal(getCatalogueGroup({ ...legacy, name: "Visual Content - Reels", category: "Visual Content" }), "content");
  assert.equal(getCatalogueGroup({ ...legacy, name: "Google Business Profile SEO & Reviews", category: "SEO" }), "seo");
});

test("verified PR and web records are discoverable; unknown scope is not invented", () => {
  assert.equal(getCatalogueGroup({ name: "Press release", category: "Public Relations" }), "marketing");
  assert.equal(getCatalogueGroup({ name: "WordPress Website", category: "Development" }), "development");
  assert.equal(getCatalogueGroup({ name: "Website Speed & Performance", category: "SEO" }), "seo");
  assert.equal(getCatalogueGroup({ name: "Unclassified", category: "Other", serviceGroup: "content" }), null);
});
