import { db } from "./db";
import { now } from "./clock";
import { getSettings } from "./settings";
import { bad, forbidden, notFound } from "./errors";
import { notify } from "./notify";
import { record } from "./analytics";
import { paymentProvider } from "./mpesa";
import { visibleSaleWhere } from "./queries";
import { syncBundle } from "./sales";
import { fullName } from "./audit";
import type { CurrentUser } from "./auth";
import { QueueError, transition, type InterestStatus, type QueueEvent, type QueueState } from "../domain/queue";
import { reservationExpiry } from "../domain/lifecycle";

async function load(itemId: string) {
  const item = await db.item.findUnique({
    where: { id: itemId },
    include: {
      sale: { include: { location: true } },
      interests: true,
      reservations: { where: { status: "active" } },
    },
  });
  if (!item) throw notFound();
  const reservation = item.reservations[0] ?? null;
  const state: QueueState = {
    itemStatus: item.status as QueueState["itemStatus"],
    entries: item.interests.map((i) => ({
      id: i.id, buyerId: i.buyerId, queuePosition: i.queuePosition, offerKes: i.offerKes, status: i.status as InterestStatus,
    })),
    sellerCollected: !!reservation?.sellerCollectedAt,
    buyerCollected: !!reservation?.buyerCollectedAt,
  };
  return { item, reservation, state };
}

function run(state: QueueState, event: QueueEvent) {
  try {
    return transition(state, event);
  } catch (err) {
    if (err instanceof QueueError) throw bad(err.message);
    throw err;
  }
}

type Loaded = Awaited<ReturnType<typeof load>>;

/** Writes the difference between two queue states. */
async function persist({ item, reservation, state }: Loaded, next: QueueState, releasedAs: "cancelled" | "expired" = "cancelled", hours?: number) {
  const chosen = next.entries.find((e) => e.status === "chosen");
  await db.$transaction(async (tx) => {
    if (next.itemStatus !== state.itemStatus) {
      // Guards against two people changing the same item at the same moment.
      const moved = await tx.item.updateMany({
        where: { id: item.id, status: state.itemStatus },
        data: { status: next.itemStatus, ...(next.itemStatus === "sold" ? { soldAt: now() } : {}) },
      });
      if (!moved.count) throw bad("This item just changed. Please refresh and try again.");
    }
    for (const e of next.entries) {
      const old = state.entries.find((o) => o.id === e.id);
      if (old && (old.status !== e.status || old.offerKes !== e.offerKes || old.queuePosition !== e.queuePosition))
        await tx.interest.update({ where: { id: e.id }, data: { status: e.status, offerKes: e.offerKes, queuePosition: e.queuePosition } });
    }
    if (reservation && chosen?.id !== reservation.interestId) {
      const done = next.itemStatus === "sold";
      await tx.reservation.update({ where: { id: reservation.id }, data: { status: done ? "completed" : releasedAs, endedAt: now() } });
    }
    if (chosen && chosen.id !== reservation?.interestId && next.itemStatus === "reserved") {
      const h = hours ?? (await getSettings()).reservationHours;
      await tx.reservation.create({
        data: { itemId: item.id, interestId: chosen.id, buyerId: chosen.buyerId, expiresAt: reservationExpiry(now(), h), createdAt: now() },
      });
    }
  });
  if (item.isBundle) await syncBundleParts(item.saleId, next.itemStatus);
  else if (next.itemStatus !== state.itemStatus) await syncBundle(item.saleId);
}

/** Holds, releases or sells everything covered by a bundle. */
async function syncBundleParts(saleId: string, bundleStatus: string) {
  const held = { saleId, isBundle: false, status: "reserved", reservations: { none: { status: "active" } } };
  if (bundleStatus === "reserved")
    await db.item.updateMany({ where: { saleId, isBundle: false, status: "available" }, data: { status: "reserved" } });
  else if (bundleStatus === "sold") {
    await db.interest.updateMany({ where: { item: held, status: "waiting" }, data: { status: "closed" } });
    await db.item.updateMany({ where: held, data: { status: "sold", soldAt: now() } });
  } else await db.item.updateMany({ where: held, data: { status: "available" } });
}

