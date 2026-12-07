import { randomBytes } from "node:crypto";
import { APP_URL, DEMO_MODE, secret } from "./env";
import { HttpError } from "./errors";
import { APP_NAME } from "../config";

export type StkResult = { checkoutId: string; status: "pending" | "paid"; code?: string };
export interface PaymentProvider {
  stkPush(phone: string, amountKes: number, reference: string): Promise<StkResult>;
}

const mockProvider: PaymentProvider = {
  async stkPush() {
    const code = `SIM${randomBytes(4).toString("hex").slice(0, 7).toUpperCase()}`;
    return { checkoutId: `demo-${randomBytes(8).toString("hex")}`, status: "paid", code };
  },
};

const daraja: PaymentProvider = {
  async stkPush(phone, amountKes, reference) {
    const base = process.env.MPESA_ENV === "production" ? "https://api.safaricom.co.ke" : "https://sandbox.safaricom.co.ke";
    const basic = Buffer.from(`${process.env.MPESA_CONSUMER_KEY}:${process.env.MPESA_CONSUMER_SECRET}`).toString("base64");
    const auth = await fetch(`${base}/oauth/v1/generate?grant_type=client_credentials`, {
      headers: { Authorization: `Basic ${basic}` },
      signal: AbortSignal.timeout(15_000),
    });
    if (!auth.ok) throw new HttpError(502, "M-Pesa is not responding. Please pay in cash or try again.");
    const { access_token } = (await auth.json()) as { access_token: string };
    const timestamp = new Date(Date.now() + 3 * 3_600_000).toISOString().replace(/\D/g, "").slice(0, 14);
    const shortcode = process.env.MPESA_SHORTCODE ?? "";
    const msisdn = phone.replace("+", "");
    const res = await fetch(`${base}/mpesa/stkpush/v1/processrequest`, {
      method: "POST",
      headers: { Authorization: `Bearer ${access_token}`, "Content-Type": "application/json" },
      signal: AbortSignal.timeout(15_000),
      body: JSON.stringify({
        BusinessShortCode: shortcode,
        Password: Buffer.from(`${shortcode}${process.env.MPESA_PASSKEY}${timestamp}`).toString("base64"),
        Timestamp: timestamp,
        TransactionType: "CustomerPayBillOnline",
        Amount: amountKes,
        PartyA: msisdn,
        PartyB: shortcode,
        PhoneNumber: msisdn,
        CallBackURL: `${APP_URL}/api/mpesa/callback/${secret("CRON_SECRET")}`,
        AccountReference: reference.slice(0, 12),
        TransactionDesc: `${APP_NAME} item`,
      }),
    });
    const data = (await res.json()) as { CheckoutRequestID?: string };
    if (!res.ok || !data.CheckoutRequestID)
      throw new HttpError(502, "M-Pesa is not responding. Please pay in cash or try again.");
    return { checkoutId: data.CheckoutRequestID, status: "pending" };
  },
};

export const paymentProvider = (): PaymentProvider => (DEMO_MODE ? mockProvider : daraja);
