export const DEMO_MODE = process.env.DEMO_MODE === "true";
export const E2E_TEST = process.env.E2E_TEST === "true";
// Render supplies its own public address when none is set.
export const APP_URL = process.env.APP_URL || process.env.RENDER_EXTERNAL_URL || "http://localhost:3000";
export const SECURE_COOKIES = APP_URL.startsWith("https://");

export function secret(name: "SESSION_SECRET" | "CRON_SECRET" | "SMS_INBOUND_TOKEN"): string {
  const v = process.env[name];
  if (v && v !== "change-me") return v;
  if (process.env.NODE_ENV === "production" && !DEMO_MODE) throw new Error(`${name} must be set`);
  return `dev-only-${name}`;
}
