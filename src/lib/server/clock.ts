import { E2E_TEST } from "./env";

const g = globalThis as unknown as { clockOffsetMs?: number };

/** The current time. Automated tests can move it forward. */
export function now(): Date {
  return new Date(Date.now() + (E2E_TEST ? (g.clockOffsetMs ?? 0) : 0));
}

export function setClockOffset(ms: number) {
  if (E2E_TEST) g.clockOffsetMs = ms;
}
