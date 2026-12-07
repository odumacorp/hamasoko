import { z } from "zod";
import { db } from "../db";
import { route } from "../router";
import { bad, forbidden, notFound } from "../errors";
import { rateLimit } from "../ratelimit";
import * as sales from "../sales";
import * as res from "../reservations";
import { nudge, wantedFor } from "../matching";
import { listItems, listSales, listWanted } from "../queries";
import { areaCentre } from "../../areas";
import { CONDITIONS, MAX_IMAGES, PICKUP_SLOTS, PRICE_TYPES } from "../../config";
import { normalizePhone } from "../../domain/format";

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a date.");
const slots = z.array(z.enum(Object.keys(PICKUP_SLOTS) as [string, ...string[]])).max(4);
const kes = z.coerce.number().int().min(0).max(10_000_000);
// Kenya's bounding box, so a pin cannot be placed on another continent.
const lat = z.number().min(-5).max(5.5);
const lng = z.number().min(33.5).max(42.5);

const saleSchema = z.object({
  county: z.string(), area: z.string().min(1, "Choose your area."), landmark: z.string().trim().max(80).default(""),
  lat, lng, moveOutDate: day, lastPickupDate: day, pickupTimes: slots.default([]),
  note: z.string().trim().max(200).default(""), autoDrop: z.boolean().default(false),
});

const itemSchema = z.object({
  name: z.string().trim().min(2, "Give the item a name.").max(70),
  categoryId: z.string().min(1, "Choose a category."),
  condition: z.enum(CONDITIONS).default("good"),
  priceType: z.enum(PRICE_TYPES).default("fixed"),
  priceKes: kes.default(0),
  size: z.string().trim().max(60).default(""),
  brand: z.string().trim().max(40).default(""),
  age: z.string().trim().max(40).default(""),
  quantity: z.coerce.number().int().min(1).max(20).default(1),
  sellAsSet: z.boolean().default(true),
  images: z.array(z.object({ url: z.string().max(300), isCover: z.boolean() })).min(1, "Add a photo.").max(MAX_IMAGES),
  draft: z.boolean().default(false),
  clientKey: z.string().max(64).optional(),
});

const num = (v: string | null) => (v != null && v !== "" && Number.isFinite(Number(v)) ? Number(v) : undefined);

