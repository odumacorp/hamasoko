import Link from "next/link";
import { requireAdmin } from "@/lib/server/auth";
import { dashboard } from "@/lib/server/stats";
import { getT } from "@/lib/server/i18n";
import { formatKes } from "@/lib/domain/format";
import { PageTop } from "@/components/shell";
import { BarsChart, TrendChart } from "@/components/charts";

export default async function Dashboard() {
  await requireAdmin();
  const t = await getT();
  const d = await dashboard();
  const k = d.kpis;
  const tiles: [string, string | number, string?][] = [
    [t("Total users"), k.users, "/admin/users"], [t("Active today"), k.activeToday], [t("Active this week"), k.activeWeek],
    [t("Active sales"), k.activeSales], [t("Items posted"), k.itemsPosted], [t("Items sold"), k.itemsSold],
    [t("Free items given away"), k.freeGiven], [t("Total value sold"), formatKes(k.valueKes)], [t("Looking for posts"), k.wanted],
    [t("Open reports"), k.openReports, "/admin/reports"], [t("Average days to sell"), k.daysToSell == null ? "–" : k.daysToSell.toFixed(1)],
  ];
  const max = { sales: Math.max(1, ...d.heat.map((h) => h.sales)), searches: Math.max(1, ...d.heat.map((h) => h.searches)) };
  const shade = (n: number, top: number) => ({ background: `rgba(0,140,126,${0.08 + (n / top) * 0.45})` });

  return (
    <div className="space-y-5">
      <PageTop title={t("Dashboard")} fallback="/home" />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
        {tiles.map(([label, value, href]) => {
          const inner = <><span className="block text-sm text-muted">{label}</span><span className="block text-2xl font-bold">{value}</span></>;
          return href
            ? <Link key={label} href={href} className="card p-3 hover:bg-teal-50" data-testid="kpi">{inner}</Link>
            : <div key={label} className="card p-3" data-testid="kpi">{inner}</div>;
        })}
      </div>
      <div className="grid gap-4 xl:grid-cols-2">
        <TrendChart title={t("New users, last 30 days")} data={d.newUsers} series={[{ key: "count", label: t("New users") }]} />
        <TrendChart title={t("Items posted, last 30 days")} data={d.newItems} series={[{ key: "count", label: t("Items") }]} />
        <TrendChart title={t("Items collected, last 30 days")} data={d.collected} series={[{ key: "count", label: t("Collected") }]} />
        <BarsChart title={t("Top categories")} label={t("Items posted")} data={d.topCategories.slice(0, 8).map((c) => ({ name: c.name, value: c.posted }))} />
      </div>
      <section className="space-y-2">
        <h2>{t("Sales and searches by estate")}</h2>
        <p className="text-sm text-muted">{t("Darker means more. Searches cover the last 30 days.")}</p>
        <div className="table-wrap">
          <table className="data !min-w-0">
            <thead><tr><th>{t("Estate")}</th><th>{t("Sales")}</th><th>{t("Searches")}</th></tr></thead>
            <tbody>
              {d.heat.map((h) => (
                <tr key={h.area}><td>{h.area}</td><td style={shade(h.sales, max.sales)}>{h.sales}</td><td style={shade(h.searches, max.searches)}>{h.searches}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <section className="space-y-2">
        <h2>{t("Demand gaps")}</h2>
        <p className="text-sm text-muted">{t("Things people are looking for that few sellers have posted.")}</p>
        <div className="table-wrap">
          <table className="data !min-w-0">
            <thead><tr><th>{t("Looking for")}</th><th>{t("People")}</th><th>{t("Items available")}</th></tr></thead>
            <tbody>
              {d.gaps.map((g) => <tr key={g.term}><td><Link href={`/browse?tab=wanted&q=${encodeURIComponent(g.term)}`} className="tap-link">{g.term}</Link></td><td>{g.wanted}</td><td>{g.supply}</td></tr>)}
              {!d.gaps.length && <tr><td colSpan={3}>{t("No gaps right now.")}</td></tr>}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
