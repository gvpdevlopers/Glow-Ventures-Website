// Automated accessibility checks (axe, WCAG A/AA) on the dashboards, in both themes.
// Module frames (Relay, CTR, Cash Book) are checked inside their own documents.
import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { login, url, ids } from "./helpers.mjs";

const PAGES = {
  owner: ["/admin", "/admin/orders", () => `/admin/orders/${ids().order}`, "/admin/services", "/admin/packages", "/admin/coupons",
    "/admin/users", "/admin/cod", "/admin/contact-submissions", "/admin/modules", "/admin/activity", "/hub", "/m/ranking"],
  staff: ["/staff", "/staff/orders"],
  client: ["/dashboard", "/dashboard/orders", () => `/dashboard/orders/${ids().order}`, "/dashboard/new-order"],
};

async function audit(page) {
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(300);
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  return results.violations.filter((v) => ["serious", "critical"].includes(v.impact))
    .map((v) => `${v.id}: ${v.nodes.slice(0, 3).map((n) => n.target.join(" ")).join(" | ")}`);
}

for (const theme of ["light", "dark"]) {
  for (const [role, paths] of Object.entries(PAGES)) {
    test(`${role} pages pass accessibility checks (${theme})`, async ({ page }) => {
      test.setTimeout(240_000);
      await page.emulateMedia({ reducedMotion: "reduce" });
      await login(page, role, { theme });
      const report = [];
      for (const entry of paths) {
        const path = typeof entry === "function" ? entry() : entry;
        await page.goto(url(path));
        await expect(page.locator(".hub-main").getByRole("heading", { level: 1 }), path).toBeVisible();
        for (const line of await audit(page)) report.push(`${path} ${line}`);
      }
      expect(report).toEqual([]);
    });
  }

  test(`module frames pass accessibility checks (${theme})`, async ({ page }) => {
    test.setTimeout(240_000);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await login(page, "owner", { theme });
    const report = [];
    for (const [path, file] of [["/m/support", "support.html"], ["/m/cashbook", "cashbook.html"], ["/m/ctr", "ctr.html"]]) {
      await page.goto(url(path));
      await page.locator(`iframe[src*="/hub-apps/${file}"]`).waitFor();
      await page.waitForLoadState("networkidle");
      await page.waitForTimeout(800);
      // AxeBuilder follows same-origin frames from the top page.
      const results = await new AxeBuilder({ page }).include(`iframe[src*="/hub-apps/${file}"]`).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
      for (const v of results.violations.filter((x) => ["serious", "critical"].includes(x.impact))) {
        report.push(`${path} ${v.id}: ${v.nodes.slice(0, 3).map((n) => n.target.join(" ")).join(" | ")}`);
      }
    }
    expect(report).toEqual([]);
  });
}
