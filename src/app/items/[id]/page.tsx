import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { BadgeCheck, CalendarClock, Headset, MapPin, Package, Pencil, Star, Users } from "lucide-react";
import { db } from "@/lib/server/db";
import { getSession } from "@/lib/server/auth";
import { now } from "@/lib/server/clock";
import { favoriteIds, itemCardInclude, listItems, ratingFor, thumbUrl, toItemCard, viewerPoint, visibleSaleWhere } from "@/lib/server/queries";
import { handover } from "@/lib/server/detail";
import { getLocale, getT } from "@/lib/server/i18n";
import { CONDITION_LABELS, PICKUP_SLOTS } from "@/lib/config";
import { formatDistance, APPROX_RADIUS_M } from "@/lib/domain/geo";
import { PageTop } from "@/components/shell";
import { Gallery } from "@/components/gallery";
import { Avatar, ItemGrid, Price, SaveButton, ShareButton, StatusBadge } from "@/components/cards";
import { ChatButton, ContactPanel, InterestButton, PickupPanel, ReportButton, ReviewForm } from "@/components/actions";
import { ActionButton } from "@/components/ui";
import { MapView } from "@/components/map";
import { HowItWorksLink } from "@/components/how-it-works";
import { TrackView } from "@/components/track-view";

type P = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const item = await db.item.findFirst({ where: { id: (await params).id, status: { in: ["available", "reserved"] } } });
  return { title: item?.name ?? "Item" };
}

