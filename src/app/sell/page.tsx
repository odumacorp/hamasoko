import Link from "next/link";
import { Plus } from "lucide-react";
import { db } from "@/lib/server/db";
import { requireUser } from "@/lib/server/auth";
import { now } from "@/lib/server/clock";
import { getSettings } from "@/lib/server/settings";
import { listCategories, startOfKenyaDay } from "@/lib/server/queries";
import { getT } from "@/lib/server/i18n";
import { PageTop } from "@/components/shell";
import { SaleForm } from "@/components/sale-form";
import { ItemForm } from "@/components/item-form";
import { HowItWorksLink } from "@/components/how-it-works";

export const metadata = { title: "Sell" };

export default async function SellPage({ searchParams }: { searchParams: Promise<{ sale?: string; new?: string }> }) {
  const q = await searchParams;
  const session = await requireUser("/sell");
  const t = await getT();
  const mine = await db.movingSale.findMany({
    where: { sellerId: session.user.id, closedAt: null, lastPickupDate: { gte: startOfKenyaDay(now()) } },
    include: { location: true },
    orderBy: { createdAt: "desc" },
  });
  const sale = q.new ? undefined : (mine.find((s) => s.id === q.sale) ?? mine[0]);
  const [categories, settings] = await Promise.all([listCategories(), getSettings()]);
  return (
    <div className="mx-auto max-w-xl">
      <PageTop title={sale ? t("Add an item") : t("Start your moving sale")} fallback="/home">
        <HowItWorksLink side="seller" />
      </PageTop>
      {sale ? (
        <>
          <p className="mb-3 flex flex-wrap items-center justify-between gap-2 text-muted">
            <span>{t("Sale in {area}", { area: sale.location.area })}</span>
            <span className="flex gap-4">
              <Link href="/my-sale" className="tap-link">{t("My sale")}</Link>
              <Link href="/sell?new=1" className="tap-link"><Plus size={16} aria-hidden /> {t("Another sale")}</Link>
            </span>
          </p>
          <ItemForm key={sale.id} saleId={sale.id} categories={categories} limit={settings.imageLimit} ownerConfirmed={sale.ownerConfirmed} />
        </>
      ) : <SaleForm />}
    </div>
  );
}
