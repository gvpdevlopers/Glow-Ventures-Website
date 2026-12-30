// Shared steps for the end-to-end tests. Accounts and URLs come from global-setup.mjs.
import { expect } from "@playwright/test";

export const base = () => process.env.E2E_BASE_URL;
export const accounts = () => JSON.parse(process.env.E2E_ACCOUNTS || "{}");
export const ids = () => JSON.parse(process.env.E2E_IDS || "{}");
export const url = (path) => new URL(path, base()).href;

export const HOME = { owner: "/admin", staff: "/staff", viewer: "/hub", outsider: "/hub", client: "/dashboard", client2: "/dashboard" };
const SESSION_COOKIE = "content_dashboard_session";

/** The session cookie global-setup made for a role, ready for a browser or request context. */
export function sessionCookie(role) {
  const value = JSON.parse(process.env.E2E_SESSIONS || "{}")[role];
  if (!value) throw new Error(`No saved session for ${role}`);
  return { name: SESSION_COOKIE, value, domain: new URL(base()).hostname, path: "/", httpOnly: true, sameSite: "Lax" };
}

/** Opens the dashboard already signed in as a role (saved session), on its landing page. */
export async function login(page, role, { theme } = {}) {
  if (theme) await page.addInitScript((value) => { if (!localStorage.getItem("glow.theme")) localStorage.setItem("glow.theme", value); }, theme);
  await page.context().addCookies([sessionCookie(role)]);
  await page.goto(url(HOME[role]));
  await expect(page.locator(".hub-shell")).toBeVisible();
  await expect(page.locator(".hub-main").getByRole("heading", { level: 1 })).toBeVisible();
}

/** Signs in through the login form, as a person would, and waits for the landing page. */
export async function loginWithForm(page, role, { theme } = {}) {
  // Only a starting theme: a choice made during the test is kept across reloads.
  if (theme) await page.addInitScript((value) => { if (!localStorage.getItem("glow.theme")) localStorage.setItem("glow.theme", value); }, theme);
  await page.goto(url("/login"));
  await page.locator("#login-identifier").fill(accounts()[role]);
  await page.locator("#login-password").fill(process.env.E2E_PASSWORD);
  await page.locator("button[type=submit]").click();
  await page.waitForURL((u) => !u.pathname.startsWith("/login"));
  // The address changes before the hub mounts, so wait for the shell itself, then its page heading.
  await expect(page.locator(".hub-shell")).toBeVisible();
  await expect(page.locator(".hub-main").getByRole("heading", { level: 1 })).toBeVisible();
}

/** Collects uncaught page errors; call `.check()` at the end of a test. */
export function watchErrors(page) {
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  return { errors, check: () => expect(errors, "uncaught errors on the page").toEqual([]) };
}

/** The module frame (SMM Support, CTR Monitor or Cash Book) on the current page. */
export async function moduleFrame(page, file) {
  const handle = await page.locator(`iframe[src*="/hub-apps/${file}"]`).elementHandle();
  const frame = await handle.contentFrame();
  await frame.waitForLoadState("domcontentloaded");
  return frame;
}
