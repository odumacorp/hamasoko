import { expect, test, type Page } from "@playwright/test";
import { demo, prepare, ready, reseed, sidewaysOverflow, visit, watch, type Problems } from "./helpers";

test.beforeAll(reseed);
test.beforeEach(({ context }) => prepare(context));

const path = (page: Page) => new URL(page.url()).pathname + new URL(page.url()).search;

/** Opening a page directly, Back goes to the sensible parent. */
async function fallbacks(page: Page, cases: [string, string][]) {
  for (const [from, to] of cases) {
    await page.evaluate(() => sessionStorage.clear());
    await visit(page, from);
    await page.getByTestId("back").first().click();
    await expect.poll(() => path(page), { message: `Back from ${from}` }).toBe(to);
    await ready(page);
  }
}

test("Back and the logo for visitors", async ({ page }) => {
  const problems: Problems = [];
  watch(page, problems);
  await visit(page, "/");
  await expect(page.getByTestId("back")).toHaveCount(0);
  await fallbacks(page, [
    ["/items/item-1", "/browse"], ["/sales/sale-achieng-0", "/browse?tab=sales"], ["/users/demo-achieng", "/browse"],
    ["/how-it-works", "/"], ["/help", "/"], ["/contact", "/"], ["/privacy", "/"], ["/terms", "/"],
    ["/signin", "/"], ["/signup", "/"], ["/forgot", "/signin"], ["/offline", "/"],
  ]);
  for (const from of ["/items/item-1", "/map", "/help"]) {
    await visit(page, from);
    await page.getByTestId("logo").click();
    await expect.poll(() => path(page)).toBe("/");
  }
});

test("Back follows history, and breadcrumbs lead up", async ({ page }) => {
  const problems: Problems = [];
  watch(page, problems);
  await visit(page, "/browse?q=sofa");
  await page.getByTestId("item-card").first().click();
  await page.waitForURL(/\/items\//);
  await page.getByRole("link", { name: "See the whole sale" }).click();
  await page.waitForURL(/\/sales\//);
  await page.getByTestId("back").click();
  await page.waitForURL(/\/items\//);
  await page.getByTestId("back").click();
  await expect.poll(() => path(page)).toBe("/browse?q=sofa");
  await page.getByTestId("item-card").first().click();
  await page.getByRole("navigation", { name: "Breadcrumbs" }).getByRole("link", { name: "Find items" }).click();
  await expect.poll(() => path(page)).toBe("/browse");
  expect(problems).toEqual([]);
});

test("Back and the logo for members", async ({ page }) => {
  const problems: Problems = [];
  watch(page, problems);
  await demo(page, "achieng");
  await expect(page.getByTestId("back")).toHaveCount(0);
  await fallbacks(page, [
    ["/sell", "/home"], ["/my-sale", "/home"], ["/my-sale/items/item-1", "/my-sale"], ["/sell/items/item-1", "/my-sale"],
    ["/activity", "/me"], ["/looking-for/new", "/browse?tab=wanted"], ["/chats", "/home"], ["/notifications", "/home"],
    ["/me", "/home"], ["/me/favorites", "/me"],
  ]);
  await visit(page, "/chats");
  await page.getByTestId("chat-row").first().click();
  await page.waitForURL(/\/chats\/.+/);
  await page.getByTestId("back").click();
  await expect.poll(() => path(page)).toBe("/chats");
  for (const from of ["/me", "/my-sale", "/items/item-1"]) {
    await visit(page, from);
    await page.getByTestId("logo").click();
    await expect.poll(() => path(page)).toBe("/home");
  }
  expect(problems).toEqual([]);
});

test("Back for the admin panel", async ({ page }) => {
  const problems: Problems = [];
  watch(page, problems);
  await demo(page, "admin");
  await fallbacks(page, [
    ["/admin", "/home"], ["/admin/analytics", "/admin"], ["/admin/users", "/admin"], ["/admin/users/new", "/admin/users"],
    ["/admin/users/demo-achieng", "/admin/users"], ["/admin/approvals", "/admin"], ["/admin/reports", "/admin"],
    ["/admin/catalog", "/admin"], ["/admin/broadcast", "/admin"], ["/admin/settings", "/admin"], ["/admin/audit", "/admin"],
    ["/admin/sms", "/admin"], ["/admin/export", "/admin"],
  ]);
  expect(problems).toEqual([]);
});

test("Swahili and large text hold their layout", async ({ page }) => {
  const problems: Problems = [];
  watch(page, problems);
  await demo(page, "achieng");
  await page.context().addCookies([
    { name: "hs_lang", value: "sw", url: page.url() },
    { name: "hs_text", value: "large", url: page.url() },
  ]);
  for (const url of ["/home", "/browse", "/map", "/sell", "/my-sale", "/my-sale/items/item-1", "/items/item-1", "/activity", "/me", "/chats", "/", "/help"]) {
    await visit(page, url);
    await expect(page.locator("html")).toHaveAttribute("lang", "sw");
    expect(await sidewaysOverflow(page), `sideways scrolling on ${url}`).toBe(0);
  }
  await visit(page, "/home");
  await expect(page.getByRole("main")).toContainText("Habari, Achieng");
  expect(problems).toEqual([]);
});

test("the first-time walkthrough has three screens and can be skipped", async ({ browser, baseURL }, info) => {
  const context = await browser.newContext({ baseURL, viewport: info.project.use.viewport, serviceWorkers: "block" });
  const page = await context.newPage();
  const walk = page.getByTestId("walkthrough");
  await visit(page, "/");
  await expect(walk).toBeVisible();
  const screen = (name: string) => walk.getByRole("heading", { name });
  await expect(screen("Moving out?")).toBeInViewport();
  await expect(walk.getByRole("button", { name: "Skip" })).toBeVisible();
  await walk.getByRole("button", { name: "Next", exact: true }).click();
  await expect(screen("Find items near you")).toBeInViewport({ ratio: 0.9 });
  await walk.getByRole("button", { name: "Next", exact: true }).click();
  await expect(screen("Meet, check and pay")).toBeInViewport({ ratio: 0.9 });
  await walk.getByRole("button", { name: "Get started" }).click();
  await expect(walk).toHaveCount(0);
  await page.reload();
  await ready(page);
  await expect(walk).toHaveCount(0);
  await context.close();
});
