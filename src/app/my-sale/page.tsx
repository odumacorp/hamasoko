import Link from "next/link";
import { Eye, Plus, Users } from "lucide-react";
import { db } from "@/lib/server/db";
import { requireUser } from "@/lib/server/auth";
import { now } from "@/lib/server/clock";
import { thumbUrl } from "@/lib/server/queries";
import { getT } from "@/lib/server/i18n";
import { daysUntil, saleStatus } from "@/lib/domain/lifecycle";
import { formatKes } from "@/lib/domain/format";
import { PageTop } from "@/components/shell";
import { Price, ShareButton, StatusBadge } from "@/components/cards";
import { PriceDrop, RemoveItem, SaleControls } from "@/components/seller";
import { HowItWorksLink } from "@/components/how-it-works";
import { Empty } from "@/components/empty";

export const metadata = { title: "My sale" };

export default async function MySale() {
  const session = await requireUser("/my-sale");
  const t = await getT();
  const sales = await db.movingSale.findMany({
    where: { sellerId: session.user.id },
    orderBy: [{ closedAt: "asc" }, { createdAt: "desc" }],
    include: {
      location: true,
      items: {
        where: { status: { not: "removed" } },
        orderBy: { createdAt: "desc" },
        include: { images: { orderBy: { order: "asc" } }, _count: { select: { interests: { where: { status: { in: ["waiting", "chosen"] } } } } } },
      },
    },
  });
  const sold = await db.sale.aggregate({ where: { sellerId: session.user.id }, _sum: { amountKes: true } });
  const day = (d: Date) => new Date(d.getTime() + 3 * 3_600_000).toISOString().slice(0, 10);

  return (
    <div className="space-y-5">
      <PageTop title={t("My sale")} fallback="/home"><HowItWorksLink side="seller" /></PageTop>
      <p className="card p-4 text-lg">{t("Total sold")}: <strong data-testid="total-sold">{formatKes(sold._sum.amountKes ?? 0)}</strong></p>
      {!sales.length && <Empty title={t("You have no sale yet")} text={t("Tell us your move date and area, then add your items.")} href="/sell" action={t("Sell my things")} />}
      {sales.map((sale) => {
        const status = saleStatus(sale, now());
        const days = daysUntil(sale.moveOutDate, now());
        const unsold = sale.items.filter((i) => ["available", "pending", "draft"].includes(i.status)).length;
        return (
          <section key={sale.id} className="space-y-3" data-testid="my-sale">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2>{t("Sale in {area}", { area: sale.location.area })}</h2>
              <span className={`badge text-sm ${status === "ended" ? "bg-gray-200" : status === "ending_soon" ? "bg-coral-100 text-coral-700" : "bg-teal-100 text-teal-900"}`}>
                {sale.closedAt ? t("Closed") : status === "ended" ? t("Sale ended") : status === "ending_soon" ? t("Ending soon") : t("Active")}
                {status !== "ended" && ` · ${days <= 0 ? t("Moving today") : days === 1 ? t("Moving tomorrow") : t("Moving in {n} days", { n: days })}`}
              </span>
            </div>
            {status === "ended" && !sale.closedAt && unsold > 0 && (
              <p role="alert" className="rounded-xl bg-amber-50 p-3 font-medium text-amber-900" data-testid="ended-reminder">
                {t("Your last pickup day has passed, so unsold items are hidden. Extend the sale, make them free, or close it.")}
              </p>
            )}
            <div className="flex flex-wrap gap-2">
              {status !== "ended" && <Link href={`/sell?sale=${sale.id}`} className="btn btn-accent"><Plus size={18} aria-hidden /> {t("Add another item")}</Link>}
              <Link href={`/sales/${sale.id}`} className="btn btn-quiet">{t("See as a buyer")}</Link>
              <ShareButton path={`/sales/${sale.id}`} text={t("My moving sale on {app}:")} saleId={sale.id} />
            </div>
            <SaleControls sale={{
              id: sale.id, moveOutDate: day(sale.moveOutDate), lastPickupDate: day(sale.lastPickupDate), autoDrop: sale.autoDrop,
              bundleEnabled: sale.bundleEnabled, bundlePriceKes: sale.bundlePriceKes, closed: !!sale.closedAt, ended: status === "ended",
              itemCount: sale.items.filter((i) => !i.isBundle && ["available", "pending"].includes(i.status)).length, ownerConfirmed: sale.ownerConfirmed,
            }} />
            <ul className="space-y-2">
              {sale.items.map((item) => (
                <li key={item.id} className="card space-y-2 p-3" data-testid="my-item">
                  <Link href={`/items/${item.id}`} className="flex gap-3">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    {item.images[0] && <img src={thumbUrl(item.images[0].url)} alt="" width={72} height={72} className="h-[72px] w-[72px] rounded-xl object-cover" />}
                    <span className="min-w-0 flex-1">
                      <span className="flex items-start justify-between gap-2"><strong className="line-clamp-2">{item.isBundle ? t(item.name) : item.name}</strong><StatusBadge status={item.status} /></span>
                      <Price priceType={item.priceType} priceKes={item.priceKes} originalPriceKes={item.originalPriceKes} />
                      <span className="flex gap-4 text-sm text-muted">
                        <span className="flex items-center gap-1"><Eye size={15} aria-hidden /> {t("{n} views", { n: item.views })}</span>
                        <span className="flex items-center gap-1"><Users size={15} aria-hidden /> {t("{n} interested", { n: item._count.interests })}</span>
                      </span>
                    </span>
                  </Link>
                  {item.moderationNote && <p className="text-sm text-amber-900">{t("Please change: {reason}", { reason: item.moderationNote })}</p>}
                  <div className="flex flex-wrap gap-2">
                    <Link href={`/my-sale/items/${item.id}`} className="btn btn-primary"><Users size={18} aria-hidden /> {t("Interested buyers")}</Link>
                    {item.status === "available" && item.priceType !== "free" && !item.isBundle && <PriceDrop itemId={item.id} priceKes={item.priceKes} />}
                    {["draft", "pending", "available"].includes(item.status) && !item.isBundle && <Link href={`/sell/items/${item.id}`} className="btn btn-quiet">{t("Change details")}</Link>}
                    {["draft", "pending", "available"].includes(item.status) && <RemoveItem itemId={item.id} />}
                  </div>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
