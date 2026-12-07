"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BarChart3, CheckSquare, ClipboardList, Download, Flag, LayoutDashboard, Megaphone, MessageSquare, Settings, Tags, Users } from "lucide-react";
import { useT } from "./providers";

const LINKS = [
  ["/admin", "Dashboard", LayoutDashboard], ["/admin/analytics", "Tracking", BarChart3], ["/admin/users", "Users", Users],
  ["/admin/approvals", "Approvals", CheckSquare], ["/admin/reports", "Reports", Flag], ["/admin/catalog", "Lists", Tags],
  ["/admin/broadcast", "Announcements", Megaphone], ["/admin/sms", "SMS log", MessageSquare], ["/admin/audit", "Audit log", ClipboardList],
  ["/admin/export", "Export", Download], ["/admin/settings", "Settings", Settings],
] as const;

export function AdminNav() {
  const path = usePathname();
  const t = useT();
  return (
    <nav aria-label={t("Admin")} className="flex gap-1 overflow-x-auto pb-1 lg:w-52 lg:shrink-0 lg:flex-col">
      {LINKS.map(([href, label, Icon]) => {
        const active = href === "/admin" ? path === href : path.startsWith(href);
        return (
          <Link key={href} href={href} aria-current={active ? "page" : undefined}
            className={`flex min-h-12 shrink-0 items-center gap-2 rounded-xl px-3 font-medium ${active ? "bg-teal-600 text-white" : "hover:bg-teal-50"}`}>
            <Icon size={18} aria-hidden /> {t(label)}
          </Link>
        );
      })}
    </nav>
  );
}
