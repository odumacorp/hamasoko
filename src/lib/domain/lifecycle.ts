export const DAY_MS = 86_400_000;
const EAT_OFFSET_MS = 3 * 3_600_000; // Kenya is UTC+3 all year

/** Calendar day number in Kenya, so "tomorrow" changes at local midnight. */
export function kenyaDay(d: Date): number {
  return Math.floor((d.getTime() + EAT_OFFSET_MS) / DAY_MS);
}

export function daysUntil(date: Date, now: Date): number {
  return kenyaDay(date) - kenyaDay(now);
}

export type SaleStatus = "active" | "ending_soon" | "ended";
export const ENDING_SOON_DAYS = 3;

type SaleDates = { moveOutDate: Date; lastPickupDate: Date; closedAt: Date | null };

export function saleStatus(sale: SaleDates, now: Date): SaleStatus {
  if (sale.closedAt || daysUntil(sale.lastPickupDate, now) < 0) return "ended";
  const left = Math.min(daysUntil(sale.moveOutDate, now), daysUntil(sale.lastPickupDate, now));
  return left <= ENDING_SOON_DAYS ? "ending_soon" : "active";
}

/** Countdown wording as a translation key plus its values. */
export function countdown(moveOutDate: Date, now: Date): { key: string; vars: { n: number } } {
  const n = daysUntil(moveOutDate, now);
  if (n < 0) return { key: "Moved out", vars: { n } };
  if (n === 0) return { key: "Moving today", vars: { n } };
  if (n === 1) return { key: "Moving tomorrow", vars: { n } };
  return { key: "Moving in {n} days", vars: { n } };
}

/** Rounds to a tidy shilling amount. */
export function roundPrice(kes: number): number {
  const step = kes >= 1000 ? 50 : 10;
  return Math.max(10, Math.round(kes / step) * step);
}

export function cutPrice(priceKes: number, percent: number): number {
  if (priceKes <= 0) return 0;
  return Math.min(priceKes, roundPrice(priceKes * (1 - percent / 100)));
}

/** Automatic drops: 10% off from 7 days before moving, 20% off from 3 days. */
export function autoDropLevel(daysLeft: number): 0 | 1 | 2 {
  if (daysLeft <= 3) return 2;
  if (daysLeft <= 7) return 1;
  return 0;
}

export function autoDropPrice(
  item: { priceKes: number; originalPriceKes: number; autoDropLevel: number; priceType: string },
  daysLeft: number,
): { priceKes: number; autoDropLevel: number } | null {
  const level = autoDropLevel(daysLeft);
  if (item.priceType === "free" || level <= item.autoDropLevel) return null;
  const target = cutPrice(item.originalPriceKes || item.priceKes, level * 10);
  // Never raise a price the seller already cut further by hand.
  return { priceKes: Math.min(item.priceKes, target), autoDropLevel: level };
}

export function reservationExpiry(now: Date, hours: number): Date {
  return new Date(now.getTime() + hours * 3_600_000);
}

export const RESERVATION_WARNING_MS = 3 * 3_600_000;
