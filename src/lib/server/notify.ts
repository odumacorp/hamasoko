import { db } from "./db";
import { publish } from "./bus";
import { sendSms } from "./sms";
import { sendPush } from "./push";
import { translate } from "../i18n";
import { NOTIFICATION_TEXT, fill } from "../notification-text";
import { APP_URL } from "./env";

export async function notify(userId: string, type: string, params: Record<string, string | number> = {}, href = "/notifications") {
  const user = await db.user.findUnique({ where: { id: userId }, include: { profile: true } });
  if (!user || user.status === "banned") return;
  const p = user.profile;
  if (p?.notifyApp ?? true) {
    await db.notification.create({ data: { userId, type, params: JSON.stringify(params), href } });
    publish(userId, { type: "notification" });
  }
  const locale = p?.locale ?? "en";
  const tpl = NOTIFICATION_TEXT[type];
  const title = fill(translate(locale, tpl.title), params);
  const body = fill(translate(locale, tpl.body), params);
  // Messages reach phones through the chat SMS bridge instead.
  if (type !== "message" && (p?.notifySms || user.assisted)) await sendSms(user.phone, `${title}. ${body} ${APP_URL}${href}`);
  if (p?.notifyPush) await sendPush(userId, { title, body, href });
}
