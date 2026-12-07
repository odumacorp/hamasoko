import webpush from "web-push";
import { db } from "./db";

export const pushPublicKey = () => process.env.VAPID_PUBLIC_KEY ?? "";

export async function sendPush(userId: string, payload: { title: string; body: string; href: string }) {
  const publicKey = pushPublicKey();
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  if (!publicKey || !privateKey) return;
  const subs = await db.pushSubscription.findMany({ where: { userId } });
  for (const s of subs) {
    try {
      await webpush.sendNotification(
        { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
        JSON.stringify(payload),
        { vapidDetails: { subject: process.env.VAPID_SUBJECT || "mailto:support@odumacorp.com", publicKey, privateKey }, timeout: 8000 },
      );
    } catch (err) {
      const code = (err as { statusCode?: number }).statusCode;
      if (code === 404 || code === 410) await db.pushSubscription.delete({ where: { id: s.id } });
    }
  }
}
