import type { Item, MovingSale } from "@prisma/client";
import { randomInt } from "node:crypto";
import { db } from "./db";
import { now } from "./clock";
import { getSettings } from "./settings";
import { bad, forbidden, notFound } from "./errors";
import { ownsPhoto } from "./storage";
import { notify } from "./notify";
import { matchItem } from "./matching";
import { offsetPoint } from "../domain/geo";
import { cutPrice, daysUntil } from "../domain/lifecycle";
import { normalize, tokens } from "../domain/search";
import { formatKes } from "../domain/format";
import { areaCentre } from "../areas";

export const BUNDLE_NAME = "Everything in one bundle";

/** Turns a yyyy-mm-dd choice into noon in Kenya, so the day never shifts. */
export const dayToDate = (day: string) => new Date(`${day}T09:00:00.000Z`);

export type SaleInput = {
  county: string; area: string; landmark: string; lat: number; lng: number;
  moveOutDate: string; lastPickupDate: string; pickupTimes: string[]; note: string; autoDrop: boolean;
};

function checkDates(moveOut: Date, lastPickup: Date) {
  if (daysUntil(lastPickup, now()) < 0) throw bad("The last pickup day cannot be in the past.", { lastPickupDate: "Choose today or later." });
  if (daysUntil(moveOut, now()) < -30) throw bad("Check your move-out date.", { moveOutDate: "That date is too long ago." });
}

export async function createSale(sellerId: string, input: SaleInput, assistedById?: string) {
  if (!areaCentre(input.county, input.area)) throw bad("Choose your area from the list.", { area: "Choose an area." });
  const moveOutDate = dayToDate(input.moveOutDate);
  const lastPickupDate = dayToDate(input.lastPickupDate);
  checkDates(moveOutDate, lastPickupDate);
  const approx = offsetPoint(input, randomInt(0, 10_000) / 10_000, randomInt(0, 10_000) / 10_000);
  const location = await db.location.create({
    data: { county: input.county, area: input.area, landmark: input.landmark, lat: input.lat, lng: input.lng, approxLat: approx.lat, approxLng: approx.lng },
  });
  return db.movingSale.create({
    data: {
      sellerId, locationId: location.id, moveOutDate, lastPickupDate, assistedById,
      pickupTimes: input.pickupTimes.join(","), note: input.note, autoDrop: input.autoDrop,
    },
  });
}

export async function ownSale(saleId: string, userId: string) {
  const sale = await db.movingSale.findUnique({ where: { id: saleId } });
  if (!sale) throw notFound();
  if (sale.sellerId !== userId) throw forbidden();
  return sale;
}

export async function ownItem(itemId: string, userId: string) {
  const item = await db.item.findUnique({ where: { id: itemId }, include: { sale: true, images: true } });
  if (!item || item.status === "removed") throw notFound();
  if (item.sale.sellerId !== userId) throw forbidden();
  return item;
}

export type ItemInput = {
  name: string; categoryId: string; condition: string; priceType: string; priceKes: number;
  size: string; brand: string; age: string; quantity: number; sellAsSet: boolean;
  images: { url: string; isCover: boolean }[]; draft: boolean; clientKey?: string;
};

async function checkProhibited(text: string) {
  const words = ` ${tokens(text).join(" ")} `;
  for (const rule of await db.prohibitedItem.findMany()) {
    const hit = rule.keywords.split(",").map((k) => tokens(k).join(" ")).filter(Boolean).find((k) => words.includes(` ${k} `));
    if (hit) throw bad("This kind of item cannot be sold on {app}.", { name: `Not allowed: ${rule.label}` });
  }
}

