import { z } from "zod";
import { randomBytes } from "node:crypto";
import { db } from "../db";
import { route } from "../router";
import { hashPassword } from "../auth";
import { bad, forbidden, notFound } from "../errors";
import { audit, fullName } from "../audit";
import { notify } from "../notify";
import { publishApproved, syncBundle } from "../sales";
import { receiveSms } from "../chat";
import { saveSettings } from "../settings";
import { exportCsv } from "../export";
import { canActAs } from "../../domain/permissions";
import { normalizePhone } from "../../domain/format";
import { now } from "../clock";

const id = z.string().min(1);
const text = (max: number) => z.string().trim().min(1, "This is needed.").max(max);

async function target(userId: string) {
  const u = await db.user.findUnique({ where: { id: userId }, include: { profile: true } });
  if (!u) throw notFound();
  return u;
}

export const adminRoutes = [
  route("POST", "admin/users", "admin", async ({ user, body }) => {
    const phone = normalizePhone(body.phone);
    if (!phone) throw bad("Enter a Kenyan phone number.", { phone: "Check the number." });
    if (await db.user.findUnique({ where: { phone } })) throw bad("That number already has an account.", { phone: "Already used." });
    const password = body.password || randomBytes(6).toString("base64url");
    const created = await db.user.create({
      data: {
        phone, passwordHash: await hashPassword(password), role: body.role, assisted: body.assisted,
        phoneVerified: true, approvalStatus: "approved", verified: body.verified,
        profile: { create: { firstName: body.firstName, lastName: body.lastName, notifySms: body.assisted, chatBySms: body.assisted } },
      },
    });
    await audit(user, "Added user", { targetType: "user", targetId: created.id });
    return { id: created.id, password };
  }, {
    schema: z.object({
      firstName: text(40), lastName: z.string().trim().max(40).default(""), phone: z.string(),
      password: z.string().min(8, "Use at least 8 characters.").max(100).optional().or(z.literal("").transform(() => undefined)),
      role: z.enum(["member", "admin"]).default("member"), assisted: z.boolean().default(false), verified: z.boolean().default(false),
    }),
  }),

  route("PATCH", "admin/users/:id", "admin", async ({ user, params, body }) => {
    const t = await target(params.id);
    if (t.id === user.id) throw bad("You cannot change your own account here.");
    const data = {
      verify: { verified: true, approvalStatus: "approved" },
      unverify: { verified: false },
      suspend: { status: "suspended" },
      ban: { status: "banned" },
      restore: { status: "active" },
      make_admin: { role: "admin" },
      make_member: { role: "member" },
    }[body.action];
    await db.user.update({ where: { id: t.id }, data });
    if (body.action === "suspend" || body.action === "ban") await db.session.deleteMany({ where: { userId: t.id } });
    if (body.action === "verify") await notify(t.id, "account_approved", {}, "/me");
    await audit(user, `User: ${body.action}`, { targetType: "user", targetId: t.id, detail: fullName(t) });
  }, { schema: z.object({ action: z.enum(["verify", "unverify", "suspend", "ban", "restore", "make_admin", "make_member"]) }) }),

  route("POST", "admin/users/:id/password", "admin", async ({ user, params }) => {
    const t = await target(params.id);
    const password = randomBytes(6).toString("base64url");
    await db.user.update({ where: { id: t.id }, data: { passwordHash: await hashPassword(password) } });
    await db.session.deleteMany({ where: { userId: t.id } });
    await audit(user, "Reset password", { targetType: "user", targetId: t.id });
    return { password };
  }),

  route("POST", "admin/act/:id", "admin", async ({ user, params, session }) => {
    const t = await target(params.id);
    if (!canActAs(user, t)) throw forbidden();
    await db.session.update({ where: { id: session!.id }, data: { actingAsId: t.id } });
    await audit(user, "Started helping", { targetType: "user", targetId: t.id, onBehalfOf: t.id, detail: fullName(t) });
  }),
  route("POST", "admin/act-stop", "admin", async ({ user, session }) => {
    await db.session.update({ where: { id: session!.id }, data: { actingAsId: null } });
    if (session!.helping)
      await audit(user, "Stopped helping", { targetType: "user", targetId: session!.user.id, onBehalfOf: session!.user.id });
  }),

  route("POST", "admin/moderate", "admin", async ({ user, body }) => {
    if (body.action !== "approve" && !body.reason) throw bad("Give a reason so the person knows what to fix.", { reason: "Write a reason." });
    for (const itemId of body.itemIds) {
      const item = await db.item.findUnique({ where: { id: itemId }, include: { sale: true } });
      if (!item || item.status !== "pending") continue;
      if (body.action === "approve") await publishApproved(itemId);
      else {
        const rejected = body.action === "reject";
        await db.item.update({ where: { id: itemId }, data: { status: rejected ? "removed" : "draft", moderationNote: body.reason } });
        await syncBundle(item.saleId);
        await notify(item.sale.sellerId, rejected ? "item_rejected" : "item_changes", { item: item.name, reason: body.reason }, rejected ? "/my-sale" : `/sell/items/${itemId}`);
      }
      await audit(user, `Item: ${body.action}`, { targetType: "item", targetId: itemId, detail: body.reason });
    }
    for (const userId of body.userIds) {
      const approve = body.action === "approve";
      if (body.action === "changes") continue;
      await db.user.update({
        where: { id: userId },
        data: approve ? { approvalStatus: "approved", verified: true } : { approvalStatus: "rejected", status: "suspended" },
      });
      if (approve) await notify(userId, "account_approved", {}, "/me");
      else await db.session.deleteMany({ where: { userId } });
      await audit(user, `New user: ${body.action}`, { targetType: "user", targetId: userId, detail: body.reason });
    }
  }, {
    schema: z.object({
      action: z.enum(["approve", "reject", "changes"]), reason: z.string().trim().max(200).default(""),
      itemIds: z.array(id).max(200).default([]), userIds: z.array(id).max(200).default([]),
    }),
  }),

  route("PATCH", "admin/reports/:id", "admin", async ({ user, params, body }) => {
    const report = await db.report.findUnique({ where: { id: params.id } });
    if (!report) throw notFound();
    const closed = body.status === "resolved" || body.status === "dismissed";
    if (closed && !body.resolution) throw bad("Write how this was resolved.", { resolution: "Write the outcome." });
    await db.report.update({ where: { id: params.id }, data: { status: body.status, resolution: body.resolution, resolvedAt: closed ? now() : null } });
    if (closed) await notify(report.reporterId, "report_update", { text: body.resolution }, "/me");
    await audit(user, `Report: ${body.status}`, { targetType: "report", targetId: params.id, detail: body.resolution });
  }, { schema: z.object({ status: z.enum(["open", "in_review", "resolved", "dismissed"]), resolution: z.string().trim().max(500).default("") }) }),

  route("POST", "admin/reports/:id/notes", "admin", async ({ user, params, body }) => {
    const report = await db.report.findUnique({ where: { id: params.id } });
    if (!report) throw notFound();
    await db.reportNote.create({ data: { reportId: params.id, authorId: user.id, body: body.body, audience: body.audience, createdAt: now() } });
    const to = [
      ...(body.audience === "reporter" || body.audience === "both" ? [report.reporterId] : []),
      ...((body.audience === "against" || body.audience === "both") && report.againstId ? [report.againstId] : []),
    ];
    for (const userId of to) await notify(userId, "report_update", { text: body.body }, "/notifications");
    await audit(user, body.audience === "internal" ? "Report note" : "Report message", { targetType: "report", targetId: params.id });
  }, { schema: z.object({ body: text(500), audience: z.enum(["internal", "reporter", "against", "both"]) }) }),

  route("POST", "admin/categories", "admin", async ({ user, body }) => {
    const slug = body.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
    if (!body.id && (await db.category.findUnique({ where: { slug } }))) throw bad("That category already exists.", { name: "Already used." });
    const data = { name: body.name, nameSw: body.nameSw, icon: body.icon, tint: body.tint, active: body.active };
    if (body.id) await db.category.update({ where: { id: body.id }, data });
    else await db.category.create({ data: { ...data, slug, sort: (await db.category.count()) + 1 } });
    await audit(user, "Saved category", { targetType: "category", detail: body.name });
  }, {
    schema: z.object({
      id: z.string().optional(), name: text(40), nameSw: text(40), icon: text(30),
      tint: z.string().regex(/^#[0-9a-fA-F]{6}$/), active: z.boolean().default(true),
    }),
  }),

  route("POST", "admin/synonyms", "admin", async ({ user, body }) => {
    const term = body.term.toLowerCase();
    await db.synonym.upsert({ where: { term }, create: { term, means: body.means.toLowerCase() }, update: { means: body.means.toLowerCase() } });
    await audit(user, "Saved search word", { targetType: "synonym", detail: `${term} = ${body.means}` });
  }, { schema: z.object({ term: text(30), means: text(30) }) }),
  route("DELETE", "admin/synonyms/:id", "admin", async ({ user, params }) => {
    await db.synonym.deleteMany({ where: { id: params.id } });
    await audit(user, "Removed search word", { targetType: "synonym", targetId: params.id });
  }),

  route("POST", "admin/prohibited", "admin", async ({ user, body }) => {
    await db.prohibitedItem.upsert({ where: { label: body.label }, create: body, update: { keywords: body.keywords } });
    await audit(user, "Saved prohibited item", { targetType: "prohibited", detail: body.label });
  }, { schema: z.object({ label: text(60), keywords: text(300) }) }),
  route("DELETE", "admin/prohibited/:id", "admin", async ({ user, params }) => {
    await db.prohibitedItem.deleteMany({ where: { id: params.id } });
    await audit(user, "Removed prohibited item", { targetType: "prohibited", targetId: params.id });
  }),

  route("POST", "admin/broadcast", "admin", async ({ user, body }) => {
    const where = {
      status: "active",
      ...(body.county
        ? {
            OR: [
              { sales: { some: { location: { county: body.county, ...(body.area ? { area: body.area } : {}) } } } },
              { lookingFor: { some: { county: body.county, ...(body.area ? { area: body.area } : {}) } } },
              ...(body.area ? [{ profile: { homeArea: body.area } }] : []),
            ],
          }
        : {}),
    };
    const users = await db.user.findMany({ where, select: { id: true } });
    for (const u of users) await notify(u.id, "announcement", { title: body.title, text: body.message });
    await audit(user, "Broadcast", { detail: `${body.title} (${users.length} people, ${body.area || body.county || "everyone"})` });
    return { sent: users.length };
  }, { schema: z.object({ title: text(60), message: text(300), county: z.string().default(""), area: z.string().default("") }) }),

  route("PUT", "admin/settings", "admin", async ({ user, body }) => {
    await saveSettings(body);
    await audit(user, "Changed settings", { detail: JSON.stringify(body) });
  }, {
    schema: z.object({
      reservationHours: z.coerce.number().int().min(1).max(168), imageLimit: z.coerce.number().int().min(1).max(10),
      autoApproveVerified: z.boolean(), hideEndedSales: z.boolean(),
    }),
  }),

  route("POST", "admin/sms/simulate", "admin", async ({ user, body }) => {
    const phone = normalizePhone(body.phone);
    if (!phone) throw bad("Enter a Kenyan phone number.", { phone: "Check the number." });
    const delivered = await receiveSms(phone, body.text);
    await audit(user, "Simulated incoming SMS", { detail: phone });
    return { delivered };
  }, { schema: z.object({ phone: z.string(), text: text(300) }) }),

  route("GET", "admin/export/:table", "admin", async ({ user, params }) => {
    const csv = await exportCsv(params.table);
    await audit(user, "Exported CSV", { targetType: params.table });
    return new Response(csv, {
      headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="hamasoko-${params.table}.csv"` },
    });
  }),
];
