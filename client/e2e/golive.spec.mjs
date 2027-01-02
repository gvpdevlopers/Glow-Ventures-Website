// Go-live journeys: what the team does on a normal day, end to end, on the disposable stack.
// An admin adds a new employee with only the modules they need; that person signs in, sees only those
// modules and works a task; HR moves a candidate through stages; Cash Book hands cash to a team member.
import { test, expect } from "@playwright/test";
import { login, url, watchErrors, sessionCookie } from "./helpers.mjs";

// One run makes one new person; a fresh stack every run keeps the name free.
const tester = { name: "Go Live Tester", email: "golive.tester@e2e.invalid", username: "golive.tester", password: "GoLive-test-2027" };
const taskTitle = "Go-live check: post the January reel";

test.describe.configure({ mode: "serial" });

test("an admin adds an employee with only CTR Monitor and Tasks", async ({ page }) => {
  const watch = watchErrors(page);
  await login(page, "owner");
  await page.goto(url("/admin/users/new"));
  await page.locator("#name").fill(tester.name);
  await page.locator("#email").fill(tester.email);
  await page.locator("#username").fill(tester.username);
  await page.locator("#password").fill(tester.password);
  await page.getByRole("combobox", { name: "Role" }).click();
  await page.getByRole("option", { name: "Staff" }).click();
  // New staff start with Content ticked; this person gets only CTR Monitor and Tasks, both at Edit.
  await page.getByRole("checkbox", { name: /^Content/ }).uncheck();
  await page.getByRole("checkbox", { name: /^CTR Monitor/ }).check();
  await page.getByRole("checkbox", { name: /^Tasks/ }).check();
  for (const name of ["CTR Monitor", "Tasks"]) {
    await page.getByRole("combobox", { name: `${name} access level` }).click();
    await page.getByRole("option", { name: "Can edit" }).click();
  }
  await page.getByRole("button", { name: "Add person" }).click();
  await expect(page.getByText("Person added.")).toBeVisible();
  await page.waitForURL(/\/admin\/users$/);
  await expect(page.getByText(tester.name).first()).toBeVisible();
  watch.check();
});

test("the new employee signs in and sees only their two modules", async ({ browser }) => {
  const context = await browser.newContext();
  const page = await context.newPage();
  const watch = watchErrors(page);
  await page.goto(url("/login"));
  await page.locator("#login-identifier").fill(tester.username);
  await page.locator("#login-password").fill(tester.password);
  await page.locator("button[type=submit]").click();
  await page.waitForURL((u) => !u.pathname.startsWith("/login"));
  await expect(page.locator(".hub-shell")).toBeVisible();

  // The module list sits in the switcher next to the logo.
  await page.getByRole("button", { name: /switch module/ }).click();
  const nav = page.getByRole("navigation", { name: "Modules" });
  await expect(nav.getByRole("link", { name: "CTR Monitor" })).toBeVisible();
  await expect(nav.getByRole("link", { name: "Tasks" })).toBeVisible();
  for (const hidden of ["Content", "Cash Book", "Rankings", "SMM Support", "HR", "Admin"]) await expect(nav.getByRole("link", { name: hidden, exact: true })).toHaveCount(0);

  // A module they were not given sends them back to the hub, and admin pages stay closed.
  await page.goto(url("/m/cashbook"));
  await expect(page).not.toHaveURL(/\/m\/cashbook/);
  await page.goto(url("/admin/users"));
  await expect(page).not.toHaveURL(/\/admin\/users/);
  const api = await page.request.get(`${process.env.E2E_API_URL.replace(/\/$/, "")}/admin/users`);
  expect([401, 403, 404]).toContain(api.status());

  // CTR Monitor opens in its frame.
  await page.goto(url("/m/ctr"));
  const frame = page.frameLocator('iframe[src*="/hub-apps/ctr"]');
  await expect(frame.locator("body")).toBeVisible();
  await expect(frame.getByText(/couldn.t load|not set up/i)).toHaveCount(0);
  watch.check();
  await context.close();
});

