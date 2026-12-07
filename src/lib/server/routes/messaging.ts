import { z } from "zod";
import { db } from "../db";
import { route } from "../router";
import { forbidden, notFound } from "../errors";
import { rateLimit } from "../ratelimit";
import * as chat from "../chat";
import { publish, subscribe } from "../bus";
import { record } from "../analytics";
import { secret, E2E_TEST } from "../env";
import { runMaintenance, maintainSoon } from "../maintenance";
import { setClockOffset, now } from "../clock";
import { normalizePhone } from "../../domain/format";

async function member(conversationId: string, userId: string) {
  const c = await db.conversation.findUnique({ where: { id: conversationId } });
  if (!c) throw notFound();
  if (c.buyerId !== userId && c.sellerId !== userId) throw forbidden();
  return c;
}

function stream(userId: string, signal: AbortSignal) {
  const encoder = new TextEncoder();
  let stop = () => {};
  const body = new ReadableStream({
    start(controller) {
      const write = (text: string) => {
        try {
          controller.enqueue(encoder.encode(text));
        } catch {
          stop();
        }
      };
      write("retry: 5000\n\n");
      const off = subscribe(userId, (e) => write(`data: ${JSON.stringify(e)}\n\n`));
      const ping = setInterval(() => write(": ping\n\n"), 25_000);
      stop = () => {
        off();
        clearInterval(ping);
      };
      signal.addEventListener("abort", () => {
        stop();
        try { controller.close(); } catch {}
      });
    },
    cancel: () => stop(),
  });
  return new Response(body, {
    headers: { "Content-Type": "text/event-stream", "Cache-Control": "no-cache, no-transform", "X-Accel-Buffering": "no" },
  });
}

export const messagingRoutes = [
  route("POST", "conversations", "member", async ({ user, body }) => ({ id: await chat.openConversation(user.id, body) }), {
    schema: z.object({ saleId: z.string().optional(), itemId: z.string().optional(), buyerId: z.string().optional() }),
  }),

  route("GET", "conversations/:id/messages", "member", async ({ user, params }) => {
    const c = await member(params.id, user.id);
    const rows = await db.message.findMany({ where: { conversationId: c.id }, orderBy: { createdAt: "desc" }, take: 200 });
    return {
      messages: rows.reverse().map((m) => ({
        id: m.id, mine: m.senderId === user.id, body: m.body, imageUrl: m.imageUrl, channel: m.channel,
        assisted: !!m.assistedById, read: !!m.readAt, createdAt: m.createdAt.toISOString(),
      })),
    };
  }),

  route("POST", "conversations/:id/messages", "member", async ({ user, params, body, agentId }) => {
    rateLimit(`message:${user.id}`, 120, 10 * 60_000);
    await chat.sendMessage(params.id, user.id, { ...body, assistedById: agentId });
  }, { schema: z.object({ body: z.string().max(1000).optional(), imageUrl: z.string().max(300).optional() }) }),

  route("POST", "conversations/:id/typing", "member", async ({ user, params }) => {
    const c = await member(params.id, user.id);
    publish(c.buyerId === user.id ? c.sellerId : c.buyerId, { type: "typing", conversationId: c.id });
  }),
  route("POST", "conversations/:id/read", "member", async ({ user, params }) => chat.markRead(params.id, user.id)),

  route("GET", "unread", "public", async ({ session }) => {
    await maintainSoon();
    return session ? chat.unreadCounts(session.user.id) : { messages: 0, notifications: 0 };
  }),
  route("GET", "stream", "member", ({ user, req }) => stream(user.id, req.signal)),

  route("POST", "notifications/read", "member", async ({ user, body }) => {
    await db.notification.updateMany({ where: { userId: user.id, readAt: null, ...(body.id ? { id: body.id } : {}) }, data: { readAt: now() } });
  }, { schema: z.object({ id: z.string().optional() }) }),

  route("POST", "events", "public", async ({ body, session, anonId, ip }) => {
    rateLimit(`events:${ip}`, 600, 60_000);
    let area: string | undefined;
    if (body.itemId || body.saleId) {
      const sale = await db.movingSale.findFirst({
        where: body.itemId ? { items: { some: { id: body.itemId } } } : { id: body.saleId },
        include: { location: true },
      });
      area = sale?.location.area;
    }
    if (body.type === "item_view" && body.itemId)
      await db.item.updateMany({
        where: { id: body.itemId, ...(session ? { sale: { sellerId: { not: session.user.id } } } : {}) },
        data: { views: { increment: 1 } },
      });
    // An agent browsing for someone is not that person's activity.
    if (!session?.helping) await record(body.type, { ...body, area: area ?? body.area, userId: session?.user.id, anonId });
  }, {
    schema: z.object({
      type: z.enum(["page_view", "card_click", "item_view", "search", "map_use", "share"]),
      itemId: z.string().max(40).optional(), saleId: z.string().max(40).optional(),
      term: z.string().max(80).optional(), path: z.string().max(200).optional(), area: z.string().max(60).optional(),
    }),
  }),

  // Africa's Talking posts incoming messages here as a form.
  route("POST", "sms/inbound", "hook", async ({ req, url }) => {
    if (url.searchParams.get("token") !== secret("SMS_INBOUND_TOKEN")) throw forbidden();
    const form = await req.formData();
    const from = normalizePhone(String(form.get("from") ?? ""));
    if (from) await chat.receiveSms(from, String(form.get("text") ?? "").slice(0, 1000));
  }),

  route("POST", "mpesa/callback/:secret", "hook", async ({ req, params }) => {
    if (params.secret !== secret("CRON_SECRET")) throw forbidden();
    const data = (await req.json()) as {
      Body?: { stkCallback?: { CheckoutRequestID: string; ResultCode: number; CallbackMetadata?: { Item: { Name: string; Value?: string }[] } } };
    };
    const cb = data.Body?.stkCallback;
    if (!cb) return;
    const receipt = cb.CallbackMetadata?.Item.find((i) => i.Name === "MpesaReceiptNumber")?.Value;
    await db.payment.updateMany({
      where: { checkoutId: cb.CheckoutRequestID, status: "pending" },
      data: cb.ResultCode === 0 ? { status: "paid", mpesaCode: String(receipt ?? "") } : { status: "failed" },
    });
  }),

  route("POST", "cron", "hook", async ({ req }) => {
    if (req.headers.get("authorization") !== `Bearer ${secret("CRON_SECRET")}`) throw forbidden();
    await runMaintenance();
  }),

  route("POST", "test/clock", "hook", async ({ req }) => {
    if (!E2E_TEST) throw notFound();
    const { days = 0, hours = 0 } = (await req.json()) as { days?: number; hours?: number };
    setClockOffset((days * 24 + hours) * 3_600_000);
    await runMaintenance();
    return { now: now().toISOString() };
  }),
];
