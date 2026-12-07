import Link from "next/link";
import { notFound } from "next/navigation";
import { Headset } from "lucide-react";
import { db } from "@/lib/server/db";
import { requireAdmin } from "@/lib/server/auth";
import { getT } from "@/lib/server/i18n";
import { canActAs } from "@/lib/domain/permissions";
import { displayPhone } from "@/lib/domain/format";
import { PageTop } from "@/components/shell";
import { ActionButton } from "@/components/ui";
import { ResetPassword } from "@/components/admin-forms";
import { StatusBadge } from "@/components/cards";

export const metadata = { title: "User" };

export default async function UserDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await requireAdmin(`/admin/users/${id}`);
  const t = await getT();
  const u = await db.user.findUnique({
    where: { id },
    include: { profile: true, sales: { include: { location: true, items: { where: { status: { not: "removed" } } } } }, lookingFor: true },
  });
  if (!u) notFound();
  const [events, audits, reports] = await Promise.all([
    db.analyticsEvent.findMany({ where: { userId: id }, orderBy: { createdAt: "desc" }, take: 60 }),
    db.auditLog.findMany({ where: { OR: [{ onBehalfOf: id }, { targetId: id }] }, orderBy: { createdAt: "desc" }, take: 30 }),
    db.report.findMany({ where: { OR: [{ reporterId: id }, { againstId: id }] } }),
  ]);
  const name = `${u.profile?.firstName} ${u.profile?.lastName}`.trim();
  const self = session.actor.id === u.id;
  const when = (d: Date) => d.toLocaleString("en-KE", { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Nairobi" });
  const action = (a: string, label: string, danger = false) => (
    <ActionButton path={`admin/users/${u.id}`} method="PATCH" body={{ action: a }} success={t("Saved.")}
      confirm={danger ? { title: t("{action}: {name}?", { action: t(label), name }), yes: t(label), danger: true } : undefined}>{t(label)}</ActionButton>
  );
  return (
    <div className="space-y-5">
      <PageTop title={name} fallback="/admin/users" crumbs={[{ label: t("Users"), href: "/admin/users" }, { label: name }]} />
      <p className="card p-4">
        {displayPhone(u.phone)} {u.email && `· ${u.email}`} · {t(u.role === "admin" ? "Admin" : "Member")} · {t(u.status === "active" ? "Active" : u.status === "banned" ? "Banned" : "Suspended")} · {u.verified ? t("Verified") : t("Not verified")} · {t("Joined {date}", { date: when(u.createdAt) })}
      </p>
      {!self && (
        <div className="flex flex-wrap gap-2">
          {canActAs(session.actor, u) && (
            <ActionButton path={`admin/act/${u.id}`} then="/home" reload className="btn btn-accent"><Headset size={18} aria-hidden /> {t("Act on behalf of")}</ActionButton>
          )}
          {u.verified ? action("unverify", "Remove verification") : action("verify", "Verify")}
          {u.status === "active" ? <>{action("suspend", "Suspend", true)}{action("ban", "Ban", true)}</> : action("restore", "Restore")}
          {u.role === "admin" ? action("make_member", "Make member", true) : action("make_admin", "Make admin", true)}
          <ResetPassword userId={u.id} />
        </div>
      )}
      <section className="space-y-2">
        <h2>{t("Sales and items")}</h2>
        {u.sales.map((s) => (
          <div key={s.id} className="card p-3">
            <Link href={`/sales/${s.id}`} className="tap-link">{t("Sale in {area}", { area: s.location.area })}</Link>
            <ul>{s.items.map((i) => <li key={i.id} className="flex items-center gap-2"><Link href={`/items/${i.id}`} className="tap-link">{i.name}</Link><StatusBadge status={i.status} /></li>)}</ul>
          </div>
        ))}
        {!u.sales.length && <p className="text-muted">{t("No sales.")}</p>}
        {u.lookingFor.map((w) => <p key={w.id}><Link href={`/looking-for/${w.id}`} className="tap-link">{t("Looking for")}: {w.title}</Link></p>)}
        {reports.map((r) => <p key={r.id}><Link href={`/admin/reports/${r.id}`} className="tap-link">{t("Report")}: {r.type.replace(/_/g, " ")} ({r.status})</Link></p>)}
      </section>
      <section className="space-y-2">
        <h2>{t("Activity")}</h2>
        <ol className="card max-h-96 divide-y divide-line overflow-auto text-sm" data-testid="timeline" tabIndex={0} aria-label={t("Activity")}>
          {events.map((e) => <li key={e.id} className="flex justify-between gap-3 p-2"><span>{e.type.replace(/_/g, " ")} {e.term ?? e.path ?? e.area ?? ""}</span><time className="shrink-0 text-muted">{when(e.createdAt)}</time></li>)}
          {!events.length && <li className="p-2 text-muted">{t("No activity yet.")}</li>}
        </ol>
      </section>
      {audits.length > 0 && (
        <section className="space-y-2">
          <h2>{t("Help and changes by staff")}</h2>
          <ul className="card divide-y divide-line text-sm">
            {audits.map((a) => <li key={a.id} className="flex justify-between gap-3 p-2"><span>{a.adminName}: {a.action}</span><time className="shrink-0 text-muted">{when(a.createdAt)}</time></li>)}
          </ul>
        </section>
      )}
    </div>
  );
}
