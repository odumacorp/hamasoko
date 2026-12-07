import { E2E_TEST } from "./env";
import { HttpError } from "./errors";

const g = globalThis as unknown as { buckets?: Map<string, { count: number; reset: number }> };
const buckets = (g.buckets ??= new Map());

/** Fixed-window limiter held in memory (one server instance). */
export function rateLimit(key: string, max: number, windowMs: number) {
  const t = Date.now();
  const b = buckets.get(key);
  if (!b || b.reset < t) {
    buckets.set(key, { count: 1, reset: t + windowMs });
    if (buckets.size > 10_000) for (const [k, v] of buckets) if (v.reset < t) buckets.delete(k);
    return;
  }
  b.count += 1;
  // The test suite signs in far more often than a person would.
  if (b.count > (E2E_TEST && !key.startsWith("strict:") ? max * 50 : max))
    throw new HttpError(429, "Too many tries. Please wait a few minutes and try again.");
}

/** Forgets the count, e.g. after the right password, so only failures add up. */
export function clearLimit(key: string) {
  buckets.delete(key);
}
