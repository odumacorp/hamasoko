import { db } from "@/lib/server/db";
import { requireUser } from "@/lib/server/auth";
import { getLocale, getT } from "@/lib/server/i18n";
import { NOTIFICATION_TEXT, fill } from "@/lib/notification-text";
import { PageTop } from "@/components/shell";
import { NotificationList } from "@/components/notification-list";
import { Empty } from "@/components/empty";

export const metadata = { title: "Notifications" };

export default async function Notifications() {
  const { user } = await requireUser("/notifications");
  const t = await getT();
  const locale = await getLocale();
  const rows = await db.notification.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: 100 });
  const notes = rows.map((n) => {
    const tpl = NOTIFICATION_TEXT[n.type] ?? NOTIFICATION_TEXT.announcement;
    const params = JSON.parse(n.params);
    if (params.price === "Free") params.price = t("Free");
    return {
      id: n.id, href: n.href, read: !!n.readAt,
      title: fill(t(tpl.title), params), body: fill(t(tpl.body), params),
      when: n.createdAt.toLocaleString(locale === "sw" ? "sw-KE" : "en-KE", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Africa/Nairobi" }),
    };
  });
  return (
    <div className="mx-auto max-w-2xl">
      <PageTop title={t("Notifications")} fallback="/home" />
      {notes.length ? <NotificationList notes={notes} /> : <Empty art="chat" title={t("No notifications yet")} href="/browse" action={t("Find items")} />}
    </div>
  );
}
