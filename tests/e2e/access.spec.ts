import { expect, test } from "@playwright/test";
import { demo, reseed, visit } from "./helpers";

test.beforeAll(reseed);

test("the staff account is not a one-tap or demo-code sign-in", async ({ page }) => {
  await visit(page, "/signin");
  await expect(page.getByTestId("demo-achieng")).toBeVisible();
  await expect(page.getByTestId("demo-admin")).toHaveCount(0);
  await expect(page.getByText("admin@odumacorp.com")).toHaveCount(0);

  const token = (await page.context().cookies()).find((c) => c.name === "hs_csrf")!.value;
  const post = (path: string, data: object) =>
    page.request.post(`/api/${path}`, { data, headers: { "x-csrf-token": token, origin: new URL(page.url()).origin } });
  expect((await post("auth/demo", { key: "admin" })).status()).toBe(404);
  expect((await post("auth/signin", { id: "admin@odumacorp.com", password: "demo1234" })).status()).toBe(400);
  expect((await post("auth/forgot", { phone: "0711000000" })).ok()).toBe(true);
  expect((await post("auth/reset", { phone: "0711000000", code: "123456", password: "taken-over-1" })).status()).toBe(400);

  await demo(page, "admin");
  await expect(page).toHaveURL(/\/admin$/);
});

test("members and visitors are kept out of the admin panel", async ({ page }) => {
  await visit(page, "/admin");
  await expect(page).toHaveURL(/\/signin/);
  expect((await page.request.get("/api/admin/export/User")).status()).toBe(401);
  await demo(page, "achieng");
  await page.goto("/admin/users");
  await expect(page).not.toHaveURL(/\/admin/);
  expect((await page.request.get("/api/admin/export/User")).status()).toBe(403);
});

test("repeated wrong passwords are slowed down, right ones are not", async ({ page }) => {
  await visit(page, "/signin");
  const token = (await page.context().cookies()).find((c) => c.name === "hs_csrf")!.value;
  // A number of its own per screen size, so one run does not slow the next.
  const id = test.info().project.name === "mobile" ? "0711000002" : "0711000003";
  const signIn = async (password: string) =>
    (await page.request.post("/api/auth/signin", { data: { id, password }, headers: { "x-csrf-token": token, origin: new URL(page.url()).origin } })).status();
  for (let i = 0; i < 12; i++) expect(await signIn("demo1234")).toBe(200);
  for (let i = 0; i < 8; i++) expect(await signIn("wrong-password")).toBe(400);
  expect(await signIn("wrong-password")).toBe(429);
  expect(await signIn("demo1234")).toBe(429);
});
