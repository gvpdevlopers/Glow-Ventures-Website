import { test, expect } from "@playwright/test";
import { login, url, watchErrors } from "./helpers.mjs";

test("an admin places a cash order for a client, and it lands on the client's account", async ({ page, browser }) => {
  const watch = watchErrors(page);
  await login(page, "owner");
  await page.goto(url("/admin/orders"));
  await page.getByRole("link", { name: "New order" }).click();
  await page.getByRole("searchbox", { name: "Search clients" }).fill("E2E Client");
  await page.getByRole("list", { name: "Clients" }).getByRole("button").first().click();
  await expect(page.getByRole("status").filter({ hasText: "Placing an order for" })).toContainText("E2E Client");

  // The test accounts have no packages, so New order opens on the services without the package choice.
  await expect(page.getByText("How would you like to order?")).toHaveCount(0);
  await page.getByText("Keyword Research", { exact: true }).first().click();
  await page.getByRole("button", { name: "Continue to brief and options" }).first().click();
  await page.getByLabel(/Products, services and target audience/).fill("Placed by the team for the client.");
  await page.getByLabel(/Target locations and languages/).fill("Pune");
  await page.getByRole("button", { name: /^Continue to review/ }).first().click();

  const summary = page.locator("aside").filter({ has: page.getByRole("button", { name: "Place order" }) });
  // Only the client can pay online, and drafts would show in the client's own list.
  await expect(page.getByRole("button", { name: /^Pay Online/ })).toHaveCount(0);
  await expect(page.getByRole("button", { name: /Save draft/ })).toHaveCount(0);
  await page.getByRole("button", { name: /^Cash Payment/ }).click();
  await summary.getByRole("button", { name: "Place order" }).click();
  await expect(page.getByRole("heading", { name: "Order placed successfully" })).toBeVisible();
  const orderNumber = (await page.getByText(/GV-\d+-\d+/).first().textContent()).match(/GV-\d+-\d+/)[0];
  await page.getByRole("link", { name: "View order" }).click();
  await expect(page).toHaveURL(/\/admin\/orders\/[a-f\d]{24}$/);
  await expect(page.getByRole("heading", { level: 1 })).toContainText(orderNumber);
  watch.check();

  const client = await browser.newPage();
  await login(client, "client");
  await client.goto(url("/dashboard/orders"));
  await expect(client.getByText(orderNumber).first()).toBeVisible();
  await client.close();
});
