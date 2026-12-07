import { z } from "zod";
import { cookies } from "next/headers";
import { db } from "../db";
import { route } from "../router";
import { checkPassword, createSession, destroySession, getSession, hashPassword, issueOtp, verifyOtp } from "../auth";
import { clearLimit, rateLimit } from "../ratelimit";
import { DEMO_MODE, SECURE_COOKIES } from "../env";
import { HttpError, bad, forbidden, notFound } from "../errors";
import { savePhoto, MAX_UPLOAD_BYTES } from "../storage";
import { normalizePhone } from "../../domain/format";
import { areaCentre } from "../../areas";
import { DEMO_ACCOUNTS } from "../../demo";

const phone = z.string().transform((v, ctx) => {
  const p = normalizePhone(v);
  if (!p) ctx.addIssue({ code: "custom", message: "Enter a Kenyan phone number, like 0712 345 678." });
  return p ?? "";
});
const password = z.string().min(8, "Use at least 8 characters.").max(100);
const name = z.string().trim().min(1, "Enter your name.").max(40);
const code = z.string().trim().regex(/^\d{6}$/, "Enter the 6 numbers from the SMS.");
const LOCALE_COOKIE = "hs_lang";
const TEXT_COOKIE = "hs_text";

async function setPref(key: string, value: string) {
  (await cookies()).set(key, value, { path: "/", maxAge: 31_536_000, sameSite: "lax", secure: SECURE_COOKIES });
}

async function startSession(userId: string) {
  await createSession(userId);
  const p = await db.profile.findUnique({ where: { userId } });
  if (p) {
    await setPref(LOCALE_COOKIE, p.locale);
    await setPref(TEXT_COOKIE, p.largeText ? "large" : "normal");
  }
}

export async function readImage(req: Request) {
  const length = Number(req.headers.get("content-length") ?? 0);
  if (length > MAX_UPLOAD_BYTES + 100_000) throw new HttpError(413, "That photo is too large. Choose one under 8 MB.");
  const file = (await req.formData().catch(() => null))?.get("file");
  if (!(file instanceof File)) throw bad("Choose a photo to upload.");
  return Buffer.from(await file.arrayBuffer());
}

