import { db } from "@/lib/server/db";
import { requireUser } from "@/lib/server/auth";
import { listWanted, thumbUrl } from "@/lib/server/queries";
import { getT } from "@/lib/server/i18n";
import { PageTop } from "@/components/shell";
import { Activity, type Row } from "@/components/activity";
import { HowItWorksLink } from "@/components/how-it-works";

export const metadata = { title: "My activity" };

export default async function ActivityPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const tab = (await searchParams).tab;
  const { user } = await requireUser("/activity");
  const t = await getT();
  const images = { orderBy: { order: "asc" as const }, take: 1 };
  const [interests, items, deals, wanted] = await Promise.all([
    db.interest.findMany({ where: { buyerId: user.id, status: { not: "cancelled" } }, include: { item: { include: { images } } }, orderBy: { createdAt: "desc" } }),
    db.item.findMany({
      where: { sale: { sellerId: user.id }, status: { not: "removed" } },
      include: { images, _count: { select: { interests: { where: { status: { in: ["waiting", "chosen"] } } } } } },
      orderBy: { createdAt: "desc" },
    }),
    db.sale.findMany({ where: { OR: [{ buyerId: user.id }, { sellerId: user.id }] }, include: { item: true, reviews: true } }),
    listWanted({ userId: user.id }),
  ]);
  const names = await db.profile.findMany({ where: { userId: { in: deals.flatMap((d) => [d.buyerId, d.sellerId]) } } });

  const row = (item: (typeof items)[number] | (typeof interests)[number]["item"], line: string, href = `/items/${item.id}`): Row => ({
    itemId: item.id, name: item.isBundle ? t(item.name) : item.name, thumb: item.images[0] ? thumbUrl(item.images[0].url) : null,
    line, status: item.status, priceKes: item.priceKes, free: item.priceType === "free", href,
  });
  const line: Record<string, string> = {
    waiting: "You're on the list", chosen: "Reserved for you", bought: "You bought this",
    expired: "Your reservation ran out", skipped: "The seller moved on", closed: "No longer available",
  };
  const bought = interests.filter((i) => i.status === "bought");

  return (
    <div className="mx-auto max-w-2xl">
      <PageTop title={t("My activity")} fallback="/me"><HowItWorksLink /></PageTop>
      <Activity
        start={tab === "selling" || tab === "looking" ? tab : "buying"}
        buying={{
          reserved: interests.filter((i) => i.status === "chosen").map((i) => row(i.item, t(line.chosen))),
          interested: interests.filter((i) => !["chosen", "bought"].includes(i.status)).map((i) =>
            row(i.item, t(i.status === "waiting" && i.item.status === "reserved" ? "Reserved: you're next in line" : line[i.status]))),
          bought: bought.map((i) => row(i.item, t(line.bought))),
        }}
        selling={{
          interested: items.filter((i) => i._count.interests > 0 && i.status !== "sold").map((i) => row(i, t("{n} interested", { n: i._count.interests }), `/my-sale/items/${i.id}`)),
          items: items.filter((i) => i.status !== "sold").map((i) => row(i, t("{n} views", { n: i.views }))),
          sold: items.filter((i) => i.status === "sold").map((i) => row(i, t("Collected"), `/my-sale/items/${i.id}`)),
        }}
        wanted={wanted}
        ratings={deals.filter((d) => !d.reviews.some((r) => r.authorId === user.id)).map((d) => ({
          dealId: d.id, item: d.item.name,
          name: names.find((n) => n.userId === (d.buyerId === user.id ? d.sellerId : d.buyerId))?.firstName ?? "",
        }))}
      />
    </div>
  );
}
