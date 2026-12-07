/**
 * The interest, reservation and waiting-line rules for one item.
 * Pure functions: the database layer applies the returned state.
 */
export type InterestStatus = "waiting" | "chosen" | "cancelled" | "skipped" | "expired" | "bought" | "closed";

export type QueueEntry = {
  id: string;
  buyerId: string;
  queuePosition: number;
  status: InterestStatus;
  offerKes: number | null;
};

export type QueueState = {
  itemStatus: "available" | "reserved" | "sold" | "removed" | "pending" | "draft";
  entries: QueueEntry[];
  sellerCollected: boolean;
  buyerCollected: boolean;
};

export type QueueEvent =
  | { type: "interest"; id: string; buyerId: string; offerKes: number | null }
  | { type: "withdraw"; buyerId: string }
  | { type: "choose"; id: string }
  | { type: "buyerCancel" }
  | { type: "sellerNext" }
  | { type: "expire" }
  | { type: "collected"; by: "seller" | "buyer" };

export class QueueError extends Error {}

export function sortQueue(entries: QueueEntry[], by: "first" | "offer" = "first"): QueueEntry[] {
  return [...entries].sort((a, b) =>
    by === "offer"
      ? (b.offerKes ?? -1) - (a.offerKes ?? -1) || a.queuePosition - b.queuePosition
      : a.queuePosition - b.queuePosition,
  );
}

export function nextInLine(entries: QueueEntry[]): QueueEntry | undefined {
  return sortQueue(entries.filter((e) => e.status === "waiting"))[0];
}

const chosen = (s: QueueState) => s.entries.find((e) => e.status === "chosen");
const setStatus = (entries: QueueEntry[], id: string, status: InterestStatus) =>
  entries.map((e) => (e.id === id ? { ...e, status } : e));
const nextPosition = (entries: QueueEntry[]) => Math.max(0, ...entries.map((e) => e.queuePosition)) + 1;

function release(s: QueueState, status: InterestStatus): QueueState {
  const current = chosen(s);
  if (!current) throw new QueueError("Nobody is chosen for this item.");
  return {
    itemStatus: "available",
    entries: setStatus(s.entries, current.id, status),
    sellerCollected: false,
    buyerCollected: false,
  };
}

export function transition(s: QueueState, event: QueueEvent): QueueState {
  switch (event.type) {
    case "interest": {
      if (s.itemStatus !== "available" && s.itemStatus !== "reserved")
        throw new QueueError("This item is no longer available.");
      const existing = s.entries.find((e) => e.buyerId === event.buyerId);
      if (existing && (existing.status === "waiting" || existing.status === "chosen"))
        return { ...s, entries: s.entries.map((e) => (e === existing ? { ...e, offerKes: event.offerKes } : e)) };
      const entry: QueueEntry = {
        id: existing?.id ?? event.id,
        buyerId: event.buyerId,
        offerKes: event.offerKes,
        status: "waiting",
        queuePosition: nextPosition(s.entries), // rejoining goes to the back
      };
      return { ...s, entries: [...s.entries.filter((e) => e !== existing), entry] };
    }
    case "withdraw": {
      const mine = s.entries.find((e) => e.buyerId === event.buyerId);
      if (!mine) throw new QueueError("You are not on this list.");
      if (mine.status === "chosen") return release(s, "cancelled");
      return { ...s, entries: setStatus(s.entries, mine.id, "cancelled") };
    }
    case "choose": {
      if (s.itemStatus !== "available") throw new QueueError("This item cannot be reserved right now.");
      const entry = s.entries.find((e) => e.id === event.id);
      if (!entry || !["waiting", "expired", "skipped"].includes(entry.status))
        throw new QueueError("That buyer is no longer waiting.");
      return { itemStatus: "reserved", entries: setStatus(s.entries, entry.id, "chosen"), sellerCollected: false, buyerCollected: false };
    }
    case "buyerCancel":
      return release(s, "cancelled");
    case "expire":
      return release(s, "expired");
    case "sellerNext": {
      const released = chosen(s) ? release(s, "skipped") : s;
      const next = nextInLine(released.entries);
      if (!next) return released;
      return transition(released, { type: "choose", id: next.id });
    }
    case "collected": {
      const current = chosen(s);
      if (!current || s.itemStatus !== "reserved") throw new QueueError("There is nothing to collect.");
      const sellerCollected = s.sellerCollected || event.by === "seller";
      const buyerCollected = s.buyerCollected || event.by === "buyer";
      if (!(sellerCollected && buyerCollected)) return { ...s, sellerCollected, buyerCollected };
      return {
        itemStatus: "sold",
        sellerCollected,
        buyerCollected,
        entries: s.entries.map((e) =>
          e.id === current.id ? { ...e, status: "bought" } : e.status === "waiting" ? { ...e, status: "closed" } : e,
        ),
      };
    }
  }
}