export const accountRoutes = [
  route("POST", "auth/signup", "public", async ({ body, ip }) => {
    rateLimit(`otp:${body.phone}`, 5, 15 * 60_000);
    rateLimit(`signup:${ip}`, 20, 60 * 60_000);
    const existing = await db.user.findUnique({ where: { phone: body.phone } });
    if (existing?.phoneVerified) throw bad("That number already has an account. Sign in instead.", { phone: "Already registered." });
    const passwordHash = await hashPassword(body.password);
    const profile = { firstName: body.firstName, lastName: body.lastName };
    if (existing) await db.user.update({ where: { id: existing.id }, data: { passwordHash, profile: { update: profile } } });
    else await db.user.create({ data: { phone: body.phone, passwordHash, profile: { create: profile } } });
    await issueOtp(body.phone, "signup");
    return { phone: body.phone, demoCode: DEMO_MODE ? "123456" : undefined };
  }, { schema: z.object({ firstName: name, lastName: z.string().trim().max(40).default(""), phone, password }) }),

  route("POST", "auth/verify", "public", async ({ body, ip }) => {
    rateLimit(`verify:${ip}`, 30, 15 * 60_000);
    await verifyOtp(body.phone, "signup", body.code);
    const user = await db.user.update({ where: { phone: body.phone }, data: { phoneVerified: true } });
    await startSession(user.id);
  }, { schema: z.object({ phone, code }) }),

  route("POST", "auth/resend", "public", async ({ body }) => {
    rateLimit(`strict:resend:${body.phone}`, 3, 10 * 60_000);
    if (await db.user.findUnique({ where: { phone: body.phone } })) await issueOtp(body.phone, body.purpose);
  }, { schema: z.object({ phone, purpose: z.enum(["signup", "reset"]) }) }),

  route("POST", "auth/signin", "public", async ({ body, ip }) => {
    const id = body.id.trim().toLowerCase();
    const asPhone = normalizePhone(id);
    // Each account gets a strict allowance, so guessing one password is slow.
    const attempts = `strict:signin:${asPhone ?? id}:${ip}`;
    rateLimit(attempts, 8, 15 * 60_000);
    // A caller can fake its address, so each account also has a limit of its own.
    const forAccount = `strict:signin-account:${asPhone ?? id}`;
    rateLimit(forAccount, 40, 15 * 60_000);
    rateLimit(`signin-ip:${ip}`, 60, 15 * 60_000);
    const user = await db.user.findFirst({ where: asPhone ? { phone: asPhone } : { email: id } });
    if (!user || !(await checkPassword(body.password, user.passwordHash))) throw bad("That phone number or password is not right.");
    clearLimit(attempts);
    clearLimit(forAccount);
    if (user.status !== "active") throw new HttpError(403, "This account has been paused. Contact support for help.");
    if (!user.phoneVerified) {
      await issueOtp(user.phone, "signup");
      return { verify: user.phone };
    }
    await startSession(user.id);
    return { admin: user.role === "admin" };
  }, { schema: z.object({ id: z.string().min(3, "Enter your phone number.").max(80), password: z.string().min(1, "Enter your password.").max(100) }) }),

  route("POST", "auth/demo", "public", async ({ body }) => {
    if (!DEMO_MODE) throw notFound();
    const account = DEMO_ACCOUNTS.find((a) => a.key === body.key);
    const user = account && (await db.user.findUnique({ where: { phone: account.phone } }));
    // One-tap sign-in is for demo members only, never staff.
    if (!user || user.status !== "active" || user.role !== "member") throw notFound();
    await startSession(user.id);
    return { admin: false };
  }, { schema: z.object({ key: z.string() }) }),

  route("POST", "auth/signout", "public", async () => destroySession()),

  route("POST", "auth/forgot", "public", async ({ body }) => {
    rateLimit(`otp:${body.phone}`, 5, 15 * 60_000);
    // The reply is the same whether or not the number has an account.
    if (await db.user.findUnique({ where: { phone: body.phone } })) await issueOtp(body.phone, "reset");
  }, { schema: z.object({ phone }) }),

  route("POST", "auth/reset", "public", async ({ body, ip }) => {
    rateLimit(`verify:${ip}`, 30, 15 * 60_000);
    await verifyOtp(body.phone, "reset", body.code);
    const user = await db.user.update({ where: { phone: body.phone }, data: { passwordHash: await hashPassword(body.password), phoneVerified: true } });
    await db.session.deleteMany({ where: { userId: user.id } });
    if (user.status === "active") await startSession(user.id);
  }, { schema: z.object({ phone, code, password }) }),

  route("POST", "prefs", "public", async ({ body }) => {
    if (body.locale) await setPref(LOCALE_COOKIE, body.locale);
    if (body.largeText !== undefined) await setPref(TEXT_COOKIE, body.largeText ? "large" : "normal");
    const s = await getSession();
    if (s && !s.helping) await db.profile.update({ where: { userId: s.user.id }, data: { locale: body.locale, largeText: body.largeText } });
  }, { schema: z.object({ locale: z.enum(["en", "sw"]).optional(), largeText: z.boolean().optional() }) }),

  route("PATCH", "me", "member", async ({ user, body }) => {
    const { county, area, ...rest } = body;
    const centre = county && area ? areaCentre(county, area) : null;
    await db.profile.update({
      where: { userId: user.id },
      data: { ...rest, ...(centre ? { homeLat: centre.lat, homeLng: centre.lng, homeArea: area } : {}) },
    });
  }, {
    ownerOnly: true,
    schema: z.object({
      firstName: name.optional(), lastName: z.string().trim().max(40).optional(),
      notifyApp: z.boolean().optional(), notifySms: z.boolean().optional(), notifyPush: z.boolean().optional(),
      chatBySms: z.boolean().optional(), county: z.string().optional(), area: z.string().optional(),
    }),
  }),

  route("POST", "me/password", "member", async ({ user, body, session }) => {
    rateLimit(`strict:pw:${user.id}`, 8, 15 * 60_000);
    if (!(await checkPassword(body.current, user.passwordHash))) throw bad("Your current password is not right.", { current: "Not right." });
    await db.user.update({ where: { id: user.id }, data: { passwordHash: await hashPassword(body.next) } });
    await db.session.deleteMany({ where: { userId: user.id, id: { not: session!.id } } });
  }, { ownerOnly: true, schema: z.object({ current: z.string().min(1, "Enter your current password."), next: password }) }),

  route("POST", "me/photo", "member", async ({ req, user }) => {
    rateLimit(`upload:${user.id}`, 200, 60 * 60_000);
    const url = await savePhoto(await readImage(req), user.id);
    await db.profile.update({ where: { userId: user.id }, data: { photoUrl: url.replace(/\.jpg$/, "_t.jpg") } });
    return { url };
  }),

  route("POST", "uploads", "member", async ({ req, user }) => {
    rateLimit(`upload:${user.id}`, 200, 60 * 60_000);
    return { url: await savePhoto(await readImage(req), user.id) };
  }),

  route("POST", "push", "member", async ({ user, body }) => {
    await db.pushSubscription.upsert({
      where: { endpoint: body.endpoint },
      create: { userId: user.id, endpoint: body.endpoint, ...body.keys },
      update: { userId: user.id, ...body.keys },
    });
    await db.profile.update({ where: { userId: user.id }, data: { notifyPush: true } });
  }, { ownerOnly: true, schema: z.object({ endpoint: z.string().url().startsWith("https://"), keys: z.object({ p256dh: z.string(), auth: z.string() }) }) }),

  route("POST", "blocks", "member", async ({ user, body }) => {
    if (body.userId === user.id) throw forbidden();
    await db.block.upsert({
      where: { blockerId_blockedId: { blockerId: user.id, blockedId: body.userId } },
      create: { blockerId: user.id, blockedId: body.userId },
      update: {},
    });
  }, { schema: z.object({ userId: z.string() }) }),

  route("DELETE", "blocks/:userId", "member", async ({ user, params }) => {
    await db.block.deleteMany({ where: { blockerId: user.id, blockedId: params.userId } });
  }),

  route("POST", "reports", "member", async ({ user, body }) => {
    rateLimit(`report:${user.id}`, 10, 60 * 60_000);
    let againstId = body.againstId;
    if (body.itemId) {
      const item = await db.item.findUnique({ where: { id: body.itemId }, include: { sale: true } });
      if (!item) throw notFound();
      if (!againstId && item.sale.sellerId !== user.id) againstId = item.sale.sellerId;
    }
    await db.report.create({ data: { reporterId: user.id, againstId, itemId: body.itemId, type: body.type, details: body.details } });
  }, {
    schema: z.object({
      againstId: z.string().optional(), itemId: z.string().optional(),
      type: z.enum(["no_show", "not_as_described", "payment", "stolen", "other"]),
      details: z.string().trim().min(5, "Tell us a little about what happened.").max(1000),
    }),
  }),

  route("POST", "favorites", "member", async ({ user, body }) => {
    const target = body.itemId ? { itemId: body.itemId } : { saleId: body.saleId! };
    const exists = body.itemId
      ? await db.item.count({ where: { id: body.itemId } })
      : await db.movingSale.count({ where: { id: body.saleId } });
    if (!exists) throw notFound();
    const found = await db.favorite.findFirst({ where: { userId: user.id, ...target } });
    if (found) await db.favorite.delete({ where: { id: found.id } });
    else await db.favorite.create({ data: { userId: user.id, ...target } });
    return { saved: !found };
  }, { schema: z.object({ itemId: z.string().optional(), saleId: z.string().optional() }).refine((v) => !!v.itemId !== !!v.saleId, "Choose what to save.") }),
];
