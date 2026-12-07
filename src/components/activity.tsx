"use client";
import { useState } from "react";
import Link from "next/link";
import { ShoppingBag, Tag, Search, Plus, XCircle } from "lucide-react";
import type { WantedData } from "@/lib/types";
import { formatKes } from "@/lib/domain/format";
import { useT } from "./providers";
import { ActionButton, Tabs } from "./ui";
import { StatusBadge, WantedCard } from "./cards";
import { ReviewForm } from "./actions";
import { Empty } from "./empty";

export type Row = { itemId: string; name: string; thumb: string | null; line: string; status: string; priceKes: number; free: boolean; href: string };
export type Rating = { dealId: string; name: string; item: string };

function Rows({ title, rows }: { title: string; rows: Row[] }) {
  const t = useT();
  if (!rows.length) return null;
  return (
    <section className="space-y-2">
      <h2>{title}</h2>
      {rows.map((r) => (
        <Link key={`${r.itemId}-${r.line}`} href={r.href} className="card flex items-center gap-3 p-3" data-testid="activity-row">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {r.thumb && <img src={r.thumb} alt="" width={56} height={56} loading="lazy" className="h-14 w-14 rounded-xl object-cover" />}
          <span className="min-w-0 flex-1">
            <strong className="line-clamp-1">{r.name}</strong>
            <span className="block text-sm text-muted">{r.free ? t("Free") : formatKes(r.priceKes)} · {r.line}</span>
          </span>
          <StatusBadge status={r.status} />
        </Link>
      ))}
    </section>
  );
}

export function Activity({ start, buying, selling, wanted, ratings }: {
  start: "buying" | "selling" | "looking";
  buying: { interested: Row[]; reserved: Row[]; bought: Row[] };
  selling: { items: Row[]; interested: Row[]; sold: Row[] };
  wanted: WantedData[];
  ratings: Rating[];
}) {
  const t = useT();
  const [tab, setTab] = useState(start);
  const none = (r: Record<string, Row[]>) => Object.values(r).every((x) => !x.length);
  return (
    <div className="space-y-4">
      {ratings.map((r) => (
        <div key={r.dealId}>
          <p className="mb-1 text-muted">{r.item}</p>
          <ReviewForm dealId={r.dealId} name={r.name} />
        </div>
      ))}
      <Tabs label={t("My activity")} value={tab} onChange={(v) => { setTab(v); window.history.replaceState(null, "", `/activity?tab=${v}`); }} tabs={[
        { id: "buying", label: t("Buying"), icon: <ShoppingBag size={18} aria-hidden /> },
        { id: "selling", label: t("Selling"), icon: <Tag size={18} aria-hidden /> },
        { id: "looking", label: t("Looking for"), icon: <Search size={18} aria-hidden /> },
      ]} />
      {tab === "buying" && (none(buying) ? <Empty art="hand" title={t("Nothing here yet")} text={t("Items you ask about show up here.")} href="/browse" action={t("Find items")} /> : (
        <>
          <Rows title={t("Reserved for you")} rows={buying.reserved} />
          <Rows title={t("Interested")} rows={buying.interested} />
          <Rows title={t("Bought")} rows={buying.bought} />
        </>
      ))}
      {tab === "selling" && (none(selling) ? <Empty title={t("Nothing here yet")} text={t("Items you sell show up here.")} href="/sell" action={t("Sell my things")} /> : (
        <>
          <Link href="/my-sale" className="btn btn-primary">{t("Manage my sale")}</Link>
          <Rows title={t("Interested buyers")} rows={selling.interested} />
          <Rows title={t("Your items")} rows={selling.items} />
          <Rows title={t("Sold")} rows={selling.sold} />
        </>
      ))}
      {tab === "looking" && (
        <div className="space-y-3">
          <Link href="/looking-for/new" className="btn btn-accent"><Plus size={18} aria-hidden /> {t("Post what you're looking for")}</Link>
          {!wanted.length && <Empty art="search" title={t("No posts yet")} text={t("Say what you need and sellers nearby can tell you when they have it.")} />}
          {wanted.map((w) => (
            <div key={w.id} className="space-y-1">
              <WantedCard post={w} />
              <ActionButton path={`looking-for/${w.id}`} method="DELETE" success={t("Post closed.")}
                confirm={{ title: t("Stop looking for this?"), yes: t("Close post"), danger: true }}>
                <XCircle size={18} aria-hidden /> {t("Close post")}
              </ActionButton>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
