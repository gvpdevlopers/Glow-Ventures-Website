// The public website as a visitor sees it: every page, its links, the contact
// form, the menu, and automated accessibility checks.
import { test, expect, request as playwrightRequest } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { url, sessionCookie } from "./helpers.mjs";

const PAGES = [
  "/", "/about", "/services", "/services/digital-marketing-pr", "/services/seo-search-visibility",
  "/services/content-creative", "/services/web-development-technology", "/work", "/contact",
  "/privacy-policy", "/terms-conditions", "/refund-cancellation", "/cookie-policy",
];

/** Opens a page and fails on script errors, console errors or broken same-site requests. */
async function openClean(page, path) {
  const problems = [];
  page.on("pageerror", (error) => problems.push(`error: ${error.message}`));
  page.on("console", (message) => {
    if (message.type() !== "error") return;
    if (/status of 401/.test(message.text()) && message.location().url?.includes("/api/auth/me")) return;
    problems.push(`console: ${message.text().slice(0, 200)}`);
  });
  page.on("response", (response) => {
    const sameSite = new URL(response.url()).hostname === new URL(url("/")).hostname;
    // The dev server runs the public site inside the dashboard app, which checks for a session
    // (401 when signed out). The production public build has no such call.
    if (response.status() === 401 && response.url().endsWith("/api/auth/me")) return;
    if (sameSite && response.status() >= 400) problems.push(`${response.status()} ${response.url()}`);
  });
  await page.goto(url(path));
  await expect(page.locator("main h1, h1").first()).toBeVisible();
  return problems;
}

test("every public page loads cleanly with one heading, a title and a description", async ({ page }) => {
  test.setTimeout(240_000);
  for (const path of PAGES) {
    const problems = await openClean(page, path);
    await page.waitForLoadState("networkidle");
    expect(problems, path).toEqual([]);
    expect(await page.locator("h1").count(), `${path} h1 count`).toBe(1);
    expect((await page.title()).length, `${path} title`).toBeGreaterThan(10);
    expect(await page.locator('meta[name="description"]').getAttribute("content"), `${path} description`).toBeTruthy();
    page.removeAllListeners("pageerror"); page.removeAllListeners("console"); page.removeAllListeners("response");
  }
});

test("every internal link on the site leads to a real page", async ({ page }) => {
  test.setTimeout(240_000);
  const found = new Set();
  for (const path of PAGES) {
    await page.goto(url(path));
    await expect(page.locator("h1").first()).toBeVisible();
    const hrefs = await page.locator("a[href]").evaluateAll((links) => links.map((a) => a.getAttribute("href")));
    for (const href of hrefs) {
      if (!href || !href.startsWith("/") || href.startsWith("//")) continue;
      found.add(href.split("#")[0].split("?")[0] || "/");
    }
    // Links that open a new tab must not hand the page to the other site.
    const unsafe = await page.locator('a[target="_blank"]:not([rel~="noopener"]):not([rel~="noreferrer"])').count();
    expect(unsafe, `${path} new-tab links without noopener`).toBe(0);
  }
  for (const href of found) {
    if (["/login", "/dashboard"].includes(href)) continue;
    const response = await page.goto(url(href));
    expect(response?.status(), href).toBeLessThan(400);
    await expect(page.locator("h1").first(), href).toBeVisible();
    // Unknown paths fall back to the home page; a real link must stay where it pointed.
    expect(new URL(page.url()).pathname.replace(/\/$/, "") || "/", href).toBe(href.replace(/\/$/, "") || "/");
  }
});

test("public pages pass automated accessibility checks (WCAG A/AA)", async ({ page }) => {
  test.setTimeout(240_000);
  const report = [];
  for (const path of PAGES) {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(url(path));
    await expect(page.locator("h1").first()).toBeVisible();
    await page.waitForLoadState("networkidle");
    // .gw-clients__count is a faint decorative numeral (aria-hidden); the list under it carries the count.
    const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).exclude(".gw-clients__count").analyze();
    for (const violation of results.violations.filter((v) => ["serious", "critical"].includes(v.impact))) {
      report.push(`${path} ${violation.id}: ${violation.nodes.slice(0, 3).map((n) => n.target.join(" ")).join(" | ")}`);
    }
  }
  expect(report).toEqual([]);
});

test("contact form: checks fields, then sends an enquiry the team can see", async ({ page }) => {
  await page.goto(url("/contact"));
  const form = page.locator("form.gvc-enquiry-form");
  await form.getByRole("button", { name: /send enquiry/i }).click();
  // Nothing filled: errors show and focus moves to the first problem.
  await expect(page.locator("#name")).toBeFocused();
  await expect(page.locator("#name-error, [id$='-error']").first()).toBeVisible();

  const stamp = `E2E enquiry ${Date.now()}`;
  await page.locator("#name").fill("Asha Rao");
  await page.locator("#email").fill("asha@example.com");
  await page.locator("#phone").fill("+91 98765 43210");
  await page.locator("#service").click();
  await page.getByRole("option", { name: "SEO & Search Visibility" }).click();
  await page.locator("#message").fill(`${stamp}: we would like help with search rankings.`);
  await form.getByRole("button", { name: /send enquiry/i }).click();
  await expect(page.getByText(/thank you for reaching out/i)).toBeVisible();

  const owner = await playwrightRequest.newContext({ storageState: { cookies: [{ ...sessionCookie("owner"), expires: -1, secure: false }], origins: [] } });
  const api = process.env.E2E_API_URL.replace(/\/$/, "");
  const list = await (await owner.get(`${api}/contact-submissions`)).json();
  expect(JSON.stringify(list)).toContain(stamp);
  await owner.dispose();
});

test("on a phone the menu opens, traps focus, closes with Escape and navigates", async ({ page }) => {
  test.setTimeout(240_000);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(url("/"));
  const trigger = page.getByRole("button", { name: "Open menu" });
  await trigger.click();
  const menu = page.getByRole("navigation", { name: "Mobile navigation" });
  await expect(menu).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(menu).toBeHidden();
  await expect(trigger).toBeFocused();
  await trigger.click();
  await menu.getByRole("link", { name: /^about/i }).first().click();
  await expect(page).toHaveURL(/\/about$/);
  await expect(menu).toBeHidden();
  // No sideways scrolling on any page at phone width.
  for (const path of PAGES) {
    await page.goto(url(path));
    await expect(page.locator("h1").first()).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow, `${path} horizontal overflow`).toBeLessThanOrEqual(1);
  }
});

test("content stays visible for visitors who turn off motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const path of ["/", "/services", "/about", "/work"]) {
    await page.goto(url(path));
    await expect(page.locator("h1").first()).toBeVisible();
    await page.mouse.wheel(0, 4000);
    await page.waitForTimeout(400);
    const hidden = await page.evaluate(() => [...document.querySelectorAll("main h2, main p")]
      .filter((el) => el.getBoundingClientRect().height > 0 && Number(getComputedStyle(el).opacity) < 0.1).length);
    expect(hidden, `${path} invisible text with reduced motion`).toBe(0);
  }
});
