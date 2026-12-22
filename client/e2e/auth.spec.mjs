import { test, expect } from "@playwright/test";
import { login, url, accounts } from "./helpers.mjs";

test("a wrong password is refused with a clear message", async ({ page }) => {
  await page.goto(url("/login"));
  await page.locator("#login-identifier").fill(accounts().owner);
  await page.locator("#login-password").fill("not-the-password");
  await page.locator("button[type=submit]").click();
  await expect(page.getByText("Invalid username/email or password.")).toBeVisible();
  await expect(page).toHaveURL(/\/login/);
});

for (const [role, home] of [["owner", "/admin"], ["staff", "/staff"], ["viewer", "/hub"], ["client", "/dashboard"]]) {
  test(`${role} lands on ${home} after signing in`, async ({ page }) => {
    await login(page, role);
    await expect(page).toHaveURL(new RegExp(`${home}$`));
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  });
}

test("signed-out visitors are sent to the login page", async ({ page }) => {
  await page.goto(url("/admin/orders"));
  await expect(page).toHaveURL(/\/login/);
});

test("logging out ends the session", async ({ page }) => {
  await login(page, "client");
  await page.locator(".hub-user button").first().click();
  await page.getByRole("button", { name: "Log out" }).click();
  await expect(page).not.toHaveURL(/\/dashboard/);
  await page.goto(url("/dashboard"));
  await expect(page).toHaveURL(/\/login/);
});
