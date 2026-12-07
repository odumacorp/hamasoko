"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ArrowLeft, Bell, ChevronRight, Home, Languages, Map, MessageCircle, PlusCircle, Search, ShieldCheck, User, Users } from "lucide-react";
import { APP_NAME, COMPANY_NAME, COMPANY_URL } from "@/lib/config";
import { api } from "@/lib/client/api";
import { NAV_STACK, useApp } from "./providers";
import { ActionButton } from "./ui";

export function Logo({ href }: { href: string }) {
  return (
    <Link href={href} data-testid="logo" className="flex min-h-12 items-center gap-2" aria-label={`${APP_NAME}, home`}>
      <svg viewBox="0 0 32 32" className="h-8 w-8" aria-hidden>
        <rect width="32" height="32" rx="9" fill="#1F7A72" />
        <path d="M6 15l10-8 10 8v10a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2z" fill="#fff" />
        <path d="M11 20h9l-3-3m3 3l-3 3" stroke="#C2462B" strokeWidth="2.6" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <span className="text-lg font-bold leading-none">
        {APP_NAME}
        <span className="block text-[0.65rem] font-medium text-muted">{COMPANY_NAME}</span>
      </span>
    </Link>
  );
}

export function LanguageToggle() {
  const { locale, t } = useApp();
  const router = useRouter();
  const other = locale === "en" ? "sw" : "en";
  return (
    <button type="button" className="inline-flex h-12 min-w-12 items-center justify-center gap-1 rounded-xl px-2 text-sm font-semibold hover:bg-teal-50"
      aria-label={other === "sw" ? "Badilisha kwa Kiswahili" : "Switch to English"} title={t("Language")}
      onClick={async () => {
        await api("prefs", "POST", { locale: other });
        router.refresh();
      }}>
      <Languages size={20} aria-hidden /> {other.toUpperCase()}
    </button>
  );
}

const count = (n: number) => (n > 9 ? "9+" : n);

export function Header() {
  const { viewer, unread, t } = useApp();
  const links = [
    { href: viewer ? "/home" : "/", label: t("Home"), icon: Home },
    { href: "/browse", label: t("Find items"), icon: Search },
    { href: "/map", label: t("Map"), icon: Map },
    { href: "/sell", label: t("Sell"), icon: PlusCircle },
    ...(viewer ? [{ href: "/chats", label: t("Chats"), icon: MessageCircle }, { href: "/me", label: t("Me"), icon: User }] : []),
  ];
  return (
    <header className="sticky top-0 z-[1000] border-b border-line bg-white/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-2 px-3">
        <Logo href={viewer ? "/home" : "/"} />
        <nav aria-label={t("Main")} className="hidden items-center gap-1 md:flex">
          {links.slice(1).map((l) => (
            <Link key={l.href} href={l.href} className="flex min-h-12 items-center gap-2 rounded-xl px-3 font-medium hover:bg-teal-50">
              <l.icon size={18} aria-hidden /> {l.label}
              {l.href === "/chats" && unread.messages > 0 && <span className="badge bg-coral-600 text-white">{count(unread.messages)}</span>}
            </Link>
          ))}
        </nav>
        <div className="flex items-center">
          <LanguageToggle />
          {viewer ? (
            <>
              {viewer.role === "admin" && !viewer.helping && (
                <Link href="/admin" className="icon-btn" aria-label={t("Admin")}><ShieldCheck aria-hidden /></Link>
              )}
              <Link href="/notifications" className="icon-btn relative" aria-label={`${t("Notifications")} (${unread.notifications})`} data-testid="bell">
                <Bell aria-hidden />
                {unread.notifications > 0 && <span className="badge absolute right-1 top-1 bg-coral-600 text-white">{count(unread.notifications)}</span>}
              </Link>
            </>
          ) : (
            <Link href="/signin" className="btn btn-quiet">{t("Sign in")}</Link>
          )}
        </div>
      </div>
    </header>
  );
}

