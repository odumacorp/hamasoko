import { db } from "./db";
import { now } from "./clock";
import { notify } from "./notify";
import { expireReservation } from "./reservations";
import { applyPrice, syncBundle } from "./sales";
import { autoDropPrice, daysUntil, saleStatus, RESERVATION_WARNING_MS } from "../domain/lifecycle";

/** Applies everything that depends on the passing of time. Safe to repeat. */
export async function runMaintenance() {
  const t = now();

  const due = await db.reservation.findMany({
    where: { status: "active", expiresAt: { lte: t }, sellerCollectedAt: null, buyerCollectedAt: null },
  });
  for (const r of due) await expireReservation(r.itemId);

  const soon = await db.reservation.findMany({
    where: { status: "active", warned: false, expiresAt: { gt: t, lte: new Date(t.getTime() + RESERVATION_WARNING_MS) } },
    include: { item: { include: { sale: true } } },
  });
  for (const r of soon) {
    await db.reservation.update({ where: { id: r.id }, data: { warned: true } });
    await notify(r.buyerId, "reservation_expiring", { item: r.item.name }, `/items/${r.itemId}`);
    await notify(r.item.sale.sellerId, "reservation_expiring", { item: r.item.name }, `/my-sale/items/${r.itemId}`);
  }

  const sales = await db.movingSale.findMany({ where: { closedAt: null }, include: { items: true } });
  for (const sale of sales) {
    const status = saleStatus(sale, t);
    if (status === "ended") {
      if (!sale.endedNotified) {
        await db.movingSale.update({ where: { id: sale.id }, data: { endedNotified: true } });
        await notify(sale.sellerId, "sale_ended", {}, "/my-sale");
      }
      continue;
    }
    if (status === "ending_soon" && !sale.endingNotified) {
      await db.movingSale.update({ where: { id: sale.id }, data: { endingNotified: true } });
      await notify(sale.sellerId, "sale_ending", {}, "/my-sale");
    }
    if (sale.autoDrop) {
      let changed = false;
      for (const item of sale.items) {
        if (item.status !== "available" || item.isBundle) continue;
        const drop = autoDropPrice(item, daysUntil(sale.moveOutDate, t));
        if (!drop) continue;
        await applyPrice(item, drop.priceKes, { autoDropLevel: drop.autoDropLevel });
        changed = true;
      }
      if (changed) await syncBundle(sale.id);
    }
  }
}

const g = globalThis as unknown as { lastMaintenance?: number; maintaining?: Promise<void> };

/** Runs maintenance at most once a minute, triggered by normal traffic. */
export async function maintainSoon() {
  if (g.maintaining || Date.now() - (g.lastMaintenance ?? 0) < 60_000) return;
  g.lastMaintenance = Date.now();
  g.maintaining = runMaintenance()
    .catch((err) => console.error("Maintenance failed", err))
    .finally(() => (g.maintaining = undefined));
  await g.maintaining;
}
