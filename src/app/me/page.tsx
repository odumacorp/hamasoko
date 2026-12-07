import Link from "next/link";
import { Bell, ChevronRight, Heart, HelpCircle, ListChecks, ShieldCheck, Store, Search, UserRound } from "lucide-react";
import { db } from "@/lib/server/db";
import { requireUser } from "@/lib/server/auth";
import { pushPublicKey } from "@/lib/server/push";
import { getT } from "@/lib/server/i18n";
import { displayPhone } from "@/lib/domain/format";
import { PageTop } from "@/components/shell";
import { ProfileForms, SignOut } from "@/components/profile";
import { ActionButton } from "@/components/ui";
import { HowItWorksLink } from "@/components/how-it-works";

export const metadata = { title: "Me" };

export default async function Me() {
  const session = await requireUser("/me");
  const { user } = session;
  const t = await getT();
  const p = user.profile!;
  const blocks = await db.block.findMany({ where: { blockerId: user.id } });
  const blocked = await db.profile.findMany({ where: { userId: { in: blocks.map((b) => b.blockedId) } } });
  const links = [
    { href: "/activity", label: t("My activity"), icon: ListChecks },
    { href: "/my-sale", label: t("My sale"), icon: Store },
    { href: "/me/favorites", label: t("Favourites"), icon: Heart },
    { href: "/activity?tab=looking", label: t("Looking for"), icon: Search },
    { href: "/notifications", label: t("Notifications"), icon: Bell },
    { href: `/users/${user.id}`, label: t("My public profile"), icon: UserRound },
    { href: "/help", label: t("Help"), icon: HelpCircle },
    ...(session.actor.role === "admin" && !session.helping ? [{ href: "/admin", label: t("Admin"), icon: ShieldCheck }] : []),
  ].filter((l) => !(user.role === "admin" && l.href.startsWith("/users/")));
  return (
    <div className="mx-auto max-w-xl space-y-5">
      <PageTop title={t("Me")} fallback="/home"><HowItWorksLink /></PageTop>
      <p className="text-muted">{p.firstName} {p.lastName} · {displayPhone(user.phone)} {user.verified && `· ${t("Verified")}`}</p>
      <nav aria-label={t("My pages")} className="card divide-y divide-line">
        {links.map((l) => (
          <Link key={l.href} href={l.href} className="flex min-h-14 items-center gap-3 px-4 font-medium hover:bg-teal-50">
            <l.icon size={20} className="text-teal-700" aria-hidden /> <span className="flex-1">{l.label}</span> <ChevronRight size={18} aria-hidden />
          </Link>
        ))}
      </nav>
      <ProfileForms pushKey={pushPublicKey()} profile={{
        firstName: p.firstName, lastName: p.lastName, photoUrl: p.photoUrl, homeArea: p.homeArea ?? "", largeText: p.largeText,
        notifyApp: p.notifyApp, notifySms: p.notifySms, notifyPush: p.notifyPush, chatBySms: p.chatBySms,
      }} />
      {blocked.length > 0 && (
        <section className="card space-y-2 p-4">
          <h2>{t("Blocked people")}</h2>
          {blocked.map((b) => (
            <div key={b.userId} className="flex items-center justify-between gap-2">
              <span>{b.firstName}</span>
              <ActionButton path={`blocks/${b.userId}`} method="DELETE" success={t("Unblocked.")}>{t("Unblock")}</ActionButton>
            </div>
          ))}
        </section>
      )}
      <SignOut />
    </div>
  );
}
