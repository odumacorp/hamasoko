import { Trash2 } from "lucide-react";
import { db } from "@/lib/server/db";
import { requireAdmin } from "@/lib/server/auth";
import { getT } from "@/lib/server/i18n";
import { PageTop } from "@/components/shell";
import { AdminForm, type FieldSpec } from "@/components/admin-forms";
import { ActionButton } from "@/components/ui";
import { CATEGORY_ICONS, CategoryIcon } from "@/components/icons";

export const metadata = { title: "Lists" };

export default async function Catalog() {
  await requireAdmin("/admin/catalog");
  const t = await getT();
  const [categories, synonyms, prohibited] = await Promise.all([
    db.category.findMany({ orderBy: { sort: "asc" } }),
    db.synonym.findMany({ orderBy: { term: "asc" } }),
    db.prohibitedItem.findMany({ orderBy: { label: "asc" } }),
  ]);
  const fields = (c?: (typeof categories)[number]): FieldSpec[] => [
    { name: "name", label: "Name in English", value: c?.name },
    { name: "nameSw", label: "Name in Swahili", value: c?.nameSw },
    { name: "icon", label: "Icon", type: "select", value: c?.icon, options: Object.keys(CATEGORY_ICONS).map((k) => [k, k]) },
    { name: "tint", label: "Tile colour", type: "color", value: c?.tint ?? "#E3F2F0" },
    { name: "active", label: "Shown to people", type: "checkbox", value: c?.active ?? true },
  ];
  const remove = (path: string) => (
    <ActionButton path={path} method="DELETE" success={t("Removed.")} confirm={{ title: t("Remove this?"), yes: t("Remove"), danger: true }}>
      <Trash2 size={16} aria-hidden /> {t("Remove")}
    </ActionButton>
  );
  return (
    <div className="max-w-2xl space-y-6">
      <PageTop title={t("Lists")} fallback="/admin" />
      <section className="space-y-2">
        <h2>{t("Categories and icons")}</h2>
        {categories.map((c) => (
          <details key={c.id} className="card px-3">
            <summary className="flex min-h-12 cursor-pointer items-center gap-2 font-medium">
              <span className="rounded-lg p-1" style={{ background: c.tint }}><CategoryIcon name={c.icon} /></span> {c.name} · {c.nameSw} {!c.active && `(${t("hidden")})`}
            </summary>
            <div className="py-3"><AdminForm path="admin/categories" extra={{ id: c.id }} submit="Save" fields={fields(c)} /></div>
          </details>
        ))}
        <details className="card px-3">
          <summary className="flex min-h-12 cursor-pointer items-center font-medium">{t("Add a category")}</summary>
          <div className="py-3"><AdminForm path="admin/categories" submit="Add" reset fields={fields()} /></div>
        </details>
      </section>
      <section className="space-y-2">
        <h2>{t("Swahili search words")}</h2>
        <div className="card p-4">
          <AdminForm path="admin/synonyms" submit="Add" reset fields={[{ name: "term", label: "Word", help: "For example: kitanda" }, { name: "means", label: "Means", help: "For example: bed" }]} />
        </div>
        <ul className="card divide-y divide-line">
          {synonyms.map((s) => <li key={s.id} className="flex items-center justify-between gap-2 p-2"><span><strong>{s.term}</strong> = {s.means}</span>{remove(`admin/synonyms/${s.id}`)}</li>)}
        </ul>
      </section>
      <section className="space-y-2">
        <h2>{t("Prohibited items")}</h2>
        <p className="text-sm text-muted">{t("Items whose name contains one of these words are refused.")}</p>
        <div className="card p-4">
          <AdminForm path="admin/prohibited" submit="Add" reset fields={[{ name: "label", label: "Name" }, { name: "keywords", label: "Words to block", help: "Separate with commas." }]} />
        </div>
        <ul className="card divide-y divide-line">
          {prohibited.map((p) => <li key={p.id} className="flex items-center justify-between gap-2 p-2"><span><strong>{p.label}</strong><span className="block text-sm text-muted">{p.keywords}</span></span>{remove(`admin/prohibited/${p.id}`)}</li>)}
        </ul>
      </section>
    </div>
  );
}
