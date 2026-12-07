import Link from "next/link";
import { db } from "@/lib/server/db";
import { requireUser } from "@/lib/server/auth";
import { thumbUrl } from "@/lib/server/queries";
import { getT } from "@/lib/server/i18n";
import { PageTop } from "@/components/shell";
import { Avatar } from "@/components/cards";
import { RefreshOnMessage } from "@/components/chat-list";
import { Empty } from "@/components/empty";
import { HowItWorksLink } from "@/components/how-it-works";

export const metadata = { title: "Chats" };

export default async function Chats() {
  const { user } = await requireUser("/chats");
  const t = await getT();
  const list = await db.conversation.findMany({
    where: { OR: [{ buyerId: user.id }, { sellerId: user.id }] },
    include: {
      item: { include: { images: { orderBy: { order: "asc" }, take: 1 } } },
      messages: { orderBy: { createdAt: "desc" }, take: 1 },
      _count: { select: { messages: { where: { readAt: null, senderId: { not: user.id } } } } },
    },
    orderBy: { lastMessageAt: "desc" },
  });
  const people = await db.profile.findMany({ where: { userId: { in: list.flatMap((c) => [c.buyerId, c.sellerId]) } } });
  return (
    <div className="mx-auto max-w-2xl">
      <RefreshOnMessage />
      <PageTop title={t("Chats")} fallback="/home"><HowItWorksLink /></PageTop>
      {!list.length && <Empty art="chat" title={t("No chats yet")} text={t("Open an item and tap \"Ask a question\".")} href="/browse" action={t("Find items")} />}
      <ul className="space-y-2">
        {list.map((c) => {
          const other = people.find((p) => p.userId === (c.buyerId === user.id ? c.sellerId : c.buyerId));
          return (
            <li key={c.id}>
              <Link href={`/chats/${c.id}`} className="card flex items-center gap-3 p-3" data-testid="chat-row">
                <Avatar name={other?.firstName ?? ""} photo={other?.photoUrl} />
                <span className="min-w-0 flex-1">
                  <strong className="block">{other?.firstName}</strong>
                  <span className="block truncate text-sm text-muted">{c.item?.name ?? t("About the sale")}</span>
                  <span className="block truncate text-sm">{c.messages[0] ? c.messages[0].body || t("Photo") : t("No messages yet. Say hello.")}</span>
                </span>
                {c.item?.images[0] && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={thumbUrl(c.item.images[0].url)} alt="" width={48} height={48} className="h-12 w-12 rounded-lg object-cover" />
                )}
                {c._count.messages > 0 && <span className="badge bg-coral-600 text-white" aria-label={t("{n} unread", { n: c._count.messages })}>{c._count.messages}</span>}
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
