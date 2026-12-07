"use client";
import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarClock, Heart, MapPin, Share2, TrendingDown, Users, Package, Search } from "lucide-react";
import type { ItemCardData, SaleCardData, WantedData } from "@/lib/types";
import { CONDITION_LABELS, STATUS_LABELS } from "@/lib/config";
import { formatKes } from "@/lib/domain/format";
import { formatDistance } from "@/lib/domain/geo";
import { api, track } from "@/lib/client/api";
import { useApp, useT } from "./providers";
import { CategoryIcon } from "./icons";

export function useCountdown() {
  const t = useT();
  return (days: number) =>
    days < 0 ? t("Moved out") : days === 0 ? t("Moving today") : days === 1 ? t("Moving tomorrow") : t("Moving in {n} days", { n: days });
}

export function Price({ priceType, priceKes, originalPriceKes, big }: { priceType: string; priceKes: number; originalPriceKes?: number; big?: boolean }) {
  const t = useT();
  const size = big ? "text-2xl" : "text-lg";
  if (priceType === "free") return <span className={`${size} font-bold text-teal-700`}>{t("Free")}</span>;
  return (
    <span className="inline-flex flex-wrap items-baseline gap-x-2">
      <span className={`${size} font-bold`}>{formatKes(priceKes)}</span>
      {!!originalPriceKes && originalPriceKes > priceKes && <s className="text-sm text-muted">{formatKes(originalPriceKes)}</s>}
      {priceType === "offers" && <span className="text-sm text-muted">{t("Open to offers")}</span>}
    </span>
  );
}

const STATUS_STYLE: Record<string, string> = {
  available: "bg-teal-100 text-teal-900",
  reserved: "bg-amber-100 text-amber-900",
  sold: "bg-gray-200 text-gray-800",
  pending: "bg-sky-100 text-sky-900",
  draft: "bg-gray-100 text-gray-800",
  removed: "bg-coral-100 text-coral-700",
};

export function StatusBadge({ status }: { status: string }) {
  const t = useT();
  return <span className={`badge ${STATUS_STYLE[status]}`}>{t(STATUS_LABELS[status])}</span>;
}

export function ItemCard({ item }: { item: ItemCardData }) {
  const t = useT();
  const countdown = useCountdown();
  const name = item.isBundle ? t(item.name) : item.name;
  return (
    <Link href={`/items/${item.id}`} data-testid="item-card" onClick={() => track("card_click", { itemId: item.id })}
      className="card flex flex-col overflow-hidden transition-shadow hover:shadow-lg">
      <div className="relative grid grid-cols-2 gap-0.5 bg-line">
        {[0, 1].map((i) =>
          item.covers[i] ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={i} src={item.covers[i]} alt={`${name}, ${t("photo {n}", { n: i + 1 })}`} loading="lazy" width={240} height={240} className="aspect-square w-full object-cover" />
          ) : (
            <span key={i} className="flex aspect-square items-center justify-center bg-teal-50 text-teal-400"><Package size={32} aria-hidden /></span>
          ),
        )}
        {item.priceDropped && (
          <span className="badge absolute left-2 top-2 bg-coral-600 text-white"><TrendingDown size={14} aria-hidden /> {t("Price dropped")}</span>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-1 p-3">
        <div className="flex items-start justify-between gap-2">
          <h3 className="line-clamp-2 font-semibold">{name}</h3>
          <StatusBadge status={item.status} />
        </div>
        <Price priceType={item.priceType} priceKes={item.priceKes} originalPriceKes={item.priceDropped ? item.originalPriceKes : 0} />
        <p className="text-sm text-muted">{item.isBundle ? t("Bundle") : t(CONDITION_LABELS[item.condition])}</p>
        <p className="flex items-center gap-1 text-sm text-muted"><MapPin size={15} aria-hidden /> {formatDistance(item.distanceKm)} · {item.area}</p>
        <p className={`flex items-center gap-1 text-sm ${item.saleStatus === "ending_soon" ? "font-semibold text-coral-700" : "text-muted"}`}>
          <CalendarClock size={15} aria-hidden /> {countdown(item.daysLeft)}
        </p>
        <p className="flex items-center gap-1 text-sm text-muted"><Users size={15} aria-hidden /> {t("{n} interested", { n: item.interested })}</p>
      </div>
    </Link>
  );
}

export function ItemGrid({ items }: { items: ItemCardData[] }) {
  return (
    <div className="grid grid-cols-1 gap-3 min-[480px]:grid-cols-2 lg:grid-cols-4">
      {items.map((i) => <ItemCard key={i.id} item={i} />)}
    </div>
  );
}

export function Avatar({ name, photo, size = 40 }: { name: string; photo?: string | null; size?: number }) {
  return photo ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={photo} alt="" width={size} height={size} className="shrink-0 rounded-full object-cover" style={{ width: size, height: size }} />
  ) : (
    <span aria-hidden className="flex shrink-0 items-center justify-center rounded-full bg-teal-100 font-bold text-teal-900" style={{ width: size, height: size }}>
      {name.slice(0, 1).toUpperCase()}
    </span>
  );
}

