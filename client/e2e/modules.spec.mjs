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

test("Ranking adds a keyword and lists it", async ({ page }) => {
  const watch = watchErrors(page);
  await login(page, "owner");
  await page.goto(url("/m/ranking/keywords"));
  await page.locator(".keyword-toolbar").getByRole("button", { name: "Add keyword" }).click();
  const dialog = page.locator("dialog.keyword-dialog[open]");
  await expect(dialog).toBeVisible();
  await dialog.getByPlaceholder("Enter a keyword").fill("e2e ranking keyword");
  await dialog.locator(".platform-option input[type=checkbox]").first().check();
  await dialog.getByRole("button", { name: "Add keyword" }).click();
  await expect(page.locator("dialog.keyword-dialog[open]")).toHaveCount(0);
  await expect(page.locator(".keyword-table").getByText("e2e ranking keyword")).toBeVisible();
  watch.check();
});

test("CTR Monitor adds an Instagram account and lists it", async ({ page }) => {
  await login(page, "owner");
  await page.goto(url("/m/ctr/add-accounts"));
  const frame = page.frameLocator('iframe[src*="/hub-apps/ctr"]');
  await expect(frame.getByRole("heading", { name: "Add CTR Accounts" })).toBeVisible();
  await frame.locator('input[name="name"]').fill("E2E Insta");
  await frame.locator('input[name="username"]').fill("e2e_insta_account");
  await frame.locator('input[name="userId"]').fill("9100200300");
  await frame.locator('input[name="password"]').fill("not-a-real-password");
  await frame.locator('input[name="link"]').fill("https://www.instagram.com/e2e_insta_account/");
  await frame.getByRole("button", { name: "Add Account" }).click();
  await expect(frame.getByText("Account added successfully")).toBeVisible();
  await page.goto(url("/m/ctr/instagram"));
  // The list shows each account in editable fields.
  await expect(frame.locator("table input").first()).toBeVisible();
  const values = await frame.locator("table input").evaluateAll((inputs) => inputs.map((input) => input.value));
  expect(values).toContain("e2e_insta_account");
});

test("a Relay request opens in a side panel that slides away on close", async ({ page }) => {
  await login(page, "staff");
  await page.goto(url("/m/relay"));
  const frame = page.frameLocator('iframe[src*="/hub-apps/relay"]');
  await frame.getByRole("button", { name: /Open request 700100/ }).click();
  const panel = frame.getByRole("dialog");
  await expect(panel).toBeVisible();
  await expect(panel.getByText("700100").first()).toBeVisible();
  await frame.locator("body").press("Escape");
  await expect(frame.getByRole("dialog")).toHaveCount(0);
});
