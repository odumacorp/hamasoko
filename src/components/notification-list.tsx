"use client";
import { useRouter } from "next/navigation";
import { Bell, CheckCheck } from "lucide-react";
import { api } from "@/lib/client/api";
import { useApp } from "./providers";
import { ActionButton } from "./ui";

export type Note = { id: string; title: string; body: string; href: string; read: boolean; when: string };

export function NotificationList({ notes }: { notes: Note[] }) {
  const { t, refreshUnread } = useApp();
  const router = useRouter();
  return (
    <div className="space-y-2">
      {notes.some((n) => !n.read) && (
        <ActionButton path="notifications/read" body={{}} success={t("All marked as read.")}><CheckCheck size={18} aria-hidden /> {t("Mark all as read")}</ActionButton>
      )}
      <ul className="space-y-2">
        {notes.map((n) => (
          <li key={n.id}>
            <button type="button" data-testid="notification"
              className={`card flex w-full items-start gap-3 p-3 text-left ${n.read ? "" : "border-teal-600 bg-teal-50"}`}
              onClick={async () => {
                if (!n.read) await api("notifications/read", "POST", { id: n.id }).catch(() => {});
                refreshUnread();
                // A note that points at this page still visibly changes to "read".
                if (n.href !== "/notifications") router.push(n.href);
                else router.refresh();
              }}>
              <Bell size={20} className="mt-1 shrink-0 text-teal-700" aria-hidden />
              <span>
                <strong className="block">{n.title}</strong>
                <span className="block">{n.body}</span>
                <span className="block text-sm text-muted">{n.when}{!n.read && ` · ${t("New")}`}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
