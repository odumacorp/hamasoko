import { db } from "./db";
import { now } from "./clock";
import { notify } from "./notify";
import { matchDistance } from "../domain/matching";
import { formatKes } from "../domain/format";
import { fullName } from "./audit";

async function loadItem(itemId: string) {
  return db.item.findUniqueOrThrow({
    where: { id: itemId },
    include: { sale: { include: { location: true, seller: { include: { profile: true } } } } },
  });
}

/** Open "Looking for" posts that this item would suit. */
export async function wantedFor(itemId: string) {
  const item = await loadItem(itemId);
  const [posts, synonyms] = await Promise.all([
    db.lookingFor.findMany({ where: { status: "open" }, include: { user: { include: { profile: true } } } }),
    db.synonym.findMany(),
  ]);
  const offered = {
    sellerId: item.sale.sellerId,
    name: item.name,
    categoryId: item.categoryId,
    priceKes: item.priceKes,
    priceType: item.priceType,
    // Measured from the shifted pin so distances never narrow down the exact one.
    lat: item.sale.location.approxLat,
    lng: item.sale.location.approxLng,
  };
  return posts.flatMap((p) => {
    const km = matchDistance(p, offered, synonyms, now());
    return km == null ? [] : [{ post: p, km }];
  });
}

const priceText = (item: { priceType: string; priceKes: number }) =>
  item.priceType === "free" ? "Free" : formatKes(item.priceKes);

/** Records matches for a newly visible item and tells each buyer once, however many of their posts it suits. */
export async function matchItem(itemId: string) {
  const item = await loadItem(itemId);
  if (item.status !== "available") return;
  for (const { post, km } of await wantedFor(itemId)) {
    const key = { lookingForId_itemId: { lookingForId: post.id, itemId } };
    await db.match.upsert({ where: key, create: { lookingForId: post.id, itemId, distanceKm: km }, update: {} });
  }
  const matches = await db.match.findMany({ where: { itemId }, include: { lookingFor: true } });
  for (const userId of new Set(matches.map((m) => m.lookingFor.userId))) {
    const mine = matches.filter((m) => m.lookingFor.userId === userId);
    const waiting = mine.filter((m) => !m.notifiedAt);
    if (!waiting.length) continue;
    await db.match.updateMany({ where: { id: { in: waiting.map((m) => m.id) } }, data: { notifiedAt: now() } });
    if (waiting.length < mine.length) continue;
    if (waiting.some((m) => m.nudgedAt))
      await notify(userId, "nudge", { name: fullName(item.sale.seller), item: item.name }, `/items/${itemId}`);
    else await notify(userId, "match", { item: item.name, price: priceText(item) }, `/items/${itemId}`);
  }
}

/** The seller's "Let them know". Items still awaiting approval are sent later. */
export async function nudge(itemId: string, lookingForId: string) {
  const item = await loadItem(itemId);
  const found = (await wantedFor(itemId)).find((w) => w.post.id === lookingForId);
  if (!found) return;
  const key = { lookingForId_itemId: { lookingForId, itemId } };
  const existing = await db.match.findUnique({ where: key });
  if (existing?.nudgedAt) return;
  const told = await db.match.count({ where: { itemId, nudgedAt: { not: null }, lookingFor: { userId: found.post.userId } } });
  const live = item.status === "available";
  await db.match.upsert({
    where: key,
    create: { lookingForId, itemId, distanceKm: found.km, nudgedAt: now(), notifiedAt: live ? now() : null },
    update: { nudgedAt: now(), ...(live ? { notifiedAt: existing?.notifiedAt ?? now() } : {}) },
  });
  if (live && !told)
    await notify(found.post.userId, "nudge", { name: fullName(item.sale.seller), item: item.name }, `/items/${itemId}`);
}