export async function showInterest(buyer: CurrentUser, itemId: string, input: { offerKes: number | null; pickupTime: string; message: string }) {
  const loaded = await load(itemId);
  const { item, state } = loaded;
  if (item.sale.sellerId === buyer.id) throw bad("This is your own item.");
  const visible = await db.movingSale.count({ where: { AND: [{ id: item.saleId }, await visibleSaleWhere()] } });
  if (!visible) throw bad("This item is no longer available.");
  const blocked = await db.block.count({
    where: { OR: [{ blockerId: buyer.id, blockedId: item.sale.sellerId }, { blockerId: item.sale.sellerId, blockedId: buyer.id }] },
  });
  if (blocked) throw forbidden();
  const already = state.entries.some((e) => e.buyerId === buyer.id && (e.status === "waiting" || e.status === "chosen"));
  const next = run(state, { type: "interest", id: "new", buyerId: buyer.id, offerKes: input.offerKes });
  const entry = next.entries.find((e) => e.buyerId === buyer.id)!;
  const data = {
    offerKes: input.offerKes, pickupTime: input.pickupTime, message: input.message,
    status: entry.status, queuePosition: entry.queuePosition,
  };
  await db.interest.upsert({
    where: { itemId_buyerId: { itemId, buyerId: buyer.id } },
    create: { itemId, buyerId: buyer.id, createdAt: now(), ...data },
    update: { ...data, ...(already ? {} : { createdAt: now() }) },
  });
  if (!already) {
    await record("interest", { userId: buyer.id, itemId, saleId: item.saleId, area: item.sale.location.area });
    await notify(item.sale.sellerId, "interest", { name: buyer.profile?.firstName ?? "", item: item.name }, `/my-sale/items/${itemId}`);
  }
}

export async function withdraw(buyer: CurrentUser, itemId: string) {
  const loaded = await load(itemId);
  const wasChosen = loaded.reservation?.buyerId === buyer.id;
  await persist(loaded, run(loaded.state, { type: "withdraw", buyerId: buyer.id }));
  if (wasChosen)
    await notify(loaded.item.sale.sellerId, "reservation_cancelled", { name: fullName(buyer), item: loaded.item.name }, `/my-sale/items/${itemId}`);
}

async function ownLoaded(sellerId: string, itemId: string) {
  const loaded = await load(itemId);
  if (loaded.item.sale.sellerId !== sellerId) throw forbidden();
  return loaded;
}

async function announceChoice(itemId: string, itemName: string, buyerId: string, type: "chosen" | "your_turn", others: string[]) {
  await notify(buyerId, type, { item: itemName }, `/items/${itemId}`);
  for (const id of others) await notify(id, "next_in_line", { item: itemName }, `/items/${itemId}`);
}

export async function choose(sellerId: string, itemId: string, interestId: string, hours?: number) {
  const loaded = await ownLoaded(sellerId, itemId);
  if (loaded.item.isBundle) {
    const busy = await db.reservation.count({ where: { status: "active", item: { saleId: loaded.item.saleId } } });
    if (busy) throw bad("Some items are reserved on their own. Finish those before reserving the bundle.");
  }
  const next = run(loaded.state, { type: "choose", id: interestId });
  await persist(loaded, next, "cancelled", hours);
  const buyer = next.entries.find((e) => e.id === interestId)!;
  await record("reservation", { userId: buyer.buyerId, itemId, saleId: loaded.item.saleId, area: loaded.item.sale.location.area });
  await announceChoice(itemId, loaded.item.name, buyer.buyerId, "chosen", next.entries.filter((e) => e.status === "waiting").map((e) => e.buyerId));
}

export async function nextBuyer(sellerId: string, itemId: string) {
  const loaded = await ownLoaded(sellerId, itemId);
  const previous = loaded.reservation?.buyerId;
  const next = run(loaded.state, { type: "sellerNext" });
  await persist(loaded, next);
  if (previous) await notify(previous, "released", { item: loaded.item.name }, `/items/${itemId}`);
  const chosen = next.entries.find((e) => e.status === "chosen");
  if (chosen) {
    await record("reservation", { userId: chosen.buyerId, itemId, saleId: loaded.item.saleId, area: loaded.item.sale.location.area });
    await announceChoice(itemId, loaded.item.name, chosen.buyerId, "your_turn", next.entries.filter((e) => e.status === "waiting").map((e) => e.buyerId));
  }
  return { chosen: !!chosen };
}

export async function expireReservation(itemId: string) {
  const loaded = await load(itemId);
  const r = loaded.reservation;
  if (!r) return;
  await persist(loaded, run(loaded.state, { type: "expire" }), "expired");
  await notify(r.buyerId, "reservation_expired", { item: loaded.item.name }, `/items/${itemId}`);
  await notify(loaded.item.sale.sellerId, "reservation_expired", { item: loaded.item.name }, `/my-sale/items/${itemId}`);
}

