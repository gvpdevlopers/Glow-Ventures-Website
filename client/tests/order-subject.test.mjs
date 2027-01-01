import test from "node:test";
import assert from "node:assert/strict";
import { orderSubject } from "../src/utils/orderResources.js";

test("order subject comes only from the brief", () => {
  assert.equal(orderSubject({ formData: { business_name: "Riya Cakes", url: "https://x.com" } }), "Riya Cakes");
  assert.equal(orderSubject({ items: [{ formData: { websiteUrl: "https://www.shop.example.in/a" } }] }), "shop.example.in");
  assert.equal(orderSubject({ items: [{ formData: { reels: [{ url: "https://insta.example/p/1" }] } }] }), "insta.example");
  assert.equal(orderSubject({ formData: { assets: "https://drive.google.com/x", requirements: "Long text" } }), "");
  assert.equal(orderSubject({ formData: { url: "javascript:alert(1)" } }), "");
  assert.equal(orderSubject({}), "");
});
