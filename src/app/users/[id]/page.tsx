import { notFound } from "next/navigation";
import { BadgeCheck, Star } from "lucide-react";
import { db } from "@/lib/server/db";
import { getSession } from "@/lib/server/auth";
import { listSales, ratingFor } from "@/lib/server/queries";
import { getT } from "@/lib/server/i18n";
import { PageTop } from "@/components/shell";
import { Avatar, SaleCard } from "@/components/cards";
import { BlockButton, ReportButton } from "@/components/actions";

export const metadata = { title: "Profile" };

export default async function PublicProfile({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const t = await getT();
  const session = await getSession();
  const user = await db.user.findUnique({ where: { id }, include: { profile: true } });
  if (!user || user.status !== "active" || user.role === "admin") notFound();
  const [rating, reviews, sales] = await Promise.all([
    ratingFor(id),
    db.review.findMany({ where: { subjectId: id }, orderBy: { createdAt: "desc" }, take: 20 }),
    listSales(),
  ]);
  const mySales = await db.movingSale.findMany({ where: { sellerId: id }, select: { id: true } });
  const authors = await db.profile.findMany({ where: { userId: { in: reviews.map((r) => r.authorId) } } });
  const name = user.profile?.firstName ?? "";
  const open = sales.filter((s) => mySales.some((m) => m.id === s.id));
  const blocked = session ? (await db.block.count({ where: { blockerId: session.user.id, blockedId: id } })) > 0 : false;

  return (
    <div className="space-y-5">
      <PageTop title="" fallback="/browse" crumbs={[{ label: t("Find items"), href: "/browse" }, { label: name }]} />
      <div className="card flex items-center gap-4 p-4">
        <Avatar name={name} photo={user.profile?.photoUrl} size={64} />
        <div>
          <h1 className="flex items-center gap-2">{name} {user.verified && <BadgeCheck className="text-teal-600" aria-label={t("Verified")} />}</h1>
          <p className="flex items-center gap-1 text-muted"><Star size={16} aria-hidden /> {rating.count ? t("{stars} from {n} ratings", { stars: rating.stars!.toFixed(1), n: rating.count }) : t("No ratings yet")}</p>
        </div>
      </div>
      {session && session.user.id !== id && (
        <div className="flex gap-2"><ReportButton againstId={id} /><BlockButton userId={id} blocked={blocked} /></div>
      )}
      {open.length > 0 && <div className="grid gap-3 sm:grid-cols-2">{open.map((s) => <SaleCard key={s.id} sale={s} />)}</div>}
      {reviews.length > 0 && (
        <section className="space-y-2">
          <h2>{t("Ratings")}</h2>
          {reviews.map((r) => (
            <div key={r.id} className="card p-3">
              <p className="font-semibold">{"★".repeat(r.stars)}<span className="text-muted">{"★".repeat(5 - r.stars)}</span> <span className="sr-only">{t("{n} stars", { n: r.stars })}</span></p>
              {r.comment && <p>{r.comment}</p>}
              <p className="text-sm text-muted">{authors.find((a) => a.userId === r.authorId)?.firstName}</p>
            </div>
          ))}
        </section>
      )}
    </div>
  );
}