export default async function ItemPage({ params }: P) {
  const { id } = await params;
  const session = await getSession();
  const viewer = session?.user ?? null;
  const t = await getT();
  const locale = await getLocale();
  const item = await db.item.findUnique({
    where: { id },
    include: {
      ...itemCardInclude,
      category: true,
      sale: { include: { location: true, seller: { include: { profile: true } } } },
      interests: { orderBy: { queuePosition: "asc" } },
    },
  });
  if (!item) notFound();
  const isOwner = viewer?.id === item.sale.sellerId;
  const mine = viewer ? item.interests.find((i) => i.buyerId === viewer.id) : undefined;
  const involved = isOwner || !!mine || session?.actor.role === "admin";
  if (!involved && ["draft", "pending", "removed"].includes(item.status)) notFound();
  const visible = (await db.movingSale.count({ where: { AND: [{ id: item.saleId }, await visibleSaleWhere()] } })) > 0;

  const from = await viewerPoint();
  const card = toItemCard(item, from);
  const { reservation, contact, pickup, deal } = await handover(item.id, viewer);
  const seller = item.sale.seller;
  const rating = await ratingFor(seller.id);
  const fav = await favoriteIds(viewer?.id);
  const name = item.isBundle ? t(item.name) : item.name;
  const photos = item.images.map((i) => ({ url: i.url, thumb: thumbUrl(i.url) }));
  const loc = item.sale.location;
  const login = viewer ? null : `/signup?next=${encodeURIComponent(`/items/${item.id}`)}`;
  const bundleParts = item.isBundle ? await listItems({ saleId: item.saleId, sort: "newest" }) : [];
  const waitingAhead = mine?.status === "waiting" ? item.interests.filter((i) => i.status === "waiting" && i.queuePosition < mine.queuePosition).length : 0;
  const categoryName = locale === "sw" ? item.category.nameSw : item.category.name;
  const pickupTimes = item.sale.pickupTimes.split(",").filter(Boolean).map((s) => t(PICKUP_SLOTS[s])).join(", ");
  const canShowInterest = !isOwner && visible && (item.status === "available" || item.status === "reserved") && (!mine || !["waiting", "chosen", "bought"].includes(mine.status));

  return (
    <div>
      <PageTop title="" fallback="/browse" crumbs={[
        { label: t("Find items"), href: "/browse" },
        { label: categoryName, href: `/browse?category=${item.category.slug}` },
        { label: name },
      ]}>
        <HowItWorksLink />
      </PageTop>
      {!isOwner && <TrackView itemId={item.id} saleId={item.saleId} />}
      <div className="grid gap-5 lg:grid-cols-[3fr_2fr]">
        <div className="min-w-0">
          <Gallery photos={photos} name={name} />
        </div>
        <div className="space-y-4">
          <div>
            <div className="flex items-start justify-between gap-2">
              <h1>{name}</h1>
              <StatusBadge status={item.status} />
            </div>
            <Price big priceType={item.priceType} priceKes={item.priceKes} originalPriceKes={card.priceDropped ? item.originalPriceKes : 0} />
            {card.priceDropped && <span className="badge ml-2 bg-coral-600 text-white">{t("Price dropped")}</span>}
          </div>
          <ul className="space-y-1 text-muted">
            <li className="flex items-center gap-2"><Package size={18} aria-hidden /> {item.isBundle ? t("{n} items together", { n: item.quantity }) : t(CONDITION_LABELS[item.condition])}</li>
            <li className="flex items-center gap-2"><MapPin size={18} aria-hidden /> {formatDistance(card.distanceKm)} · {loc.area}{loc.landmark && `, ${loc.landmark}`}</li>
            <li className="flex items-center gap-2" data-testid="countdown"><CalendarClock size={18} aria-hidden /> {card.daysLeft < 0 ? t("Moved out") : card.daysLeft === 0 ? t("Moving today") : card.daysLeft === 1 ? t("Moving tomorrow") : t("Moving in {n} days", { n: card.daysLeft })}{pickupTimes && ` · ${pickupTimes}`}</li>
            <li className="flex items-center gap-2"><Users size={18} aria-hidden /> {t("{n} interested", { n: card.interested })}</li>
          </ul>

          {(item.size || item.brand || item.age || item.quantity > 1) && !item.isBundle && (
            <dl className="card grid grid-cols-2 gap-2 p-3 text-sm">
              {item.brand && <><dt className="text-muted">{t("Brand")}</dt><dd>{item.brand}</dd></>}
              {item.size && <><dt className="text-muted">{t("Size")}</dt><dd>{item.size}</dd></>}
              {item.age && <><dt className="text-muted">{t("Age")}</dt><dd>{item.age}</dd></>}
              {item.quantity > 1 && <><dt className="text-muted">{t("Quantity")}</dt><dd>{t("{n} sold as a set", { n: item.quantity })}</dd></>}
            </dl>
          )}

          {(item.assistedById || item.sale.assistedById) && (
            <p className="flex items-center gap-2 rounded-xl bg-orange-50 p-3 text-sm text-orange-900"><Headset size={18} aria-hidden /> {t("Posted with help from an Oduma agent")}</p>
          )}
          {!visible && !isOwner && <p className="card p-3">{t("This sale has ended, so the item is no longer available.")}</p>}
          {item.status === "sold" && !deal && <p className="card p-3">{t("This item has been collected.")}</p>}
          {isOwner && item.moderationNote && <p className="rounded-xl bg-amber-50 p-3">{t("Please change: {reason}", { reason: item.moderationNote })}</p>}

          <div className="space-y-3">
            {isOwner ? (
              <>
                <p className="font-semibold">{t("This is your item.")}</p>
                <Link href={`/my-sale/items/${item.id}`} className="btn btn-accent w-full"><Users size={20} aria-hidden /> {t("Interested buyers")} ({card.interested})</Link>
                {["draft", "pending", "available"].includes(item.status) && !item.isBundle && (
                  <Link href={`/sell/items/${item.id}`} className="btn btn-quiet w-full"><Pencil size={20} aria-hidden /> {t("Change details")}</Link>
                )}
              </>
            ) : (
              <>
                {canShowInterest && <InterestButton itemId={item.id} priceType={item.priceType} loginHref={login} />}
                {mine?.status === "waiting" && (
                  <div className="card space-y-2 p-4" data-testid="queue-status">
                    <p className="font-semibold">
                      {item.status === "reserved" ? t("Reserved: you're next in line") : t("You're on the list. The seller will choose a buyer.")}
                    </p>
                    {waitingAhead > 0 && <p className="text-muted">{t("{n} people asked before you.", { n: waitingAhead })}</p>}
                    <ActionButton path={`items/${item.id}/interest`} method="DELETE" success={t("You are off the list.")}
                      confirm={{ title: t("Leave the list?"), yes: t("Leave"), danger: true }}>{t("I'm no longer interested")}</ActionButton>
                  </div>
                )}
                {mine && (mine.status === "chosen" || mine.status === "bought") && contact && (
                  <div className="card space-y-3 border-teal-600 p-4">
                    <h2>{mine.status === "chosen" ? t("You were chosen") : t("You collected this item")}</h2>
                    <ContactPanel contact={contact} showPin={reservation?.status === "active"} />
                    {pickup && <PickupPanel pickup={pickup} itemId={item.id} />}
                  </div>
                )}
                {deal && !deal.reviewed && <ReviewForm dealId={deal.id} name={deal.otherName} />}
              </>
            )}
          </div>

          <Link href={`/users/${seller.id}`} className="card flex items-center gap-3 p-3">
            <Avatar name={seller.profile?.firstName ?? ""} photo={seller.profile?.photoUrl} />
            <span>
              <span className="flex items-center gap-1 font-semibold">
                {seller.profile?.firstName}
                {seller.verified && <BadgeCheck size={18} className="text-teal-600" aria-label={t("Verified")} />}
              </span>
              <span className="flex items-center gap-1 text-sm text-muted">
                <Star size={14} aria-hidden /> {rating.count ? t("{stars} from {n} ratings", { stars: rating.stars!.toFixed(1), n: rating.count }) : t("No ratings yet")}
              </span>
            </span>
          </Link>

          <div className="flex flex-wrap gap-2">
            {!isOwner && <ChatButton itemId={item.id} loginHref={login} />}
            <SaveButton itemId={item.id} saved={fav.items.has(item.id)} />
            <ShareButton path={`/items/${item.id}`} text={`${name}:`} itemId={item.id} />
            <Link href={`/sales/${item.saleId}`} className="btn btn-quiet">{t("See the whole sale")}</Link>
            {!isOwner && <ReportButton itemId={item.id} loginHref={login} />}
          </div>
        </div>
      </div>

      {item.isBundle && (
        <section className="mt-8 space-y-3">
          <h2>{t("What is in the bundle")}</h2>
          <ItemGrid items={bundleParts.filter((p) => !p.isBundle)} />
        </section>
      )}

      <section className="mt-8 space-y-2">
        <h2>{t("Approximate area")}</h2>
        <p className="text-sm text-muted">{t("The exact spot is shared with the chosen buyer.")}</p>
        <MapView label={t("Approximate area")} center={{ lat: loc.approxLat, lng: loc.approxLng }} zoom={15} circle={{ lat: loc.approxLat, lng: loc.approxLng, radius: APPROX_RADIUS_M }} />
      </section>
    </div>
  );
}
