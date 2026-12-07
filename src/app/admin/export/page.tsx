import { Download } from "lucide-react";
import { requireAdmin } from "@/lib/server/auth";
import { EXPORT_TABLES } from "@/lib/server/export";
import { getT } from "@/lib/server/i18n";
import { PageTop } from "@/components/shell";

export const metadata = { title: "Export" };

export default async function Export() {
  await requireAdmin("/admin/export");
  const t = await getT();
  return (
    <div className="space-y-3">
      <PageTop title={t("Export")} fallback="/admin" />
      <p className="text-muted">{t("Download any table as a CSV file. Files hold personal details, so store them safely.")}</p>
      <div className="grid grid-cols-2 gap-2 md:grid-cols-3">
        {EXPORT_TABLES.map((name) => (
          <a key={name} href={`/api/admin/export/${name}`} download className="btn btn-quiet justify-start" data-testid={`export-${name}`}>
            <Download size={18} aria-hidden /> {name}
          </a>
        ))}
      </div>
    </div>
  );
}
