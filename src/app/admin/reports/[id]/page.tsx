import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/server/db";
import { requireAdmin } from "@/lib/server/auth";
import { getT } from "@/lib/server/i18n";
import { REPORT_LABELS } from "@/lib/config";
import { PageTop } from "@/components/shell";
import { AdminForm } from "@/components/admin-forms";

export const metadata = { title: "Report" };

export default async function ReportDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireAdmin(`/admin/reports/${id}`);
  const t = await getT();
  const r = await db.report.findUnique({ where: { id }, include: { notes: { orderBy: { createdAt: "asc" } } } });
  if (!r) notFound();
  const names = await db.profile.findMany({ where: { userId: { in: [r.reporterId, r.againstId ?? "", ...r.notes.map((n) => n.authorId)] } } });
  const name = (uid: string) => names.find((n) => n.userId === uid)?.firstName ?? "–";
  const item = r.itemId ? await db.item.findUnique({ where: { id: r.itemId } }) : null;
  const title = t(REPORT_LABELS[r.type]);
  const audience: Record<string, string> = { internal: "Internal note", reporter: "To the reporter", against: "To the other person", both: "To both" };
  return (
    <div className="max-w-2xl space-y-4">
      <PageTop title={title} fallback="/admin/reports" crumbs={[{ label: t("Reports"), href: "/admin/reports" }, { label: title }]} />
      <div className="card space-y-1 p-4">
        <p>{r.details}</p>
        <p><Link href={`/admin/users/${r.reporterId}`} className="tap-link">{t("Reported by {name}", { name: name(r.reporterId) })}</Link></p>
        {r.againstId && <p><Link href={`/admin/users/${r.againstId}`} className="tap-link">{t("About {name}", { name: name(r.againstId) })}</Link></p>}
        {item && <p><Link href={`/items/${item.id}`} className="tap-link">{item.name}</Link></p>}
        <p data-testid="report-status">{t("Status")}: <strong>{t(r.status === "in_review" ? "In review" : r.status === "open" ? "Open" : r.status === "resolved" ? "Resolved" : "Dismissed")}</strong></p>
        {r.resolution && <p>{t("Outcome")}: {r.resolution}</p>}
      </div>
      <section className="space-y-2">
        <h2>{t("Notes and messages")}</h2>
        {r.notes.map((n) => <div key={n.id} className="card p-3"><p className="text-sm text-muted">{name(n.authorId)} · {t(audience[n.audience])}</p><p>{n.body}</p></div>)}
        <div className="card p-4">
          <AdminForm path={`admin/reports/${r.id}/notes`} submit="Add" reset fields={[
            { name: "audience", label: "Who sees it", type: "select", options: Object.entries(audience) },
            { name: "body", label: "Text", type: "textarea" },
          ]} />
        </div>
      </section>
      <section className="card p-4">
        <h2 className="mb-2">{t("Resolution")}</h2>
        <AdminForm path={`admin/reports/${r.id}`} method="PATCH" submit="Save status" fields={[
          { name: "status", label: "Status", type: "select", value: r.status, options: [["open", "Open"], ["in_review", "In review"], ["resolved", "Resolved"], ["dismissed", "Dismissed"]] },
          { name: "resolution", label: "Outcome", type: "textarea", value: r.resolution, help: "Sent to the reporter when resolved or dismissed." },
        ]} />
      </section>
    </div>
  );
}
