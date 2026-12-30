import { test, expect } from "@playwright/test";
import { login } from "./helpers.mjs";

test("on a phone the menu opens, navigates and closes", async ({ page }) => {
  await login(page, "client");
  // On a phone the menu sits in the bottom tab bar.
  const menu = page.getByRole("button", { name: "Menu", exact: true });
  await expect(menu).toBeVisible();
  await menu.click();
  await page.locator(".hub-sidebar").getByRole("link", { name: "Orders" }).click();
  await expect(page).toHaveURL(/\/dashboard\/orders$/);
  await expect(page.locator(".hub-sidebar[data-open]")).toHaveCount(0);
  const width = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(width, "no sideways scrolling").toBeLessThanOrEqual(390);
});
