import { createHash, randomBytes, randomInt } from "node:crypto";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import bcrypt from "bcryptjs";
import type { Profile, User } from "@prisma/client";
import { db } from "./db";
import { DEMO_MODE, SECURE_COOKIES, secret } from "./env";
import { HttpError, bad } from "./errors";
import { sendSms } from "./sms";
import { APP_NAME } from "../config";

export const SESSION_COOKIE = "hs_session";
const SESSION_DAYS = 30;
export const DEMO_CODE = "123456";

export type CurrentUser = User & { profile: Profile | null };
export type AuthSession = {
  id: string;
  /** The person really signed in. */
  actor: CurrentUser;
  /** Who the pages act as. Differs from actor in assisted mode. */
  user: CurrentUser;
  helping: boolean;
};

const sha = (s: string) => createHash("sha256").update(s + secret("SESSION_SECRET")).digest("hex");

export const hashPassword = (p: string) => bcrypt.hash(p, 10);
export const checkPassword = (p: string, hash: string) => bcrypt.compare(p, hash);

export async function createSession(userId: string) {
  const token = randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 86_400_000);
  await db.session.create({ data: { tokenHash: sha(token), userId, expiresAt } });
  await db.user.update({ where: { id: userId }, data: { lastActiveAt: new Date() } });
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: SECURE_COOKIES,
    path: "/",
    expires: expiresAt,
  });
}

export async function destroySession() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) await db.session.deleteMany({ where: { tokenHash: sha(token) } });
  jar.delete(SESSION_COOKIE);
}

export const getSession = cache(async (): Promise<AuthSession | null> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const s = await db.session.findUnique({
    where: { tokenHash: sha(token) },
    include: { user: { include: { profile: true } }, actingAs: { include: { profile: true } } },
  });
  if (!s || s.expiresAt < new Date() || s.user.status !== "active") return null;
  if (Date.now() - s.user.lastActiveAt.getTime() > 10 * 60_000)
    await db.user.update({ where: { id: s.userId }, data: { lastActiveAt: new Date() } });
  const helping = !!s.actingAs && s.user.role === "admin" && s.actingAs.status === "active";
  return { id: s.id, actor: s.user, user: helping ? s.actingAs! : s.user, helping };
});

/** For pages: sends visitors to sign in and brings them back afterwards. */
export async function requireUser(returnTo: string): Promise<AuthSession> {
  const s = await getSession();
  if (!s) redirect(`/signin?next=${encodeURIComponent(returnTo)}`);
  return s;
}

export async function requireAdmin(returnTo = "/admin"): Promise<AuthSession> {
  const s = await requireUser(returnTo);
  if (s.actor.role !== "admin") redirect("/home");
  return s;
}

export async function issueOtp(phone: string, purpose: "signup" | "reset") {
  // The well-known demo code must never open a staff account.
  const staff = (await db.user.findUnique({ where: { phone }, select: { role: true } }))?.role === "admin";
  const code = DEMO_MODE && !staff ? DEMO_CODE : String(randomInt(100000, 1000000));
  await db.otp.deleteMany({ where: { phone, purpose } });
  await db.otp.create({ data: { phone, purpose, codeHash: sha(code), expiresAt: new Date(Date.now() + 10 * 60_000) } });
  await sendSms(phone, `Your ${APP_NAME} code is ${code}. It expires in 10 minutes.`);
}

export async function verifyOtp(phone: string, purpose: "signup" | "reset", code: string) {
  const otp = await db.otp.findFirst({ where: { phone, purpose }, orderBy: { createdAt: "desc" } });
  if (!otp || otp.expiresAt < new Date()) throw bad("That code has expired. Ask for a new one.");
  if (otp.attempts >= 5) throw new HttpError(429, "Too many tries. Ask for a new code.");
  if (otp.codeHash !== sha(code)) {
    await db.otp.update({ where: { id: otp.id }, data: { attempts: { increment: 1 } } });
    throw bad("That code is not right. Check the SMS and try again.", { code: "That code is not right." });
  }
  await db.otp.deleteMany({ where: { phone, purpose } });
}
