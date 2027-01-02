import { test, expect } from "@playwright/test";
import { login, url, watchErrors } from "./helpers.mjs";

test("SMM Support lists requests, and its dialog dims the whole hub", async ({ page }) => {
  const watch = watchErrors(page);
  await login(page, "staff");
  await page.goto(url("/m/support"));
  const frame = page.frameLocator('iframe[src*="/hub-apps/support"]');
  await expect(frame.getByRole("heading", { name: "Requests" })).toBeAttached();
  await expect(frame.getByRole("button", { name: /Open request for order 700100/ })).toBeVisible();

  await frame.getByRole("button", { name: /log request/i }).click();
  await expect(frame.getByRole("dialog", { name: "Log a support request" })).toBeVisible();
  await expect(page.locator(".hub-shell--frame-modal")).toHaveCount(1);
  await frame.locator("body").press("Escape");
  await expect(page.locator(".hub-shell--frame-modal")).toHaveCount(0);
  watch.check();
});

test("Ctrl K also works from inside a module frame", async ({ page }) => {
  await login(page, "staff");
  await page.goto(url("/m/support"));
  const frame = page.frameLocator('iframe[src*="/hub-apps/support"]');
  // Click inside the frame so it has focus, as a person would before pressing the shortcut.
  await frame.locator("main, body").first().click({ position: { x: 20, y: 20 } });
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
  await page.getByRole("button", { name: "Add keyword" }).first().click();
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
  await expect(frame.getByRole("heading", { name: "Add accounts", level: 1 })).toBeAttached();
  await frame.getByRole("group", { name: "Platform" }).getByRole("button", { name: "Instagram" }).click();
  await frame.locator("#ctr-add-name").fill("E2E Insta");
  await frame.locator("#ctr-add-username").fill("e2e_insta_account");
  await frame.locator("#ctr-add-userId").fill("9100200300");
  await frame.locator("#ctr-add-password").fill("not-a-real-password");
  await frame.locator("#ctr-add-link").fill("https://www.instagram.com/e2e_insta_account/");
  await frame.getByRole("button", { name: "Add account", exact: true }).click();
  await expect(frame.getByText("Added user ID 9100200300.")).toBeVisible();
  await page.goto(url("/m/ctr/instagram"));
  // The account sheet shows each field in its own column, as text or as an editable field.
  await expect(frame.locator("table").first()).toBeVisible();
  await expect.poll(() => frame.locator("table").first().evaluate((table) => [table.innerText, ...[...table.querySelectorAll("input")].map((input) => input.value)].join(" "))).toContain("e2e_insta_account");
});

test("an SMM Support request shows its details beside the queue", async ({ page }) => {
  await login(page, "staff");
  await page.goto(url("/m/support"));
  const frame = page.frameLocator('iframe[src*="/hub-apps/support"]');
  // The detail panel beside the queue follows the row you pick.
  await frame.getByRole("button", { name: /Open request for order 700100/ }).click();
  await expect(frame.getByText("Order #700100")).toBeVisible();
  await frame.getByRole("button", { name: /Open request for order 700101/ }).click();
  await expect(frame.getByText("Order #700101")).toBeVisible();
  await expect(frame.getByRole("button", { name: "Open request", exact: true })).toBeVisible();
});

