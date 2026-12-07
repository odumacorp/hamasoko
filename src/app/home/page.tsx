import Link from "next/link";
import { redirect } from "next/navigation";
import { Tag, Search, ListChecks } from "lucide-react";
import { getSession } from "@/lib/server/auth";
import { listCategories, listItems, listSales, viewerPoint } from "@/lib/server/queries";
import { getLocale, getT } from "@/lib/server/i18n";
import { ItemGrid, SaleCard } from "@/components/cards";
import { CategoryIcon } from "@/components/icons";
import { HowItWorksLink } from "@/components/how-it-works";
import { UseMyLocation } from "@/components/location";
import { Empty } from "@/components/empty";

export const metadata = { title: "Home" };

export default async function HomePage() {
  const session = await getSession();
  if (!session) redirect("/");
  const t = await getT();
  const locale = await getLocale();
  const [sales, ending, fresh, free, categories, here] = await Promise.all([
    listSales({ sort: "nearest", limit: 6 }),
    listItems({ endingSoon: true, sort: "ending", limit: 4 }),
    listItems({ sort: "newest", limit: 8 }),
    listItems({ free: true, sort: "nearest", limit: 4 }),
    listCategories(),
    viewerPoint(),
  ]);
  const section = (title: string, href: string, children: React.ReactNode) => (
    <section className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h2>{title}</h2>
        <Link href={href} className="tap-link">{t("See all")}</Link>
      </div>
      {children}
    </section>
  );
  return (
    <div className="space-y-8">
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1>{t("Hello, {name}", { name: session.user.profile?.firstName ?? "" })}</h1>
          <HowItWorksLink />
        </div>
        <div className="grid grid-cols-2 gap-3 sm:flex">
          <Link href="/sell" className="btn btn-accent"><Tag aria-hidden /> {t("Sell")}</Link>
          <Link href="/browse" className="btn btn-primary"><Search aria-hidden /> {t("Find items")}</Link>
          <Link href="/activity" className="btn btn-quiet col-span-2"><ListChecks aria-hidden /> {t("My activity")}</Link>
        </div>
        {!here.known && <UseMyLocation />}
      </div>

      <section className="space-y-3">
        <h2>{t("Categories")}</h2>
        <div className="flex gap-3 overflow-x-auto pb-2">
          {categories.map((c) => (
            <Link key={c.id} href={`/browse?category=${c.slug}`} className="flex w-28 shrink-0 flex-col items-center gap-2 rounded-card p-3 text-center text-sm font-semibold" style={{ background: c.tint }}>
              <CategoryIcon name={c.icon} size={28} /> {locale === "sw" ? c.nameSw : c.name}
            </Link>
          ))}
        </div>
      </section>

      {section(t("Moving sales near you"), "/browse?tab=sales", sales.length
        ? <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{sales.map((s) => <SaleCard key={s.id} sale={s} />)}</div>
        : <Empty title={t("No moving sales here yet")} href="/sell" action={t("Sell my things")} />)}
      {ending.length > 0 && section(t("Ending soon"), "/browse?ending=1&sort=ending", <ItemGrid items={ending} />)}
      {fresh.length > 0 && section(t("Just posted"), "/browse?sort=newest", <ItemGrid items={fresh} />)}
      {free.length > 0 && section(t("Free items"), "/browse?free=1", <ItemGrid items={free} />)}
    </div>
  );
}
