"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { LayoutGrid, List, Map as MapIcon, Package, Search, SlidersHorizontal, Store, Users, X, Plus } from "lucide-react";
import type { CategoryData, ItemCardData, SaleCardData, WantedData } from "@/lib/types";
import { CONDITIONS, CONDITION_LABELS, DISTANCES } from "@/lib/config";
import { api, track } from "@/lib/client/api";
import { useApp } from "./providers";
import { ItemCard, ItemGrid, SaleCard, WantedCard } from "./cards";
import { MapView, type Marker } from "./map";
import { UseMyLocation } from "./location";
import { CategoryIcon } from "./icons";
import { Tabs, Check } from "./ui";
import { Empty } from "./empty";
import { HowItWorksLink } from "./how-it-works";

export type Filters = {
  q: string; category: string; condition: string; min: string; max: string;
  km: number; ending: boolean; free: boolean; offers: boolean; sort: string;
};
export const NO_FILTERS: Filters = { q: "", category: "", condition: "", min: "", max: "", km: 0, ending: false, free: false, offers: false, sort: "nearest" };
type Tab = "items" | "sales" | "wanted";
type Results = { items: ItemCardData[]; sales: SaleCardData[]; wanted: WantedData[] };

function query(f: Filters, center?: { lat: number; lng: number }) {
  const p = new URLSearchParams();
  for (const k of ["q", "category", "condition", "min", "max"] as const) if (f[k]) p.set(k, f[k]);
  for (const k of ["ending", "free", "offers"] as const) if (f[k]) p.set(k, "1");
  if (f.km) p.set("km", String(f.km));
  if (f.sort !== "nearest") p.set("sort", f.sort);
  if (center) {
    p.set("lat", center.lat.toFixed(5));
    p.set("lng", center.lng.toFixed(5));
  }
  return p;
}

