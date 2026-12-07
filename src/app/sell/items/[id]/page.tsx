import { notFound } from "next/navigation";
import { db } from "@/lib/server/db";
import { requireUser } from "@/lib/server/auth";
import { getSettings } from "@/lib/server/settings";
import { listCategories, thumbUrl } from "@/lib/server/queries";
import { getT } from "@/lib/server/i18n";
import { PageTop } from "@/components/shell";
import { ItemForm } from "@/components/item-form";
import { ActionButton } from "@/components/ui";

export const metadata = { title: "Change item" };

export default async function EditItem({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await requireUser(`/sell/items/${id}`);
  const t = await getT();
  const item = await db.item.findUnique({ where: { id }, include: { sale: true, images: { orderBy: { order: "asc" } } } });
  if (!item || item.sale.sellerId !== session.user.id || item.isBundle || !["draft", "pending", "available"].includes(item.status)) notFound();
  const [categories, settings] = await Promise.all([listCategories(), getSettings()]);
  return (
    <div className="mx-auto max-w-xl">
      <PageTop title={t("Change item")} fallback="/my-sale" crumbs={[{ label: t("My sale"), href: "/my-sale" }, { label: item.name, href: `/items/${item.id}` }, { label: t("Change item") }]} />
      {item.moderationNote && <p className="mb-3 rounded-xl bg-amber-50 p-3">{t("Please change: {reason}", { reason: item.moderationNote })}</p>}
      {item.status === "draft" && item.sale.ownerConfirmed && (
        <ActionButton path={`items/${item.id}/submit`} className="btn btn-primary mb-3 w-full" then="/my-sale" success={t("Item posted.")}>{t("Post it as it is")}</ActionButton>
      )}
      <ItemForm saleId={item.saleId} categories={categories} limit={settings.imageLimit} ownerConfirmed={item.sale.ownerConfirmed}
        edit={{
          id: item.id,
          isDraft: item.status === "draft",
          photos: item.images.map((i) => ({ url: i.url, thumb: thumbUrl(i.url), isCover: i.isCover })),
          values: {
            name: item.name, categoryId: item.categoryId, condition: item.condition, priceType: item.priceType,
            priceKes: item.priceKes ? String(item.priceKes) : "", size: item.size, brand: item.brand, age: item.age,
            quantity: String(item.quantity), sellAsSet: item.sellAsSet,
          },
        }} />
    </div>
  );
}