async function itemData(sellerId: string, input: ItemInput, existingUrls: Set<string>) {
  const { imageLimit } = await getSettings();
  if (!input.images.length) throw bad("Add at least one photo.", { images: "Add a photo." });
  if (input.images.length > imageLimit) throw bad(`You can add up to ${imageLimit} photos.`, { images: "Too many photos." });
  if (input.images.some((i) => !existingUrls.has(i.url) && !ownsPhoto(i.url, sellerId)))
    throw bad("One of the photos could not be used. Please add it again.", { images: "Add the photo again." });
  if (input.priceType !== "free" && input.priceKes < 10)
    throw bad("Enter a price of at least KES 10, or choose Free.", { priceKes: "Enter a price." });
  const category = await db.category.findUnique({ where: { id: input.categoryId } });
  if (!category) throw bad("Choose a category.", { categoryId: "Choose a category." });
  await checkProhibited(`${input.name} ${input.brand}`);

  // The first two photos are the covers unless the seller picked others.
  const chosen = input.images.filter((i) => i.isCover).slice(0, 2);
  const fill = input.images.filter((i) => !chosen.includes(i)).slice(0, 2 - chosen.length);
  const covers = new Set([...chosen, ...fill].map((i) => i.url));
  const price = input.priceType === "free" ? 0 : input.priceKes;
  return {
    price,
    images: input.images.map((i, order) => ({ url: i.url, order, isCover: covers.has(i.url) })),
    fields: {
      name: input.name, categoryId: input.categoryId, condition: input.condition, priceType: input.priceType,
      priceKes: price, size: input.size, brand: input.brand, age: input.age,
      searchText: normalize(`${input.name} ${input.brand} ${category.name} ${category.nameSw}`),
    },
  };
}

async function initialStatus(sellerId: string, draft: boolean) {
  if (draft) return "draft";
  const [user, settings] = await Promise.all([db.user.findUniqueOrThrow({ where: { id: sellerId } }), getSettings()]);
  return settings.autoApproveVerified && user.verified ? "available" : "pending";
}

/** Returns the ids created: several when a quantity is sold one by one. */
export async function createItem(sale: MovingSale, input: ItemInput, assistedById?: string): Promise<string[]> {
  if (!input.draft && !sale.ownerConfirmed)
    throw bad("Please confirm the items are yours.", { ownerConfirmed: "Tick the box to continue." });
  if (sale.closedAt) throw bad("This sale is closed.");
  if (input.clientKey) {
    const dup = await db.item.findUnique({ where: { clientKey: input.clientKey } });
    if (dup) return [dup.id];
  }
  const { fields, images, price } = await itemData(sale.sellerId, input, new Set());
  const status = await initialStatus(sale.sellerId, input.draft);
  const split = !input.sellAsSet && input.quantity > 1;
  const count = split ? input.quantity : 1;
  const ids: string[] = [];
  for (let n = 0; n < count; n++) {
    const item = await db.item.create({
      data: {
        ...fields,
        name: split ? `${input.name} (${n + 1} of ${count})` : input.name,
        saleId: sale.id,
        quantity: split ? 1 : input.quantity,
        sellAsSet: split ? false : input.sellAsSet,
        originalPriceKes: price,
        status,
        assistedById,
        clientKey: n === 0 ? input.clientKey : undefined,
        publishedAt: status === "available" ? now() : null,
        images: { create: images },
      },
    });
    ids.push(item.id);
    if (status === "available") await matchItem(item.id);
  }
  await syncBundle(sale.id);
  return ids;
}

export async function updateItem(itemId: string, userId: string, input: ItemInput) {
  const item = await ownItem(itemId, userId);
  if (item.status === "reserved" || item.status === "sold") throw bad("A reserved or sold item cannot be changed.");
  const { fields, images, price } = await itemData(userId, input, new Set(item.images.map((i) => i.url)));
  const changedContent =
    item.name !== input.name || images.some((i) => !item.images.some((old) => old.url === i.url));
  // Edits to the name or photos of a live item go back through approval.
  const status =
    item.status === "available" && !changedContent ? "available" : await initialStatus(userId, input.draft);
  const dropped = price < item.priceKes;
  await db.$transaction([
    db.itemImage.deleteMany({ where: { itemId } }),
    db.item.update({
      where: { id: itemId },
      data: {
        ...fields,
        quantity: input.quantity,
        sellAsSet: input.sellAsSet,
        status,
        moderationNote: "",
        originalPriceKes: dropped ? item.originalPriceKes || item.priceKes : price,
        priceDroppedAt: dropped ? now() : price > item.priceKes ? null : item.priceDroppedAt,
        publishedAt: status === "available" ? (item.publishedAt ?? now()) : item.publishedAt,
        images: { create: images },
      },
    }),
  ]);
  if (status === "available") {
    if (dropped) await notifyPriceDrop(itemId);
    await matchItem(itemId);
  }
  await syncBundle(item.saleId);
}

