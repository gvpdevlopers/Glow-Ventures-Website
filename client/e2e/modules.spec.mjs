import { test, expect } from "@playwright/test";
import { login, url, watchErrors } from "./helpers.mjs";

test("Relay Desk lists requests, and its dialog dims the whole hub", async ({ page }) => {
  const watch = watchErrors(page);
  await login(page, "staff");
  await page.goto(url("/m/relay"));
  const frame = page.frameLocator('iframe[src*="/hub-apps/relay"]');
  await expect(frame.getByRole("heading", { name: "Request queue" })).toBeVisible();
  await expect(frame.getByRole("button", { name: /Open request 700100/ })).toBeVisible();

  await frame.getByRole("button", { name: /new request/i }).click();
  await expect(frame.getByRole("dialog", { name: "New support request" })).toBeVisible();
  await expect(page.locator(".hub-shell--frame-modal")).toHaveCount(1);
  await frame.locator("body").press("Escape");
  await expect(page.locator(".hub-shell--frame-modal")).toHaveCount(0);
  watch.check();
});

test("Ctrl K also works from inside a module frame", async ({ page }) => {
  await login(page, "staff");
  await page.goto(url("/m/relay"));
  const frame = page.frameLocator('iframe[src*="/hub-apps/relay"]');
  await frame.getByRole("heading", { name: "Request queue" }).click();
  await page.keyboard.press("Control+k");
  await expect(page.locator(".hub-palette, [role=dialog]").first()).toBeVisible();
});

test("Cash Book records an expense and shows it in entries", async ({ page }) => {
  await login(page, "staff");
  await page.goto(url("/m/cashbook"));
  const frame = page.frameLocator('iframe[src*="/hub-apps/cashbook"]');
  await expect(frame.getByRole("heading", { level: 1 })).toBeVisible();
  await frame.locator('[data-act="sheet"][data-k="expense"]:visible').first().click();
  await frame.locator("#fAmt").fill("275");
  await frame.locator("#fNote").fill("E2E courier test");
  await frame.locator("#fSave").click();
  // Spending more than the cash in hand asks for a second tap to confirm.
  if (await frame.getByRole("button", { name: "Save anyway" }).isVisible()) await frame.getByRole("button", { name: "Save anyway" }).click();
  await expect(frame.locator("#fSave")).toHaveCount(0);
  await page.goto(url("/m/cashbook/entries"));
  await expect(frame.getByText("E2E courier test")).toBeVisible();
});

test("the shared date picker sets a date with the keyboard", async ({ page }) => {
  await login(page, "owner");
  await page.goto(url("/admin/activity"));
  const from = page.locator(".date-field__input").first();
  await from.click();
  await expect(page.locator(".date-pop")).toBeVisible();
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("Enter");
  await expect(page.locator(".date-pop")).toHaveCount(0);
  await expect(from).toHaveAttribute("data-date-value", /^\d{4}-\d{2}-\d{2}$/);
  await expect(from).toBeFocused();
});
