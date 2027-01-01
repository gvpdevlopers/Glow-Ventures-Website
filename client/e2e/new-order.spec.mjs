import { test, expect } from "@playwright/test";
import { login, url, watchErrors } from "./helpers.mjs";

test("a client places a cash order and the team sees it", async ({ page, browser }) => {
  const watch = watchErrors(page);
  await login(page, "client");
  await page.goto(url("/dashboard/new-order"));
  // New order runs in three stages (owner decision D6): choose, brief, review and pay.
  // The test accounts have no packages, so New order opens on the services without the package choice.
  await expect(page.getByText("How would you like to order?")).toHaveCount(0);
  await page.getByText("Keyword Research", { exact: true }).first().click();
  await page.getByRole("button", { name: "Continue to brief and options" }).first().click();

  await page.getByLabel(/Products, services and target audience/).fill("Organic tea for cafés in Pune and Mumbai.");
  await page.getByLabel(/Target locations and languages/).fill("Pune, Mumbai · English and Marathi");
  await page.getByRole("button", { name: /^Continue to review/ }).first().click();

  const summary = page.locator("aside").filter({ has: page.getByRole("button", { name: "Place order" }) });
  await page.getByRole("button", { name: /^Cash Payment/ }).click();
  await summary.getByRole("button", { name: "Place order" }).click();
  await expect(page.getByRole("heading", { name: "Order placed successfully" })).toBeVisible();
  const orderNumber = (await page.getByText(/GV-\d+-\d+/).first().textContent()).match(/GV-\d+-\d+/)[0];
  watch.check();

  const admin = await browser.newPage();
  await login(admin, "owner");
  await admin.goto(url("/admin/orders"));
  await admin.getByPlaceholder(/search/i).first().fill(orderNumber);
  await expect(admin.getByRole("link", { name: new RegExp(orderNumber) }).first()).toBeVisible();
  await admin.goto(url("/admin/cod"));
  await expect(admin.getByRole("link", { name: orderNumber })).toBeVisible();
  await admin.close();
});
