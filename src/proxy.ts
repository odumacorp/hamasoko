import { NextResponse, type NextRequest } from "next/server";

const random = () => crypto.randomUUID().replace(/-/g, "");

/** Gives every browser a CSRF token and an anonymous id for first-party analytics. */
export function proxy(req: NextRequest) {
  const missing = ["hs_csrf", "hs_anon"].filter((n) => !req.cookies.get(n));
  if (!missing.length) return NextResponse.next();
  const values = missing.map((n) => [n, random()] as const);
  for (const [n, v] of values) req.cookies.set(n, v);
  const res = NextResponse.next({ request: { headers: req.headers } });
  const secure = (process.env.APP_URL || process.env.RENDER_EXTERNAL_URL)?.startsWith("https://") ?? false;
  for (const [n, v] of values)
    res.cookies.set(n, v, { path: "/", sameSite: "lax", secure, httpOnly: n === "hs_anon", maxAge: 31_536_000 });
  return res;
}

export const config = { matcher: ["/((?!_next/|uploads/|icons/|sw.js|manifest.webmanifest|favicon).*)"] };
