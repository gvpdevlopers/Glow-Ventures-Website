import { test, expect } from "@playwright/test";
import { login, url, watchErrors } from "./helpers.mjs";

// Every dashboard and module page must fit a phone and a tablet without scrolling sideways.
// Wide tables may scroll inside their own box; the page itself never does.
const PAGES = [
  "/admin", "/admin/orders", "/admin/services", "/admin/packages", "/admin/coupons", "/admin/users",
  "/admin/users/new", "/admin/cod", "/admin/contact-submissions", "/admin/modules", "/admin/activity",
  "/m/ranking", "/m/ranking/ranking-tracker", "/m/ranking/keywords", "/m/ranking/automation", "/m/ranking/analytics",
  "/m/support", "/m/cashbook", "/m/cashbook/entries", "/m/ctr", "/m/ctr/add-accounts", "/m/ctr/instagram", "/m/ctr/tasks",
];
const SIZES = [{ width: 375, height: 812 }, { width: 768, height: 1024 }];

/** How far the page (and each module frame inside it) reaches past the right edge, in pixels. */
async function overflow(page) {
  const measure = () => document.documentElement.scrollWidth - document.documentElement.clientWidth;
  const results = [{ where: "page", by: await page.evaluate(measure) }];
  for (const frame of page.frames()) {
    if (frame === page.mainFrame()) continue;
    const by = await frame.evaluate(measure).catch(() => 0);
    results.push({ where: frame.url().replace(/^.*\/hub-apps\//, ""), by });
  }
  return results.filter((item) => item.by > 1);
}

for (const size of SIZES) {
  test(`dashboard pages fit a ${size.width}px screen without sideways scrolling`, async ({ page }) => {
    test.setTimeout(120_000);
    const watch = watchErrors(page);
    await page.setViewportSize(size);
    await login(page, "owner");
    const problems = [];
    for (const path of PAGES) {
      await page.goto(url(path));
      if (path.startsWith("/m/") && !path.startsWith("/m/ranking")) {
        // Relay, CTR and Cash Book run in a frame with their own heading. Tab pages keep that title for
        // screen readers only, so wait for it to be there rather than seen.
        await expect(page.frameLocator(".hub-main iframe").getByRole("heading").first(), `heading on ${path}`).toBeAttached({ timeout: 20_000 });
        await page.waitForTimeout(500);
      } else {
        await expect(page.locator(".hub-main").getByRole("heading").first(), `heading on ${path}`).toBeVisible();
      }
      for (const item of await overflow(page)) problems.push(`${path} (${item.where}) is ${item.by}px too wide`);
    }
    expect(problems).toEqual([]);
    watch.check();
  });
}

test("on a phone, an odd number of key figures leaves no empty half-tile", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await login(page, "client");
  const tiles = page.locator(".dash-stats").first().locator(".dash-stats__item");
  const count = await tiles.count();
  test.skip(count % 2 === 0, "this account's dashboard shows an even number of figures");
  const strip = await page.locator(".dash-stats").first().boundingBox();
  const last = await tiles.last().boundingBox();
  expect(Math.abs(last.width - strip.width)).toBeLessThan(3);
});
