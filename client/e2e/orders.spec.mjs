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
  await page.getByRole("link", { name: /GV-E2E-1007/ }).first().click();
  await expect(page.getByRole("heading", { level: 1, name: "GV-E2E-1007" })).toBeVisible();
});

test("an admin status change shows up for the client", async ({ page, browser }) => {
  await login(page, "owner");
  await page.goto(url("/admin/orders"));
  await page.getByPlaceholder(/search/i).first().fill("GV-E2E-1000");
  await page.getByRole("link", { name: /GV-E2E-1000/ }).first().click();
  await page.getByLabel("Order status").click();
  await page.getByRole("option", { name: "Completed" }).click();
  await expect(page.getByText("Order status updated successfully.")).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Order status")).toContainText("Completed");

  const client = await browser.newPage();
  await login(client, "client");
  await client.goto(url("/dashboard/orders"));
  const row = client.locator("text=GV-E2E-1000").first().locator("xpath=ancestor::*[contains(@class,'grid')][1]");
  await expect(row).toContainText("Completed");
  await client.close();
});