export function Browse({ categories, initial, filters: start, view: startView, tab: startTab, home }: {
  categories: CategoryData[]; initial: Results; filters: Filters; view: "list" | "map"; tab: Tab;
  home: { lat: number; lng: number };
}) {
  const { t, locale } = useApp();
  const [view, setView] = useState(startView);
  const [tab, setTab] = useState<Tab>(startTab);
  const [filters, setFilters] = useState(start);
  const [center, setCenter] = useState(home);
  const [moved, setMoved] = useState(false);
  const [data, setData] = useState(initial);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const [panel, setPanel] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [text, setText] = useState(start.q);
  const first = useRef(true);
  const serial = useRef(0);
  const set = (patch: Partial<Filters>) => setFilters((f) => ({ ...f, ...patch }));

  const load = useCallback(async () => {
    const mine = ++serial.current;
    setLoading(true);
    setFailed(false);
    try {
      const useCenter = view === "map" || moved ? center : undefined;
      const result = await api<Results>(`search?${query(filters, useCenter)}`);
      if (mine === serial.current) setData(result);
    } catch {
      if (mine === serial.current) setFailed(true);
    } finally {
      if (mine === serial.current) setLoading(false);
    }
  }, [filters, center, moved, view]);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      if (startView !== "map") return;
    }
    void load();
  }, [load, startView]);

  // Keep the address in step so Back and sharing return to the same results.
  useEffect(() => {
    const p = query(filters);
    if (tab !== "items") p.set("tab", tab);
    const base = view === "map" ? "/map" : "/browse";
    window.history.replaceState(null, "", p.size ? `${base}?${p}` : base);
  }, [filters, tab, view]);

  useEffect(() => {
    const timer = setTimeout(() => {
      if (text.trim() !== filters.q) {
        set({ q: text.trim() });
        if (text.trim().length > 1) track("search", { term: text.trim().toLowerCase() });
      }
    }, 450);
    return () => clearTimeout(timer);
  }, [text, filters.q]);

  const markers = useMemo<Marker[]>(() => {
    if (tab === "sales")
      return data.sales.map((s) => ({ id: s.id, lat: s.lat, lng: s.lng, kind: "sale", label: String(s.itemCount), title: t("{name}'s moving sale", { name: s.sellerName }) }));
    return data.items.map((i) => ({
      id: i.id, lat: i.lat, lng: i.lng, kind: "item",
      label: i.priceType === "free" ? t("Free") : i.priceKes >= 1000 ? `${Math.round(i.priceKes / 100) / 10}k` : String(i.priceKes),
      title: i.name,
    }));
  }, [data, tab, t]);

  const active = Object.entries(filters).filter(([k, v]) => k !== "sort" && k !== "q" && v !== "" && v !== 0 && v !== false).length;
  const selectedItem = tab === "items" ? data.items.find((i) => i.id === selected) : undefined;
  const selectedSale = tab === "sales" ? data.sales.find((s) => s.id === selected) : undefined;
  const distanceIndex = filters.km ? DISTANCES.indexOf(filters.km as 1) : DISTANCES.length;
  // The card for a tapped pin sits under the map, so bring it on screen.
  const selection = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (selected) selection.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [selected]);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h1>{view === "map" ? t("Map") : t("Find items")}</h1>
        <HowItWorksLink side="buyer" />
      </div>
      <form role="search" className="flex gap-2" onSubmit={(e) => { e.preventDefault(); set({ q: text.trim() }); }}>
        <label className="relative flex-1">
          <span className="sr-only">{t("Search")}</span>
          <Search size={20} aria-hidden className="absolute left-3 top-3.5 text-muted" />
          <input type="search" className="input pl-10" value={text} onChange={(e) => setText(e.target.value)} placeholder={t("Try sofa, kitanda or friji")} data-testid="search" />
        </label>
        <button type="button" className="btn btn-quiet" aria-expanded={panel} onClick={() => setPanel(!panel)}>
          <SlidersHorizontal size={20} aria-hidden /> <span className="max-sm:sr-only">{t("Filters")}</span>
          {active > 0 && <span className="badge bg-teal-600 text-white">{active}</span>}
        </button>
      </form>

      <div className="flex gap-2 overflow-x-auto pb-1">
        {categories.map((c) => (
          <button key={c.id} type="button" className="chip shrink-0" aria-pressed={filters.category === c.slug}
            onClick={() => set({ category: filters.category === c.slug ? "" : c.slug })}>
            <CategoryIcon name={c.icon} size={18} /> {locale === "sw" ? c.nameSw : c.name}
          </button>
        ))}
      </div>

      {panel && (
        <div className="card grid gap-4 p-4 sm:grid-cols-2" data-testid="filters">
          <label className="space-y-1">
            <span className="font-medium">{t("Condition")}</span>
            <select className="input" value={filters.condition} onChange={(e) => set({ condition: e.target.value })}>
              <option value="">{t("Any condition")}</option>
              {CONDITIONS.map((c) => <option key={c} value={c}>{t(CONDITION_LABELS[c])}</option>)}
            </select>
          </label>
          <label className="space-y-1">
            <span className="font-medium">{t("Sort by")}</span>
            <select className="input" value={filters.sort} onChange={(e) => set({ sort: e.target.value })}>
              <option value="nearest">{t("Nearest")}</option>
              <option value="newest">{t("Newest")}</option>
              <option value="ending">{t("Ending soon")}</option>
              <option value="price">{t("Lowest price")}</option>
            </select>
          </label>
          <div className="flex gap-2">
            <label className="flex-1 space-y-1"><span className="font-medium">{t("From KES")}</span>
              <input className="input" inputMode="numeric" value={filters.min} onChange={(e) => set({ min: e.target.value.replace(/\D/g, "") })} /></label>
            <label className="flex-1 space-y-1"><span className="font-medium">{t("To KES")}</span>
              <input className="input" inputMode="numeric" value={filters.max} onChange={(e) => set({ max: e.target.value.replace(/\D/g, "") })} /></label>
          </div>
          <label className="space-y-1">
            <span className="font-medium">{filters.km ? t("Within {n} km", { n: filters.km }) : t("Any distance")}</span>
            <input type="range" min={0} max={DISTANCES.length} step={1} value={distanceIndex} className="h-12 w-full accent-teal-600"
              onChange={(e) => set({ km: DISTANCES[Number(e.target.value)] ?? 0 })} data-testid="distance" />
          </label>
          <div className="sm:col-span-2 sm:flex sm:gap-6">
            <Check label={t("Ending soon")} checked={filters.ending} onChange={(v) => set({ ending: v })} />
            <Check label={t("Free only")} checked={filters.free} onChange={(v) => set({ free: v, offers: false })} />
            <Check label={t("Open to offers")} checked={filters.offers} onChange={(v) => set({ offers: v, free: false })} />
          </div>
          <button type="button" className="btn btn-quiet" onClick={() => { setText(""); setFilters(NO_FILTERS); }}><X size={18} aria-hidden /> {t("Clear filters")}</button>
          <button type="button" className="btn btn-primary" onClick={() => setPanel(false)}>{t("Show results")}</button>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <div className="min-w-0 flex-1">
          <Tabs label={t("Show")} value={tab} onChange={(v) => { setTab(v); setSelected(null); }} tabs={[
            { id: "items", label: t("Items"), icon: <Package size={18} aria-hidden /> },
            { id: "sales", label: t("Sales"), icon: <Store size={18} aria-hidden /> },
            { id: "wanted", label: t("People looking for"), icon: <Users size={18} aria-hidden /> },
          ]} />
        </div>
        {tab !== "wanted" && (
          <button type="button" className="btn btn-quiet" onClick={() => setView(view === "map" ? "list" : "map")} data-testid="view-toggle">
            {view === "map" ? <><List size={20} aria-hidden /> {t("List")}</> : <><MapIcon size={20} aria-hidden /> {t("Map")}</>}
          </button>
        )}
      </div>

      {failed && (
        <div role="alert" className="card flex flex-wrap items-center justify-between gap-3 p-4">
          <p>{t("We could not load results. Check your connection.")}</p>
          <button type="button" className="btn btn-primary" onClick={() => void load()}>{t("Try again")}</button>
        </div>
      )}

      {view === "map" && tab !== "wanted" ? (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-3">
            <UseMyLocation onFound={(p) => { setCenter(p); setMoved(true); }} />
            <label className="flex min-w-48 flex-1 items-center gap-2">
              <span className="whitespace-nowrap text-sm font-medium">{filters.km ? t("Within {n} km", { n: filters.km }) : t("Any distance")}</span>
              <input type="range" aria-label={t("Distance")} min={0} max={DISTANCES.length} step={1} value={distanceIndex} className="h-12 w-full accent-teal-600"
                onChange={(e) => set({ km: DISTANCES[Number(e.target.value)] ?? 0 })} />
            </label>
          </div>
          <MapView label={t("Map of moving sales")} center={center} zoom={12} markers={markers} className="h-[55vh]"
            circle={filters.km ? { ...center, radius: filters.km * 1000 } : undefined}
            onMove={(p) => { setCenter(p); setMoved(true); }} onSelect={setSelected} />
          <p className="text-sm text-muted" aria-live="polite">{loading ? t("Searching…") : t("{n} found. Tap a pin to see it.", { n: markers.length })}</p>
          {(selectedItem || selectedSale) && (
            <div ref={selection} className="mx-auto max-w-sm scroll-mb-24" data-testid="map-selection">
              {selectedItem ? <ItemCard item={selectedItem} /> : <SaleCard sale={selectedSale!} />}
            </div>
          )}
          {markers.length > 0 && (
            <details className="card p-3">
              <summary className="flex min-h-12 cursor-pointer items-center gap-2 font-medium"><LayoutGrid size={18} aria-hidden /> {t("Show these as a list")}</summary>
              <div className="mt-2">
                {tab === "sales" ? <div className="grid gap-3 sm:grid-cols-2">{data.sales.map((s) => <SaleCard key={s.id} sale={s} />)}</div> : <ItemGrid items={data.items} />}
              </div>
            </details>
          )}
        </div>
      ) : loading && !data.items.length ? (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{[1, 2, 3, 4].map((n) => <div key={n} className="skeleton h-64" />)}</div>
      ) : tab === "items" ? (
        data.items.length ? <ItemGrid items={data.items} /> : <Empty art="search" title={t("Nothing found")} text={t("Try other words or a wider distance. You can also tell sellers what you need.")} href="/looking-for/new" action={t("Post what you're looking for")} />
      ) : tab === "sales" ? (
        data.sales.length ? <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{data.sales.map((s) => <SaleCard key={s.id} sale={s} />)}</div> : <Empty art="boxes" title={t("No moving sales here yet")} href="/sell" action={t("Sell my things")} />
      ) : (
        <div className="space-y-3">
          <Link href="/looking-for/new" className="btn btn-accent w-full sm:w-auto"><Plus size={20} aria-hidden /> {t("Post what you're looking for")}</Link>
          {data.wanted.length ? <div className="grid gap-3 sm:grid-cols-2">{data.wanted.map((w) => <WantedCard key={w.id} post={w} />)}</div> : <Empty art="search" title={t("Nobody is looking for this yet")} />}
        </div>
      )}
    </div>
  );
}
