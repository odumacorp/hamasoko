import Link from "next/link";
import { Download } from "lucide-react";
import { db } from "@/lib/server/db";
import { requireAdmin } from "@/lib/server/auth";
import { getT } from "@/lib/server/i18n";
import { PageTop } from "@/components/shell";

export const metadata = { title: "Audit log" };

export default async function Audit() {
  await requireAdmin("/admin/audit");
  const t = await getT();
  const rows = await db.auditLog.findMany({ orderBy: { createdAt: "desc" }, take: 300 });
  const names = await db.profile.findMany({ where: { userId: { in: rows.flatMap((r) => (r.onBehalfOf ? [r.onBehalfOf] : [])) } } });
  return (
    <div className="space-y-3">
      <PageTop title={t("Audit log")} fallback="/admin"><a href="/api/admin/export/AuditLog" className="btn btn-quiet" download><Download size={18} aria-hidden /> CSV</a></PageTop>
      <div className="table-wrap">
        <table className="data">
          <thead><tr><th>{t("When")}</th><th>{t("Admin")}</th><th>{t("Action")}</th><th>{t("For")}</th><th>{t("Details")}</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td>{r.createdAt.toLocaleString("en-KE", { dateStyle: "short", timeStyle: "medium", timeZone: "Africa/Nairobi" })}</td>
                <td>{r.adminName}</td><td>{r.action}</td>
                <td>{r.onBehalfOf && <Link href={`/admin/users/${r.onBehalfOf}`} className="tap-link">{names.find((n) => n.userId === r.onBehalfOf)?.firstName}</Link>}</td>
                <td className="max-w-xs truncate" title={r.detail}>{r.detail}</td>
              </tr>
            ))}
            {!rows.length && <tr><td colSpan={5}>{t("Nothing recorded yet.")}</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
