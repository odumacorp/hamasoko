import { db } from "./db";
import { now } from "./clock";
import { bad, forbidden, notFound } from "./errors";
import { publish } from "./bus";
import { sendSms } from "./sms";
import { notify } from "./notify";
import { record } from "./analytics";
import { ownsPhoto } from "./storage";
import { fill } from "../notification-text";

export const smsCode = (conversationId: string) => conversationId.slice(-4).toUpperCase();

export const isBlocked = async (a: string, b: string) =>
  (await db.block.count({ where: { OR: [{ blockerId: a, blockedId: b }, { blockerId: b, blockedId: a }] } })) > 0;

/** Buyers start chats about a sale or item; sellers can message people interested in theirs. */
export async function openConversation(userId: string, input: { saleId?: string; itemId?: string; buyerId?: string }) {
  const item = input.itemId ? await db.item.findUnique({ where: { id: input.itemId } }) : null;
  const saleId = item?.saleId ?? input.saleId;
  if (!saleId) throw notFound();
  const sale = await db.movingSale.findUnique({ where: { id: saleId }, include: { location: true } });
  if (!sale) throw notFound();
  let buyerId = userId;
  if (sale.sellerId === userId) {
    if (!input.buyerId || !item) throw bad("This is your own sale.");
    const interested = await db.interest.count({ where: { itemId: item.id, buyerId: input.buyerId } });
    if (!interested) throw forbidden();
    buyerId = input.buyerId;
  }
  if (await isBlocked(buyerId, sale.sellerId)) throw bad("You cannot message this person.");
  const existing = await db.conversation.findFirst({ where: { saleId, itemId: item?.id ?? null, buyerId, sellerId: sale.sellerId } });
  if (existing) return existing.id;
  const c = await db.conversation.create({ data: { saleId, itemId: item?.id, buyerId, sellerId: sale.sellerId, createdAt: now(), lastMessageAt: now() } });
  await record("chat_start", { userId, saleId, itemId: item?.id, area: sale.location.area });
  return c.id;
}

export async function sendMessage(
  conversationId: string,
  senderId: string,
  input: { body?: string; imageUrl?: string; channel?: "app" | "sms"; assistedById?: string },
) {
  const c = await db.conversation.findUnique({ where: { id: conversationId } });
  if (!c) throw notFound();
  if (senderId !== c.buyerId && senderId !== c.sellerId) throw forbidden();
  const otherId = senderId === c.buyerId ? c.sellerId : c.buyerId;
  if (await isBlocked(senderId, otherId)) throw bad("You cannot message this person.");
  const body = (input.body ?? "").trim().slice(0, 1000);
  if (!body && !input.imageUrl) throw bad("Write a message first.");
  if (input.imageUrl && !ownsPhoto(input.imageUrl, senderId)) throw bad("That photo could not be sent.");

  const message = await db.message.create({
    data: { conversationId, senderId, body, imageUrl: input.imageUrl, channel: input.channel ?? "app", assistedById: input.assistedById, createdAt: now() },
  });
  await db.conversation.update({ where: { id: conversationId }, data: { lastMessageAt: now() } });
  for (const id of [senderId, otherId]) publish(id, { type: "message", conversationId });

  const [sender, other] = await Promise.all([
    db.profile.findUnique({ where: { userId: senderId } }),
    db.user.findUnique({ where: { id: otherId }, include: { profile: true } }),
  ]);
  const text = body || "Photo";
  const href = `/chats/${conversationId}`;
  const pending = await db.notification.count({ where: { userId: otherId, type: "message", href, readAt: null } });
  if (!pending) await notify(otherId, "message", { name: sender?.firstName ?? "", text: text.slice(0, 80) }, href);
  if (other && (other.profile?.chatBySms || other.assisted))
    await sendSms(other.phone, fill("{name}: {text}\nReply to answer. #{code}", { name: sender?.firstName ?? "", text, code: smsCode(conversationId) }));
  return message;
}

/** Puts an SMS reply into the conversation it answers. */
export async function receiveSms(phone: string, text: string) {
  await db.smsLog.create({ data: { direction: "in", phone, body: text, status: "received", createdAt: now() } });
  const user = await db.user.findUnique({ where: { phone }, include: { profile: true } });
  if (!user || user.status !== "active") return false;
  if (/^\s*stop\s*$/i.test(text)) {
    await db.profile.update({ where: { userId: user.id }, data: { chatBySms: false, notifySms: false } });
    return true;
  }
  const code = text.match(/#([a-z0-9]{4})\b/i)?.[1]?.toLowerCase();
  const mine = await db.conversation.findMany({
    where: { OR: [{ buyerId: user.id }, { sellerId: user.id }] },
    orderBy: { lastMessageAt: "desc" },
  });
  const target = (code && mine.find((c) => c.id.endsWith(code))) || mine[0];
  if (!target) return false;
  await sendMessage(target.id, user.id, { body: text.replace(/#[a-z0-9]{4}\b/i, "").trim(), channel: "sms" });
  return true;
}

export async function markRead(conversationId: string, userId: string) {
  const c = await db.conversation.findUnique({ where: { id: conversationId } });
  if (!c || (userId !== c.buyerId && userId !== c.sellerId)) throw forbidden();
  const { count } = await db.message.updateMany({ where: { conversationId, senderId: { not: userId }, readAt: null }, data: { readAt: now() } });
  await db.notification.updateMany({ where: { userId, type: "message", href: `/chats/${conversationId}`, readAt: null }, data: { readAt: now() } });
  if (count) publish(userId === c.buyerId ? c.sellerId : c.buyerId, { type: "read", conversationId });
}

export async function unreadCounts(userId: string) {
  const [messages, notifications] = await Promise.all([
    db.message.count({ where: { readAt: null, senderId: { not: userId }, conversation: { OR: [{ buyerId: userId }, { sellerId: userId }] } } }),
    db.notification.count({ where: { userId, readAt: null } }),
  ]);
  return { messages, notifications };
}
