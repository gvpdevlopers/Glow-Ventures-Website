import { test, expect } from "@playwright/test";
import { login, url, watchErrors } from "./helpers.mjs";

const api = (path) => `${process.env.E2E_API_URL.replace(/\/$/, "")}${path}`;
const headers = () => ({ Origin: new URL(process.env.E2E_BASE_URL).origin });

test("Tasks: create a task, and a blocked task needs a reason", async ({ page }) => {
  const watch = watchErrors(page);
  await login(page, "owner");
  await page.goto(url("/m/tasks/board"));
  await page.getByRole("button", { name: "New task" }).first().click();
  const panel = page.getByRole("dialog", { name: "New task" });
  await panel.getByRole("textbox", { name: "Title" }).fill("E2E brief the January shoot");
  await panel.getByRole("button", { name: "Create task" }).click();
  await expect(panel).toHaveCount(0);
  await expect(page.getByText("E2E brief the January shoot").first()).toBeVisible();

  const refused = await page.request.post(api("/m/tasks/tasks"), { headers: headers(), data: { title: "E2E blocked without reason", status: "blocked" } });
  expect(refused.status()).toBe(400);
  watch.check();
});

test("Tasks on a phone: quick filters sit in one sideways row", async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const page = await context.newPage();
  await login(page, "owner");
  await page.goto(url("/m/tasks/board"));
  await expect(page.getByPlaceholder(/Search tasks/)).toBeVisible();
  const overdue = page.getByRole("group", { name: "Show" }).getByRole("button", { name: /^Overdue/ });
  await overdue.click();
  await expect(overdue).toHaveAttribute("aria-pressed", "true");
  await expect(page).toHaveURL(/show=overdue/);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  await context.close();
});

test("Tasks: someone with Can view sees only their own tasks", async ({ page, browser }) => {
  await login(page, "owner");
  const boot = await (await page.request.get(api("/m/tasks/bootstrap"), { headers: headers() })).json();
  const viewer = boot.people.find((person) => /Viewer/.test(person.name));
  const theirs = await page.request.post(api("/m/tasks/tasks"), { headers: headers(), data: { title: "E2E viewer's own task", assigneeIds: [viewer.id] } });
  const others = await page.request.post(api("/m/tasks/tasks"), { headers: headers(), data: { title: "E2E owner's private task", assigneeIds: [boot.me.id] } });
  const hidden = (await others.json()).task;
  expect(theirs.ok()).toBe(true);

  const context = await browser.newContext();
  const staff = await context.newPage();
  await login(staff, "viewer");
  await staff.goto(url("/m/tasks/board?view=list"));
  await expect(staff.getByText("E2E viewer's own task").first()).toBeVisible();
  await expect(staff.getByText("E2E owner's private task")).toHaveCount(0);
  await expect(staff.getByRole("radio", { name: "Team" }).or(staff.getByRole("button", { name: "Team", exact: true }))).toHaveCount(0);
  expect((await staff.request.get(api(`/m/tasks/tasks/${hidden._id}`), { headers: headers() })).status()).toBe(404);
  expect((await staff.request.get(api("/m/tasks/tasks?scope=team&status=all"), { headers: headers() })).ok() ? (await (await staff.request.get(api("/m/tasks/tasks?scope=team&status=all"), { headers: headers() })).json()).tasks.some((task) => task._id === hidden._id) : false).toBe(false);
  expect((await staff.request.get(api("/m/tasks/team"), { headers: headers() })).status()).toBe(403);
  await context.close();
});

test("Packages show as cards with their price and services", async ({ page }) => {
  const watch = watchErrors(page);
  await login(page, "owner");
  const list = await (await page.request.get(api("/services/admin"), { headers: headers() })).json();
  const service = (list.services || []).find((item) => item.isActive !== false);
  expect(service, "the e2e stack has an active service").toBeTruthy();
  const made = await page.request.post(api("/packages/admin"), { headers: headers(), data: {
    name: "E2E Starter Pack", slug: "e2e-starter-pack", description: "A test package.", pricingMode: "fixed", price: 12000,
    visibility: "all", clients: [], isActive: true, services: [{ serviceId: service._id, quantity: 1, pricingOptionId: "", formData: {} }],
  } });
  expect(made.status(), await made.text()).toBeLessThan(300);
  await page.goto(url("/admin/packages"));
  const card = page.locator(".pk-card", { hasText: "E2E Starter Pack" });
  await expect(card).toBeVisible();
  await expect(card).toContainText("12,000");
  await expect(card).toContainText("Includes 1");
  // Other tests expect no packages, so take it away again.
  const id = (await made.json()).package?._id;
  expect((await page.request.delete(api(`/packages/admin/${id}`), { headers: headers() })).status()).toBeLessThan(300);
  watch.check();
});

test("Tasks quick add makes a task with the due day from the words", async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const page = await context.newPage();
  const watch = watchErrors(page);
  await login(page, "owner");
  await page.goto(url("/m/tasks/board?view=list"));
  for (const title of ["E2E call the printer", "E2E send the shoot plan", "E2E check the reel captions"]) {
    await page.getByRole("textbox", { name: "Add a task for yourself" }).fill(`${title} tomorrow`);
    await page.getByRole("button", { name: "Add", exact: true }).click();
    await expect(page.getByRole("link", { name: new RegExp(title) }).first()).toBeVisible();
  }
  await expect(page.getByRole("textbox", { name: "Add a task for yourself" })).toHaveValue("");
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/tasks-phone.png` });
  await page.getByRole("button", { name: "New task with all details" }).click();
  await expect(page.getByRole("dialog", { name: "New task" })).toBeVisible();
  watch.check();
  await context.close();
});

test("Tasks list: tick several tasks and move them together", async ({ page }) => {
  const watch = watchErrors(page);
  await login(page, "owner");
  await page.goto(url("/m/tasks/board?view=list"));
  for (const title of ["E2E bulk one", "E2E bulk two"]) {
    await page.getByRole("textbox", { name: "Add a task for yourself" }).fill(title);
    await page.getByRole("button", { name: "Add", exact: true }).click();
    await expect(page.getByRole("checkbox", { name: `Select ${title}` })).toBeVisible();
  }
  await page.getByRole("checkbox", { name: "Select E2E bulk one" }).check();
  await page.getByRole("checkbox", { name: "Select E2E bulk two" }).check();
  await expect(page.getByRole("status").filter({ hasText: "2 selected" })).toBeVisible();
  await page.getByRole("combobox", { name: "Move the selected tasks to" }).click();
  await page.getByRole("option", { name: "In progress" }).click();
  await expect(page.getByText("Moved to In progress for 2 tasks.")).toBeVisible();
  const group = page.locator("section", { has: page.getByRole("heading", { name: /^In progress/ }) });
  await expect(group.getByText("E2E bulk one")).toBeVisible();
  await expect(group.getByText("E2E bulk two")).toBeVisible();
  watch.check();
});
