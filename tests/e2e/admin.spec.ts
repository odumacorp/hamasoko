import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { demo, person, photos, reseed, toast, visit, watch, type Problems } from "./helpers";

test.beforeAll(reseed);

test("add a user, who can then sign in", async ({ page, browser }, info) => {
  const problems: Problems = [];
  watch(page, problems);
  await demo(page, "admin");
  await visit(page, "/admin/users");
  await page.getByRole("link", { name: "Add user" }).click();
  const phone = info.project.name === "mobile" ? "0733111222" : "0733111333";
  await page.getByLabel("First name").fill("Baraka");
  await page.getByLabel("Last name").fill("Njoroge");
  await page.getByLabel("Phone number").fill(phone);
  await page.getByLabel("Password").fill("welcome-baraka");
  await page.getByRole("button", { name: "Add user" }).click();
  await toast(page, "User added");

  const theirs = await person(browser, info, problems);
  await visit(theirs, "/signin");
  await theirs.getByLabel("Phone number or email").fill(phone);
  await theirs.getByLabel("Password").fill("welcome-baraka");
  await theirs.getByRole("button", { name: "Sign in", exact: true }).click();
  await theirs.waitForURL(/\/home$/);
  expect(problems).toEqual([]);
});

test("act on behalf of someone, with the banner, the audit log and the helper note", async ({ page, browser }, info) => {
  const problems: Problems = [];
  watch(page, problems);
  const banner = page.getByTestId("assist-banner");
  // A buyer is waiting for Mzee's mirror and has asked him about it.
  const other = await person(browser, info, problems);
  await demo(other, "brian");
  await visit(other, "/browse?q=wall+mirror");
  await other.getByTestId("item-card").first().click();
  await other.getByTestId("interested").click();
  await other.getByTestId("send-interest").click();
  await expect(other.getByTestId("queue-status")).toBeVisible();
  await demo(page, "admin");
  await visit(page, "/admin/users/demo-okello");
  await page.getByRole("button", { name: "Act on behalf of" }).click();
  await page.waitForURL(/\/home$/);
  await expect(banner).toContainText("You are helping Mzee");

  // Add an item with a photo.
  await visit(page, "/sell");
  await expect(banner).toBeVisible();
  await page.getByTestId("photo-input").setInputFiles(await photos(2));
  await expect(page.getByTestId("post-item")).toBeEnabled({ timeout: 30_000 });
  await page.getByLabel("Name of item").fill("Water storage drum");
  await page.getByLabel("Price (KES)").fill("1200");
  const owner = page.getByRole("checkbox", { name: /These items are mine/ });
  if (await owner.count()) await owner.check();
  await page.getByTestId("post-item").click();
  await expect(page.getByTestId("item-done")).toBeVisible();

  // Choose a buyer for him.
  await visit(page, "/my-sale");
  await page.getByTestId("my-item").filter({ hasText: "Wall mirror" }).getByRole("link", { name: "Interested buyers" }).click();
  await expect(banner).toBeVisible();
  await page.getByTestId("buyer").filter({ hasText: "Brian" }).getByTestId("choose").click();
  await page.getByTestId("confirm-choose").click();
  await expect(page.getByTestId("contact")).toBeVisible();

  // Answer a message for him.
  await visit(page, "/chats");
  await page.getByTestId("chat-row").first().click();
  await expect(banner).toBeVisible();
  await page.getByRole("textbox", { name: "Write a message" }).fill("Yes, come on Saturday.");
  await page.getByRole("button", { name: "Send", exact: true }).click();
  await expect(page.getByTestId("messages")).toContainText("Yes, come on Saturday.");
  await expect(page.getByTestId("messages")).toContainText("Sent with help from an Oduma agent");

  await banner.getByRole("button", { name: "Stop helping" }).click();
  await page.waitForURL(/\/admin\/users/);
  await expect(banner).toHaveCount(0);

  await visit(page, "/admin/audit");
  const log = page.getByRole("main");
  await expect(log).toContainText("Wanja Odhiambo");
  for (const action of ["Started helping", "POST sales/:id/items", "POST items/:id/choose", "POST conversations/:id/messages", "Stopped helping"]) await expect(log).toContainText(action);

  // The other person can tell an agent helped.
  // Mzee is verified, so the item went live without waiting for approval.
  await visit(other, "/browse?q=storage+drum");
  await other.getByTestId("item-card").first().click();
  await expect(other.getByText("Posted with help from an Oduma agent")).toBeVisible();
  expect(problems).toEqual([]);
});

test("resolve a report", async ({ page }) => {
  const problems: Problems = [];
  watch(page, problems);
  await demo(page, "admin");
  await visit(page, "/admin/reports");
  await page.getByTestId("report").first().click();
  await page.waitForURL(/\/admin\/reports\/.+/);
  await page.getByLabel("Text").fill("Spoke to both people by phone.");
  await page.getByRole("button", { name: "Add" }).click();
  await expect(page.getByRole("main")).toContainText("Spoke to both people by phone.");
  await page.getByLabel("Status").selectOption("resolved");
  await page.getByLabel("Outcome").fill("Seller agreed to a refund.");
  await page.getByRole("button", { name: "Save status" }).click();
  await expect(page.getByTestId("report-status")).toContainText("Resolved");
  expect(problems).toEqual([]);
});

test("send an announcement to one estate", async ({ page, browser }, info) => {
  const problems: Problems = [];
  watch(page, problems);
  await demo(page, "admin");
  await visit(page, "/admin/broadcast");
  await page.getByLabel("Title").fill("Pickup day in Rongai");
  await page.getByLabel("Message").fill("Our agents are in Rongai on Saturday.");
  await page.getByLabel("County").selectOption("Kajiado");
  await page.getByLabel("Estate").selectOption("Rongai");
  await page.getByRole("button", { name: "Send" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Send" }).click();
  await expect(page.getByTestId("form-result")).toContainText(/Sent to [1-9]\d* people/);

  const grace = await person(browser, info, problems);
  await demo(grace, "grace");
  await visit(grace, "/notifications");
  await expect(grace.getByTestId("notification").filter({ hasText: "Pickup day in Rongai" })).toBeVisible();
  const achieng = await person(browser, info, problems);
  await demo(achieng, "achieng");
  await visit(achieng, "/notifications");
  await expect(achieng.getByTestId("notification").filter({ hasText: "Pickup day in Rongai" })).toHaveCount(0);
  expect(problems).toEqual([]);
});

test("export every table as CSV, without secrets", async ({ page }) => {
  const problems: Problems = [];
  watch(page, problems);
  await demo(page, "admin");
  await visit(page, "/admin/export");
  const links = page.locator("[data-testid^='export-']");
  expect(await links.count()).toBeGreaterThan(20);
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByTestId("export-User").click()]);
  expect(download.suggestedFilename()).toMatch(/\.csv$/);
  const csv = await readFile((await download.path())!, "utf8");
  expect(csv.split("\n")[0]).toContain("phone");
  expect(csv).toContain("admin@odumacorp.com");
  expect(csv).not.toMatch(/passwordHash|\$2[aby]\$/);
  for (const href of await links.evaluateAll((list) => list.map((a) => a.getAttribute("href")!))) {
    const r = await page.request.get(href);
    expect(r.status(), href).toBe(200);
    expect(r.headers()["content-type"]).toContain("text/csv");
  }
  expect(problems).toEqual([]);
});
