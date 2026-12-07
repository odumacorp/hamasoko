import { expect, test, type Page } from "@playwright/test";
import { dayFromNow, demo, person, photos, ready, reseed, sidewaysOverflow, toast, visit, type Problems } from "./helpers";

test.beforeAll(reseed);

const RUAKA = "-1.206,36.781";

/** Zooms into clusters until the wanted pin can be tapped. */
async function tapPin(page: Page, id: string) {
  const pin = page.locator(`[data-marker="${id}"]`);
  for (let i = 0; i < 12 && !(await pin.isVisible()); i++) {
    const cluster = page.locator(".cluster-pin").first();
    if (!(await cluster.isVisible())) break;
    await cluster.click({ force: true });
    await page.waitForTimeout(600);
  }
  await pin.evaluate((el) => el.scrollIntoView({ block: "center" }));
  await pin.click({ force: true });
}

async function swipe(page: Page, mobile: boolean) {
  const box = (await page.getByTestId("stage").boundingBox())!;
  const y = box.y + box.height / 2;
  const from = box.x + box.width * 0.8;
  const to = box.x + box.width * 0.2;
  if (mobile) {
    // A real finger swipe, sent through the browser's touch input.
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: from, y }] });
    for (let i = 1; i <= 5; i++) await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: from + ((to - from) * i) / 5, y }] });
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  } else {
    await page.mouse.move(from, y);
    await page.mouse.down();
    await page.mouse.move(to, y, { steps: 5 });
    await page.mouse.up();
  }
}

async function pinch(page: Page) {
  const box = (await page.getByTestId("stage").boundingBox())!;
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  const cdp = await page.context().newCDPSession(page);
  const points = (d: number) => [{ x: x - d, y, id: 1 }, { x: x + d, y, id: 2 }];
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: points(30) });
  for (const d of [50, 70, 90]) await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: points(d) });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
}

