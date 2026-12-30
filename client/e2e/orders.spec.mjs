import { test, expect } from "@playwright/test";
import { login, url } from "./helpers.mjs";

test("the admin order list pages, searches and opens an order", async ({ page }) => {
  await login(page, "owner");
  await page.goto(url("/admin/orders"));
  const pager = page.getByRole("navigation", { name: "orders pages" });
  // Other tests may add orders first, so only the page sizes are fixed.
  await expect(pager).toContainText(/1–25 of (3\d) orders/);
  await pager.getByRole("button", { name: "Page 2" }).click();
  await expect(pager).toContainText(/26–3\d of 3\d orders/);

  await page.getByPlaceholder(/search/i).first().fill("GV-E2E-1007");
  await expect(pager).toContainText("1–1 of 1 orders");
  // A row opens a preview first; "Open order" goes to the full order page.
  await page.getByRole("link", { name: /GV-E2E-1007/ }).first().click();
  const preview = page.getByRole("dialog", { name: "GV-E2E-1007" });
  await expect(preview).toBeVisible();
  await preview.getByRole("link", { name: "Open order" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "GV-E2E-1007" })).toBeVisible();
});

test("an admin status change shows up for the client", async ({ page, browser }) => {
  await login(page, "owner");
  await page.goto(url("/admin/orders"));
  await page.getByPlaceholder(/search/i).first().fill("GV-E2E-1000");
  await page.getByRole("link", { name: /GV-E2E-1000/ }).first().click();
  await page.getByRole("dialog", { name: "GV-E2E-1000" }).getByRole("link", { name: "Open order" }).click();
  await page.getByRole("combobox", { name: "Order status" }).click();
  await page.getByRole("option", { name: "Completed" }).click();
  // Status changes save at once with Undo (owner decision D3); the save lands when the Undo toast ends.
  await expect(page.getByText("GV-E2E-1000 moved to Completed.")).toBeVisible();
  await expect(page.getByText("GV-E2E-1000 moved to Completed.")).toHaveCount(0, { timeout: 15_000 });
  await page.reload();
  await expect(page.getByRole("combobox", { name: "Order status" })).toContainText("Completed");

  const client = await browser.newPage();
  await login(client, "client");
  await client.goto(url("/dashboard/orders"));
  const row = client.locator("text=GV-E2E-1000").first().locator("xpath=ancestor::*[contains(@class,'grid')][1]");
  await expect(row).toContainText("Completed");
  await client.close();
});
