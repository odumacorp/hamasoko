import { execSync } from "node:child_process";
import { expect, type Browser, type BrowserContext, type Page, type TestInfo } from "@playwright/test";
import sharp from "sharp";
import { E2E_ENV } from "../../playwright.config";

/** Puts the database back to the demo starting point. */
export function reseed() {
  execSync("npx tsx prisma/seed.ts", { stdio: "pipe", env: { ...process.env, ...E2E_ENV } });
}

const TILE = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mN89+7dfwAJbAPW3S6EKwAAAABJRU5ErkJggg==", "base64");

export type Problems = string[];

/** Collects anything a person would see as broken. */
export function watch(page: Page, problems: Problems) {
  page.on("console", (m) => {
    if (m.type() !== "error") return;
    // A refused form (400) is the app answering correctly; other failures are not.
    if (/status of 400/.test(m.text())) return;
    problems.push(`console on ${page.url()}: ${m.text()} (${m.location().url})`);
  });
  page.on("pageerror", (e) => problems.push(`uncaught on ${page.url()}: ${e.message}`));
  page.on("response", (r) => {
    if (r.status() === 404 || r.status() >= 500) problems.push(`${r.status()} ${r.url()} (from ${page.url()})`);
    if (r.status() >= 500) console.log("SERVERERR", r.url(), JSON.stringify(r.request().headers()).slice(0, 700));
  });
}

export async function prepare(context: BrowserContext) {
  // Map tiles are stubbed so tests do not load OpenStreetMap's servers.
  await context.route("https://tile.openstreetmap.org/**", (r) => r.fulfill({ contentType: "image/png", body: TILE }));
  await context.route(/^https:\/\/(wa\.me|leafletjs\.com|www\.google\.com|www\.openstreetmap\.org|www\.odumacorp\.com)\//, (r) =>
    r.fulfill({ contentType: "text/html", body: "<title>outside</title>" }),
  );
  await context.addInitScript(() => localStorage.setItem("hs_walkthrough", "1"));
}

/** A separate phone or browser for one person, matching the project's screen size. */
export async function person(browser: Browser, info: TestInfo, problems: Problems) {
  const use = info.project.use;
  const context = await browser.newContext({
    baseURL: use.baseURL, viewport: use.viewport, isMobile: use.isMobile, hasTouch: use.hasTouch,
    serviceWorkers: "block", locale: "en-KE", timezoneId: "Africa/Nairobi",
  });
  await prepare(context);
  const page = await context.newPage();
  watch(page, problems);
  return page;
}

/** Waits until the page's buttons are live. */
export async function visit(page: Page, url: string) {
  const response = await page.goto(url);
  await ready(page);
  return response;
}
export async function ready(page: Page) {
  await page.locator("html[data-ready='true']").waitFor();
  // Page content hydrates in pieces after the frame, so wait for every control to be live.
  await page.waitForFunction(() => {
    if (document.querySelector("main [aria-busy='true']")) return false;
    return [...document.querySelectorAll("main a, main button, main input, main select, main textarea")].filter((el) => !el.closest(".leaflet-container")).every((el) =>
      Object.keys(el).some((k) => k.startsWith("__reactProps")),
    );
  });
}

/** How far the page can be scrolled sideways. Anything above zero is a layout fault on a phone. */
export const sidewaysOverflow = (page: Page) =>
  page.evaluate(() => Math.max(0, document.documentElement.scrollWidth - document.documentElement.clientWidth, window.innerWidth - document.documentElement.clientWidth));

export async function demo(page: Page, key: string) {
  await visit(page, "/signin");
  if (key === "admin") {
    await page.getByLabel("Phone number or email").fill("admin@odumacorp.com");
    await page.getByLabel("Password").fill(E2E_ENV.ADMIN_PASSWORD);
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
  } else await page.getByTestId(`demo-${key}`).click();
  await page.waitForURL(/\/(home|admin)$/);
  await ready(page);
}

export const dayFromNow = (n: number) => new Date(Date.now() + 3 * 3_600_000 + n * 86_400_000).toISOString().slice(0, 10);

export async function photos(n: number) {
  const colours = ["#1f7a72", "#c2462b", "#4a5fc1", "#a97100", "#3e8e5a", "#8e6c9e", "#546a7b", "#b98a4e", "#d9694c", "#2f8f86"];
  return Promise.all(
    Array.from({ length: n }, async (_, i) => ({
      name: `photo-${i + 1}.jpg`,
      mimeType: "image/jpeg",
      buffer: await sharp({ create: { width: 1200, height: 900, channels: 3, background: colours[i % colours.length] } }).jpeg().toBuffer(),
    })),
  );
}

export async function setClock(page: Page, offset: { days?: number; hours?: number }) {
  const r = await page.request.post("/api/test/clock", { data: offset });
  expect(r.ok()).toBe(true);
}

export const toast = (page: Page, text: string | RegExp) => expect(page.getByTestId("toast").filter({ hasText: text }).first()).toBeVisible();
