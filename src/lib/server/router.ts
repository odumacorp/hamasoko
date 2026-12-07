import { NextResponse } from "next/server";
import { cookies, headers } from "next/headers";
import { ZodError, type ZodTypeAny, type z } from "zod";
import { getSession, type AuthSession, type CurrentUser } from "./auth";
import { HttpError } from "./errors";
import { audit } from "./audit";

export const CSRF_COOKIE = "hs_csrf";
export const ANON_COOKIE = "hs_anon";

/** public: anyone. member: signed in. admin: Oduma staff. hook: other servers, checked by secret. */
export type Access = "public" | "member" | "admin" | "hook";
export type Method = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export type Ctx<B> = {
  req: Request;
  url: URL;
  params: Record<string, string>;
  body: B;
  session: AuthSession | null;
  /** Who the action is for (the helped person in assisted mode). */
  user: CurrentUser;
  /** The admin helping, if any. */
  agentId: string | undefined;
  anonId: string | undefined;
  ip: string;
};

export type Route = {
  method: Method;
  path: string;
  access: Access;
  /** Blocked while an agent is acting for someone. */
  ownerOnly?: boolean;
  schema?: ZodTypeAny;
  run: (ctx: Ctx<any>) => unknown;
};

export function route<S extends ZodTypeAny>(
  method: Method,
  path: string,
  access: Access,
  run: (ctx: Ctx<z.infer<S>>) => unknown,
  opts: { schema?: S; ownerOnly?: boolean } = {},
): Route {
  return { method, path, access, run, ...opts };
}

export function matchRoute(routes: Route[], method: string, segments: string[]) {
  for (const r of routes) {
    if (r.method !== method) continue;
    const parts = r.path.split("/");
    if (parts.length !== segments.length) continue;
    const params: Record<string, string> = {};
    if (parts.every((p, i) => (p.startsWith(":") ? ((params[p.slice(1)] = segments[i]), true) : p === segments[i])))
      return { route: r, params };
  }
  return null;
}

const json = (data: unknown, status = 200) => NextResponse.json(data, { status });

async function checkCsrf(req: Request) {
  const h = await headers();
  const origin = h.get("origin");
  const host = h.get("x-forwarded-host") ?? h.get("host");
  if (origin && new URL(origin).host !== host) throw new HttpError(403, "This request came from another site.");
  const cookie = (await cookies()).get(CSRF_COOKIE)?.value;
  if (!cookie || req.headers.get("x-csrf-token") !== cookie)
    throw new HttpError(403, "Your page is out of date. Please refresh and try again.");
}

export async function handle(routes: Route[], req: Request, segments: string[]) {
  const found = matchRoute(routes, req.method, segments);
  if (!found) return json({ error: "We could not find that." }, 404);
  const { route: r, params } = found;
  try {
    if (r.method !== "GET" && r.access !== "hook") await checkCsrf(req);
    const session = r.access === "hook" ? null : await getSession();
    if (r.access === "member" || r.access === "admin") {
      if (!session) throw new HttpError(401, "Please sign in first.");
      if (r.access === "admin" && session.actor.role !== "admin") throw new HttpError(403, "This is for Oduma staff only.");
      if (r.ownerOnly && session.helping) throw new HttpError(403, "Stop helping first. Only the account owner can do this.");
    }

    let body: unknown;
    if (r.schema) {
      const raw = await req.json().catch(() => ({}));
      body = r.schema.parse(raw);
    }

    const jar = await cookies();
    const result = await r.run({
      req,
      url: new URL(req.url),
      params,
      body,
      session,
      user: (r.access === "admin" ? session?.actor : session?.user)!,
      agentId: session?.helping ? session.actor.id : undefined,
      anonId: jar.get(ANON_COOKIE)?.value,
      ip: req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local",
    });

    // Every change made on someone's behalf is written to the audit log.
    const quiet = /(typing|read|events)$/.test(r.path);
    if (session?.helping && r.access === "member" && r.method !== "GET" && !quiet) {
      await audit(session.actor, `Helped: ${r.method} ${r.path}`, {
        targetId: params.id ?? "",
        onBehalfOf: session.user.id,
        detail: body ? JSON.stringify(body).slice(0, 500) : "",
      });
    }
    return result instanceof Response ? result : json(result ?? { ok: true });
  } catch (err) {
    if (err instanceof HttpError) return json({ error: err.message, fields: err.fields }, err.status);
    if (err instanceof ZodError) {
      const fields = Object.fromEntries(err.issues.map((i) => [i.path.join("."), i.message]));
      return json({ error: "Please check the highlighted fields.", fields }, 400);
    }
    console.error(`API ${req.method} /${segments.join("/")} failed`, err);
    return json({ error: "Something went wrong on our side. Please try again." }, 500);
  }
}
