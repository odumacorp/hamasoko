import { describe, expect, it } from "vitest";
import { autoDropPrice, countdown, cutPrice, daysUntil, reservationExpiry, saleStatus } from "@/lib/domain/lifecycle";

const now = new Date("2026-03-10T09:00:00Z"); // noon in Kenya
const day = (d: string) => new Date(`2026-03-${d}T09:00:00Z`);
const sale = (move: string, last = move, closedAt: Date | null = null) => ({ moveOutDate: day(move), lastPickupDate: day(last), closedAt });

describe("expiry rules", () => {
  it("counts calendar days in Kenya time", () => {
    expect(daysUntil(day("15"), now)).toBe(5);
    // 22:00 UTC is already the next day in Nairobi.
    expect(daysUntil(day("11"), new Date("2026-03-10T22:00:00Z"))).toBe(0);
  });
  it("words the countdown", () => {
    expect(countdown(day("15"), now)).toEqual({ key: "Moving in {n} days", vars: { n: 5 } });
    expect(countdown(day("11"), now).key).toBe("Moving tomorrow");
    expect(countdown(day("10"), now).key).toBe("Moving today");
    expect(countdown(day("09"), now).key).toBe("Moved out");
  });
  it("marks sales active, ending soon and ended", () => {
    expect(saleStatus(sale("20"), now)).toBe("active");
    expect(saleStatus(sale("13"), now)).toBe("ending_soon");
    expect(saleStatus(sale("20", "12"), now)).toBe("ending_soon");
    expect(saleStatus(sale("10"), now)).toBe("ending_soon");
    expect(saleStatus(sale("09"), now)).toBe("ended");
    expect(saleStatus(sale("08", "14"), now)).toBe("ending_soon");
    expect(saleStatus(sale("20", "20", now), now)).toBe("ended");
  });
  it("sets reservation expiry in hours", () => {
    expect(reservationExpiry(now, 24).toISOString()).toBe("2026-03-11T09:00:00.000Z");
  });
});

describe("price drops", () => {
  const item = { priceKes: 10000, originalPriceKes: 10000, autoDropLevel: 0, priceType: "fixed" };
  it("cuts by a percentage to a tidy amount", () => {
    expect(cutPrice(10000, 10)).toBe(9000);
    expect(cutPrice(1234, 20)).toBe(990);
    expect(cutPrice(95, 10)).toBe(90);
    expect(cutPrice(10, 20)).toBe(10);
    expect(cutPrice(0, 20)).toBe(0);
  });
  it("drops 10% in the last week and 20% in the last three days, once each", () => {
    expect(autoDropPrice(item, 10)).toBeNull();
    expect(autoDropPrice(item, 7)).toEqual({ priceKes: 9000, autoDropLevel: 1 });
    expect(autoDropPrice({ ...item, priceKes: 9000, autoDropLevel: 1 }, 5)).toBeNull();
    expect(autoDropPrice({ ...item, priceKes: 9000, autoDropLevel: 1 }, 3)).toEqual({ priceKes: 8000, autoDropLevel: 2 });
    expect(autoDropPrice({ ...item, priceKes: 8000, autoDropLevel: 2 }, 0)).toBeNull();
  });
  it("never raises a price the seller already lowered, and skips free items", () => {
    expect(autoDropPrice({ ...item, priceKes: 5000 }, 3)).toEqual({ priceKes: 5000, autoDropLevel: 2 });
    expect(autoDropPrice({ ...item, priceType: "free", priceKes: 0 }, 1)).toBeNull();
  });
});
