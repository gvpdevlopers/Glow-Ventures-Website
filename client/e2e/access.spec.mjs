import { test, expect } from "@playwright/test";
import { login, url } from "./helpers.mjs";

test("a client cannot open admin pages", async ({ page }) => {
  await login(page, "client");
  await page.goto(url("/admin/orders"));
  await expect(page).not.toHaveURL(/\/admin\/orders/);
});

test("a view-only employee sees only their modules and no edit controls", async ({ page }) => {
  await login(page, "viewer");
  // The module list sits in the switcher next to the logo.
  await page.getByRole("button", { name: /switch module/ }).click();
  const nav = page.getByRole("navigation", { name: "Modules" });
  await expect(nav.getByText("SMM Support")).toBeVisible();
  await expect(nav.getByText("Cash Book")).toBeVisible();
  await expect(nav.getByText("Content")).toHaveCount(0);
  await page.goto(url("/m/support"));
  const frame = page.frameLocator('iframe[src*="/hub-apps/support"]');
  await expect(frame.getByRole("heading", { name: "Requests" })).toBeVisible();
  await expect(frame.getByRole("button", { name: /new request/i })).toHaveCount(0);
});
