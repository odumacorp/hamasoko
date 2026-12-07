import { distanceKm, type Point } from "./geo";
import { sharesKeyword, type SynonymRow } from "./search";

export type Wanted = Point & {
  id: string;
  userId: string;
  title: string;
  categoryId: string | null;
  maxPriceKes: number | null;
  radiusKm: number;
  neededBy: Date | null;
  status: string;
};

export type Offered = Point & {
  sellerId: string;
  name: string;
  categoryId: string;
  priceKes: number;
  priceType: string;
};

/** Sellers open to offers may accept a little under the asking price. */
export const OFFER_LEEWAY = 1.2;

/** Returns the distance when the item suits the post, otherwise null. */
export function matchDistance(want: Wanted, item: Offered, synonyms: SynonymRow[], now: Date): number | null {
  if (want.status !== "open" || want.userId === item.sellerId) return null;
  if (want.neededBy && endOfDay(want.neededBy) < now) return null;
  if (want.categoryId && want.categoryId !== item.categoryId) return null;
  if (want.maxPriceKes != null && item.priceType !== "free") {
    const limit = item.priceType === "offers" ? want.maxPriceKes * OFFER_LEEWAY : want.maxPriceKes;
    if (item.priceKes > limit) return null;
  }
  if (!sharesKeyword(want.title, item.name, synonyms)) return null;
  const km = distanceKm(want, item);
  return km <= want.radiusKm ? km : null;
}

function endOfDay(d: Date) {
  const x = new Date(d);
  x.setUTCHours(23, 59, 59, 999);
  return x;
}
