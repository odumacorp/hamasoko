import { listCategories, listItems, listSales, listWanted, viewerPoint, type ItemFilters } from "@/lib/server/queries";
import { Browse, NO_FILTERS, type Filters } from "./browse";
import { PageTop } from "./shell";
import { getT } from "@/lib/server/i18n";

export type Query = Record<string, string | string[] | undefined>;

/** Server half shared by the list and map pages. */
export async function BrowsePage({ query, view }: { query: Query; view: "list" | "map" }) {
  const t = await getT();
  const s = (k: string) => (typeof query[k] === "string" ? (query[k] as string) : "");
  const filters: Filters = {
    ...NO_FILTERS,
    q: s("q"), category: s("category"), condition: s("condition"), min: s("min"), max: s("max"),
    km: Number(s("km")) || (view === "map" ? 10 : 0),
    ending: s("ending") === "1", free: s("free") === "1", offers: s("offers") === "1",
    sort: s("sort") || "nearest",
  };
  const f: ItemFilters = {
    q: filters.q || undefined, category: filters.category || undefined, condition: filters.condition || undefined,
    min: Number(filters.min) || undefined, max: Number(filters.max) || undefined, km: filters.km || undefined,
    endingSoon: filters.ending, free: filters.free, offers: filters.offers, sort: filters.sort as ItemFilters["sort"],
  };
  const home = await viewerPoint();
  const [categories, items, sales, wanted] = await Promise.all([
    listCategories(),
    listItems(f),
    listSales({ km: f.km, endingSoon: f.endingSoon }),
    listWanted({ q: f.q, category: f.category }),
  ]);
  const tab = s("tab") === "sales" ? "sales" : s("tab") === "wanted" ? "wanted" : "items";
  return (
    <>
      <PageTop title="" fallback="/home" />
      <Browse key={`${view}-${JSON.stringify(query)}`} categories={categories} initial={{ items, sales, wanted }} filters={filters} view={view} tab={tab} home={{ lat: home.lat, lng: home.lng }} />
    </>
  );
}
