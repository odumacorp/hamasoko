import Link from "next/link";
import { notFound } from "next/navigation";
import { BadgeCheck, Star } from "lucide-react";
import { db } from "@/lib/server/db";
import { requireUser } from "@/lib/server/auth";
import { getSettings } from "@/lib/server/settings";
import { ratingFor } from "@/lib/server/queries";
import { handover } from "@/lib/server/detail";
import { getLocale, getT } from "@/lib/server/i18n";
import { sortQueue, type InterestStatus } from "@/lib/domain/queue";
import { distanceKm, formatDistance } from "@/lib/domain/geo";
import { formatKes } from "@/lib/domain/format";
import { PageTop } from "@/components/shell";
import { Avatar, Price, StatusBadge } from "@/components/cards";
import { ChatButton, ContactPanel, PickupPanel, ReportButton, ReviewForm } from "@/components/actions";
import { ChooseButton, NextBuyerButton } from "@/components/seller";
import { Matches } from "@/components/matches";
import { HowItWorksLink } from "@/components/how-it-works";
import { Empty } from "@/components/empty";

export const metadata = { title: "Interested buyers" };

export default async function Buyers({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ sort?: string }> }) {
  const { id } = await params;
  const sort = (await searchParams).sort === "offer" ? "offer" : "first";
  const session = await requireUser(`/my-sale/items/${id}`);
  const t = await getT();
  const locale = await getLocale();
  const item = await db.item.findUnique({
    where: { id },
    include: { sale: { include: { location: true } }, interests: { include: { buyer: { include: { profile: true } } } } },
  });
  if (!item || item.sale.sellerId !== session.user.id) notFound();
  const settings = await getSettings();
  const { contact, pickup, deal } = await handover(id, session.user);
  const shown = item.interests.filter((i) => i.status !== "cancelled" && i.status !== "closed");
  const order = sortQueue(shown.map((i) => ({ ...i, status: i.status as InterestStatus })), sort);
  const ratings = new Map(await Promise.all(shown.map(async (i) => [i.buyerId, await ratingFor(i.buyerId)] as const)));
  const chosen = shown.find((i) => i.status === "chosen");
  const waiting = shown.filter((i) => i.status === "waiting").length;
  const loc = { lat: item.sale.location.approxLat, lng: item.sale.location.approxLng };
  const lapsed = shown.some((i) => i.status === "expired" || i.status === "skipped") || item.interests.some((i) => i.status === "cancelled");
  const name = item.isBundle ? t(item.name) : item.name;
  const when = (d: Date) => d.toLocaleString(locale === "sw" ? "sw-KE" : "en-KE", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Africa/Nairobi" });
  const label: Record<string, string> = { chosen: "Chosen", bought: "Collected", expired: "Time ran out", skipped: "Skipped", waiting: item.status === "reserved" ? "Next in line" : "Waiting" };

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <PageTop title={t("Interested buyers")} fallback="/my-sale" crumbs={[{ label: t("My sale"), href: "/my-sale" }, { label: name, href: `/items/${id}` }, { label: t("Interested buyers") }]}>
        <HowItWorksLink side="seller" />
      </PageTop>
      <Link href={`/items/${id}`} className="card flex items-center justify-between gap-2 p-3">
        <span><strong>{name}</strong><br /><Price priceType={item.priceType} priceKes={item.priceKes} /></span>
        <StatusBadge status={item.status} />
      </Link>

      {item.status === "reserved" && chosen && contact && (
        <section className="card space-y-3 border-teal-600 p-4">
          <h2>{t("Reserved for {name}", { name: contact.name })}</h2>
          <ContactPanel contact={contact} showPin={false} />
          {pickup && <PickupPanel pickup={pickup} itemId={id} />}
          <NextBuyerButton itemId={id} />
        </section>
      )}
      {item.status === "available" && waiting > 0 && lapsed && <NextBuyerButton itemId={id} />}
      {deal && !deal.reviewed && <ReviewForm dealId={deal.id} name={deal.otherName} />}

      {order.length > 1 && (
        <div className="flex gap-2" role="group" aria-label={t("Sort by")}>
          <Link href="?sort=first" replace className="chip" aria-current={sort === "first"}>{t("First come, first served")}</Link>
          <Link href="?sort=offer" replace className="chip" aria-current={sort === "offer"}>{t("Highest offer")}</Link>
        </div>
      )}

      {order.length === 0 ? (
        <Empty art="hand" title={t("No one yet")} text={t("Share your item so more people see it.")} href={`/items/${id}`} action={t("See the item")} />
      ) : (
        <ol className="space-y-3">
          {order.map((entry) => {
            const i = shown.find((x) => x.id === entry.id)!;
            const p = i.buyer.profile;
            const r = ratings.get(i.buyerId)!;
            // The home point is the centre of the buyer's estate, never an address.
            const home = p?.homeLat != null && p.homeLng != null ? { lat: p.homeLat, lng: p.homeLng } : null;
            return (
              <li key={i.id} className="card space-y-2 p-4" data-testid="buyer">
                <div className="flex items-start gap-3">
                  <Avatar name={p?.firstName ?? ""} photo={p?.photoUrl} />
                  <div className="flex-1">
                    <Link href={`/users/${i.buyerId}`} className="tap-link text-base">
                      {p?.firstName} {i.buyer.verified && <BadgeCheck size={16} aria-label={t("Verified")} />}
                    </Link>
                    <p className="flex flex-wrap items-center gap-x-2 text-sm text-muted">
                      <Star size={14} aria-hidden /> {r.count ? t("{stars} from {n} ratings", { stars: r.stars!.toFixed(1), n: r.count }) : t("No ratings yet")}
                      {home && <span>· {formatDistance(distanceKm(loc, home))}</span>}
                      <span>· {when(i.createdAt)}</span>
                    </p>
                  </div>
                  <span className="badge bg-teal-50 text-teal-900">{t(label[i.status] ?? "Waiting")}</span>
                </div>
                {i.offerKes != null && <p><strong>{t("Offer: {price}", { price: formatKes(i.offerKes) })}</strong></p>}
                {i.pickupTime && <p className="text-sm">{t("Can collect: {when}", { when: i.pickupTime })}</p>}
                {i.message && <p className="rounded-xl bg-paper p-2">{i.message}</p>}
                <div className="flex flex-wrap gap-2">
                  {item.status === "available" && ["waiting", "expired", "skipped"].includes(i.status) && (
                    <ChooseButton itemId={id} interestId={i.id} name={p?.firstName ?? ""} hours={settings.reservationHours} />
                  )}
                  <ChatButton itemId={id} buyerId={i.buyerId} label={t("Message")} />
                  {(i.status === "skipped" || i.status === "expired" || i.status === "bought") && <ReportButton itemId={id} againstId={i.buyerId} />}
                </div>
              </li>
            );
          })}
        </ol>
      )}
      {(item.status === "available" || item.status === "pending") && !item.isBundle && <Matches itemId={id} />}
    </div>
  );
}
