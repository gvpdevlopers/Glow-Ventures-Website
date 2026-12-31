import { test, expect } from "@playwright/test";
import { login, url, watchErrors } from "./helpers.mjs";

test("every main admin page opens without errors", async ({ page }) => {
  test.setTimeout(90_000); // eleven full page loads on the dev server
  const watch = watchErrors(page);
  await login(page, "owner");
  for (const path of ["/admin", "/admin/orders", "/admin/services", "/admin/packages", "/admin/coupons", "/admin/users", "/admin/cod", "/admin/contact-submissions", "/admin/modules", "/admin/activity", "/hub"]) {
    await page.goto(url(path));
    await expect(page.getByRole("heading", { level: 1 }), path).toBeVisible();
  }
  watch.check();
});

test("Ctrl K opens quick search and goes to the chosen page", async ({ page }) => {
  await login(page, "owner");
  await page.keyboard.press("Control+k");
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await page.keyboard.type("Orders");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/admin\/orders$/);
  await expect(dialog).toHaveCount(0);
});

test("the theme switch is remembered and module frames follow it", async ({ page }) => {
  await login(page, "owner", { theme: "light" });
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await page.getByRole("button", { name: /switch to dark theme/i }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.goto(url("/m/support"));
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  const frame = page.frameLocator('iframe[src*="/hub-apps/support"]');
  await expect(frame.locator("html")).toHaveClass(/\bdark\b/);
});
