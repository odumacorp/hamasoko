import { db } from "@/lib/server/db";
import { requireAdmin } from "@/lib/server/auth";
import { DEMO_MODE } from "@/lib/server/env";
import { getT } from "@/lib/server/i18n";
import { displayPhone } from "@/lib/domain/format";
import { PageTop } from "@/components/shell";
import { AdminForm } from "@/components/admin-forms";

export const metadata = { title: "SMS log" };

export default async function Sms({ searchParams }: { searchParams: Promise<{ box?: string }> }) {
  await requireAdmin("/admin/sms");
  const t = await getT();
  const box = (await searchParams).box === "in" ? "in" : "out";
  const rows = await db.smsLog.findMany({ where: { direction: box }, orderBy: { createdAt: "desc" }, take: 200 });
  return (
    <div className="space-y-4">
      <PageTop title={t("SMS log")} fallback="/admin" />
      <div className="flex gap-2">
        <a href="?box=out" className="chip" aria-current={box === "out"}>{t("Outbox")}</a>
        <a href="?box=in" className="chip" aria-current={box === "in"}>{t("Inbox")}</a>
      </div>
      {DEMO_MODE && (
        <details className="card px-4">
          <summary className="flex min-h-12 cursor-pointer items-center font-medium">{t("Send a test SMS as someone (demo)")}</summary>
          <div className="pb-4">
            <AdminForm path="admin/sms/simulate" submit="Send" onResult="delivered" reset fields={[
              { name: "phone", label: "From phone number", type: "tel" },
              { name: "text", label: "Message", type: "textarea" },
            ]} />
          </div>
        </details>
      )}
      <div className="table-wrap">
        <table className="data">
          <thead><tr><th>{t("When")}</th><th>{t("Phone")}</th><th>{t("Message")}</th><th>{t("Status")}</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td>{r.createdAt.toLocaleString("en-KE", { dateStyle: "short", timeStyle: "short", timeZone: "Africa/Nairobi" })}</td>
                <td>{displayPhone(r.phone)}</td><td className="whitespace-pre-wrap">{r.body}</td><td>{r.status}</td>
              </tr>
            ))}
            {!rows.length && <tr><td colSpan={4}>{t("No messages.")}</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
