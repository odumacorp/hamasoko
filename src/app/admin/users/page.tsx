import Link from "next/link";
import { Search, UserPlus } from "lucide-react";
import { db } from "@/lib/server/db";
import { requireAdmin } from "@/lib/server/auth";
import { getT } from "@/lib/server/i18n";
import { displayPhone, normalizePhone } from "@/lib/domain/format";
import { PageTop } from "@/components/shell";

export const metadata = { title: "Users" };

export default async function Users({ searchParams }: { searchParams: Promise<{ q?: string; status?: string; role?: string }> }) {
  await requireAdmin("/admin/users");
  const t = await getT();
  const { q = "", status = "", role = "" } = await searchParams;
  const rows = await db.user.findMany({
    where: { ...(status ? { status } : {}), ...(role ? { role } : {}) },
    include: { profile: true, _count: { select: { sales: true, interests: true } } },
    orderBy: { createdAt: "desc" },
  });
  const needle = q.trim().toLowerCase();
  const phone = normalizePhone(needle);
  const users = rows.filter((u) =>
    !needle || `${u.profile?.firstName} ${u.profile?.lastName} ${u.phone} ${displayPhone(u.phone).replace(/ /g, "")} ${u.email ?? ""}`.toLowerCase().includes(needle) || u.phone === phone);
  return (
    <div className="space-y-4">
      <PageTop title={t("Users")} fallback="/admin"><Link href="/admin/users/new" className="btn btn-primary"><UserPlus size={18} aria-hidden /> {t("Add user")}</Link></PageTop>
      <form method="get" className="flex flex-wrap gap-2">
        <label className="min-w-48 flex-1"><span className="sr-only">{t("Search")}</span><input name="q" defaultValue={q} className="input" placeholder={t("Name or phone")} /></label>
        <label><span className="sr-only">{t("Status")}</span>
          <select name="status" defaultValue={status} className="input"><option value="">{t("Any status")}</option><option value="active">{t("Active")}</option><option value="suspended">{t("Suspended")}</option><option value="banned">{t("Banned")}</option></select></label>
        <label><span className="sr-only">{t("Role")}</span>
          <select name="role" defaultValue={role} className="input"><option value="">{t("Any role")}</option><option value="member">{t("Member")}</option><option value="admin">{t("Admin")}</option></select></label>
        <button className="btn btn-quiet" type="submit"><Search size={18} aria-hidden /> {t("Search")}</button>
      </form>
      <div className="table-wrap">
        <table className="data">
          <thead><tr><th>{t("Name")}</th><th>{t("Phone")}</th><th>{t("Role")}</th><th>{t("Status")}</th><th>{t("Sales")}</th><th>{t("Interested")}</th></tr></thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id}>
                <td><Link href={`/admin/users/${u.id}`} className="tap-link">{u.profile?.firstName} {u.profile?.lastName}</Link>{u.assisted && <span className="badge ml-1 bg-orange-100 text-orange-900">{t("Assisted")}</span>}</td>
                <td>{displayPhone(u.phone)}</td><td>{t(u.role === "admin" ? "Admin" : "Member")}</td>
                <td>{t(u.status === "active" ? "Active" : u.status === "banned" ? "Banned" : "Suspended")}{u.verified && ` · ${t("Verified")}`}</td>
                <td>{u._count.sales}</td><td>{u._count.interests}</td>
              </tr>
            ))}
            {!users.length && <tr><td colSpan={6}>{t("Nobody matches.")}</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
