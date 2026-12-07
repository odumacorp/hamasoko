export type Actor = { id: string; role: string; status: string } | null;

export type Action =
  | "browse"
  | "sell"
  | "interest"
  | "chat"
  | "admin"
  | "actOnBehalf";

export function can(actor: Actor, action: Action): boolean {
  if (action === "browse") return true;
  if (!actor || actor.status !== "active") return false;
  if (action === "admin" || action === "actOnBehalf") return actor.role === "admin";
  return true;
}

export const canManageSale = (actor: Actor, sale: { sellerId: string }) =>
  can(actor, "sell") && actor!.id === sale.sellerId;

export const canViewConversation = (actor: Actor, c: { buyerId: string; sellerId: string }) =>
  can(actor, "chat") && (actor!.id === c.buyerId || actor!.id === c.sellerId);

/** Admins can help members, never other admins or blocked accounts. */
export const canActAs = (actor: Actor, target: { id: string; role: string; status: string }) =>
  can(actor, "actOnBehalf") && target.id !== actor!.id && target.role !== "admin" && target.status === "active";

/** Phone numbers and the exact pin open up only to the chosen buyer and the seller. */
export function canSeeContact(
  viewerId: string | null,
  sellerId: string,
  reservation: { buyerId: string; status: string } | null,
): boolean {
  if (!viewerId || !reservation) return false;
  if (reservation.status !== "active" && reservation.status !== "completed") return false;
  return viewerId === sellerId || viewerId === reservation.buyerId;
}
