import { defineConfig } from "@playwright/test";

const PORT = 3100;
export const E2E_ENV = {
  DATABASE_URL: "file:./e2e.db",
  DEMO_MODE: "true",
  ADMIN_PASSWORD: "test-only-admin-pass",
  E2E_TEST: "true",
  APP_URL: `http://localhost:${PORT}`,
  UPLOAD_DIR: "./uploads",
  STORAGE_DRIVER: "local",
};

export default defineConfig({
  testDir: "tests/e2e",
  // One server and one database, so tests run one at a time.
  workers: 1,
  fullyParallel: false,
  timeout: 120_000,
  expect: { timeout: 10_000 },
  reporter: [["list"], ["html", { open: "never" }], ["json", { outputFile: "test-results/report.json" }]],
  globalSetup: "./tests/e2e/global-setup.ts",
  use: {
    baseURL: `http://localhost:${PORT}`,
    // Uses the Chrome already installed on the machine. Set PW_CHANNEL="" for the bundled browser.
    channel: process.env.PW_CHANNEL ?? "chrome",
    serviceWorkers: "block",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    actionTimeout: 15_000,
    locale: "en-KE",
    timezoneId: "Africa/Nairobi",
  },
  projects: [
    { name: "mobile", use: { viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 } },
    { name: "desktop", use: { viewport: { width: 1440, height: 900 } } },
  ],
  webServer: {
    command: `npx next start -p ${PORT}`,
    url: `http://localhost:${PORT}/offline`,
    reuseExistingServer: false,
    env: E2E_ENV,
    timeout: 120_000,
  },
});