export function SaleCard({ sale }: { sale: SaleCardData }) {
  const t = useT();
  const countdown = useCountdown();
  return (
    <Link href={`/sales/${sale.id}`} data-testid="sale-card" onClick={() => track("card_click", { saleId: sale.id })} className="card block p-3 hover:shadow-lg">
      <div className="flex items-center gap-3">
        <Avatar name={sale.sellerName} photo={sale.sellerPhoto} />
        <div className="min-w-0 flex-1">
          <h3 className="truncate font-semibold">{t("{name}'s moving sale", { name: sale.sellerName })}</h3>
          <p className="flex items-center gap-1 text-sm text-muted"><MapPin size={14} aria-hidden /> {sale.area} · {formatDistance(sale.distanceKm)}</p>
        </div>
      </div>
      <div className="mt-3 grid grid-cols-3 gap-1">
        {[0, 1, 2].map((i) =>
          sale.thumbs[i] ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={i} src={sale.thumbs[i]} alt="" loading="lazy" width={120} height={120} className="aspect-square w-full rounded-lg object-cover" />
          ) : <span key={i} className="aspect-square rounded-lg bg-teal-50" />,
        )}
      </div>
      <p className="mt-2 flex items-center justify-between gap-2 text-sm">
        <span className={`flex items-center gap-1 ${sale.status === "ending_soon" ? "font-semibold text-coral-700" : "text-muted"}`}><CalendarClock size={15} aria-hidden /> {countdown(sale.daysLeft)}</span>
        <span className="text-muted">{t("{n} items", { n: sale.itemCount })}</span>
      </p>
    </Link>
  );
}

export function WantedCard({ post }: { post: WantedData }) {
  const { t, locale } = useApp();
  return (
    <Link href={`/looking-for/${post.id}`} data-testid="wanted-card" className="card flex items-start gap-3 p-4 hover:shadow-lg">
      <span className="rounded-xl bg-teal-50 p-2 text-teal-700">{post.categoryIcon === "Search" ? <Search aria-hidden /> : <CategoryIcon name={post.categoryIcon} />}</span>
      <span className="min-w-0">
        <span className="block font-semibold">{post.title}</span>
        <span className="block text-sm text-muted">
          {post.maxPriceKes != null && `${t("Up to {price}", { price: formatKes(post.maxPriceKes) })} · `}
          {post.area}, {t("within {n} km", { n: post.radiusKm })}
        </span>
        <span className="block text-sm text-muted">
          {post.name}{post.neededBy && ` · ${t("Needed by {date}", { date: new Date(post.neededBy).toLocaleDateString(locale === "sw" ? "sw-KE" : "en-KE", { day: "numeric", month: "short", timeZone: "Africa/Nairobi" }) })}`}
        </span>
      </span>
    </Link>
  );
}

export function SaveButton({ itemId, saleId, saved: initial }: { itemId?: string; saleId?: string; saved: boolean }) {
  const { t, viewer, toast } = useApp();
  const router = useRouter();
  const [saved, setSaved] = useState(initial);
  return (
    <button type="button" className="btn btn-quiet" aria-pressed={saved}
      onClick={async () => {
        if (!viewer) return router.push(`/signup?next=${encodeURIComponent(location.pathname)}`);
        try {
          const r = await api("favorites", "POST", { itemId, saleId });
          setSaved(r.saved);
          toast(r.saved ? t("Saved to your favourites.") : t("Removed from your favourites."));
        } catch (e) {
          toast(t((e as Error).message), "error");
        }
      }}>
      <Heart size={20} aria-hidden className={saved ? "fill-coral-600 text-coral-600" : ""} /> {saved ? t("Saved") : t("Save")}
    </button>
  );
}

export function ShareButton({ path, text, itemId, saleId }: { path: string; text: string; itemId?: string; saleId?: string }) {
  const t = useT();
  const [url, setUrl] = useState("");
  return (
    <a className="btn btn-quiet" target="_blank" rel="noopener noreferrer"
      href={`https://wa.me/?text=${encodeURIComponent(`${text} ${url || path}`)}`}
      onPointerEnter={() => setUrl(location.origin + path)} onFocus={() => setUrl(location.origin + path)}
      onClick={(e) => {
        e.currentTarget.href = `https://wa.me/?text=${encodeURIComponent(`${text} ${location.origin + path}`)}`;
        track("share", { itemId, saleId });
      }}>
      <Share2 size={20} aria-hidden /> {t("Share on WhatsApp")}
    </a>
  );
}
