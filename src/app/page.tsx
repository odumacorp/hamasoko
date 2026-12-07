import Link from "next/link";
import { ChevronDown, Eye, Search, ShieldCheck, Sun, MessageCircle, Tag } from "lucide-react";
import { db } from "@/lib/server/db";
import { listCategories, listItems, listSales, listWanted, viewerPoint } from "@/lib/server/queries";
import { getLocale, getT } from "@/lib/server/i18n";
import { HeroArt } from "@/components/illustrations";
import { HowItWorksLink, StepCards, Walkthrough } from "@/components/how-it-works";
import { ItemCard, WantedCard } from "@/components/cards";
import { CategoryIcon } from "@/components/icons";
import { SalesMap } from "@/components/sales-map";
import { TESTIMONIALS } from "@/lib/testimonials";

const FAQ = [
  ["Does it cost anything?", "Posting and browsing are free. You pay the seller directly, in cash or by M-Pesa, when you collect."],
  ["Who can see my phone number?", "Nobody, until the seller chooses a buyer. Then only the two of you see each other's number."],
  ["Who can see where I live?", "Others see a circle of about 300 metres. The exact spot is shown only to the buyer you choose."],
  ["What if the buyer does not come?", "Tap \"Next buyer\" and the next person in line is told straight away."],
  ["I don't have a smartphone. Can I still sell?", "Yes. An Oduma Corp agent can post for you, and you get messages by SMS."],
];

export default async function Landing() {
  const t = await getT();
  const locale = await getLocale();
  const [sales, ending, wanted, categories, centre, stats] = await Promise.all([
    listSales({ sort: "nearest", limit: 60 }),
    listItems({ endingSoon: true, sort: "ending", limit: 8 }),
    listWanted({ limit: 4 }),
    listCategories(),
    viewerPoint(),
    Promise.all([
      db.movingSale.count(),
      db.item.count({ where: { status: { in: ["available", "reserved"] } } }),
      db.sale.count(),
      db.lookingFor.count({ where: { status: "open" } }),
    ]),
  ]);
  const [saleCount, live, collected, looking] = stats;

  return (
    <div className="space-y-12">
      <Walkthrough />
      <section className="grid items-center gap-6 md:grid-cols-2">
        <div className="space-y-4">
          <h1 className="text-4xl leading-tight sm:text-5xl">{t("Moving out? Sell what you won't carry.")}</h1>
          <p className="text-lg text-muted">{t("Find good second-hand items from neighbours who are moving.")}</p>
          <div className="flex flex-col gap-3 sm:flex-row">
            <Link href="/sell" className="btn btn-accent text-lg"><Tag aria-hidden /> {t("Sell my things")}</Link>
            <Link href="/map" className="btn btn-primary text-lg"><Search aria-hidden /> {t("Find items near me")}</Link>
          </div>
        </div>
        <HeroArt label={t("A person with moving boxes hands a chair to a neighbour")} />
      </section>

      <section aria-labelledby="how" className="space-y-4">
        <h2 id="how">{t("How it works")}</h2>
        <StepCards />
      </section>

      <section aria-labelledby="nearby" className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 id="nearby">{t("Moving sales near you")}</h2>
          <Link href="/map?tab=sales" className="tap-link">{t("Open the map")}</Link>
        </div>
        <SalesMap sales={sales} center={centre} />
      </section>

      {ending.length > 0 && (
        <section aria-labelledby="ending" className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 id="ending">{t("Ending soon")}</h2>
            <Link href="/browse?ending=1&sort=ending" className="tap-link">{t("See all")}</Link>
          </div>
          <div className="flex snap-x gap-3 overflow-x-auto pb-2" tabIndex={0} role="region" aria-label={t("Ending soon")}>
            {ending.map((i) => <div key={i.id} className="w-64 shrink-0 snap-start"><ItemCard item={i} /></div>)}
          </div>
        </section>
      )}

      <section aria-labelledby="cats" className="space-y-3">
        <h2 id="cats">{t("Categories")}</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {categories.map((c) => (
            <Link key={c.id} href={`/browse?category=${c.slug}`} className="flex min-h-24 flex-col items-center justify-center gap-2 rounded-card p-3 text-center font-semibold hover:shadow-soft" style={{ background: c.tint }}>
              <CategoryIcon name={c.icon} size={30} /> {locale === "sw" ? c.nameSw : c.name}
            </Link>
          ))}
        </div>
      </section>

      {wanted.length > 0 && (
        <section aria-labelledby="wanted" className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 id="wanted">{t("People are looking for…")}</h2>
            <Link href="/browse?tab=wanted" className="tap-link">{t("See all")}</Link>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">{wanted.map((w) => <WantedCard key={w.id} post={w} />)}</div>
        </section>
      )}

      <section aria-labelledby="safety" className="space-y-3">
        <h2 id="safety">{t("Stay safe")}</h2>
        <div className="grid gap-3 md:grid-cols-3">
          {[
            [Sun, "Meet in daylight", "Collect during the day and bring a friend if you can."],
            [Eye, "Inspect before paying", "Check the item works. Never send a deposit to someone you haven't met."],
            [MessageCircle, "Keep chats in the app", "We can only help with a problem if we can see what was agreed."],
          ].map(([Icon, title, text]) => {
            const I = Icon as typeof Sun;
            return (
              <div key={title as string} className="card p-4">
                <I className="text-teal-700" aria-hidden />
                <h3 className="mt-2 font-semibold">{t(title as string)}</h3>
                <p className="text-muted">{t(text as string)}</p>
              </div>
            );
          })}
        </div>
      </section>

      <section aria-label={t("{app} in numbers")} className="grid grid-cols-2 gap-3 rounded-card bg-teal-700 p-6 text-center text-white md:grid-cols-4">
        {[[saleCount, t("moving sales")], [live, t("items to find now")], [collected, t("items collected")], [looking, t("people looking")]].map(([n, label]) => (
          <p key={label}><span className="block text-3xl font-bold">{n}</span>{label}</p>
        ))}
      </section>

      {/* Shown only once real testimonials are added to lib/testimonials.ts. */}
      {TESTIMONIALS.length > 0 && (
        <section aria-labelledby="said" className="space-y-3">
          <h2 id="said">{t("What people say")}</h2>
          <div className="grid gap-3 md:grid-cols-3">
            {TESTIMONIALS.map((q) => <blockquote key={q.name} className="card p-4"><p>{q.quote}</p><footer className="mt-2 text-muted">{q.name}, {q.area}</footer></blockquote>)}
          </div>
        </section>
      )}

      <section aria-labelledby="faq" className="space-y-3">
        <h2 id="faq">{t("Questions people ask")}</h2>
        {FAQ.map(([q, a]) => (
          <details key={q} className="card group px-4">
            <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 font-semibold">
              {t(q)} <ChevronDown className="shrink-0 transition-transform group-open:rotate-180" aria-hidden />
            </summary>
            <p className="pb-4 text-muted">{t(a)}</p>
          </details>
        ))}
        <p className="flex flex-wrap items-center gap-2 text-muted">
          <ShieldCheck size={18} aria-hidden /> {t("Need more help?")} <Link href="/help" className="tap-link">{t("Help")}</Link>
          <HowItWorksLink />
        </p>
      </section>
    </div>
  );
}