async function notifyPriceDrop(itemId: string) {
  const item = await db.item.findUniqueOrThrow({ where: { id: itemId }, include: { favorites: true } });
  const price = item.priceType === "free" ? "Free" : formatKes(item.priceKes);
  for (const f of item.favorites) await notify(f.userId, "price_drop", { item: item.name, price }, `/items/${itemId}`);
}

export async function applyPrice(item: Item, priceKes: number, extra: { autoDropLevel?: number } = {}) {
  await db.item.update({
    where: { id: item.id },
    data: {
      priceKes,
      originalPriceKes: item.originalPriceKes || item.priceKes,
      priceDroppedAt: priceKes < item.priceKes ? now() : item.priceDroppedAt,
      ...extra,
    },
  });
  if (priceKes < item.priceKes && item.status === "available") await notifyPriceDrop(item.id);
}

export async function dropPrice(itemId: string, userId: string, percent: 10 | 20) {
  const item = await ownItem(itemId, userId);
  if (item.priceType === "free" || !["available", "pending", "draft"].includes(item.status))
    throw bad("The price of this item cannot be changed now.");
  const next = cutPrice(item.priceKes, percent);
  await applyPrice(item, next);
  return next;
}

export async function removeItem(itemId: string, userId: string) {
  const item = await ownItem(itemId, userId);
  if (item.status === "reserved") throw bad("This item is reserved. Cancel the reservation first.");
  if (item.status === "sold") throw bad("This item has already been collected.");
  await db.$transaction([
    db.item.update({ where: { id: itemId }, data: { status: "removed" } }),
    db.interest.updateMany({ where: { itemId, status: "waiting" }, data: { status: "closed" } }),
  ]);
  if (item.isBundle) await db.movingSale.update({ where: { id: item.saleId }, data: { bundleEnabled: false } });
  else await syncBundle(item.saleId);
}

export async function submitDraft(itemId: string, userId: string) {
  const item = await ownItem(itemId, userId);
  if (item.status !== "draft") return;
  if (!item.sale.ownerConfirmed) throw bad("Please confirm the items are yours.", { ownerConfirmed: "Tick the box to continue." });
  const status = await initialStatus(userId, false);
  await db.item.update({ where: { id: itemId }, data: { status, moderationNote: "", publishedAt: status === "available" ? now() : null } });
  if (status === "available") await matchItem(itemId);
}

/**
 * The bundle is a normal item that stands for everything left in the sale, so
 * interest, reservation and pickup work the same way for it.
 */