export function BottomNav() {
  const { viewer, unread, t } = useApp();
  const path = usePathname();
  if (path.startsWith("/admin") || /^\/chats\/./.test(path)) return null;
  const tabs = [
    { href: viewer ? "/home" : "/", label: t("Home"), icon: Home },
    { href: "/map", label: t("Map"), icon: Map },
    { href: "/sell", label: t("Sell"), icon: PlusCircle, main: true },
    { href: "/chats", label: t("Chats"), icon: MessageCircle, badge: unread.messages },
    { href: "/me", label: t("Me"), icon: User },
  ];
  return (
    <nav aria-label={t("Tabs")} className="fixed inset-x-0 bottom-0 z-[1000] grid grid-cols-5 border-t border-line bg-white pb-[env(safe-area-inset-bottom)] md:hidden">
      {tabs.map((x) => {
        const active = path === x.href;
        return (
          <Link key={x.label} href={x.href} aria-current={active ? "page" : undefined}
            className={`relative flex min-h-16 flex-col items-center justify-center gap-0.5 text-xs font-semibold ${active ? "text-teal-700" : "text-muted"}`}>
            <span className={x.main ? "rounded-full bg-coral-600 p-1.5 text-white" : "p-1.5"}><x.icon size={22} aria-hidden /></span>
            {x.label}
            {!!x.badge && <span className="badge absolute right-3 top-1 bg-coral-600 text-white">{count(x.badge)}</span>}
          </Link>
        );
      })}
    </nav>
  );
}

/** The orange strip shown the whole time an agent acts for someone. */
export function AssistBanner() {
  const { viewer, t } = useApp();
  if (!viewer?.helping) return null;
  return (
    <div role="status" data-testid="assist-banner" className="sticky top-16 z-[999] flex flex-wrap items-center justify-center gap-3 bg-orange-500 px-3 py-1 font-semibold text-black">
      <Users size={20} aria-hidden /> {t("You are helping {name}. Everything you do is recorded.", { name: viewer.name })}
      <ActionButton path="admin/act-stop" then="/admin/users" reload className="btn min-h-12 bg-black text-white">{t("Stop helping")}</ActionButton>
    </div>
  );
}

export type Crumb = { label: string; href?: string };

export function BackButton({ fallback }: { fallback: string }) {
  const router = useRouter();
  const { t } = useApp();
  return (
    <button type="button" data-testid="back" className="-ml-2 inline-flex min-h-12 items-center gap-1 rounded-xl px-2 font-semibold hover:bg-teal-50"
      onClick={() => {
        const stack: string[] = JSON.parse(sessionStorage.getItem(NAV_STACK) ?? "[]");
        if (stack.length > 1 && window.history.length > 1) router.back();
        else router.push(fallback);
      }}>
      <ArrowLeft size={20} aria-hidden /> {t("Back")}
    </button>
  );
}

export function PageTop({ title, fallback, crumbs, children }: { title: string; fallback: string; crumbs?: Crumb[]; children?: React.ReactNode }) {
  const { t } = useApp();
  return (
    <div className="mb-4">
      <div className="flex items-center justify-between gap-2">
        <BackButton fallback={fallback} />
        {children}
      </div>
      {crumbs && (
        <nav aria-label={t("Breadcrumbs")} className="flex flex-wrap items-center gap-1 text-sm text-muted">
          {crumbs.map((c, i) => (
            <span key={`${c.label}-${i}`} className="flex items-center gap-1">
              {i > 0 && <ChevronRight size={14} aria-hidden />}
              {c.href ? <Link href={c.href} className="tap-link text-sm">{c.label}</Link> : <span aria-current="page">{c.label}</span>}
            </span>
          ))}
        </nav>
      )}
      {title && <h1>{title}</h1>}
    </div>
  );
}

export function Footer() {
  const { t } = useApp();
  const path = usePathname();
  if (path.startsWith("/admin") || path.startsWith("/chats") || path === "/map") return null;
  const links = [
    { href: "/contact", label: t("Contact") },
    { href: "/help", label: t("Help") },
    { href: "/privacy", label: t("Privacy policy") },
    { href: "/terms", label: t("Terms") },
  ];
  return (
    <footer className="mt-12 border-t border-line bg-white">
      <div className="mx-auto flex max-w-6xl flex-col items-center gap-2 px-4 py-6 text-sm md:flex-row md:justify-between">
        <p>
          {t("A product of")}{" "}
          <a href={COMPANY_URL} className="tap-link" target="_blank" rel="noopener noreferrer">{COMPANY_NAME}</a>
        </p>
        <nav aria-label={t("Footer")} className="flex flex-wrap justify-center gap-x-5">
          {links.map((l) => <Link key={l.href} href={l.href} className="tap-link">{l.label}</Link>)}
        </nav>
      </div>
    </footer>
  );
}
