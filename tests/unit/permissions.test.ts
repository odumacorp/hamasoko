import { describe, expect, it } from "vitest";
import { can, canActAs, canManageSale, canSeeContact, canViewConversation } from "@/lib/domain/permissions";
import { normalizePhone } from "@/lib/domain/format";
import { matchRoute } from "@/lib/server/router";
import { routes } from "@/lib/server/routes";

const member = { id: "m", role: "member", status: "active" };
const admin = { id: "a", role: "admin", status: "active" };
const banned = { id: "b", role: "member", status: "banned" };

describe("permissions", () => {
  it("lets visitors only browse", () => {
    expect(can(null, "browse")).toBe(true);
    for (const action of ["sell", "interest", "chat", "admin"] as const) expect(can(null, action)).toBe(false);
  });
  it("limits admin powers to active admins", () => {
    expect(can(member, "admin")).toBe(false);
    expect(can(admin, "admin")).toBe(true);
    expect(can({ ...admin, status: "suspended" }, "admin")).toBe(false);
    expect(can(banned, "sell")).toBe(false);
  });
  it("keeps sales and chats to their owners", () => {
    expect(canManageSale(member, { sellerId: "m" })).toBe(true);
    expect(canManageSale(member, { sellerId: "x" })).toBe(false);
    expect(canViewConversation(member, { buyerId: "x", sellerId: "y" })).toBe(false);
  });
  it("allows helping members only", () => {
    expect(canActAs(admin, member)).toBe(true);
    expect(canActAs(member, banned)).toBe(false);
    expect(canActAs(admin, { ...admin, id: "a2" })).toBe(false);
    expect(canActAs(admin, banned)).toBe(false);
  });
  it("reveals contact only to the seller and the chosen buyer", () => {
    const active = { buyerId: "chosen", status: "active" };
    expect(canSeeContact("seller", "seller", active)).toBe(true);
    expect(canSeeContact("chosen", "seller", active)).toBe(true);
    expect(canSeeContact("waiting", "seller", active)).toBe(false);
    expect(canSeeContact(null, "seller", active)).toBe(false);
    expect(canSeeContact("chosen", "seller", null)).toBe(false);
    expect(canSeeContact("chosen", "seller", { ...active, status: "cancelled" })).toBe(false);
    expect(canSeeContact("seller", "seller", { ...active, status: "expired" })).toBe(false);
  });
});

describe("API access table", () => {
  it("requires the admin role on every admin address", () => {
    const adminRoutes = routes.filter((r) => r.path.startsWith("admin/"));
    expect(adminRoutes.length).toBeGreaterThan(15);
    expect(adminRoutes.filter((r) => r.access !== "admin")).toEqual([]);
  });
  it("keeps the public and server-to-server lists short and deliberate", () => {
    const list = (access: string) => routes.filter((r) => r.access === access).map((r) => r.path).sort();
    expect(list("public")).toEqual(["auth/demo", "auth/forgot", "auth/reset", "auth/resend", "auth/signin", "auth/signout", "auth/signup", "auth/verify", "events", "prefs", "search", "unread"].sort());
    expect(list("hook")).toEqual(["cron", "mpesa/callback/:secret", "sms/inbound", "test/clock"]);
  });
  it("matches paths with parameters and nothing else", () => {
    expect(matchRoute(routes, "POST", ["items", "abc", "interest"])?.params).toEqual({ id: "abc" });
    expect(matchRoute(routes, "GET", ["items", "abc", "interest"])).toBeNull();
    expect(matchRoute(routes, "POST", ["nope"])).toBeNull();
  });
});

describe("phone numbers", () => {
  it.each(["0712345678", "+254712345678", "254712345678", "0712 345 678", "712345678"])("reads %s", (input) => {
    expect(normalizePhone(input)).toBe("+254712345678");
  });
  it("rejects other shapes", () => {
    expect(normalizePhone("12345")).toBeNull();
    expect(normalizePhone("0212345678")).toBeNull();
  });
});