test("a seller and two buyers, from sign-up to ratings", async ({ browser }, info) => {
  test.setTimeout(240_000);
  const mobile = info.project.name === "mobile";
  const problems: Problems = [];
  const seller = await person(browser, info, problems);
  const admin = await person(browser, info, problems);
  const first = await person(browser, info, problems);
  const second = await person(browser, info, problems);
  const phone = mobile ? "0799000111" : "0799000222";
  const sofa = "3-seater sofa in blue";
  let itemUrl = "";
  let itemId = "";

  await test.step("1. sign up and confirm the one-time code", async () => {
    await visit(seller, "/");
    await seller.getByRole("link", { name: "Sell my things" }).click();
    await seller.waitForURL(/\/signin/);
    await seller.getByRole("link", { name: "Create account" }).click();
    await seller.getByLabel("First name").fill("Amina");
    await seller.getByLabel("Last name").fill("Yusuf");
    await seller.getByLabel("Phone number").fill(phone);
    await seller.getByLabel("Password").fill("a-good-password");
    await seller.getByRole("button", { name: "Create account" }).click();
    await seller.getByLabel("Code", { exact: true }).fill("111111");
    await seller.getByRole("button", { name: "Confirm" }).click();
    await toast(seller, "That code is not right");
    await seller.getByLabel("Code", { exact: true }).fill("123456");
    await seller.getByRole("button", { name: "Confirm" }).click();
    await seller.waitForURL(/\/sell/);
    await ready(seller);
  });

  await test.step("2. create a moving sale and add three items", async () => {
    await seller.getByLabel("County").selectOption("Kiambu");
    await seller.getByLabel("Area or estate").selectOption("Ruaka");
    await expect(seller.getByTestId("map")).toHaveAttribute("data-ready", "true");
    await seller.getByLabel("Move-out date").fill(dayFromNow(6));
    await seller.getByRole("button", { name: "Next: add items" }).click();
    await expect(seller.getByTestId("pin-help")).toContainText("Tap the map to place your pin");
    await seller.getByTestId("map").click();
    await expect(seller.getByTestId("pin-help")).toContainText("Pin placed");
    await seller.getByRole("button", { name: "Next: add items" }).click();
    await seller.waitForURL(/\/sell\?sale=/);
    await expect(seller.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "2");

    await seller.getByTestId("photo-input").setInputFiles(await photos(10));
    await expect(seller.getByTestId("photo")).toHaveCount(10);
    await expect(seller.getByTestId("post-item")).toBeEnabled({ timeout: 60_000 });
    // The first two are covers to begin with; choose two others.
    const star = (n: number) => seller.getByTestId("photo").nth(n).getByRole("button", { name: "Use as cover" });
    await expect(star(0)).toHaveAttribute("aria-pressed", "true");
    await expect(star(1)).toHaveAttribute("aria-pressed", "true");
    await star(2).click();
    await star(3).click();
    for (const [n, on] of [[0, false], [1, false], [2, true], [3, true]] as const) await expect(star(n)).toHaveAttribute("aria-pressed", String(on));
    // Reorder by dragging the third photo to the front.
    const sources = () => seller.getByTestId("photo").locator("img").evaluateAll((list) => list.map((i) => (i as HTMLImageElement).src));
    const before = await sources();
    const handle = seller.getByTestId("photo").nth(1).getByTestId("drag");
    await handle.evaluate((el) => el.scrollIntoView({ block: "center" }));
    const a = (await handle.boundingBox())!;
    const b = (await seller.getByTestId("photo").nth(0).boundingBox())!;
    await seller.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
    await seller.mouse.down();
    await seller.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 6 });
    await seller.mouse.up();
    await expect.poll(async () => (await sources())[0]).toBe(before[1]);

    // After the photos: name, price, the once-per-sale box, then post. Four taps.
    expect(await sidewaysOverflow(seller)).toBe(0);
    await seller.getByLabel("Name of item").fill(sofa);
    await seller.getByLabel("Price (KES)").fill("9000");
    await seller.getByRole("checkbox", { name: /These items are mine/ }).check();
    await seller.getByTestId("post-item").click();
    await expect(seller.getByTestId("item-done")).toContainText("quick check");
    await expect(seller.getByTestId("matches")).toContainText("looking for this");
    await seller.getByTestId("matches").getByRole("button", { name: "Let them know" }).first().click();
    await toast(seller, "We will let them know");

    for (const [name, price] of [["Coffee table", "2500"], ["Reading lamp", ""]] as const) {
      await seller.getByRole("button", { name: "Add another item" }).click();
      await seller.getByTestId("camera-input").setInputFiles(await photos(1));
      await expect(seller.getByTestId("post-item")).toBeEnabled({ timeout: 30_000 });
      await seller.getByLabel("Name of item").fill(name);
      if (price) await seller.getByLabel("Price (KES)").fill(price);
      else await seller.getByRole("button", { name: "Free, just collect it" }).click();
      await seller.getByTestId("post-item").click();
      await expect(seller.getByTestId("item-done")).toBeVisible();
    }
    await visit(seller, "/my-sale");
    await expect(seller.getByTestId("my-item")).toHaveCount(3);
    await expect(seller.getByTestId("my-item").filter({ hasText: "Waiting for approval" })).toHaveCount(3);
  });

  await test.step("3. the admin approves the items", async () => {
    await demo(admin, "admin");
    await visit(admin, "/admin/approvals");
    for (const name of [sofa, "Coffee table", "Reading lamp"]) {
      const row = admin.getByTestId("pending").filter({ hasText: name }).filter({ hasText: "Amina" });
      await row.getByRole("button", { name: "Approve" }).click();
      await expect(row).toHaveCount(0);
    }
  });

  await test.step("4. a buyer looking for a sofa is told", async () => {
    await demo(first, "kevin");
    await visit(first, "/notifications");
    const note = first.getByTestId("notification").filter({ hasText: sofa });
    await expect(note).toBeVisible();
    await note.click();
    await first.waitForURL(/\/items\//);
    itemUrl = new URL(first.url()).pathname;
    itemId = itemUrl.split("/").pop()!;
  });

  await test.step("5. find it on the map within 5 km, then use the photo viewer", async () => {
    await first.context().addCookies([{ name: "hs_loc", value: RUAKA, url: info.project.use.baseURL! }]);
    await visit(first, "/map?q=blue");
    await first.getByRole("slider", { name: "Distance" }).fill("2");
    await expect(first.getByText("Within 5 km")).toBeVisible();
    await expect(first.getByTestId("map")).toHaveAttribute("data-ready", "true");
    await tapPin(first, itemId);
    const card = first.getByTestId("map-selection").getByTestId("item-card");
    await expect(card).toContainText(sofa);
    await expect(card).toBeInViewport();
    await expect(card.locator("img")).toHaveCount(2);
    await card.click();
    await first.waitForURL(`**${itemUrl}`);
    await ready(first);

    await first.getByTestId("open-lightbox").click();
    const box = first.getByTestId("lightbox");
    const counter = first.getByTestId("counter");
    await expect(box).toBeVisible();
    await expect(counter).toHaveText("1 / 10");
    await swipe(first, mobile);
    await expect(counter).toHaveText("2 / 10");
    await first.keyboard.press("ArrowRight");
    await expect(counter).toHaveText("3 / 10");
    await first.keyboard.press("ArrowLeft");
    await expect(counter).toHaveText("2 / 10");
    await box.getByRole("button", { name: "Next photo" }).click();
    await expect(counter).toHaveText("3 / 10");

    const image = first.getByTestId("stage").locator("img");
    const stage = (await first.getByTestId("stage").boundingBox())!;
    const middle = { x: stage.x + stage.width / 2, y: stage.y + stage.height / 2 };
    await first.mouse.click(middle.x, middle.y);
    await first.mouse.click(middle.x, middle.y);
    await expect(image).toHaveAttribute("data-scale", "2.5");
    await first.mouse.click(middle.x, middle.y);
    await first.mouse.click(middle.x, middle.y);
    await expect(image).toHaveAttribute("data-scale", "1");
    if (mobile) {
      await pinch(first);
      await expect.poll(async () => Number(await image.getAttribute("data-scale"))).toBeGreaterThan(1.5);
    }

    // The phone's Back button closes the viewer and stays on the item.
    await first.goBack();
    await expect(box).toHaveCount(0);
    expect(new URL(first.url()).pathname).toBe(itemUrl);
    await first.getByTestId("open-lightbox").click();
    await first.keyboard.press("Escape");
    await expect(box).toHaveCount(0);
    expect(new URL(first.url()).pathname).toBe(itemUrl);
  });

  await test.step("6. two buyers say they are interested", async () => {
    // Nothing private is sent before a buyer is chosen.
    const html = await (await first.request.get(itemUrl)).text();
    expect(html).not.toContain(phone.slice(1));
    const search = await (await first.request.get("/api/search?q=blue")).text();
    expect(search).not.toMatch(/\+254|"phone"/);
    await expect(first.getByTestId("contact")).toHaveCount(0);

    await first.getByTestId("interested").click();
    await first.getByLabel("Your offer (KES)").fill("8500");
    await first.getByTestId("send-interest").click();
    await expect(first.getByTestId("queue-status")).toContainText("on the list");

    await demo(second, "grace");
    await visit(second, itemUrl);
    await second.getByTestId("interested").click();
    await second.getByTestId("send-interest").click();
    await expect(second.getByTestId("queue-status")).toContainText("1 people asked before you");
  });

  await test.step("7. the seller chooses the first buyer and contacts open up", async () => {
    await visit(seller, `/my-sale/items/${itemId}`);
    const rows = seller.getByTestId("buyer");
    await expect(rows).toHaveCount(2);
    await expect(rows.nth(0)).toContainText("Kevin");
    await expect(rows.nth(0)).toContainText("KES 8,500");
    await rows.nth(0).getByTestId("choose").click();
    await seller.getByTestId("confirm-choose").click();
    await expect(seller.getByRole("heading", { name: "Reserved for Kevin" })).toBeVisible();
    await expect(seller.getByTestId("phone")).toContainText("0711 000 004");

    await visit(first, itemUrl);
    await expect(first.getByTestId("phone")).toContainText(phone.replace(/^(\d{4})(\d{3})(\d{3})$/, "$1 $2 $3"));
    await expect(first.getByTestId("directions")).toHaveAttribute("href", /google\.com\/maps\/dir\/.*destination=-1\.\d+,36\.\d+/);
    await expect(first.getByTestId("contact").getByTestId("map")).toBeVisible();

    await visit(second, itemUrl);
    await expect(second.getByTestId("queue-status")).toContainText("Reserved: you're next in line");
    await expect(second.getByTestId("contact")).toHaveCount(0);
  });

  await test.step("8. the first buyer cancels and the next one is chosen", async () => {
    await visit(first, itemUrl);
    await first.getByRole("button", { name: "I can't collect it" }).click();
    await first.getByRole("dialog").getByRole("button", { name: "Cancel reservation" }).click();
    await expect(first.getByTestId("contact")).toHaveCount(0);
    await visit(seller, `/my-sale/items/${itemId}`);
    await seller.getByTestId("next-buyer").click();
    await seller.getByRole("dialog").getByRole("button", { name: "Next buyer" }).click();
    await expect(seller.getByRole("heading", { name: "Reserved for Grace" })).toBeVisible();
    await visit(second, "/notifications");
    await expect(second.getByTestId("notification").filter({ hasText: "It is your turn" })).toBeVisible();
  });

  await test.step("9. both tap Collected and rate each other", async () => {
    await visit(second, itemUrl);
    await second.getByRole("button", { name: "M-Pesa", exact: true }).click();
    await second.getByRole("button", { name: "Pay with M-Pesa" }).click();
    await toast(second, "Payment received");
    await expect(second.getByLabel("M-Pesa code")).toHaveValue(/^SIM/);
    await second.getByTestId("collected").click();
    await toast(second, "Waiting for the other person");

    await visit(seller, `/my-sale/items/${itemId}`);
    await seller.getByTestId("collected").click();
    await expect(seller.getByTestId("review-form")).toBeVisible();
    await seller.getByRole("radio", { name: "5 stars" }).click();
    await seller.getByRole("button", { name: "Send rating" }).click();
    await toast(seller, "Thank you for rating");

    await visit(second, itemUrl);
    await second.getByRole("radio", { name: "4 stars" }).click();
    await second.getByLabel("Comment").fill("Good sofa, easy pickup.");
    await second.getByRole("button", { name: "Send rating" }).click();
    await toast(second, "Thank you for rating");
    await expect(second.locator("span", { hasText: /^Sold$/ }).first()).toBeVisible();

    await visit(seller, "/my-sale");
    await expect(seller.getByTestId("total-sold")).toHaveText("KES 9,000");
  });

  expect(problems).toEqual([]);
});