export const marketRoutes = [
  route("GET", "search", "public", async ({ url }) => {
    const q = url.searchParams;
    const at = num(q.get("lat"));
    const on = num(q.get("lng"));
    const center = at != null && on != null ? { lat: at, lng: on } : undefined;
    const km = num(q.get("km"));
    const items = await listItems({
      center, km, q: q.get("q") ?? undefined, category: q.get("category") ?? undefined,
      condition: q.get("condition") ?? undefined, min: num(q.get("min")), max: num(q.get("max")),
      free: q.get("free") === "1", offers: q.get("offers") === "1", endingSoon: q.get("ending") === "1",
      sort: (q.get("sort") as "nearest") ?? "nearest", limit: 300,
    });
    const filtered = ["q", "category", "condition", "min", "max", "free", "offers"].some((k) => q.get(k));
    let salesList = await listSales({ center, km, endingSoon: q.get("ending") === "1" });
    if (filtered) salesList = salesList.filter((s) => items.some((i) => i.saleId === s.id));
    const wanted = await listWanted({ center, km, q: q.get("q") ?? undefined, category: q.get("category") ?? undefined });
    return { items, sales: salesList, wanted };
  }),

  route("POST", "sales", "member", async ({ user, body, agentId }) => {
    rateLimit(`sale:${user.id}`, 20, 60 * 60_000);
    const sale = await sales.createSale(user.id, body, agentId);
    return { id: sale.id };
  }, { schema: saleSchema }),

  route("PATCH", "sales/:id", "member", async ({ user, params, body }) => sales.updateSale(params.id, user.id, body), {
    schema: z.object({
      moveOutDate: day.optional(), lastPickupDate: day.optional(), pickupTimes: slots.optional(),
      note: z.string().trim().max(200).optional(), autoDrop: z.boolean().optional(), ownerConfirmed: z.boolean().optional(),
      bundleEnabled: z.boolean().optional(), bundlePriceKes: kes.nullable().optional(),
    }),
  }),
  route("POST", "sales/:id/free", "member", async ({ user, params }) => sales.makeRemainingFree(params.id, user.id)),
  route("POST", "sales/:id/close", "member", async ({ user, params }) => sales.closeSale(params.id, user.id)),

  route("POST", "sales/:id/items", "member", async ({ user, params, body, agentId }) => {
    rateLimit(`item:${user.id}`, 80, 60 * 60_000);
    const sale = await sales.ownSale(params.id, user.id);
    const ids = await sales.createItem(sale, body, agentId);
    const item = await db.item.findUniqueOrThrow({ where: { id: ids[0] } });
    return { ids, status: item.status };
  }, { schema: itemSchema }),

  route("PUT", "items/:id", "member", async ({ user, params, body }) => sales.updateItem(params.id, user.id, body), { schema: itemSchema }),
  route("DELETE", "items/:id", "member", async ({ user, params }) => sales.removeItem(params.id, user.id)),
  route("POST", "items/:id/price", "member", async ({ user, params, body }) => ({ priceKes: await sales.dropPrice(params.id, user.id, body.percent) }), {
    schema: z.object({ percent: z.union([z.literal(10), z.literal(20)]) }),
  }),
  route("POST", "items/:id/submit", "member", async ({ user, params }) => sales.submitDraft(params.id, user.id)),

  route("GET", "items/:id/wanted", "member", async ({ user, params }) => {
    await sales.ownItem(params.id, user.id);
    const nudged = new Set((await db.match.findMany({ where: { itemId: params.id, nudgedAt: { not: null } } })).map((m) => m.lookingForId));
    return {
      posts: (await wantedFor(params.id)).sort((a, b) => a.km - b.km).map(({ post, km }) => ({
        id: post.id, name: post.user.profile?.firstName ?? "", title: post.title,
        maxPriceKes: post.maxPriceKes, area: post.area, km, nudged: nudged.has(post.id),
      })),
    };
  }),
  route("POST", "items/:id/nudge", "member", async ({ user, params, body }) => {
    rateLimit(`nudge:${user.id}`, 60, 60 * 60_000);
    await sales.ownItem(params.id, user.id);
    await nudge(params.id, body.lookingForId);
  }, { schema: z.object({ lookingForId: z.string() }) }),

  route("POST", "items/:id/interest", "member", async ({ user, params, body }) => {
    rateLimit(`interest:${user.id}`, 60, 60 * 60_000);
    await res.showInterest(user, params.id, body);
  }, {
    schema: z.object({
      offerKes: kes.nullable().default(null), pickupTime: z.string().trim().max(60).default(""),
      message: z.string().trim().max(300).default(""),
    }),
  }),
  route("DELETE", "items/:id/interest", "member", async ({ user, params }) => res.withdraw(user, params.id)),
  route("POST", "items/:id/choose", "member", async ({ user, params, body }) => res.choose(user.id, params.id, body.interestId, body.hours), {
    schema: z.object({ interestId: z.string(), hours: z.coerce.number().int().min(1).max(168).optional() }),
  }),
  route("POST", "items/:id/next", "member", async ({ user, params }) => res.nextBuyer(user.id, params.id)),

  route("POST", "reservations/:id/collected", "member", async ({ user, params, body }) => res.collected(user.id, params.id, body.method ? { method: body.method, mpesaCode: body.mpesaCode } : undefined), {
    schema: z.object({
      method: z.enum(["cash", "mpesa"]).optional(),
      mpesaCode: z.string().trim().regex(/^[A-Za-z0-9]{8,12}$/, "Check the M-Pesa code.").optional().or(z.literal("").transform(() => undefined)),
    }),
  }),
  route("POST", "reservations/:id/mpesa", "member", async ({ user, params, body }) => {
    rateLimit(`mpesa:${user.id}`, 6, 15 * 60_000);
    const phone = normalizePhone(body.phone);
    if (!phone) throw bad("Enter a Kenyan phone number.", { phone: "Check the number." });
    return res.payByMpesa(user.id, params.id, phone);
  }, { ownerOnly: true, schema: z.object({ phone: z.string() }) }),
  route("POST", "deals/:id/review", "member", async ({ user, params, body }) => res.addReview(user.id, params.id, body.stars, body.comment), {
    schema: z.object({ stars: z.coerce.number().int().min(1, "Tap a star.").max(5), comment: z.string().trim().max(200).default("") }),
  }),

  route("POST", "looking-for", "member", async ({ user, body }) => {
    rateLimit(`wanted:${user.id}`, 20, 60 * 60_000);
    const centre = areaCentre(body.county, body.area);
    if (!centre) throw bad("Choose your area from the list.", { area: "Choose an area." });
    const post = await db.lookingFor.create({
      data: {
        userId: user.id, title: body.title, categoryId: body.categoryId || null, maxPriceKes: body.maxPriceKes,
        county: body.county, area: body.area, ...centre, radiusKm: body.radiusKm,
        neededBy: body.neededBy ? sales.dayToDate(body.neededBy) : null,
      },
    });
    return { id: post.id };
  }, {
    schema: z.object({
      title: z.string().trim().min(2, "Say what you are looking for.").max(70),
      categoryId: z.string().optional(), maxPriceKes: kes.nullable().default(null),
      county: z.string(), area: z.string().min(1, "Choose your area."),
      radiusKm: z.coerce.number().int().min(1).max(25).default(5), neededBy: day.optional().or(z.literal("").transform(() => undefined)),
    }),
  }),
  route("DELETE", "looking-for/:id", "member", async ({ user, params }) => {
    const post = await db.lookingFor.findUnique({ where: { id: params.id } });
    if (!post) throw notFound();
    if (post.userId !== user.id) throw forbidden();
    await db.lookingFor.update({ where: { id: params.id }, data: { status: "closed" } });
  }),
];
