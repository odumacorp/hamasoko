import { describe, expect, it } from "vitest";
import { APPROX_RADIUS_M, boundingBox, distanceKm, formatDistance, offsetPoint } from "@/lib/domain/geo";

const kilimani = { lat: -1.2907, lng: 36.7869 };
const nyali = { lat: -4.0225, lng: 39.7136 };

describe("distance", () => {
  it("is zero for the same point and symmetric", () => {
    expect(distanceKm(kilimani, kilimani)).toBe(0);
    expect(distanceKm(kilimani, nyali)).toBeCloseTo(distanceKm(nyali, kilimani), 9);
  });
  it("matches known distances", () => {
    // Nairobi to Mombasa is about 440 km in a straight line.
    expect(distanceKm(kilimani, nyali)).toBeGreaterThan(430);
    expect(distanceKm(kilimani, nyali)).toBeLessThan(460);
    expect(distanceKm({ lat: 0, lng: 36 }, { lat: 1, lng: 36 })).toBeCloseTo(111.19, 1);
  });
  it("formats metres and kilometres", () => {
    expect(formatDistance(0.01)).toBe("100 m");
    expect(formatDistance(0.45)).toBe("500 m");
    expect(formatDistance(2.345)).toBe("2.3 km");
    expect(formatDistance(441.6)).toBe("442 km");
  });
  it("draws a box that contains the radius", () => {
    const b = boundingBox(kilimani, 5);
    expect(distanceKm(kilimani, { lat: b.maxLat, lng: kilimani.lng })).toBeCloseTo(5, 1);
    expect(distanceKm(kilimani, { lat: kilimani.lat, lng: b.minLng })).toBeCloseTo(5, 1);
  });
});

describe("approximate pin", () => {
  it("always moves the pin but keeps the true spot inside the circle", () => {
    for (let a = 0; a < 1; a += 0.13)
      for (let b = 0; b < 1; b += 0.11) {
        const metres = distanceKm(kilimani, offsetPoint(kilimani, a, b)) * 1000;
        expect(metres).toBeGreaterThan(75);
        expect(metres).toBeLessThan(APPROX_RADIUS_M);
      }
  });
});
