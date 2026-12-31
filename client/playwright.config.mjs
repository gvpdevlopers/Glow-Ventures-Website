// Browser end-to-end tests. `npm run test:e2e` starts a disposable stack (server/scripts/e2eStack.js):
// its own MongoDB in a temp folder, seeded test accounts, the API and the dashboard. Nothing real is touched.
// Uses the installed Google Chrome by default; set E2E_CHANNEL="" to use Playwright's own Chromium instead.
import { defineConfig, devices } from "@playwright/test";

const channel = process.env.E2E_CHANNEL ?? "chrome";

export default defineConfig({
  testDir: "./e2e",
  globalSetup: "./e2e/global-setup.mjs",
  fullyParallel: false,
  workers: 1,
  timeout: 45_000,
  expect: { timeout: 10_000 },
  retries: process.env.CI ? 1 : 0,
  reporter: [["list"], ["html", { open: "never", outputFolder: "e2e-report" }]],
  outputDir: "e2e-results",
  use: {
    ...devices["Desktop Chrome"],
    ...(channel ? { channel } : {}),
    viewport: { width: 1440, height: 900 },
    // Failed tests keep a trace of steps, network and console, plus a screenshot at the point of failure.
    // DOM snapshots and the screencast are left out: recording them inside the module frames
    // (SMM Support, CTR Monitor, Cash Book) slowed each frame page by 10+ seconds, enough to time out
    // tests that visit many of them.
    trace: { mode: "retain-on-failure", snapshots: false, screenshots: false, sources: false },
    screenshot: "only-on-failure",
  },
  projects: [
    { name: "desktop", testIgnore: /mobile\.spec/ },
    { name: "mobile", testMatch: /mobile\.spec/, use: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } },
  ],
});
