import { db } from "./db";
import { DEMO_MODE } from "./env";

export interface SmsProvider {
  send(to: string, body: string): Promise<{ status: string }>;
}

const mockProvider: SmsProvider = {
  async send() {
    return { status: "sent (demo)" };
  },
};

const africasTalking: SmsProvider = {
  async send(to, body) {
    const username = process.env.AT_USERNAME ?? "";
    const host = username === "sandbox" ? "api.sandbox.africastalking.com" : "api.africastalking.com";
    const form = new URLSearchParams({ username, to, message: body });
    if (process.env.AT_SENDER_ID) form.set("from", process.env.AT_SENDER_ID);
    const res = await fetch(`https://${host}/version1/messaging`, {
      method: "POST",
      headers: { apiKey: process.env.AT_API_KEY ?? "", Accept: "application/json" },
      body: form,
      signal: AbortSignal.timeout(10_000),
    });
    return { status: res.ok ? "sent" : `failed (${res.status})` };
  },
};

export const smsProvider = (): SmsProvider => (DEMO_MODE ? mockProvider : africasTalking);

/** Sends and logs a message. A failed SMS never breaks the action that caused it. */
export async function sendSms(phone: string, body: string) {
  let status = "failed";
  try {
    status = (await smsProvider().send(phone, body)).status;
  } catch (err) {
    console.error("SMS send failed", err);
  }
  // One-time codes are not kept in the log outside demo mode.
  const logged = DEMO_MODE ? body : body.replace(/\b\d{6}\b/g, "******");
  await db.smsLog.create({ data: { direction: "out", phone, body: logged, status } });
}
