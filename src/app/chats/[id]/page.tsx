import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/server/db";
import { requireUser } from "@/lib/server/auth";
import { thumbUrl } from "@/lib/server/queries";
import { isBlocked } from "@/lib/server/chat";
import { getT } from "@/lib/server/i18n";
import { canViewConversation } from "@/lib/domain/permissions";
import { PageTop } from "@/components/shell";
import { Price, StatusBadge } from "@/components/cards";
import { ChatRoom } from "@/components/chat-room";
import { BlockButton, ReportButton } from "@/components/actions";

export const metadata = { title: "Chat" };

export default async function Chat({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { user } = await requireUser(`/chats/${id}`);
  const t = await getT();
  const c = await db.conversation.findUnique({
    where: { id },
    include: { item: { include: { images: { orderBy: { order: "asc" }, take: 1 } } }, sale: { include: { location: true } } },
  });
  if (!c || !canViewConversation(user, c)) notFound();
  const otherId = c.buyerId === user.id ? c.sellerId : c.buyerId;
  const other = await db.profile.findUnique({ where: { userId: otherId } });
  const iBlocked = (await db.block.count({ where: { blockerId: user.id, blockedId: otherId } })) > 0;
  const blocked = await isBlocked(user.id, otherId);
  const name = other?.firstName ?? "";
  return (
    <div className="mx-auto max-w-2xl space-y-3">
      <PageTop title={name} fallback="/chats" crumbs={[{ label: t("Chats"), href: "/chats" }, { label: name }]} />
      {c.item ? (
        <Link href={`/items/${c.item.id}`} className="card flex items-center gap-3 p-2" data-testid="chat-item">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {c.item.images[0] && <img src={thumbUrl(c.item.images[0].url)} alt="" width={56} height={56} className="h-14 w-14 rounded-xl object-cover" />}
          <span className="min-w-0 flex-1"><strong className="line-clamp-1">{c.item.name}</strong><Price priceType={c.item.priceType} priceKes={c.item.priceKes} /></span>
          <StatusBadge status={c.item.status} />
        </Link>
      ) : (
        <Link href={`/sales/${c.saleId}`} className="card block p-3 font-semibold">{t("Sale in {area}", { area: c.sale.location.area })}</Link>
      )}
      <ChatRoom id={c.id} isBuyer={c.buyerId === user.id} canSend={!blocked} />
      <div className="flex gap-2">
        <BlockButton userId={otherId} blocked={iBlocked} />
        <ReportButton againstId={otherId} itemId={c.itemId ?? undefined} />
      </div>
    </div>
  );
}
