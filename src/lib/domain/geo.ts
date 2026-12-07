export type Point = { lat: number; lng: number };

const EARTH_KM = 6371;
const rad = (d: number) => (d * Math.PI) / 180;

/** Great-circle distance in kilometres. */
export function distanceKm(a: Point, b: Point): number {
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function formatDistance(km: number): string {
  if (km < 1) return `${Math.max(100, Math.round(km * 10) * 100)} m`;
  return km < 10 ? `${km.toFixed(1)} km` : `${Math.round(km)} km`;
}

/** A square around a point, used to narrow database queries before measuring. */
export function boundingBox(center: Point, km: number) {
  const dLat = km / 111.32;
  const dLng = km / (111.32 * Math.max(0.1, Math.cos(rad(center.lat))));
  return { minLat: center.lat - dLat, maxLat: center.lat + dLat, minLng: center.lng - dLng, maxLng: center.lng + dLng };
}

export const APPROX_RADIUS_M = 300;

/**
 * Moves a pin 80 to 250 m in a direction taken from two values in [0, 1).
 * The result is stored once, so repeat views cannot be averaged to find the pin,
 * and the true spot always lies inside the 300 m circle drawn around it.
 */
export function offsetPoint(p: Point, r1: number, r2: number): Point {
  const metres = 80 + r1 * 170;
  const angle = r2 * 2 * Math.PI;
  return {
    lat: p.lat + (metres * Math.cos(angle)) / 111_320,
    lng: p.lng + (metres * Math.sin(angle)) / (111_320 * Math.cos(rad(p.lat))),
  };
}
