import Link from "next/link";
import { notFound } from "next/navigation";
import { XCircle } from "lucide-react";
import { db } from "@/lib/server/db";
import { getSession } from "@/lib/server/auth";
import { listItems, listWanted } from "@/lib/server/queries";
import { getT } from "@/lib/server/i18n";
import { PageTop } from "@/components/shell";
import { ItemGrid, WantedCard } from "@/components/cards";
import { ActionButton } from "@/components/ui";
import { Empty } from "@/components/empty";

export const metadata = { title: "Looking for" };

export default async function Wanted({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const t = await getT();
  const session = await getSession();
  const post = await db.lookingFor.findUnique({ where: { id }, include: { matches: true } });
  if (!post) notFound();
  const mine = session?.user.id === post.userId;
  const card = (await listWanted({ userId: post.userId })).find((w) => w.id === id);
  const matches = mine && post.matches.length ? await listItems({ ids: post.matches.map((m) => m.itemId), sort: "nearest" }) : [];
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <PageTop title={t("Looking for")} fallback="/browse?tab=wanted" crumbs={[{ label: t("Find items"), href: "/browse" }, { label: t("People looking for"), href: "/browse?tab=wanted" }, { label: post.title }]} />
      {card ? <WantedCard post={card} /> : <p className="card p-4">{t("This post is closed.")}</p>}
      {mine ? (
        <>
          {card && (
            <ActionButton path={`looking-for/${id}`} method="DELETE" then="/activity?tab=looking" success={t("Post closed.")}
              confirm={{ title: t("Stop looking for this?"), yes: t("Close post"), danger: true }}>
              <XCircle size={18} aria-hidden /> {t("Close post")}
            </ActionButton>
          )}
          <h2>{t("Items that match")}</h2>
          {matches.length ? <ItemGrid items={matches} /> : <Empty art="search" title={t("No matches yet")} text={t("We will tell you as soon as something is posted near you.")} href="/browse" action={t("Find items")} />}
        </>
      ) : card && (
        <div className="card space-y-3 p-4">
          <p>{t("Do you have this? Post it and tap \"Let them know\".")}</p>
          <Link href="/sell" className="btn btn-accent">{t("Sell it to them")}</Link>
        </div>
      )}
    </div>
  );
}
