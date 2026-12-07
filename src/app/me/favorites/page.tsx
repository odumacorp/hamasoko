import { db } from "@/lib/server/db";
import { requireUser } from "@/lib/server/auth";
import { listItems, listSales } from "@/lib/server/queries";
import { getT } from "@/lib/server/i18n";
import { PageTop } from "@/components/shell";
import { ItemGrid, SaleCard } from "@/components/cards";
import { Empty } from "@/components/empty";

export const metadata = { title: "Favourites" };

export default async function Favorites() {
  const { user } = await requireUser("/me/favorites");
  const t = await getT();
  const rows = await db.favorite.findMany({ where: { userId: user.id } });
  const itemIds = rows.flatMap((r) => (r.itemId ? [r.itemId] : []));
  const items = itemIds.length ? await listItems({ ids: itemIds }) : [];
  const sales = (await listSales()).filter((s) => rows.some((r) => r.saleId === s.id));
  return (
    <div className="space-y-4">
      <PageTop title={t("Favourites")} fallback="/me" crumbs={[{ label: t("Me"), href: "/me" }, { label: t("Favourites") }]} />
      {!items.length && !sales.length && <Empty art="hand" title={t("Nothing saved yet")} text={t("Tap Save on an item or sale to keep it here.")} href="/browse" action={t("Find items")} />}
      {sales.length > 0 && <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{sales.map((s) => <SaleCard key={s.id} sale={s} />)}</div>}
      {items.length > 0 && <ItemGrid items={items} />}
    </div>
  );
}
