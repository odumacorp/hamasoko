import Link from "next/link";
import { db } from "@/lib/server/db";
import { requireAdmin } from "@/lib/server/auth";
import { getT } from "@/lib/server/i18n";
import { REPORT_LABELS } from "@/lib/config";
import { PageTop } from "@/components/shell";

export const metadata = { title: "Reports" };

export default async function Reports({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  await requireAdmin("/admin/reports");
  const t = await getT();
  const status = (await searchParams).status ?? "";
  const reports = await db.report.findMany({ where: status ? { status } : {}, orderBy: { createdAt: "desc" } });
  const names = await db.profile.findMany({ where: { userId: { in: reports.flatMap((r) => [r.reporterId, r.againstId ?? ""]) } } });
  const name = (id: string | null) => names.find((n) => n.userId === id)?.firstName ?? "–";
  return (
    <div className="space-y-3">
      <PageTop title={t("Reports and disputes")} fallback="/admin" />
      <div className="flex flex-wrap gap-2">
        {[["", "All"], ["open", "Open"], ["in_review", "In review"], ["resolved", "Resolved"], ["dismissed", "Dismissed"]].map(([value, label]) => (
          <Link key={label} href={value ? `?status=${value}` : "/admin/reports"} replace className="chip" aria-current={status === value}>{t(label)}</Link>
        ))}
      </div>
      {reports.map((r) => (
        <Link key={r.id} href={`/admin/reports/${r.id}`} className="card block p-3" data-testid="report">
          <strong>{t(REPORT_LABELS[r.type])}</strong> <span className="badge bg-teal-50">{t(r.status === "in_review" ? "In review" : r.status === "open" ? "Open" : r.status === "resolved" ? "Resolved" : "Dismissed")}</span>
          <span className="block text-sm text-muted">{name(r.reporterId)} → {name(r.againstId)} · {r.createdAt.toLocaleDateString("en-KE", { timeZone: "Africa/Nairobi" })}</span>
          <span className="line-clamp-2 block">{r.details}</span>
        </Link>
      ))}
      {!reports.length && <p className="text-muted">{t("No reports here.")}</p>}
    </div>
  );
}