async function myReservation(userId: string, reservationId: string) {
  const r = await db.reservation.findUnique({ where: { id: reservationId }, include: { item: { include: { sale: true } }, interest: true, payments: true } });
  if (!r) throw notFound();
  const side = r.item.sale.sellerId === userId ? "seller" : r.buyerId === userId ? "buyer" : null;
  if (!side) throw forbidden();
  return { r, side } as const;
}

const agreedAmount = (r: { item: { priceKes: number; priceType: string }; interest: { offerKes: number | null } }) =>
  r.item.priceType === "free" ? 0 : r.item.priceType === "offers" && r.interest.offerKes ? r.interest.offerKes : r.item.priceKes;

export async function collected(userId: string, reservationId: string, payment?: { method: "cash" | "mpesa"; mpesaCode?: string; amountKes?: number }) {
  const { r, side } = await myReservation(userId, reservationId);
  if (r.status !== "active") throw bad("This reservation is no longer active.");
  const amount = payment?.amountKes ?? agreedAmount(r);
  const paid = r.payments.find((p) => p.status === "paid" || p.status === "recorded");
  if (payment && r.item.priceType !== "free") {
    const code = payment.mpesaCode?.toUpperCase();
    if (payment.method === "mpesa" && !code && !paid) throw bad("Enter the M-Pesa code from your SMS.", { mpesaCode: "Enter the code." });
    if (paid?.status === "recorded")
      await db.payment.update({ where: { id: paid.id }, data: { method: payment.method, mpesaCode: code ?? null, amountKes: amount } });
    else if (!paid)
      await db.payment.create({ data: { reservationId, method: payment.method, mpesaCode: code, amountKes: amount, createdAt: now() } });
  }
  const loaded = await load(r.itemId);
  const next = run(loaded.state, { type: "collected", by: side });
  await db.reservation.update({
    where: { id: reservationId },
    data: side === "seller" ? { sellerCollectedAt: r.sellerCollectedAt ?? now() } : { buyerCollectedAt: r.buyerCollectedAt ?? now() },
  });
  const sellerId = r.item.sale.sellerId;
  if (next.itemStatus !== "sold") {
    const me = await db.profile.findUnique({ where: { userId } });
    await notify(side === "seller" ? r.buyerId : sellerId, "collected_wait", { name: me?.firstName ?? "", item: r.item.name },
      side === "seller" ? `/items/${r.itemId}` : `/my-sale/items/${r.itemId}`);
    return { done: false };
  }
  await persist(loaded, next);
  const money = await db.payment.findFirst({ where: { reservationId, status: { in: ["paid", "recorded"] } } });
  const total = money?.amountKes ?? agreedAmount(r);
  await db.sale.create({ data: { reservationId, itemId: r.itemId, sellerId, buyerId: r.buyerId, amountKes: total, completedAt: now() } });
  const location = await db.movingSale.findUnique({ where: { id: r.item.saleId }, include: { location: true } });
  await record("sale", { userId: r.buyerId, itemId: r.itemId, saleId: r.item.saleId, area: location?.location.area });
  for (const id of [sellerId, r.buyerId]) await notify(id, "sold", { item: r.item.name }, "/activity");
  return { done: true };
}

export async function payByMpesa(userId: string, reservationId: string, phone: string) {
  const { r, side } = await myReservation(userId, reservationId);
  if (side !== "buyer" || r.status !== "active") throw forbidden();
  const amount = agreedAmount(r);
  if (amount <= 0) throw bad("There is nothing to pay for a free item.");
  if (r.payments.some((p) => p.status === "paid")) throw bad("This item is already paid for.");
  const result = await paymentProvider().stkPush(phone, amount, r.item.name);
  await db.payment.create({
    data: { reservationId, method: "mpesa", amountKes: amount, checkoutId: result.checkoutId, status: result.status, mpesaCode: result.code, createdAt: now() },
  });
  return { status: result.status, code: result.code ?? null };
}

export async function addReview(userId: string, dealId: string, stars: number, comment: string) {
  const deal = await db.sale.findUnique({ where: { id: dealId }, include: { item: true } });
  if (!deal) throw notFound();
  if (userId !== deal.sellerId && userId !== deal.buyerId) throw forbidden();
  const subjectId = userId === deal.sellerId ? deal.buyerId : deal.sellerId;
  if (await db.review.findUnique({ where: { dealId_authorId: { dealId, authorId: userId } } })) throw bad("You have already rated this pickup.");
  await db.review.create({ data: { dealId, authorId: userId, subjectId, stars, comment } });
  const me = await db.profile.findUnique({ where: { userId } });
  await notify(subjectId, "review", { name: me?.firstName ?? "", n: stars }, `/users/${subjectId}`);
}
