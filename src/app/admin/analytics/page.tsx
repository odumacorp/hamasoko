import { requireAdmin } from "@/lib/server/auth";
import { engagement } from "@/lib/server/stats";
import { getT } from "@/lib/server/i18n";
import { PageTop } from "@/components/shell";
import { BarsChart, TrendChart } from "@/components/charts";

export const metadata = { title: "Tracking" };

const NAMES: Record<string, string> = {
  page_view: "Page views", card_click: "Card clicks", item_view: "Item views", interest: "Interested taps", chat_start: "Chats started",
  reservation: "Reservations", sale: "Collected", search: "Searches", map_use: "Map use", share: "Shares",
};

export default async function Analytics() {
  await requireAdmin();
  const t = await getT();
  const e = await engagement();
  const line = (keys: string[]) => keys.map((key) => ({ key, label: t(key) }));
  return (
    <div className="space-y-4">
      <PageTop title={t("Tracking")} fallback="/admin" />
      <p className="text-sm text-muted">{t("Our own records for the last 30 days. No outside trackers.")}</p>
      <BarsChart title={t("From viewing to collecting")} label={t("People and items")} data={e.funnel.map((f) => ({ name: t(f.step), value: f.count }))} />
      <div className="grid gap-4 xl:grid-cols-2">
        <TrendChart title={t("Visits")} data={e.traffic} series={line(["Page views", "Item views"])} />
        <TrendChart title={t("Clicks and engagement")} data={e.actions} series={line(["Card clicks", "Interested taps", "Chats started", "Shares"])} />
        <BarsChart title={t("All events")} label={t("Count")} data={e.totals.map((x) => ({ name: t(NAMES[x.type]), value: x.count }))} />
        <BarsChart title={t("Top search words")} label={t("Searches")} data={e.terms.map((x) => ({ name: x.term, value: x.count }))} />
      </div>
    </div>
  );
}
