import type { Prisma } from "@prisma/client";
import { cookies } from "next/headers";
import { db } from "./db";
import { now } from "./clock";
import { getSettings } from "./settings";
import { getSession } from "./auth";
import { boundingBox, distanceKm, type Point } from "../domain/geo";
import { DAY_MS, daysUntil, kenyaDay, saleStatus } from "../domain/lifecycle";
import { matchesQuery } from "../domain/search";
import { DEFAULT_CENTER } from "../config";
import type { ItemCardData, SaleCardData, WantedData } from "../types";

export const LOCATION_COOKIE = "hs_loc";

/** Where to measure distances from: shared position, home area, then Nairobi. */
export async function viewerPoint(): Promise<Point & { known: boolean }> {
  const raw = (await cookies()).get(LOCATION_COOKIE)?.value;
  const [lat, lng] = (raw ?? "").split(",").map(Number);
  if (raw && Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180)
    return { lat, lng, known: true };
  const p = (await getSession())?.user.profile;
  if (p?.homeLat != null && p.homeLng != null) return { lat: p.homeLat, lng: p.homeLng, known: true };
  return { ...DEFAULT_CENTER, known: false };
}

export const startOfKenyaDay = (d: Date) => new Date(kenyaDay(d) * DAY_MS - 3 * 3_600_000);

export async function visibleSaleWhere(): Promise<Prisma.MovingSaleWhereInput> {
  const { hideEndedSales } = await getSettings();
  return {
    seller: { status: "active" },
    closedAt: null,
    ...(hideEndedSales ? { lastPickupDate: { gte: startOfKenyaDay(now()) } } : {}),
  };
}

export const itemCardInclude = {
  images: { orderBy: { order: "asc" } },
  sale: { include: { location: true } },
  _count: { select: { interests: { where: { status: { in: ["waiting", "chosen"] } } } } },
} satisfies Prisma.ItemInclude;

type ItemRow = Prisma.ItemGetPayload<{ include: typeof itemCardInclude }>;

export const thumbUrl = (url: string) => url.replace(/\.jpg$/, "_t.jpg");

export function toItemCard(item: ItemRow, from: Point): ItemCardData {
  const loc = item.sale.location;
  const covers = [...item.images.filter((i) => i.isCover), ...item.images.filter((i) => !i.isCover)].slice(0, 2);
  // Only the shifted position ever leaves the server.
  const point = { lat: loc.approxLat, lng: loc.approxLng };
  return {
    id: item.id,
    saleId: item.saleId,
    name: item.name,
    priceKes: item.priceKes,
    originalPriceKes: item.originalPriceKes,
    priceType: item.priceType,
    priceDropped: !!item.priceDroppedAt && item.priceKes < item.originalPriceKes,
    condition: item.condition,
    status: item.status,
    isBundle: item.isBundle,
    categoryId: item.categoryId,
    covers: covers.map((c) => thumbUrl(c.url)),
    area: loc.area,
    distanceKm: distanceKm(from, point),
    moveOutDate: item.sale.moveOutDate.toISOString(),
    daysLeft: daysUntil(item.sale.moveOutDate, now()),
    saleStatus: saleStatus(item.sale, now()),
    interested: item._count.interests,
    createdAt: (item.publishedAt ?? item.createdAt).toISOString(),
    ...point,
  };
}

export type ItemFilters = {
  q?: string;
  category?: string; // slug
  condition?: string;
  min?: number;
  max?: number;
  km?: number;
  endingSoon?: boolean;
  free?: boolean;
  offers?: boolean;
  sort?: "nearest" | "newest" | "ending" | "price";
  center?: Point;
  saleId?: string;
  ids?: string[];
  limit?: number;
};

export async function listItems(f: ItemFilters = {}): Promise<ItemCardData[]> {
  const from = await viewerPoint();
  const center = f.center ?? from;
  const sale: Prisma.MovingSaleWhereInput = { ...(await visibleSaleWhere()) };
  if (f.km) {
    const b = boundingBox(center, f.km);
    sale.location = { approxLat: { gte: b.minLat, lte: b.maxLat }, approxLng: { gte: b.minLng, lte: b.maxLng } };
  }
  const where: Prisma.ItemWhereInput = { status: { in: ["available", "reserved"] }, sale };
  if (f.category) where.category = { slug: f.category };
  if (f.condition) where.condition = f.condition;
  if (f.free) where.priceType = "free";
  if (f.offers) where.priceType = "offers";
  if (f.min != null || f.max != null) where.priceKes = { gte: f.min ?? 0, ...(f.max != null ? { lte: f.max } : {}) };
  if (f.saleId) where.saleId = f.saleId;
  if (f.ids) where.id = { in: f.ids };

  let rows = await db.item.findMany({ where, include: itemCardInclude, orderBy: { publishedAt: "desc" }, take: 1000 });
  if (f.q?.trim()) {
    const synonyms = await db.synonym.findMany();
    rows = rows.filter((r) => matchesQuery(r.searchText, f.q!, synonyms));
  }
  let cards = rows.map((r) => toItemCard(r, from));
  if (f.km) cards = cards.filter((c) => distanceKm(center, c) <= f.km!);
  if (f.endingSoon) cards = cards.filter((c) => c.saleStatus === "ending_soon");
  const by: Record<string, (a: ItemCardData, b: ItemCardData) => number> = {
    nearest: (a, b) => a.distanceKm - b.distanceKm,
    newest: (a, b) => b.createdAt.localeCompare(a.createdAt),
    ending: (a, b) => a.daysLeft - b.daysLeft,
    price: (a, b) => a.priceKes - b.priceKes,
  };
  cards.sort(by[f.sort ?? "newest"]);
  return cards.slice(0, f.limit ?? 120);
}

