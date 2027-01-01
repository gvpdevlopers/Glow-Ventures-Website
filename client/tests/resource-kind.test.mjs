import test from "node:test";
import assert from "node:assert/strict";
import { resourceKind } from "../src/utils/orderResources.js";

test("direct HTTPS image and video files can be previewed", () => {
  assert.equal(resourceKind("https://cdn.example.com/a/post.JPG").kind, "image");
  assert.equal(resourceKind("https://cdn.example.com/reel.mp4?v=2").kind, "video");
});

test("plain HTTP media and pages that show media stay links", () => {
  assert.deepEqual(resourceKind("http://example.com/post.png"), { kind: "file", type: "Image", host: "example.com" });
  assert.equal(resourceKind("https://drive.google.com/file/d/abc/view").type, "Google Drive");
  assert.equal(resourceKind("https://www.youtube.com/watch?v=x").kind, "link");
  assert.equal(resourceKind("https://example.com/report.pdf").type, "PDF");
});

test("unsafe or invalid addresses give nothing", () => {
  assert.equal(resourceKind("javascript:alert(1)"), null);
  assert.equal(resourceKind("https://user:pw@example.com/a.png"), null);
  assert.equal(resourceKind(""), null);
});