test("SMM Support: log a request like a sheet row, work it, close it and its flag", async ({ page }) => {
  const watch = watchErrors(page);
  await login(page, "staff");
  await page.goto(url("/m/support"));
  const frame = page.frameLocator('iframe[src*="/hub-apps/support"]');
  await frame.getByRole("button", { name: /log request/i }).click();
  const dialog = frame.getByRole("dialog", { name: "Log a support request" });
  // Order ID, issue and source are all it needs; the panel lookup is optional (no key in tests).
  await dialog.getByLabel("Order ID").fill("555001");
  await dialog.getByRole("radio", { name: "Zero start count" }).click();
  await dialog.getByRole("radio", { name: "Ticket" }).click();
  await dialog.getByRole("button", { name: "Log request", exact: true }).click();
  await expect(dialog).toBeHidden();

  // The request opens; who logged it is shown to everyone.
  const sheet = frame.getByRole("dialog").filter({ hasText: "Order #555001" });
  await expect(sheet.getByText(/Logged by/)).toBeVisible();
  await sheet.getByRole("button", { name: "Send to admin" }).click();
  await expect(sheet.getByText("Sent to admin").first()).toBeVisible();
  await sheet.getByRole("button", { name: "Raise with provider" }).click();
  await sheet.getByRole("radio", { name: "Customer informed" }).click();
  await expect(sheet.getByText("Flag: Customer informed")).toBeVisible();
  await sheet.getByRole("radio", { name: "Made partial" }).click();
  await sheet.getByLabel(/Amount refunded/).fill("2.5");
  await sheet.getByRole("button", { name: "Close as made partial" }).click();
  await expect(sheet).toBeHidden();

  // A second log of the same open issue is caught... here it is closed, so it goes through.
  await frame.getByRole("button", { name: /log request/i }).click();
  await dialog.getByLabel("Order ID").fill("555001");
  await dialog.getByRole("radio", { name: "Zero start count" }).click();
  await dialog.getByRole("button", { name: "Log request", exact: true }).click();
  await expect(dialog).toBeHidden();
  await frame.locator("body").press("Escape");
  await frame.getByRole("button", { name: /log request/i }).click();
  await dialog.getByLabel("Order ID").fill("555001");
  await dialog.getByRole("radio", { name: "Zero start count" }).click();
  await dialog.getByRole("button", { name: "Log request", exact: true }).click();
  await expect(dialog.getByText(/already has an open zero start count request/)).toBeVisible();
  await dialog.getByRole("button", { name: "Cancel" }).click();

  // Filter by who added it.
  await frame.getByRole("tab", { name: /All requests/ }).click();
  await frame.getByRole("combobox", { name: "Filter by who added it" }).click();
  await frame.getByRole("option", { name: "Added by me" }).click();
  await expect(frame.getByRole("button", { name: /Open request for order 555001/ }).first()).toBeVisible();
  watch.check();
});

test("ETF adds mailboxes grouped by domain, and explains that Google isn't connected yet", async ({ page }) => {
  const watch = watchErrors(page);
  await login(page, "owner");
  await page.goto(url("/m/etf"));
  await expect(page.getByText("Mail isn't connected yet")).toBeVisible();
  await page.getByRole("link", { name: "Open Email accounts" }).click();
  await expect(page).toHaveURL(/\/m\/etf\/accounts$/);
  await expect(page.getByRole("heading", { name: "Connect Google" })).toBeVisible();

  await page.getByRole("button", { name: "Add mailboxes" }).first().click();
  const sheet = page.getByRole("dialog", { name: "Add mailboxes" });
  await sheet.getByLabel("Addresses").fill("Sales@alpha-e2e.com, help@alpha-e2e.com\nhello@beta-e2e.in");
  await sheet.getByRole("button", { name: "Add mailboxes" }).click();
  await expect(sheet).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "alpha-e2e.com" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "beta-e2e.in" })).toBeVisible();
  await expect(page.getByText("sales@alpha-e2e.com")).toBeVisible();
  // Without the Google key, testing is switched off rather than failing.
  await expect(page.getByRole("button", { name: "Test connection" }).first()).toBeDisabled();

  // Reply times are set here, for Overdue, Follow up and Reports.
  await page.getByLabel(/overdue after/).fill("6");
  await page.getByRole("button", { name: "Save times" }).click();
  await expect(page.getByRole("button", { name: "Save times" })).toHaveCount(0);

  await page.getByRole("button", { name: "Remove hello@beta-e2e.in" }).click();
  await page.getByRole("dialog", { name: "Remove this mailbox?" }).getByRole("button", { name: "Remove" }).click();
  await expect(page.getByRole("heading", { name: "beta-e2e.in" })).toHaveCount(0);
  watch.check();
});

test("ETF saved replies and reports open for the team", async ({ page }) => {
  const watch = watchErrors(page);
  await login(page, "owner");
  await page.goto(url("/m/etf/templates"));
  await page.getByRole("button", { name: "New saved reply" }).click();
  const sheet = page.getByRole("dialog", { name: "New saved reply" });
  await sheet.getByLabel("Name").fill("Price list e2e");
  await sheet.getByLabel("Text").fill("Hi {client_first_name}, here is our price list.");
  await sheet.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("button", { name: /Price list e2e/ })).toBeVisible();

  await page.goto(url("/m/etf/reports"));
  await expect(page.getByRole("heading", { name: "By mailbox" })).toBeVisible();
  await expect(page.getByText("No client emails in this period")).toBeVisible();
  watch.check();
});
