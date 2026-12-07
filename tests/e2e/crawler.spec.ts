import { readdirSync, statSync } from "node:fs";
import path from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { demo, prepare, ready, reseed, sidewaysOverflow, watch, type Problems } from "./helpers";

const CONTROLS = "a[href], button, summary, [role=tab], [role=button], input[type=checkbox], input[type=radio], [role=radio]";
const OUTSIDE = /^https:\/\/(wa\.me|leafletjs\.com|www\.google\.com|www\.openstreetmap\.org|www\.odumacorp\.com)\//;
// These change who is signed in, so they are clicked last.
const LAST = /sign out|act on behalf/i;

const VISITOR = ["/", "/home", "/browse", "/browse?tab=sales", "/browse?tab=wanted", "/map", "/how-it-works", "/help", "/contact", "/privacy", "/terms", "/offline", "/signin", "/signup", "/forgot", "/items/item-1", "/items/bundle-fatuma", "/sales/sale-achieng-0", "/users/demo-achieng", "/sell", "/me"];
const MEMBER = ["/home", "/browse", "/map", "/sell", "/sell?new=1", "/sell/items/item-1", "/my-sale", "/my-sale/items/item-1", "/activity", "/looking-for/new", "/chats", "/notifications", "/me", "/me/favorites", "/items/item-1", "/items/item-8", "/sales/sale-achieng-0", "/users/demo-brian", "/how-it-works"];
const ADMIN = ["/admin", "/admin/analytics", "/admin/users", "/admin/users/new", "/admin/users/demo-achieng", "/admin/users/demo-okello", "/admin/approvals", "/admin/reports", "/admin/catalog", "/admin/broadcast", "/admin/settings", "/admin/audit", "/admin/sms", "/admin/export", "/home", "/me", "/items/item-1"];

/** Pages of the same kind share one entry, e.g. every item page. */
const kind = (url: string) =>
  new URL(url, "http://x").pathname
    .replace(/^\/(items|sales|users|chats|looking-for)\/(?!new$)[^/]+$/, "/$1/*")
    .replace(/^\/(my-sale|sell)\/items\/[^/]+$/, "/$1/items/*")
    .replace(/^\/admin\/(users|reports)\/(?!new$)[^/]+$/, "/admin/$1/*");

type Control = { n: number; key: string; label: string; href: string | null; selected: boolean };

/** Numbers every control a person could tap on this page. */
function survey(page: Page): Promise<Control[]> {
  return page.evaluate((selector) => {
    document.querySelectorAll("main details").forEach((d) => ((d as HTMLDetailsElement).open = true));
    return [...document.querySelectorAll<HTMLElement>(selector)].flatMap((el, n) => {
      const box = el.getBoundingClientRect();
      if (box.width < 2 || box.height < 2 || getComputedStyle(el).visibility === "hidden" || (el as HTMLButtonElement).disabled) return [];
      el.setAttribute("data-crawl", String(n));
      const region = el.closest("header, footer, nav[aria-label], [data-testid]");
      const shared = el.closest("header") ? "header" : el.closest("footer") ? "footer" : "";
      const card = el.getAttribute("data-testid") ?? "";
      const label = (el.getAttribute("aria-label") ?? el.textContent ?? "").replace(/\s+/g, " ").trim();
      // Repeated cards and rows count as one control; wording differs only by numbers otherwise.
      const name = /-(card|row)$|^(report|notification|my-item|buyer|photo)$|^export-/.test(card) ? card : label.replace(/\d[\d,.]*/g, "#").slice(0, 60);
      const href = el.getAttribute("href");
      const key = [shared || region?.getAttribute("data-testid") || "", el.tagName, name, href && !card ? href.replace(/[a-z0-9]{20,}|\d+/g, "#") : ""].join("|");
      const selected = el.getAttribute("aria-pressed") === "true" || el.getAttribute("aria-selected") === "true" ||
        ["page", "true"].includes(el.getAttribute("aria-current") ?? "") || el.getAttribute("aria-checked") === "true" || (el as HTMLInputElement).type === "radio" && (el as HTMLInputElement).checked;
      return [{ n, key, label: label.slice(0, 60) || el.tagName, href, selected }];
    });
  }, CONTROLS);
}

