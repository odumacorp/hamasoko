import { describe, expect, it } from "vitest";
import { QueueError, sortQueue, transition, type QueueEvent, type QueueState } from "@/lib/domain/queue";

const empty: QueueState = { itemStatus: "available", entries: [], sellerCollected: false, buyerCollected: false };
const apply = (state: QueueState, ...events: QueueEvent[]) => events.reduce(transition, state);
const interest = (id: string, offerKes: number | null = null): QueueEvent => ({ type: "interest", id, buyerId: `buyer-${id}`, offerKes });
const status = (s: QueueState, id: string) => s.entries.find((e) => e.id === id)?.status;
const three = apply(empty, interest("a", 100), interest("b", 300), interest("c", 200));

describe("waiting line", () => {
  it("is first come, first served, or sorted by offer", () => {
    expect(sortQueue(three.entries).map((e) => e.id)).toEqual(["a", "b", "c"]);
    expect(sortQueue(three.entries, "offer").map((e) => e.id)).toEqual(["b", "c", "a"]);
  });
  it("keeps your place when you change your offer, and sends you to the back if you rejoin", () => {
    expect(sortQueue(apply(three, interest("a", 500)).entries)[0].id).toBe("a");
    const rejoined = apply(three, { type: "withdraw", buyerId: "buyer-a" }, interest("a"));
    expect(sortQueue(rejoined.entries).map((e) => e.id)).toEqual(["b", "c", "a"]);
    expect(rejoined.entries).toHaveLength(3);
  });
  it("reserves for the chosen buyer while others wait", () => {
    const s = apply(three, { type: "choose", id: "b" });
    expect(s.itemStatus).toBe("reserved");
    expect(status(s, "b")).toBe("chosen");
    expect(status(s, "a")).toBe("waiting");
    expect(() => transition(s, { type: "choose", id: "a" })).toThrow(QueueError);
  });
  it("lets people join while reserved", () => {
    expect(status(apply(three, { type: "choose", id: "a" }, interest("d")), "d")).toBe("waiting");
  });
  it("frees the item when the buyer cancels, then Next buyer picks the next person", () => {
    const cancelled = apply(three, { type: "choose", id: "a" }, { type: "buyerCancel" });
    expect(cancelled.itemStatus).toBe("available");
    expect(status(cancelled, "a")).toBe("cancelled");
    const next = apply(cancelled, { type: "sellerNext" });
    expect(status(next, "b")).toBe("chosen");
    expect(next.itemStatus).toBe("reserved");
  });
  it("skips a no-show straight to the next person", () => {
    const s = apply(three, { type: "choose", id: "a" }, { type: "sellerNext" });
    expect(status(s, "a")).toBe("skipped");
    expect(status(s, "b")).toBe("chosen");
  });
  it("stays available when nobody is left", () => {
    const s = apply(empty, interest("a"), { type: "choose", id: "a" }, { type: "sellerNext" });
    expect(s.itemStatus).toBe("available");
    expect(status(s, "a")).toBe("skipped");
  });
  it("expires a reservation", () => {
    const s = apply(three, { type: "choose", id: "a" }, { type: "expire" });
    expect(s.itemStatus).toBe("available");
    expect(status(s, "a")).toBe("expired");
  });
  it("sells only when both tap Collected", () => {
    const one = apply(three, { type: "choose", id: "a" }, { type: "collected", by: "buyer" }, { type: "collected", by: "buyer" });
    expect(one.itemStatus).toBe("reserved");
    const done = apply(one, { type: "collected", by: "seller" });
    expect(done.itemStatus).toBe("sold");
    expect(status(done, "a")).toBe("bought");
    expect(status(done, "b")).toBe("closed");
    expect(() => transition(done, interest("z"))).toThrow(QueueError);
  });
  it("rejects impossible moves", () => {
    expect(() => transition(three, { type: "collected", by: "seller" })).toThrow(QueueError);
    expect(() => transition(three, { type: "buyerCancel" })).toThrow(QueueError);
    expect(() => transition(three, { type: "withdraw", buyerId: "nobody" })).toThrow(QueueError);
    expect(() => transition({ ...empty, itemStatus: "pending" }, interest("a"))).toThrow(QueueError);
  });
});
