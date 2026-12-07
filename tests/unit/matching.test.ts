import { describe, expect, it } from "vitest";
import { matchDistance, type Offered, type Wanted } from "@/lib/domain/matching";

const now = new Date("2026-03-10T09:00:00Z");
const synonyms = [{ term: "kiti", means: "chair" }];
const want: Wanted = {
  id: "w", userId: "buyer", title: "3-seater sofa", categoryId: "furniture", maxPriceKes: 10000, radiusKm: 5,
  neededBy: null, status: "open", lat: -1.2061, lng: 36.7808,
};
const item: Offered = { sellerId: "seller", name: "Grey sofa", categoryId: "furniture", priceKes: 9500, priceType: "fixed", lat: -1.21, lng: 36.783 };
const run = (w: Partial<Wanted> = {}, i: Partial<Offered> = {}) => matchDistance({ ...want, ...w }, { ...item, ...i }, synonyms, now);

describe("matching Looking for posts", () => {
  it("matches a nearby item within budget and returns the distance", () => {
    expect(run()).toBeGreaterThan(0);
    expect(run()).toBeLessThan(1);
  });
  it("respects distance", () => {
    expect(run({}, { lat: -1.29, lng: 36.79 })).toBeNull();
    expect(run({ radiusKm: 25 }, { lat: -1.29, lng: 36.79 })).not.toBeNull();
  });
  it("respects price, with leeway when the seller takes offers", () => {
    expect(run({}, { priceKes: 11000 })).toBeNull();
    expect(run({}, { priceKes: 11000, priceType: "offers" })).not.toBeNull();
    expect(run({}, { priceKes: 13000, priceType: "offers" })).toBeNull();
    expect(run({ maxPriceKes: 100 }, { priceKes: 0, priceType: "free" })).not.toBeNull();
    expect(run({ maxPriceKes: null }, { priceKes: 90000 })).not.toBeNull();
  });
  it("respects category and words", () => {
    expect(run({}, { categoryId: "kitchen" })).toBeNull();
    expect(run({ categoryId: null }, { categoryId: "kitchen" })).not.toBeNull();
    expect(run({}, { name: "Coffee table" })).toBeNull();
    expect(run({ title: "kiti" }, { name: "Office chair" })).not.toBeNull();
  });
  it("ignores closed, expired and own posts", () => {
    expect(run({ status: "closed" })).toBeNull();
    expect(run({ neededBy: new Date("2026-03-09T09:00:00Z") })).toBeNull();
    expect(run({ neededBy: new Date("2026-03-10T00:00:00Z") })).not.toBeNull();
    expect(run({ userId: "seller" })).toBeNull();
  });
});