/** Taps one control and reports whether anything at all came of it. */
async function tap(page: Page, c: Control) {
  const target = page.locator(`[data-crawl="${c.n}"]`);
  await target.evaluate((el) => el.scrollIntoView({ block: "center", inline: "center" }));
  const before = page.url();
  let effect = "";
  const note = (what: string) => () => (effect ||= what);
  const onRequest = (r: { url(): string }) => {
    if (!/\/api\/(events|stream|unread)|tile\.openstreetmap|_rsc=|_next\//.test(r.url())) effect ||= "request";
  };
  const onPopup = (p: Page) => { effect ||= "new tab"; void p.close(); };
  const handlers = [["download", note("download")], ["filechooser", note("file chooser")], ["popup", onPopup], ["request", onRequest]] as const;
  for (const [event, fn] of handlers) page.on(event as "request", fn as never);
  const checked = await target.evaluate((el) => (el as HTMLInputElement).checked);
  await page.evaluate(() => {
    const w = window as unknown as { __changes: number };
    w.__changes = 0;
    new MutationObserver((list) => (w.__changes += list.length)).observe(document.body, { subtree: true, childList: true, attributes: true, characterData: true });
    document.addEventListener("invalid", () => w.__changes++, true);
  });
  const scroll = await page.evaluate(() => scrollY);
  await target.click({ timeout: 5000 });
  const happened = async () => {
    if (page.url() !== before) return "navigated";
    if (effect) return effect;
    const state = await page.evaluate(([n, y]) => ({
      changes: (window as unknown as { __changes?: number }).__changes,
      checked: (document.querySelector(`[data-crawl="${n}"]`) as HTMLInputElement | null)?.checked,
      moved: Math.abs(scrollY - y) > 40,
    }), [c.n, scroll] as const).catch(() => null);
    if (!state || state.changes === undefined) return "reloaded";
    if (state.changes) return "changed";
    if (state.checked !== undefined && state.checked !== checked) return "ticked";
    return state.moved ? "scrolled" : "";
  };
  let result = "";
  for (let i = 0; i < 25 && !result; i++) {
    await page.waitForTimeout(100);
    result = await happened();
  }
  // Let whatever started finish before moving on.
  await page.waitForTimeout(150);
  for (const [event, fn] of handlers) page.off(event as "request", fn as never);
  return result;
}

async function crawl(page: Page, start: string[], problems: Problems) {
  const baseURL = test.info().project.use.baseURL!;
  const queue = [...start];
  const seenKinds = new Map<string, number>();
  const targets = new Set<string>();
  const clicked = new Set<string>();
  const later: { url: string; key: string }[] = [];
  const snapshot = await page.context().cookies();
  const restore = async () => {
    await page.context().clearCookies();
    if (snapshot.length) await page.context().addCookies(snapshot);
  };
  const open = async (url: string) => {
    await restore();
    await page.goto(url);
    await ready(page);
    const text = await page.locator("body").innerText();
    if (/We can't find that page|Something went wrong\b.*Try again/s.test(text)) problems.push(`broken page: ${url}`);
  };
  let taps = 0;

  while (queue.length) {
    const url = queue.shift()!;
    const k = kind(url);
    // Visit up to two pages of each kind, plus every listed starting page.
    if (!start.includes(url) && (seenKinds.get(k) ?? 0) >= 1) continue;
    seenKinds.set(k, (seenKinds.get(k) ?? 0) + 1);
    await open(url);
    expect.soft(await sidewaysOverflow(page), `sideways scrolling on ${url}`).toBe(0);
    let controls = await survey(page);
    for (const c of controls) {
      if (!c.href) continue;
      if (/^(mailto|tel|sms):.+/.test(c.href) || c.href.startsWith("#")) continue;
      const full = new URL(c.href, page.url());
      if (full.origin === new URL(baseURL).origin) {
        targets.add(full.pathname + full.search);
        if (!full.pathname.startsWith("/api/") && !full.pathname.startsWith("/uploads/")) queue.push(full.pathname + full.search);
      } else if (!OUTSIDE.test(full.href)) problems.push(`unexpected outside link on ${url}: ${full.href}`);
    }
    const todo = controls.filter((c) => !clicked.has(c.key) && !/^(mailto|tel|sms):/.test(c.href ?? ""));
    for (const wanted of todo) {
      if (clicked.has(wanted.key)) continue;
      clicked.add(wanted.key);
      if (LAST.test(wanted.label)) {
        later.push({ url, key: wanted.key });
        continue;
      }
      controls = await survey(page);
      let c = controls.find((x) => x.key === wanted.key);
      if (!c || page.url() !== new URL(url, baseURL).href) {
        await open(url);
        c = (await survey(page)).find((x) => x.key === wanted.key);
      }
      if (!c) continue;
      let result = "";
      try {
        result = await tap(page, c);
      } catch (e) {
        problems.push(`could not click "${c.label}" on ${url}: ${(e as Error).message.split("\n")[0]}`);
      }
      taps++;
      const sameAddress = c.href !== null && new URL(c.href, page.url()).href === new URL(url, baseURL).href;
      if (!result && !c.selected && !sameAddress) problems.push(`nothing happened: "${c.label}" on ${url}`);
      // Start clean after anything that happened.
      if (result) await open(url);
    }
  }

  // Every address any link points at must answer.
  await restore();
  for (const target of targets) {
    const r = await page.request.get(target);
    if (r.status() >= 400) problems.push(`link target ${target} answered ${r.status()}`);
    else if ((r.headers()["content-type"] ?? "").includes("text/html") && /We can(&#x27;|')t find that page/.test(await r.text())) problems.push(`link target ${target} is a missing page`);
  }

  for (const { url, key } of later) {
    await open(url);
    const c = (await survey(page)).find((x) => x.key === key);
    if (!c) continue;
    const result = await tap(page, c);
    taps++;
    if (!result) problems.push(`nothing happened: "${c.label}" on ${url}`);
    break;
  }
  console.log(`  ${seenKinds.size} kinds of page, ${taps} controls clicked, ${targets.size} link targets checked`);
  return seenKinds;
}

const visited = new Set<string>();

async function run(page: Page, start: string[], who: string | null) {
  test.setTimeout(1_500_000);
  reseed();
  await prepare(page.context());
  await page.context().grantPermissions(["geolocation"]);
  await page.context().setGeolocation({ latitude: -1.29, longitude: 36.79 });
  const problems: Problems = [];
  if (who) await demo(page, who);
  else await page.goto("/");
  watch(page, problems);
  page.on("dialog", (d) => void d.dismiss());
  const kinds = await crawl(page, start, problems);
  kinds.forEach((_, k) => visited.add(k));
  expect([...new Set(problems)]).toEqual([]);
}

test.describe.configure({ mode: "serial" });

test("crawl as a visitor", ({ page }) => run(page, VISITOR, null));
test("crawl as a member", ({ page }) => run(page, MEMBER, "achieng"));
test("crawl as an admin", ({ page }) => run(page, ADMIN, "admin"));

test("the crawl reached every page in the app", () => {
  const pages = (dir: string): string[] =>
    readdirSync(dir).flatMap((f) => {
      const p = path.join(dir, f);
      return statSync(p).isDirectory() ? pages(p) : f === "page.tsx" ? [p] : [];
    });
  const all = pages("src/app").map((p) => "/" + path.relative("src/app", path.dirname(p)).replace(/\[[^\]]+\]/g, "*"));
  expect(all.filter((route) => !visited.has(route.replace(/^\/$/, "/")))).toEqual([]);
});