export async function listSales(
  f: { center?: Point; km?: number; endingSoon?: boolean; limit?: number; sort?: "nearest" | "ending" | "newest" } = {},
): Promise<SaleCardData[]> {
  const from = await viewerPoint();
  const sales = await db.movingSale.findMany({
    where: { ...(await visibleSaleWhere()), items: { some: { status: { in: ["available", "reserved"] } } } },
    include: {
      location: true,
      seller: { include: { profile: true } },
      items: { where: { status: { in: ["available", "reserved"] }, isBundle: false }, include: { images: { orderBy: { order: "asc" }, take: 1 } } },
    },
    orderBy: { createdAt: "desc" },
  });
  let cards: SaleCardData[] = sales.map((s) => {
    const point = { lat: s.location.approxLat, lng: s.location.approxLng };
    return {
      id: s.id,
      sellerName: s.seller.profile?.firstName ?? "",
      sellerPhoto: s.seller.profile?.photoUrl ?? null,
      area: s.location.area,
      moveOutDate: s.moveOutDate.toISOString(),
      daysLeft: daysUntil(s.moveOutDate, now()),
      status: saleStatus(s, now()),
      itemCount: s.items.length,
      thumbs: s.items.flatMap((i) => i.images.map((img) => thumbUrl(img.url))).slice(0, 3),
      distanceKm: distanceKm(from, point),
      createdAt: s.createdAt.toISOString(),
      ...point,
    };
  });
  const center = f.center ?? from;
  if (f.km) cards = cards.filter((c) => distanceKm(center, c) <= f.km!);
  if (f.endingSoon) cards = cards.filter((c) => c.status === "ending_soon");
  if (f.sort === "nearest") cards.sort((a, b) => a.distanceKm - b.distanceKm);
  if (f.sort === "ending") cards.sort((a, b) => a.daysLeft - b.daysLeft);
  return cards.slice(0, f.limit ?? 100);
}

export async function listWanted(f: { center?: Point; km?: number; q?: string; category?: string; limit?: number; userId?: string } = {}): Promise<WantedData[]> {
  const from = await viewerPoint();
  const rows = await db.lookingFor.findMany({
    where: {
      status: "open",
      user: { status: "active" },
      OR: [{ neededBy: null }, { neededBy: { gte: startOfKenyaDay(now()) } }],
      ...(f.category ? { category: { slug: f.category } } : {}),
      ...(f.userId ? { userId: f.userId } : {}),
    },
    include: { user: { include: { profile: true } }, category: true },
    orderBy: { createdAt: "desc" },
    take: 500,
  });
  const synonyms = f.q ? await db.synonym.findMany() : [];
  let list: WantedData[] = rows
    .filter((w) => !f.q || matchesQuery(`${w.title} ${w.category?.name ?? ""}`, f.q, synonyms))
    .map((w) => ({
      id: w.id,
      userId: w.userId,
      name: w.user.profile?.firstName ?? "",
      title: w.title,
      categoryIcon: w.category?.icon ?? "Search",
      maxPriceKes: w.maxPriceKes,
      area: w.area,
      radiusKm: w.radiusKm,
      neededBy: w.neededBy?.toISOString() ?? null,
      distanceKm: distanceKm(from, w),
    }));
  if (f.km && f.center) {
    const ids = new Set(rows.filter((w) => distanceKm(f.center!, w) <= f.km!).map((w) => w.id));
    list = list.filter((w) => ids.has(w.id));
  }
  return list.slice(0, f.limit ?? 100);
}

export const listCategories = () => db.category.findMany({ where: { active: true }, orderBy: { sort: "asc" } });

export async function favoriteIds(userId: string | undefined) {
  if (!userId) return { items: new Set<string>(), sales: new Set<string>() };
  const rows = await db.favorite.findMany({ where: { userId } });
  return {
    items: new Set(rows.flatMap((r) => (r.itemId ? [r.itemId] : []))),
    sales: new Set(rows.flatMap((r) => (r.saleId ? [r.saleId] : []))),
  };
}

export async function ratingFor(userId: string) {
  const r = await db.review.aggregate({ where: { subjectId: userId }, _avg: { stars: true }, _count: true });
  return { stars: r._avg.stars, count: r._count };
}
