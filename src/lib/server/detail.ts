import { db } from "./db";
import { canSeeContact } from "../domain/permissions";
import type { CurrentUser } from "./auth";
import type { Contact, PickupData } from "@/components/actions";

/**
 * Everything the viewer may know about the handover of one item. Phone numbers
 * and the exact pin are read only after the permission check passes.
 */
export async function handover(itemId: string, viewer: CurrentUser | null) {
  const item = await db.item.findUniqueOrThrow({
    where: { id: itemId },
    include: {
      sale: { include: { location: true, seller: { include: { profile: true } } } },
      reservations: { where: { status: { in: ["active", "completed"] } }, include: { interest: true, payments: true, sale: { include: { reviews: true } } }, orderBy: { createdAt: "desc" }, take: 1 },
    },
  });
  const r = item.reservations[0] ?? null;
  const sellerId = item.sale.sellerId;
  if (!viewer || !r || !canSeeContact(viewer.id, sellerId, r)) return { reservation: r, contact: null, pickup: null, deal: null };

  const side: "buyer" | "seller" = viewer.id === sellerId ? "seller" : "buyer";
  const other = side === "buyer"
    ? item.sale.seller
    : await db.user.findUniqueOrThrow({ where: { id: r.buyerId }, include: { profile: true } });
  const loc = item.sale.location;
  const contact: Contact = { name: other.profile?.firstName ?? "", phone: other.phone, lat: loc.lat, lng: loc.lng, landmark: loc.landmark, area: loc.area };

  const paid = r.payments.find((p) => p.status === "paid" || p.status === "recorded");
  const amount = paid?.amountKes ?? (item.priceType === "free" ? 0 : item.priceType === "offers" && r.interest.offerKes ? r.interest.offerKes : item.priceKes);
  const pickup: PickupData | null = r.status === "active"
    ? {
        reservationId: r.id, side, amountKes: amount, expiresAt: r.expiresAt.toISOString(),
        iCollected: !!(side === "seller" ? r.sellerCollectedAt : r.buyerCollectedAt),
        theyCollected: !!(side === "seller" ? r.buyerCollectedAt : r.sellerCollectedAt),
        paidCode: paid?.mpesaCode ?? null, myPhone: viewer.phone,
      }
    : null;
  const deal = r.sale
    ? { id: r.sale.id, reviewed: r.sale.reviews.some((x) => x.authorId === viewer.id), otherName: other.profile?.firstName ?? "" }
    : null;
  return { reservation: r, contact, pickup, deal };
}