test("the admin gives the new employee a task, and they start and finish it", async ({ page, browser }) => {
  await login(page, "owner");
  await page.goto(url("/m/tasks/board"));
  await page.getByRole("button", { name: "New task" }).first().click();
  const panel = page.getByRole("dialog", { name: "New task" });
  await expect(panel).toBeVisible();
  await panel.getByPlaceholder("What needs to be done?").fill(taskTitle);
  await panel.getByRole("combobox").first().click();
  await page.getByRole("option", { name: tester.name }).click();
  await page.keyboard.press("Escape");
  await expect(panel).toBeVisible();
  await panel.getByRole("button", { name: "Create task" }).click();
  await expect(page.getByText(/Task T-\d+ created/)).toBeVisible();

  // The employee finds it on My day, starts it, then marks it done.
  const context = await browser.newContext();
  const mine = await context.newPage();
  const watch = watchErrors(mine);
  const signIn = await mine.request.post(`${process.env.E2E_API_URL.replace(/\/$/, "")}/auth/login`, { data: { identifier: tester.username, password: tester.password }, headers: { Origin: new URL(url("/")).origin } });
  expect(signIn.ok()).toBeTruthy();
  await mine.goto(url("/m/tasks"));
  await expect(mine.getByText(taskTitle)).toBeVisible();
  await mine.getByRole("button", { name: `Start: ${taskTitle}` }).click();
  await expect(mine.getByRole("button", { name: `Done: ${taskTitle}` })).toBeVisible();
  await mine.getByRole("button", { name: `Done: ${taskTitle}` }).click();
  await expect(mine.getByRole("button", { name: `Done: ${taskTitle}` })).toHaveCount(0);
  // Moves save once their Undo toast (6 s) ends; wait for that, as a person staying on the page would.
  await expect(mine.getByRole("button", { name: "Undo" })).toHaveCount(0, { timeout: 15_000 });

  // The admin's board shows it under Done.
  await page.reload();
  const done = page.getByRole("region", { name: /^Done, / });
  await expect(page.getByText(taskTitle)).toBeVisible();
  await expect(done.getByText(taskTitle)).toBeVisible();
  watch.check();
  await context.close();
});

test("HR adds a candidate and moves them to Interview", async ({ page }) => {
  const watch = watchErrors(page);
  await login(page, "owner");
  await page.goto(url("/m/hr"));
  await page.getByRole("button", { name: "Add candidate" }).first().click();
  const panel = page.getByRole("dialog", { name: "Add candidate" });
  await panel.getByLabel(/^Name/).fill("Asha Mehta");
  await panel.getByLabel(/^Role/).fill("Video editor");
  await panel.getByLabel("Email").fill("asha.mehta@e2e.invalid");
  await panel.getByRole("button", { name: "Add candidate" }).click();
  await expect(panel).toHaveCount(0);
  await expect(page.getByRole("navigation", { name: "Candidates by stage" }).getByText("Screening")).toBeVisible();

  await page.getByRole("region", { name: "Candidates" }).getByText("Asha Mehta").first().click();
  await page.getByLabel("Move Asha Mehta to stage").click();
  await page.getByRole("option", { name: "Interview" }).click();
  const strip = page.getByRole("navigation", { name: "Candidates by stage" });
  await expect(strip.locator("a, button").filter({ hasText: "Interview" })).toContainText("1");
  await page.reload();
  await expect(strip.locator("a, button").filter({ hasText: "Interview" })).toContainText("1");
  watch.check();
});

test("Cash Book: the admin gives cash to a team member and it shows in their cash in hand", async ({ page }) => {
  await login(page, "owner");
  await page.goto(url("/m/cashbook"));
  const frame = page.frameLocator('iframe[src*="/hub-apps/cashbook"]');
  const row = frame.locator(".teamcash tr").filter({ hasText: "E2E Staff" });
  await expect(row).toBeVisible();
  const before = await row.locator(".tnum").first().innerText();
  await row.locator('[data-act="cardmenu"]').click();
  // "Give cash" in this person's row menu opens the form with their name already chosen.
  await frame.getByRole("menu").getByRole("button", { name: "Give cash" }).click();
  await frame.locator("#fAmt").fill("1500");
  await frame.locator("#fNote").fill("Go-live float");
  await frame.locator("#fSave").click();
  await expect(frame.locator("#fSave")).toHaveCount(0);
  await expect(row.locator(".tnum").first()).not.toHaveText(before);

  // The team member sees it on their own Cash Book.
  const ctx = await page.context().browser().newContext();
  await ctx.addCookies([sessionCookie("staff")]);
  const staff = await ctx.newPage();
  await staff.goto(url("/m/cashbook/entries"));
  await expect(staff.frameLocator('iframe[src*="/hub-apps/cashbook"]').getByText("Go-live float").first()).toBeVisible();
  await ctx.close();
});
