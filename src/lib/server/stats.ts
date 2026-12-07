import { db } from "./db";
import { now } from "./clock";
import { startOfKenyaDay, visibleSaleWhere } from "./queries";
import { sharesKeyword, keywords } from "../domain/search";
import { DAY_MS, kenyaDay } from "../domain/lifecycle";

export type DayPoint = { day: string } & Record<string, number | string>;

function lastDays(n: number) {
  const today = kenyaDay(now());
  return Array.from({ length: n }, (_, i) => {
    const d = today - (n - 1 - i);
    return { key: d, label: new Date(d * DAY_MS).toLocaleDateString("en-KE", { day: "numeric", month: "short", timeZone: "UTC" }) };
  });
}

function series(days: ReturnType<typeof lastDays>, sets: Record<string, Date[]>): DayPoint[] {
  const counts = Object.entries(sets).map(([name, dates]) => {
    const map = new Map<number, number>();
    for (const d of dates) map.set(kenyaDay(d), (map.get(kenyaDay(d)) ?? 0) + 1);
    return [name, map] as const;
  });
  return days.map((d) => ({ day: d.label, ...Object.fromEntries(counts.map(([name, map]) => [name, map.get(d.key) ?? 0])) }));
}

export async function dashboard() {
  const today = startOfKenyaDay(now());
  const week = new Date(today.getTime() - 6 * DAY_MS);
  const month = new Date(today.getTime() - 29 * DAY_MS);
  const days = lastDays(30);
  const saleWhere = await visibleSaleWhere();

  const [users, activeToday, activeWeek, activeSales, itemsPosted, deals, wantedCount, openReports, newUsers, newItems, events] = await Promise.all([
    db.user.count(),
    db.analyticsEvent.findMany({ where: { createdAt: { gte: today }, userId: { not: null } }, distinct: ["userId"], select: { userId: true } }),
    db.analyticsEvent.findMany({ where: { createdAt: { gte: week }, userId: { not: null } }, distinct: ["userId"], select: { userId: true } }),
    db.movingSale.count({ where: saleWhere }),
    db.item.count({ where: { status: { notIn: ["draft", "removed"] }, isBundle: false } }),
    db.sale.findMany({ include: { item: { select: { priceType: true, publishedAt: true, createdAt: true } } } }),
    db.lookingFor.count({ where: { status: "open" } }),
    db.report.count({ where: { status: { in: ["open", "in_review"] } } }),
    db.user.findMany({ where: { createdAt: { gte: month } }, select: { createdAt: true } }),
    db.item.findMany({ where: { createdAt: { gte: month }, isBundle: false }, select: { createdAt: true } }),
    db.analyticsEvent.findMany({ where: { createdAt: { gte: month }, type: { in: ["sale", "search"] } }, select: { type: true, area: true, createdAt: true } }),
  ]);

  const times = deals.map((d) => d.completedAt.getTime() - (d.item.publishedAt ?? d.item.createdAt).getTime()).filter((x) => x >= 0);

  const areas = new Map<string, { sales: number; searches: number }>();
  const bump = (area: string | null, key: "sales" | "searches") => {
    if (!area) return;
    const row = areas.get(area) ?? { sales: 0, searches: 0 };
    row[key] += 1;
    areas.set(area, row);
  };
  for (const s of await db.movingSale.findMany({ include: { location: true } })) bump(s.location.area, "sales");
  for (const e of events) if (e.type === "search") bump(e.area, "searches");

  const categories = await db.category.findMany({
    include: { items: { where: { status: { in: ["available", "reserved", "sold"] }, isBundle: false }, select: { status: true } } },
  });

  const [posts, supply, synonyms] = await Promise.all([
    db.lookingFor.findMany({ where: { status: "open" } }),
    db.item.findMany({ where: { status: "available", isBundle: false, sale: saleWhere }, select: { searchText: true } }),
    db.synonym.findMany(),
  ]);
  const gaps = new Map<string, { wanted: number; supply: number }>();
  for (const p of posts) {
    // The last meaningful word usually names the thing: "3-seater sofa".
    const term = keywords(p.title).at(-1) ?? p.title.toLowerCase();
    const row = gaps.get(term) ?? { wanted: 0, supply: supply.filter((i) => sharesKeyword(term, i.searchText, synonyms)).length };
    row.wanted += 1;
    gaps.set(term, row);
  }

  return {
    kpis: {
      users,
      activeToday: activeToday.length,
      activeWeek: activeWeek.length,
      activeSales,
      itemsPosted,
      itemsSold: deals.filter((d) => d.item.priceType !== "free").length,
      freeGiven: deals.filter((d) => d.item.priceType === "free").length,
      valueKes: deals.reduce((sum, d) => sum + d.amountKes, 0),
      wanted: wantedCount,
      openReports,
      daysToSell: times.length ? times.reduce((a, b) => a + b, 0) / times.length / DAY_MS : null,
    },
    newUsers: series(days, { count: newUsers.map((u) => u.createdAt) }),
    newItems: series(days, { count: newItems.map((u) => u.createdAt) }),
    collected: series(days, { count: events.filter((e) => e.type === "sale").map((e) => e.createdAt) }),
    heat: [...areas].map(([area, v]) => ({ area, ...v })).sort((a, b) => b.sales + b.searches - (a.sales + a.searches)),
    topCategories: categories
      .map((c) => ({ name: c.name, posted: c.items.length, sold: c.items.filter((i) => i.status === "sold").length }))
      .sort((a, b) => b.posted - a.posted),
    gaps: [...gaps].map(([term, v]) => ({ term, ...v })).filter((g) => g.wanted > g.supply || g.supply <= 1).sort((a, b) => b.wanted - b.supply - (a.wanted - a.supply)).slice(0, 10),
  };
}

export async function engagement() {
  const month = new Date(startOfKenyaDay(now()).getTime() - 29 * DAY_MS);
  const rows = await db.analyticsEvent.findMany({ where: { createdAt: { gte: month } }, select: { type: true, term: true, createdAt: true, userId: true, anonId: true, itemId: true } });
  const of = (type: string) => rows.filter((r) => r.type === type);
  const dates = (type: string) => of(type).map((r) => r.createdAt);
  // Each step counts distinct person and item pairs, so repeat taps do not inflate it.
  const pairs = (type: string) => new Set(of(type).map((r) => `${r.userId ?? r.anonId}:${r.itemId}`)).size;
  const terms = new Map<string, number>();
  for (const r of of("search")) if (r.term) terms.set(r.term, (terms.get(r.term) ?? 0) + 1);
  const days = lastDays(30);
  return {
    funnel: [
      { step: "Viewed", count: pairs("item_view") },
      { step: "Interested", count: pairs("interest") },
      { step: "Reserved", count: pairs("reservation") },
      { step: "Sold", count: pairs("sale") },
    ],
    traffic: series(days, { "Page views": dates("page_view"), "Item views": dates("item_view") }),
    actions: series(days, { "Card clicks": dates("card_click"), "Interested taps": dates("interest"), "Chats started": dates("chat_start"), Shares: dates("share") }),
    totals: ["page_view", "card_click", "item_view", "interest", "chat_start", "reservation", "sale", "search", "map_use", "share"].map((type) => ({ type, count: of(type).length })),
    terms: [...terms].map(([term, count]) => ({ term, count })).sort((a, b) => b.count - a.count).slice(0, 15),
  };
}
