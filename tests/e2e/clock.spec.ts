import { expect, test } from "@playwright/test";
import { demo, reseed, setClock, toast, visit, watch, type Problems } from "./helpers";

// The seed and the clock start together for every test.
test.beforeEach(async ({ request }) => {
  reseed();
  expect((await request.post("/api/test/clock", { data: {} })).ok()).toBe(true);
});
test.afterAll(async ({ playwright }, info) => {
  const request = await playwright.request.newContext({ baseURL: info.project.use.baseURL });
  await request.post("/api/test/clock", { data: {} });
  await request.dispose();
});

test("countdowns, ending soon, and hiding after the last pickup day", async ({ page }) => {
  const problems: Problems = [];
  watch(page, problems);
  const status = page.getByRole("main").getByTestId("sale-status");
  await demo(page, "grace");
  await visit(page, "/sales/sale-achieng-0");
  await expect(status).toContainText("Moving in 4 days");
  await expect(status).not.toContainText("Ending soon");

  await setClock(page, { days: 1 });
  await page.reload();
  await expect(status).toContainText("Ending soon");
  await expect(status).toContainText("Moving in 3 days");

  await setClock(page, { days: 4 });
  await page.reload();
  await expect(status).toContainText("Moving today");

  await setClock(page, { days: 5 });
  await page.reload();
  await expect(status).toContainText("Sale ended");
  await expect(page.getByTestId("item-card")).toHaveCount(0);
  const found = await (await page.request.get("/api/search?q=sofa+set")).json();
  expect(JSON.stringify(found)).not.toContain("5-seater sofa set");

  // The seller is reminded and can bring the items back.
  await page.context().clearCookies();
  await demo(page, "achieng");
  await visit(page, "/notifications");
  await expect(page.getByTestId("notification").filter({ hasText: "Your sale has ended" }).first()).toBeVisible();
  await visit(page, "/my-sale");
  const sale = page.getByTestId("my-sale").filter({ hasText: "5-seater sofa set" });
  await expect(sale.getByTestId("ended-reminder")).toBeVisible();
  await expect(sale.getByRole("button", { name: "Make remaining items free" })).toBeVisible();
  await expect(sale.getByRole("button", { name: "Close sale" })).toBeVisible();
  await sale.getByRole("button", { name: "Extend the sale" }).click();
  const later = new Date(Date.now() + 15 * 86_400_000).toISOString().slice(0, 10);
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Move-out date").fill(later);
  await dialog.getByLabel("Last day for pickup").fill(later);
  await dialog.getByRole("button", { name: "Save changes" }).click();
  await toast(page, "Dates updated");
  await expect(sale.getByTestId("ended-reminder")).toHaveCount(0);
  await visit(page, "/sales/sale-achieng-0");
  await expect(page.getByTestId("item-card").first()).toBeVisible();
  expect(problems).toEqual([]);
});

test("a reservation warns, then runs out", async ({ page }) => {
  const problems: Problems = [];
  watch(page, problems);
  await demo(page, "grace");
  await visit(page, "/activity");
  await page.getByRole("link", { name: /Microwave oven/ }).first().click();
  await expect(page.getByTestId("contact")).toBeVisible();
  const url = page.url();

  await setClock(page, { hours: 20 });
  await visit(page, "/notifications");
  await expect(page.getByTestId("notification").filter({ hasText: "Reservation ending soon" }).filter({ hasText: "Microwave" })).toBeVisible();

  await setClock(page, { hours: 23 });
  await visit(page, url);
  await expect(page.getByTestId("contact")).toHaveCount(0);
  await expect(page.getByTestId("phone")).toHaveCount(0);
  await visit(page, "/notifications");
  await expect(page.getByTestId("notification").filter({ hasText: "Reservation ended" }).filter({ hasText: "Microwave" })).toBeVisible();
  expect(problems).toEqual([]);
});

test("prices drop by themselves as the move date gets closer", async ({ page }) => {
  const problems: Problems = [];
  watch(page, problems);
  await demo(page, "fatuma");
  await visit(page, "/my-sale");
  const bed = page.getByTestId("my-item").filter({ hasText: "King size bed" });
  await expect(bed).toContainText("KES 26,000");
  const auto = page.getByRole("checkbox", { name: /Lower my prices automatically/ }).first();
  await auto.check();
  await toast(page, "Changes saved");
  await expect(bed).toContainText("KES 26,000");

  // Moving in 12 days: nothing happens at 8 days left, 10% at 7, 20% at 3.
  await setClock(page, { days: 4 });
  await page.reload();
  await expect(bed).toContainText("KES 26,000");
  await setClock(page, { days: 5 });
  await page.reload();
  await expect(bed).toContainText("KES 23,400");
  await setClock(page, { days: 9 });
  await page.reload();
  await expect(bed).toContainText("KES 20,800");
  await visit(page, "/items/" + (await bed.getByRole("link").first().getAttribute("href"))!.split("/").pop());
  await expect(page.getByText("Price dropped").first()).toBeVisible();
  expect(problems).toEqual([]);
});
