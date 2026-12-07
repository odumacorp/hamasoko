import Link from "next/link";
import { notFound } from "next/navigation";
import { BadgeCheck, CalendarClock, Clock, Headset, MapPin } from "lucide-react";
import { db } from "@/lib/server/db";
import { getSession } from "@/lib/server/auth";
import { now } from "@/lib/server/clock";
import { favoriteIds, listItems, viewerPoint, visibleSaleWhere } from "@/lib/server/queries";
import { getLocale, getT } from "@/lib/server/i18n";
import { PICKUP_SLOTS } from "@/lib/config";
import { daysUntil, saleStatus } from "@/lib/domain/lifecycle";
import { APPROX_RADIUS_M, distanceKm, formatDistance } from "@/lib/domain/geo";
import { PageTop } from "@/components/shell";
import { Avatar, ItemGrid, SaveButton, ShareButton } from "@/components/cards";
import { ChatButton } from "@/components/actions";
import { MapView } from "@/components/map";
import { Empty } from "@/components/empty";
import { HowItWorksLink } from "@/components/how-it-works";

export const metadata = { title: "Moving sale" };

export default async function SalePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const t = await getT();
  const locale = await getLocale();
  const session = await getSession();
  const sale = await db.movingSale.findUnique({ where: { id }, include: { location: true, seller: { include: { profile: true } } } });
  if (!sale) notFound();
  const isOwner = session?.user.id === sale.sellerId;
  const visible = (await db.movingSale.count({ where: { AND: [{ id }, await visibleSaleWhere()] } })) > 0;
  const items = visible ? await listItems({ saleId: id, sort: "newest" }) : [];
  const from = await viewerPoint();
  const point = { lat: sale.location.approxLat, lng: sale.location.approxLng };
  const status = saleStatus(sale, now());
  const days = daysUntil(sale.moveOutDate, now());
  const first = sale.seller.profile?.firstName ?? "";
  const title = t("{name}'s moving sale", { name: first });
  const date = (d: Date) => d.toLocaleDateString(locale === "sw" ? "sw-KE" : "en-KE", { weekday: "short", day: "numeric", month: "long", timeZone: "Africa/Nairobi" });
  const slots = sale.pickupTimes.split(",").filter(Boolean).map((s) => t(PICKUP_SLOTS[s])).join(", ");
  const fav = await favoriteIds(session?.user.id);
  const bundle = items.find((i) => i.isBundle);

  return (
    <div className="space-y-5">
      <PageTop title={title} fallback="/browse?tab=sales" crumbs={[{ label: t("Find items"), href: "/browse" }, { label: t("Sales"), href: "/browse?tab=sales" }, { label: title }]}>
        <HowItWorksLink />
      </PageTop>
      <div className="card flex flex-wrap items-center gap-4 p-4">
        <Link href={`/users/${sale.sellerId}`} className="flex min-h-12 items-center gap-2 font-semibold">
          <Avatar name={first} photo={sale.seller.profile?.photoUrl} size={48} /> {first}
          {sale.seller.verified && <BadgeCheck size={18} className="text-teal-600" aria-label={t("Verified")} />}
        </Link>
        <ul className="space-y-1 text-muted">
          <li className="flex items-center gap-2"><MapPin size={18} aria-hidden /> {sale.location.area}{sale.location.landmark && `, ${sale.location.landmark}`} · {formatDistance(distanceKm(from, point))}</li>
          <li className={`flex items-center gap-2 ${status === "ending_soon" ? "font-semibold text-coral-700" : ""}`} data-testid="sale-status">
            <CalendarClock size={18} aria-hidden />
            {status === "ended" ? t("Sale ended") : <>{status === "ending_soon" && `${t("Ending soon")} · `}{days < 0 ? t("Moved out") : days === 0 ? t("Moving today") : days === 1 ? t("Moving tomorrow") : t("Moving in {n} days", { n: days })} ({date(sale.moveOutDate)})</>}
          </li>
          <li className="flex items-center gap-2"><Clock size={18} aria-hidden /> {t("Last pickup {date}", { date: date(sale.lastPickupDate) })}{slots && ` · ${slots}`}</li>
        </ul>
      </div>
      {sale.note && <p className="text-lg">{sale.note}</p>}
      {sale.assistedById && <p className="flex items-center gap-2 rounded-xl bg-orange-50 p-3 text-sm text-orange-900"><Headset size={18} aria-hidden /> {t("Posted with help from an Oduma agent")}</p>}

      <div className="flex flex-wrap gap-2">
        {isOwner ? <Link href="/my-sale" className="btn btn-accent">{t("Manage my sale")}</Link>
          : <ChatButton saleId={sale.id} loginHref={session ? null : `/signup?next=/sales/${sale.id}`} className="btn btn-accent" />}
        <SaveButton saleId={sale.id} saved={fav.sales.has(sale.id)} />
        <ShareButton path={`/sales/${sale.id}`} text={title} saleId={sale.id} />
        {bundle && <Link href={`/items/${bundle.id}`} className="btn btn-primary">{t("Buy everything together")}</Link>}
      </div>

      {items.length ? <ItemGrid items={items} /> : <Empty title={t("No items to show")} text={t("This sale has ended or everything is gone.")} href="/browse" action={t("Find items")} />}

      <section className="space-y-2">
        <h2>{t("Approximate area")}</h2>
        <p className="text-sm text-muted">{t("The exact spot is shared with the chosen buyer.")}</p>
        <MapView label={t("Approximate area")} center={point} zoom={15} circle={{ ...point, radius: APPROX_RADIUS_M }} />
      </section>
    </div>
  );
}