export async function syncBundle(saleId: string) {
  const sale = await db.movingSale.findUniqueOrThrow({
    where: { id: saleId },
    include: { items: { include: { images: { orderBy: { order: "asc" } } } }, location: true },
  });
  const bundle = sale.items.find((i) => i.isBundle && i.status !== "removed" && i.status !== "sold");
  const parts = sale.items.filter((i) => !i.isBundle && ["available", "pending"].includes(i.status));
  const wanted = sale.bundleEnabled && sale.bundlePriceKes && parts.length >= 2;
  if (!wanted) {
    if (bundle && bundle.status !== "reserved") await db.item.update({ where: { id: bundle.id }, data: { status: "removed" } });
    return;
  }
  if (bundle?.status === "reserved") return;
  const images = parts.flatMap((p) => p.images.slice(0, 1)).slice(0, 10).map((img, order) => ({ url: img.url, order, isCover: order < 2 }));
  const status = parts.some((p) => p.status === "available") ? "available" : "pending";
  const data = {
    name: BUNDLE_NAME,
    categoryId: parts[0].categoryId,
    priceType: "fixed",
    priceKes: sale.bundlePriceKes!,
    originalPriceKes: sale.bundlePriceKes!,
    quantity: parts.length,
    isBundle: true,
    status,
    searchText: normalize(`bundle ${parts.map((p) => p.name).join(" ")}`),
    publishedAt: now(),
  };
  if (bundle) {
    await db.itemImage.deleteMany({ where: { itemId: bundle.id } });
    await db.item.update({ where: { id: bundle.id }, data: { ...data, publishedAt: bundle.publishedAt ?? now(), images: { create: images } } });
  } else await db.item.create({ data: { ...data, saleId, images: { create: images } } });
}

export async function updateSale(
  saleId: string,
  userId: string,
  patch: Partial<{
    moveOutDate: string; lastPickupDate: string; pickupTimes: string[]; note: string; autoDrop: boolean;
    ownerConfirmed: boolean; bundleEnabled: boolean; bundlePriceKes: number | null;
  }>,
) {
  const sale = await ownSale(saleId, userId);
  const moveOutDate = patch.moveOutDate ? dayToDate(patch.moveOutDate) : undefined;
  const lastPickupDate = patch.lastPickupDate ? dayToDate(patch.lastPickupDate) : undefined;
  if (moveOutDate || lastPickupDate) checkDates(moveOutDate ?? sale.moveOutDate, lastPickupDate ?? sale.lastPickupDate);
  if (patch.bundleEnabled && !(patch.bundlePriceKes ?? sale.bundlePriceKes))
    throw bad("Enter a price for the bundle.", { bundlePriceKes: "Enter a price." });
  await db.movingSale.update({
    where: { id: saleId },
    data: {
      moveOutDate,
      lastPickupDate,
      pickupTimes: patch.pickupTimes?.join(","),
      note: patch.note,
      autoDrop: patch.autoDrop,
      ownerConfirmed: patch.ownerConfirmed,
      bundleEnabled: patch.bundleEnabled,
      bundlePriceKes: patch.bundlePriceKes,
      ...(lastPickupDate ? { closedAt: null, endedNotified: false, endingNotified: false } : {}),
    },
  });
  await syncBundle(saleId);
}

export async function makeRemainingFree(saleId: string, userId: string) {
  await ownSale(saleId, userId);
  const items = await db.item.findMany({ where: { saleId, status: { in: ["available", "pending", "draft"] }, isBundle: false } });
  for (const item of items) {
    await db.item.update({
      where: { id: item.id },
      data: { priceType: "free", priceKes: 0, originalPriceKes: item.originalPriceKes || item.priceKes, priceDroppedAt: now() },
    });
    if (item.status === "available") await notifyPriceDrop(item.id);
  }
  await db.movingSale.update({ where: { id: saleId }, data: { bundleEnabled: false } });
  await syncBundle(saleId);
}

export async function closeSale(saleId: string, userId: string) {
  await ownSale(saleId, userId);
  const reserved = await db.reservation.count({ where: { status: "active", item: { saleId } } });
  if (reserved) throw bad("Finish or cancel your reservations before closing the sale.");
  await db.$transaction([
    db.movingSale.update({ where: { id: saleId }, data: { closedAt: now() } }),
    db.interest.updateMany({ where: { item: { saleId }, status: "waiting" }, data: { status: "closed" } }),
  ]);
}

export async function publishApproved(itemId: string) {
  const item = await db.item.update({ where: { id: itemId }, data: { status: "available", moderationNote: "", publishedAt: now() }, include: { sale: true } });
  await syncBundle(item.saleId);
  await notify(item.sale.sellerId, "item_approved", { item: item.name }, `/items/${itemId}`);
  await matchItem(itemId);
}
